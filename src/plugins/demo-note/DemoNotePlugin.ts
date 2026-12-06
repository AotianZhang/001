import type { DocumentModel } from '../../domain/Document.ts';
import type { Shape } from '../../domain/Shape.ts';
import type { ExtensionPlugin, ExtensionRegistrar, TreeDecorator } from '../../extensions/Contracts.ts';

export class DemoNoteDecorator implements TreeDecorator {
  readonly name = 'demo-note';
  decorate(shape: Shape, _document: DocumentModel): string | undefined {
    return shape.isContainer() ? '[demo]' : undefined;
  }
}
export class DemoNotePlugin implements ExtensionPlugin {
  readonly manifest = { name: '@svgframe/plugin-demo-note', contributes: { decorators: ['demo-note'] } };
  activate(registrar: ExtensionRegistrar): void { registrar.registerTreeDecorator(new DemoNoteDecorator()); }
}
export default new DemoNotePlugin();
