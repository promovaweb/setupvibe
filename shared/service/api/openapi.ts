/**
 * OpenAPI 3.1 document of the service (spec 0031, FR-009; completed by
 * spec 0050, FR-005).
 *
 * Built from the declared routes of the running edition, so a route the
 * edition does not have never appears (QEMU only on Omarchy). Query
 * parameters, request bodies and the `data` of each answer come from the zod
 * schemas of the routes (`z.toJSONSchema`). The routes registered outside
 * the API (setup, sign-in, session and settings of specs 0030 and 0039, the
 * MCP over HTTP of spec 0032, `/healthz` and this document) are written out
 * in `SERVICE_ROUTES`, with their bodies, answers and errors.
 *
 * Spec 0050 makes the document good enough to explore in the API screen of
 * the web (Swagger UI): every operation has one described tag, a short
 * `summary` and a longer `description`; `security` follows the access rule
 * of the route (`session-or-key` takes the cookie or the API key, `session`
 * only the cookie, the public routes none); every POST, PATCH and DELETE
 * carries `x-setupvibe-writes: true` and a description that starts with the
 * warning that it changes this machine. No example carries a secret: the
 * key appears only as the shape `svk_...`.
 *
 * `openApiDocument(edition)` builds the same document without a running
 * service, for `service openapi` (spec 0050, FR-007). `GET
 * /api/v1/openapi.json` sits behind the same guard as the rest (spec 0031,
 * AC-022; spec 0050, DEC-003).
 */
import { z } from "zod";
import { manifest } from "../../core/app/manifest.ts";
import type { EditionId } from "../../core/app/edition.ts";
import { PALETTE_IDS } from "../../palettes.ts";
import type { AuthRule, Router } from "../router.ts";
import { API_ERROR_STATUS } from "./errors.ts";
import { editionRoutes } from "./routes.ts";
import type { ApiRoute } from "./runtime.ts";

const json = (schema: z.ZodType) => z.toJSONSchema(schema, { unrepresentable: "any", io: "input" }) as Record<string, unknown>;

const errorSchema = {
  type: "object",
  description: "Error envelope of every refusal of the service.",
  required: ["ok", "error"],
  properties: {
    ok: { const: false },
    error: {
      type: "object",
      required: ["code", "message"],
      properties: {
        code: { type: "string", description: `Error code: ${Object.keys(API_ERROR_STATUS).join(", ")}, or a code of the guard (session_required, invalid_key, api_disabled, cross_origin, too_many_attempts, setup_required).` },
        message: { type: "string" },
        fields: { type: "object", additionalProperties: { type: "string" }, description: "Code of each invalid field of a body." },
        details: { type: "object", additionalProperties: true },
        retry_after: { type: "integer", description: "Seconds to wait, on 423 and 429." },
      },
    },
  },
};

const STATUS_TEXT: Record<number, string> = {
  400: "Bad request",
  401: "No valid session or key",
  403: "Refused",
  404: "Not found",
  405: "Method not allowed",
  409: "Conflict",
  411: "No Content-Length",
  413: "Body too large",
  415: "Body is not JSON",
  422: "Unprocessable entity (invalid stack YAML or field)",
  423: "Entry locked after too many wrong PINs (login_locked)",
  429: "Too many failed attempts",
  502: "Bad gateway (Docker Engine or Proxmox server error)",
  503: "Unavailable",
};

const errorRef = (status: number) => ({ description: STATUS_TEXT[status] ?? "Error", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } });
const errors = (...statuses: number[]) => Object.fromEntries([...new Set(statuses)].sort().map((status) => [String(status), errorRef(status)]));

const toOpenPath = (path: string) => path.replace(/:([A-Za-z_]+)/g, "{$1}");

/** Described tags, in the order of the screen. */
export const TAGS: ReadonlyArray<{ name: string; description: string }> = [
  { name: "system", description: "Version, edition, operating system and update state of this machine." },
  { name: "modules", description: "Read data of the modules of the TUI: Inventory, Users, Doctor, Logs, Tailscale, Machine, QEMU, the migration from SetupVibe 1 and the summary of the Home." },
  { name: "stats", description: "Live reading and the 7-day history of CPU, memory, disks, network and directories, collected every minute." },
  { name: "docker", description: "Docker Engine through its socket: containers, Swarm services, networks, volumes and images. Needs the Docker access on (403 docker_disabled otherwise)." },
  { name: "proxmox", description: "Proxmox VE servers registered as connections: nodes, VMs, containers, snapshots, backups, backup jobs, storage and its definitions, images, the catalog of container templates, bridges, the network of the nodes, the access control (users, groups, roles, API tokens and permissions), the firewall of the datacenter, of the nodes and of the guests, the cluster with the options of the datacenter, the high availability, the physical disks of the nodes with the pools over them, the administration of a node: services, updates, DNS, time, certificates, log, tasks and power, the resource pools, the tags and the actions on a group of guests or on every guest of a node, and the history of use of the nodes, guests and storages, with the top consumers and the forecast of when a storage fills. The token secret goes in once, to the encrypted vault, and never comes out, the password of a storage or of a user goes only to Proxmox, and the secret of a new API token is answered once and not stored." },
  { name: "ansible", description: "Ansible projects of this machine: environments, machines, variables, names of the secrets, state of the keys, playbooks, execution history and diagnosis. No answer has a value of a secret or a key. The value of a secret, a key and its phrase have routes of their own, only for a signed-in session; every other change and playbook or ad-hoc execution is an operation, such as ansible host add or ansible playbook run." },
  { name: "tailscale", description: "The one Tailscale credential (an OAuth client or an API token) and the tailnet through the Tailscale API: the credential without its value, the machines, the plan of the tag:setupvibe tag, the command of the entry key and the result of the last entry of this machine. The credential has a route of its own, only for a signed-in session; removing it, preparing the policy, entering this machine, approving, the key expiry and removing a machine are operations. No route creates an entry key." },
  { name: "machines", description: "Managed SSH machines: list, detail, saved status, local public keys and passive import previews from ssh-config, tailscale, swarm, ansible and proxmox. Host key verification is always on and no route accepts an SSH password, sudo password, private key or passphrase. Changes and live status reads go through POST /api/v1/operations; creating an SSH key stays in a terminal. The daily actions of spec 0119 are operations too (machines update, machines reboot with --confirm-name of every target, machines remote-init with a public key file and machines ansible-inventory), and their history per machine has a clean summary, never the full output. machines ssh and machines run stay in a terminal: the catalog refuses them and the detail of a machine carries the terminal command to copy." },
  { name: "operations", description: "The only way the API changes the machine: a SetupVibe command of the closed catalog, first planned (dry run), then run with the confirmation of the plan. Sudo, user passwords and locks stay with the service." },
  { name: "live", description: "Live topics (stats, docker, operations, overview) as server-sent events. The WebSocket /api/v1/live carries the same topics: send {\"type\":\"subscribe\",\"topics\":[\"stats\"]}." },
  { name: "auth", description: "First run, sign-in with the 6-digit PIN, sign-out and the state of the session. Only the browser session uses them." },
  { name: "settings", description: "Settings of the service: the API and Docker switches, the PIN, the API key and the URL of the MCP over HTTP. Only a browser session reaches them, never the API key." },
  { name: "mcp", description: "MCP server over HTTP (JSON-RPC 2.0, streamable HTTP). The secret hash in the URL is the credential." },
  { name: "service", description: "Health of the process and this OpenAPI document." },
];

