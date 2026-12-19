# SetupVibe WSL documentation

The WSL edition runs on a Windows x64 client and manages the user's WSL 2: it enables the feature, creates or adopts the Debian distribution, starts, stops, exports, imports and removes distributions and prepares the Remote edition inside them. Linux tools belong to Remote, inside the distribution; the Windows edition handles the utilities of Windows itself.

Run `setupvibe wsl <command>` to use the edition for that run. On Windows, without a prefix and without a saved edition, the binary uses the `windows` edition. Run `setupvibe edition set wsl` to save the choice; in the TUI, press `E` to open the edition menu.

```powershell
irm https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1 | iex   # installs setupvibe.exe
{{bin}} doctor   # checks virtualization, WSL and pending restarts
{{bin}} init --dry-run   # plan to enable WSL 2 and install Debian
{{bin}} init   # applies; may need an elevated PowerShell and a restart
{{bin}} distro provision Debian --user ana   # prepares Remote inside Debian
```

## Map

- [cli.md](cli.md): commands, global options, output conventions and each command with arguments, effects, refusals and examples.
- [tui.md](tui.md): Home, modules, keys and the WSL module with the distribution and host actions.
- [mcp.md](mcp.md): tools, resources and prompt, with the `wsl_distro` tool, and the input, output and limits of each one.
- [configuration.md](configuration.md): `settings.json`, WSL receipts and lock, `credentials.json` and environment variables.
- [exit-codes.md](exit-codes.md): exit-code table, the codes of each command and how to handle them in PowerShell.
- [troubleshooting.md](troubleshooting.md): symptom, cause, command and exit code of host and distribution failures.
- [migration.md](migration.md): where SetupVibe 1 leftovers live on the host and in the distributions and which edition migrates them.

## Embedded documentation

`{{bin}} --skill` and `{{bin}} docs` print the edition's embedded documentation, without access to the repository:

```powershell
{{bin}} --skill   # everything
{{bin}} docs cli   # the CLI with the generated reference
{{bin}} docs mcp --lang en   # MCP in English
```

Accepted topics are `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory` and `reference`. The `inventory` topic holds the edition's single item, `wsl`.

## Language

Code, the names of commands, options, configuration keys, `--json` fields and binary messages are in English. This documentation exists in Brazilian Portuguese and English. `SETUPVIBE_LANG`, or `--lang` in `{{bin}} docs`, picks the embedded version.

## Limits

SetupVibe tests simulate `wsl.exe`, `dism.exe` and PowerShell. Enabling the Windows features, the restart request, the first Debian start, the online catalog format, export, import, removal, Remote preparation in the guest, replacing `setupvibe.exe` through `upgrade` and the TUI in Windows Terminal are confirmed only on a real machine.

[Command reference](../../../../docs/en/commands.md) · [WSL edition guide](../../../../docs/en/editions/wsl/README.md)
