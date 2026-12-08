# Coming from SetupVibe 1 on Remote

On a VPS prepared by SetupVibe 1 (0.41.x), `{{bin}}` continues the work
without losing what you configured. `migrate` converts the shell, keeps a copy
of each file and only removes duplicates after your confirmation.

## Recognising the old installation

SetupVibe 1 writes no version to disk. The binary looks for the files it left:
`~/.zshrc` and `~/.tmux.conf` without the SetupVibe 2 markers, the
`~/.setupvibe/bin/ssh_copy_id` shortcut and `portainer-compose.yml`. It also
recognises the old installer lines when they match the embedded originals.

```bash
{{bin}} system
{{bin}} doctor
{{bin}} migrate --dry-run
```

The plan changes nothing. It shows what will be converted, the lines that go to
the `.local` files and the duplicates that stay.

## From the Migration screen

The same `migrate` runs from the **Migration** screen of the TUI and from the `/migrate` page of the web, while the migration is possible: the edition has the command, SetupVibe 1 was found and `config.json` has no `migratedFromV1` yet.

- In the TUI, the `M` key opens the screen, and the next-step band of the Home leads to it. `space` marks the duplicates, the first `m` shows the plan of `--dry-run` and the second runs it. See [TUI](tui.md#migration).
- In the web, the **Migration** item sits right under the Dashboard, with the pending mark and the `M` key. The page shows what was found, what changes, the lines that move to the `.local` files and the duplicates with a switch each. **Migrate** opens the operation dialog with the plan, the confirmation, the sudo password when the plan asks for it, the progress and the result.
- Both screens read `GET /api/v1/migration`, the same read of the `migration_status` MCP tool. The run goes only through `POST /api/v1/operations`, with the `migrate` command of the catalog.

After the migration, the item and the `M` key leave without a reload, the next step of the Dashboard and the Home changes and the run shows in Logs. With nothing to migrate, `/migrate` says `Nothing to migrate`, the reason and the way back to the Dashboard.

## What `migrate` does

1. Copies the old `~/.zshrc` and `~/.tmux.conf` to `~/.setupvibe/backups/`.
2. Moves the lines you added to `~/.zshrc.local` and `~/.tmux.conf.local`, with
   a dated comment and the origin of each block. The `.local` files get mode
   0600, because they may hold tokens.
3. Replaces the converted file with the SetupVibe 2 block in a single file
   swap: `~/.zshrc` never becomes empty, even if the migration is interrupted.
4. Rewrites `~/.setupvibe/bin/ssh_copy_id` as a shortcut to `ssh copy-id`, with
   the same `--host`, `--user`, `--pass`, `--key` and `--port`.
5. Builds the first selection with the items that already pass the check,
   marked `adopted`. An adopted item is not removed without `--force`.
6. Asks, once per duplicate, whether it may remove it. Without a terminal, it
   removes only the ids passed in `--remove-legacy`.
7. Writes `migratedFromV1` to `config.json` with the date and origin edition.

Secrets that appear in the moved lines are masked in the plan, with `TOKEN`,
`KEY`, `SECRET` and `PASSWORD` replaced by `****`. The files keep the real
value.

## Running the migration

```bash
{{bin}} migrate --dry-run
{{bin}} migrate
{{bin}} migrate --json --dry-run
{{bin}} migrate --remove-legacy go,rbenv
{{bin}} migrate --remove-legacy all
```

The first line shows the plan. The second converts, writes the blocks and asks
about each duplicate. The third produces the plan in JSON to attach to a
ticket. The last two run without a terminal, in a cloud-init, and remove only
what was named.

| Option | Effect |
| --- | --- |
| `--dry-run` | shows the steps and the lines that will change, changing nothing |
| `--remove-legacy <items>` | without a terminal, removes only `go`, `rbenv`, `npm-global`, `nodesource` or `all` |
| `--json` | returns the plan or the result in the envelope |

## Duplicates

| Id | What it is | What `migrate` does |
| --- | --- | --- |
| `legacy-go` | Go in `~/.local/go` | removes the folder after the mise Go is installed |
| `legacy-rbenv` | rbenv in `~/.rbenv` | removes the folder after the mise Ruby is installed |
| `legacy-npm-global` | global packages in `~/.npm-global` | removes the folder; agents then come from mise |
| `legacy-nodesource` | NodeSource repository in `/etc/apt/sources.list.d/` | removes the list and the key; the installed Node stays |
| `legacy-linuxbrew` | Linuxbrew in `/home/linuxbrew/.linuxbrew` | never removes; prints the uninstall command |

`doctor` keeps listing what stayed. `migrate` can run again: a file that already
has the SetupVibe 2 block is not converted twice.

## Without running `migrate`

`auto`, `shell apply` and `doctor --fix` also convert a SetupVibe 1 `.zshrc`
before writing the new block, with a backup and the lines moved to the `.local`
file. `init` builds the first selection from what already passes the check.

Running `migrate` first is still worth it: it handles the `ssh_copy_id`
shortcut and the duplicates, which the automatic conversion does not touch.

## After the migration

Open a new shell to load PATH, aliases and prompt, and check the state:

```bash
exec $SHELL -l
{{bin}} doctor
{{bin}} check
```

The problems guide is in [troubleshooting.md](troubleshooting.md). The edition
commands are in [cli.md](cli.md) and the exit codes in
[exit-codes.md](exit-codes.md).

## Exit codes

| Code | When |
| --- | --- |
| 0 | the migration finished, with or without kept duplicates |
| 2 | an unknown id was passed in `--remove-legacy` |
| 10 | one step failed and the others were applied; the log has the path |
| 11 | the system or architecture is not supported in this edition |
| 13 | `sudo` asks for a password and there is no terminal to type it |
