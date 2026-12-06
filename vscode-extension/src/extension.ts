import * as vscode from 'vscode';
import { parseSvgSymbols, type SvgSymbol } from './outline.ts';

export class SvgFileDecorationProvider implements vscode.FileDecorationProvider {
  private readonly changes = new vscode.EventEmitter<vscode.Uri | vscode.Uri[] | undefined>();
  readonly onDidChangeFileDecorations = this.changes.event;

  refresh(uri?: vscode.Uri): void { this.changes.fire(uri); }

  async provideFileDecoration(uri: vscode.Uri, token: vscode.CancellationToken): Promise<vscode.FileDecoration | undefined> {
    if (!uri.path.toLowerCase().endsWith('.svg') || token.isCancellationRequested) return undefined;
    try {
      const stat = await vscode.workspace.fs.stat(uri);
      if (token.isCancellationRequested || (stat.type & vscode.FileType.Directory) !== 0 || (stat.type & vscode.FileType.File) === 0) return undefined;
      return { badge: '[]', tooltip: 'SVG file', propagate: false };
    } catch { return undefined; }
  }

  dispose(): void { this.changes.dispose(); }
}

export class SvgDocumentSymbolProvider implements vscode.DocumentSymbolProvider {
  provideDocumentSymbols(document: vscode.TextDocument, token: vscode.CancellationToken): vscode.DocumentSymbol[] {
    if (!document.uri.path.toLowerCase().endsWith('.svg') || token.isCancellationRequested) return [];
    const convert = (node: SvgSymbol): vscode.DocumentSymbol => {
      const range = new vscode.Range(document.positionAt(node.start), document.positionAt(node.end));
      const selection = new vscode.Range(document.positionAt(node.selectionStart), document.positionAt(node.selectionEnd));
      const result = new vscode.DocumentSymbol(node.name, '', node.children.length ? vscode.SymbolKind.Namespace : vscode.SymbolKind.Object, range, selection);
      result.children = node.children.map(convert);
      return result;
    };
    return parseSvgSymbols(document.getText()).map(convert);
  }
}

export function activate(context: vscode.ExtensionContext) {
  const decorations = new SvgFileDecorationProvider();
  const symbols = new SvgDocumentSymbolProvider();
  const watcher = vscode.workspace.createFileSystemWatcher('**/*');
  context.subscriptions.push(
    decorations,
    watcher,
    watcher.onDidCreate(uri => decorations.refresh(uri)),
    watcher.onDidDelete(uri => decorations.refresh(uri)),
    watcher.onDidChange(uri => decorations.refresh(uri)),
    vscode.window.registerFileDecorationProvider(decorations),
    vscode.languages.registerDocumentSymbolProvider([{ scheme: 'file', pattern: '**/*.[sS][vV][gG]' }, { scheme: 'untitled', pattern: '**/*.svg' }], symbols),
    vscode.commands.registerCommand('svgframe.openExample', async () => {
      const uri = vscode.Uri.joinPath(context.extensionUri, 'examples', 'example.svg');
      const document = await vscode.workspace.openTextDocument(uri);
      await vscode.window.showTextDocument(document);
      await vscode.commands.executeCommand('outline.focus');
    }),
  );
  return { decorations, symbols };
}
