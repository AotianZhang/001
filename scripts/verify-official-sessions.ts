import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createDefaultApplication, createConfiguredApplication } from '../src/cli.ts';
import type { DocumentModel } from '../src/domain/Document.ts';
import type { ExtensionPlugin, ExtensionRegistrar } from '../src/extensions/Contracts.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
execFileSync(process.execPath, [join(root, 'scripts/extract-official-sessions.mjs'), '--check'], { stdio: 'inherit' });
type Step = { command: string; expected: string };
type Scenario = { id: string; section: string; input: string; expected: string; steps: Step[] };
const materials = JSON.parse(readFileSync(join(root, 'doc/transcript/official-sessions.json'), 'utf8')) as {
  source: string; sourceSha256Lf: string; cases: Scenario[];
};
const temporary = mkdtempSync(join(tmpdir(), 'svg-official-sessions-'));
const initialCwd = process.cwd();
const disabled = ['--no-stats', '--no-dir', '--no-box', '--no-tree-star', '--no-box-label'];
const hash = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');
const normalizeTree = (text: string) => text.split('\n').map(line => {
  // Preserve branch prefixes exactly; only the name-to-attribute display column is flexible.
  const aligned = line.replace(/^((?:[│ ]{4})*[├└]── )(\S+) +/, '$1$2 ');
  // Both official flowcharts create a black line but omit its stroke in the illustrative tree.
  return aligned.includes('line#arrow1 ') ? aligned.replace(/ stroke=black$/, '') : aligned;
}).join('\n');
const reports: object[] = [];

class DocumentProbe implements ExtensionPlugin {
  readonly manifest = { name: 'test-document-probe', contributes: { commands: ['__capture_document'] } };
  private value?: DocumentModel;
  activate(registrar: ExtensionRegistrar): void {
    registrar.registerCommand({ name: '__capture_document', help: '__capture_document', execute: (_args, context) => {
      this.value = context.getDocument()?.clone();
      return undefined;
    } });
  }
  capture(app: { execute(line: string): unknown }): DocumentModel {
    app.execute('__capture_document');
    assert.ok(this.value);
    return this.value;
  }
}

function assertState(id: string, step: Step, document: DocumentModel): void {
  const attribute = (shape: string, name: string, expected: string) => {
    assert.equal(document.find(shape)?.getAttr(name), expected, `${id}: ${step.command}: ${shape}.${name}`);
  };
  if (id !== 'basic' && document.find('arrow1')) attribute('arrow1', 'stroke', 'black');
  if (id === 'basic') {
    if (step.command === 'move c1 30 0' || step.command === 'redo') attribute('c1', 'cx', '130');
    if (step.expected === 'circle#c1 moved back to (100,100)') attribute('c1', 'cx', '100');
    if (step.command.startsWith('set title')) attribute('title', 'text', 'My Diagram v2');
    if (step.expected === 'text#title updated: text="My Diagram"') attribute('title', 'text', 'My Diagram');
    if (step.command === 'delete box') assert.equal(document.find('box'), undefined);
    if (step.expected === 'rect#box restored into g#markers') {
      assert.equal(document.find('box')?.parent?.id, 'markers');
      attribute('c1', 'cx', '130');
      attribute('title', 'text', 'My Diagram');
    }
    if (step.command === 'read other.svg') {
      assert.equal(document.count(), 7);
      assert.equal(document.width, 400);
      assert.equal(document.height, 300);
      assert.ok(document.find('rect1'));
    }
  } else if (id === 'flowchart-a') {
    if (step.command === 'move node2 0 100') {
      attribute('process', 'y', '200'); attribute('process-label', 'y', '235');
    }
    if (step.command === 'undo') {
      attribute('process', 'y', '100'); attribute('process-label', 'y', '135');
    }
    if (step.command.startsWith('set process-label')) attribute('process-label', 'text', '处理数据 v2');
  } else {
    if (step.command.startsWith('create box n1')) {
      attribute('n1-rect', 'fill', '#4a90d9'); attribute('n1-label', 'x', '140'); attribute('n1-label', 'y', '135');
    }
    if (step.command.startsWith('create box n2')) attribute('n2-rect', 'fill', '#4a90d9');
    if (step.command === 'move n2 0 100') {
      attribute('n2-rect', 'y', '200'); attribute('n2-label', 'y', '235');
    }
    if (step.expected === 'box#n2 moved back by (0,-100)') {
      attribute('n2-rect', 'y', '100'); attribute('n2-label', 'y', '135');
    }
    if (step.command === 'set n2 fill #f5a623') {
      attribute('n2-rect', 'fill', '#f5a623'); assert.equal(document.find('n2')?.getAttr('fill'), undefined);
    }
    if (step.command.startsWith('set n2 label')) attribute('n2-label', 'text', '处理数据 v2');
    if (step.expected === 'box#n2 label restored: "处理数据"') {
      attribute('n2-label', 'text', '处理数据'); attribute('n2-rect', 'fill', '#f5a623');
    }
  }
}

