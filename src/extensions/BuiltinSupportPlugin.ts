import type { AttributeHandler, Command, ExtensionPlugin, TreeDecorator } from './Contracts.ts';
import type { Shape } from '../domain/Shape.ts';
import type { DocumentModel } from '../domain/Document.ts';

class DefaultAttributeHandler implements AttributeHandler {
  readonly name = 'shape-default-attributes';
  readonly fallback = true;
  handles(_shape: Shape, _attribute: string): boolean { return true; }
  apply(shape: Shape, attribute: string, value: string): void { shape.setAttribute(attribute, value); }
}

class DefaultTreeDecorator implements TreeDecorator {
  readonly name = 'default-tree-decoration';
  decorate(_shape: Shape, _document: DocumentModel): string | undefined { return undefined; }
}

export class BuiltinSupportPlugin implements ExtensionPlugin {
  get manifest() {
    return { name: '@svgframe/builtin-support', contributes: {
      attributes: ['shape-default-attributes'], decorators: ['default-tree-decoration'],
      commands: this.commands.map(command => command.name),
    } };
  }
  constructor(private readonly commands: readonly Command[]) {}

  activate(registrar: Parameters<ExtensionPlugin['activate']>[0]): void {
    registrar.registerAttributeHandler(new DefaultAttributeHandler());
    registrar.registerTreeDecorator(new DefaultTreeDecorator());
    for (const command of this.commands) registrar.registerCommand(command);
  }
}
