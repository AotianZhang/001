import type { Context } from '@deepseek-ai/cordis';
import { defineTool } from '@deepseek-ai/dsh-tools';
import { ProjectEvidence } from './evidence.ts';

export const name = 'dsh-svg-project-evidence';
export const inject = ['tools'];
export interface Config { projectRoot?: string; }

export function apply(ctx: Context, config: Config = {}): void {
  const evidence = new ProjectEvidence(config.projectRoot ?? process.cwd());
  ctx.tools.register(defineTool({
    name: 'svg_project_evidence',
    description: 'Read the configured SVG project Git HEAD, working-tree state, and hashes of existing delivery evidence. Does not run tests, modify files, commit, push, or claim unrecorded test results.',
    parameters: {},
    output: {
      schema: { type: 'object', additionalProperties: true },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }],
    },
    execute: async () => evidence.collect(),
    timeoutMs: 10000,
  }));
}
