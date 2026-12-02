import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(join(root, 'doc/evidence/tree-framework-prepared.json'), 'utf8')) as {
  files: { path: string; sha256: string }[];
};
assert.ok(manifest.files.length > 0, 'the prepared framework manifest must not be empty');
const allowedAdditions = ['src/plugins/tree-star/', 'src/plugins/tree-box-type/'];
const known = new Set(manifest.files.map(entry => entry.path));
const sha256 = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');
const changed = manifest.files.filter(entry => sha256(join(root, entry.path)) !== entry.sha256).map(entry => entry.path);
const sourceFiles: string[] = [];
function walk(directory: string): void {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (entry.isFile()) sourceFiles.push(relative(root, path).replaceAll('\\', '/'));
  }
}
walk(join(root, 'src'));
const unexpected = sourceFiles.filter(path => path !== 'src/cli.ts'
  && !known.has(path) && !allowedAdditions.some(directory => path.startsWith(directory)));
assert.deepEqual(changed, [], 'core, renderer, and existing plugins changed after framework preparation');
assert.deepEqual(unexpected, [], 'unexpected runtime additions outside the new label packages');
for (const directory of allowedAdditions) assert.ok(sourceFiles.some(path => path.startsWith(directory)), `missing plugin directory: ${directory}`);
const report = {
  checkedPreparedFiles: manifest.files.length,
  changedPreparedFiles: changed,
  unexpectedRuntimeFiles: unexpected,
  allowedNewPluginDirectories: allowedAdditions,
  excludedCompositionRoot: 'src/cli.ts',
  result: 'passed',
  scope: 'Working-tree hash comparison after stage-four framework preparation; not Git commit-boundary proof.',
};
if (process.argv.includes('--write-evidence')) {
  writeFileSync(join(root, 'doc/evidence/tree-plugin-boundary-result.json'), JSON.stringify(report, null, 2) + '\n');
}
console.log(JSON.stringify(report, null, 2));
