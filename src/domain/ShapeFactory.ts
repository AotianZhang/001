import type { Shape } from './Shape.ts';
import type { ShapeData, ShapeProviderRegistry } from '../extensions/Contracts.ts';

export class ShapeFactory {
  constructor(private readonly extensions: ShapeProviderRegistry) {}

  create(type: string, id: string, args: string[]): Shape {
    const provider = this.extensions.shape(type);
    if (!provider) throw new Error(`unknown shape type: ${type} (is the plugin loaded?)`);
    return provider.create(id, args);
  }

  creationFeedback(type: string, shape: Shape, parentId?: string): string {
    const provider = this.extensions.shape(type);
    return provider?.creationFeedback?.(shape, parentId) ?? shape.creationFeedback(parentId);
  }

  read(svgTag: string, data: ShapeData): Shape | undefined {
    const candidates = this.extensions.shapeProviders().filter(item => item.svgTag === svgTag);
    const matches = candidates.filter(item => item.matches?.(data));
    if(matches.length > 1)throw new Error(`ambiguous shape readers: ${svgTag}`);
    const provider = matches[0] ?? candidates.find(item => !item.matches);
    return provider?.read(data);
  }

  supportsTag(svgTag: string): boolean {
    return this.extensions.shapeProviders().some(item => item.svgTag === svgTag);
  }
}
