# Ansible

Ansible configures several servers from one machine. You describe in a file how each server should be, and it enters by SSH and makes the changes, without installing anything permanent on the other side.

The Ansible module of SetupVibe takes care of the inventory, variables, encrypted passwords, the key that opens them, connection checks, diagnosis, and running playbooks and ad-hoc commands with history. It works in the CLI, the TUI, the web interface, the API and MCP, in every edition except `windows`.

The files are the ones of Ansible itself. Whoever receives the project without SetupVibe can use it with `ansible-playbook`.

## Terms

| Term | What it is |
| --- | --- |
| Project | The folder with everything: machines, variables, secrets and playbooks. SetupVibe keeps only its name and path. |
| Playbook | The file with what should happen on the servers, such as installing a package or copying a file. |
| Environment | A separate set of machines, such as `production` and `staging`. Each one has its own inventory, its own secrets and its own key. |
| Inventory | The list of machines of an environment, with the address and the account of each one. |
| Group | A name for several machines, such as `web` or `db`. A machine can be in more than one. |
| Variable | A value with a name, such as `http_port`. It applies to every machine of the environment, to a group or to one machine. |
| Secret | A variable that nobody should read in the file, such as a password. The value is encrypted. |
| Key | The password that encrypts and opens the secrets of an environment. Ansible calls it the Vault password. |

## Where each thing is kept

`ansible project init ~/infra` creates these files:

```text
~/infra
├── ansible.cfg
├── .gitignore
├── inventory
│   └── production
│       ├── hosts.yml
│       └── group_vars
│           └── all
│               └── vars.yml
└── playbooks
```

| What | Where |
| --- | --- |
| Machines and groups | `inventory/<environment>/hosts.yml` |
| Variables of every machine | `group_vars/all/vars.yml`, inside the environment |
| Variables of a group or a machine | `group_vars/<group>/vars.yml` or `host_vars/<machine>/vars.yml` |
| Secrets, encrypted | `vault.yml`, beside the `vars.yml` of the same scope |
| Key of each environment | SetupVibe vault, in `~/.setupvibe/`, outside the project |
| List of projects and execution history | `~/.setupvibe/service.db` |
| Built-in progress callback | `~/.setupvibe/ansible/callbacks/` |
| Copies made before a key change | `~/.setupvibe/ansible/backups/` |

A secret takes two places. The encrypted value goes to `vault.yml` with the name `vault_db_password`, and `vars.yml` gets `db_password: "{{ vault_db_password }}"`. In the playbook you use `db_password`, and whoever reads the project sees that the secret exists without seeing its value.

## What goes to Git

| Goes to Git | Never goes |
| --- | --- |
| `ansible.cfg`, inventory, variables and playbooks | the key of the environment |
| `vault.yml`, because it is encrypted | the `.svkey` file of a copy of the key |

The `.gitignore` that SetupVibe creates already leaves out `.vault_pass*` and `*.svkey`. `key export` also refuses to write inside a Git repository.

Keeping the key with the files would be locking the door and leaving the key in the lock: whoever copies the repository would open everything.

## Keep a copy of the key

The key is created on this machine and exists only there. Without the key the secrets do not open: neither SetupVibe nor Ansible can recover the values. You would have to create another key and save each password again.

So export a copy right after you create the key. The file comes out encrypted by a phrase you choose, with 12 characters or more. Keep the phrase in a password manager and the file somewhere else, because one is useless without the other. `ansible key list` shows when the last copy was made.

## From a new project to the first connection

The example uses the Linux edition. Replace `linux` with `remote`, `macos`, `omarchy` or `server`, according to your machine. On Windows, work with `remote` inside the WSL distribution, because Ansible does not run on Windows.

Every command that changes something shows the plan and asks first. Add `--dry-run` to see only the plan. With one project and one environment, `--project` and `--env` are not needed.

1. Install Ansible:

   ```bash
   setupvibe linux install ansible
   ```

2. Create the project, with the `production` environment:

   ```bash
   setupvibe linux ansible project init ~/infra
   ```

3. Create a group and put a machine in it. The address is the one of your server, such as a StayCloud VPS, and `deploy` is the account you use on it:

   ```bash
   setupvibe linux ansible group add web
   setupvibe linux ansible host add web-01 --address 10.0.0.11 --user deploy --group web
   ```

4. Enter once with `ssh` and check the identity of the server. Ansible refuses a machine that your SSH does not know yet:

   ```bash
   ssh deploy@10.0.0.11
   ```

5. Test the connection. `reached` means that Ansible can work on the machine:

   ```bash
   setupvibe linux ansible ping
   ```

6. Create the key of the environment and make its copy. The command asks for the phrase in a hidden field:

   ```bash
   setupvibe linux ansible key generate
   setupvibe linux ansible key export --out ~/production.svkey
   ```

