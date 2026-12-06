import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const temporary = mkdtempSync(join(tmpdir(), 'svg-assembly-parity-'));
const directory = join(temporary, 'fixed-cwd');
const configDirectory = join(temporary, 'configs');
mkdirSync(directory);
mkdirSync(configDirectory);
mkdirSync(join(directory, 'docs'));
writeFileSync(join(directory, '.hidden'), 'hidden');
writeFileSync(join(directory, 'seed.svg'), '<svg width="100" height="80"><rect id="seed" x="1" y="2" width="3" height="4" fill="red"/></svg>');
const cli = join(root, 'src/cli.ts');
const config = join(configDirectory, 'plugins.json');
const errorsConfig = join(configDirectory, 'invalid.json');
const disabledFlags = ['--no-stats', '--no-dir', '--no-box', '--no-tree-star', '--no-box-label'];
const modules = ['stats', 'dir', 'box', 'tree-box-type', 'tree-star'].map(folder => ({ module: join(root, 'src/plugins', folder) }));
const results: object[] = [];
try {
  const cases = [
    { name: 'baseline', transcript: 'cli-1.txt', flags: disabledFlags, plugins: [] },
    { name: 'box', transcript: 'box-assembly.txt', flags: [], plugins: modules },
    { name: 'commands', transcript: 'command-plugins.txt', flags: [], plugins: modules },
  ];
  for (const scenario of cases) {
    const input = readFileSync(join(root, 'doc/transcript', scenario.transcript));
    assert.doesNotMatch(input.toString(), /^svg>/m);
    writeFileSync(config, JSON.stringify({ plugins: scenario.plugins }));
    const run = (flags: string[]) => {
      // Each run starts with identical files; the scenario's output SVG is removed outside the CLI.
      rmSync(join(directory, 'generated.svg'), { force: true });
      const initial = readdirSync(directory).sort();
      const output = spawnSync(process.execPath, ['--experimental-transform-types', cli, ...flags], {
        cwd: directory, input, maxBuffer: 2 * 1024 * 1024,
      });
      assert.equal(output.status, 0, output.stderr.toString());
      return { output: output.stdout, initial };
    };
    const code = run(scenario.flags);
    const configured = run(['--config', config]);
    assert.deepEqual(code.initial, configured.initial);
    assert.deepEqual(code.output, configured.output, scenario.name + ' output must be byte-for-byte identical');
    if (scenario.name === 'box') {
      assert.match(code.output.toString(), /g#n1 \(box\) \*/);
      assert.match(code.output.toString(), /cannot remove required component/);
    }
    if (scenario.name === 'commands') {
      assert.match(code.output.toString(), /^\[DIR\]  docs\n\[FILE\]  .hidden\n\[FILE\]  seed.svg\n/);
      assert.match(code.output.toString(), /error: no document/);
      assert.match(code.output.toString(), /rect: 1  \(total 1, containers 0\)/);
    }
    results.push({
      session: scenario.name, input: scenario.transcript, bytes: code.output.length,
      sha256: createHash('sha256').update(code.output).digest('hex'), identical: true,
    });
    if (process.argv.includes('--write-evidence')) {
      writeFileSync(join(root, 'doc/evidence', `assembly-${scenario.name}-code.txt`), code.output);
      writeFileSync(join(root, 'doc/evidence', `assembly-${scenario.name}-config.txt`), configured.output);
    }
  }
  writeFileSync(errorsConfig, '{"plugins":[{"module":1}]}');
  const invalid = spawnSync(process.execPath, ['--experimental-transform-types', cli, '--config', errorsConfig], {
    cwd: directory, input: 'init\ntree\nstats\ndir\n', encoding: 'utf8',
  });
  assert.equal(invalid.status, 0, invalid.stderr);
  assert.equal(invalid.stdout, 'error: invalid plugin config\ncanvas 800x600 created\nsvg (800x600)\nerror: unknown command: stats\nerror: unknown command: dir\n');
  const missing = join(configDirectory, 'does-not-exist.json');
  const missingResult = spawnSync(process.execPath, ['--experimental-transform-types', cli, '--config', missing], {
    cwd: directory, input: 'help\n', encoding: 'utf8',
  });
  assert.equal(missingResult.status, 0, missingResult.stderr);
  assert.match(missingResult.stdout, /^error: invalid plugin config\ninit /);
  // Defaults and paths are independent from the config file's directory.
  const diagnostic = spawnSync(process.execPath, ['--experimental-transform-types', cli, '--config'], { cwd: directory, encoding: 'utf8' });
  assert.equal(diagnostic.status, 1);
  assert.match(diagnostic.stderr, /--config requires a file path/);
  const record = { sessions: results, configFailureContinuesStartup: true, logsOutsideFixedDirectory: true };
  if (process.argv.includes('--write-evidence')) {
    writeFileSync(join(root, 'doc/evidence/assembly-parity.json'), JSON.stringify(record, null, 2) + '\n');
  }
  console.log(JSON.stringify(record, null, 2));
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
console.log('code/config CLI sessions and startup recovery passed');