/** Short summary of each operation, by `METHOD /path`. */
const SUMMARIES: Record<string, string> = {
  "GET /api/v1/system": "Read system facts and the update state",
  "GET /api/v1/modules": "List the modules of this edition",
  "GET /api/v1/inventory": "Read the inventory with status and versions",
  "GET /api/v1/inventory/{id}": "Read the sheet of one inventory item",
  "GET /api/v1/bundles": "List the install bundles with their state",
  "GET /api/v1/bundles/{id}": "Read one install bundle with its full details and items",
  "GET /api/v1/doctor": "Read the findings of the Doctor",
  "GET /api/v1/tailscale": "Read the local Tailscale client",
  "GET /api/v1/tailscale/netcheck": "Run the Tailscale network check",
  "GET /api/v1/tailscale/prefs": "Read the Tailscale node settings",
  "GET /api/v1/tailscale/panel": "Read the Panel of the SetupVibe in the tailnet",
  "GET /api/v1/tailscale/credential": "Read the Tailscale credential without its value",
  "POST /api/v1/tailscale/credential": "Test and save the Tailscale credential from a signed-in session",
  "GET /api/v1/tailscale/network": "List the machines of the tailnet",
  "GET /api/v1/tailscale/network/devices/{id}": "Read one machine of the tailnet",
  "GET /api/v1/tailscale/network/policy": "Read the plan of the tag:setupvibe tag",
  "GET /api/v1/tailscale/network/key": "Read the plan and the command of an entry key",
  "GET /api/v1/tailscale/enroll": "Read the result of the last entry in the background",
  "GET /api/v1/machines": "List managed SSH machines",
  "GET /api/v1/machines/keys": "List local SSH keys without private key bytes",
  "GET /api/v1/machines/import/{source}": "Preview passive machine import from one source",
  "GET /api/v1/machines/runs": "List the history of the machine actions",
  "GET /api/v1/machines/{name}/status": "Read the last saved status of one managed machine",
  "GET /api/v1/machines/{name}/runs": "List the history of the actions of one managed machine",
  "GET /api/v1/machines/{name}": "Read one managed machine with module links",
  "GET /api/v1/machine": "Read machine facts and the last reading",
  "GET /api/v1/users": "List the accounts of the User module",
  "GET /api/v1/users/{name}": "Read one account",
  "GET /api/v1/logs": "List run logs and the events of one run",
  "GET /api/v1/qemu": "Read the QEMU virtual machines (Omarchy)",
  "GET /api/v1/migration": "Read the state of the migration from SetupVibe 1",
  "GET /api/v1/overview": "Read the summary of the modules (TUI Home)",
  "GET /api/v1/stats/live": "Read the last live reading",
  "GET /api/v1/stats/history": "Read the history of one metric",
  "GET /api/v1/disks": "List mount points with size, use and rates",
  "GET /api/v1/directories": "Read the measured size of the watched directories",
  "GET /api/v1/docker/info": "Read the Docker Engine version and disk use",
  "GET /api/v1/docker/containers": "List Docker containers",
  "GET /api/v1/docker/services": "List Swarm services",
  "GET /api/v1/docker/networks": "List Docker networks",
  "GET /api/v1/docker/volumes": "List Docker volumes",
  "GET /api/v1/docker/images": "List Docker images",
  "GET /api/v1/docker/stacks": "List Docker Swarm stacks with source metadata",
  "GET /api/v1/docker/stacks/candidates": "Discover candidate Compose source files for Swarm stacks",
  "GET /api/v1/docker/stacks/{name}": "Read one Swarm stack with services, resources and source file",
  "GET /api/v1/docker/stacks/{name}/graph": "Build the visual topology graph and diff of a Swarm stack",
  "GET /api/v1/docker/stacks/{name}/source": "Read the raw Compose source file and SHA-256 of a managed stack",
  "PUT /api/v1/docker/stacks/{name}/file": "Validate and save a Swarm stack YAML source file",
  "GET /api/v1/docker/logs": "Read container or Swarm service logs",
  "GET /api/v1/docker/logs/stream": "Stream container or Swarm service logs as server-sent events",
  "GET /api/v1/docker/nodes": "List the Swarm nodes with the quorum",
  "GET /api/v1/docker/nodes/{id}": "Read one Swarm node with labels and tasks",
  "GET /api/v1/docker/swarm/join/{role}": "Explain how a worker or a manager joins the Swarm",
  "GET /api/v1/docker/networks/{id}": "Read one Docker network with who uses it",
  "GET /api/v1/docker/volumes/{name}": "Read one Docker volume with who uses it",
  "GET /api/v1/docker/secrets": "List the Swarm secrets, without values",
  "GET /api/v1/docker/secrets/{id}": "Read one Swarm secret, without the value",
  "GET /api/v1/docker/configs": "List the Swarm configs",
  "GET /api/v1/docker/configs/{id}": "Read one Swarm config with its content",
  "POST /api/v1/docker/secrets": "Create a Swarm secret from a signed-in session",
  "POST /api/v1/docker/configs": "Create a Swarm config from a signed-in session",
  "GET /api/v1/docker/logs/history": "List the sources of the local log history",
  "GET /api/v1/docker/logs/history/{kind}/{ref}": "Read one source of the log history with its days and gaps",
  "GET /api/v1/docker/logs/history/{kind}/{ref}/entries": "Read one page of the saved log lines of a source",
  "GET /api/v1/docker/logs/history/{kind}/{ref}/download": "Download the filtered saved log lines as plain text",
  "GET /api/v1/proxmox": "Read every Proxmox connection with its resources",
  "GET /api/v1/proxmox/{connection}/guests/{vmid}": "Read one Proxmox VM or container",
  "GET /api/v1/proxmox/{connection}/guests/{vmid}/snapshots": "List the snapshots of a Proxmox VM or container",
  "GET /api/v1/proxmox/{connection}/guests/{vmid}/cloudinit-dump": "Read the cloud-init configuration generated for a Proxmox VM",
  "GET /api/v1/proxmox/{connection}/backups": "List the backups of a Proxmox connection",
  "GET /api/v1/proxmox/{connection}/backup-jobs": "List the backup jobs of a Proxmox connection",
  "GET /api/v1/proxmox/{connection}/backup-jobs/uncovered": "List the Proxmox guests in no backup job",
  "GET /api/v1/proxmox/{connection}/backup-jobs/{id}": "Read one Proxmox backup job",
  "GET /api/v1/proxmox/{connection}/images": "List the ISOs, templates and disk images of a Proxmox connection",
  "POST /api/v1/proxmox/{connection}/images/upload": "Send an image to a storage of Proxmox",
  "GET /api/v1/proxmox/{connection}/image-targets": "List the Proxmox storages that take files",
  "GET /api/v1/proxmox/{connection}/snippets": "List the cloud-init snippets of a Proxmox connection",
  "GET /api/v1/proxmox/{connection}/snippets/content": "Read a cloud-init snippet of Proxmox, with the passwords masked",
  "PUT /api/v1/proxmox/{connection}/snippets/content": "Save a cloud-init snippet of Proxmox",
  "GET /api/v1/proxmox/{connection}/image-catalog": "List the container templates that Proxmox offers to download",
  "GET /api/v1/proxmox/{connection}/bridges": "List the network bridges of a Proxmox connection",
  "GET /api/v1/proxmox/{connection}/network": "Read the network of the nodes of a Proxmox connection",
  "GET /api/v1/proxmox/{connection}/network/{iface}": "Read one network interface of a Proxmox node",
  "GET /api/v1/proxmox/{connection}/storages": "List the defined storages of a Proxmox connection",
  "GET /api/v1/proxmox/{connection}/storages/{storage}": "Read one defined storage of a Proxmox connection",
  "POST /api/v1/proxmox/{connection}/storages": "Create a Proxmox storage, with its password when it has one",
  "PUT /api/v1/proxmox/{connection}/storages/{storage}/secret": "Change the password of a Proxmox storage",
  "GET /api/v1/proxmox/{connection}/access/users": "List the users of a Proxmox connection",
  "GET /api/v1/proxmox/{connection}/access/users/{userid}": "Read one user of a Proxmox connection",
  "GET /api/v1/proxmox/{connection}/access/groups": "List the groups of users of a Proxmox connection",
  "GET /api/v1/proxmox/{connection}/access/roles": "List the roles of a Proxmox connection",
  "GET /api/v1/proxmox/{connection}/access/roles/{roleid}": "Read one role of a Proxmox connection",
  "GET /api/v1/proxmox/{connection}/access/tokens": "List the API tokens of a Proxmox connection",
  "GET /api/v1/proxmox/{connection}/access/acl": "List the permissions of a Proxmox connection",
  "GET /api/v1/proxmox/{connection}/access/permissions": "Read the privileges in effect in a Proxmox connection",
  "GET /api/v1/proxmox/{connection}/access/realms": "List the realms of a Proxmox connection",
  "POST /api/v1/proxmox/{connection}/access/users": "Create a Proxmox user, with its password when it has one",
  "POST /api/v1/proxmox/{connection}/access/tokens": "Create a Proxmox API token and answer its secret once",
  "GET /api/v1/proxmox/{connection}/firewall/summary": "State of a Proxmox firewall",
  "GET /api/v1/proxmox/{connection}/firewall/rules": "Rules of a Proxmox firewall",
  "GET /api/v1/proxmox/{connection}/firewall/groups": "Proxmox security groups",
  "GET /api/v1/proxmox/{connection}/firewall/groups/{group}": "Proxmox security group",
  "GET /api/v1/proxmox/{connection}/firewall/aliases": "Proxmox firewall aliases",
  "GET /api/v1/proxmox/{connection}/firewall/ipsets": "Proxmox IP sets",
  "GET /api/v1/proxmox/{connection}/firewall/ipsets/{name}": "Proxmox IP set",
  "GET /api/v1/proxmox/{connection}/firewall/macros": "Proxmox firewall macros",
  "GET /api/v1/proxmox/{connection}/firewall/log": "Proxmox firewall log",
  "GET /api/v1/proxmox/{connection}/cluster/status": "Proxmox cluster with its nodes and quorum",
  "GET /api/v1/proxmox/{connection}/cluster/options": "Options of the Proxmox datacenter",
  "GET /api/v1/proxmox/{connection}/cluster/join-info": "What a node needs to join the Proxmox cluster",
  "GET /api/v1/proxmox/{connection}/ha/status": "State of the Proxmox high availability",
  "GET /api/v1/proxmox/{connection}/ha/resources": "Machines in the Proxmox high availability",
  "GET /api/v1/proxmox/{connection}/ha/resources/{vmid}": "Machine in the Proxmox high availability",
  "GET /api/v1/proxmox/{connection}/ha/groups": "Proxmox high availability groups",
  "GET /api/v1/proxmox/{connection}/ha/groups/{group}": "Proxmox high availability group",
  "GET /api/v1/proxmox/{connection}/disks": "List the physical disks of the Proxmox nodes",
  "GET /api/v1/proxmox/{connection}/disks/detail": "Read one physical disk of Proxmox with its SMART",
  "GET /api/v1/proxmox/{connection}/disk-pools": "List the pools over the disks of the Proxmox nodes",
  "GET /api/v1/proxmox/{connection}/disk-pools/detail": "Read one pool over the disks of a Proxmox node",
  "GET /api/v1/proxmox/{connection}/nodes/{node}/status": "Read the state of a Proxmox node",
  "GET /api/v1/proxmox/{connection}/nodes/{node}/services": "List the services of a Proxmox node",
  "GET /api/v1/proxmox/{connection}/nodes/{node}/updates": "List the pending updates of a Proxmox node",
  "GET /api/v1/proxmox/{connection}/nodes/{node}/updates/changelog": "Read the notes of a package of a Proxmox node",
  "GET /api/v1/proxmox/{connection}/nodes/{node}/dns": "Read the DNS of a Proxmox node",
  "GET /api/v1/proxmox/{connection}/nodes/{node}/time": "Read the time of a Proxmox node",
  "GET /api/v1/proxmox/{connection}/nodes/{node}/certificates": "List the certificates of a Proxmox node",
  "GET /api/v1/proxmox/{connection}/nodes/{node}/log": "Read the last lines of the log of a Proxmox node",
  "GET /api/v1/proxmox/{connection}/nodes/{node}/tasks": "List the tasks of a Proxmox node",
  "GET /api/v1/proxmox/{connection}/nodes/{node}/tasks/detail": "Read one task of a Proxmox node with its log",
  "GET /api/v1/proxmox/{connection}/metrics/node": "Read the history of use of a Proxmox node",
  "GET /api/v1/proxmox/{connection}/metrics/guest": "Read the history of use of a Proxmox VM or container",
  "GET /api/v1/proxmox/{connection}/metrics/storage": "Read the history of use of a Proxmox storage",
  "GET /api/v1/proxmox/{connection}/metrics/top": "List the Proxmox guests that used the most",
  "GET /api/v1/proxmox/{connection}/metrics/forecast": "Estimate when each Proxmox storage fills",
  "GET /api/v1/proxmox/{connection}/pools": "List the resource pools of a Proxmox connection",
  "GET /api/v1/proxmox/{connection}/pools/detail": "Read one Proxmox resource pool with its members",
  "GET /api/v1/proxmox/{connection}/tags": "List the tags in use in a Proxmox connection",
  "GET /api/v1/proxmox/{connection}/tags/detail": "List the Proxmox guests that have one tag",
  "GET /api/v1/proxmox/{connection}/bulk/selection": "Plan an action on a group of Proxmox guests",
  "POST /api/v1/proxmox/connections": "Add a Proxmox connection",
  "GET /api/v1/ansible/projects": "List the Ansible projects",
  "GET /api/v1/ansible/projects/{project}": "Read one Ansible project",
  "GET /api/v1/ansible/projects/{project}/inventory": "Read the inventory of an Ansible environment",
  "GET /api/v1/ansible/projects/{project}/host": "Read one machine of an Ansible inventory",
  "GET /api/v1/ansible/projects/{project}/secrets": "List the secrets of an Ansible environment, without values",
  "GET /api/v1/ansible/projects/{project}/secrets/scan": "Find open secrets in the files of an Ansible project",
  "PUT /api/v1/ansible/projects/{project}/secrets/{name}": "Create or change an Ansible secret",
  "GET /api/v1/ansible/projects/{project}/keys": "Read the state of the Ansible keys",
  "PUT /api/v1/ansible/projects/{project}/keys/{environment}": "Save the key of an Ansible environment",
  "POST /api/v1/ansible/projects/{project}/keys/{environment}/export": "Export the key of an Ansible environment to a file",
  "POST /api/v1/ansible/projects/{project}/keys/{environment}/import": "Import the key of an Ansible environment from a file",
  "GET /api/v1/ansible/projects/{project}/doctor": "Check an Ansible project",
  "GET /api/v1/ansible/projects/{project}/playbooks": "List the playbooks of an Ansible project",
  "GET /api/v1/ansible/projects/{project}/playbook": "Read one Ansible playbook with its tasks and machines",
  "GET /api/v1/ansible/projects/{project}/runs": "List the execution history of an Ansible project",
  "GET /api/v1/ansible/runs/{id}": "Read one Ansible execution with its masked events",
  "GET /api/v1/ansible/projects/{project}/galaxy": "List the roles and collections of an Ansible project",
  "GET /api/v1/ansible/projects/{project}/modules": "Search the modules of an Ansible project",
  "GET /api/v1/ansible/projects/{project}/module": "Read one Ansible module with its options",
  "GET /api/v1/ansible/projects/{project}/templates": "List the Ansible templates",
  "GET /api/v1/ansible/projects/{project}/template": "Read one Ansible template",
  "POST /api/v1/operations": "Plan or run an operation of the catalog",
  "GET /api/v1/operations": "List the newest operations",
  "GET /api/v1/operations/{id}": "Read one operation with its events",
  "DELETE /api/v1/operations/{id}": "Cancel the running operation",
  "GET /api/v1/events": "Stream the live topics as server-sent events",
};

