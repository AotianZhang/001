import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const base = '6cfdec91c506d11585c0df00c98aedacef5e87e4';
const code = '6ed222157858c22633fdd5b9930af93d312a5f07';
const config = 'a9f5a57132bcbc8cfb08f423bad3bbbb029ae21f';
const pluginDirectory = 'src/plugins/demo-note/';
const git = (args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const temporary = mkdtempSync(join(tmpdir(), 'svg-assembly-branches-'));
const changes: Record<string, string[]> = {};
for (const [kind, reference, composition] of [['code', code, 'src/cli.ts'], ['config', config, 'plugins.config.json']]) {
  assert.equal(git(['rev-parse', `${reference}^`]), base, 'both demonstrations must have the same parent');
  const diff = git(['diff', '--name-status', base, reference]).split('\n');
  changes[kind] = diff;
  for (const entry of diff) {
    const [status, path] = entry.split('\t');
    assert.ok(path === composition && status === 'M' || path.startsWith(pluginDirectory) && status === 'A', `unexpected ${kind} change: ${entry}`);
  }
  assert.ok(diff.includes(`M\t${composition}`));
  assert.ok(git(['ls-tree', '-r', '--name-only', reference, '--', pluginDirectory]));
  const protectedPaths = ['src/domain', 'src/extensions', 'src/assembly', 'src/rendering', 'src/plugins/box', 'src/plugins/dir', 'src/plugins/stats', 'src/plugins/tree-star', 'src/plugins/tree-box-type'];
  for (const path of protectedPaths) {
    assert.ok(git(['ls-tree', '-r', '--name-only', base, '--', path]), `missing protected path: ${path}`);
    assert.equal(git(['diff', '--name-only', base, reference, '--', path]), '', `changed protected path: ${path}`);
  }
}
assert.equal(git(['diff', '--name-only', code, config, '--', pluginDirectory]), '', 'both modes must use identical plugin sources');

function extract(reference: string, folder: string): void {
  const paths = git(['ls-tree', '-r', '--name-only', reference, '--', 'src', 'package.json', 'plugins.config.json']).split('\n');
  for (const path of paths) {
    const target = join(folder, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, execFileSync('git', ['show', `${reference}:${path}`], { cwd: root }));
  }
  // Dependencies are reused; no package installation and no changes in the checkout.
  symlinkSync(join(root, 'node_modules'), join(folder, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
}
try {
  const codeFolder = join(temporary, 'code');
  const configFolder = join(temporary, 'config');
  const cwd = join(temporary, 'fixed-cwd');
  mkdirSync(cwd);
  mkdirSync(join(cwd, 'docs'));
  writeFileSync(join(cwd, '.hidden'), 'hidden');
  writeFileSync(join(cwd, 'seed.svg'), '<svg width="100" height="80"><rect id="seed" x="1" y="2" width="3" height="4"/></svg>');
  extract(code, codeFolder);
  extract(config, configFolder);
  const sessions: object[] = [];
  for (const transcript of ['cli-1.txt', 'box-assembly.txt', 'command-plugins.txt']) {
    const input = readFileSync(join(root, 'doc/transcript', transcript));
    const run = (folder: string, flags: string[]) => {
      rmSync(join(cwd, 'generated.svg'), { force: true });
      const result = spawnSync(process.execPath, ['--experimental-transform-types', join(folder, 'src/cli.ts'), ...flags], { cwd, input });
      assert.equal(result.status, 0, result.stderr.toString());
      assert.match(result.stdout.toString(), /\[demo\]/);
      return result.stdout;
    };
    const codeOutput = run(codeFolder, []);
    const configOutput = run(configFolder, ['--config', join(configFolder, 'plugins.config.json')]);
    assert.deepEqual(codeOutput, configOutput, `branch output mismatch: ${transcript}`);
    sessions.push({ transcript, bytes: codeOutput.length, sha256: createHash('sha256').update(codeOutput).digest('hex'), identical: true });
  }
  const report = {
    base, code: { branch: 'demo/plugin-code-assembly', commit: code }, config: { branch: 'demo/plugin-config-assembly', commit: config },
    sourceChanges: changes, identicalPluginSources: true, protectedRuntimeChanges: [], sessions, result: 'passed',
  };
  if (process.argv.includes('--write-evidence')) writeFileSync(join(root, 'doc/evidence/assembly-branches.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
