import type { DocumentModel } from '../../domain/Document.ts';
import type { Shape } from '../../domain/Shape.ts';
import type { DocumentEvent, ExtensionPlugin, ExtensionRegistrar, TreeDecorator } from '../../extensions/Contracts.ts';

export class ModifiedStarDecorator implements TreeDecorator {
  readonly name = 'modified-star';
  private baseline = new Map<string, string>();
  private dirtyIds = new Set<string>();

  onDocumentEvent(event: DocumentEvent): void {
    const current = this.capture(event.document);
    if (event.kind !== 'changed') {
      this.baseline = current;
      this.dirtyIds.clear();
      return;
    }
    this.dirtyIds = new Set(
      [...current].filter(([id, value]) => this.baseline.get(id) !== value).map(([id]) => id),
    );
  }

  decorate(shape: Shape, _document: DocumentModel): string | undefined {
    return this.dirtyIds.has(shape.id) ? '*' : undefined;
  }

  private capture(document: DocumentModel): Map<string, string> {
    const snapshots = new Map<string, string>();
    const visit = (shape: Shape): void => {
      // Serialized subtrees propagate descendant changes to their ancestors.
      // Parent identity also marks a reparented node; sibling order belongs to its container.
      snapshots.set(shape.id, JSON.stringify([
        shape.parent?.id ?? null,
        shape === document.root ? [document.width, document.height] : null,
        shape.toSvg(),
      ]));
      for (const child of shape.children()) visit(child);
    };
    visit(document.root);
    return snapshots;
  }
}

export class ModifiedStarPlugin implements ExtensionPlugin {
  readonly manifest = { name: '@svgframe/plugin-tree-star', contributes: { decorators: ['modified-star'] } };
  activate(registrar: ExtensionRegistrar): void {
    // A plugin object can be reused across sessions; state belongs to each registration.
    registrar.registerTreeDecorator(new ModifiedStarDecorator());
  }
}

export default new ModifiedStarPlugin();
