# ebookfy

<!-- setupvibe:catalog:start -->

**ebookfy**: Official ebookfy CLI

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.6.0` | `exact` | optional | - |
| `macos` | `0.6.0` | `exact` | optional | - |
| `windows` | `0.6.0` | `exact` | optional | - |
| `omarchy` | `0.6.0` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:@promovaweb/ebookfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/ebookfy@0.6.0]@0.6.0` | - | no |
| `debian` | `mise` | `npm:@promovaweb/ebookfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/ebookfy@0.6.0]@0.6.0` | - | no |
| `omarchy` | `mise` | `npm:@promovaweb/ebookfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/ebookfy@0.6.0]@0.6.0` | - | no |
| `macos` | `mise` | `npm:@promovaweb/ebookfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/ebookfy@0.6.0]@0.6.0` | - | no |
| `windows` | `unsupported` | Outside the native Windows kit. Use Remote on Debian. | - | - |
| `wsl` | `mise` | `npm:@promovaweb/ebookfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/ebookfy@0.6.0]@0.6.0` | - | no |

- **Dependencies:** [Node.js](../languages/node.md)
- **Verify:** (`remote`, `macos`, `windows`) `ebookfy --version` (expected output: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.6\.0(?:\s\|$)`); (`omarchy`) `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'npm:@promovaweb/ebookfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/ebookfy@0.6.0]@0.6.0' -- ebookfy --version` (expected output: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.6\.0(?:\s\|$)`)
- **Kits:** [Promovaweb ecosystem](../../kits/promovaweb.md)
- **Official links:** [Official website](https://registry.npmjs.org/@promovaweb/ebookfy/0.6.0)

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