function presentationDifference(id: string, step: Step, actual: string): string {
  if (step.command === 'tree') {
    assert.equal(normalizeTree(actual), normalizeTree(step.expected), `${id}: official tree structure, geometry, labels and fills`);
    return 'Name-column padding differs; line#arrow1 also displays its explicit black stroke omitted by the example. Branch prefixes and all displayed values match; stroke is separately asserted.';
  }
  if (step.command === 'undo') { assert.equal(actual, 'undone'); return 'Existing final-compatible undo feedback is "undone"; restored state is separately asserted.'; }
  if (step.command === 'redo') { assert.equal(actual, 'redone'); return 'Existing final-compatible redo feedback is "redone"; restored state is separately asserted.'; }
  if (id === 'basic' && step.command === 'move c1 30 0') {
    assert.equal(actual, 'circle#c1 moved by (30,0)'); return 'Existing final-compatible move feedback reports displacement; the expected absolute position is separately asserted.';
  }
  if (id === 'box-b') {
    const allowed: Record<string, string> = {
      'create box n1 120 100 160 60 "开始"': 'g#n1 created',
      'create box n2 520 100 160 60 "处理数据"': 'g#n2 created',
      'move n2 0 100': 'g#n2 moved by (0,100)',
      'set n2 fill #f5a623': 'g#n2 updated: fill="#f5a623"',
      'set n2 label "处理数据 v2"': 'g#n2 updated: label="处理数据 v2"',
    };
    assert.equal(actual, allowed[step.command], `unclassified difference: ${step.command}`);
    return 'Generic host feedback uses the SVG type g; box template and attribute effects are separately asserted.';
  }
  assert.fail(`Unclassified official output difference: ${id}: ${step.command}\nexpected: ${step.expected}\nactual: ${actual}`);
}