/** Text added after the summary of the route in the description, by `METHOD /path`. */
const MORE: Record<string, string> = {
  "GET /api/v1/docker/nodes": "Returns the data of `docker nodes --json`. Outside a Swarm manager it answers 200 with `available` false, `swarm_state` (`worker` or `inactive`), the `reason` and the `managers`. Answers 403 `docker_disabled` with the Docker access off, 503 `docker_unavailable` without the socket and 502 `docker_error`, with `details.cause` (`engine_error` or `timeout`), when the Engine fails or does not answer. The changes are the operations `docker node availability`, `promote`, `demote`, `label add`, `label remove` and `remove`: drain, demote and remove take `confirm-name` equal to the hostname, and the run takes the version of the node read in the plan, refused with 409 `plan_mismatch` when the node changed.",
  "GET /api/v1/docker/nodes/{id}": "Returns the data of `docker node show <id> --json`: the node by hostname, full id or unique short id, with labels, quorum and active tasks. Answers 404 `not_found` for an unknown node. Outside a Swarm manager it answers 200 with `available` false, `swarm_state` (`worker` or `inactive`), the `reason` and the `managers`. Answers 403 `docker_disabled` with the Docker access off, 503 `docker_unavailable` without the socket and 502 `docker_error`, with `details.cause` (`engine_error` or `timeout`), when the Engine fails or does not answer.",
  "GET /api/v1/docker/swarm/join/{role}": "Returns the data of `docker swarm join <role> --json`: the manager address, the port, the steps and `reveal_command`, the command that shows the token in a terminal of a manager. It never reads or answers a token. Answers 400 `usage` for a role other than worker or manager. Rotating a token is the operation `docker swarm rotate`, tied to the version of the Swarm read in the plan. Outside a Swarm manager it answers 200 with `available` false, `swarm_state` (`worker` or `inactive`), the `reason` and the `managers`. Answers 403 `docker_disabled` with the Docker access off, 503 `docker_unavailable` without the socket and 502 `docker_error`, with `details.cause` (`engine_error` or `timeout`), when the Engine fails or does not answer.",
  "GET /api/v1/docker/networks/{id}": "Returns the data of `docker network show <id> --json`: subnets, labels, containers and the services that use the network. Answers 404 `not_found` for an unknown network. Creating one is the operation `docker network create`, with `driver`, `attachable`, `internal`, `subnet` and `label`, a text or a list of `key=value`.",
  "GET /api/v1/docker/volumes/{name}": "Returns the data of `docker volume show <name> --json`, with the size measured by the collector and the containers that use it. Answers 404 `not_found` for an unknown volume. Creating one is the operation `docker volume create`, with `driver` and `label`.",
  "GET /api/v1/docker/secrets": "Returns the data of `docker secrets --json`, never a value. Outside a Swarm manager it answers 200 with `available` false, `swarm_state` (`worker` or `inactive`), the `reason` and the `managers`. Answers 403 `docker_disabled` with the Docker access off, 503 `docker_unavailable` without the socket and 502 `docker_error`, with `details.cause` (`engine_error` or `timeout`), when the Engine fails or does not answer.",
  "GET /api/v1/docker/secrets/{id}": "Returns the data of `docker secret show <id> --json`, with the services that use the secret and where; never the value. Answers 404 `not_found`. Removing one is the operation `docker secret remove`, refused by the command while a service uses it. Outside a Swarm manager it answers 200 with `available` false, `swarm_state` (`worker` or `inactive`), the `reason` and the `managers`. Answers 403 `docker_disabled` with the Docker access off, 503 `docker_unavailable` without the socket and 502 `docker_error`, with `details.cause` (`engine_error` or `timeout`), when the Engine fails or does not answer.",
  "GET /api/v1/docker/configs": "Returns the data of `docker configs --json`. Outside a Swarm manager it answers 200 with `available` false, `swarm_state` (`worker` or `inactive`), the `reason` and the `managers`. Answers 403 `docker_disabled` with the Docker access off, 503 `docker_unavailable` without the socket and 502 `docker_error`, with `details.cause` (`engine_error` or `timeout`), when the Engine fails or does not answer.",
  "GET /api/v1/docker/configs/{id}": "Returns the data of `docker config show <id> --json`, with the content and the warning that it may be sensitive; with `content=false` the content is left out (`content_omitted` true). Answers 404 `not_found`. Removing one is the operation `docker config remove`. Outside a Swarm manager it answers 200 with `available` false, `swarm_state` (`worker` or `inactive`), the `reason` and the `managers`. Answers 403 `docker_disabled` with the Docker access off, 503 `docker_unavailable` without the socket and 502 `docker_error`, with `details.cause` (`engine_error` or `timeout`), when the Engine fails or does not answer.",
  "GET /api/v1/tailscale/credential": "Returns the data of `tailscale credential show --json`: kind, tailnet, permissions with what each one enables, the dates and the expiry of an API token, with the warning from 14 days before. Never the value. Without a credential, `configured` is false and `next` says how to connect one.",
  "POST /api/v1/tailscale/credential": "Does what `tailscale credential connect` does, only for a signed-in session: the API key answers 403 `session_required` before the body is read, and nothing is read or saved. Takes `kind` (`oauth` with `clientId` and `secret`, or `api-token` with `secret` and `expires`), `replace` and `dryRun`. The value goes only to the stdin of the command, which tests it with a read of the machines and saves it encrypted in the vault; it is never in an operation, a log, an answer or an error. Answers 201 with the metadata (200 with `dryRun`), 400 `invalid_argument` with `details.field` for an invalid field, a missing `expires` or a stored credential without `replace`, 409 `credentials` when the Tailscale refuses the credential, with the missing permission by name, and 503 `network_or_api` without the network. The operation `tailscale credential connect` is refused: operations are stored.",
  "GET /api/v1/tailscale/network": "Returns the data of `tailscale devices --json`. Without a credential or without the permission it answers 200 with `available` false, the reason and the permission by name. Names and tags come from the Tailscale API, cleaned of control sequences. Approving, the key expiry and removing a machine are the operations `tailscale device approve`, `tailscale device expiry` and `tailscale device remove` (with `confirm-name`); this machine is never removed.",
  "GET /api/v1/tailscale/network/devices/{id}": "Returns the data of `tailscale device show <id> --json`, by name or ID. Answers 404 for a machine that is not in the tailnet.",
  "GET /api/v1/tailscale/network/policy": "Returns the data of `tailscale network prepare --dry-run --json`: whether `tag:setupvibe` is in `tagOwners`, the exact difference, the check of the Tailscale and the snippet to paste when the edition is not safe. Nothing is written: writing is the operation `tailscale network prepare`, only over the version read.",
  "GET /api/v1/tailscale/network/key": "Returns the data of `tailscale key create --dry-run --json`: the plan of a single use, pre-approved key with `tag:setupvibe` and the command that shows it once, in a terminal. No key is created here or by an operation: `tailscale key create` is refused in the catalog.",
  "GET /api/v1/tailscale/enroll": "The operation `tailscale enroll` always runs with `--after 5`: it answers at once, and this machine enters the tailnet in the background, because the entry may drop the connection of whoever uses the panel by the tailnet. This route reads the record of that entry, without the key: `available` false while there is none, then `ok`, the date, the key ID, the state, whether the key was deleted after a failure and the message.",
  "GET /api/v1/machines": "Returns the data of `machines list --json`: managed SSH machines with address, user, port, tags, origins, links and last saved state, without any secret. Supports optional `tag` filter.",
  "GET /api/v1/machines/keys": "Returns the data of `machines keys list --json`: local SSH key pairs in `~/.ssh` with type, SHA256 fingerprint, comment, passphrase state, agent state and machines using each; never reads private key bytes. Creating a new key stays in a terminal (`machines keys create`).",
  "GET /api/v1/machines/import/{source}": "Returns the passive preview of `machines import <source> --json` for `ssh-config`, `tailscale`, `swarm`, `ansible` or `proxmox`, without opening SSH or saving anything. Applying the import is the operation `machines import`.",
  "GET /api/v1/machines/{name}/status": "Returns the last saved status (`lastState`, `lastCheckedAt`, `hostFingerprint`) of one managed machine without opening an SSH connection. A live status check is the operation `machines status`.",
  "GET /api/v1/machines/{name}": "Returns the data of `machines show <name> --json`, including confirmed host fingerprint, origins, links to Swarm, Ansible, Proxmox and Tailscale, last saved state and duplicate identity warnings. Answers 404 for an unknown machine.",
  "POST /api/v1/docker/secrets": "Takes `name`, `value`, `labels` and `dry_run`. Only a signed-in session: the API key answers 401 `session_required`. The value goes to the stdin of `docker secret create --file=-` and is not stored, logged, audited or answered, also in an error. Answers 400 `usage` for a missing or invalid name, an empty value, more than 500 KiB or another field, 409 `already_exists` or `swarm_worker`, 403 `docker_disabled` and 502 `cli_error`. The operation `docker secret create` is refused: operations are stored.",
  "POST /api/v1/docker/configs": "Takes `name`, `content`, `labels` and `dry_run`. Only a signed-in session: the API key answers 401 `session_required`. The content goes to the stdin of `docker config create --file=-` and is not stored, logged or audited. The same errors as POST /api/v1/docker/secrets. The operation `docker config create` is refused: operations are stored.",
  "GET /api/v1/ansible/projects": "Returns the data of `ansible project list --json`. Adding, creating and removing one are the operations `ansible project add`, `init` and `remove`.",
  "GET /api/v1/ansible/projects/{project}": "Returns the data of `ansible project show <project> --json`. Answers 404 `not_found` for an unknown project.",
  "GET /api/v1/ansible/projects/{project}/inventory": "Returns the data of `ansible inventory show <project> --json`. Answers 400 `invalid_argument` without `env` when the project has several environments, 404 `not_found` for an unknown project or environment and 503 `ansible_missing`, with the command that installs it in `details.install`, without Ansible. The changes are the operations `ansible host add`, `set` and `remove`, `group add` and `remove`, and `var set` and `remove`.",
  "GET /api/v1/ansible/projects/{project}/host": "Returns the data of `ansible host show <host> --json`. Answers 404 `not_found` for an unknown machine and 503 `ansible_missing` without Ansible. The test of the connection and the facts are the operations `ansible ping` and `ansible facts`.",
  "GET /api/v1/ansible/projects/{project}/secrets": "Returns the data of `ansible secret list --json`. `group` and `host` do not go together (400 `invalid_argument`). Creating a random one, encrypting an open one and removing one are the operations `ansible secret generate`, `protect` and `remove`.",
  "GET /api/v1/ansible/projects/{project}/secrets/scan": "Returns the data of `ansible secret scan <project> --json`. Each finding has the place and the reason, never the value.",
  "PUT /api/v1/ansible/projects/{project}/secrets/{name}": "Does what `ansible secret set <name>` does, only for a signed-in session (403 `session_required` with the API key). The value goes only to the encrypted file: no operation, log or answer has it. With `dry_run` true, it answers the plan, which needs no value; without it, the secret is saved at once. Answers 409 `credentials` without the right key, 409 `config` when the files changed since the plan in `expect`, and 503 `ansible_missing` without Ansible.",
  "GET /api/v1/ansible/projects/{project}/keys": "Returns the data of `ansible key list <project> --json`. Creating, changing and removing a key are the operations `ansible key generate`, `rotate` and `remove`; the last two need `env` and, in the run, the same name in `confirm-name`.",
  "PUT /api/v1/ansible/projects/{project}/keys/{environment}": "Does what `ansible key set` does, only for a signed-in session (403 `session_required` with the API key). A key that does not open the encrypted files answers 409 `credentials` and nothing changes.",
  "POST /api/v1/ansible/projects/{project}/keys/{environment}/export": "Does what `ansible key export` does, only for a signed-in session (403 `session_required` with the API key). The file stays in the machine of the service, readable only by its user: the answer has the path and the date, never the content. A path inside a Git repository answers 400 `invalid_argument` without `allow_in_repo`.",
  "POST /api/v1/ansible/projects/{project}/keys/{environment}/import": "Does what `ansible key import` does, only for a signed-in session (403 `session_required` with the API key). The file is read in the machine of the service. A wrong phrase, or a key that does not open the encrypted files, answers 409 `credentials`.",
  "GET /api/v1/ansible/projects/{project}/doctor": "Returns the data of `ansible doctor <project> --json`. A problem is a check with `status` `fail` and its `solution`, and the answer is still 200, also without Ansible.",
  "GET /api/v1/ansible/projects/{project}/playbooks": "Returns the data of `ansible playbook list <project> --json`, reading only YAML files without calling Ansible. Checking syntax, simulating, running, retrying and cancelling are the operations `ansible playbook syntax`, `simulate`, `run`, `retry` and `cancel`; ad-hoc commands are `ansible adhoc`.",
  "GET /api/v1/ansible/projects/{project}/playbook": "Returns the data of `ansible playbook show <file> --json` without connecting to any machine. Answers 400 `invalid_argument` without `env` when the project has several environments, 404 `not_found` for an unknown project, environment or playbook and 503 `ansible_missing` without Ansible.",
  "GET /api/v1/ansible/projects/{project}/runs": "Returns the data of `ansible history list --project <project> --json`, newest first, with optional `status` and `limit` filters. Answers 404 `not_found` for an unknown project.",
  "GET /api/v1/ansible/runs/{id}": "Returns the data of `ansible history show <id> --json`, including per-machine totals and masked callback events. Answers 404 `not_found` for an unknown execution.",
  "GET /api/v1/ansible/projects/{project}/galaxy": "Returns the data of `ansible galaxy list <project> --json`, without the network. Addresses come without any credential. Installing, upgrading and removing are the operations `ansible galaxy install`, `upgrade` and `remove`; the first two bring only what the requirements file asks. Answers 404 `not_found` for an unknown project and 503 `ansible_missing` without Ansible.",
  "GET /api/v1/ansible/projects/{project}/modules": "Returns the data of `ansible module list <project> --json`. The first answer has only `ansible.builtin`, with `loading` true, while the other collections are read: search again, or send `complete=true` to wait for all of them. Answers 400 `invalid_argument` for a `limit` above 200, 404 `not_found` for an unknown project and 503 `ansible_missing` without Ansible.",
  "GET /api/v1/ansible/projects/{project}/module": "Returns the data of `ansible module show <module> --json`. The texts come in parts, each with its type. Answers 400 `invalid_argument` for a short name and 404 `not_found`, with the reason, for a module or a collection that is not installed.",
  "GET /api/v1/ansible/projects/{project}/templates": "Returns the data of `ansible template list --json`, with the texts in English and in Portuguese. Applying one is the operation `ansible template apply`. Answers 404 `not_found` for an unknown project.",
  "GET /api/v1/ansible/projects/{project}/template": "Returns the data of `ansible template show <template> --json`. Its secrets are only named, never read. Answers 404 `not_found` for an unknown project or template.",
  "GET /api/v1/bundles/{id}":
    "Returns the bundle with its bilingual `details` object (`purpose`, `whatItDoes`, `audience`, `included`, `configures`, `firstSteps`) and its ordered `items`.",
  "POST /api/v1/operations":
    "Two steps, always. 1) Plan: send `command`, `args` and `options` with `dry_run: true` (or without `confirm`); the answer is 201 with the plan id, valid for 10 minutes, and `plan.sudo` says whether sudo asks for a password. 2) Run: send the same command with `confirm: true` and the `plan_id`; the answer is 202 and the progress comes in the `operations` topic. `stdin_secret` (password of `user create`) and `sudo_secret` (sudo password) go only on the confirmed run and only with a browser session; they are never stored, logged or returned. What deletes data or cuts the power in Proxmox (`proxmox guest stop`, `guest remove`, `snapshot rollback`, `snapshot remove`, `backup remove`, `backup restore` with `force`, `backup job remove`, `backup update` with `protected` false, `image remove` and `guest disk remove` with `destroy` or of an unused disk) also needs the option `confirm` with the vmid, the snapshot name, the volume of the backup or image or the job id, in the plan and in the run (400 `invalid_argument` on the run without it). A command that needs a terminal (`qemu vm console`, `proxmox guest console` and `proxmox node console`) is refused with 400 `not_in_catalog`. The command must be in the catalog (403 `command_not_allowed`) and only one run holds the machine at a time (409 `locked`).",
  "GET /api/v1/proxmox": "The connections are read in parallel, each request with a 10-second limit. A connection that fails keeps its place with `error: { kind, message }` and empty lists, and the answer is still 200. `console` of each node has the address of its shell in the web interface of Proxmox, which asks for its login, and the command `proxmox node console`, which a person runs in a terminal.",
  "GET /api/v1/proxmox/{connection}/guests/{vmid}": "Returns the data of `proxmox guest show <vmid> --json`. Answers 404 for an unknown connection or vmid, 403 when the token lacks permission and 503, with `details.kind`, when the server fails. `bootOrder` and `bootDevices` are the data of `proxmox guest boot <vmid> --json`. Changing the media of the CD drive is the operation `proxmox guest media`, with `iso` or `eject`, and changing the boot order `proxmox guest boot`, with `order` (400 `invalid_argument` without them). Adding, moving to another storage and removing a disk are the operations `proxmox guest disk add`, `proxmox guest disk move` and `proxmox guest disk remove`, and adding, changing and removing a network card `proxmox guest nic add`, `set` and `remove`. `cloudInit` is the data of `proxmox guest cloudinit <vmid> --json`. Changing its fields is the operation `proxmox guest cloudinit set`, where `ssh-key`, `ip` and `ip6` take a text or a list and `upgrade` takes `on` or `off`; adding or removing the drive `proxmox guest cloudinit drive`, with `storage` or `remove`; and making the image again `proxmox guest cloudinit regenerate`. None of them takes a password (400 `invalid_argument`). `console` is the one of `proxmox guest console <vmid> --link --json`: whether there is a text console now, the reason when there is not, the console mode of a container (`tty` and `console` ask for its login, `shell` does not), the address in the web interface of Proxmox, which asks for its login, and the command that a person runs in a terminal. No session is opened here.",
  "GET /api/v1/proxmox/{connection}/guests/{vmid}/cloudinit-dump": "Returns the data of `proxmox guest cloudinit dump <vmid> --json`, with every password masked. Answers 400 `invalid_argument` for another `type` or a container, 404 `connection_not_found` or `guest_not_found`, 403 when the token lacks permission and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer.",
  "GET /api/v1/proxmox/{connection}/guests/{vmid}/snapshots": "Returns the data of `proxmox snapshot list <vmid> --json`. Answers 404 `connection_not_found` or `guest_not_found`, 403 when the token lacks permission and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. Creating, going back to and removing a snapshot are the operations `proxmox snapshot create`, `rollback` and `remove`.",
  "GET /api/v1/proxmox/{connection}/backups": "Returns the data of `proxmox backup list --json`, read from the active storage that takes backups. Answers 400 `invalid_argument` for a `vmid` that is not a number, 404 `connection_not_found` or `not_found` for an unknown storage, 403 when the token lacks permission and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. Creating, removing and restoring a backup are the operations `proxmox backup create`, `remove` and `restore`; the restore to a new id gives the copy new MAC addresses. The notes and the protection change with the operation `proxmox backup update`.",
  "GET /api/v1/proxmox/{connection}/backup-jobs": "Returns the data of `proxmox backup job list --json`. Answers 404 `connection_not_found`, 403 when the token lacks permission and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. Creating, changing, turning on or off and removing a job are the operations `proxmox backup job create`, `update` and `remove`. Running one now is the operation `proxmox backup job run`: its plan has one backup per node in `runs` and its result one line per node, with the UPID and the state; when a node fails, the operation ends as failed and `result.data.runs` keeps the lines of all of them.",
  "GET /api/v1/proxmox/{connection}/backup-jobs/uncovered": "Returns the data of `proxmox backup uncovered --json`. Answers 404 `connection_not_found`, 403 when the token lacks permission and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer.",
  "GET /api/v1/proxmox/{connection}/backup-jobs/{id}": "Returns the data of `proxmox backup job show <id> --json`. Answers 400 `usage` for an id that no job can have, 404 `connection_not_found` or `not_found` for an unknown job, 403 when the token lacks permission and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer.",
  "GET /api/v1/proxmox/{connection}/images": "Returns the data of `proxmox image list --json`, read from the active storage. Answers 400 `usage` for an unknown `kind` or a storage that does not take it, 404 `connection_not_found` or `not_found` for an unknown node or storage, 403 when the token lacks permission and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. Creating a VM from an ISO and a container from a template are the operations `proxmox vm create` and `proxmox ct create`, which take no password. Downloading and deleting an image are the operations `proxmox image download` and `proxmox image remove`, and making a template of a VM from a disk image is `proxmox image template`, whose result, when a step stops, has in `failure.finish` the commands that finish it and in `failure.finishNode` the node where the `qm` ones run. A file of the client is sent to `POST /api/v1/proxmox/{connection}/images/upload`.",
  "POST /api/v1/proxmox/{connection}/images/upload": "The body is the file itself, `application/octet-stream` and not a form, and `Content-Length` is its size (411 `length_required` without it). It goes on to Proxmox piece by piece: SetupVibe neither writes it to the disk nor keeps it in memory, and has no limit of size besides the free space of the storage. With `dry_run=true` it answers 200 with the plan, without reading the body; with `size`, in bytes, the plan needs no body, which is how a browser asks for it (400 `invalid_argument` without `dry_run`). Without it, the file is sent at once, with no second step, and the answer, 201 when it ends, is the operation: `status` is `succeeded`, `failed`, with the reason in `result.error`, or `cancelled`. Meanwhile the operation is in `GET /api/v1/operations` and in the live topic `operations`, with `sentBytes`, `totalBytes` and `percent` in its events, and no other operation runs (409 `locked`). Closing the connection before the last byte, or `DELETE /api/v1/operations/{id}`, cancels it. A file that exists answers 409 `conflict` without `overwrite=true`. Also answers 400 `invalid_argument` with `details.field`, 404 `connection_not_found` or `not_found` for an unknown node or storage, 403 when the token lacks permission and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer.",
  "GET /api/v1/proxmox/{connection}/image-targets": "Returns the data of `proxmox image targets --json`. Answers 404 `connection_not_found` or `not_found` for an unknown node, 403 when the token lacks permission and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer.",
  "GET /api/v1/proxmox/{connection}/snippets": "Returns the data of `proxmox snippet list --json`, never with a content. Answers 404 `connection_not_found` or `not_found` for an unknown node or storage, 403 when the token lacks permission and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. Deleting one is the operation `proxmox snippet remove`, which needs `force` true for one in use, and choosing the ones of a VM is `proxmox guest cloudinit set`, with `custom-user`, `custom-network`, `custom-meta` and `custom-vendor`, where an empty text takes the file out.",
  "GET /api/v1/proxmox/{connection}/snippets/content": "Returns the data of `proxmox snippet show <volume> --json`, always with the passwords and the private keys masked, and only for a signed-in session (403 `session_required` with the API key). The API of Proxmox does not give the content: by a connection with a token it answers 409 `conflict`, with the path of the file on the node in `details.path`. Also answers 400 `invalid_argument` for what is not a snippet, 404 `connection_not_found` or `not_found`, 413 `too_large` for a file above 1 MiB, 403 when the token lacks permission and 502, with the kind of the failure as the code, when the server does not answer.",
  "PUT /api/v1/proxmox/{connection}/snippets/content": "Saves the content as a file of the node, readable by root, only for a signed-in session (403 `session_required` with the API key). The content may have a password: it is never stored, neither in the history of operations nor in a log, and no answer or message has it. With `dry_run` true it answers the plan and saves nothing; without it, the file is saved at once, with no second step. A snippet that exists answers 409 `conflict` without `overwrite` true, and a connection with a token too, because the API of Proxmox takes no snippet, with the path of the file on the node in `details.path`. Also answers 400 `invalid_argument` with `details.field`, 404 `connection_not_found`, 413 `too_large` above 1 MiB, 403 when the permission is missing and 502, with the kind of the failure as the code, when the server does not answer.",
  "GET /api/v1/proxmox/{connection}/image-catalog": "Returns the data of `proxmox image catalog --json`, read from `node` or from the first node online. `total` counts the catalog before the filters: zero means that the node never loaded it with `pveam update`. Answers 404 `connection_not_found` or `not_found` for an unknown node, 403 when the token lacks permission and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. Downloading one of them is the operation `proxmox image download` with `template`.",
  "GET /api/v1/proxmox/{connection}/bridges": "Returns the data of `proxmox bridges --json`. Without `node`, the nodes that are not online stay in `offlineNodes`. Answers 404 `connection_not_found` or `not_found` for an unknown node, 403 when the token lacks permission and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer.",
  "GET /api/v1/proxmox/{connection}/network": "Returns the data of `proxmox network list --json`. The interfaces already come with the pending changes in, and `pending` of each node has the difference to the network in use. Answers 400 `invalid_argument` for another `type`, 404 `connection_not_found` or `not_found` for an unknown node, 403 when the token lacks permission and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. Changing the network goes through the operations `proxmox network create`, `proxmox network set` and `proxmox network remove`, which only save the change. It is only in use after the operation `proxmox network apply`, which applies everything that is pending on the node, also what was changed elsewhere; `proxmox network revert` discards it. `ports` and `members` take a text with commas or a list, and an empty `address`, `gateway`, `address6`, `gateway6`, `mtu`, `comment`, `ports` or `bond-primary` takes the value out. To turn a flag off, send `no-autostart` or `no-vlan-aware` true: a flag that is false counts as left out. The management interface is never removed, and changing it or applying what touches it needs `allow-management` true; without it, the plan has the warning and the run ends as failed, with nothing sent. The plan of `apply` and `revert` has `pendingDigest`, the SHA-256 of the difference. To be sure that what runs is what was read, plan again with the option `expect` equal to it and confirm that plan: if the pending changes are others by then, the run ends as failed, with nothing sent.",
  "GET /api/v1/proxmox/{connection}/network/{iface}": "Returns the data of `proxmox network show <interface> --json`. Answers 400 `invalid_argument` without `node` when the connection has several, 404 `connection_not_found` or `not_found` for an unknown node or interface, with the ones that exist in the message, 403 when the token lacks permission and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer.",
  "GET /api/v1/proxmox/{connection}/storages": "Returns the data of `proxmox storage list --json`: the definitions, with the use on each node that is online. A password or an encryption key never comes out: `hasPassword` and `hasEncryptionKey` only say whether there is one. Answers 400 `invalid_argument` for another `type` or `content`, 404 `connection_not_found` or `not_found` for an unknown node, 403 when the token lacks permission and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. Creating, changing and removing a storage are the operations `proxmox storage create`, `proxmox storage set` and `proxmox storage remove`. `content` and `nodes` take a text with commas or a list, and an empty `nodes`, `mount-options`, `namespace`, `prune-backups`, `domain` or `fingerprint` takes the value out. Turning a storage off, or taking it from a node, while machines that are on have disks in it needs `force` true; without it, the plan has the warning and the run ends as failed, with nothing sent. `local` and a storage with disks of machines are never removed, and a removal leaves the data where it is. No operation takes a password, nor creates a `cifs` or a `pbs` (400 `invalid_argument`): their routes are `POST /api/v1/proxmox/{connection}/storages` and `PUT /api/v1/proxmox/{connection}/storages/{storage}/secret`.",
  "GET /api/v1/proxmox/{connection}/storages/{storage}": "Returns the data of `proxmox storage show <storage> --json`, also without the password or the key. Answers 404 `connection_not_found` or `not_found` for an unknown storage, with the ones that exist in the message, 403 when the token lacks permission and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer.",
  "POST /api/v1/proxmox/{connection}/storages": "Checks the fields as `proxmox storage create` does: 409 `conflict` for a repeated name and 422 `invalid_field` with `details.field` for an invalid one. With `dry_run` true it answers 200 with the plan and writes nothing; without it, the storage is created at once, with no second step. The body is never stored: `password` goes only to Proxmox, never to the history of operations, a log or an answer, and needs a signed-in session (403 `session_required` with the API key). A local connection does not take one. Also answers 404 `connection_not_found` or `not_found` for an unknown node, 403 when the token lacks permission and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer or refuses the storage.",
  "PUT /api/v1/proxmox/{connection}/storages/{storage}/secret": "Changes only the password of a `cifs` with a user or of a `pbs`, at once. The body is never stored: `password` goes only to Proxmox, never to the history of operations, a log or an answer, which only says that it was changed. Needs a signed-in session (403 `session_required` with the API key). Answers 422 `invalid_field` with `details.field` for an invalid password, a storage that has none or a local connection, 404 `connection_not_found` or `not_found` for an unknown storage, 403 when the token lacks permission and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer or refuses the password.",
  "GET /api/v1/proxmox/{connection}/access/users": "Returns the data of `proxmox access user list --json`. `complete` is false when Proxmox may have left out what the token of the connection cannot see. Answers 404 `connection_not_found`, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. Creating without a password, changing and removing a user are the operations `proxmox access user create`, `proxmox access user set` and `proxmox access user remove`. `groups` takes a text with commas or a list, and an empty `email`, `firstname`, `lastname`, `comment`, `groups` or `expire` takes the value out. No operation takes a password (400 `invalid_argument`): a new user with one is created by `POST /api/v1/proxmox/{connection}/access/users`, and Proxmox does not take the change of a password from an API token. `root@pam` and the user of the connection are never removed nor turned off. What may take the access of the connection away, such as taking its user out of a group with permissions, needs `allow-self` true; without it, the plan has `needsAllowSelf` and the warning, and the run ends as failed, with nothing sent.",
  "GET /api/v1/proxmox/{connection}/access/users/{userid}": "Returns the data of `proxmox access user show <user> --json`. Answers 400 `invalid_argument` for a name without its realm, 404 `connection_not_found` or `not_found` for an unknown user, with the ones that exist in the message, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer.",
  "GET /api/v1/proxmox/{connection}/access/groups": "Returns the data of `proxmox access group list --json`. `complete` is false when Proxmox may have left out what the token of the connection cannot see. Answers 404 `connection_not_found`, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. Creating, changing the comment and removing a group are the operations `proxmox access group create`, `proxmox access group set`, where an empty `comment` takes it out, and `proxmox access group remove`, which needs `allow-self` for a group of the user of the connection. The members change in each user, with `groups`.",
  "GET /api/v1/proxmox/{connection}/access/roles": "Returns the data of `proxmox access role list --json`. Answers 404 `connection_not_found`, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. Creating, changing and removing a role are the operations `proxmox access role create`, with `privs`, `proxmox access role set`, with `privs` or with `add-privs` and `remove-privs`, and `proxmox access role remove`. They take a text with commas or a list. A role that comes with Proxmox is neither changed nor removed, one in use is not removed, and taking privileges from one that the connection has needs `allow-self`.",
  "GET /api/v1/proxmox/{connection}/access/roles/{roleid}": "Returns the data of `proxmox access role show <role> --json`. Answers 404 `connection_not_found` or `not_found` for an unknown role, with the ones that exist in the message, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer.",
  "GET /api/v1/proxmox/{connection}/access/tokens": "Returns the data of `proxmox access token list --json`. Proxmox gives the secret of a token only when it is created. `complete` is false when Proxmox may have left out what the token of the connection cannot see. Answers 404 `connection_not_found`, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. Changing and removing a token are the operations `proxmox access token set`, where an empty `comment` or `expire` takes the value out, and `proxmox access token remove`. The token of the connection is never removed, and separating its privileges needs `allow-self`. Creating one is not an operation (400 `invalid_argument`): send it to `POST /api/v1/proxmox/{connection}/access/tokens`.",
  "GET /api/v1/proxmox/{connection}/access/acl": "Returns the data of `proxmox access acl list --json`. `complete` is false when Proxmox may have left out what the token of the connection cannot see. Answers 400 `invalid_argument` for an invalid `path` or `subject`, 404 `connection_not_found` or `not_found` for someone who does not exist, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. Giving and taking a permission are the operations `proxmox access acl grant` and `proxmox access acl revoke`, with `path`, `role` and one of `user`, `group` and `token`; `no-propagate` true keeps it only on the path. Taking one that reaches the access of the connection needs `allow-self`.",
  "GET /api/v1/proxmox/{connection}/access/permissions": "Returns the data of `proxmox access permissions --json`. Answers 400 `invalid_argument` for an invalid `path` or `subject`, also for a group, which Proxmox does not tell about, 404 `connection_not_found` or `not_found` for someone who does not exist, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer.",
  "GET /api/v1/proxmox/{connection}/access/realms": "The realms are only read here. Answers 404 `connection_not_found`, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer.",
  "POST /api/v1/proxmox/{connection}/access/users": "Checks the fields as `proxmox access user create` does: 409 `conflict` for a user that exists and 422 `invalid_field` with `details.field` for an invalid one. With `dry_run` true it answers 200 with the plan and writes nothing; without it, the user is created at once, with no second step. The body is never stored: `password` goes only to Proxmox, never to the history of operations, a log or an answer, and needs a signed-in session (403 `session_required` with the API key). A local connection does not take one. Also answers 404 `connection_not_found` or `not_found` for an unknown realm or group, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer.",
  "POST /api/v1/proxmox/{connection}/access/tokens": "Always needs a signed-in session, also for the plan (403 `session_required` with the API key). Checks the fields as `proxmox access token create` does: 409 `conflict` for a token or a connection that exists and 422 `invalid_field` with `details.field` for an invalid one. With `dry_run` true it answers 200 with the plan and writes nothing; without it, the token is created at once, with no second step. `secret` is only in that answer: it is never stored, neither in the history of operations nor in a log, and cannot be read again. With `save_connection` it goes straight to the encrypted vault, as a new connection to the same server, and the answer does not have it. Also answers 404 `connection_not_found` or `not_found` for an unknown user, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer.",
  "GET /api/v1/proxmox/{connection}/firewall/summary": "Returns the data of `proxmox firewall show --json`. Without `node` and `guest` it is the one of the datacenter. Answers 400 `invalid_argument` for both together or for a `guest` that is not a vmid, 404 `connection_not_found`, `not_found` for an unknown node or `guest_not_found`, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. `management` tells whether a rule surely lets SetupVibe reach port 8006, where it and the web interface of Proxmox come in. Turning a firewall on or off and changing its policies and the options of a machine is the operation `proxmox firewall options set`, with `node` or `guest`, `enable` or `disable`, `policy-in`, `policy-out` and, only with `guest`, `dhcp`, `ipfilter`, `macfilter`, `ndp` and `radv`, or each one with `no-` before it. A change that may close that port needs `allow-lockout` true: without it, the plan has `needsAllowLockout`, the warning and the command of the rule that is missing, and the run ends as failed, with nothing sent.",
  "GET /api/v1/proxmox/{connection}/firewall/rules": "Returns the data of `proxmox firewall rule list --json`. `node`, `guest` and `group` choose the level; without any, it is the datacenter. Answers 400 `invalid_argument` for two of them together or for a `guest` that is not a vmid, 404 `connection_not_found`, `not_found` for an unknown node or group, with the ones that exist in the message, or `guest_not_found`, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. The changes are the operations `proxmox firewall rule add`, `proxmox firewall rule set`, `proxmox firewall rule move`, with `to`, and `proxmox firewall rule remove`, with the same level in the options and, but for the first, the position as the argument. An empty `macro`, `proto`, `source`, `dest`, `sport`, `dport`, `iface`, `log` or `comment` takes the value out. A rule is only its position: send the `digest` of this answer in `expect`, and the run ends as failed, with nothing sent, when the list changed in between. A change that may close port 8006 needs `allow-lockout`.",
  "GET /api/v1/proxmox/{connection}/firewall/groups": "Returns the data of `proxmox firewall group list --json`. Answers 404 `connection_not_found`, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. Creating, changing and removing a group are the operations `proxmox firewall group create`, `proxmox firewall group set`, with `comment`, which may be empty, or `rename`, and `proxmox firewall group remove`, which takes its rules along and is refused while a rule uses it. Its rules enter with `proxmox firewall rule add` and `group`.",
  "GET /api/v1/proxmox/{connection}/firewall/groups/{group}": "Returns the data of `proxmox firewall group show <group> --json`. Answers 404 `connection_not_found` or `not_found` for an unknown group, with the ones that exist in the message, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer.",
  "GET /api/v1/proxmox/{connection}/firewall/aliases": "Returns the data of `proxmox firewall alias list --json`. Without `guest` it is the ones of the datacenter. Answers 400 `invalid_argument` for a `guest` that is not a vmid, 404 `connection_not_found` or `guest_not_found`, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. The changes are the operations `proxmox firewall alias create`, with `cidr`, `proxmox firewall alias set`, with `cidr` or `comment`, which may be empty, and `proxmox firewall alias remove`, refused while something uses the alias. Changing an address that keeps port 8006 open needs `allow-lockout`.",
  "GET /api/v1/proxmox/{connection}/firewall/ipsets": "Returns the data of `proxmox firewall ipset list --json`. Without `guest` it is the ones of the datacenter. Answers 400 `invalid_argument` for a `guest` that is not a vmid, 404 `connection_not_found` or `guest_not_found`, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. The changes are the operations `proxmox firewall ipset create`, `proxmox firewall ipset remove`, which needs `force` for a set with entries, and `proxmox firewall ipset add` and `proxmox firewall ipset delete`, with the name and the address as the arguments. An entry that keeps port 8006 open needs `allow-lockout` to go.",
  "GET /api/v1/proxmox/{connection}/firewall/ipsets/{name}": "Returns the data of `proxmox firewall ipset show <name> --json`. Without `guest` it is one of the datacenter. Answers 400 `invalid_argument` for a `guest` that is not a vmid, 404 `connection_not_found`, `not_found` for an unknown IP set, with the ones that exist in the message, or `guest_not_found`, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer.",
  "GET /api/v1/proxmox/{connection}/firewall/macros": "Returns the data of `proxmox firewall macros --json`. Answers 404 `connection_not_found`, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer.",
  "GET /api/v1/proxmox/{connection}/firewall/log": "Returns the data of `proxmox firewall log --json`, which needs `node` or `guest`. Answers 400 `invalid_argument` without one of them, with both or for `lines` that is not a whole number from 1, 404 `connection_not_found`, `not_found` for an unknown node or `guest_not_found`, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer.",
  "GET /api/v1/proxmox/{connection}/cluster/status": "Returns the data of `proxmox cluster status --json`. A server alone answers `clustered` false, with only its node. Answers 404 `connection_not_found`, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. Creating a cluster is the operation `proxmox cluster create`, with the name as the argument and `link0` and `link1`, and removing a node that is off is `proxmox cluster node remove`, with the node as the argument. Both cannot be undone: the run needs the name again, in `confirm-name` and in `confirm-node`. Proxmox lets only `root@pam` itself do them, so with a connection by token the plan has the `pvecm` command to run on the node, and the run ends as `failed` with it.",
  "GET /api/v1/proxmox/{connection}/cluster/options": "Returns the data of `proxmox cluster options show --json`. The credential of a proxy comes masked. Answers 404 `connection_not_found`, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. The change is the operation `proxmox cluster options set`, with `keyboard`, `language`, `console`, `migration-type`, `migration-network`, `bwlimit`, `mac-prefix`, `email-from`, `http-proxy`, `ha-shutdown-policy`, `description` and `max-workers`; an empty one goes back to the default, and `http-proxy` with a user and a password is 400 `invalid_argument`. It needs the privilege `Sys.Modify` on `/`.",
  "GET /api/v1/proxmox/{connection}/cluster/join-info": "Returns the data of `proxmox cluster join-info --json`. Answers 404 `connection_not_found` or `not_found` for a server that is not in a cluster, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. The operation `proxmox cluster join`, sent through the connection of the node that enters, with `hostname`, `fingerprint`, `link0` and `link1`, only plans: with `dry_run` it has the warnings, the machines that must leave the node first and, in `command`, the `pvecm add` to run on it. Its run always ends as `failed`, with the reason and that command, because no connection can send it. No operation takes the password of the other node: `pvecm add` asks for it.",
  "GET /api/v1/proxmox/{connection}/ha/status": "Returns the data of `proxmox ha status --json`. Answers 404 `connection_not_found`, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer.",
  "GET /api/v1/proxmox/{connection}/ha/resources": "Returns the data of `proxmox ha resource list --json`. Answers 404 `connection_not_found`, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. The changes are the operations `proxmox ha resource add` and `proxmox ha resource set`, with `state`, `group`, `max-restart`, `max-relocate` and `comment`, where an empty `group` or `comment` takes it out, `proxmox ha resource remove`, which leaves the machine as it is, and `proxmox ha resource migrate` and `proxmox ha resource relocate`, with `target`. All take the id of the machine as the argument. A move has no task to follow: read the resource again to see it on the new node. They need the privilege `Sys.Console` on `/`.",
  "GET /api/v1/proxmox/{connection}/ha/resources/{vmid}": "Returns the data of `proxmox ha resource show <vmid> --json`. Answers 400 `invalid_argument` for a `vmid` that is not the id of a machine. Answers 404 `connection_not_found` or `not_found` for a machine that is not in the high availability, with the ones that are in the message, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer.",
  "GET /api/v1/proxmox/{connection}/ha/groups": "Returns the data of `proxmox ha group list --json`. Proxmox VE 9 changed the groups for rules: there `supported` is false and the list is empty. Answers 404 `connection_not_found`, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. The changes are the operations `proxmox ha group create` and `proxmox ha group set`, with `nodes`, a text with commas or a list, such as `pve1:2,pve2:1`, `restricted`, `nofailback` and `comment`, which may be empty, and, only in `set`, `no-restricted` and `no-nofailback`, and `proxmox ha group remove`, refused while a machine uses the group. They need the privilege `Sys.Console` on `/`.",
  "GET /api/v1/proxmox/{connection}/ha/groups/{group}": "Returns the data of `proxmox ha group show <group> --json`. On a server without groups `supported` is false and `group` is null. Answers 404 `connection_not_found` or `not_found` for an unknown group, with the ones that exist in the message, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer.",
  "GET /api/v1/proxmox/{connection}/disks": "Returns the data of `proxmox disk list --json`. The disks of a node where SMART takes too long come without health and wear, with the node in `healthNotRead`. Answers 404 `connection_not_found` or `not_found` for an unknown node, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. Reading needs the privilege `Sys.Audit` on `/`. The operation `proxmox disk init`, with the path as the argument and `node`, writes a GPT on a disk without any use. The operation `proxmox disk wipe`, with the same argument and `node`, erases what an old use left: all the data of the disk are lost, so the run needs the path again in `confirm`. Proxmox lets only `root@pam` itself wipe a disk, so it runs only through a local connection: with a token the plan has the reason in `refusal`, and the run ends as `failed`. The disk of the system and one in use are refused with any option, and so is a disk that changed between the plan of the run and the write. Both also take `expect-serial`, the serial number that the plan answers in `expectSerial`: the disk is read again before the write, and the operation is refused when its number is another or is not reported. It closes the time between what a person saw and the run. A run takes the same options as its plan, so send it in the plan too, with the number of this list or of an earlier plan. A refused operation ends as `failed`, with the reason in `result.error`. `proxmox disk init` needs the privilege `Sys.Modify` on `/`.",
  "GET /api/v1/proxmox/{connection}/disks/detail": "Returns the data of `proxmox disk show <disk> --json`. `disk` is the path of the whole disk, and `node` is needed when the connection has more than one. A disk without SMART comes with `available` false. Answers 400 `invalid_argument`, with the field, without `disk`, for a path that is not of a whole disk and without a `node` that is needed, 404 `connection_not_found` or `not_found` for an unknown node or disk, with the ones that exist in the message, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. Reading needs the privilege `Sys.Audit` on `/`.",
  "GET /api/v1/proxmox/{connection}/disk-pools": "Returns the data of `proxmox disk pool list --json`. Answers 400 `invalid_argument` for a `kind` that does not exist, 404 `connection_not_found` or `not_found` for an unknown node, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. Reading needs the privilege `Sys.Audit` on `/`, and the storages over the pools, `Datastore.Audit` on `/storage`. The operation `proxmox disk pool create`, with the name as the argument, takes `node`, `kind`, `device` (a path or a list of paths; only `zfs` takes more than one) and `no-storage`, which registers no storage with the name of the pool; with `zfs`, also `raid`, `ashift` and `compression`, and with `directory`, `filesystem`. It also takes `expect-serial`, the serial number of each disk in the order of `device`, a text or a list, as the plan answers in `expectSerial`: the run is refused when one is another or is not reported. The disks are formatted, and only the ones without any use are taken. The operation `proxmox disk pool remove`, with the name as the argument, takes `node`, `kind`, `volume-group` (of an `lvmthin`), `cleanup-config`, which also takes the storage out, and `cleanup-disks`, which also erases the disks. It cannot be undone, so the run needs the name again in `confirm-name`. A pool of the system and one with the disk of a machine are refused with any option. A refused operation ends as `failed`, with the reason in `result.error`. Both need the privilege `Sys.Modify` on `/`, and `Datastore.Allocate` on `/storage` to register the storage or take it out.",
  "GET /api/v1/proxmox/{connection}/disk-pools/detail": "Returns the data of `proxmox disk pool show <name> --json`. Answers 400 `invalid_argument`, with the field, without `name` and when more than one pool has it and `node`, `kind` or `volume_group` does not tell which, 404 `connection_not_found` or `not_found` for an unknown node or pool, with the ones that exist in the message, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. Reading needs the privilege `Sys.Audit` on `/`.",
  "GET /api/v1/proxmox/{connection}/nodes/{node}/status": "Returns the data of `proxmox node show <node> --json`. The key of the subscription never comes out. Answers 404 `connection_not_found` or `not_found` for an unknown node, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server or the node does not answer. Reading needs the privilege `Sys.Audit` on `/nodes/{node}`. The operations `proxmox node power reboot` and `proxmox node power shutdown`, with the node as the argument, restart it and turn it off. The plan, with `dry_run`, has the machines that are on in `guests`, what Proxmox does with them in `fate`, the `quorum`, and in `throughNode` whether the connection drops with it. The run needs the name of the node again, in `confirm-name`, and `allow-quorum-loss` true when the cluster would be left without quorum. Proxmox gives no task for it: the operation ends when the request is sent, and does not wait for the node. A refused operation ends as `failed`, with the reason in `result.error`. They need the privilege `Sys.PowerMgmt` on `/nodes/{node}`.",
  "GET /api/v1/proxmox/{connection}/nodes/{node}/services": "Returns the data of `proxmox node service list <node> --json`. Answers 404 `connection_not_found` or `not_found` for an unknown node, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server or the node does not answer. Reading needs the privilege `Sys.Audit` on `/nodes/{node}`. The operations `proxmox node service start`, `proxmox node service stop`, `proxmox node service restart` and `proxmox node service reload` take the service as the argument and `node`. A service with `essential` true is never stopped, with any option, and its restart and reload need `allow-essential` true, because the connection may drop; without it, the plan has the reason in `refusal`. A refused operation ends as `failed`, with the reason in `result.error`. They need the privilege `Sys.Modify` on `/nodes/{node}`.",
  "GET /api/v1/proxmox/{connection}/nodes/{node}/updates": "Returns the data of `proxmox node update list <node> --json`. With `plan=true`, `guide` is the one of `proxmox node update plan <node> --json`: SetupVibe installs nothing, and a person runs its `command` in the shell of the node. Answers 400 `invalid_argument`, with the field, for a value that is not valid, 404 `connection_not_found` or `not_found` for an unknown node, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server or the node does not answer. Reading needs the privilege `Sys.Audit` on `/nodes/{node}`. The operation `proxmox node update refresh`, with the node as the argument, reads the list of every repository again and installs nothing. A refused operation ends as `failed`, with the reason in `result.error`. It needs the privilege `Sys.Modify` on `/nodes/{node}`.",
  "GET /api/v1/proxmox/{connection}/nodes/{node}/updates/changelog": "Returns the data of `proxmox node update changelog <package> --json`. Answers 400 `invalid_argument` without `package`, 404 `connection_not_found` or `not_found` for an unknown node or a package without an update, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server or the node does not answer. Proxmox asks for the privilege `Sys.Modify` on `/nodes/{node}` to read them.",
  "GET /api/v1/proxmox/{connection}/nodes/{node}/dns": "Returns the data of `proxmox node dns show <node> --json`. Answers 404 `connection_not_found` or `not_found` for an unknown node, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server or the node does not answer. Reading needs the privilege `Sys.Audit` on `/nodes/{node}`. The operation `proxmox node dns set`, with the node as the argument, takes `server`, an address or a list of up to three, which takes the place of the whole present list, and `search`, the search domain. What is not sent stays. A refused operation ends as `failed`, with the reason in `result.error`. It needs the privilege `Sys.Modify` on `/nodes/{node}`.",
  "GET /api/v1/proxmox/{connection}/nodes/{node}/time": "Returns the data of `proxmox node time show <node> --json`. Answers 404 `connection_not_found` or `not_found` for an unknown node, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server or the node does not answer. Reading needs the privilege `Sys.Audit` on `/nodes/{node}`. The operation `proxmox node time set`, with the node as the argument, takes `timezone`, such as `America/Sao_Paulo`; the clock itself is not changed. A refused operation ends as `failed`, with the reason in `result.error`. It needs the privilege `Sys.Modify` on `/nodes/{node}`.",
  "GET /api/v1/proxmox/{connection}/nodes/{node}/certificates": "Returns the data of `proxmox node certificate list <node> --json`. Answers 404 `connection_not_found` or `not_found` for an unknown node, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server or the node does not answer. Reading needs the privilege `Sys.Audit` on `/nodes/{node}`.",
  "GET /api/v1/proxmox/{connection}/nodes/{node}/log": "Returns the data of `proxmox node log <node> --json`: only the last lines, 100 by default and 5000 at most, never a live stream. The secrets come masked, and no line is stored. Answers 400 `invalid_argument`, with the field, for a value that is not valid, 404 `connection_not_found` or `not_found` for an unknown node, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server or the node does not answer. Reading needs the privilege `Sys.Syslog` on `/nodes/{node}`.",
  "GET /api/v1/proxmox/{connection}/nodes/{node}/tasks": "Returns the data of `proxmox node task list <node> --json`. Answers 400 `invalid_argument`, with the field, for a value that is not valid, 404 `connection_not_found` or `not_found` for an unknown node, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server or the node does not answer. Without the privilege `Sys.Audit` on `/nodes/{node}`, Proxmox only answers the tasks of the token itself.",
  "GET /api/v1/proxmox/{connection}/nodes/{node}/tasks/detail": "Returns the data of `proxmox node task show <upid> --json`, with the last lines of the log of the task, 100 by default and 5000 at most, masked. Answers 400 `invalid_argument`, with the field, without `upid`, for one that is not valid or is of another node and for `lines` over the limit, 404 `connection_not_found` or `not_found` for an unknown node, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server or the node does not answer. Reading a task of another user needs the privilege `Sys.Audit` on `/nodes/{node}`.",
  "GET /api/v1/proxmox/{connection}/metrics/node": "Returns the data of `proxmox metrics node <node> --json`. `node` is needed. `metric` takes more than one, repeated or with commas. A time without data, such as while it was off, is null in `values` and never zero, and a metric without any has `summary` null and the `reason`. The summary and the trend are of the whole period, whatever `points` is. Answers 400 `invalid_argument`, with the field, for a value that is missing or not valid, 404 `connection_not_found` or `not_found` for an unknown node, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server or the node does not answer. Reading needs the privilege `Sys.Audit` on `/nodes/{node}`. It only reads: there is no operation for it.",
  "GET /api/v1/proxmox/{connection}/metrics/guest": "Returns the data of `proxmox metrics guest <vmid> --json`. `vmid` is needed. `metric` takes more than one, repeated or with commas. A time without data, such as while it was off, is null in `values` and never zero, and a metric without any has `summary` null and the `reason`. The summary and the trend are of the whole period, whatever `points` is. `rootfs` is only of a container. Answers 400 `invalid_argument`, with the field, for a value that is missing or not valid, 404 `connection_not_found` or `guest_not_found`, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server or the node does not answer. Reading needs the privilege `VM.Audit` on `/vms/{vmid}`. It only reads: there is no operation for it.",
  "GET /api/v1/proxmox/{connection}/metrics/storage": "Returns the data of `proxmox metrics storage <storage> --json`. `storage` is needed, and `node` when each node has its own storage with the name. `metric` takes more than one, repeated or with commas. A time without data, such as while it was off, is null in `values` and never zero, and a metric without any has `summary` null and the `reason`. The summary and the trend are of the whole period, whatever `points` is. Answers 400 `invalid_argument`, with the field, for a value that is missing or not valid, 404 `connection_not_found` or `not_found` for an unknown storage or node, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server or the node does not answer. Reading needs the privilege `Datastore.Audit` or `Datastore.AllocateSpace` on `/storage/{storage}`. It only reads: there is no operation for it.",
  "GET /api/v1/proxmox/{connection}/metrics/top": "Returns the data of `proxmox metrics top --json`. It reads the history of up to 200 guests, a few at a time, so it may take long on a large connection; `warnings` tells what the ceiling left out and which guests or nodes could not be read, and the others still come. Answers 400 `invalid_argument`, with the field, for a value that is not valid, 404 `connection_not_found` or `not_found` for an unknown node, and, when no guest could be read, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. Reading needs the privilege `VM.Audit` on `/vms/{vmid}`. It only reads: there is no operation for it.",
  "GET /api/v1/proxmox/{connection}/metrics/forecast": "Returns the data of `proxmox metrics forecast --json`: a straight line over the history of each storage, which is an estimate and may be wrong. A shared storage comes once. With less than a week of data, as always in `hour` and `day`, `state` is `insufficient`, without a number. `warnings` tells which storages or nodes could not be read, and the others still come. Answers 400 `invalid_argument`, with the field, for a value that is not valid, 404 `connection_not_found` or `not_found` for an unknown storage or node, and, when no storage could be read, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. Reading needs the privilege `Datastore.Audit` or `Datastore.AllocateSpace` on `/storage/{storage}`. It only reads: there is no operation for it.",
  "GET /api/v1/proxmox/{connection}/pools": "Returns the data of `proxmox pool list --json`. Answers 404 `connection_not_found`, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. Reading needs the privilege `Pool.Audit` on `/pool`. The operations `proxmox pool create`, with the name as the argument and `comment`, and `proxmox pool set`, with `comment`, create and edit a pool; `proxmox pool add` and `proxmox pool drop` take `vmid` and `storage`, each a text or a list, to put and take members, and `add` takes `move` to take a guest out of the pool it is in. `proxmox pool remove` removes only an empty pool, and the run needs the name again in `confirm-name`. A refused operation ends as `failed`, with the reason in `result.error`. They need `Pool.Allocate` on `/pool/<pool>`, and `VM.Allocate` for the guests.",
  "GET /api/v1/proxmox/{connection}/pools/detail": "Returns the data of `proxmox pool show <pool> --json`: the guests and the storages of the pool, with the use summed over its guests. Answers 400 `invalid_argument` without `pool` or with a name Proxmox does not take, 404 `not_found` for a pool that does not exist, and the errors of `GET /api/v1/proxmox/{connection}/pools`.",
  "GET /api/v1/proxmox/{connection}/tags": "Returns the data of `proxmox tag list --json`: each tag with how many guests have it and its color, and the rules of the datacenter, such as which tags a user may put. Answers 404 `connection_not_found`, 403 when the token lacks permission, with the privilege that is missing, and 502, with the kind of the failure as the code (`unreachable`, `timeout`, `tls`...), when the server does not answer. The operations `proxmox tag add` and `proxmox tag remove`, with the tag as the argument, put and take it on the guests of a selection: `tag` and `vmid`, each a text or a list, `pool`, `node` and `type`, which combine. The plan, with `dry_run`, has each guest with the tags of before and of after. The run acts only on the guests of its plan: when the selection changed since it, the run is refused with 409 `plan_mismatch`. A refused operation ends as `failed`, with the reason in `result.error`. They need `VM.Config.Options` on each guest.",
  "GET /api/v1/proxmox/{connection}/tags/detail": "Returns the data of `proxmox tag show <tag> --json`: the guests that have it, also the templates. Answers 400 `invalid_argument` without `tag` or with a tag Proxmox does not take, 404 `not_found` for a tag no guest has, and the errors of `GET /api/v1/proxmox/{connection}/tags`.",
  "GET /api/v1/proxmox/{connection}/bulk/selection": "Returns the data of `proxmox bulk plan <action> --json`, with `action` start by default: the guests a group of criteria reaches, each with its vmid, name, type, node and state, and the ones left out with the reason (`template`, `already-in-state`, `locked`, `unsupported-type`, `unreachable`). The criteria `tag` and `vmid` take a list, repeated or with commas, and combine with `pool`, `node` and `type`: a guest enters only when it meets all of them, and at least one is needed. It writes nothing. Answers 400 `invalid_argument` without a criterion or with a value that is not valid, 404 `not_found` for a pool or a vmid that does not exist, and the errors of `GET /api/v1/proxmox/{connection}/pools`. The operations `proxmox bulk start`, `proxmox bulk shutdown`, `proxmox bulk stop`, `proxmox bulk reboot` and `proxmox bulk suspend` take the same criteria, `parallel` (1 to 8, 2 by default), `stop-on-error` and `timeout`, and send one request per guest; the events of the operation bring each guest as it goes, and the result has every guest of the plan. All but `start` need, in the run, the count of the targets of the plan in `confirm-count`. The run acts only on the guests of its plan: the service plans again before it and refuses with 409 `plan_mismatch` when the list is another, even with the same count. The operations `proxmox node guests start`, `proxmox node guests stop` and `proxmox node guests migrate`, with the node as the argument, act on every guest of a node with one task of Proxmox; `migrate` takes `target`, `max-workers` and `with-local-disks`, and `stop` and `migrate` need the name of the node again in `confirm-name`. A refused operation ends as `failed`, with the reason in `result.error`. They need `VM.PowerMgmt` on each guest, and on `/` for a whole node, and `VM.Migrate` on `/` to migrate.",
  "POST /api/v1/proxmox/connections": "Checks the fields as `proxmox connection add` does: 409 `conflict` for a repeated name and 422 `invalid_field` with `details.field` for an invalid one. `tokenSecret` goes only to the encrypted vault; it is never logged or returned. The Proxmox server is not called: test the connection with the operation `proxmox connection test`.",
  "DELETE /api/v1/operations/{id}": "Sends SIGINT to the command of the running operation and waits up to 5 seconds for it to end.",
  "GET /api/v1/events": "The stream sends `event: <topic>` lines with JSON data; pick the topics with `?topics=stats,docker`.",
  "GET /api/v1/docker/logs": "Returns the trailing lines (`tail`, default 200, max 5000) of a container or Swarm service with `stream` (`stdout`, `stderr`, `tty`), optional `ts`, and `task`/`node` for Swarm services. Lines longer than 16 KiB are truncated.",
  "GET /api/v1/docker/logs/history": "Returns the data of `docker logs history sources --json`: each source with `kind`, `source_key`, `enabled`, `retention_days`, lines, bytes, days, the last collection and the last error, the total, `max_mb` and `max_bytes` of `service.docker_logs_max_mb`, and `sensitive_data_warning`. Needs the Docker access on, as the live logs (403 `docker_disabled`). Turning a source on and off and clearing it go through `POST /api/v1/operations` with `docker logs history enable`, `disable` and `clear` (the last one takes `confirm-name` equal to the source name, checked by the command).",
  "GET /api/v1/docker/logs/history/{kind}/{ref}": "Returns the data of `docker logs history show <kind> <ref> --json`: the source, its `days` (`day`, lines, bytes, first and last timestamp) and its `gaps` (`from_ts`, `to_ts`, `reason`), with the warning. `kind` is `container` or `service` (400 `invalid_argument` with `details.field` otherwise); a source without history answers 404 `not_found`.",
  "GET /api/v1/docker/logs/history/{kind}/{ref}/entries": "Returns the data of `docker logs history read --json`: `entries` (`ts`, `stream`, `line`, and for a Swarm service `task`, `task_id` and `node`), `next_cursor` (null on the last page), the `gaps` of the period, `corrupt_lines` and the warning. `limit` goes from 1 to 5000 (200 by default). A wrong `from`, `to`, `day`, `stream`, `query`, `limit` or `cursor` answers 400 `invalid_argument` with `details.field`; the cursor is opaque, and one that was changed is refused without being repeated. The lines may hold sensitive data: they never go to the log of the service, the audit or an error message.",
  "GET /api/v1/docker/logs/history/{kind}/{ref}/download": "Answers `text/plain; charset=utf-8` as an attachment (`Content-Disposition` with a name of letters, digits, `.`, `_` and `-`), one line per entry: `<ts> [<stream>] [<task>@<node>] <line>`, empty when nothing matches. Takes the filters of `entries` without `limit` and `cursor`. The text is read from the files in pieces as the client takes it and stops when the client goes away. The header `X-SetupVibe-Warning` carries the warning about sensitive data.",
  "GET /api/v1/docker/logs/stream": "Streams `event: line` JSON frames and a final `event: end` when the target stops or vanishes. At most 4 streams may stay open per session (429 `too_many_streams`).",
  "GET /api/v1/docker/stacks": "Lists active Swarm stacks (grouped by `com.docker.stack.namespace`) merged with `managed_stacks` in `service.db`, including source path, SHA-256, deploy timestamp and drift status. Answers 409 `swarm_inactive` outside a Swarm manager.",
  "GET /api/v1/docker/stacks/candidates": "Scans `docker.stackSearchPaths` (depth 3, 5 s budget) for Compose YAML files matching running Swarm services and returns up to 5 ranked candidates per stack.",
  "GET /api/v1/docker/stacks/{name}": "Returns services, networks, configs, secrets, registered source metadata and version history of one stack.",
  "GET /api/v1/docker/stacks/{name}/graph": "Returns nodes (services, networks, volumes, secrets, configs, ports), edges and file-vs-Swarm differences (`ok`, `so-no-arquivo`, `so-no-swarm`, `diferente`).",
  "GET /api/v1/docker/stacks/{name}/source": "Returns `{ path, yaml, sha256, origin }` for a managed stack; refuses unmanaged stacks with 400 and missing files with 404.",
  "PUT /api/v1/docker/stacks/{name}/file": "Validates the YAML (at most 512 KiB) via `docker stack config -c -` in the source directory, checks `baseSha256` (409 `conflict` with `currentSha256` on mismatch) and saves in place with up to 10 previous versions in `versions/`. With `dryRun: true`, validates without writing.",
};

