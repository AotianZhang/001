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
import type { DirectoryAccess } from './plugins/dir/DirectoryAccess.ts';
import type { ExtensionPlugin } from './extensions/Contracts.ts';

export interface ApplicationOptions {
  stats?: boolean;
  dir?: boolean;
  box?: boolean;
  treeStar?: boolean;
  boxLabel?: boolean;
  directory?: DirectoryAccess;
  workingDirectory?: string;
}

export function createDefaultApplication(options: ApplicationOptions = {}) {
  const plugins: ExtensionPlugin[] = [];
  if (options.stats !== false) plugins.push(new StatsPlugin());
  if (options.dir !== false) plugins.push(new DirPlugin(options.directory ?? new NodeDirectoryAdapter(), options.workingDirectory ?? process.cwd()));
  if (options.box !== false) plugins.push(new BoxPlugin());
  if (options.boxLabel !== false) plugins.push(new BoxTypeLabelPlugin());
  if (options.treeStar !== false) plugins.push(new ModifiedStarPlugin());
  return createApplication(plugins);
}

const application = createDefaultApplication();
export const execute = application.execute;

function main(): void {
  const flags = process.argv.slice(2);
  const allowed = new Set(['--no-stats', '--no-dir', '--no-box', '--no-tree-star', '--no-box-label']);
  for (const flag of flags) {
    if (!allowed.has(flag)) throw new Error(`unknown option: ${flag}`);
  }
  const app = createDefaultApplication({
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
  try { main(); } catch (error) { console.error(`error: ${(error as Error).message}`); process.exitCode = 1; }
}
