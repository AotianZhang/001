import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createDefaultApplication } from '../src/cli.ts';
import { createApplication } from '../src/application.ts';
import { StatsPlugin } from '../src/plugins/stats/StatsPlugin.ts';
import { DirPlugin } from '../src/plugins/dir/DirPlugin.ts';

const disabled = createDefaultApplication({ stats: false, dir: false });
assert.throws(() => disabled.execute('stats'), /^Error: unknown command: stats$/);
assert.throws(() => disabled.execute('dir'), /^Error: unknown command: dir$/);
assert.doesNotMatch(disabled.execute('help')!, /^stats|^dir/m);
const statsOnly = createDefaultApplication({ dir: false });
assert.match(statsOnly.execute('help')!, /^stats /m);
assert.doesNotMatch(statsOnly.execute('help')!, /^dir /m);
assert.throws(() => statsOnly.execute('stats'), /no document/);
const dirOnly = createDefaultApplication({ stats: false, directory: { list: () => [] } });
assert.equal(dirOnly.execute('dir'), '(empty directory)');
assert.match(dirOnly.execute('help')!, /^dir /m);
assert.doesNotMatch(dirOnly.execute('help')!, /^stats /m);

let failing = false;
const filesystem = { list() { if (failing) throw new Error('denied'); return []; } };
const app = createDefaultApplication({ directory: filesystem, workingDirectory: 'fixed' });
assert.equal(app.execute('dir'), '(empty directory)');
assert.throws(() => app.execute('dir argument'), /dir accepts no arguments/);
assert.throws(() => app.execute('stats argument'), /stats accepts no arguments/);
app.execute('init');
assert.equal(app.execute('stats'), '(total 0, containers 0)');
app.execute('dir');
assert.throws(() => app.execute('undo'), /undo not allowed after io command/);
app.execute('create rect r 1 2 3 4 red');
app.execute('move r 10 20');
const moved = app.execute('tree');
for (const query of ['dir', 'stats']) {
  app.execute(query);
  assert.equal(app.execute('tree'), moved);
}
app.execute('undo');
const original = app.execute('tree');
assert.match(original!, /x=1 y=2/);
// Queries must preserve an already populated redo stack, including failed directory reads.
failing = true;
assert.equal(app.execute('dir'), 'error: cannot read directory: fixed');
assert.equal(app.execute('stats'), 'rect: 1  (total 1, containers 0)');
assert.equal(app.execute('tree'), original);
app.execute('redo');
assert.equal(app.execute('tree'), moved);
app.execute('dir');
app.execute('undo');
assert.equal(app.execute('tree'), original);
app.execute('undo');
assert.equal(app.execute('tree'), 'svg (800x600)');
app.execute('stats');
assert.throws(() => app.execute('undo'), /nothing to undo/);
app.execute('redo');
assert.equal(app.execute('tree'), original);
assert.throws(() => createDefaultApplication({ dir: false }).execute('canvas'), /no document/);

const directory = mkdtempSync(join(tmpdir(), 'svg-command-integration-'));
const cwd = process.cwd();
try {
  mkdirSync(join(directory, 'docs'));
  writeFileSync(join(directory, '.hidden'), 'hidden');
  writeFileSync(join(directory, 'demo.svg'), '<svg width="20" height="10"><rect id="r" x="1" y="2" width="3" height="4"/></svg>');
  const real = createDefaultApplication({ workingDirectory: directory });
  const listing = real.execute('dir');
  real.execute(`read "${join(directory, 'demo.svg')}"`);
  assert.equal(real.execute('dir'), listing);
  assert.throws(() => real.execute('undo'), /undo not allowed after io command/);
  real.execute('move r 5 6');
  real.execute(`save "${join(directory, 'demo.svg')}"`);
  assert.equal(real.execute('dir'), listing);
  assert.throws(() => real.execute('redo'), /redo not allowed after io command/);
  assert.equal(process.cwd(), cwd);

  // Manual assembly and the default composition root use the same plugin classes and output.
  const manual = createApplication([new StatsPlugin(), new DirPlugin({ list: () => [] }, directory)]);
  assert.equal(manual.execute('dir'), '(empty directory)');
  manual.execute('init');
  assert.equal(manual.execute('stats'), '(total 0, containers 0)');

  const cli = resolve(dirname(fileURLToPath(import.meta.url)), '../src/cli.ts');
  const run = (flags: string[]) => {
    const result = spawnSync(process.execPath, ['--experimental-transform-types', cli, ...flags], {
      cwd: directory, input: 'dir\ninit\nstats\n', encoding: 'utf8'
    });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  };
  assert.equal(run([]), `${listing}\ncanvas 800x600 created\n(total 0, containers 0)\n`);
  assert.equal(run(['--no-dir', '--no-stats']), 'error: unknown command: dir\ncanvas 800x600 created\nerror: unknown command: stats\n');
} finally {
  rmSync(directory, { recursive: true, force: true });
}
console.log('command plugin integration tests passed');
