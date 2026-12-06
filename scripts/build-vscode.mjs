import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
await build({
  absWorkingDir: root, entryPoints: ['vscode-extension/src/extension.ts'],
  outfile: 'vscode-extension/dist/extension.cjs', bundle: true, platform: 'node',
  format: 'cjs', target: 'node20', external: ['vscode'], sourcemap: true,
});
await build({
  absWorkingDir: root, entryPoints: ['vscode-extension/test/index.ts'],
  outfile: 'vscode-extension/dist/test.cjs', bundle: true, platform: 'node',
  format: 'cjs', target: 'node20', external: ['vscode'],
});
console.log('VSCode extension and integration runner built');
