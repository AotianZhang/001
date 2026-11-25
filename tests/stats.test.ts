import assert from 'node:assert/strict';
import { StatsCommand, StatsPlugin } from '../src/plugins/stats/StatsPlugin.ts';
import { DocumentModel } from '../src/domain/Document.ts';
import { RectShape } from '../src/domain/RectShape.ts';
import { CircleShape } from '../src/domain/CircleShape.ts';
import { TextShape } from '../src/domain/TextShape.ts';
import { GroupShape } from '../src/domain/GroupShape.ts';
import type { Command, CommandContext, ExtensionRegistrar } from '../src/extensions/Contracts.ts';

const command = new StatsCommand();
assert.throws(() => command.execute([], { getDocument: () => undefined }), /no document/);
const document = new DocumentModel();
const context: CommandContext = { getDocument: () => document };
assert.equal(command.execute([], context), '(total 0, containers 0)');
document.add(new GroupShape('empty'));
assert.equal(command.execute([], context), '(total 0, containers 1)');
const box = new GroupShape('box', {}, 'box');
document.add(box);
document.add(new TextShape('label', 0, 0, 'hello'), box);
document.add(new RectShape('rect', 1, 2, 3, 4), box);
const nested = new GroupShape('nested');
document.add(nested, box);
document.add(new CircleShape('circle', 1, 2, 3), nested);
document.add(new TextShape('text', 1, 2, 'world'));
document.add(new RectShape('rect2', 1, 2, 3, 4));
const before = document.all().map(shape => shape.toSvg()).join('\n');
assert.equal(command.execute([], context), 'text: 2  rect: 2  circle: 1  (total 5, containers 3)');
assert.equal(document.all().map(shape => shape.toSvg()).join('\n'), before);
assert.throws(() => command.execute(['extra'], context), /stats accepts no arguments/);

let registered: Command | undefined;
const registrar: ExtensionRegistrar = {
  registerCommand(value) { registered = value; },
  registerShape() { assert.fail('unexpected shape registration'); },
  registerTreeDecorator() { assert.fail('unexpected decorator registration'); },
  registerAttributeHandler() { assert.fail('unexpected attribute registration'); }
};
new StatsPlugin().activate(registrar);
assert.equal(registered?.name, 'stats');
assert.equal(registered?.execute([], context), command.execute([], context));
console.log('stats plugin tests passed');
