import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
if (!process.env.npm_execpath) throw new Error('Run this script through npm run verify');
// A receipt must identify the production sources that were actually executed.
execFileSync('git', ['diff', '--quiet', 'HEAD', '--', 'src', 'vscode-extension/src', 'dsh-plugin/src'], { cwd: root });
const commands = ['test', 'typecheck', 'typecheck:vscode', 'build:dsh', 'test:dsh:runtime', 'test:vscode',
  'test:compatibility', 'test:official', 'check:assembly-branches', 'check:tree-boundary'];
const checks = [];
for (const name of commands) {
  console.log(`Running ${name}...`);
  try {
    execFileSync(process.execPath, [process.env.npm_execpath, 'run', name], { cwd: root, stdio: 'inherit', timeout: 180000 });
    checks.push({ command: `npm run ${name}`, exitCode: 0 });
  } catch (error) {
    checks.push({ command: `npm run ${name}`, exitCode: error.status ?? -1 });
    throw error;
  }
}
const ui = JSON.parse(readFileSync(new URL('../doc/evidence/vscode-ui-acceptance.json', import.meta.url), 'utf8'));
assert.equal(ui.checks.length, 3);
assert.ok(ui.checks.every(check => check.result === 'passed'));
assert.deepEqual(ui.screenshots.map(item => item.path), ['doc/images/vscode-svg-badge.jpg', 'doc/images/vscode-svg-outline.jpg']);
for (const screenshot of ui.screenshots) {
  const bytes = readFileSync(new URL('../' + screenshot.path, import.meta.url));
  assert.equal(bytes.subarray(0, 3).toString('hex'), 'ffd8ff');
  assert.equal(bytes.subarray(-2).toString('hex'), 'ffd9');
  assert.equal(createHash('sha256').update(bytes).digest('hex'), screenshot.sha256);
}
checks.push({ command: 'verify recorded native UI evidence and screenshot hashes', exitCode: 0 });
const official = JSON.parse(readFileSync(new URL('../doc/evidence/official-sessions.json', import.meta.url), 'utf8'));
assert.deepEqual(official.sessions.map(item => [item.id, item.commands]), [['basic', 19], ['flowchart-a', 14], ['box-b', 12]]);
assert.ok(official.sessions.every(item => item.codeConfigByteIdentical && item.savedSvgByteIdentical && item.semanticAssertions === 'passed'));
const presentationDifferenceCount = official.sessions.reduce((total, item) => total + item.presentationDifferences.length, 0);
const sourcePaths = git('ls-tree', '-r', '--name-only', 'HEAD', '--', 'src', 'vscode-extension/src', 'dsh-plugin/src')
  .split('\n').filter(path => path.endsWith('.ts')).sort();
const sourceFingerprint = createHash('sha256').update(sourcePaths.map(path => path + ':' + git('rev-parse', `HEAD:${path}`)).join('\n')).digest('hex');
const artifacts = ['artifacts/svgframe-svg-tools-0.1.0.vsix', 'artifacts/dsh-svg-project-evidence-0.1.0.tgz'].map(path => ({
  path, sha256: createHash('sha256').update(readFileSync(new URL('../' + path, import.meta.url))).digest('hex'),
}));
writeFileSync(new URL('../doc/evidence/final-validation.json', import.meta.url), JSON.stringify({
  sourceCommit: git('rev-parse', 'HEAD'), sourceFingerprint, executedAt: new Date().toISOString(),
  node: process.version, checks, artifacts,
  uiEvidence: 'doc/evidence/vscode-ui-acceptance.json',
  dshRuntimeEvidence: 'doc/evidence/dsh-runtime-tests.json',
  officialSessionEvidence: 'doc/evidence/official-sessions.json',
  remainingAcceptanceGaps: presentationDifferenceCount ? [
    `Literal assignment feedback/alignment differs in ${presentationDifferenceCount} command results; semantic states and mandatory errors passed. Full differences are listed in the official session receipt.`,
  ] : [],
  optionalNotExecuted: ['Full DSH Web/model conversation and marketplace publication; real Cordis/ToolsService lifecycle was tested.'],
}, null, 2) + '\n');
console.log('Validation receipt saved to doc/evidence/final-validation.json');
