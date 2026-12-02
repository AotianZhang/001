import type { DocumentModel } from '../domain/Document.ts';
import type { Shape } from '../domain/Shape.ts';
import type { TreeDecorator } from '../extensions/Contracts.ts';

export function renderTree(
  shape: Shape,
  document: DocumentModel,
  decorators: readonly TreeDecorator[],
  prefix = '',
  last = true,
): string {
  const root = shape === document.root;
  const labels = decorators.map(decorator => decorator.decorate(shape, document))
    .filter((label): label is string => label !== undefined && label.length > 0);
  const title = root
    ? `svg (${document.width}x${document.height})`
    : prefix + (last ? '└── ' : '├── ') + shape.summary();
  const lines = [title + (labels.length ? ` ${labels.join(' ')}` : '')];
  const childPrefix = root ? '' : prefix + (last ? '    ' : '│   ');
  const children = shape.children();
  children.forEach((child, index) => {
    lines.push(renderTree(child, document, decorators, childPrefix, index === children.length - 1));
  });
  return lines.join('\n');
}
