import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import * as vscode from 'vscode';
import type { SvgDocumentSymbolProvider, SvgFileDecorationProvider } from '../src/extension.ts';

export async function run(): Promise<void> {
  const extension = vscode.extensions.getExtension<{ decorations: SvgFileDecorationProvider; symbols: SvgDocumentSymbolProvider }>('AotianZhang.svgframe-svg-tools');
  assert.ok(extension, 'extension must be discovered by the real VSCode host');
  const api = await extension.activate();
  const workspace = vscode.workspace.workspaceFolders?.[0]?.uri;
  assert.ok(workspace);
  const uri = vscode.Uri.joinPath(workspace, 'example.svg');
  const document = await vscode.workspace.openTextDocument(uri);
  const editor = await vscode.window.showTextDocument(document);
  const source = document.getText();
  const token = new vscode.CancellationTokenSource();
  const badge = await api.decorations.provideFileDecoration(uri, token.token);
  assert.equal(badge?.badge, '[]');
  assert.equal(badge?.propagate, false);
  assert.equal(await api.decorations.provideFileDecoration(vscode.Uri.joinPath(workspace, 'notes.txt'), token.token), undefined);
  assert.equal(await api.decorations.provideFileDecoration(vscode.Uri.joinPath(workspace, 'folder.svg'), token.token), undefined);
  assert.equal(await api.decorations.provideFileDecoration(vscode.Uri.joinPath(workspace, 'missing.svg'), token.token), undefined);
  assert.equal(document.getText(), source);

  const symbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>('vscode.executeDocumentSymbolProvider', uri);
  assert.ok(symbols?.length);
  assert.equal(symbols[0].name, 'svg');
  const group = symbols[0].children[0];
  assert.equal(group.name, 'g#flow');
  const rectangle = group.children[0];
  assert.equal(rectangle.name, 'rect#start');
  assert.equal(rectangle.selectionRange.start.line, 2);
  assert.equal(document.getText(rectangle.selectionRange), 'rect');
  assert.ok(rectangle.range.contains(rectangle.selectionRange));
  assert.equal(group.children[1].children[1].name, 'text');
  editor.selection = new vscode.Selection(rectangle.selectionRange.start, rectangle.selectionRange.end);
  editor.revealRange(rectangle.selectionRange);
  assert.equal(editor.selection.start.line, 2);

  const replaceDocument = async (text: string) => {
    const edit = new vscode.WorkspaceEdit();
    edit.replace(uri, new vscode.Range(document.positionAt(0), document.positionAt(document.getText().length)), text);
    assert.ok(await vscode.workspace.applyEdit(edit));
    return await vscode.commands.executeCommand<vscode.DocumentSymbol[]>('vscode.executeDocumentSymbolProvider', uri);
  };
  const edited = await replaceDocument(source.replace('id="start"', 'id="updated"'));
  assert.equal(edited[0].children[0].children[0].name, 'rect#updated');
  for (const broken of ['<svg><g>', '<svg><g></svg>', '<svg><rect id="']) {
    assert.deepEqual((await replaceDocument(broken)) ?? [], []);
    assert.deepEqual(api.symbols.provideDocumentSymbols(document, token.token), []);
  }
  const restored = await replaceDocument(source);
  assert.equal(restored[0].children[0].children[0].name, 'rect#start');
  const cancelled = new vscode.CancellationTokenSource();
  cancelled.cancel();
  assert.deepEqual(api.symbols.provideDocumentSymbols(document, cancelled.token), []);
  assert.equal(await api.decorations.provideFileDecoration(uri, cancelled.token), undefined);
  assert.ok(await document.save());
  await vscode.commands.executeCommand('workbench.view.explorer');
  await vscode.commands.executeCommand('outline.focus');
  const report = {
    vscodeVersion: vscode.version, extensionId: extension.id,
    tests: ['real activation', 'SVG badge', 'ordinary file excluded', 'directory excluded', 'missing file excluded',
      'nested native document symbols', 'id and no-id naming', 'line-3 source range', 'edit refresh',
      'incomplete XML returns empty', 'recovery after invalid XML', 'cancellation', 'no filename/content changes'],
    result: 'passed',
  };
  if (process.env.SVGFRAME_EVIDENCE_PATH) writeFileSync(process.env.SVGFRAME_EVIDENCE_PATH, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
  token.dispose();
  cancelled.dispose();
}