try {
  for (const scenario of materials.cases) {
    const box = scenario.id === 'box-b';
    const plugins = box ? ['box', 'tree-box-type'].map(name => ({ module: join(root, 'src/plugins', name) })) : [];
    const config = join(temporary, `${scenario.id}.json`);
    writeFileSync(config, JSON.stringify({ plugins }));
    const input = readFileSync(join(root, scenario.input));
    assert.equal(input.toString().trim(), scenario.steps.map(step => step.command).join('\n'));
    const flags = box ? ['--no-stats', '--no-dir', '--no-tree-star'] : disabled;
    const generated = new Map<string, string>();
    const run = (name: string, entry: string, args: string[]) => {
      const cwd = join(temporary, `${scenario.id}-cli`);
      mkdirSync(cwd, { recursive: true });
      writeFileSync(join(cwd, 'other.svg'), readFileSync(join(root, 'doc/transcript/fixtures/other.svg')));
      const saved = scenario.id === 'basic' ? 'demo.svg' : box ? 'flowchart-box.svg' : 'flowchart.svg';
      rmSync(join(cwd, saved), { force: true });
      const output = spawnSync(process.execPath, ['--experimental-transform-types', entry, ...args], {
        cwd, input: name === 'final' ? '' : input, maxBuffer: 2 * 1024 * 1024,
      });
      assert.equal(output.status, 0, output.stderr.toString());
      assert.equal(output.error, undefined);
      generated.set(name, readFileSync(join(cwd, saved), 'utf8'));
      if (process.argv.includes('--write-evidence')) {
        writeFileSync(join(root, `doc/evidence/official-${scenario.id}-${name}.txt`), output.stdout);
        if (name === 'code') writeFileSync(join(root, `doc/evidence/official-${scenario.id}.svg`), generated.get(name)!);
      }
      return output.stdout;
    };
    const code = run('code', join(root, 'src/cli.ts'), flags);
    const configured = run('config', join(root, 'src/cli.ts'), ['--config', config]);
    assert.deepEqual(code, configured, `A/B byte parity: ${scenario.id}`);
    assert.equal(generated.get('code'), generated.get('config'), `A/B saved SVG parity: ${scenario.id}`);
    let finalParity: boolean | null = null;
    if (!box) {
      const finalDirectory = join(temporary, `final-${scenario.id}`);
      for (const path of execFileSync('git', ['ls-tree', '-r', '--name-only', 'final', '--', 'src'], { cwd: root, encoding: 'utf8' }).trim().split('\n')) {
        mkdirSync(dirname(join(finalDirectory, path)), { recursive: true });
        writeFileSync(join(finalDirectory, path), execFileSync('git', ['show', `final:${path}`], { cwd: root }));
      }
      writeFileSync(join(finalDirectory, 'package.json'), '{"type":"module"}');
      // final hard-codes readline terminal:true and echoes piped input. Compare execute results directly,
      // as the existing compatibility test does, without treating input echo as a command result.
      const finalRunner = join(finalDirectory, 'run.mjs');
      writeFileSync(finalRunner, `import {execute} from ${JSON.stringify(pathToFileURL(join(finalDirectory, 'src/cli.ts')).href)};
for (const line of ${JSON.stringify(scenario.steps.map(step => step.command))}) {
  try { const output = execute(line); if (output !== undefined) console.log(output); }
  catch (error) { console.log('error: ' + error.message); }
}\n`);
      assert.deepEqual(code, run('final', finalRunner, []), 'official baseline command results must remain final-compatible');
      assert.equal(generated.get('code'), generated.get('final'));
      finalParity = true;
    }
    const semanticCwd = join(temporary, `${scenario.id}-semantic`);
    mkdirSync(semanticCwd);
    writeFileSync(join(semanticCwd, 'other.svg'), readFileSync(join(root, 'doc/transcript/fixtures/other.svg')));
    process.chdir(semanticCwd);
    const app = createDefaultApplication({ stats: false, dir: false, treeStar: false, box, boxLabel: box });
    const probe = new DocumentProbe();
    app.installPlugin(probe);
    const differences: object[] = [];
    const outputs: string[] = [];
    for (const step of scenario.steps) {
      const before = step.command === 'init 800 600' ? undefined : probe.capture(app).root.toSvg();
      let actual: string;
      try { actual = app.execute(step.command) ?? ''; }
      catch (error) { actual = `error: ${(error as Error).message}`; }
      outputs.push(actual);
      const document = probe.capture(app);
      if (step.expected.startsWith('error:')) assert.equal(document.root.toSvg(), before, 'expected rejection must preserve the document');
      assertState(scenario.id, step, document);
      if (actual !== step.expected) differences.push({ command: step.command, expected: step.expected, actual,
        reason: presentationDifference(scenario.id, step, actual) });
    }
    assert.equal(code.toString(), outputs.join('\n') + '\n', 'state-checked execution must match the actual CLI transcript');
    if (box) {
      const roundtrip = await createConfiguredApplication(config);
      roundtrip.execute('read flowchart-box.svg');
      assert.equal(roundtrip.execute('tree'), app.execute('tree'));
      const fallback = createDefaultApplication({ box: false, stats: false, dir: false, treeStar: false, boxLabel: false });
      fallback.execute('read flowchart-box.svg');
      assert.doesNotMatch(fallback.execute('tree')!, /\(box\)/);
      assert.match(fallback.execute('show n2-label')!, /"处理数据"/);
    }
    const lastDocument = probe.capture(app);
    assert.equal(lastDocument.count(), scenario.id === 'basic' ? 7 : 8);
    process.chdir(initialCwd);
    reports.push({ id: scenario.id, section: scenario.section, commands: scenario.steps.length,
      codeConfigByteIdentical: true, savedSvgByteIdentical: true, identicalWorkingDirectoryAndInitialFiles: true,
      finalExecuteByteIdentical: finalParity,
      semanticAssertions: 'passed', literalOfficialOutputIdentical: differences.length === 0,
      outputBytes: code.length, outputSha256: hash(code), savedSvgSha256: hash(generated.get('code')!),
      presentationDifferences: differences });
  }
  const sourceBaseCommit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  const sourceState = spawnSync('git', ['diff', '--quiet', 'HEAD', '--', 'src', 'vscode-extension/src', 'dsh-plugin/src'], { cwd: root });
  assert.ok(sourceState.status === 0 || sourceState.status === 1);
  const report = {
    executedAt: new Date().toISOString(), sourceCommit: sourceState.status === 0 ? sourceBaseCommit : null,
    sourceBaseCommit, uncommittedProductionSources: sourceState.status !== 0,
    assignment: { path: materials.source, sourceSha256Lf: materials.sourceSha256Lf },
    sessions: reports,
    result: 'passed-with-presentation-differences',
    scope: 'All official commands replayed. A/B outputs and saved SVGs are byte-identical; basic and version A match final. Domain checkpoints and normalized trees match the assignment. Literal feedback and alignment differences remain explicitly listed.',
  };
  if (process.argv.includes('--write-evidence')) writeFileSync(join(root, 'doc/evidence/official-sessions.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ result: report.result, sessions: reports.map((item: any) => ({ id: item.id, commands: item.commands, differences: item.presentationDifferences.length })) }, null, 2));
} finally {
  process.chdir(initialCwd);
  assert.ok(resolve(temporary).startsWith(resolve(tmpdir()) + sep));
  rmSync(temporary, { recursive: true, force: true });
}
