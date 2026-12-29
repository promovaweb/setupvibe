# Ansible

Ansible configures several servers from one machine. You describe in a file how each server should be, and it enters by SSH and makes the changes, without installing anything permanent on the other side.

The Ansible module of SetupVibe takes care of the inventory, variables, encrypted passwords, the key that opens them, connection checks, diagnosis, and running playbooks and ad-hoc commands with history. It also installs roles and collections from Galaxy, finds modules, checks and corrects the files, and creates playbooks from templates. It works in the CLI, the TUI, the web interface, the API and MCP, in every edition except `windows`.

The files are the ones of Ansible itself. Whoever receives the project without SetupVibe can use it with `ansible-playbook`.

## Terms

| Term | What it is |
| --- | --- |
| Project | The folder with everything: machines, variables, secrets and playbooks. SetupVibe keeps only its name and path. |
| Playbook | The file with what should happen on the servers, such as installing a package or copying a file. |
| Module | What does a task of the playbook, such as installing a package or creating a user. |
| Role | A folder with ready tasks for one subject, which a playbook calls by name. |
| Collection | A package with modules and roles, such as `community.general`. |
| Galaxy | The public catalog where roles and collections are downloaded from. |
| Template | A ready playbook that SetupVibe writes in your project. |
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
| Roles and collections that the project asks for | `requirements.yml`, at the root of the project |
| Downloaded roles and collections | `~/.ansible/roles` and `~/.ansible/collections`, or the folders of `ansible.cfg` |
| Key of each environment | SetupVibe vault, in `~/.setupvibe/`, outside the project |
| List of projects and execution history | `~/.setupvibe/service.db` |
| Built-in progress callback | `~/.setupvibe/ansible/callbacks/` |
| Copies made before a key change | `~/.setupvibe/ansible/backups/` |

A secret takes two places. The encrypted value goes to `vault.yml` with the name `vault_db_password`, and `vars.yml` gets `db_password: "{{ vault_db_password }}"`. In the playbook you use `db_password`, and whoever reads the project sees that the secret exists without seeing its value.

## What goes to Git

| Goes to Git | Never goes |
| --- | --- |
| `ansible.cfg`, `requirements.yml`, inventory, variables and playbooks | the key of the environment |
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

## Roles and collections from Galaxy