const WRITES = "**Changes this machine.**";

/** Access sentence and security requirement of a rule. */
function access(rule: AuthRule | "first-run"): { text: string; security: Array<Record<string, string[]>> } {
  if (rule === "session-or-key") return { text: "Access: the browser session or the API key (`Authorization: Bearer svk_...`, with the API switched on).", security: [{ cookieAuth: [] }, { bearerAuth: [] }] };
  if (rule === "session") return { text: "Access: the browser session only; the API key is refused.", security: [{ cookieAuth: [] }] };
  if (rule === "first-run") return { text: "Access: public until the account exists; then 409 `already_configured`.", security: [] };
  return { text: "Access: public, no credential.", security: [] };
}

/** Description of an operation: the write warning, the text, the extra and the access. */
function describe(method: string, text: string, rule: AuthRule | "first-run", extra?: string): string {
  const parts = [];
  if (method !== "GET") parts.push(`${WRITES} ${method === "POST" && text.startsWith("Sign") ? "It changes the sessions of this service." : "Confirm what it does before you run it here."}`);
  parts.push(text, ...(extra ? [extra] : []), access(rule).text);
  return parts.join("\n\n");
}

/** A short summary from a long text, when the table has none. */
function shortSummary(text: string): string {
  const head = text.split(/[.:;(]/)[0]!.trim();
  return head.length <= 80 ? head : `${head.slice(0, 77).trimEnd()}...`;
}

/** Routes that create at once, or only plan with `dry_run`. */
const PLANNED_ROUTES = ["/api/v1/ansible/projects/:project/keys/:environment/export", "/api/v1/proxmox/:connection/images/upload", "/api/v1/proxmox/:connection/storages", "/api/v1/proxmox/:connection/access/users", "/api/v1/proxmox/:connection/access/tokens", "/api/v1/docker/secrets", "/api/v1/docker/configs"];

/** Secret-free response examples for routes that declare them. */
const RESPONSE_EXAMPLES: Record<string, unknown> = {
  "GET /api/v1/proxmox/{connection}/pools": { ok: true, data: { connection: "casa", pools: [{ poolid: "producao", comment: "Clientes", vms: 2, containers: 1, storages: 1 }] } },
  "GET /api/v1/proxmox/{connection}/bulk/selection": { ok: true, data: { connection: "casa", plan: { connection: "casa", action: "start", selector: { tags: ["web"] }, parallel: 2, stopOnError: false, timeoutSeconds: null, requiresConfirmCount: false, targets: [{ vmid: 101, name: "web01", type: "vm", node: "pve1", status: "stopped", protection: false, ha: false, startupOrder: 1, path: "/nodes/pve1/qemu/101/status/start", warnings: [] }], excluded: [{ vmid: 102, name: "web02", type: "vm", node: "pve1", status: "running", reason: "already-in-state", detail: "Already running" }], warning: null } } },
  "GET /api/v1/ansible/projects/{project}/galaxy": {"ok":true,"data":{"project":"infra","roles":[],"collections":[{"kind":"collection","name":"community.docker","version":"4.7.0","folder":"/home/ana/.ansible/collections/ansible_collections","path":"/home/ana/.ansible/collections/ansible_collections/community/docker","origin":{"kind":"galaxy","address":"https://galaxy.ansible.com/api/"},"requested":true,"requestedVersion":">=4.7.0,<6.0.0","missing":false,"used":true,"locked":null}],"warnings":[]}},
  "GET /api/v1/ansible/projects/{project}/modules": {"ok":true,"data":{"project":"infra","items":[{"name":"community.general.ufw","collection":"community.general","summary":"Manage firewall with UFW"}],"total":1,"page":1,"perPage":50,"loading":false,"collections":{"read":3,"total":3},"warnings":[]}},
  "GET /api/v1/ansible/projects/{project}/module": {"ok":true,"data":{"project":"infra","name":"ansible.builtin.ping","collection":"ansible.builtin","summary":"Try to connect to host, verify a usable python and return pong on success","options":[{"name":"data","description":[[{"type":"text","text":"Data to return for the ping return value."}]],"type":"str","elements":null,"required":false,"default":"pong","choices":[],"aliases":[],"suboptions":[]}],"returns":[],"examples":"- ansible.builtin.ping:\n"}},
  "GET /api/v1/ansible/projects/{project}/templates": {"ok":true,"data":{"templates":[{"id":"server-check","title":{"en":"General check","pt-BR":"Conferência geral"},"summary":{"en":"Reports disk, memory and services. Changes nothing.","pt-BR":"Mostra disco, memória e serviços. Não muda nada."},"collections":[],"changesAccess":false,"systems":["debian","ubuntu"],"warnings":[]}]}},
  "GET /api/v1/ansible/projects/{project}/template": {"ok":true,"data":{"template":{"id":"server-check","title":{"en":"General check","pt-BR":"Conferência geral"},"summary":{"en":"Reports disk, memory and services. Changes nothing.","pt-BR":"Mostra disco, memória e serviços. Não muda nada."},"collections":[],"changesAccess":false,"systems":["debian","ubuntu"],"warnings":[],"variables":[{"name":"disk_warn_percent","type":"integer","default":80,"required":false,"description":{"en":"Use of a disk, in percent, from which it is a warning.","pt-BR":"Uso de um disco, em porcentagem, a partir do qual ele é um aviso."},"rule":{"en":"From 1 to 100.","pt-BR":"De 1 a 100."}}],"secrets":[],"tasks":[{"play":"General check","name":"Read the disks","when":"always"}]}}},
  "GET /api/v1/ansible/projects/{project}/playbooks": {
    ok: true,
    data: { project: "infra", playbooks: [{ file: "playbooks/site.yml", plays: [{ name: "Configure web", hosts: "web" }], error: null }] },
  },
  "GET /api/v1/ansible/projects/{project}/playbook": {
    ok: true,
    data: { project: "infra", environment: "production", file: "playbooks/site.yml", hosts: ["web-01"], tasks: [{ play: "Configure web", name: "Reload nginx", tags: ["deploy"] }], tags: ["deploy"], warnings: [] },
  },
  "GET /api/v1/ansible/projects/{project}/runs": {
    ok: true,
    data: { runs: [{ id: "run-01", project: "infra", environment: "production", kind: "run", target: "playbooks/site.yml", status: "succeeded", actor: "session", startedAt: "2026-12-28T10:00:00.000Z", finishedAt: "2026-12-28T10:00:12.000Z", exitCode: 0, hosts: { "web-01": { ok: 2, changed: 1, failed: 0, unreachable: 0, skipped: 0, status: "changed" } }, eventsTruncated: false, parentRunId: null }] },
  },
  "GET /api/v1/ansible/runs/{id}": {
    ok: true,
    data: { run: { id: "run-01", project: "infra", environment: "production", kind: "run", target: "playbooks/site.yml", status: "succeeded", actor: "session", startedAt: "2026-12-28T10:00:00.000Z", finishedAt: "2026-12-28T10:00:12.000Z", exitCode: 0, hosts: { "web-01": { ok: 2, changed: 1, failed: 0, unreachable: 0, skipped: 0, status: "changed" } }, events: [{ type: "play_start", play: "Configure web", hosts: ["web"], checkMode: false }], eventsTruncated: false, parentRunId: null } },
  },
};

/** Secret-free request body examples for operations. */
const REQUEST_EXAMPLES: Record<string, Record<string, { summary: string; value: unknown }>> = {
  "POST /api/v1/operations": {
    dockerLogHistoryEnable: { summary: "Plan keeping the log history of a Swarm service for 14 days", value: { command: ["docker", "logs", "history", "enable"], args: ["service", "app_web"], options: { "retention-days": 14 }, dry_run: true } },
    dockerLogHistoryDisable: { summary: "Plan turning the log history of a container off; the saved files stay", value: { command: ["docker", "logs", "history", "disable"], args: ["container", "web-1"], dry_run: true } },
    dockerLogHistoryClear: { summary: "Clear the log history of a source: the name of the source, typed again", value: { command: ["docker", "logs", "history", "clear"], args: ["service", "app_web"], options: { "confirm-name": "app_web" }, confirm: true, plan_id: "01a2c0fb-d8fe-738a-94e4-8f4b2671f7ec" } },
    proxmoxPoolCreate: { summary: "Plan creating a Proxmox resource pool", value: { command: ["proxmox", "pool", "create"], args: ["producao"], options: { connection: "casa", comment: "Clientes" }, dry_run: true } },
    proxmoxTagAdd: { summary: "Plan putting a tag on the guests of a pool", value: { command: ["proxmox", "tag", "add"], args: ["web"], options: { connection: "casa", pool: "producao" }, dry_run: true } },
    proxmoxBulkStart: { summary: "Plan starting every guest with two tags, three at a time", value: { command: ["proxmox", "bulk", "start"], options: { connection: "casa", tag: ["web", "prod"], parallel: 3 }, dry_run: true } },
    proxmoxBulkShutdown: { summary: "Run the shutdown of a group: the count of the plan, typed again", value: { command: ["proxmox", "bulk", "shutdown"], options: { connection: "casa", pool: "producao", "confirm-count": "3" }, confirm: true, plan_id: "00000000-0000-4000-8000-000000000000" } },
    proxmoxNodeGuestsMigrate: { summary: "Plan migrating every guest of a node to another", value: { command: ["proxmox", "node", "guests", "migrate"], args: ["pve1"], options: { connection: "casa", target: "pve2", "max-workers": 2 }, dry_run: true } },
    ansiblePlaybookSyntax: { summary: "Check playbook syntax (read-only, no SSH)", value: { command: ["ansible", "playbook", "syntax"], args: ["playbooks/site.yml"], options: { project: "infra", env: "production" }, dry_run: true } },
    ansiblePlaybookSimulate: { summary: "Plan a playbook simulation (--check --diff)", value: { command: ["ansible", "playbook", "simulate"], args: ["playbooks/site.yml"], options: { project: "infra", env: "production", limit: "web" }, dry_run: true } },
    ansiblePlaybookRun: { summary: "Plan a playbook execution", value: { command: ["ansible", "playbook", "run"], args: ["playbooks/site.yml"], options: { project: "infra", env: "production", tag: ["deploy"], var: ["release=1.2.3"], diff: true }, dry_run: true } },
    ansiblePlaybookRetry: { summary: "Plan retrying failed machines of a previous execution", value: { command: ["ansible", "playbook", "retry"], args: ["run-01"], dry_run: true } },
    ansiblePlaybookCancel: { summary: "Cancel a running Ansible execution (runs even while another operation is active)", value: { command: ["ansible", "playbook", "cancel"], args: ["run-01"], dry_run: true } },
    ansibleAdhoc: { summary: "Plan an ad-hoc module execution", value: { command: ["ansible", "adhoc"], args: ["web"], options: { project: "infra", env: "production", module: "command", args: "uptime" }, dry_run: true } },
    ansibleGalaxyInstall: {"summary":"Plan installing what requirements.yml asks (the run uses the network)","value":{"command":["ansible","galaxy","install"],"options":{"project":"infra"},"dry_run":true}},
    ansibleGalaxyUpgrade: {"summary":"Plan upgrading what requirements.yml asks (the run uses the network)","value":{"command":["ansible","galaxy","upgrade"],"options":{"project":"infra"},"dry_run":true}},
    ansibleGalaxyRemove: {"summary":"Plan removing an installed collection","value":{"command":["ansible","galaxy","remove"],"args":["community.docker"],"options":{"project":"infra","kind":"collection"},"dry_run":true}},
    ansibleLintRun: {"summary":"Check a project with ansible-lint (read-only)","value":{"command":["ansible","lint","run"],"options":{"project":"infra"},"dry_run":true}},
    ansibleLintFix: {"summary":"Plan the automatic correction, with the difference of each file","value":{"command":["ansible","lint","fix"],"options":{"project":"infra","rule":["fqcn"]},"dry_run":true}},
    ansibleTemplateApply: {"summary":"Plan writing the playbook of a template","value":{"command":["ansible","template","apply"],"args":["server-check"],"options":{"project":"infra","env":"production","hosts":"web","var":["disk_warn_percent=70"]},"dry_run":true}},
  },
};

/** One operation object of a declared API route. */
function operation(route: ApiRoute) {
  const path = toOpenPath(route.path);
  const key = `${route.method} ${path}`;
  const parameters: Array<Record<string, unknown>> = [];
  for (const match of route.path.matchAll(/:([A-Za-z_]+)/g)) parameters.push({ name: match[1], in: "path", required: true, schema: { type: "string" } });
  if (route.query) {
    const schema = json(route.query) as { properties?: Record<string, Record<string, unknown>>; required?: string[] };
    for (const [name, property] of Object.entries(schema.properties ?? {})) {
      const { description, ...rest } = property;
      parameters.push({ name, in: "query", required: (schema.required ?? []).includes(name), ...(description ? { description } : {}), schema: rest });
    }
  }
  const success = String(route.success ?? 200);
  const responseExample = RESPONSE_EXAMPLES[key];
  const content = route.raw === "text/event-stream"
    ? { "text/event-stream": { schema: { type: "string", description: "Server-sent events." } } }
    : route.raw === "text/plain"
    ? { "text/plain": { schema: { type: "string", description: "Plain text in UTF-8, one line per entry, sent in pieces." } } }
    : { "application/json": { schema: { type: "object", required: ["ok", "data"], properties: { ok: { const: true }, data: route.data ? json(route.data) : { type: "object", additionalProperties: true } } }, ...(responseExample !== undefined ? { example: responseExample } : {}) } };
  const responses: Record<string, unknown> = { [success]: { description: "Success", content } };
  if (route.method === "POST" && route.path === "/api/v1/operations") responses["202"] = { description: "Run started", content };
  if (route.method === "DELETE" && route.path === "/api/v1/operations/:id") responses["202"] = { description: "Cancel signal sent; process is still stopping", content };
  if (route.method === "POST" && PLANNED_ROUTES.includes(route.path)) responses["200"] = { description: "Plan of a dry run", content };
  Object.assign(responses, errors(401, 403, 429, ...(route.errors ?? [])));
  const requestExamples = REQUEST_EXAMPLES[key];
  return {
    summary: SUMMARIES[key] ?? shortSummary(route.summary),
    description: describe(route.method, route.summary, "session-or-key", MORE[key]),
    tags: [route.tag],
    operationId: operationId(route.method, route.path),
    ...(parameters.length ? { parameters } : {}),
    ...(route.body ? { requestBody: { required: true, content: { "application/json": { schema: json(route.body), ...(requestExamples ? { examples: requestExamples } : {}) } } } } : {}),
    ...(route.binaryBody ? { requestBody: { required: true, content: { "application/octet-stream": { schema: { type: "string", format: "binary" } } } } } : {}),
    responses,
    security: access("session-or-key").security,
    ...(route.method !== "GET" ? { "x-setupvibe-writes": true } : {}),
  };
}

const operationId = (method: string, path: string) => `${method.toLowerCase()}${path.replace(/^\/api\/v1/, "").replace(/[/:.{}-](\w)/g, (_m, c: string) => c.toUpperCase()).replace(/[^A-Za-z0-9]/g, "")}`;

const PIN_SCHEMA = { type: "string", pattern: "^[0-9]{6}$", description: "Exactly 6 digits. On creation and change a weak PIN is refused (400 weak_pin): six equal digits, runs like 123456 or 654321 and common PINs." };
const okData = (data: Record<string, unknown>) => ({ type: "object", required: ["ok", "data"], properties: { ok: { const: true }, data } });
const body = (properties: Record<string, unknown>, required: string[]) => ({ required: true, content: { "application/json": { schema: { type: "object", additionalProperties: false, required, properties } } } });
const emptyBody = { required: false, content: { "application/json": { schema: { type: "object", additionalProperties: false, properties: {} } } } };
const answer = (status: number, description: string, data: Record<string, unknown>) => ({ [String(status)]: { description, content: { "application/json": { schema: okData(data) } } } });
const noContent = { "204": { description: "Done; no body." } };

const PALETTE_SCHEMA = {
  type: "string",
  enum: [...PALETTE_IDS],
  description: "Machine color theme shared by the TUI and the web (tui.palette in settings.json).",
};

const SETTINGS_VIEW = {
  type: "object",
  required: ["apiEnabled", "dockerEnabled", "palette", "docker", "apiKey", "mcpUrl"],
  properties: {
    apiEnabled: { type: "boolean" },
    dockerEnabled: { type: "boolean" },
    palette: PALETTE_SCHEMA,
    docker: { type: "object", properties: { socketAccessible: { type: "boolean" }, hint: { type: "string" } } },
    apiKey: { type: "object", description: "Metadata only: the key itself is shown once, at creation.", properties: { exists: { type: "boolean" }, prefix: { type: "string" }, createdAt: { type: "string", format: "date-time" }, lastUsedAt: { type: ["string", "null"] } } },
    mcpUrl: { type: "object", description: "Only the first characters of the hash.", properties: { enabled: { type: "boolean" }, prefix: { type: ["string", "null"] }, createdAt: { type: ["string", "null"] }, lastUsedAt: { type: ["string", "null"] } } },
    connection: { type: "object", description: "Whether this connection is protected (https, loopback or tailnet), as the settings screen shows it.", properties: { secure: { type: "boolean" }, reason: { type: "string" } } },
  },
};
const MCP_STATUS = { type: "object", required: ["enabled"], properties: { enabled: { type: "boolean" }, prefix: { type: ["string", "null"] }, created_at: { type: ["string", "null"] }, last_used_at: { type: ["string", "null"] } } };

interface ServiceOperation {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  rule: AuthRule | "first-run";
  tag: string;
  summary: string;
  text: string;
  requestBody?: Record<string, unknown>;
  responses: Record<string, unknown>;
}

/** Routes of the service outside the declared API: setup, session, settings, MCP over HTTP, health and this document. */
export const SERVICE_ROUTES: readonly ServiceOperation[] = [
  {
    method: "GET", path: "/api/v1/setup", rule: "none", tag: "auth",
    summary: "Tell whether the first run is still required",
    text: "Answers `required: true` while no account exists, so the web shows the first-run screen.",
    responses: answer(200, "First-run state", { type: "object", required: ["required"], properties: { required: { type: "boolean" } } }),
  },
  {
    method: "POST", path: "/api/v1/setup", rule: "first-run", tag: "auth",
    summary: "Create the account on the first run",
    text: "Creates the account with the setup code printed in the terminal and a 6-digit PIN, sets the two switches and opens a session (400 invalid_pin or weak_pin, 403 invalid_setup_code, 409 already_configured).",
    requestBody: body({ setupCode: { type: "string", description: "The code printed by the service in the terminal." }, pin: PIN_SCHEMA, apiEnabled: { type: "boolean" }, dockerEnabled: { type: "boolean" } }, ["setupCode", "pin", "apiEnabled", "dockerEnabled"]),
    responses: { ...answer(201, "Account created; the session cookie is set", SETTINGS_VIEW), ...errors(400, 403, 409, 415, 429) },
  },
  {
    method: "POST", path: "/api/v1/auth/login", rule: "none", tag: "auth",
    summary: "Sign in with the PIN",
    text: "Sign in with the PIN: 400 invalid_pin (format), 401 invalid_credentials (wrong PIN), 429 too_many_attempts (5 wrong in 15 min from one IP), 423 login_locked (20 wrong PINs in one hour from every IP lock the entry for 15 min; Retry-After and error.retry_after).",
    requestBody: body({ pin: PIN_SCHEMA }, ["pin"]),
    responses: { ...answer(200, "Signed in; the session cookie is set", { type: "object", required: ["expiresAt"], properties: { expiresAt: { type: "string", format: "date-time" } } }), ...errors(400, 401, 409, 415, 423, 429) },
  },
  {
    method: "POST", path: "/api/v1/auth/logout", rule: "session", tag: "auth",
    summary: "Sign out of this session",
    text: "Sign out: ends this session and clears the cookie. Running it here signs this browser out of the web.",
    requestBody: emptyBody,
    responses: { ...noContent, ...errors(401, 403) },
  },
  {
    method: "GET", path: "/api/v1/auth/session", rule: "none", tag: "auth",
    summary: "Read the state of the session",
    text: "State of the session: authenticated, setupRequired and the two permissions.",
    responses: answer(200, "Session state", { type: "object", required: ["authenticated", "setupRequired", "apiEnabled", "dockerEnabled"], properties: { authenticated: { type: "boolean" }, setupRequired: { type: "boolean" }, apiEnabled: { type: "boolean" }, dockerEnabled: { type: "boolean" } } }),
  },
  {
    method: "GET", path: "/api/v1/settings", rule: "session", tag: "settings",
    summary: "Read the settings of the service",
    text: "The two switches, the machine color theme (`palette`), the Docker socket access and the metadata of the API key and of the MCP URL, never a secret.",
    responses: { ...answer(200, "Settings", SETTINGS_VIEW), ...errors(401, 403) },
  },
  {
    method: "PATCH", path: "/api/v1/settings", rule: "session", tag: "settings",
    summary: "Change service settings and the color theme",
    text: "Changes `apiEnabled`, `dockerEnabled` and `palette` (saved to `tui.palette` in settings.json); each change goes to the audit. Turning the API off makes every API key call answer 403 api_disabled.",
    requestBody: body({ apiEnabled: { type: "boolean" }, dockerEnabled: { type: "boolean" }, palette: PALETTE_SCHEMA }, []),
    responses: { ...answer(200, "Settings after the change", SETTINGS_VIEW), ...errors(400, 401, 403, 415) },
  },
  {
    method: "POST", path: "/api/v1/settings/pin", rule: "session", tag: "settings",
    summary: "Change the PIN",
    text: "Change the PIN with the current one: 400 invalid_pin or weak_pin, 403 invalid_current_pin (counted in both limits), 423 login_locked, 429 too_many_attempts. Every other session ends.",
    requestBody: body({ currentPin: PIN_SCHEMA, newPin: PIN_SCHEMA }, ["currentPin", "newPin"]),
    responses: { ...answer(200, "PIN changed", { type: "object", required: ["sessionsRevoked"], properties: { sessionsRevoked: { type: "integer" } } }), ...errors(400, 401, 403, 415, 423, 429) },
  },
  {
    method: "POST", path: "/api/v1/settings/api-key", rule: "session", tag: "settings",
    summary: "Create the API key (shown once)",
    text: "Creates a new API key `svk_...` and invalidates the previous one. The key is in this answer only; keep it in a safe place.",
    requestBody: emptyBody,
    responses: { ...answer(201, "Key created", { type: "object", required: ["key", "prefix", "createdAt"], properties: { key: { type: "string", description: "The whole key, shown only here." }, prefix: { type: "string" }, createdAt: { type: "string", format: "date-time" } } }), ...errors(401, 403, 415) },
  },
  {
    method: "DELETE", path: "/api/v1/settings/api-key", rule: "session", tag: "settings",
    summary: "Revoke the API key",
    text: "Revokes the API key; scripts that use it stop at once. Idempotent.",
    responses: { ...noContent, ...errors(401, 403) },
  },
  {
    method: "GET", path: "/api/v1/settings/mcp-url", rule: "session", tag: "settings",
    summary: "Read the state of the MCP URL",
    text: "Whether the URL of the MCP over HTTP exists, with the first characters of the hash and the dates, never the hash.",
    responses: { ...answer(200, "State of the MCP URL", MCP_STATUS), ...errors(401, 403) },
  },
  {
    method: "POST", path: "/api/v1/settings/mcp-url", rule: "session", tag: "settings",
    summary: "Create or replace the MCP URL (shown once)",
    text: "Generates the URL of the MCP over HTTP and invalidates the previous one. The whole URL is in this answer only.",
    requestBody: emptyBody,
    responses: { ...answer(201, "URL created", { ...MCP_STATUS, required: ["enabled", "url"], properties: { ...MCP_STATUS.properties, url: { type: "string", description: "The whole URL, shown only here." } } }), ...errors(401, 403, 415) },
  },
  {
    method: "DELETE", path: "/api/v1/settings/mcp-url", rule: "session", tag: "settings",
    summary: "Revoke the MCP URL",
    text: "Revokes the URL of the MCP over HTTP; agents that use it stop at once. Idempotent.",
    responses: { ...noContent, ...errors(401, 403) },
  },
  {
    method: "POST", path: "/mcp/{hash}", rule: "none", tag: "mcp",
    summary: "Call the MCP server over HTTP (JSON-RPC)",
    text: "JSON-RPC 2.0 of the Model Context Protocol (initialize, tools/list, tools/call). The secret hash in the path is the credential: it is shown only when the URL is created in the settings, so this screen cannot try it. Other methods answer 405; a wrong hash answers 404. A `tools/call` of a tool that changes the machine goes through the same plan and confirmation as the operations.",
    requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["jsonrpc", "method"], properties: { jsonrpc: { const: "2.0" }, id: { type: ["string", "integer"] }, method: { type: "string" }, params: { type: "object" } } } } } },
    responses: { "200": { description: "JSON-RPC answer", content: { "application/json": { schema: { type: "object", additionalProperties: true } } } }, ...errors(400, 404, 405, 413, 415, 429) },
  },
  {
    method: "GET", path: "/healthz", rule: "none", tag: "service",
    summary: "Check that the service answers",
    text: "Answers `status: ok` once the service is ready (503 starting before), without version, edition or host name.",
    responses: { ...answer(200, "Ready", { type: "object", required: ["status"], properties: { status: { const: "ok" } } }), ...errors(503) },
  },
  {
    method: "GET", path: "/api/v1/openapi.json", rule: "session-or-key", tag: "service",
    summary: "Read this OpenAPI document",
    text: "This OpenAPI 3.1 document, built from the routes of the edition that runs. `setupvibe <edition> service openapi` prints the same document without the service.",
    responses: { "200": { description: "OpenAPI document (raw JSON, outside the envelope)", content: { "application/json": { schema: { type: "object", required: ["openapi", "info", "paths"], additionalProperties: true } } } }, ...errors(401, 403, 429) },
  },
];

