import type { DocumentEvent, ExtensionPlugin, ExtensionRegistrar, ShapeProvider, Command, TreeDecorator, AttributeHandler } from './Contracts.ts';

export class ExtensionHost implements ExtensionRegistrar {
  private readonly shapes = new Map<string, ShapeProvider>();
  private readonly commands = new Map<string, Command>();
  private readonly decorators = new Map<string, TreeDecorator>();
  private readonly attributes = new Map<string, AttributeHandler>();

  registerShape(provider: ShapeProvider): void {
    this.add(this.shapes, provider.name, provider, 'shape');
  }

  registerCommand(command: Command): void {
    this.add(this.commands, command.name, command, 'command');
  }

  registerTreeDecorator(decorator: TreeDecorator): void {
    this.add(this.decorators, decorator.name, decorator, 'tree decorator');
  }

  registerAttributeHandler(handler: AttributeHandler): void {
    this.add(this.attributes, handler.name, handler, 'attribute handler');
  }

  activate(plugin: ExtensionPlugin): void {
    plugin.activate(this);
  }

  shape(name: string): ShapeProvider | undefined { return this.shapes.get(name); }
  command(name: string): Command | undefined { return this.commands.get(name); }
  treeDecorators(): readonly TreeDecorator[] { return [...this.decorators.values()]; }
  attributeHandlers(): readonly AttributeHandler[] { return [...this.attributes.values()]; }
  shapeProviders(): readonly ShapeProvider[] { return [...this.shapes.values()]; }
  commandsList(): readonly Command[] { return [...this.commands.values()]; }

  notifyDocument(event: DocumentEvent): void {
    for (const decorator of this.decorators.values()) decorator.onDocumentEvent?.(event);
  }

  private add<T>(registry: Map<string, T>, name: string, value: T, category: string): void {
    if (!name.trim()) throw new Error(`${category} name must not be empty`);
    if (registry.has(name)) throw new Error(`duplicate registration: ${category}/${name}`);
    registry.set(name, value);
  }
}
