# Agentlytics

<!-- setupvibe:catalog:start -->

**Agentlytics**: Coding agent usage dashboard, run by PM2.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.2.13` | `exact` | optional | - |
| `macos` | `0.2.13` | `exact` | optional | - |
| `linux` | `0.2.13` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:agentlytics@0.2.13` | - | no |
| `debian` | `mise` | `npm:agentlytics@0.2.13` | - | no |
| `mint` | `mise` | `npm:agentlytics@0.2.13` | - | no |
| `zorin` | `mise` | `npm:agentlytics@0.2.13` | - | no |
| `arch` | `mise` | `npm:agentlytics@0.2.13` | - | no |
| `bluefin` | `mise` | `npm:agentlytics@0.2.13` | - | no |
| `macos` | `mise` | `npm:agentlytics@0.2.13` | - | no |
| `wsl` | `mise` | `npm:agentlytics@0.2.13` | - | no |

- **Dependencies:** [Node.js](../languages/node.md), [PM2](../devops/pm2.md)
- **Verify:** `node -e "const fs=require('fs'),p=require('path'),cp=require('child_process');const d=cp.execFileSync('mise',['where','npm:agentlytics@{version}'],{encoding:'utf8'}).trim();const f=[p.join(d,'node_modules/agentlytics/package.json'),p.join(d,'lib/node_modules/agentlytics/package.json')].find(fs.existsSync);if(!f)process.exit(1);console.log(JSON.parse(fs.readFileSync(f,'utf8')).version)"` (expected output: `0.2.13`)
- **Kits:** [AI](../../kits/ai.md)
- **Official links:** [Official website](https://www.npmjs.com/package/agentlytics)

<!-- setupvibe:catalog:end -->

## What it is

<!-- escrever -->

## How SetupVibe installs it

<!-- escrever -->

## Where the files go

<!-- escrever -->

## Practical guide

<!-- escrever -->

## Configuration

<!-- escrever -->

## Remove

<!-- escrever -->

## Common problems

<!-- escrever -->

## Links

<!-- escrever -->
