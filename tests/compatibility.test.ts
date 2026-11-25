import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createApplication } from '../src/application.ts';

// Extract original sources from the assignment's Phase 1 baseline.
const baseline = 'final';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const temporary = mkdtempSync(join(tmpdir(), 'svg-phase1-compatibility-'));
try {
  const paths = execFileSync('git', ['ls-tree', '-r', '--name-only', baseline, '--', 'src'], { cwd: root, encoding: 'utf8' }).trim().split('\n');
  assert.ok(paths.length > 0);
  for (const path of paths) {
    const target = join(temporary, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, execFileSync('git', ['show', `${baseline}:${path}`], { cwd: root }));
  }
  writeFileSync(join(temporary, 'package.json'), '{"type":"module"}');
  const svg = join(temporary, 'session.svg').replaceAll('\\', '/');
  const commands = [
    'help', 'init', 'canvas', 'canvas 500 400',
    'create g outer', 'create g inner in outer',
    'create rect r 1 2 30 40 red in inner', 'create circle c 10 20 3 blue in inner',
    'create ellipse e 10 20 3 4', 'create line l 1 2 3 4 black', 'create text t 4 5 "hello world" in outer',
    'tree', 'show r', 'move inner 5 6', 'scale inner 2', 'set r fill green',
    'set t text "changed"', 'front r', 'back r', 'group pair c r', 'tree inner',
    'ungroup pair', 'addto outer c', 'delete e', 'undo', 'redo',
    `save "${svg}"`, 'undo', `read "${svg}"`, 'tree', 'show t',
    'create rect r 1 2 3 4', 'set r unknown value', 'tree', 'canvas 200', 'help'
  ];
  const runner = `
    import {execute} from ${JSON.stringify(pathToFileURL(join(temporary, 'src/cli.ts')).href)};
    const commands = ${JSON.stringify(commands)};
    console.log(JSON.stringify(commands.map(line => {try {return execute(line) ?? null;} catch(error) {return 'error: ' + error.message;}})));
  `;
  const result = spawnSync(process.execPath, ['--experimental-transform-types', '--input-type=module', '-e', runner], { cwd: temporary, input: '', encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  const expected = JSON.parse(result.stdout);
  const application = createApplication();
  const actual = commands.map(line => {
    try { return application.execute(line) ?? null; }
    catch (error) { return `error: ${(error as Error).message}`; }
  });
  assert.deepEqual(actual, expected);
  console.log(`Phase 1 compatibility passed: ${commands.length} command outputs match ${baseline} byte for byte`);
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
