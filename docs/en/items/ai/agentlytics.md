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

Agentlytics collects local usage metrics from your coding agents (sessions, tokens and history) and serves a local web dashboard on port `4637` managed by [PM2](../devops/pm2.md). SetupVibe includes it in the AI kit to track activity across multiple agents on the same machine.

## How SetupVibe installs it

- **`linux`, `remote` and `macos` editions:** installs `npm:agentlytics@0.2.13` via [mise](../../concepts/mise.md) with `mise use --global --yes`, without sudo, after [Node.js](../languages/node.md) and [PM2](../devops/pm2.md).
- **Post-install step (`agentlytics:native`):** `mise`'s npm backend can skip native lifecycle scripts. After install, SetupVibe checks whether `better_sqlite3.node` exists inside `better-sqlite3` and runs `prebuild-install` (or `npm rebuild better-sqlite3`) automatically when missing.
- **Version, verify and idempotency:** pinned to `0.2.13` (`exact`). Verify resolves `mise where npm:agentlytics@0.2.13` and reads the installed `package.json` version.

```bash
setupvibe linux install agentlytics --dry-run
```

## Where the files go

- **mise installation:** `~/.local/share/mise/installs/npm-agentlytics/0.2.13/` and shim at `~/.local/share/mise/shims/agentlytics`.
- **Local cache and database:** `~/.agentlytics/`.

## Practical guide

Run a one-off collection without keeping the server running:

```bash
agentlytics --collect
```

Start the dashboard in the background with PM2 and verify it:

```bash
pm2 start agentlytics --name agentlytics
pm2 list
```

Check logs or refresh the collection:

```bash
pm2 logs agentlytics
pm2 restart agentlytics
```

With the service running, open `http://localhost:4637` in your browser (on a remote machine, forward it via `ssh -L 4637:127.0.0.1:4637 user@server`).

## Configuration

Agentlytics reads local agent directories and stores its SQLite cache in `~/.agentlytics/`. SetupVibe does not write a separate config file for it.

## Remove

```bash
setupvibe linux remove agentlytics --dry-run
```

Removal runs `mise unuse --global --yes npm:agentlytics`. If it is running under PM2, remove the process with `pm2 delete agentlytics`; `~/.agentlytics/` is preserved.

## Common problems

- **`Could not locate the bindings file` (`better_sqlite3.node`):** the native binding is missing. Run `setupvibe linux install agentlytics --force` to rerun `agentlytics:native`.
- **Dashboard unreachable on port `4637`:** check `pm2 list` and inspect `pm2 logs agentlytics`.
- **Stale metrics in the dashboard:** remove `~/.agentlytics` and run `agentlytics --collect` (or `pm2 restart agentlytics`) to rebuild the cache.

## Links

- [Agentlytics official npm package](https://www.npmjs.com/package/agentlytics)
- Kit: [AI](../../kits/ai.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- CLI reference: [Linux](../../../../linux/docs/en/cli.md), [Remote](../../../../remote/docs/en/cli.md)

Back to [AI](README.md) or the [main documentation](../../README.md).