7. Save the sudo password of the machine. The value is also typed in a hidden field and never goes in the command:

   ```bash
   setupvibe linux ansible secret set --as become --host web-01
   ```

8. Create a random secret for a service, without having to see the value:

   ```bash
   setupvibe linux ansible secret generate db_password --group web
   ```

9. Check the project. The diagnosis brings the solution of each problem:

   ```bash
   setupvibe linux ansible doctor
   ```

To see a secret later, use `ansible secret show db_password --group web --reveal` in a terminal.

## A project that already exists

`project add` registers the folder without changing any file:

```bash
setupvibe linux ansible project add ~/infra
```

If it already has encrypted files, save the Vault password that the team uses. SetupVibe only keeps the key if it opens the files:

```bash
setupvibe linux ansible key set --env production
```

Then look for passwords in open text:

```bash
setupvibe linux ansible secret scan
```

The list brings the file, the line and the reason, without showing the value. `secret protect` moves one of them to the encrypted file and leaves the reference in its place:

```bash
setupvibe linux ansible secret protect smtp_password --file inventory/production/group_vars/web/vars.yml
```

The `IN GIT` column tells if the value already went to the Git history. In that case, encrypting it now is not enough, because the old versions are still there. Change the password in the service and save the new one with `ansible secret set`.

## Take it to another machine

The project goes by Git, and the key goes by the exported file. On the new machine, with the repository cloned and the `.svkey` file copied:

```bash
setupvibe linux ansible project add ~/infra
setupvibe linux ansible key import ~/production.svkey
setupvibe linux ansible doctor
```

`key import` asks for the phrase and only keeps the key if it opens the secrets of the project. Delete the file from the new machine afterwards.

## Change the key

Change the key when someone leaves the team or when it may have leaked:

```bash
setupvibe linux ansible key rotate --dry-run
setupvibe linux ansible key rotate --confirm-name production
setupvibe linux ansible key export --out ~/production-new.svkey
```

SetupVibe encrypts every file of the environment again, or leaves everything as it was if something fails. If the change is interrupted, the next run finishes it.

The old copy of the key no longer opens the new files. Send the change by Git and import the new key on the other machines. If the key leaked, change the passwords in the services too: the old versions of the repository still open with it.

## Run a playbook

SetupVibe runs playbooks straight from the project, using the key kept in the vault without asking for the Vault password. The full path avoids surprises in production:

1. **List the project playbooks.** Lists the YAML files with their plays and targets, without calling Ansible or connecting to any machine:

   ```bash
   setupvibe linux ansible playbook list
   ```

2. **Inspect the playbook and check syntax.** Shows the reached machines, tasks in order and tags, and validates syntax before opening SSH:

   ```bash
   setupvibe linux ansible playbook show playbooks/site.yml --env production
   setupvibe linux ansible playbook syntax playbooks/site.yml --env production
   ```

3. **Simulate and read the diffs.** Runs with `--check --diff` and shows, per machine, what would change and the diff of each file, without applying changes. If any task disables `check_mode`, the plan warns and asks for confirmation first. Add `--dry-run` to see only the plan without connecting:

   ```bash
   setupvibe linux ansible playbook simulate playbooks/site.yml --env production
   ```

4. **Run and follow live.** Shows the plan, asks for confirmation (or `--yes`) and streams one event per task and machine while running. Use `--diff` to view file differences during execution, and `--limit`, `--tag`, `--skip-tag`, `--var` or `--start-at` to narrow the run:

   ```bash
   setupvibe linux ansible playbook run playbooks/site.yml --env production --diff
   ```

5. **Cancel if needed.** Press `Ctrl+C` in the terminal or run `ansible playbook cancel <id>` from another tab, the TUI, the web or MCP. SetupVibe checks the process by PID and start stamp, sends `SIGINT` (and `SIGTERM` if it does not stop in time) and saves `cancelled` with everything already done. Changes already applied on servers before cancellation do not roll back.

   ```bash
   setupvibe linux ansible playbook cancel 0194b1a2-0000-7000-8000-000000000001
   ```

6. **Retry only the machines that failed.** When a machine fails or becomes unreachable, the others are still reported and you do not have to rebuild the whole command. `retry` reads the original run, builds the plan only for the failed machines (with the same options) and links the new run to the previous one:

   ```bash
   setupvibe linux ansible playbook retry 0194b1a2-0000-7000-8000-000000000001 --dry-run
   setupvibe linux ansible playbook retry 0194b1a2-0000-7000-8000-000000000001 --yes
   ```

7. **Run an ad-hoc command.** To check or restart something quickly without writing a playbook, use `ansible adhoc` (the default module is `command`):

   ```bash
   setupvibe linux ansible adhoc web --args uptime --dry-run
   setupvibe linux ansible adhoc web --module service --args "name=nginx state=restarted" --yes
   ```

