# Docker Swarm

Docker Swarm joins several machines with Docker into one cluster. You describe
a service, say how many copies it has, and the Swarm picks where each copy
runs. If a machine goes down, the Swarm starts the copy on another one.

SetupVibe shows and looks after the Swarm on the `remote`, `omarchy`, `linux`
and `server` editions, through the CLI, the TUI, the web interface, the API
and the MCP. All of them call the same commands. The `macos`, `windows` and
`wsl` editions have no `docker` group.

This page explains the terms and the precautions. The reference of each
command is in the `cli.md` manual of the edition, and the full list is in
[Commands](../commands.md).

## Before you start

SetupVibe reads and changes the Swarm through the Docker socket. It needs two
things:

- the Docker access on in the service settings
  (`setupvibe server service settings --docker on`);
- the user who runs the command in the `docker` group, or root.

With the access off, the commands exit with `PERMISSION` (7). With Docker
down, they exit with `NETWORK_OR_API` (5).

## Manager and worker

Each machine in the Swarm is a **node**. A node has a role:

| Role | What it does |
| --- | --- |
| `manager` | keeps the cluster state, decides where the tasks run and takes the management commands |
| `worker` | only runs the tasks a manager sends |

A manager also runs tasks, unless you drain it. Among the managers, one is the
**leader**. The others follow the leader and take over if it goes down.

Only a manager reads and changes nodes, secrets and configs. On a worker, the
lists of nodes, secrets and configs come empty with `available: false` and the
manager addresses, so you know where to run the command.

```bash
setupvibe server docker nodes
setupvibe server docker node show web-2
```

## Majority and an odd number of managers

The managers only decide when the **majority** of them answers. That majority
is called the quorum.

| Managers | Majority | How many may fail |
| --- | --- | --- |
| 1 | 1 | none |
| 3 | 2 | 1 |
| 4 | 3 | 1 |
| 5 | 3 | 2 |

Four managers survive the loss of one, like three. The fourth only adds work.
So keep an odd number of managers: 1, 3 or 5. The plan of
`docker node promote` and `docker node demote` warns when the count becomes
even or when the Swarm loses the majority.

Without a majority, the services already running go on, but nothing new is
decided: you cannot create a service, change replicas, promote or demote.
SetupVibe refuses to demote the last manager.

```bash
setupvibe server docker node promote web-2 --dry-run
setupvibe server docker node demote web-2 --confirm-name web-2
```

## Availability and draining a node before shutting it down

The availability says whether the node takes tasks:

| Availability | What happens |
| --- | --- |
| `active` | takes new tasks and runs the ones it has |
| `pause` | takes no new tasks and keeps the ones it has |
| `drain` | takes no tasks and sends the ones it has to other nodes |

Before shutting a machine down for maintenance, drain the node. The Swarm
moves the tasks to other nodes and the services do not stop. After the
maintenance, set the node back to `active`.

```bash
setupvibe server docker node availability web-2 drain --dry-run
setupvibe server docker node availability web-2 drain --confirm-name web-2
setupvibe server docker node availability web-2 active --yes
```

Draining needs the hostname typed in `--confirm-name`, because it takes the
tasks off the node. With a single active node, the plan warns that the
services will have nowhere to run. Back to `active`, the Swarm does not bring
the tasks back by itself: they move on the next service update.

## Labels

A label is a `key=value` pair saved on a node, such as `zone=sp` or
`disk=ssd`. A service uses the label in a placement rule, such as
`node.labels.zone == sp`, to run only on the right nodes.

```bash
setupvibe server docker node label add web-2 zone=sp --yes
setupvibe server docker node label remove web-2 zone --yes
```

The `com.docker.` prefix belongs to Docker itself and is refused.

## Overlay network

An `overlay` network links containers on different machines as if they were
on the same network. It is the default network of Swarm services. A `bridge`
network stays on one machine.

```bash
setupvibe server docker network create app --driver overlay --attachable --yes
setupvibe server docker network show app
```

`--attachable` lets a standalone container, outside a service, join the
network. An `overlay` network needs ports 7946 (TCP and UDP) and 4789 (UDP)
open between the machines.

## Secret and config

The Swarm hands files to the services in two ways:

| | Secret | Config |
| --- | --- | --- |
| For | password, key, token | configuration file |
| Encryption | encrypted in the Swarm | no encryption |
| Read the value later | never | yes, with `docker config show` |
| Size | 1 byte to 500 KiB | 1 byte to 500 KiB |

The value of a secret **never comes back**: not in the CLI, the TUI, the web,
the API or the MCP. SetupVibe does not keep the value in any log either. A
config has no encryption: do not keep a password or a key in it.

```bash
setupvibe server docker secret create db_password --file ./senha.txt --yes
setupvibe server docker config create nginx_conf --file ./nginx.conf --yes
setupvibe server docker config show nginx_conf --no-content
```

