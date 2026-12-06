import { runTests } from '@vscode/test-electron';
import { cpSync, mkdirSync, mkdtempSync, rmSync, existsSync, createWriteStream } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import './build-vscode.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const temporary = mkdtempSync(join(tmpdir(), 'svgframe-vscode-test-'));
const workspace = join(temporary, 'workspace');
cpSync(join(root, 'vscode-extension/examples'), workspace, { recursive: true });
const executable = process.env.VSCODE_EXECUTABLE_PATH ?? (process.platform === 'win32'
  ? join(process.env.LOCALAPPDATA ?? '', 'Programs/Microsoft VS Code/Code.exe') : undefined);
const evidence = join(root, 'doc/evidence/vscode-extension-tests.json');
mkdirSync(dirname(evidence), { recursive: true });
const log = createWriteStream(join(temporary, 'extension-host.log'));
try {
  await runTests({
    ...(executable && existsSync(executable) ? { vscodeExecutablePath: executable } : { version: 'stable' }),
    extensionDevelopmentPath: join(root, 'vscode-extension'),
    extensionTestsPath: join(root, 'vscode-extension/dist/test.cjs'),
    extensionTestsEnv: { SVGFRAME_EVIDENCE_PATH: evidence },
    stdout: log, stderr: log,
    launchArgs: [workspace, '--user-data-dir', join(temporary, 'profile'), '--extensions-dir', join(temporary, 'extensions'),
      '--disable-workspace-trust', '--skip-welcome', '--skip-release-notes', '--disable-updates',
      '--disable-extension', 'github.copilot-chat', '--disable-extension', 'github.copilot'],
  });
  console.log('Real VSCode Extension Host tests passed; doc/evidence/vscode-extension-tests.json');
} catch (error) {
  const { readFileSync } = await import('node:fs');
  console.error(readFileSync(join(temporary, 'extension-host.log'), 'utf8').slice(-10000));
  throw error;
} finally {
  await new Promise(resolve => log.end(resolve));
  rmSync(temporary, { recursive: true, force: true });
}
