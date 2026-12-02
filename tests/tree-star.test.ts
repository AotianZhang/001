import assert from 'node:assert/strict';
import { DocumentModel } from '../src/domain/Document.ts';
import { GroupShape } from '../src/domain/GroupShape.ts';
import { RectShape } from '../src/domain/RectShape.ts';
import { ModifiedStarDecorator, ModifiedStarPlugin } from '../src/plugins/tree-star/ModifiedStarPlugin.ts';
import type { DocumentEvent, ExtensionRegistrar, TreeDecorator } from '../src/extensions/Contracts.ts';

// No CLI, filesystem, other plugins, or real extension host is required.
const document = new DocumentModel();
const star = new ModifiedStarDecorator();
const send = (kind: DocumentEvent['kind']) => star.onDocumentEvent({ kind, document });
const marked = (id: string) => star.decorate(document.find(id)!, document);
send('initialized');
assert.equal(marked('__root'), undefined);
const outer = new GroupShape('outer');
const inner = new GroupShape('inner');
const rectangle = new RectShape('r', 1, 2, 3, 4);
document.add(outer);
document.add(inner, outer);
document.add(rectangle, inner);
send('changed');
for (const id of ['__root', 'outer', 'inner', 'r']) assert.equal(marked(id), '*', id);
send('saved');
const saved = document.clone();
for (const id of ['__root', 'outer', 'inner', 'r']) assert.equal(marked(id), undefined, id);
rectangle.setAttribute('fill', 'blue');
send('changed');
for (const id of ['__root', 'outer', 'inner', 'r']) assert.equal(marked(id), '*', id);
// Simulate undo by replacing all node instances, as the actual history does.
document.replace(saved);
send('changed');
for (const id of ['__root', 'outer', 'inner', 'r']) assert.equal(marked(id), undefined, id);
document.find('r')!.setAttribute('fill', 'blue');
send('changed');
assert.equal(marked('r'), '*');
document.find('r')!.setAttribute('fill', undefined);
send('changed');
assert.equal(marked('__root'), undefined, 'content equality clears dirty even without an undo command');
document.find('r')!.move(0, 0);
send('changed');
assert.equal(marked('r'), undefined, 'no-op edits do not mark content dirty');

document.width = 900;
send('changed');
assert.equal(marked('__root'), '*');
assert.equal(marked('r'), undefined);
document.width = saved.width;
document.path = 'another-file.svg';
send('changed');
assert.equal(marked('__root'), undefined, 'file path is not document content');

document.remove(document.find('r')!);
send('changed');
for (const id of ['__root', 'outer', 'inner']) assert.equal(marked(id), '*', id);
document.replace(saved);
send('changed');
assert.equal(marked('inner'), undefined);
const r = document.find('r')!;
r.parent!.removeChild(r);
(document.find('outer') as GroupShape).addChild(r);
send('changed');
for (const id of ['__root', 'outer', 'inner', 'r']) assert.equal(marked(id), '*', id);

send('loaded');
assert.equal(marked('__root'), undefined);
assert.equal(marked('r'), undefined);
document.find('r')!.move(1, 0);
send('changed');
assert.equal(marked('r'), '*');
send('saved');
assert.equal(marked('r'), undefined);

const empty = new DocumentModel(100, 80);
star.onDocumentEvent({ kind: 'initialized', document: empty });
assert.equal(star.decorate(empty.root, empty), undefined, 'init resets prior document state');
empty.add(new RectShape('r', 0, 0, 1, 1));
star.onDocumentEvent({ kind: 'changed', document: empty });
assert.equal(star.decorate(empty.find('r')!, empty), '*');
star.onDocumentEvent({ kind: 'saved', document: empty });
const second = new RectShape('second', 0, 0, 1, 1);
empty.add(second);
star.onDocumentEvent({ kind: 'saved', document: empty });
empty.root.removeChild(second);
empty.root.addChild(second, 0);
star.onDocumentEvent({ kind: 'changed', document: empty });
assert.equal(star.decorate(empty.root, empty), '*', 'reordering changes parent content');
assert.equal(star.decorate(second, empty), undefined, 'unchanged siblings keep their own content state');

const registrations: TreeDecorator[] = [];
const registrar: ExtensionRegistrar = {
  registerTreeDecorator(value) { registrations.push(value); },
  registerShape() { assert.fail('unexpected shape'); },
  registerCommand() { assert.fail('unexpected command'); },
  registerAttributeHandler() { assert.fail('unexpected attribute'); },
};
const plugin = new ModifiedStarPlugin();
plugin.activate(registrar);
plugin.activate(registrar);
assert.deepEqual(registrations.map(value => value.name), ['modified-star', 'modified-star']);
assert.notEqual(registrations[0], registrations[1], 'registrations must have separate state');
registrations[0].onDocumentEvent!({ kind: 'initialized', document: empty });
registrations[1].onDocumentEvent!({ kind: 'initialized', document: empty });
empty.find('r')!.move(5, 0);
registrations[0].onDocumentEvent!({ kind: 'changed', document: empty });
assert.equal(registrations[0].decorate(empty.root, empty), '*');
assert.equal(registrations[1].decorate(empty.root, empty), undefined);
console.log('modified-star independent state-machine tests passed');
