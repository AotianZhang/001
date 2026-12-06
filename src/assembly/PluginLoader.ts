import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve as resolveModule } from 'import-meta-resolve';
import { validateManifest } from '../extensions/PluginManifest.ts';
import type { ExtensionPlugin, PluginDefinition, PluginManifest } from '../extensions/Contracts.ts';

export interface PluginConfigEntry {
  readonly module: string;
  readonly enabled?: boolean;
  readonly options?: unknown;
}
export interface PluginTarget { installPlugin(definition: PluginDefinition): void; }
export type PluginDiagnostic = (message: string) => void;

function reason(error: unknown): string { return error instanceof Error ? error.message : String(error); }
function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function readPluginConfig(path: string): readonly PluginConfigEntry[] {
  const value: unknown = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
  if (!isRecord(value) || !Array.isArray(value.plugins) || Object.keys(value).some(key => key !== 'plugins')) throw new Error('invalid plugin config');
  for (const entry of value.plugins) {
    if (!isRecord(entry) || typeof entry.module !== 'string' || !entry.module.trim()
      || entry.enabled !== undefined && typeof entry.enabled !== 'boolean'
      || Object.keys(entry).some(key => !['module', 'enabled', 'options'].includes(key))) {
      throw new Error('invalid plugin config');
    }
  }
  return value.plugins as unknown as PluginConfigEntry[];
}

class PluginNotFound extends Error {}

function findManifest(entry: string): string {
  let directory = dirname(entry);
  while (true) {
    const candidate = join(directory, 'package.json');
    if (existsSync(candidate)) return candidate;
    const parent = dirname(directory);
    if (parent === directory) throw new Error('plugin package.json not found');
    directory = parent;
  }
}

function resolveEntry(specifier: string, configDirectory: string): { entry: string; manifestPath: string } {
  if (specifier.startsWith('.') || isAbsolute(specifier)) {
    let candidate = resolve(configDirectory, specifier);
    if (!existsSync(candidate)) throw new PluginNotFound();
    if (statSync(candidate).isDirectory()) {
      const manifestPath = join(candidate, 'package.json');
      const metadata: unknown = JSON.parse(readFileSync(manifestPath, 'utf8').replace(/^\uFEFF/, ''));
      if (!isRecord(metadata)) throw new Error('invalid plugin package.json');
      const main = typeof metadata.main === 'string' ? metadata.main : 'index.js';
      candidate = resolve(candidate, main);
      if (!existsSync(candidate)) throw new Error(`plugin entry not found: ${main}`);
      return { entry: candidate, manifestPath };
    }
    return { entry: candidate, manifestPath: findManifest(candidate) };
  }
  let entry: string;
  try { entry = fileURLToPath(resolveModule(specifier, pathToFileURL(join(configDirectory, '__plugin_resolver__.mjs')).href)); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ERR_MODULE_NOT_FOUND') {
      const packageName = specifier.match(/^(?:@[^/]+\/)?[^/]+/)?.[0];
      let directory = configDirectory;
      let installed = false;
      while (packageName) {
        if (existsSync(join(directory, 'node_modules', packageName))) { installed = true; break; }
        const parent = dirname(directory);
        if (parent === directory) break;
        directory = parent;
      }
      if (!installed) throw new PluginNotFound();
    }
    throw error;
  }
  if (!isAbsolute(entry)) throw new Error('a plugin must resolve to a filesystem module');
  return { entry, manifestPath: findManifest(entry) };
}

export function readCodeManifest(url: URL): PluginManifest {
  return validateManifest(JSON.parse(readFileSync(url, 'utf8').replace(/^\uFEFF/, '')));
}

export function loadCodePlugins(definitions: readonly PluginDefinition[], target: PluginTarget, report: PluginDiagnostic): void {
  for (const definition of definitions) {
    try { target.installPlugin(definition); }
    catch (error) { report(`error: ${reason(error)}`); }
  }
}

export async function loadConfiguredPlugins(configPath: string, target: PluginTarget, report: PluginDiagnostic): Promise<void> {
  const absolute = resolve(configPath);
  let entries: readonly PluginConfigEntry[];
  try { entries = readPluginConfig(absolute); }
  catch { report('error: invalid plugin config'); return; }
  for (const configured of entries) {
    if (configured.enabled === false) continue;
    let name = configured.module;
    try {
      const resolved = resolveEntry(configured.module, dirname(absolute));
      const manifest = validateManifest(JSON.parse(readFileSync(resolved.manifestPath, 'utf8').replace(/^\uFEFF/, '')));
      name = manifest.name;
      const module: Record<string, unknown> = await import(pathToFileURL(resolved.entry).href);
      if (!Object.hasOwn(module, 'default')) {
        report(`error: plugin has no default export: ${configured.module}`);
        continue;
      }
      const plugin = module.default;
      if (!isRecord(plugin) || typeof plugin.activate !== 'function') throw new Error('default export must be a plugin instance with activate');
      target.installPlugin({ plugin: plugin as unknown as ExtensionPlugin, manifest, options: configured.options });
    } catch (error) {
      if (error instanceof PluginNotFound) report(`error: plugin not found: ${configured.module}`);
      else if (error instanceof Error && /^(duplicate registration: |plugin manifest mismatch: |plugin failed to activate: )/.test(error.message)) report(`error: ${error.message}`);
      else report(`error: plugin failed to activate: ${name} (${reason(error)})`);
    }
  }
}
