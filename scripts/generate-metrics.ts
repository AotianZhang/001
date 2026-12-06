import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript-ast';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 }).trimEnd();
type Category = 'kernel' | 'assembly' | 'plugins' | 'vscode' | 'dsh';
function category(path: string): Category {
  if (path.startsWith('vscode-extension/')) return 'vscode';
  if (path.startsWith('dsh-plugin/')) return 'dsh';
  if (path.startsWith('src/plugins/') || /src\/extensions\/Builtin/.test(path)) return 'plugins';
  if (path === 'src/cli.ts' || path === 'src/application.ts' || path.startsWith('src/assembly/')) return 'assembly';
  return 'kernel';
}
function responsibility(path: string): string {
  if (path.startsWith('vscode-extension/')) return path.endsWith('outline.ts') ? 'XML source offsets and symbol hierarchy' : 'VSCode provider registration and adapters';
  if (path.startsWith('dsh-plugin/')) return path.endsWith('evidence.ts') ? 'Read-only repository evidence query' : 'Cordis tool registration';
  if (path.startsWith('src/plugins/')) return `Independent ${path.split('/')[2]} extension implementation`;
  if (path.includes('Builtin')) return 'Default capability assembly plugin';
  if (path.includes('Contracts')) return 'Public extension contracts';
  if (path.includes('ExtensionHost')) return 'Extension registries and activation transaction';
  if (path.includes('AttributeDispatcher')) return 'Attribute handler selection and fallback';
  if (path.includes('PluginManifest')) return 'Manifest validation and normalization';
  if (path.includes('PluginLoader')) return 'Configuration, module resolution, and diagnostics';
  if (path.includes('SvgCodec')) return 'SVG serialization and parsing';
  if (path.includes('TreeRenderer')) return 'Generic tree output and decorator composition';
  if (path.includes('/commands/')) return 'Undo/redo command history and snapshots';
  if (path.endsWith('Document.ts')) return 'Document root, ID index, and cloning';
  if (path.endsWith('ShapeFactory.ts')) return 'Shape provider dispatch';
  if (path.endsWith('Shape.ts')) return 'Public shape abstraction';
  if (path.includes('/domain/')) return 'Encapsulated shape geometry and SVG serialization';
  if (path.endsWith('application.ts')) return 'Session state and built-in command handling';
  return 'CLI entry and composition root';
}
function complexity(source: string, path: string) {
  const ast = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  let functions = 0;
  let decisions = 0;
  const visit = (node: ts.Node): void => {
    if (ts.isFunctionLike(node) && 'body' in node && node.body) functions++;
    if (ts.isIfStatement(node) || ts.isForStatement(node) || ts.isForInStatement(node)
      || ts.isForOfStatement(node) || ts.isWhileStatement(node) || ts.isDoStatement(node)
      || ts.isConditionalExpression(node) || ts.isCatchClause(node) || ts.isCaseClause(node)) decisions++;
    if (ts.isBinaryExpression(node) && [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind)) decisions++;
    ts.forEachChild(node, visit);
  };
  visit(ast);
  return { functions, decisions, cyclomatic: functions + decisions };
}
function snapshot(ref: string) {
  const paths = git('ls-tree', '-r', '--name-only', ref, '--', 'src', 'vscode-extension/src', 'dsh-plugin/src')
    .split('\n').filter(path => path.endsWith('.ts') && !path.endsWith('.d.ts'));
  const files = paths.map(path => {
    const source = git('show', `${ref}:${path}`);
    const lines = source.split(/\r?\n/);
    return {
      path, category: category(path), responsibility: responsibility(path),
      blob: git('rev-parse', `${ref}:${path}`),
      lines: lines.length, nonblankLines: lines.filter(line => line.trim()).length,
      ...complexity(source, path),
    };
  });
  const totals = Object.fromEntries((['kernel', 'assembly', 'plugins', 'vscode', 'dsh'] as Category[]).map(kind => {
    const selected = files.filter(file => file.category === kind);
    return [kind, {
      files: selected.length, lines: selected.reduce((sum, file) => sum + file.lines, 0),
      cyclomatic: selected.reduce((sum, file) => sum + file.cyclomatic, 0),
    }];
  })) as Record<Category, { files: number; lines: number; cyclomatic: number }>;
  const cli = files.filter(file => ['kernel', 'assembly', 'plugins'].includes(file.category));
  return {
    ref, commit: git('rev-parse', `${ref}^{commit}`), files, totals,
    cli: { files: cli.length, lines: cli.reduce((sum, file) => sum + file.lines, 0), cyclomatic: cli.reduce((sum, file) => sum + file.cyclomatic, 0) },
    sourceFingerprint: createHash('sha256').update(files.map(file => file.path + ':' + file.blob).sort().join('\n')).digest('hex'),
  };
}
const targetIndex = process.argv.indexOf('--target');
const target = targetIndex >= 0 ? process.argv[targetIndex + 1] : 'HEAD';
const current = snapshot(target);
const reportPath = join(root, 'docs/metrics/metrics.json');
if (process.argv.includes('--verify')) {
  const stored = JSON.parse(readFileSync(reportPath, 'utf8')) as { target: { sourceFingerprint: string } };
  if (stored.target.sourceFingerprint !== current.sourceFingerprint) throw new Error('metrics do not describe the target source tree');
  console.log(`Metrics source fingerprint matches ${target}: ${current.sourceFingerprint}`);
} else {
  const baseline = snapshot('final');
  const report = {
    sourceCommit: current.commit,
    method: 'TypeScript AST: implemented function base 1 + if/loops/case/catch/ternary/&&/||/?? decisions; physical source lines excluding terminal newline; dependencies/tests/build outputs excluded.',
    categoryRule: 'kernel=domain/io/registry/contracts/rendering/history; assembly=cli/application/assembly; plugins=plugins and Builtin*; VSCode and DSH separately.',
    baseline, target: current,
    cliDelta: { files: current.cli.files - baseline.cli.files, lines: current.cli.lines - baseline.cli.lines, cyclomatic: current.cli.cyclomatic - baseline.cli.cyclomatic },
  };
  mkdirSync(dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');
  const headings = '| Category | final files | p2 files | final lines | p2 lines | final CC | p2 CC |\n|---|---:|---:|---:|---:|---:|---:|';
  const rows = (['kernel', 'assembly', 'plugins', 'vscode', 'dsh'] as Category[]).map(kind => {
    const b = baseline.totals[kind], t = current.totals[kind];
    return `| ${kind} | ${b.files} | ${t.files} | ${b.lines} | ${t.lines} | ${b.cyclomatic} | ${t.cyclomatic} |`;
  });
  writeFileSync(join(root, 'docs/metrics/README.md'), `# 自动生成的源码指标\n\n生成命令：npm run metrics -- --target ${target}。只读取 Git 对象，不读取未提交源码。\n\n基线 final：${baseline.commit}；目标源码：${current.commit}。最终 p2 的源码指纹可用 npm run metrics -- --target p2 --verify 校验。\n\n${headings}\n${rows.join('\n')}\n\nCLI 合计增量：文件 ${report.cliDelta.files}，行数 ${report.cliDelta.lines}，圈复杂度总量 ${report.cliDelta.cyclomatic}。新增框架及错误处理会增加总量，不把复杂度增加解读为回归。\n\nCC 口径：每个有函数体的函数基值为 1，加 if、循环、case、catch、三元表达式、&&、||、?? 分支；不计默认分支与可选链。采用同一 TypeScript AST 算法比较前后，非第三方工具的完整 McCabe 实现。行数为去掉文件末尾换行后的物理行，另列非空行。\n\nVSCode 和 DSH 单列，不进入 CLI 增量。依赖、测试、生成物排除。\n\n## 文件清单与职责\n\n| 文件 | 分类 | 职责 | 行数 | CC |\n|---|---|---|---:|---:|\n${current.files.map(file => `| ${file.path} | ${file.category} | ${file.responsibility} | ${file.lines} | ${file.cyclomatic} |`).join('\n')}\n`);
  console.log(JSON.stringify({ baseline: baseline.cli, target: current.cli, delta: report.cliDelta }, null, 2));
}
