import type { Command, CommandContext, ExtensionPlugin } from '../../extensions/Contracts.ts';
import type { DirectoryAccess, DirectoryEntry } from './DirectoryAccess.ts';
import { NodeDirectoryAdapter } from './NodeDirectoryAdapter.ts';
import type { PluginEnvironment } from '../../extensions/Contracts.ts';

function compareNames(left: DirectoryEntry, right: DirectoryEntry): number {
  return left.name < right.name ? -1 : left.name > right.name ? 1 : 0;
}

export class DirCommand implements Command {
  readonly name = 'dir';
  readonly help = 'dir                    list current working directory';

  constructor(private readonly directory: DirectoryAccess, private readonly workingDirectory: string) {}

  execute(args: string[], _context: CommandContext): string {
    if (args.length !== 0) throw new Error('dir accepts no arguments');
    let entries: DirectoryEntry[];
    try {
      entries = this.directory.list(this.workingDirectory).filter(entry => entry.name !== '.' && entry.name !== '..');
    } catch {
      return `error: cannot read directory: ${this.workingDirectory}`;
    }

    const directories = entries.filter(entry => entry.kind === 'directory').sort(compareNames);
    const otherEntries = entries.filter(entry => entry.kind !== 'directory').sort(compareNames);
    const lines = [
      ...directories.map(entry => `[DIR]  ${entry.name}`),
      ...otherEntries.map(entry => `[FILE]  ${entry.name}`)
    ];
    return lines.length ? lines.join('\n') : '(empty directory)';
  }
}

export class DirPlugin implements ExtensionPlugin {
  readonly manifest = { name: '@svgframe/plugin-dir', contributes: { commands: ['dir'] } };
  constructor(private readonly directory: DirectoryAccess = new NodeDirectoryAdapter(), private readonly workingDirectory?: string) {}

  activate(registrar: Parameters<ExtensionPlugin['activate']>[0], _options?: unknown, environment?: PluginEnvironment): void {
    registrar.registerCommand(new DirCommand(this.directory, this.workingDirectory ?? environment?.workingDirectory ?? process.cwd()));
  }
}

export default new DirPlugin();
