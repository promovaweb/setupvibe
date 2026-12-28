# Ansible

Ansible configures several servers from one machine. You describe in a file how each server should be, and it enters by SSH and makes the changes, without installing anything permanent on the other side.

The Ansible module of SetupVibe takes care of what comes before that: the list of machines, the variables, the encrypted passwords, the key that opens them, the connection test and the diagnosis. It works in the CLI, the TUI, the web interface, the API and MCP, in every edition except `windows`.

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
| List of projects | `~/.setupvibe/service.db` |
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

SetupVibe does not run playbooks yet. Use `ansible-playbook`, with the key kept in the vault. Create `~/infra/playbooks/check.yml`:

```yaml
- name: Check the web servers
  hosts: web
  tasks:
    - name: Show the system
      ansible.builtin.debug:
        msg: "{{ ansible_facts['distribution'] }}"
```

Run it from inside the folder of the project:

```bash
cd ~/infra
ansible-playbook playbooks/check.yml --vault-id production@~/.setupvibe/ansible/setupvibe-linux-client
```

The `setupvibe-linux-client` program reads the key from the vault and hands it to Ansible, without writing it to any file. The name follows the edition, such as `setupvibe-remote-client`. It appears after the first command that uses the key, such as `ansible ping`, and finds the project by the current folder. For another environment, change both parts: the inventory with `-i inventory/staging` and the name before the `@`.

## Who can see what

| Where | What it does with secrets and keys |
| --- | --- |
| CLI | saves, generates, encrypts and shows a value, only in a terminal and with `--reveal`; takes care of the keys |
| TUI and web | save and generate secrets, take care of the keys and never show a saved value |
| API | receives values and keys only with the session of the web interface, in routes of their own; the API key is refused there |
| MCP | sees the names, generates a new secret and encrypts an open value; does not receive or show a value or a key |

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

## What does not exist yet

- Running playbooks, with progress and history: for now, use `ansible-playbook`.
- Installing roles and collections from Galaxy: use `ansible-galaxy`.
- Checking the style of the playbooks with `ansible-lint`.

## Where to look

- Commands: [Remote](../../../remote/docs/en/cli.md), [macOS](../../../platforms/macos/docs/en/cli.md), [WSL](../../../platforms/wsl/docs/en/cli.md), [Omarchy](../../../omarchy/docs/en/cli.md), [Linux](../../../linux/docs/en/cli.md) and [Server](../../../server/docs/en/cli.md)
- Catalog item: [Ansible](../items/devops/ansible.md)
- Web interface, API and MCP: [Web service and MCP](web-service-and-mcp.md)
- [Official Ansible documentation](https://docs.ansible.com/)

Back to the [concepts](README.md).
