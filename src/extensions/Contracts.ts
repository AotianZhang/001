import type { DocumentModel } from '../domain/Document.ts';
import type { Shape, Attrs } from '../domain/Shape.ts';

export interface ShapeData {
  id: string;
  attributes: Attrs;
  text?: string;
  children?: readonly Shape[];
}

export interface ShapeProvider {
  readonly name: string;
  readonly svgTag: string;
  /** Specialized readers override the generic SVG-tag provider when they match. */
  matches?(data: ShapeData): boolean;
  create(id: string, args: string[]): Shape;
  creationFeedback?(shape: Shape, parentId?: string): string;
  read(data: ShapeData): Shape;
}

export interface Command {
  readonly name: string;
  readonly help: string;
  execute(args: string[], context: CommandContext): string | undefined;
}

export interface CommandContext {
  getDocument(): DocumentModel | undefined;
  readonly quotedArguments?: readonly boolean[];
}

export interface DocumentEvent {
  readonly kind: 'initialized' | 'loaded' | 'saved' | 'changed';
  readonly document: DocumentModel;
}

export interface TreeDecorator {
  readonly name: string;
  /** Observe only successful operations; do not mutate the document or throw. */
  onDocumentEvent?(event: DocumentEvent): void;
  decorate(shape: Shape, document: DocumentModel): string | undefined;
}

export interface AttributeHandler {
  readonly name: string;
  readonly fallback?: boolean;
  handles(shape: Shape, attribute: string): boolean;
  apply(shape: Shape, attribute: string, value: string): void;
  feedback?(shape: Shape, attribute: string, value: string): string | undefined;
}

export interface ExtensionRegistrar {
  registerShape(provider: ShapeProvider): void;
  registerCommand(command: Command): void;
  registerTreeDecorator(decorator: TreeDecorator): void;
  registerAttributeHandler(handler: AttributeHandler): void;
}

export interface ShapeProviderRegistry {
  shape(name: string): ShapeProvider | undefined;
  shapeProviders(): readonly ShapeProvider[];
}

export interface ExtensionPlugin {
  readonly manifest?: PluginManifest;
  activate(registrar: ExtensionRegistrar, options?: unknown, environment?: PluginEnvironment): void;
}

export type ExtensionCategory = 'shapes' | 'commands' | 'decorators' | 'attributes';
export type Contributions = Record<ExtensionCategory, readonly string[]>;
export interface PluginManifest {
  readonly name: string;
  readonly contributes?: Partial<Contributions>;
}
export interface PluginEnvironment {
  readonly workingDirectory: string;
}
export interface PluginDefinition {
  readonly plugin: ExtensionPlugin;
  readonly manifest: PluginManifest;
  readonly options?: unknown;
}
