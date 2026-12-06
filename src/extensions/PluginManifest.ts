import type { Contributions, ExtensionCategory, PluginManifest } from './Contracts.ts';

export const categories: readonly ExtensionCategory[] = ['shapes', 'commands', 'decorators', 'attributes'];
export const emptyContributions = (): Contributions => ({ shapes: [], commands: [], decorators: [], attributes: [] });

export function validateManifest(value: unknown): PluginManifest {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('invalid plugin manifest');
  const manifest = value as Record<string, unknown>;
  if (typeof manifest.name !== 'string' || !manifest.name.trim()) throw new Error('invalid plugin manifest name');
  if (manifest.contributes !== undefined) {
    if (!manifest.contributes || typeof manifest.contributes !== 'object' || Array.isArray(manifest.contributes)) throw new Error('invalid contributes');
    for (const [category, names] of Object.entries(manifest.contributes)) {
      if (!categories.includes(category as ExtensionCategory) || !Array.isArray(names)
        || names.some(name => typeof name !== 'string' || !name.trim()) || new Set(names).size !== names.length) {
        throw new Error(`invalid contributes: ${category}`);
      }
    }
  }
  return value as PluginManifest;
}

export function normalizeContributions(manifest: PluginManifest): Contributions {
  const normalized = emptyContributions();
  for (const category of categories) normalized[category] = [...(manifest.contributes?.[category] ?? [])].sort();
  return normalized;
}
