import { GroupShape } from '../../domain/GroupShape.ts';
import type { DocumentModel } from '../../domain/Document.ts';
import type { Shape } from '../../domain/Shape.ts';
import type { ExtensionPlugin, ExtensionRegistrar, TreeDecorator } from '../../extensions/Contracts.ts';

export class BoxTypeLabelDecorator implements TreeDecorator {
  readonly name = 'box-type-label';

  decorate(shape: Shape, _document: DocumentModel): string | undefined {
    return shape instanceof GroupShape && shape.kind === 'box' ? '(box)' : undefined;
  }
}

export class BoxTypeLabelPlugin implements ExtensionPlugin {
  readonly manifest = { name: '@svgframe/plugin-tree-box-type', contributes: { decorators: ['box-type-label'] } };
  activate(registrar: ExtensionRegistrar): void {
    registrar.registerTreeDecorator(new BoxTypeLabelDecorator());
  }
}

export default new BoxTypeLabelPlugin();
