import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Context } from '@deepseek-ai/cordis';
import ToolsService from '@deepseek-ai/dsh-tools';
import SystemPrompt from '@deepseek-ai/dsh-system-prompt';

const root = fileURLToPath(new URL('../', import.meta.url));
const archive = join(root, 'artifacts/dsh-svg-project-evidence-0.1.0.tgz');
// Extract beneath node_modules so the packed plugin resolves the host's peer SDKs.
const cache = join(root, 'node_modules/.cache');
mkdirSync(cache, { recursive: true });
const temporary = mkdtempSync(join(cache, 'dsh-runtime-'));
const ctx = new Context();
const fibers = [];
try {
  execFileSync('tar', ['-xf', archive, '-C', temporary]);
  const manifest = JSON.parse(readFileSync(join(temporary, 'package/package.json'), 'utf8'));
  const plugin = await import(pathToFileURL(join(temporary, 'package', manifest.main)).href);
  const evidenceFiber = ctx.plugin(plugin, { projectRoot: root });
  fibers.push(evidenceFiber);
  assert.equal(evidenceFiber.state, 0, 'plugin waits for its declared tools service');
  const promptFiber = ctx.plugin(SystemPrompt, { includeHarnessIdentity: false });
  fibers.push(promptFiber);
  await promptFiber;
  const toolsFiber = ctx.plugin(ToolsService);
  fibers.push(toolsFiber);
  await toolsFiber;
  await evidenceFiber;
  assert.equal(evidenceFiber.state, 2);
  const tool = ctx.tools.executable('svg_project_evidence');
  assert.ok(tool, 'real ToolsService must discover the packed plugin');
  assert.deepEqual(ctx.tools.schemas().map(item => item.name), ['svg_project_evidence']);
  const before = execFileSync('git', ['status', '--porcelain=v1'], { cwd: root, encoding: 'utf8' });
  const result = await tool.execute({}, {});
  assert.equal(result.head, execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim());
  assert.equal(result.artifacts.length, 4);
  assert.ok(result.artifacts.every(item => item.present && /^[a-f0-9]{64}$/.test(item.sha256)));
  const rendered = tool.output.render({}, result);
  assert.equal(JSON.parse(rendered[0].text).head, result.head);
  assert.equal(execFileSync('git', ['status', '--porcelain=v1'], { cwd: root, encoding: 'utf8' }), before);
  await evidenceFiber.dispose();
  assert.equal(ctx.tools.get('svg_project_evidence'), undefined, 'Cordis unload removes the owned registration');
  const reloaded = ctx.plugin(plugin, { projectRoot: root });
  fibers.push(reloaded);
  await reloaded;
  assert.ok(ctx.tools.executable('svg_project_evidence'), 'plugin can be loaded again after disposal');
  const report = {
    executedAt: new Date().toISOString(),
    sourceCommit: result.head,
    archive: 'artifacts/dsh-svg-project-evidence-0.1.0.tgz',
    archiveSha256: createHash('sha256').update(readFileSync(archive)).digest('hex'),
    host: { cordis: '4.1.0', tools: '0.2.2-rc.5', systemPrompt: '0.2.2-rc.5' },
    checks: ['packed entrypoint import', 'dependency injection waits for tools', 'real ToolsService registration and schema',
      'tool execution and rendered JSON', 'four existing evidence hashes', 'read-only Git status',
      'automatic unregister on plugin unload', 'reload after disposal'],
    result: 'passed',
    scope: 'Real Cordis + DSH ToolsService and SystemPrompt; no Web UI, model conversation or marketplace publication.',
  };
  writeFileSync(join(root, 'doc/evidence/dsh-runtime-tests.json'), JSON.stringify(report, null, 2) + '\n');
  console.log('DSH packed plugin passed real Cordis/ToolsService lifecycle checks');
} finally {
  for (const fiber of fibers.reverse()) await fiber.dispose();
  assert.ok(resolve(temporary).startsWith(resolve(cache) + sep));
  rmSync(temporary, { recursive: true, force: true });
}
