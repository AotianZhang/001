import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createApplication } from '../src/application.ts';
import { createDefaultApplication } from '../src/cli.ts';
import { BoxPlugin } from '../src/plugins/box/BoxPlugin.ts';
import { BoxShape } from '../src/plugins/box/BoxShape.ts';
import { ModifiedStarPlugin } from '../src/plugins/tree-star/ModifiedStarPlugin.ts';
import { BoxTypeLabelPlugin } from '../src/plugins/tree-box-type/BoxTypeLabelPlugin.ts';
import type { DocumentEvent, ExtensionPlugin } from '../src/extensions/Contracts.ts';

const seed = [
  'init 400 200',
  'create g flow',
  'create box b 10 20 100 40 "开始" in flow',
];
const decorated = (plugins: ExtensionPlugin[]) => {
  const application = createApplication([new BoxPlugin(), ...plugins]);
  seed.forEach(line => application.execute(line));
  return application;
};
const raw = decorated([]);
const plainTree = [
  'svg (400x200)',
  '└── g#flow',
  '    └── g#b',
  '        ├── rect#b-rect  x=10 y=20 w=100 h=40 fill=#4a90d9',
  '        └── text#b-label  (30,45) "开始"',
].join('\n');
assert.equal(raw.execute('tree'), plainTree);
assert.equal(decorated([new BoxTypeLabelPlugin()]).execute('tree'), plainTree.replace('g#b\n', 'g#b (box)\n'));
const starOnly = decorated([new ModifiedStarPlugin()]).execute('tree')!;
assert.match(starOnly, /^svg \(400x200\) \*/);
assert.match(starOnly, /g#b \*$/m);
assert.doesNotMatch(starOnly, /\(box\)/);
const both = decorated([new BoxTypeLabelPlugin(), new ModifiedStarPlugin()]);
assert.match(both.execute('tree')!, /g#b \(box\) \*$/m);
assert.match(decorated([new ModifiedStarPlugin(), new BoxTypeLabelPlugin()]).execute('tree')!, /g#b \* \(box\)$/m);
assert.equal((both.execute('tree')!.match(/\(box\)/g) ?? []).length, 1, 'type label is not duplicated');
assert.doesNotMatch(both.execute('show b')!, /\(box\)|\*$/, 'tree labels do not leak into show');
assert.match(both.execute('tree b')!, /^└── g#b \(box\) \*/);
const thirdLabel: ExtensionPlugin = {
  manifest: {name: 'test-third', contributes: {decorators:['third-label']}},
  activate(registrar) {
    registrar.registerTreeDecorator({ name: 'third-label', decorate(shape) { return shape.id === 'b' ? '[extra]' : undefined; } });
  },
};
assert.match(decorated([new BoxTypeLabelPlugin(), new ModifiedStarPlugin(), thirdLabel]).execute('tree')!, /g#b \(box\) \* \[extra\]$/m);

const temporary = mkdtempSync(join(tmpdir(), 'svg-tree-labels-'));
try {
  const file = join(temporary, 'saved.svg');
  both.execute(`save "${file}"`);
  const savedXml = readFileSync(file, 'utf8');
  assert.match(savedXml, /data-kind="box"/);
  assert.doesNotMatch(savedXml, /\(box\)| \*/);
  const clean = both.execute('tree')!;
  assert.doesNotMatch(clean, /\*/);
  both.execute('set b label "处理数据"');
  const edited = both.execute('tree')!;
  assert.match(edited, /^svg \(400x200\) \*$/m);
  assert.match(edited, /g#flow \*$/m);
  assert.match(edited, /g#b \(box\) \*$/m);
  assert.match(edited, /text#b-label.*"处理数据" \*$/m);
  assert.doesNotMatch(edited, /rect#b-rect.* \*$/m);
  both.execute('undo');
  assert.equal(both.execute('tree'), clean, 'undo returns to saved content');
  both.execute('redo');
  assert.equal(both.execute('tree'), edited, 'redo marks unsaved content again');
  assert.throws(() => both.execute('delete b-rect'), /required component/);
  assert.equal(both.execute('tree'), edited, 'failed mutations do not alter dirty state');
  assert.throws(() => both.execute(`save "${join(temporary, 'missing', 'fail.svg')}"`), /cannot write file/);
  assert.equal(both.execute('tree'), edited, 'failed save does not reset the baseline');
  both.execute('undo');
  assert.equal(both.execute('tree'), clean);
  both.execute('redo');
  const invalid = join(temporary, 'invalid.svg');
  writeFileSync(invalid, '<svg><g></svg>');
  assert.throws(() => both.execute(`read "${invalid}"`), /cannot read file/);
  assert.equal(both.execute('tree'), edited, 'failed read preserves dirty state');
  both.execute('undo');
  assert.equal(both.execute('tree'), clean);
  both.execute('set b label "开始"');
  assert.equal(both.execute('tree'), clean, 'setting the original value is clean');
  both.execute('move b 0 0');
  assert.equal(both.execute('tree'), clean);
  both.execute('set b fill blue');
  assert.match(both.execute('tree')!, /rect#b-rect.*fill=blue \*$/m);
  assert.doesNotMatch(both.execute('tree')!, /text#b-label.* \*$/m);
  both.execute('undo');
  assert.equal(both.execute('tree'), clean);
  both.execute('delete b');
  const deleted = both.execute('tree')!;
  assert.match(deleted, /g#flow \*$/m);
  assert.doesNotMatch(deleted, /g#b/);
  both.execute('undo');
  assert.equal(both.execute('tree'), clean);
  both.execute('create rect new 1 2 3 4 in flow');
  assert.match(both.execute('tree')!, /rect#new.* \*$/m);
  both.execute('undo');
  assert.equal(both.execute('tree'), clean);
  both.execute('canvas 500 300');
  assert.match(both.execute('tree')!, /^svg \(500x300\) \*$/m);
  both.execute('canvas 400 200');
  assert.equal(both.execute('tree'), clean);
  both.execute('set b label "changed again"');
  both.execute(`read "${file}"`);
  assert.equal(both.execute('tree'), clean, 'successful read creates a clean checkpoint');
  both.execute('init 100 80');
  assert.equal(both.execute('tree'), 'svg (100x80)', 'new document resets old node tracking');

  // Reusing a plugin instance must not let a save in one session clean another.
  const shared = new ModifiedStarPlugin();
  const left = createApplication([shared]);
  const right = createApplication([shared]);
  left.execute('init');
  right.execute('init');
  left.execute('create rect r 1 2 3 4');
  right.execute('create rect r 9 8 7 6');
  const leftDirty = left.execute('tree');
  right.execute(`save "${file}"`);
  assert.equal(left.execute('tree'), leftDirty);
  assert.doesNotMatch(right.execute('tree')!, /\*/);

  const defaultOptions = { directory: { list: () => [] } };
  const app = createDefaultApplication(defaultOptions);
  seed.forEach(line => app.execute(line));
  assert.match(app.execute('tree')!, /g#b \(box\) \*$/m);
  const beforeQueries = app.execute('tree');
  app.execute('stats');
  app.execute('dir');
  app.execute('show b');
  app.execute('help');
  assert.equal(app.execute('tree'), beforeQueries);
  const noStar = createDefaultApplication({ ...defaultOptions, treeStar: false });
  seed.forEach(line => noStar.execute(line));
  assert.match(noStar.execute('tree')!, /g#b \(box\)$/m);
  assert.doesNotMatch(noStar.execute('tree')!, /\*/);
  const noType = createDefaultApplication({ ...defaultOptions, boxLabel: false });
  seed.forEach(line => noType.execute(line));
  assert.match(noType.execute('tree')!, /g#b \*$/m);
  assert.doesNotMatch(noType.execute('tree')!, /\(box\)/);
  const noTags = createDefaultApplication({ ...defaultOptions, treeStar: false, boxLabel: false });
  seed.forEach(line => noTags.execute(line));
  assert.equal(noTags.execute('tree'), plainTree);

  // Failure after mutating components must neither notify listeners nor leak stars.
  const events: DocumentEvent['kind'][] = [];
  const probe: ExtensionPlugin = {
  manifest: {name: 'test-probe', contributes: {decorators:['event-probe'], attributes:['failed-label']}},
    activate(registrar) {
      registrar.registerTreeDecorator({
        name: 'event-probe', onDocumentEvent(event) { events.push(event.kind); }, decorate() { return undefined; },
      });
      registrar.registerAttributeHandler({
        name: 'failed-label', handles: (shape, attribute) => shape instanceof BoxShape && attribute === 'explode',
        apply(shape) {
          (shape as BoxShape).setFill('red');
          (shape as BoxShape).setLabel('broken');
          throw new Error('partial mutation failed');
        },
      });
    },
  };
  const transactional = createApplication([new BoxPlugin(), new ModifiedStarPlugin(), probe]);
  seed.forEach(line => transactional.execute(line));
  transactional.execute(`save "${file}"`);
  const cleanTransaction = transactional.execute('tree');
  const beforeFailureEvents = events.slice();
  assert.throws(() => transactional.execute('set b explode ignored'), /partial mutation failed/);
  assert.deepEqual(events, beforeFailureEvents);
  assert.equal(transactional.execute('tree'), cleanTransaction);
  transactional.execute('set b label "good"');
  transactional.execute('undo');
  assert.equal(transactional.execute('tree'), cleanTransaction);
  const beforeFailedUndo = events.slice();
  assert.throws(() => transactional.execute('undo'), /nothing to undo/);
  assert.deepEqual(events, beforeFailedUndo);
  transactional.execute('redo');
  assert.match(transactional.execute('tree')!, /"good" \*$/m);
  assert.deepEqual(events, ['initialized', 'changed', 'changed', 'saved', 'changed', 'changed', 'changed']);

  const cli = resolve(dirname(fileURLToPath(import.meta.url)), '../src/cli.ts');
  const run = (flags: string[]) => {
    const result = spawnSync(process.execPath, ['--experimental-transform-types', cli, ...flags], {
      cwd: temporary, input: seed.join('\n') + '\ntree\n', encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  };
  assert.match(run([]), /g#b \(box\) \*\n/);
  assert.doesNotMatch(run(['--no-tree-star', '--no-box-label']), /\(box\)| \*/);
  assert.match(run(['--no-box', '--no-tree-star']), /error: unknown shape type: box/);
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
console.log('tree labels, lifecycle, rollback, and CLI integration tests passed');
