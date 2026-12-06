import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, relative, resolve } from 'node:path';

type EvidenceArtifact = {
  path: string;
  present: boolean;
  bytes: number | null;
  sha256: string | null;
  sourceCommit: string | null;
  matchesCurrentHead: boolean | null;
  error: string | null;
};

export class ProjectEvidence {
  constructor(private readonly configuredRoot: string) {}

  collect() {
    const root = realpathSync(this.configuredRoot);
    const git = (...args: string[]) => execFileSync('git', ['-C', root, ...args], {
      encoding: 'utf8', timeout: 5000, maxBuffer: 1024 * 1024,
    }).trim();
    const top = realpathSync(git('rev-parse', '--show-toplevel'));
    if (top !== root) throw new Error('projectRoot must be the repository root');
    const head = git('rev-parse', 'HEAD');
    const changes = git('status', '--porcelain=v1').split('\n').filter(Boolean);
    const artifacts = [
      'doc/evidence/assembly-parity.json', 'doc/evidence/vscode-extension-tests.json',
      'doc/evidence/assembly-branches.json', 'docs/metrics/metrics.json',
    ].map((path): EvidenceArtifact => {
      const absolute = resolve(root, path);
      try {
        const actual = realpathSync(absolute);
        const traversal = relative(root, actual);
        if (traversal.startsWith('..') || isAbsolute(traversal)) throw new Error('evidence path escapes repository');
        const stat = statSync(actual);
        if (!stat.isFile() || stat.size > 1024 * 1024) throw new Error('evidence must be a file under 1 MiB');
        const data = readFileSync(actual);
        const value = JSON.parse(data.toString('utf8')) as Record<string, unknown>;
        const sourceCommit = typeof value.sourceCommit === 'string' ? value.sourceCommit : undefined;
        return {
          path, present: true, bytes: data.length,
          sha256: createHash('sha256').update(data).digest('hex'),
          // An evidence file is not proof that this current HEAD was tested.
          sourceCommit: sourceCommit ?? null,
          matchesCurrentHead: sourceCommit ? sourceCommit === head : null,
          error: null,
        };
      } catch (error) {
        return { path, present: false, bytes: null, sha256: null, sourceCommit: null, matchesCurrentHead: null,
          error: error instanceof Error ? error.message : String(error) };
      }
    });
    return {
      head, clean: changes.length === 0, changedFiles: changes,
      artifacts,
      note: 'Read-only evidence inventory. File presence and hashes do not claim a test was run on the current HEAD.',
    };
  }
}
