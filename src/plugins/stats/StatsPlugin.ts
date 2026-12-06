import type { Command, CommandContext, ExtensionPlugin } from '../../extensions/Contracts.ts';
import type { Shape } from '../../domain/Shape.ts';

export class StatsCommand implements Command {
  readonly name = 'stats';
  readonly help = 'stats                  count leaf shapes and containers';

  execute(args: string[], context: CommandContext): string {
    if (args.length !== 0) throw new Error('stats accepts no arguments');
    const document = context.getDocument();
    if (!document) throw new Error("no document. use 'init' or 'read' first");

    const counts = new Map<string, number>();
    let total = 0;
    let containers = 0;
    const visit = (shape: Shape): void => {
      const children = shape.children();
      if (shape.isContainer()) {
        if (shape !== document.root) containers++;
        for (const child of children) visit(child);
        return;
      }
      counts.set(shape.type, (counts.get(shape.type) ?? 0) + 1);
      total++;
    };
    for (const child of document.root.children()) visit(child);

    const summary = [...counts].map(([type, count]) => `${type}: ${count}`).join('  ');
    return `${summary ? `${summary}  ` : ''}(total ${total}, containers ${containers})`;
  }
}

export class StatsPlugin implements ExtensionPlugin {
  readonly manifest = { name: '@svgframe/plugin-stats', contributes: { commands: ['stats'] } };
  activate(registrar: Parameters<ExtensionPlugin['activate']>[0]): void {
    registrar.registerCommand(new StatsCommand());
  }
}

export default new StatsPlugin();
