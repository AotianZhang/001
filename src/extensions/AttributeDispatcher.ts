import type { Shape } from '../domain/Shape.ts';
import type { AttributeHandler } from './Contracts.ts';

/** The caller wraps this dispatch in one document mutation transaction. */
export function applyAttribute(handlers: readonly AttributeHandler[], shape: Shape, attribute: string, value: string): string | undefined {
  const matches = handlers.filter(handler => !handler.fallback && handler.handles(shape, attribute));
  if (matches.length > 1) throw new Error(`ambiguous attribute handlers: ${attribute}`);
  if (matches[0]) {
    matches[0].apply(shape, attribute, value);
    return matches[0].feedback?.(shape, attribute, value);
  }
  const fallbacks = handlers.filter(handler => handler.fallback && handler.handles(shape, attribute));
  if (fallbacks.length > 1) throw new Error(`ambiguous attribute fallbacks: ${attribute}`);
  if (fallbacks[0]) {
    fallbacks[0].apply(shape, attribute, value);
    return fallbacks[0].feedback?.(shape, attribute, value);
  }
  shape.setAttribute(attribute, value);
  return undefined;
}
