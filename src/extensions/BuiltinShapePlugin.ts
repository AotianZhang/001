import { CircleShape } from '../domain/CircleShape.ts';
import { EllipseShape } from '../domain/EllipseShape.ts';
import { GroupShape } from '../domain/GroupShape.ts';
import { LineShape } from '../domain/LineShape.ts';
import { RectShape } from '../domain/RectShape.ts';
import { TextShape } from '../domain/TextShape.ts';
import { numberValue } from '../domain/Shape.ts';
import type { Shape } from '../domain/Shape.ts';
import type { ShapeProvider, ShapeData, ExtensionPlugin } from './Contracts.ts';

function fromData(data: ShapeData, keys: string[]): number[] {
  return keys.map(key => numberValue(key, data.attributes[key]));
}

function styles(data: ShapeData): Record<string, string> {
  const geometry = new Set(['id', 'x', 'y', 'width', 'height', 'cx', 'cy', 'r', 'rx', 'ry', 'x1', 'x2', 'y1', 'y2', 'data-kind']);
  return Object.fromEntries(Object.entries(data.attributes).filter(([key]) => !geometry.has(key)));
}

function createProvider(
  name: string,
  svgTag: string,
  required: number,
  styleName: string | undefined,
  build: (id: string, args: string[], style: Record<string, string>) => Shape,
  read: (data: ShapeData) => Shape,
): ShapeProvider {
  return {
    name,
    svgTag,
    create(id, args) {
      const optionalStyle = styleName !== undefined && args.length === required + 1;
      if (args.length < required || args.length > required + (styleName ? 1 : 0)) throw new Error(`invalid parameters for ${name}`);
      const style = optionalStyle && args[required] ? { [styleName!]: args[required] } : {};
      return build(id, args, style);
    },
    read
  };
}

const providers: ShapeProvider[] = [
  createProvider('rect', 'rect', 4, 'fill', (id, a, s) => new RectShape(id, numberValue('x', a[0]), numberValue('y', a[1]), numberValue('width', a[2]), numberValue('height', a[3]), s), d => new RectShape(d.id, ...fromData(d, ['x', 'y', 'width', 'height']) as [number, number, number, number], styles(d))),
  createProvider('circle', 'circle', 3, 'fill', (id, a, s) => new CircleShape(id, numberValue('cx', a[0]), numberValue('cy', a[1]), numberValue('r', a[2]), s), d => new CircleShape(d.id, ...fromData(d, ['cx', 'cy', 'r']) as [number, number, number], styles(d))),
  createProvider('ellipse', 'ellipse', 4, 'fill', (id, a, s) => new EllipseShape(id, numberValue('cx', a[0]), numberValue('cy', a[1]), numberValue('rx', a[2]), numberValue('ry', a[3]), s), d => new EllipseShape(d.id, ...fromData(d, ['cx', 'cy', 'rx', 'ry']) as [number, number, number, number], styles(d))),
  createProvider('line', 'line', 4, 'stroke', (id, a, s) => new LineShape(id, numberValue('x1', a[0]), numberValue('y1', a[1]), numberValue('x2', a[2]), numberValue('y2', a[3]), s), d => new LineShape(d.id, ...fromData(d, ['x1', 'y1', 'x2', 'y2']) as [number, number, number, number], styles(d))),
  createProvider('text', 'text', 3, undefined, (id, a, s) => new TextShape(id, numberValue('x', a[0]), numberValue('y', a[1]), a[2], s), d => new TextShape(d.id, ...fromData(d, ['x', 'y']) as [number, number], d.text ?? '', styles(d))),
  createProvider('g', 'g', 0, undefined, (id, _a, s) => new GroupShape(id, s), d => {
    const group = new GroupShape(d.id, styles(d));
    for(const child of d.children ?? [])group.addChild(child);
    return group;
  })
];

export class BuiltinShapePlugin implements ExtensionPlugin {
  readonly manifest = { name: '@svgframe/builtin-shapes', contributes: { shapes: ['rect', 'circle', 'ellipse', 'line', 'text', 'g'] } };
  activate(registrar: Parameters<ExtensionPlugin['activate']>[0]): void {
    for (const provider of providers) registrar.registerShape(provider);
  }
}
