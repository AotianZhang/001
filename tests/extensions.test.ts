import assert from 'node:assert/strict';
import { DocumentModel } from '../src/domain/Document.ts';
import { ShapeFactory } from '../src/domain/ShapeFactory.ts';
import { RectShape } from '../src/domain/RectShape.ts';
import { BuiltinShapePlugin } from '../src/extensions/BuiltinShapePlugin.ts';
import { ExtensionHost } from '../src/extensions/ExtensionHost.ts';
import type { ExtensionPlugin } from '../src/extensions/Contracts.ts';

const host = new ExtensionHost();
host.activate(new BuiltinShapePlugin());
const factory = new ShapeFactory(host);

assert.equal(host.shapeProviders().length, 6);
assert.equal(factory.create('rect', 'r1', ['1', '2', '30', '40', 'red']).summary(), 'rect#r1  x=1 y=2 w=30 h=40 fill=red');
assert.equal(factory.read('circle', { id: 'c1', attributes: { cx: '4', cy: '5', r: '6' } })?.summary(), 'circle#c1  cx=4 cy=5 r=6');

host.registerShape({
  name: 'diamond',
  svgTag: 'polygon',
  create: (id, args) => new RectShape(id, Number(args[0]), Number(args[1]), 1, 1),
  read: data => new RectShape(data.id, Number(data.attributes.x), Number(data.attributes.y), 1, 1)
});
assert.equal(factory.create('diamond', 'd1', ['7', '8']).summary(), 'rect#d1  x=7 y=8 w=1 h=1');

const commandPlugin: ExtensionPlugin = {
  manifest: {name: 'test-command', contributes: {commands:['probe'], decorators:['test-marker'], attributes:['test-fill']}},
  activate(registrar) {
    registrar.registerCommand({ name: 'probe', help: 'probe command', execute: args => args.join(':') });
    registrar.registerTreeDecorator({ name: 'test-marker', decorate: shape => shape.id === 'r1' ? '[test]' : undefined });
    registrar.registerAttributeHandler({
      name: 'test-fill',
      handles: (shape, attribute) => shape.id === 'r1' && attribute === 'fill',
      apply: (shape, _attribute, value) => { shape.setAttribute('fill', `test-${value}`); }
    });
  }
};
host.activate(commandPlugin);
assert.equal(host.command('probe')?.execute(['a', 'b'], { getDocument: () => undefined }), 'a:b');

const document = new DocumentModel();
const rectangle = new RectShape('r1', 0, 0, 10, 10);
document.add(rectangle);
const registeredHandler = host.attributeHandlers().find(handler => handler.name === 'test-fill');
if (!registeredHandler) throw new Error('test attribute handler was not registered');
assert.ok(registeredHandler.handles(rectangle, 'fill'));
registeredHandler.apply(rectangle, 'fill', 'blue');
assert.equal(rectangle.getAttr('fill'), 'test-blue');
assert.equal(host.treeDecorators()[0].decorate(rectangle, document), '[test]');

assert.throws(() => host.registerCommand({ name: 'probe', help: '', execute: () => '' }), /duplicate registration: commands\/probe/);
assert.throws(() => host.registerShape(host.shape('rect')!), /duplicate registration: shapes\/rect/);

console.log('extension tests passed');
