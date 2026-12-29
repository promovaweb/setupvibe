# {{title}} documentation for Windows

The `windows` edition prepares a native kit on Windows 11 x64 (build 22621 or
later) and manages the WSL distributions through the WSL module. Run
`setupvibe windows <command>` to pick the edition for that run. Without a
saved edition, the binary on Windows uses `windows`.

The essential kit has PowerShell, OpenSSH Client, Git, Node.js LTS, TypeScript
7.0.2 and Tailscale. The Promovaweb CLIs (`clickupfy`, `designfy`,
`discordfy`, `inboundfy`, `pagespeedfy` and `specsfy`) come through npm when
you ask. Git, Node.js and Tailscale come from WinGet or, without it,
Chocolatey; OpenSSH comes from the Windows capability.

The edition also carries the optional `revios` item, outside every kit and
never included in `auto`, export or "mark all". When you ask for it and
confirm by typing `REVIOS`, SetupVibe downloads the AME Wizard and the ReviOS
Playbook, checks their SHA-256 and opens the AME Wizard so you can review and
apply the Playbook yourself. SetupVibe cannot undo the change: make a full
backup of the computer before applying it.

```powershell
{{bin}} init --dry-run
{{bin}} init --allow-elevation
{{bin}} install specsfy
{{bin}} doctor
```

`init` only repairs what is missing and adopts what already works.
Administrator operations require `--allow-elevation`; the Tailscale session
stays pending until you sign in to the tailnet.

## Map

- [cli.md](cli.md): every command, with arguments, options, output, effects, permissions, refusals, limits and examples.
- [tui.md](tui.md): Home, the eight modules, the WSL module, keys and theme.
- [mcp.md](mcp.md): tools, resources and prompt, with input, output, effects, refusals and examples.
- [configuration.md](configuration.md): `settings.json`, state files, vault and environment variables.
- [exit-codes.md](exit-codes.md): exit code table and the codes of each command.
- [troubleshooting.md](troubleshooting.md): symptom, cause, command and exit code of the failures the binary handles.
- [migration.md](migration.md): moving from the SetupVibe 1 `desktop.ps1` to the `windows` edition.

## Documentation in the binary

```powershell
{{bin}} --skill
{{bin}} --skill cli
{{bin}} docs troubleshooting --lang pt-BR
```

`{{bin}} --skill` and `{{bin}} docs` accept `cli`, `tui`, `mcp`, `config`,
`exit-codes`, `troubleshooting`, `migration`, `inventory` and `reference`. The
`inventory` topic is generated from the embedded catalog and `reference` holds
the reference generated from the registry.

## What only a real machine confirms

The manuals describe the code. WinGet and Chocolatey, UAC, the restart
requested by OpenSSH, `doctor --repair-windows`, file permissions, the native
npx of the skills, real WSL, `ssh copy-id` and `ssh test` against a server and
the full `revios` flow (Registry reading, release download and opening the AME
Wizard) have not been proven on a real Windows 11 machine yet.

## Language

Commands, options, configuration keys, `--json` fields and binary messages are
in English. This documentation exists in Brazilian Portuguese and in English,
with the technical terms kept.

[Command reference](../../../../docs/en/commands.md) · [Windows edition guide](../../../../docs/en/editions/windows/README.md)
