import { SaxesParser } from 'saxes';
import { DocumentModel } from '../domain/Document.ts';
import type { Attrs, Shape } from '../domain/Shape.ts';
import { ShapeFactory } from '../domain/ShapeFactory.ts';

interface Element {
  tag: string;
  attributes: Attrs;
  children: Element[];
  text: string;
  id?: string;
}

export class SvgCodec {
  constructor(private readonly factory: ShapeFactory) {}

  serialize(doc: DocumentModel): string {
    return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${doc.width}" height="${doc.height}" viewBox="0 0 ${doc.width} ${doc.height}">\n${doc.root.children().map(shape => shape.toSvg('  ')).join('\n')}\n</svg>\n`;
  }

  parse(xml: string, path?: string): { document: DocumentModel; warnings: string[] } {
    let root: Element | undefined;
    const stack: Element[] = [];
    const parser = new SaxesParser();
    parser.on('error', error => { throw new Error(`invalid SVG: ${error.message}`); });
    parser.on('opentag', tag => {
      const element: Element = {
        tag: tag.name.toLowerCase().split(':').pop()!,
        attributes: Object.fromEntries(Object.entries(tag.attributes).map(([key, value]) => [key.toLowerCase(), String(value)])),
        children: [],
        text: ''
      };
      if (stack.length) stack[stack.length - 1].children.push(element);
      else root = element;
      stack.push(element);
    });
    const appendText = (text: string) => { if (stack.length) stack[stack.length - 1].text += text; };
    parser.on('text', appendText);
    parser.on('cdata', appendText);
    parser.on('closetag', () => { stack.pop(); });
    parser.write(xml).close();
    if (!root || root.tag !== 'svg') throw new Error('invalid SVG: missing <svg> root');

    const document = new DocumentModel(positive(root.attributes.width ?? '800', 'width'), positive(root.attributes.height ?? '600', 'height'));
    document.path = path;
    const warnings: string[] = [];
    const reserved = new Set<string>(['__root']);
    const inspect = (element: Element): void => {
      const id = element.attributes.id;
      if (id) {
        if (reserved.has(id)) throw new Error(`id already exists: ${id}`);
        reserved.add(id);
      }
      element.children.forEach(inspect);
    };
    // Check explicit IDs before generating any, including IDs on unknown elements.
    root.children.forEach(inspect);
    const counters = new Map<string, number>();
    const assign = (element: Element): void => {
      if (this.factory.supportsTag(element.tag)) {
        element.id = element.attributes.id;
        if (!element.id) {
          let number = (counters.get(element.tag) ?? 0) + 1;
          while (reserved.has(`${element.tag}${number}`)) number++;
          element.id = `${element.tag}${number}`;
          reserved.add(element.id);
          counters.set(element.tag, number);
          warnings.push(`warning: assigned id ${element.id} to unnamed <${element.tag}>`);
        }
      }
      element.children.forEach(assign);
    };
    root.children.forEach(assign);
    const build = (element: Element): Shape[] => {
      const children = element.children.flatMap(build);
      if (!element.id) return children;
      const shape = this.factory.read(element.tag, {
        id: element.id, attributes: element.attributes, text: element.text, children
      });
      return shape ? [shape] : children;
    };
    // Providers receive complete detached subtrees. Parsing never mutates the active document.
    for (const element of root.children) for (const shape of build(element)) document.add(shape);
    return { document, warnings };
  }
}

function positive(value: string, name: string): number {
  const number = Number(value);
  if (!value.trim() || !Number.isFinite(number) || number <= 0) throw new Error(`invalid SVG: ${name} must be positive`);
  return number;
}
