import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createApplication } from '../src/application.ts';
import { loadConfiguredPlugins, loadCodePlugins, readCodeManifest } from '../src/assembly/PluginLoader.ts';
import type { ExtensionPlugin, PluginDefinition } from '../src/extensions/Contracts.ts';

const temporary = mkdtempSync(join(tmpdir(), 'svg-plugin-loader-'));
const configDirectory = join(temporary, 'configuration');
mkdirSync(configDirectory);
function write(path: string, content: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}
function fixture(folder: string, name: string, source: string, contributes: object = {}, metadata: object = {}): string {
  const location = join(configDirectory, folder);
  write(join(location, 'package.json'), JSON.stringify({ name, type: 'module', main: 'index.mjs', contributes, ...metadata }));
  write(join(location, 'index.mjs'), source);
  return location;
}
const command = (name: string) => `{name:${JSON.stringify(name)},help:${JSON.stringify(name)},execute:()=>${JSON.stringify(name)}}`;
const succeed = (name: string) => `export default {activate(r){r.registerCommand(${command(name)});}};`;
const config = join(configDirectory, 'plugins.json');
const run = async (plugins: unknown[]) => {
  write(config, JSON.stringify({ plugins }));
  const app = createApplication();
  const errors: string[] = [];
  await loadConfiguredPlugins(config, app, message => errors.push(message));
  return { app, errors };
};
try {
  fixture('ok', 'ok-plugin', succeed('ok'), { commands: ['ok'] });
  fixture('after', 'after-plugin', succeed('after'), { commands: ['after'] });
  fixture('named-only', 'named-only', 'export const value = 1;');
  fixture('mismatch', 'mismatch-plugin', succeed('ghost'), { commands: ['declared'] });
  fixture('throwing', 'throwing-plugin', `export default {activate(r){r.registerCommand(${command('ghost')});throw new Error('boom');}};`, { commands: ['ghost'] });
  fixture('duplicate', 'duplicate-plugin', `export default {activate(r){r.registerCommand(${command('ghost')});r.registerCommand(${command('ok')});}};`, { commands: ['ghost', 'ok'] });
  fixture('internal-duplicate', 'internal-duplicate', `export default {activate(r){r.registerCommand(${command('ghost')});r.registerCommand(${command('ghost')});}};`, { commands: ['ghost'] });
  fixture('dependency', 'dependency-plugin', "import './missing-dependency.mjs'; export default {activate(){}};");
  fixture('evaluation', 'evaluation-plugin', "throw new Error('evaluation boom'); export default {activate(){}};");
  fixture('invalid-default', 'invalid-default', 'export default null;');
  fixture('invalid-class', 'invalid-class', 'export default class Plugin {activate(){}}');
  fixture('bad-manifest', 'bad-manifest', succeed('ghost'), { commands: ['ghost', 'ghost'] });
  fixture('empty', 'empty-plugin', 'export default {activate(){}};');
  write(join(configDirectory, 'empty/package.json'), JSON.stringify({ name: 'empty-plugin', type: 'module', main: 'index.mjs' }));
  fixture('broken-main', 'broken-main', '', {}, { main: 'absent.mjs' });

  const matrix: [string, RegExp][] = [
    ['./not-installed', /^error: plugin not found: \.\/not-installed$/],
    ['./named-only', /^error: plugin has no default export: \.\/named-only$/],
    ['./mismatch', /^error: plugin manifest mismatch: mismatch-plugin \(declared: .*registered:/],
    ['./throwing', /^error: plugin failed to activate: throwing-plugin \(boom\)$/],
    ['./duplicate', /^error: duplicate registration: commands\/ok$/],
    ['./internal-duplicate', /^error: duplicate registration: commands\/ghost$/],
    ['./dependency', /^error: plugin failed to activate: dependency-plugin \(/],
    ['./evaluation', /^error: plugin failed to activate: evaluation-plugin \(evaluation boom\)$/],
    ['./invalid-default', /^error: plugin failed to activate: invalid-default \(/],
    ['./invalid-class', /^error: plugin failed to activate: invalid-class \(/],
    ['./bad-manifest', /^error: plugin failed to activate:/],
    ['./broken-main', /^error: plugin failed to activate:/],
  ];
  for (const [module, expected] of matrix) {
    const { app, errors } = await run([{ module: './ok' }, { module }, { module: './after' }]);
    assert.equal(errors.length, 1, module + JSON.stringify(errors));
    assert.match(errors[0], expected);
    assert.equal(app.execute('ok'), 'ok');
    assert.equal(app.execute('after'), 'after', 'failure must not stop later plugins');
    assert.throws(() => app.execute('ghost'), /unknown command/);
    assert.throws(() => app.execute('declared'), /unknown command/);
    app.execute('init');
    assert.equal(app.execute('tree'), 'svg (800x600)');
  }
  const disabled = await run([{ module: './not-installed', enabled: false }, { module: './evaluation', enabled: false }, { module: './empty' }]);
  assert.deepEqual(disabled.errors, []);

  const invalidValues: unknown[] = [
    null, [], {}, { plugins: {} }, { plugins: [null] }, { plugins: [{ module: '' }] },
    { plugins: [{ module: './ok', enabled: 'false' }] },
    { plugins: [{ module: './ok' }, { module: 1 }] },
    { plugins: [], unknown: true }, { plugins: [{ module: './ok', unknown: true }] },
  ];
  for (const value of invalidValues) {
    write(config, JSON.stringify(value));
    const app = createApplication();
    const errors: string[] = [];
    await loadConfiguredPlugins(config, app, message => errors.push(message));
    assert.deepEqual(errors, ['error: invalid plugin config']);
    assert.throws(() => app.execute('ok'), /unknown command/);
    assert.match(app.execute('help')!, /^init/m);
  }
  write(config, '{invalid json');
  const malformedErrors: string[] = [];
  await loadConfiguredPlugins(config, createApplication(), message => malformedErrors.push(message));
  await loadConfiguredPlugins(join(configDirectory, 'missing-config.json'), createApplication(), message => malformedErrors.push(message));
  assert.deepEqual(malformedErrors, ['error: invalid plugin config', 'error: invalid plugin config']);

  fixture('options', 'option-plugin', `export default {activate(r,options,environment){
    r.registerCommand({name:'options',help:'options',execute:()=>JSON.stringify({options,cwd:environment.workingDirectory})});
  }};`, { commands: ['options'] });
  write(config, JSON.stringify({ plugins: [{ module: './options', options: { fill: '#f5a623', label: '标题' } }] }));
  const optionApp = createApplication([], { workingDirectory: 'fixed-cwd' });
  const optionErrors: string[] = [];
  await loadConfiguredPlugins(config, optionApp, message => optionErrors.push(message));
  assert.deepEqual(optionErrors, []);
  assert.deepEqual(JSON.parse(optionApp.execute('options')!), { options: { fill: '#f5a623', label: '标题' }, cwd: 'fixed-cwd' });

  // Standard package resolution includes scoped packages and subpath exports.
  fixture('node_modules/@test/plugin', '@test/plugin', succeed('package-command'), { commands: ['package-command'] }, { exports: { '.': './index.mjs', './extra': './index.mjs' } });
  const packageResult = await run([{ module: '@test/plugin/extra' }]);
  assert.deepEqual(packageResult.errors, []);
  assert.equal(packageResult.app.execute('package-command'), 'package-command');
  const missingPackage = await run([{ module: '@test/absent' }]);
  assert.deepEqual(missingPackage.errors, ['error: plugin not found: @test/absent']);
  fixture('node_modules/@test/import-only', '@test/import-only', succeed('import-only'), { commands: ['import-only'] }, { exports: { import: './index.mjs' } });
  const importOnly = await run([{ module: '@test/import-only' }]);
  assert.deepEqual(importOnly.errors, []);
  assert.equal(importOnly.app.execute('import-only'), 'import-only');
  fixture('node_modules/@test/broken', '@test/broken', '', {}, { main: 'absent.mjs' });
  const brokenPackage = await run([{ module: '@test/broken' }]);
  assert.match(brokenPackage.errors[0], /^error: plugin failed to activate:/, 'an installed package with a missing entry must not be misreported as absent');
  const absoluteResult = await run([{ module: join(configDirectory, 'ok/index.mjs') }]);
  assert.deepEqual(absoluteResult.errors, []);
  assert.equal(absoluteResult.app.execute('ok'), 'ok');

  // The same declared plugin and the same failing manifest use the exact activation path in A and B.
  const definitions: PluginDefinition[] = [];
  for (const folder of ['ok', 'mismatch', 'after']) {
    const loaded = await import(pathToFileURL(join(configDirectory, folder, 'index.mjs')).href);
    definitions.push({ plugin: loaded.default as ExtensionPlugin, manifest: readCodeManifest(pathToFileURL(join(configDirectory, folder, 'package.json'))) });
  }
  const codeApp = createApplication();
  const codeErrors: string[] = [];
  loadCodePlugins(definitions, codeApp, message => codeErrors.push(message));
  const configured = await run([{ module: './ok' }, { module: './mismatch' }, { module: './after' }]);
  assert.deepEqual(codeErrors, configured.errors);
  assert.deepEqual(codeApp.contributions(), configured.app.contributions());
  assert.equal(codeApp.execute('help'), configured.app.execute('help'));
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
console.log('configuration resolution, diagnostics, recovery, packages, options, and code/config parity tests passed');
