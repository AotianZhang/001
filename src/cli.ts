import { createInterface } from 'node:readline';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApplication } from './application.ts';
import { StatsPlugin } from './plugins/stats/StatsPlugin.ts';
import { DirPlugin } from './plugins/dir/DirPlugin.ts';
import { NodeDirectoryAdapter } from './plugins/dir/NodeDirectoryAdapter.ts';
import { BoxPlugin } from './plugins/box/BoxPlugin.ts';
import { BoxTypeLabelPlugin } from './plugins/tree-box-type/BoxTypeLabelPlugin.ts';
import { ModifiedStarPlugin } from './plugins/tree-star/ModifiedStarPlugin.ts';
import { DemoNotePlugin } from './plugins/demo-note/DemoNotePlugin.ts';
import { loadCodePlugins, loadConfiguredPlugins, readCodeManifest } from './assembly/PluginLoader.ts';
import type { DirectoryAccess } from './plugins/dir/DirectoryAccess.ts';
import type { ExtensionPlugin, PluginDefinition } from './extensions/Contracts.ts';

export interface ApplicationOptions {
  stats?: boolean;
  dir?: boolean;
  box?: boolean;
  treeStar?: boolean;
  boxLabel?: boolean;
  directory?: DirectoryAccess;
  workingDirectory?: string;
  report?: (message: string) => void;
}

export function createDefaultApplication(options: ApplicationOptions = {}) {
  const definitions: PluginDefinition[] = [];
  const add = (plugin: ExtensionPlugin, manifestPath: string) => {
    definitions.push({ plugin, manifest: readCodeManifest(new URL(manifestPath, import.meta.url)) });
  };
  if (options.stats !== false) add(new StatsPlugin(), './plugins/stats/package.json');
  if (options.dir !== false) add(new DirPlugin(options.directory ?? new NodeDirectoryAdapter(), options.workingDirectory), './plugins/dir/package.json');
  if (options.box !== false) add(new BoxPlugin(), './plugins/box/package.json');
  if (options.boxLabel !== false) add(new BoxTypeLabelPlugin(), './plugins/tree-box-type/package.json');
  if (options.treeStar !== false) add(new ModifiedStarPlugin(), './plugins/tree-star/package.json');
  add(new DemoNotePlugin(), './plugins/demo-note/package.json');
  const app = createApplication([], { workingDirectory: options.workingDirectory ?? process.cwd() });
  loadCodePlugins(definitions, app, options.report ?? console.log);
  return app;
}

export async function createConfiguredApplication(configPath: string, options: Pick<ApplicationOptions, 'workingDirectory' | 'report'> = {}) {
  const app = createApplication([], { workingDirectory: options.workingDirectory ?? process.cwd() });
  await loadConfiguredPlugins(configPath, app, options.report ?? console.log);
  return app;
}

let application: ReturnType<typeof createDefaultApplication> | undefined;
export function execute(line: string): string | undefined {
  application ??= createDefaultApplication();
  return application.execute(line);
}

async function main(): Promise<void> {
  const flags = process.argv.slice(2);
  const configIndex = flags.indexOf('--config');
  if (configIndex >= 0) {
    if (configIndex + 1 >= flags.length || flags[configIndex + 1].startsWith('--')) throw new Error('--config requires a file path');
    if (flags.length !== 2) throw new Error('--config cannot be combined with plugin switches');
  }
  const allowed = new Set(['--no-stats', '--no-dir', '--no-box', '--no-tree-star', '--no-box-label']);
  for (const flag of configIndex >= 0 ? [] : flags) {
    if (!allowed.has(flag)) throw new Error(`unknown option: ${flag}`);
  }
  const app = configIndex >= 0 ? await createConfiguredApplication(flags[configIndex + 1]) : createDefaultApplication({
    stats: !flags.includes('--no-stats'), dir: !flags.includes('--no-dir'), box: !flags.includes('--no-box'),
    treeStar: !flags.includes('--no-tree-star'), boxLabel: !flags.includes('--no-box-label'),
  });
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: !!process.stdin.isTTY });
  if (process.stdin.isTTY) console.log("svg-editor 0.1 — type 'help' for commands");
  rl.setPrompt('svg> ');
  if (process.stdin.isTTY) rl.prompt();
  rl.on('line', line => {
    if (!line.trim().startsWith('#')) {
      try {
        const output = app.execute(line.trim());
        if (output !== undefined) console.log(output);
      } catch (error) {
        console.log(`error: ${(error as Error).message}`);
      }
    }
    if (process.stdin.isTTY) rl.prompt();
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(`error: ${(error as Error).message}`); process.exitCode = 1; });
}