function serviceOperation(route: ServiceOperation) {
  const parameters = [...route.path.matchAll(/\{([A-Za-z_]+)\}/g)].map((match) => ({ name: match[1], in: "path", required: true, schema: { type: "string" }, description: "The secret hash of the URL, shown once when it is created." }));
  return {
    summary: route.summary,
    description: describe(route.method, route.text, route.rule),
    tags: [route.tag],
    operationId: operationId(route.method, route.path),
    ...(parameters.length ? { parameters } : {}),
    ...(route.requestBody ? { requestBody: route.requestBody } : {}),
    responses: route.responses,
    security: access(route.rule).security,
    ...(route.method !== "GET" ? { "x-setupvibe-writes": true } : {}),
  };
}

const INFO_DESCRIPTION = (edition: EditionId) => [
  `HTTP API of the SetupVibe service for the **${edition}** edition. Every answer of the API uses the envelope \`{ "ok": true, "data": ... }\` or \`{ "ok": false, "error": { "code", "message" } }\`.`,
  "**Authentication.** In the web the calls go with the session of the browser (cookie `setupvibe_session`, SameSite=Strict; the service checks Origin and Sec-Fetch-Site on every change). Scripts use the API key: `Authorization: Bearer svk_...`, created in Settings and accepted only while the API switch is on. The settings, the PIN, the API key and the MCP URL take only the browser session.",
  "**Changes.** Operations marked *Changes this machine* (`x-setupvibe-writes`) really change this machine. The API changes the machine only through `POST /api/v1/operations`: a SetupVibe command of the closed catalog, planned first and run only with the confirmation of the plan; sudo and user passwords never stay anywhere.",
  "**Live data.** The WebSocket `/api/v1/live` (send `{\"type\":\"subscribe\",\"topics\":[\"stats\",\"docker\",\"operations\",\"overview\"]}`) and the server-sent events of `/api/v1/events` carry the live topics.",
].join("\n\n");

