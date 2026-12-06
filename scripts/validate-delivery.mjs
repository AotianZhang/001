import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
if (!process.env.npm_execpath) throw new Error('Run this script through npm run verify');
const commands = ['test', 'typecheck', 'typecheck:vscode', 'build:dsh', 'test:vscode',
  'test:compatibility', 'check:assembly-branches', 'check:tree-boundary'];
const checks = [];
for (const name of commands) {
  console.log(`Running ${name}...`);
  try {
    execFileSync(process.execPath, [process.env.npm_execpath, 'run', name], { cwd: root, stdio: 'inherit', timeout: 180000 });
    checks.push({ command: `npm run ${name}`, exitCode: 0 });
  } catch (error) {
    checks.push({ command: `npm run ${name}`, exitCode: error.status ?? -1 });
    throw error;
  }
}
const sourcePaths = git('ls-tree', '-r', '--name-only', 'HEAD', '--', 'src', 'vscode-extension/src', 'dsh-plugin/src')
  .split('\n').filter(path => path.endsWith('.ts')).sort();
const sourceFingerprint = createHash('sha256').update(sourcePaths.map(path => path + ':' + git('rev-parse', `HEAD:${path}`)).join('\n')).digest('hex');
const artifacts = ['artifacts/svgframe-svg-tools-0.1.0.vsix', 'artifacts/dsh-svg-project-evidence-0.1.0.tgz'].map(path => ({
  path, sha256: createHash('sha256').update(readFileSync(new URL('../' + path, import.meta.url))).digest('hex'),
}));
writeFileSync(new URL('../doc/evidence/final-validation.json', import.meta.url), JSON.stringify({
  sourceCommit: git('rev-parse', 'HEAD'), sourceFingerprint, executedAt: new Date().toISOString(),
  node: process.version, checks, artifacts,
  remainingAcceptanceGaps: ['Two real UI screenshots were not saved because the native UI channel remained stopped after Escape.',
    'The original phase_cli_1.md official sessions were not available; supplemental sessions are explicitly labeled.',
    'DSH tested with the real SDK and a registrar double; no full DSH Web session or marketplace publication.'],
}, null, 2) + '\n');
console.log('Validation receipt saved to doc/evidence/final-validation.json');
