import assert from 'node:assert/strict';
import { ExtensionHost } from '../src/extensions/ExtensionHost.ts';
import { DocumentModel } from '../src/domain/Document.ts';
import { RectShape } from '../src/domain/RectShape.ts';
import type { ExtensionPlugin, ExtensionRegistrar, PluginManifest } from '../src/extensions/Contracts.ts';
import { loadCodePlugins } from '../src/assembly/PluginLoader.ts';

const host = new ExtensionHost();
const noDocument = { getDocument: () => undefined };
const command = (name: string) => ({ name, help: name, execute: () => name });
const provider = (name: string) => ({ name, svgTag: name, create: (id: string) => new RectShape(id, 0, 0, 1, 1), read: (data: { id: string }) => new RectShape(data.id, 0, 0, 1, 1) });
const decorator = (name: string) => ({ name, decorate: () => undefined });
const handler = (name: string) => ({ name, handles: () => false, apply: () => {} });
const plugin = (name: string, contributes: PluginManifest['contributes'], activate: ExtensionPlugin['activate']): ExtensionPlugin => ({
  manifest: { name, contributes }, activate,
});
host.activate(plugin('stable', { commands: ['stable'] }, registrar => registrar.registerCommand(command('stable'))));
const stable = host.contributions();
assert.throws(() => host.activate(plugin('bad-manifest', { commands: ['declared'] }, registrar => {
  registrar.registerCommand(command('temporary'));
})), /plugin manifest mismatch: bad-manifest \(declared: .*registered:/);
assert.deepEqual(host.contributions(), stable);

const all = { shapes: ['s'], commands: ['c'], decorators: ['d'], attributes: ['a'] };
const registerAll = (registrar: ExtensionRegistrar) => {
  registrar.registerShape(provider('s'));
  registrar.registerCommand(command('c'));
  registrar.registerTreeDecorator(decorator('d'));
  registrar.registerAttributeHandler(handler('a'));
};
assert.throws(() => host.activate(plugin('throwing', all, registrar => {
  registerAll(registrar);
  throw new Error('boom');
})), /^Error: plugin failed to activate: throwing \(boom\)$/);
assert.deepEqual(host.contributions(), stable, 'all four categories must roll back');
host.activate(plugin('all-four', all, registerAll));
const accepted = host.contributions();
for (const category of ['shapes', 'commands', 'decorators', 'attributes'] as const) {
  const duplicate: ExtensionPlugin = plugin('duplicate-' + category, {}, registrar => {
    registrar.registerCommand(command('temporary'));
    if (category === 'shapes') registrar.registerShape(provider('s'));
    if (category === 'commands') registrar.registerCommand(command('c'));
    if (category === 'decorators') registrar.registerTreeDecorator(decorator('d'));
    if (category === 'attributes') registrar.registerAttributeHandler(handler('a'));
  });
  assert.throws(() => host.activate(duplicate), new RegExp(`duplicate registration: ${category}/`));
  assert.deepEqual(host.contributions(), accepted);
}
assert.throws(() => host.activate(plugin('internal-duplicate', { commands: ['repeat'] }, registrar => {
  registrar.registerCommand(command('repeat'));
  registrar.registerCommand(command('repeat'));
})), /duplicate registration: commands\/repeat/);
assert.deepEqual(host.contributions(), accepted);
assert.throws(() => host.activate(plugin('swallowed-duplicate', {}, registrar => {
  try { registrar.registerCommand(command('stable')); } catch {}
})), /duplicate registration: commands\/stable/);
assert.deepEqual(host.contributions(), accepted, 'plugins cannot swallow a registration error to become accepted');

host.activate(plugin('order', { commands: ['z', 'y'] }, registrar => {
  registrar.registerCommand(command('y'));
  registrar.registerCommand(command('z'));
}));
assert.deepEqual(host.commandsList().slice(-2).map(value => value.name), ['y', 'z'], 'set equality ignores manifest order, registration order is preserved');
host.activate(plugin('empty', undefined, () => {}));
assert.throws(() => host.activate(plugin('invalid-extension', { commands: ['bad'] }, registrar => {
  registrar.registerCommand({ name: 'bad', help: 'bad' } as never);
})), /missing execute/);
let escaped: ExtensionRegistrar | undefined;
host.activate(plugin('closed', {}, registrar => { escaped = registrar; }));
assert.throws(() => escaped!.registerCommand(command('late')), /registrar is closed/);
assert.equal(host.command('late'), undefined);
assert.throws(() => host.activate(plugin('async', {}, async registrar => {
  registrar.registerCommand(command('async-temp'));
})), /activate must be synchronous/);
assert.equal(host.command('async-temp'), undefined);

const errors: string[] = [];
const later: ExtensionPlugin = plugin('later', { commands: ['later'] }, registrar => registrar.registerCommand(command('later')));
loadCodePlugins([
  { plugin: plugin('code-wrong', { shapes: ['wrong'] }, () => {}), manifest: { name: 'code-wrong', contributes: { shapes: ['wrong'] } } },
  { plugin: later, manifest: later.manifest! },
], { installPlugin: definition => host.activate(definition.plugin, definition.manifest, definition.options) }, message => errors.push(message));
assert.match(errors[0], /^error: plugin manifest mismatch: code-wrong/);
assert.equal(host.command('later')!.execute([], noDocument), 'later');

let observed: unknown;
const optionPlugin: ExtensionPlugin = plugin('options', {}, (_registrar, options, environment) => { observed = { options, environment }; });
host.activate(optionPlugin, optionPlugin.manifest, { fill: 'red' }, { workingDirectory: 'fixed' });
assert.deepEqual(observed, { options: { fill: 'red' }, environment: { workingDirectory: 'fixed' } });
const invalidManifest = { name: 'invalid', contributes: { commands: ['x', 'x'] } };
assert.throws(() => host.activate(optionPlugin, invalidManifest), /invalid contributes/);
assert.throws(() => host.activate(optionPlugin, { name: 'invalid', contributes: { unknown: [] } } as never), /invalid contributes/);
const doc = new DocumentModel();
host.notifyDocument({ kind: 'initialized', document: doc });
console.log('atomic activation, manifest parity, duplicate rollback, options and registrar tests passed');
