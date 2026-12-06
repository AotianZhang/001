import assert from 'node:assert/strict';
import { BoxShape } from '../src/plugins/box/BoxShape.ts';
import { BoxProvider, BoxAttributeHandler, BoxPlugin } from '../src/plugins/box/BoxPlugin.ts';
import { DocumentModel } from '../src/domain/Document.ts';
import { RectShape } from '../src/domain/RectShape.ts';
import { TextShape } from '../src/domain/TextShape.ts';
import { GroupShape } from '../src/domain/GroupShape.ts';
import type { AttributeHandler, ExtensionRegistrar, ShapeProvider } from '../src/extensions/Contracts.ts';

// Plugin unit tests use only public domain objects and a registrar double.
const shapes: ShapeProvider[] = [];
const attributes: AttributeHandler[] = [];
const registrar: ExtensionRegistrar = {
  registerShape(value) { shapes.push(value); },
  registerAttributeHandler(value) { attributes.push(value); },
  registerCommand() { assert.fail('unexpected command registration'); },
  registerTreeDecorator() { assert.fail('unexpected tree registration'); }
};
new BoxPlugin().activate(registrar);
assert.deepEqual(shapes.map(shape => shape.name), ['box']);
assert.deepEqual(attributes.map(handler => handler.name), ['box-attributes']);
const provider = new BoxProvider();
const box = provider.create('n1', ['120', '100', '160', '60', '开始']);
assert.ok(box instanceof BoxShape);
assert.ok(box.isContainer());
assert.deepEqual(box.children().map(child => child.id), ['n1-rect', 'n1-label']);
assert.equal(box.children()[0].getAttr('fill'), '#4a90d9', 'official Phase 1 §4.4/§6.1 box template');
assert.equal(box.children()[1].summary(), 'text#n1-label  (140,135) "开始"');
assert.match(box.toSvg(), /data-kind="box"/);
const handler = new BoxAttributeHandler();
assert.ok(handler.handles(box, 'label'));
assert.ok(handler.handles(box, 'fill'));
assert.equal(handler.handles(new GroupShape('plain'), 'label'), false);
handler.apply(box, 'fill', '#f5a623');
handler.apply(box, 'label', '处理数据 v2');
assert.equal(box.children()[0].getAttr('fill'), '#f5a623');
assert.equal(box.children()[1].getAttr('text'), '处理数据 v2');
assert.equal(box.getAttr('fill'), undefined);
assert.throws(() => handler.apply(box, 'unknown', 'x'), /unknown attribute/);
assert.throws(() => handler.apply(new GroupShape('plain'), 'label', 'x'), /requires a box/);
box.move(10, 20);
assert.equal(box.children()[0].getAttr('x'), '130');
assert.equal(box.children()[1].getAttr('y'), '155');
const nested = provider.create('nested', ['1', '2', '3', '4', 'inner']);
box.addChild(nested);
box.scale(2);
assert.equal(nested.children()[0].getAttr('x'), '2');
const copy = box.clone();
assert.ok(copy instanceof BoxShape);
assert.ok(copy.children()[2] instanceof BoxShape);
assert.equal(copy.toSvg(), box.toSvg());
copy.setLabel('copy');
assert.equal(box.children()[1].getAttr('text'), '处理数据 v2');
assert.throws(() => box.removeChild(box.children()[0]), /cannot remove required component/);
assert.equal(box.removeChild(nested), 2);
assert.ok(provider.matches({ id: 'n1', attributes: { 'data-kind': 'box' } }));
assert.equal(provider.matches({ id: 'n1', attributes: {} }), false);
assert.ok(provider.read({ id: copy.id, attributes: { 'data-kind': 'box' }, children: copy.children().map(child => child.clone()) }) instanceof BoxShape);
for (const args of [[], ['1', '2', '3', '4'], ['NaN', '2', '3', '4', 'x'], ['1', '2', '-3', '4', 'x']]) {
  assert.throws(() => provider.create('bad', args));
}
for (const children of [[], [new RectShape('bad-rect', 0, 0, 1, 1)], [
  new TextShape('bad-rect', 0, 0, 'wrong type'), new TextShape('bad-label', 0, 0, '')
]]) {
  assert.throws(() => provider.read({ id: 'bad', attributes: {}, children }), /invalid box/);
}

// Subtree registration rejects every collision before writing any index entry.
for (const conflictingId of ['n1', 'n1-rect', 'n1-label']) {
  const document = new DocumentModel();
  document.add(new RectShape(conflictingId, 0, 0, 1, 1));
  const before = document.all().map(shape => shape.id);
  assert.throws(() => document.add(provider.create('n1', ['0', '0', '1', '1', 'text'])), /id already exists/);
  assert.deepEqual(document.all().map(shape => shape.id), before);
  assert.equal(document.root.children().length, 1);
}
const document = new DocumentModel();
const invalid = new GroupShape('duplicate');
invalid.addChild(new RectShape('same', 0, 0, 1, 1));
invalid.addChild(new TextShape('same', 0, 0, ''));
assert.throws(() => document.add(invalid), /id already exists: same/);
assert.equal(document.count(), 0);
console.log('box independent plugin tests passed');