[Ansible Galaxy](https://galaxy.ansible.com/) is the public catalog of roles and collections. It is where you get what Ansible does not bring, such as the module that turns on the Ubuntu firewall.

The project says what it needs in the `requirements.yml` file, at its root. This way, whoever clones the repository installs the same things:

```yaml
collections:
  - name: community.general
    version: ">=11.2.1,<14.0.0"
roles:
  - name: geerlingguy.nginx
    version: "3.2.0"
```

SetupVibe installs only what is in this file. To get something new, add it to the file and follow the steps:

1. See what already exists and what is missing. `asked and missing` marks what the project asks for and is not installed yet:

   ```bash
   setupvibe linux ansible galaxy list
   ```

2. Read the plan and install. The plan does not use the network:

   ```bash
   setupvibe linux ansible galaxy install --dry-run
   setupvibe linux ansible galaxy install
   ```

3. Upgrade when you want newer versions, within what the file allows:

   ```bash
   setupvibe linux ansible galaxy upgrade
   ```

4. Remove what you no longer use. The file stays as it is, so delete the request from it too:

   ```bash
   setupvibe linux ansible galaxy remove community.docker --kind collection --dry-run
   ```

In an upgrade, the folder of a role is deleted and downloaded again. Do not change a downloaded role by hand: the change is lost. Your own roles are never touched.

A role or a collection runs with the access you give it on the servers. Before asking for one, see who publishes it and read the code.

## Find a module

Each task of a playbook uses a module. To find out which one, search for what you want to do. The summaries are in English:

```bash
setupvibe linux ansible module list --search firewall
setupvibe linux ansible module list --search "create user"
```

Then see the options and the examples, with the full name:

```bash
setupvibe linux ansible module show ansible.builtin.user
```

The name has three parts: `ansible.builtin.user` is the `user` module of the `ansible.builtin` collection, which comes with Ansible. The search finds only modules of installed collections. If the collection is missing, the message tells how to install it.

## Check and correct a project

`ansible-lint` reads the files and points out errors and bad habits, such as a task without a name. It is a separate item:

```bash
setupvibe linux install ansible-lint
```

1. Check the project. Nothing is written in it, and no machine is reached:

   ```bash
   setupvibe linux ansible lint run
   ```

2. See what it can correct by itself. The plan brings the difference of each file:

   ```bash
   setupvibe linux ansible lint fix --dry-run
   ```

3. Commit what you have and apply. Either every file of the plan is written, or none:

   ```bash
   setupvibe linux ansible lint fix
   ```

4. Correct by hand what is left. Each finding has the line and the rule.

The correction also reformats the YAML, even when you choose a rule with `--rule`. Encrypted files are never changed.

In a script or in CI, use `ansible lint run --strict`, which ends with 1 when there is something to correct. Without an `.ansible-lint` file, the `basic` profile applies.

Passing the check does not prove that the playbook does what you want. For that, simulate it.

## Ready templates

A template creates a complete playbook inside the project. The file becomes yours: read it, change it and keep it in Git.

| Template | What it does |
| --- | --- |
| `vps-setup` | prepares a new VPS and closes the access by password and by root |
| `docker-host` | installs Docker on a server |
| `compose-app` | publishes a Docker Compose application |
| `backup-offsite` | sends backups to outside of the server |
| `system-update` | updates the packages, one machine at a time |
| `team-access` | creates the accounts and SSH keys of the team and takes away the access of who left |
| `server-check` | checks disk, memory and services, without changing anything |

The templates are for Debian and Ubuntu servers. On another system, the playbook stops without changing anything.

```bash
setupvibe linux ansible template list
setupvibe linux ansible template show server-check
setupvibe linux ansible template apply server-check --hosts web --dry-run
```

`template apply` only writes files in the project. Nothing runs on the servers until you run the playbook. It also does not overwrite a playbook that already exists.

## Prepare a new VPS

A VPS usually comes with the `root` user and a password. The `vps-setup` template creates an account for you, which enters only with the SSH key, turns on the firewall and the automatic updates, and then closes the entry by password and by `root`.

You need a VPS with Debian or Ubuntu, such as one from StayCloud, its address and the password of `root`. The example uses `203.0.113.10`: replace it with yours. Do everything on the machine you will use to manage the server, because its key is the one that the template tests.

### What changes in the access

| | Before | After |
| --- | --- | --- |
| Who enters | `root` | `deploy`, or the name you choose |
| How they enter | password or key | only the SSH key |
| How they manage | straight as `root` | with `sudo` |
| Open ports | every one that has a service | the SSH one you already use, 80 and 443 |

The SSH port does not change.

### Step by step

1. If you do not have an SSH key yet, create one. The file that ends in `.pub` is the public part, the only one that goes to the server:

   ```bash
   ssh-keygen -t ed25519
   ```

2. Authorize the key for `root`. The command shows the identity of the server and asks for the password once. Compare the identity with the one in the panel of the VPS, when it shows it:

   ```bash
   ssh-copy-id root@203.0.113.10
   ```

3. Create the project, if you do not have one yet, and register the machine in a group:

   ```bash
   setupvibe linux ansible project init ~/infra
   setupvibe linux ansible group add servers
   setupvibe linux ansible host add vps-01 --address 203.0.113.10 --user root --group servers
   setupvibe linux ansible ping
   ```

4. See what the template does and asks for:

   ```bash
   setupvibe linux ansible template show vps-setup
   ```

5. Read the plan and create the playbook. The public key goes whole, in quotes:

   ```bash
   setupvibe linux ansible template apply vps-setup --hosts servers --var "admin_public_key=$(cat ~/.ssh/id_ed25519.pub)" --dry-run
   setupvibe linux ansible template apply vps-setup --hosts servers --var "admin_public_key=$(cat ~/.ssh/id_ed25519.pub)"
   ```

   To change the name of the account, the ports or the time zone, add other `--var`, such as `--var admin_user=maria` or `--var "extra_tcp_ports=[80,443,8080]"`.

6. Install the collections that the template uses. It already added them to `requirements.yml`:

   ```bash
   setupvibe linux ansible galaxy install
   ```

7. Simulate it. This shows what would change, but does not test the new access, because the account does not exist yet:

   ```bash
   setupvibe linux ansible playbook simulate playbooks/vps-setup.yml
   ```

8. Keep an `ssh` session open as `root`, to be safe, and run it:

   ```bash
   setupvibe linux ansible playbook run playbooks/vps-setup.yml
   ```

9. **Change the user in the inventory before the next run.** `root` no longer enters, so Ansible has to use the new account:

   ```bash
   setupvibe linux ansible host set vps-01 --user deploy
   setupvibe linux ansible ping
   ```

With `reached` in `ping`, the VPS is ready. The `server-check` template shows how it is doing.

### What the template proves before closing root

The playbook closes the old way in only after proving the new one:

1. It opens another SSH connection with the new account, only with the key, without a password.
2. It uses `sudo` in that connection and checks that it became `root`.
3. It writes the new SSH settings, asks SSH itself to check them and only then loads them. If the check fails, the file is removed and the old way in stays.
4. It connects again with the new account.

### When the key is wrong

If the public key is not the one of the machine where you run the command, step 1 fails and the playbook stops. **`root` and the password still work**, so you are not locked out.

What came before stays done: the updated system, the new account and the firewall turned on. To solve it:

1. Open `playbooks/vps-setup.yml` and correct `admin_public_key`.
2. Run the playbook again, still with `root` in the inventory.
3. After it ends, delete the wrong key from the `/home/deploy/.ssh/authorized_keys` file of the server. The playbook only adds keys.

### Password in sudo

By default, the new account uses `sudo` without a password, and whoever has its SSH key manages the server. Protect that key with a passphrase.

To require a password, create the secrets `vault_admin_password_hash` and `vault_admin_password` before step 8. Both are of the same password: one has its hash and the other, the text. The plan of step 5 shows the commands. If only one exists, the playbook stops without changing anything. After step 9, save the same password for Ansible to use:

```bash
setupvibe linux ansible secret set --as become --group servers
```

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
| CLI | saves, generates, encrypts and shows a value, only in a terminal and with `--reveal`; takes care of the keys; runs playbooks and ad-hoc commands; masks secrets in the differences of `lint fix` and refuses secrets in `template apply` |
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
| `asked and missing` in `galaxy list` | the project asks for something that is not installed | run `ansible galaxy install` |
| `ansible-lint` not found | it is an item apart from Ansible | run `setupvibe linux install ansible-lint` |
| `template apply` says the playbook already exists | a template never overwrites a file | edit the playbook, or choose another name with `--file` |
| `refused` after `vps-setup` | the inventory still uses `root`, which no longer enters | run `ansible host set <machine> --user deploy` |
| some machines failed during the run | one or more machines failed or were unreachable | fix the cause and run `ansible playbook retry <id>` to re-run only on those |

## What does not exist yet

- Installing a role or a collection straight by name: add it to `requirements.yml` first.
- Creating templates of your own.
- Editing playbook text inside SetupVibe or scheduling runs.

## Where to look

- Commands: [Remote](../../../remote/docs/en/cli.md), [macOS](../../../platforms/macos/docs/en/cli.md), [WSL](../../../platforms/wsl/docs/en/cli.md), [Omarchy](../../../omarchy/docs/en/cli.md), [Linux](../../../linux/docs/en/cli.md) and [Server](../../../server/docs/en/cli.md)
- Catalog items: [Ansible](../items/devops/ansible.md) and [ansible-lint](../items/devops/ansible-lint.md)
- Web interface, API and MCP: [Web service and MCP](web-service-and-mcp.md)
- [Official Ansible documentation](https://docs.ansible.com/)

Back to the [concepts](README.md).
