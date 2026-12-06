import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const normalize = text => text.replaceAll('\r\n', '\n');
const source = normalize(readFileSync(join(root, 'doc/reference/phase_cli_1.md'), 'utf8'));
const section = source.slice(source.indexOf('## 6. 典型会话'));
assert.ok(section.startsWith('## 6. 典型会话'));
const blocks = [...section.matchAll(/```(text|xml)\n([\s\S]*?)```/g)];
const text = blocks.filter(block => block[1] === 'text').map(block => block[2]);
assert.equal(text.length, 4, 'basic transcript, flowchart goal tree, version A and version B');
const cases = [
  { id: 'basic', section: '§6', block: text[0] },
  { id: 'flowchart-a', section: '§6.1 version A', block: text[2] },
  { id: 'box-b', section: '§6.1 version B', block: text[3] },
].map(({ id, section, block }) => {
  const steps = [];
  for (const line of block.split('\n')) {
    if (line.startsWith('svg> ')) steps.push({ command: line.slice(5), expected: [] });
    else if (line.trim() && !line.startsWith('#') && !line.startsWith('$') && steps.length) steps.at(-1).expected.push(line);
  }
  assert.ok(steps.length);
  return { id, section, input: `doc/transcript/official-${id}.txt`, expected: `doc/transcript/official-${id}.expected.txt`,
    steps: steps.map(step => ({ command: step.command, expected: step.expected.join('\n') })) };
});
const outputs = new Map();
for (const scenario of cases) {
  outputs.set(scenario.input, scenario.steps.map(step => step.command).join('\n') + '\n');
  outputs.set(scenario.expected, scenario.steps.map(step => step.expected).join('\n') + '\n');
}
const xml = blocks.find(block => block[1] === 'xml');
assert.ok(xml);
outputs.set('doc/transcript/fixtures/other.svg', xml[2]);
outputs.set('doc/transcript/official-sessions.json', JSON.stringify({
  source: 'doc/reference/phase_cli_1.md',
  sourceSha256Lf: createHash('sha256').update(source).digest('hex'),
  extraction: '§6 and both §6.1 sessions, commands and expected outputs copied from source fences; prompts, shell banner, comments and blank separator lines excluded.',
  cases,
}, null, 2) + '\n');
for (const [path, content] of outputs) {
  const target = join(root, path);
  if (process.argv.includes('--check')) assert.equal(normalize(readFileSync(target, 'utf8')), content, `extracted material drifted: ${path}`);
  else { mkdirSync(dirname(target), { recursive: true }); writeFileSync(target, content); }
}
console.log(`Official source extraction ${process.argv.includes('--check') ? 'verified' : 'saved'}: ${cases.map(item => `${item.id}=${item.steps.length}`).join(', ')}`);