8. **Check the history.** Every run, simulation and ad-hoc command is stored in `~/.setupvibe/service.db` with project, environment, options, actor (`cli`, `session`, `key:<prefix>` or `mcp`), start, end, per-machine totals and masked events. Each project keeps the 200 newest executions; removing the project deletes its history:

   ```bash
   setupvibe linux ansible history list --project infra
   setupvibe linux ansible history show 0194b1a2-0000-7000-8000-000000000001
   ```

Progress works with `ansible-core` alone, through a callback written to `~/.setupvibe/ansible/callbacks/`, without needing the `ansible.posix` collection or changing any file in the project. If you run `ansible-playbook` directly outside SetupVibe, keep using `--vault-id production@~/.setupvibe/ansible/setupvibe-linux-client`.

## Why secrets never go in `--var` or `--args`

Command-line arguments appear in the system process list (`ps`), shell history, API operation records and SetupVibe execution history. Passing a password, token or `Authorization: Bearer` header in `--var` or `--args` would leak that value in all of those places.

That is why SetupVibe refuses names and values that look like secrets in `--var` and `--args`, without repeating the value in the error message. Instead:

1. Save the encrypted value in the environment with `ansible secret set` (or generate a random one with `ansible secret generate`):

   ```bash
   setupvibe linux ansible secret set api_token --group web
   ```

2. Reference the variable name in the playbook (`{{ api_token }}`). SetupVibe hands the environment key to Ansible through the internal client and masks any secret value as `(secret)` before emitting events, diffs or writing to history.

## Who can see what

| Where | What it does with secrets and keys |
| --- | --- |
| CLI | saves, generates, encrypts and shows a value, only in a terminal and with `--reveal`; takes care of the keys; runs playbooks and ad-hoc commands |
| TUI and web | save and generate secrets, take care of the keys, run with plan and confirmation and never show a saved value |
| API | receives values and keys only with the session of the web interface, in routes of their own; the API key is refused there; executes via operations with plan and confirmation |
| MCP | sees names, playbooks and masked history; simulates (returns only the plan) by default and requires `dry_run: false` with `confirm: true` to run; never receives or shows a value or a key |

MCP stays away from the values because everything a tool returns enters the conversation of the agent and may be kept there.

## Common problems

| What you see | Cause | What to do |
| --- | --- | --- |
| `Ansible is not installed` | the program is missing, or it is not in the `PATH` | run the install command of the message and open another terminal |
| `has no key in the vault` | the key of the environment is not on this machine | import the copy with `ansible key import`, or save it with `ansible key set` |
| `does not open` when saving or importing | the key is of another environment or from before a change | ask whoever changed it for the current key; nothing was changed |
| `Attempting to decrypt but no vault secrets found` | Ansible found secrets without having the key | import or save the key; in `ansible-playbook`, pass `--vault-id` |
| `refused` in `ping` | the server did not accept the account or the SSH key | test with `ssh` using the same account and fix it with `ansible host set` |
| the SSH identity changed | the server was reinstalled, or another one answers in its place | confirm with whoever takes care of the server and only then run the `ssh-keygen -R` of the message |
| the SSH identity is not known | you never entered that server from this machine | connect once with `ssh` and check the identity |
| `down` in `ping` | machine off, wrong address or closed port | check that it is on, the address and the port |
| the sudo password is missing | the account needs a password to manage the machine | save it with `ansible secret set --as become --host <machine>` |
| Python is missing | the machine does not have Python 3, which Ansible uses | install the `python3` package on it |
| `changed since the plan` | a file changed after the plan | read the plan again and repeat |
| `Interactive playbooks are not supported` | the playbook uses `vars_prompt` or `pause` without a duration | pass plain values with `--var` or store secrets with `ansible secret set` |
| `cannot be passed with --var` or `--args` | name or value looks like a secret on the command line | store the secret with `ansible secret set` and reference the variable in the playbook |
| some machines failed during the run | one or more machines failed or were unreachable | fix the cause and run `ansible playbook retry <id>` to re-run only on those |

## What does not exist yet

- Installing roles and collections from Galaxy: use `ansible-galaxy`.
- Checking the style of the playbooks with `ansible-lint`.
- Editing playbook text inside SetupVibe or scheduling runs.

## Where to look

- Commands: [Remote](../../../remote/docs/en/cli.md), [macOS](../../../platforms/macos/docs/en/cli.md), [WSL](../../../platforms/wsl/docs/en/cli.md), [Omarchy](../../../omarchy/docs/en/cli.md), [Linux](../../../linux/docs/en/cli.md) and [Server](../../../server/docs/en/cli.md)
- Catalog item: [Ansible](../items/devops/ansible.md)
- Web interface, API and MCP: [Web service and MCP](web-service-and-mcp.md)
- [Official Ansible documentation](https://docs.ansible.com/)

Back to the [concepts](README.md).
