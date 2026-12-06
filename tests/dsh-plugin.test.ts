import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Context } from '@deepseek-ai/cordis';
import type { ToolDefinition } from '@deepseek-ai/dsh-tools';
import { ProjectEvidence } from '../dsh-plugin/src/evidence.ts';
import { apply, inject, name } from '../dsh-plugin/src/index.ts';

const temporary = mkdtempSync(join(tmpdir(), 'dsh-svg-evidence-'));
try {
  const git = (...args: string[]) => execFileSync('git', ['-C', temporary, ...args], { encoding: 'utf8' }).trim();
  git('init');
  writeFileSync(join(temporary, 'README.md'), 'fixture');
  git('add', 'README.md');
  git('-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '-m', 'fixture');
  const clean = new ProjectEvidence(temporary).collect();
  assert.equal(clean.clean, true);
  assert.equal(clean.artifacts.every(item => !item.present), true);
  mkdirSync(join(temporary, 'doc/evidence'), { recursive: true });
  const report = join(temporary, 'doc/evidence/assembly-parity.json');
  writeFileSync(report, JSON.stringify({ result: 'passed', sourceCommit: git('rev-parse', 'HEAD') }));
  const before = readFileSync(report);
  const evidence = new ProjectEvidence(temporary).collect();
  assert.equal(evidence.clean, false);
  assert.equal(evidence.artifacts[0].present, true);
  assert.equal(evidence.artifacts[0].matchesCurrentHead, true);
  assert.match(evidence.artifacts[0].sha256!, /^[a-f0-9]{64}$/);
  writeFileSync(report, '{bad json');
  assert.equal(new ProjectEvidence(temporary).collect().artifacts[0].present, false);
  writeFileSync(report, before);
  let registered: ToolDefinition | undefined;
  const ctx = { tools: { register(tool: ToolDefinition) { registered = tool; return () => {}; } } } as unknown as Context;
  apply(ctx, { projectRoot: temporary });
  assert.deepEqual(inject, ['tools']);
  assert.equal(name, 'dsh-svg-project-evidence');
  assert.equal(registered?.name, 'svg_project_evidence');
  assert.ok(registered?.execute);
  const result = await registered.execute({}, {} as never) as ReturnType<ProjectEvidence['collect']>;
  assert.equal(result.head, git('rev-parse', 'HEAD'));
  assert.equal(result.artifacts[0].present, true);
  assert.deepEqual(readFileSync(report), before, 'tool must not modify evidence');
  mkdirSync(join(temporary, 'sub'));
  assert.throws(() => new ProjectEvidence(join(temporary, 'sub')).collect(), /repository root/);
  console.log('DSH real defineTool registration and read-only evidence tests passed');
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
