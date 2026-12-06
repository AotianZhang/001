import type { DocumentEvent, ExtensionPlugin, ExtensionRegistrar, ShapeProvider, Command, TreeDecorator, AttributeHandler, PluginManifest, PluginEnvironment, Contributions, ExtensionCategory } from './Contracts.ts';
import { emptyContributions, normalizeContributions, validateManifest } from './PluginManifest.ts';

export class DuplicateRegistrationError extends Error {}

export class ExtensionHost implements ExtensionRegistrar {
  private readonly shapes = new Map<string, ShapeProvider>();
  private readonly commands = new Map<string, Command>();
  private readonly decorators = new Map<string, TreeDecorator>();
  private readonly attributes = new Map<string, AttributeHandler>();

  registerShape(provider: ShapeProvider): void { this.add(this.shapes, provider, 'shapes', ['create', 'read']); }
  registerCommand(command: Command): void { this.add(this.commands, command, 'commands', ['execute']); }
  registerTreeDecorator(decorator: TreeDecorator): void { this.add(this.decorators, decorator, 'decorators', ['decorate']); }
  registerAttributeHandler(handler: AttributeHandler): void { this.add(this.attributes, handler, 'attributes', ['handles', 'apply']); }

  activate(plugin: ExtensionPlugin, manifest: PluginManifest | undefined = plugin.manifest, options?: unknown, environment?: PluginEnvironment): void {
    const name = manifest?.name ?? plugin.constructor?.name ?? 'anonymous';
    const staged = new ExtensionHost();
    let active = true;
    let registrationFailure: unknown;
    const register = <T extends { readonly name: string }>(category: ExtensionCategory, value: T, action: () => void) => {
      if (!active) throw new Error('plugin registrar is closed');
      try {
        if (this.contributions()[category].includes(value.name)) throw new DuplicateRegistrationError(`duplicate registration: ${category}/${value.name}`);
        action();
      } catch (error) { registrationFailure = error; throw error; }
    };
    const registrar: ExtensionRegistrar = {
      registerShape: value => register('shapes', value, () => staged.registerShape(value)),
      registerCommand: value => register('commands', value, () => staged.registerCommand(value)),
      registerTreeDecorator: value => register('decorators', value, () => staged.registerTreeDecorator(value)),
      registerAttributeHandler: value => register('attributes', value, () => staged.registerAttributeHandler(value)),
    };
    try {
      const declared = normalizeContributions(validateManifest(manifest));
      const result: unknown = plugin.activate(registrar, options, environment);
      if (result && typeof (result as PromiseLike<unknown>).then === 'function') {
        Promise.resolve(result).catch(() => {});
        throw new Error('activate must be synchronous');
      }
      if (registrationFailure) throw registrationFailure;
      const registered = staged.contributions();
      if (JSON.stringify(declared) !== JSON.stringify(registered)) {
        throw new Error(`plugin manifest mismatch: ${name} (declared: ${JSON.stringify(declared)}, registered: ${JSON.stringify(registered)})`);
      }
      for (const [key, value] of staged.shapes) this.shapes.set(key, value);
      for (const [key, value] of staged.commands) this.commands.set(key, value);
      for (const [key, value] of staged.decorators) this.decorators.set(key, value);
      for (const [key, value] of staged.attributes) this.attributes.set(key, value);
    } catch (error) {
      if (error instanceof DuplicateRegistrationError) throw error;
      if (error instanceof Error && error.message.startsWith(`plugin manifest mismatch: ${name} (`)) throw error;
      throw new Error(`plugin failed to activate: ${name} (${error instanceof Error ? error.message : String(error)})`);
    } finally { active = false; }
  }

  contributions(): Contributions {
    const result = emptyContributions();
    result.shapes = [...this.shapes.keys()].sort();
    result.commands = [...this.commands.keys()].sort();
    result.decorators = [...this.decorators.keys()].sort();
    result.attributes = [...this.attributes.keys()].sort();
    return result;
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

  private add<T extends { readonly name: string }>(registry: Map<string, T>, value: T, category: ExtensionCategory, methods: string[]): void {
    const name = value?.name;
    if (typeof name !== 'string' || !name.trim()) throw new Error(`${category} name must not be empty`);
    if (registry.has(name)) throw new DuplicateRegistrationError(`duplicate registration: ${category}/${name}`);
    for (const method of methods) if (typeof (value as Record<string, unknown>)[method] !== 'function') throw new Error(`invalid extension: ${category}/${name} missing ${method}`);
    if (category === 'commands' && typeof (value as unknown as Command).help !== 'string') throw new Error(`invalid command help: ${name}`);
    registry.set(name, value);
  }
}