/** OpenAPI document of the declared routes of an edition, plus the routes of the service and any other API route of the router. */
export function buildOpenApi(routes: ApiRoute[], edition: EditionId, router?: Router) {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const route of routes) (paths[toOpenPath(route.path)] ??= {})[route.method.toLowerCase()] = operation(route);
  for (const route of SERVICE_ROUTES) (paths[route.path] ??= {})[route.method.toLowerCase()] ??= serviceOperation(route);
  // A route another spec registers later still shows up, with a generic answer, until it gets its own entry above.
  for (const route of router?.routes() ?? []) {
    if (route.method === "WS" || !route.path.startsWith("/api/v1/") || route.path.startsWith("/api/v1/test/")) continue;
    const path = toOpenPath(route.path);
    const method = route.method.toLowerCase();
    if (paths[path]?.[method]) continue;
    (paths[path] ??= {})[method] = serviceOperation({ method: route.method as ServiceOperation["method"], path, rule: route.auth as AuthRule, tag: "service", summary: "Route of the service", text: "Route of the service without its own description yet.", responses: { "200": { description: "Success", content: { "application/json": { schema: okData({ type: "object", additionalProperties: true }) } } }, ...errors(401, 403) } });
  }
  const used = new Set(Object.values(paths).flatMap((item) => Object.values(item).map((op) => (op as { tags: string[] }).tags[0])));
  return {
    openapi: "3.1.0",
    info: {
      title: "SetupVibe service API",
      version: manifest.version,
      description: INFO_DESCRIPTION(edition),
      license: { name: "GPL-3.0", identifier: "GPL-3.0-only" },
    },
    servers: [{ url: "/", description: "This service, on the address the browser used" }],
    tags: TAGS.filter((tag) => used.has(tag.name)),
    paths,
    components: {
      schemas: { Error: errorSchema },
      securitySchemes: {
        cookieAuth: { type: "apiKey", in: "cookie", name: "setupvibe_session", description: "Session of the browser, set by the sign-in with the PIN. In the API screen of the web it goes by itself." },
        bearerAuth: { type: "http", scheme: "bearer", description: "API key svk_..., created in the settings of the service; accepted only while the API switch is on." },
      },
    },
  };
}

/** The document of an edition without a running service (`service openapi`, spec 0050). */
export function openApiDocument(edition: EditionId) {
  return buildOpenApi(editionRoutes(edition), edition);
}

/** Entry routes of spec 0039 (setup, sign-in, session state and PIN change), as path items: the account has a 6-digit PIN and no username. */
export const PIN_ROUTES: Record<string, Record<string, unknown>> = Object.fromEntries(
  ["/api/v1/setup", "/api/v1/auth/login", "/api/v1/auth/session", "/api/v1/settings/pin"].map((path) => [
    path,
    Object.fromEntries(SERVICE_ROUTES.filter((route) => route.path === path).map((route) => [route.method.toLowerCase(), serviceOperation(route)])),
  ]),
);
