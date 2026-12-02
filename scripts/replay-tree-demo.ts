import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const temporary = mkdtempSync(join(tmpdir(), 'svg-tree-demo-'));
try {
  const commands = readFileSync(join(root, 'doc/transcript/tree-stage-four.txt'), 'utf8');
  const result = spawnSync(process.execPath, ['--experimental-transform-types', join(root, 'src/cli.ts')], {
    cwd: temporary, input: commands, encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /g#b \(box\) \*/);
  assert.match(result.stdout, /saved to checkpoint.svg/);
  assert.match(result.stdout, /undone\nsvg \(400x200\)\n/);
  assert.match(result.stdout, /redone\nsvg \(400x200\) \*\n/);
  assert.match(result.stdout, /error: cannot remove required component: b-rect/);
  writeFileSync(join(root, 'doc/evidence/tree-stage-four-output.txt'), result.stdout);
  console.log(result.stdout);
  console.log('Tree demo assertions passed; output saved to doc/evidence/tree-stage-four-output.txt');
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
