import { SaxesParser } from 'saxes';

export interface SvgSymbol {
  readonly name: string;
  readonly start: number;
  end: number;
  readonly selectionStart: number;
  readonly selectionEnd: number;
  readonly children: SvgSymbol[];
}

/** XML structure and UTF-16 source offsets, independent from editor and CLI models. */
export function parseSvgSymbols(source: string): SvgSymbol[] {
  const roots: SvgSymbol[] = [];
  const stack: SvgSymbol[] = [];
  const parser = new SaxesParser({ position: true });
  let opening = 0;
  try {
    parser.on('error', error => { throw error; });
    // Saxes emits opentagstart after consuming the tag name; no brittle search through comments.
    parser.on('opentagstart', tag => {
      opening = parser.position - tag.name.length - 1;
      // Position can include one delimiter already consumed by the parser.
      while (opening >= 0 && source[opening] !== '<') opening--;
    });
    parser.on('opentag', tag => {
      const id = tag.attributes.id;
      const symbol: SvgSymbol = {
        name: tag.name + (typeof id === 'string' && id.length ? `#${id}` : ''),
        start: Math.max(0, opening), end: parser.position,
        selectionStart: Math.max(0, opening) + 1,
        selectionEnd: Math.max(0, opening) + 1 + tag.name.length,
        children: [],
      };
      if (stack.length) stack[stack.length - 1].children.push(symbol);
      else roots.push(symbol);
      stack.push(symbol);
    });
    parser.on('closetag', () => {
      const symbol = stack.pop();
      if (symbol) symbol.end = parser.position;
    });
    parser.write(source).close();
    return roots;
  } catch {
    // An in-progress document is allowed to be incomplete; never leak parser exceptions to VS Code.
    return [];
  }
}
