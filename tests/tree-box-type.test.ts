import assert from 'node:assert/strict';
import { DocumentModel } from '../src/domain/Document.ts';
import { GroupShape } from '../src/domain/GroupShape.ts';
import { RectShape } from '../src/domain/RectShape.ts';
import { BoxTypeLabelDecorator, BoxTypeLabelPlugin } from '../src/plugins/tree-box-type/BoxTypeLabelPlugin.ts';
import type { ExtensionRegistrar, TreeDecorator } from '../src/extensions/Contracts.ts';

// The type label depends only on the public container abstraction, not the box plugin.
const document = new DocumentModel();
const label = new BoxTypeLabelDecorator();
const box = new GroupShape('b', {}, 'box');
assert.equal(label.decorate(box, document), '(box)');
assert.equal(label.decorate(document.root, document), undefined);
assert.equal(label.decorate(new GroupShape('plain'), document), undefined);
assert.equal(label.decorate(new GroupShape('other', {}, 'custom'), document), undefined);
assert.equal(label.decorate(new RectShape('rect', 0, 0, 1, 1), document), undefined);
assert.equal(box.summary(), 'g#b', 'labels must not be embedded in the domain summary');
const registrations: TreeDecorator[] = [];
const registrar: ExtensionRegistrar = {
  registerTreeDecorator(value) { registrations.push(value); },
  registerShape() { assert.fail('unexpected shape'); },
  registerCommand() { assert.fail('unexpected command'); },
  registerAttributeHandler() { assert.fail('unexpected attribute'); },
};
new BoxTypeLabelPlugin().activate(registrar);
assert.equal(registrations[0].name, 'box-type-label');
assert.equal(registrations[0].decorate(box, document), '(box)');
console.log('box type-label independent tests passed');
