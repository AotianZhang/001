# SVGFrame — Phase 2

TypeScript SVG CLI with four extension points, code/config plugin assembly, an SVG VSCode extension, and a DSH evidence tool.

## Quick start

Requires Node.js 24 and Git; VSCode is required only for extension tests.

```sh
npm ci
npm test
npm run cli
npm run cli -- --config plugins.config.json
npm run typecheck
```

## Deliverables

- [Architecture, contracts and usage](doc/README.md)
- [Final report and acceptance status](doc/final-report.md)
- [VSCode extension](vscode-extension/README.md): npm run build:vscode / npm run test:vscode
- [DSH plugin](dsh-plugin/README.md): npm run build:dsh / npm run test:dsh
- [Generated CLI metrics](docs/metrics/README.md): npm run metrics -- --target p2 --verify
- [Architecture PlantUML](doc/architecture/phase2.puml)

Installable packages are in artifacts/. No API key is needed for CLI or VSCode tests.

The two real UI screenshots are in [doc/images](doc/images/README.md), including an actual Outline click that navigates to source line 3. The packed DSH plugin also passes real Cordis/ToolsService registration, execution and unload/reload checks. The supplied Phase 1 assignment is now archived, and all 45 official session commands are replayed with state assertions and byte-identical code/config outputs. [Official session acceptance](doc/evidence/official-sessions.md) lists the remaining feedback/alignment differences; literal sample output is not claimed to match exactly.

## Phase 1 historical notes

Phase 1 CLI SVG editor implemented in TypeScript with an object-oriented shape model and the Command pattern for undo/redo.

## Requirements

- Node.js 22.7 or newer (the project uses Node's built-in TypeScript transformation).

## Run

```powershell
npm run cli
```

Commands can also be replayed from a file:

```powershell
node --experimental-transform-types src/cli.ts < commands.txt
```

The complete command reference and architecture notes are in [`doc/README.md`](doc/README.md).
