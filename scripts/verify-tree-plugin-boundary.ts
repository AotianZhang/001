import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const before = 'd4139f5f093aa0cc3c3a6a5e9361c6c081ad0ef5';
const after = 'a3d4cc6cd5ad504f90bf79d084b619a7489291af';
const git = (args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const oldFiles = git(['ls-tree', '-r', '--name-only', before, '--', 'src']).split('\n').filter(path => path !== 'src/cli.ts');
assert.ok(oldFiles.length > 0);
for (const path of oldFiles) {
  assert.equal(git(['rev-parse', `${before}:${path}`]), git(['rev-parse', `${after}:${path}`]), `changed existing source: ${path}`);
}
const changes = git(['diff', '--name-only', before, after, '--', 'src']).split('\n');
const newDirectories = ['src/plugins/tree-star/', 'src/plugins/tree-box-type/'];
for (const path of changes) assert.ok(path === 'src/cli.ts' || newDirectories.some(directory => path.startsWith(directory)), `unexpected runtime change: ${path}`);
for (const directory of newDirectories) assert.ok(git(['ls-tree', '-r', '--name-only', after, '--', directory]).length > 0, `missing plugin: ${directory}`);
const report = {
  before, after, checkedPreparedFiles: oldFiles.length, changedPreparedFiles: [],
  allowedNewPluginDirectories: newDirectories, excludedCompositionRoot: 'src/cli.ts', result: 'passed',
  scope: 'Actual Git commit boundary of stage-four tree plugin integration; independent of later working-tree changes.',
};
if (process.argv.includes('--write-evidence')) writeFileSync(join(root, 'doc/evidence/tree-plugin-git-boundary.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