A binary file, such as a DER certificate, becomes a secret through the
command line, with `--file`. The web interface takes only typed text. The line
break at the end of the file is part of the value, and the plan warns.

### Replace a secret in use

A secret does not change after it is created, and a secret in use cannot be
removed. To replace a password:

1. create another secret with a new name, such as `db_password_v2`;
2. update the service to use the new secret, in the stack file or with
   `docker service update --secret-rm db_password --secret-add db_password_v2`;
3. check in `docker secret show db_password` that no service uses the old one;
4. remove the old one.

```bash
setupvibe server docker secret create db_password_v2 --file - --yes
setupvibe server docker secret show db_password
setupvibe server docker secret remove db_password --yes
```

Replacing a config follows the same steps.

## Add a new machine to the cluster

A machine joins the Swarm with a token. There is one token for `worker` and
another for `manager`. The token is a password of the cluster: whoever has the
manager token can become a manager.

1. Check the ports. The new machine must reach TCP port 2377 of the manager,
   and all the machines need ports 7946 (TCP and UDP) and 4789 (UDP) between
   them.
2. On the manager, see the steps without the token:

   ```bash
   setupvibe server docker swarm join worker
   ```

3. Still in the manager terminal, show the command with the token:

   ```bash
   setupvibe server docker swarm join worker --reveal
   ```

4. Run the printed command, `docker swarm join --token` with the token and the
   address, on the new machine.
5. Go back to the manager and check the new node in `docker nodes`.

The token only shows in the terminal, with `--reveal`. It does not come out
with `--json`, nor in the TUI, the web, the API or the MCP. Copy the command
straight to the new machine and do not paste it in a chat, a ticket or a file.
If the token may have leaked, change it: the machines that already joined stay
in the cluster.

```bash
setupvibe server docker swarm rotate worker --yes
```

To take a machine out of the cluster, run `docker swarm leave` on it or shut
it down, wait for the node to be `down` and remove it on a manager. A manager
must be demoted first.

```bash
setupvibe server docker node remove web-3 --confirm-name web-3
```

## Log history

Docker keeps little log and rotates the file. To look into yesterday's
failure, turn on the local history of the source. The SetupVibe service
collects the lines every cycle and keeps them on this machine.

| Topic | How it works |
| --- | --- |
| What is kept | the log lines of a container or a Swarm service, with time, output (`stdout`, `stderr` or `tty`) and, for a service, the task and the node |
| Where | in `~/.setupvibe/docker-logs/`, one file per source and per day, with 0700 folders and 0600 files; the index stays in `~/.setupvibe/service.db` |
| When it starts | when you turn the source on; older logs do not come in |
| Retention | 1 to 90 days per source, 7 by default |
| Global cap | `service.docker_logs_max_mb`, 500 MB by default, adding all the sources; past it, the oldest days go first |
| Day | the file name and the `--day` filter are in UTC; in Brazil, the night of one day falls in the file of the next day |

```bash
setupvibe server docker logs history enable service app_web --retention-days 14 --yes
setupvibe server docker logs history read service app_web --day 2026-12-28 --stream stderr
setupvibe server config set service.docker_logs_max_mb 1000
```

The logs may hold passwords, tokens and personal data. Turn on only what you
need to keep and treat an exported file with the same care.

A **gap** is a period in which the Engine had already dropped lines before the
collection came back: the service was stopped, or Docker rotated the log file.
SetupVibe records the period of the gap and does not make up the lines.

**Turning off** stops the collection and keeps the files until the retention
expires. **Clearing** removes the files and the data of the source for good and
needs the name of the source in `--confirm-name`. Through the MCP, an agent
lists, reads and turns on; turning off and clearing stay with a person.

```bash
setupvibe server docker logs history disable service app_web --yes
setupvibe server docker logs history clear service app_web --confirm-name app_web
```

## Where each part shows

| Surface | Swarm | Log history |
| --- | --- | --- |
| CLI | `docker nodes`, `docker node`, `docker swarm`, `docker secrets`, `docker secret`, `docker configs`, `docker config`, `docker network create` and `docker volume create` | `docker logs history` |
| TUI | Nodes, Secrets and Configs collections in the Docker module | `H` key in the Docker module |
| Web | `/docker/nodes`, `/docker/swarm/join`, `/docker/secrets` and `/docker/configs` | `/docker/logs/history` |
| MCP | `docker_swarm` and `docker_swarm_action` | `docker_log_history_sources`, `docker_log_history_read` and `docker_log_history_enable` |

The MCP reads the Swarm and makes only the changes that can be undone: it
brings a node back to `active`, adds and removes labels and creates networks,
volumes and configs. Draining, pausing, promoting, demoting and removing
nodes, changing the token and creating or removing secrets stay with a person.
The API and the web screens are in the Portuguese guide chapter
[Serviço, web, API e MCP por HTTP](../../user/12-servico-web-api-e-mcp.md).

Back to the [concepts](README.md).
