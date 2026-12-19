# TypeScript

<!-- setupvibe:catalog:start -->

**TypeScript**: TypeScript compiler for Node.js.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `windows` | `7.0.2` | `exact` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `windows` | `config` | `npm-global` | - | - |

- **Dependencies:** [Node.js](./node.md)
- **Verify:** `tsc --version` (expected output: `7.0.2`)
- **Kits:** None.
- **Official links:** [Official website](https://www.typescriptlang.org/)

<!-- setupvibe:catalog:end -->

## What it is

TypeScript adds static type checking to JavaScript and ships the `tsc` compiler. It is included in the `windows` edition native kit at the exact version `7.0.2` so you can type-check and compile TypeScript directly on a Windows host without manual setup.

## How SetupVibe installs it

The `typescript` item exists only in the `windows` edition (`method: config`, action `npm-global`, `policy: exact`), requiring [Node.js](node.md) first:

- Locates `npm-cli.js` next to the active Node.js `npm.cmd` shim and runs `node <npm-cli.js> install --global --ignore-scripts typescript@7.0.2`, avoiding `cmd.exe` argument parsing issues.
- Does not require elevation.

The `verify` check runs `tsc --version` (expecting `7.0.2`). On a second run, SetupVibe skips installation when `tsc.cmd` already reports `7.0.2`.

```powershell
setupvibe windows show typescript
setupvibe windows auto --dry-run
```

## Where the files go

- **Global npm shims:** `%AppData%\npm\tsc.cmd` and `%AppData%\npm\tsserver.cmd`.
- **Installed package:** `%AppData%\npm\node_modules\typescript\`.

## Practical guide

Check the installed `tsc` compiler version:

```powershell
tsc --version
```

Create a starter `tsconfig.json` in a project folder:

```powershell
tsc --init
```

Run type checking without emitting `.js` files:

```powershell
tsc --noEmit
```

Compile the project according to `tsconfig.json`:

```powershell
tsc
```

## Configuration

TypeScript is configured per project through `tsconfig.json`. SetupVibe does not create or edit `tsconfig.json`, and no `settings.json` key affects this item.

## Remove

On the `windows` edition, `remove` exits with code 11 pointing to the origin provider. To uninstall global TypeScript manually on Windows, use `npm`:

```powershell
npm uninstall --global typescript
```

## Common problems

- **`tsc` is not found after installation:** `%AppData%\npm` may not be in the current PowerShell session's `PATH`. Open a new terminal or verify with `$env:Path -split ';' | Select-String npm`.
- **Version mismatch against `7.0.2` in `check`:** an older global TypeScript version was already installed. Run `setupvibe windows auto` or reinstall explicitly with `npm install --global typescript@7.0.2`.

## Links

- [Official website](https://www.typescriptlang.org/)
- [TypeScript documentation](https://www.typescriptlang.org/docs/)
- Related items: [Node.js](node.md)
- Concepts: [Install methods](../../concepts/install-methods.md)
- Command reference: [Windows CLI](../../../../platforms/windows/docs/en/cli.md)

Back to [Languages](README.md) or to the [main documentation](../../README.md).
