import { GroupShape } from '../../domain/GroupShape.ts';
import { RectShape } from '../../domain/RectShape.ts';
import { TextShape } from '../../domain/TextShape.ts';
import type { Attrs, Shape } from '../../domain/Shape.ts';

export class BoxShape extends GroupShape {
  override get commandType(): string { return 'box'; }

  constructor(id: string, children: readonly Shape[], styles: Attrs = {}) {
    super(id, styles, 'box');
    const body = children.find(child => child.id === `${id}-rect`);
    const label = children.find(child => child.id === `${id}-label`);
    if (!(body instanceof RectShape) || !(label instanceof TextShape)) {
      throw new Error(`invalid box: ${id} requires rect#${id}-rect and text#${id}-label as direct children`);
    }
    for (const child of children) super.addChild(child);
  }

  setFill(value: string): void {
    this.body().setAttribute('fill', value);
  }

  setLabel(value: string): void {
    this.label().setAttribute('text', value);
  }

  removeChild(child: Shape): number {
    if (child.id === `${this.id}-rect` || child.id === `${this.id}-label`) {
      throw new Error(`cannot remove required component: ${child.id}`);
    }
    return super.removeChild(child);
  }

  clone(): BoxShape {
    return new BoxShape(this.id, this.children().map(child => child.clone()), this.styles);
  }

  private body(): RectShape {
    return this.children().find(child => child.id === `${this.id}-rect`) as RectShape;
  }

  private label(): TextShape {
    return this.children().find(child => child.id === `${this.id}-label`) as TextShape;
  }
}
