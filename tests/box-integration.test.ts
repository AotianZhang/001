import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApplication } from '../src/application.ts';
import { createDefaultApplication } from '../src/cli.ts';
import { BoxPlugin } from '../src/plugins/box/BoxPlugin.ts';
import { BoxShape } from '../src/plugins/box/BoxShape.ts';
import type { ExtensionPlugin } from '../src/extensions/Contracts.ts';

const app = createApplication([new BoxPlugin()]);
app.execute('init');
app.execute('create g flow');
app.execute('create box n1 120 100 160 60 "开始" in flow');
assert.equal(app.execute('create box n2 520 100 160 60 "处理数据"'), 'box#n2 created (g#n2 + rect#n2-rect + text#n2-label)');
assert.equal(app.execute('move n2 0 100'), 'box#n2 moved by (0,100)');
app.execute('undo');
assert.equal(app.execute('delete n2'), 'g#n2 deleted');
app.execute('undo');
app.execute('undo');
assert.equal(app.execute('set n1 fill #f5a623'), 'box#n1 fill propagated to n1-rect');
app.execute('undo');
assert.equal(app.execute('set n1 label "处理数据 v2"'), 'box#n1 label updated: "处理数据 v2"');
app.execute('undo');
const created = app.execute('tree');
assert.match(created!, /rect#n1-rect.*x=120 y=100/);
assert.match(created!, /text#n1-label.*"开始"/);
app.execute('set n1 fill #f5a623');
assert.match(app.execute('show n1-rect')!, /fill=#f5a623/);
app.execute('undo');
assert.equal(app.execute('tree'), created);
app.execute('redo');
const filled = app.execute('tree');
app.execute('set n1 label "处理数据 v2"');
assert.match(app.execute('tree')!, /"处理数据 v2"/);
app.execute('undo');
assert.equal(app.execute('tree'), filled);
app.execute('redo');
const labelled = app.execute('tree');
app.execute('move n1 10 20');
assert.match(app.execute('show n1-rect')!, /x=130 y=120/);
assert.match(app.execute('show n1-label')!, /\(150,155\)/);
app.execute('undo');
assert.equal(app.execute('tree'), labelled);
app.execute('create box nested 1 2 30 40 "inner" in n1');
app.execute('move n1 5 6');
assert.match(app.execute('show nested-rect')!, /x=6 y=8/);
app.execute('undo');
assert.match(app.execute('show nested-rect')!, /x=1 y=2/);

const beforeRejects = app.execute('tree');
for (const line of [
  'delete n1-rect', 'delete n1-label', 'addto flow n1-rect', 'addto flow n1-label',
  'group stolen n1-rect', 'group stolen n1-label', 'front n1-rect', 'back n1-label', 'ungroup n1'
]) {
  assert.throws(() => app.execute(line), /required component|cannot ungroup composite/);
  assert.equal(app.execute('tree'), beforeRejects, line);
}
// Rejected edits must leave the redo entry from the preceding move intact.
app.execute('redo');
assert.match(app.execute('show nested-rect')!, /x=6 y=8/);
app.execute('delete n1');
assert.doesNotMatch(app.execute('tree')!, /n1|nested/);
app.execute('undo');
assert.match(app.execute('show nested-label')!, /"inner"/);
app.execute('set n1 label "restored subclass"');
assert.match(app.execute('show n1-label')!, /"restored subclass"/);
app.execute('create rect plain 1 2 3 4 red');
app.execute('set plain fill blue');
assert.match(app.execute('show plain')!, /fill=blue/);
assert.throws(() => app.execute('set plain label invalid'), /unknown attribute: label/);

for (const id of ['collision', 'collision-rect', 'collision-label']) {
  const collision = createApplication([new BoxPlugin()]);
  collision.execute('init');
  collision.execute(`create rect ${id} 0 0 1 1`);
  const before = collision.execute('tree');
  assert.throws(() => collision.execute('create box collision 1 2 3 4 "x"'), /id already exists/);
  assert.equal(collision.execute('tree'), before);
  collision.execute('undo');
  assert.equal(collision.execute('tree'), 'svg (800x600)');
}
const disabled = createDefaultApplication({ box: false });
disabled.execute('init');
assert.throws(() => disabled.execute('create box n 1 2 3 4 "x"'), /unknown shape type: box/);
const literalTitle = createApplication([new BoxPlugin()]);
literalTitle.execute('init');
literalTitle.execute('create box literal 0 0 10 10 "in"');
assert.match(literalTitle.execute('show literal-label')!, /"in"/);
assert.throws(() => literalTitle.execute('create box invalid 0 0 10 10 "title" in'), /in requires a container id/);
assert.throws(() => literalTitle.execute('create box invalid 0 0 -1 10 "title"'), /non-negative/);

// A handler may modify several components; the outer mutation is the undo unit.
const compound: ExtensionPlugin = {
  manifest: {name: 'test-compound', contributes: {attributes:['compound']}},
  activate(registrar) {
    registrar.registerAttributeHandler({
      name: 'compound',
      handles: (shape, attr) => shape instanceof BoxShape && ['both', 'explode'].includes(attr),
      apply(shape, attr, value) {
        const box = shape as BoxShape;
        box.setFill(value);
        box.setLabel(value);
        if (attr === 'explode') throw new Error('simulated partial failure');
      }
    });
  }
};
const transactional = createApplication([new BoxPlugin(), compound]);
transactional.execute('init');
transactional.execute('create box b 1 2 30 40 "old"');
const old = transactional.execute('tree');
transactional.execute('set b both blue');
const both = transactional.execute('tree');
assert.match(both!, /fill=blue/);
assert.match(both!, /"blue"/);
transactional.execute('undo');
assert.equal(transactional.execute('tree'), old);
assert.throws(() => transactional.execute('set b explode red'), /simulated partial failure/);
assert.equal(transactional.execute('tree'), old);
assert.doesNotMatch(transactional.execute('show b')!, /fill=red/);
transactional.execute('redo');
assert.equal(transactional.execute('tree'), both);
transactional.execute('undo');
transactional.execute('undo');
assert.equal(transactional.execute('tree'), 'svg (800x600)');

const conflict: ExtensionPlugin = {
  manifest: {name: 'test-conflict', contributes: {attributes:['conflicting-label']}},
  activate(registrar) {
    registrar.registerAttributeHandler({ name: 'conflicting-label', handles: (shape, attr) => shape instanceof BoxShape && attr === 'label', apply() { assert.fail('must reject before apply'); } });
  }
};
const ambiguous = createApplication([new BoxPlugin(), conflict]);
ambiguous.execute('init');
ambiguous.execute('create box b 0 0 10 10 "before"');
ambiguous.execute('move b 1 2');
ambiguous.execute('undo');
const beforeConflict = ambiguous.execute('tree');
assert.throws(() => ambiguous.execute('set b label "after"'), /ambiguous attribute handlers/);
assert.equal(ambiguous.execute('tree'), beforeConflict);
ambiguous.execute('redo');
assert.match(ambiguous.execute('show b-rect')!, /x=1 y=2/);

const temporary = mkdtempSync(join(tmpdir(), 'svg-box-roundtrip-'));
try {
  const path = join(temporary, 'box.svg');
  app.execute(`save "${path}"`);
  const xml = readFileSync(path, 'utf8');
  assert.match(xml, /data-kind="box"/);
  const beforeRead = app.execute('tree');
  app.execute(`read "${path}"`);
  assert.equal(app.execute('tree'), beforeRead);
  app.execute('set nested label "read subclass"');
  assert.match(app.execute('show nested-label')!, /"read subclass"/);
  app.execute('set n1 label "文本 <>& \\"quoted\\""');
  app.execute(`save "${path}"`);
  app.execute(`read "${path}"`);
  assert.match(app.execute('show n1-label')!, /文本 <>& "quoted"/);
  const fallback = createApplication();
  fallback.execute(`read "${path}"`);
  assert.doesNotMatch(fallback.execute('tree')!, /\(box\)/);
  assert.match(fallback.execute('show n1-rect')!, /fill=#f5a623/);
  assert.throws(() => fallback.execute('set n1 label "x"'), /unknown attribute: label/);

  const validRect = '<rect id="bad-rect" x="1" y="2" width="3" height="4"/>';
  const validText = '<text id="bad-label" x="2" y="3">label</text>';
  const invalidDocuments = [
    '<svg><g id="bad" data-kind="box"/></svg>',
    `<svg><g id="bad" data-kind="box">${validRect}</g></svg>`,
    `<svg><g id="bad" data-kind="box"><circle id="bad-rect" cx="1" cy="2" r="3"/>${validText}</g></svg>`,
    `<svg><g id="bad" data-kind="box"><g id="wrapper">${validRect}</g>${validText}</g></svg>`,
    `<svg><g id="bad" data-kind="box">${validRect}${validText}${validRect}</g></svg>`,
    '<svg><g></svg>'
  ];
  const stable = app.execute('tree');
  app.execute('move n1 1 1');
  const moved = app.execute('tree');
  app.execute('undo');
  for (const invalid of invalidDocuments) {
    writeFileSync(path, invalid);
    assert.throws(() => app.execute(`read "${path}"`), /cannot read file:.*(invalid box|id already exists|invalid SVG)/);
    assert.equal(app.execute('tree'), stable);
  }
  app.execute('redo');
  assert.equal(app.execute('tree'), moved);
  writeFileSync(path, `<svg><g id="bad" data-kind="box">${validRect}${validText}${validRect}</g></svg>`);
  const fallbackBefore = fallback.execute('tree');
  assert.throws(() => fallback.execute(`read "${path}"`), /id already exists: bad-rect/);
  assert.equal(fallback.execute('tree'), fallbackBefore);

  const stats = createDefaultApplication();
  stats.execute('init');
  stats.execute('create box a 1 2 3 4 "x"');
  stats.execute('create box b 1 2 3 4 "y" in a');
  assert.equal(stats.execute('stats'), 'rect: 2  text: 2  (total 4, containers 2)');
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
console.log('box integration and attribute transaction tests passed');
