import type { AttributeHandler, ExtensionPlugin, ExtensionRegistrar, ShapeData, ShapeProvider } from '../../extensions/Contracts.ts';
import { numberValue } from '../../domain/Shape.ts';
import type { Shape } from '../../domain/Shape.ts';
import { RectShape } from '../../domain/RectShape.ts';
import { TextShape } from '../../domain/TextShape.ts';
import { BoxShape } from './BoxShape.ts';

export class BoxProvider implements ShapeProvider {
  readonly name = 'box';
  readonly svgTag = 'g';

  matches(data: ShapeData): boolean { return data.attributes['data-kind'] === 'box'; }

  creationFeedback(shape: Shape, parentId?: string): string {
    const placement = parentId ? ` in g#${parentId}` : '';
    return `box#${shape.id} created (g#${shape.id} + rect#${shape.id}-rect + text#${shape.id}-label)${placement}`;
  }

  create(id: string, args: string[]): BoxShape {
    if (args.length !== 5) throw new Error('invalid parameters for box');
    const [x, y, width, height] = ['x', 'y', 'width', 'height'].map((name, index) => numberValue(name, args[index]));
    return new BoxShape(id, [
      new RectShape(`${id}-rect`, x, y, width, height, { fill: '#4a90d9', stroke: 'black' }),
      new TextShape(`${id}-label`, x + 20, y + height / 2 + 5, args[4])
    ]);
  }

  read(data: ShapeData): BoxShape {
    const styles = Object.fromEntries(Object.entries(data.attributes).filter(([name]) => name !== 'id' && name !== 'data-kind'));
    return new BoxShape(data.id, data.children ?? [], styles);
  }
}

export class BoxAttributeHandler implements AttributeHandler {
  readonly name = 'box-attributes';

  handles(shape: Shape, attribute: string): boolean {
    return shape instanceof BoxShape && (attribute === 'fill' || attribute === 'label');
  }

  apply(shape: Shape, attribute: string, value: string): void {
    if (!(shape instanceof BoxShape)) throw new Error('box handler requires a box');
    if (attribute === 'fill') shape.setFill(value);
    else if (attribute === 'label') shape.setLabel(value);
    else throw new Error(`unknown attribute: ${attribute}`);
  }

  feedback(shape: Shape, attribute: string, value: string): string | undefined {
    if (!(shape instanceof BoxShape)) return undefined;
    if (attribute === 'fill') return `box#${shape.id} fill propagated to ${shape.id}-rect`;
    if (attribute === 'label') return `box#${shape.id} label updated: "${value}"`;
    return undefined;
  }
}

export class BoxPlugin implements ExtensionPlugin {
  readonly manifest = { name: '@svgframe/plugin-shape-box', contributes: { shapes: ['box'], attributes: ['box-attributes'] } };
  activate(registrar: ExtensionRegistrar): void {
    registrar.registerShape(new BoxProvider());
    registrar.registerAttributeHandler(new BoxAttributeHandler());
  }
}

export default new BoxPlugin();
