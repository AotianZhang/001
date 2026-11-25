import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DirCommand, DirPlugin } from '../src/plugins/dir/DirPlugin.ts';
import { NodeDirectoryAdapter } from '../src/plugins/dir/NodeDirectoryAdapter.ts';
import type { DirectoryEntry } from '../src/plugins/dir/DirectoryAccess.ts';
import type { CommandContext, Command, ExtensionRegistrar } from '../src/extensions/Contracts.ts';

const context: CommandContext = { getDocument() { assert.fail('dir must not access the SVG document'); } };
const entries: DirectoryEntry[] = [
  { name: 'z.txt', kind: 'file' }, { name: '.hidden', kind: 'file' },
  { name: 'z-folder', kind: 'directory' }, { name: 'a-folder', kind: 'directory' },
  { name: 'A.txt', kind: 'file' }, { name: 'link', kind: 'other' },
  { name: '.', kind: 'directory' }, { name: '..', kind: 'directory' }
];
const originalOrder = entries.map(entry => entry.name);
const expected = '[DIR]  a-folder\n[DIR]  z-folder\n[FILE]  .hidden\n[FILE]  A.txt\n[FILE]  link\n[FILE]  z.txt';
const adapter = { list(path: string) { assert.equal(path, 'fixed-directory'); return entries; } };
const command = new DirCommand(adapter, 'fixed-directory');
assert.equal(command.execute([], context), expected);
assert.equal(command.execute([], context), expected);
assert.deepEqual(entries.map(entry => entry.name), originalOrder);
assert.equal(new DirCommand({ list: () => [] }, 'empty').execute([], context), '(empty directory)');
assert.equal(new DirCommand({ list() { throw new Error('denied'); } }, 'missing').execute([], context), 'error: cannot read directory: missing');
assert.throws(() => command.execute(['extra'], context), /dir accepts no arguments/);

let registered: Command | undefined;
const registrar: ExtensionRegistrar = {
  registerCommand(value) { registered = value; },
  registerShape() { assert.fail('unexpected shape registration'); },
  registerTreeDecorator() { assert.fail('unexpected decorator registration'); },
  registerAttributeHandler() { assert.fail('unexpected attribute registration'); }
};
new DirPlugin(adapter, 'fixed-directory').activate(registrar);
assert.equal(registered?.name, 'dir');
assert.equal(registered?.execute([], context), expected);

const directory = mkdtempSync(join(tmpdir(), 'svg-dir-test-'));
try {
  const real = new NodeDirectoryAdapter();
  assert.equal(new DirCommand(real, directory).execute([], context), '(empty directory)');
  mkdirSync(join(directory, 'z-folder'));
  mkdirSync(join(directory, 'a-folder'));
  writeFileSync(join(directory, '.hidden'), 'hidden');
  writeFileSync(join(directory, 'z.txt'), 'text');
  writeFileSync(join(directory, 'A.txt'), 'text');
  writeFileSync(join(directory, 'a-folder', 'nested.txt'), 'not listed');
  symlinkSync(join(directory, 'a-folder'), join(directory, 'link'), process.platform === 'win32' ? 'junction' : 'dir');
  assert.equal(new DirCommand(real, directory).execute([], context), expected);
  assert.equal(new DirCommand(real, join(directory, 'missing')).execute([], context), `error: cannot read directory: ${join(directory, 'missing')}`);
} finally {
  rmSync(directory, { recursive: true, force: true });
}
console.log('directory plugin and real adapter tests passed');
