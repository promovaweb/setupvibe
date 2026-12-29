/**
 * Parity table between the TUI and the web (spec 0034, FR-016, NFR-001 and
 * NFR-005), kept as data.
 *
 * Each row is one screen of the TUI (or one global feature: Home, edition
 * picker, help, language and theme) with its web module, the editions that
 * have it, the data it shows and its actions. An action names the command it
 * runs (`command`, the words of the command path after the edition) or the
 * route of the API it calls (`route`). Actions with `operation: true` are the
 * ones the web asks through `POST /api/v1/operations` (spec 0031): that set
 * is the closed list `webCommandAllowed` checks, so a stolen session or a bug
 * in the web cannot run `self uninstall`, `skill install` or anything else
 * outside the table.
 *
 * `shared/tests/parity.test.ts` fails when a screen of `availableScreens()`
 * has no row, a module row has no screen, or an action points at a command
 * missing from the registry of the edition. A row with `owner` belongs to
 * another spec (the Service module of spec 0033): its screen is checked once
 * that spec registers it.
 */
import type { EditionId } from "./core/app/edition.ts";

/** Editions with the web and the parity: the four editions with the service. */
export const PARITY_EDITIONS: readonly EditionId[] = Object.freeze(["remote", "server", "linux", "omarchy"]);

export interface ParityAction {
  /** Short name of the action, as the web and the TUI show it. */
  label: string;
  /** TUI key that runs it, when there is one. */
  key?: string;
  /** Command path after the edition, such as ["docker", "container", "stop"]. */
  command?: string[];
  /** Options the command always takes when the web runs it (["--url-only"]). */
  required?: string[];
  /** Route of the API that serves the action when it is not a command. */
  route?: string;
  /** True when the web asks for it through POST /api/v1/operations. */
  operation?: boolean;
  /** True when the action changes the machine (plan, confirmation, progress and result). */
  changes: boolean;
  /** Only on these editions (the login of the Remote edition, for example). */
  editions?: readonly EditionId[];
  /** Terminal only: the web shows the command with Copy (DEC-004). */
  terminalOnly?: boolean;
}

export interface ParityRow {
  /** Id of the TUI screen (availableScreens) or of the global feature. */
  tui: string;
  /** `module` for a screen of availableScreens, `global` for Home, picker, help, language and theme. */
  kind: "module" | "global";
  /** Route of the web module. */
  web: string;
  editions: readonly EditionId[];
  data: readonly string[];
  actions: readonly ParityAction[];
  /** Spec that delivers the row, when it is not spec 0034. */
  owner?: string;
}

const ALL = PARITY_EDITIONS;
const op = (label: string, key: string | undefined, command: string[], extra: Partial<ParityAction> = {}): ParityAction => ({ label, ...(key ? { key } : {}), command, operation: true, changes: true, ...extra });
const read = (label: string, key: string | undefined, route: string): ParityAction => ({ label, ...(key ? { key } : {}), route, changes: false });

/** Where a command of `ansible` is outside the CLI, or why it is not there. */
interface AnsibleSurface {
  /** Words after `ansible`. */
  command: string;
  label: string;
  /** Key in the Ansible screen of the TUI, in the part where the command is. */
  key?: string;
  /** Route of the API, `operation` for the ones of the catalog, or null for what only a terminal does. */
  web: string | null;
  /** `<tool> <resource> [action]`. */
  mcp?: string;
  /** Why the MCP does not have it. */
  mcpReason?: string;
  required?: string[];
  /** False when it only reads. */
  changes?: boolean;
}

const YES = ["--yes"];
const NO_KEY = "The key opens every secret of the environment, so an agent never handles it: a person does it in the CLI, in the TUI or in the web interface.";
const ANSIBLE_READ = "GET /api/v1/ansible/projects";

/**
 * Every command of `ansible` for people (spec 0109, AC-023). The row of the
 * parity table and `ansibleSurfaces` come from here. `key client` is out: only
 * Ansible calls it, to receive a key.
 */
export const ANSIBLE_SURFACES: readonly AnsibleSurface[] = Object.freeze([
  { command: "project list", label: "projects", web: ANSIBLE_READ, mcp: "ansible_projects projects", changes: false },
  { command: "project show", label: "one project", key: "enter", web: `${ANSIBLE_READ}/:project`, mcp: "ansible_projects project", changes: false },
  { command: "project add", label: "register project", key: "n", web: "operation", mcp: "ansible_action project add", required: YES },
  { command: "project init", label: "create project", key: "i", web: "operation", mcp: "ansible_action project init", required: YES },
  { command: "project remove", label: "remove project", key: "d", web: "operation", mcpReason: "It forgets the project with the dates of its keys: a person does it in the CLI, in the TUI or in the web interface.", required: YES },
  { command: "inventory show", label: "inventory", web: `${ANSIBLE_READ}/:project/inventory`, mcp: "ansible_projects inventory", changes: false },
  { command: "host show", label: "one machine", web: `${ANSIBLE_READ}/:project/host`, mcp: "ansible_projects host", changes: false },
  { command: "host add", label: "add machine", key: "n", web: "operation", mcp: "ansible_action host add", required: YES },
  { command: "host set", label: "change machine", key: "e", web: "operation", mcp: "ansible_action host set", required: YES },
  { command: "host remove", label: "remove machine", key: "d", web: "operation", mcp: "ansible_action host remove", required: YES },
  { command: "group add", label: "add group", key: "g", web: "operation", mcp: "ansible_action group add", required: YES },
  { command: "group remove", label: "remove group", key: "d", web: "operation", mcp: "ansible_action group remove", required: YES },
  { command: "var set", label: "set variable", key: "v", web: "operation", mcp: "ansible_action variable set", required: YES },
  { command: "var remove", label: "remove variable", key: "x", web: "operation", mcp: "ansible_action variable remove", required: YES },
  { command: "secret list", label: "secrets", web: `${ANSIBLE_READ}/:project/secrets`, mcp: "ansible_projects secrets", changes: false },
  { command: "secret show", label: "show the value of a secret", web: null, mcpReason: "An agent never sees the value of a secret: a person shows it in a terminal.", changes: false },
  { command: "secret set", label: "set the value of a secret", key: "n", web: "PUT /api/v1/ansible/projects/:project/secrets/:name", mcpReason: "The value would go through the agent: a person sets it in the CLI, in the TUI or in the web interface. An agent can generate a missing one." },
  { command: "secret generate", label: "generate secret", key: "g", web: "operation", mcp: "ansible_action secret generate", required: YES },
  { command: "secret remove", label: "remove secret", key: "d", web: "operation", mcpReason: "The value is lost: a person removes it in the CLI, in the TUI or in the web interface.", required: YES },
  { command: "secret scan", label: "find open secrets", web: `${ANSIBLE_READ}/:project/secrets/scan`, mcp: "ansible_projects secret_scan", changes: false },
  { command: "secret protect", label: "encrypt an open secret", key: "p", web: "operation", mcp: "ansible_action secret protect", required: YES },
  { command: "ping", label: "test connection", key: "t", web: "operation", mcp: "ansible_action connection ping", changes: false },
  { command: "facts", label: "facts of a machine", key: "f", web: "operation", mcp: "ansible_action connection facts", changes: false },
  { command: "doctor", label: "diagnosis", web: `${ANSIBLE_READ}/:project/doctor`, mcp: "ansible_projects doctor", changes: false },
  { command: "key list", label: "keys", web: `${ANSIBLE_READ}/:project/keys`, mcp: "ansible_projects keys", changes: false },
  { command: "key set", label: "save key", key: "r", web: "PUT /api/v1/ansible/projects/:project/keys/:environment", mcpReason: NO_KEY },
  { command: "key generate", label: "generate key", key: "g", web: "operation", mcpReason: NO_KEY, required: YES },
  // The name of the environment comes from the request, in --confirm-name.
  { command: "key rotate", label: "change key", key: "t", web: "operation", mcpReason: NO_KEY },
  { command: "key export", label: "export key", key: "s", web: "POST /api/v1/ansible/projects/:project/keys/:environment/export", mcpReason: NO_KEY },
  { command: "key import", label: "import key", key: "i", web: "POST /api/v1/ansible/projects/:project/keys/:environment/import", mcpReason: NO_KEY },
  { command: "key remove", label: "remove key", key: "d", web: "operation", mcpReason: NO_KEY },
  { command: "playbook list", label: "playbooks", web: `${ANSIBLE_READ}/:project/playbooks`, mcp: "ansible_projects playbooks", changes: false },
  { command: "playbook show", label: "one playbook", key: "enter", web: `${ANSIBLE_READ}/:project/playbook`, mcp: "ansible_projects playbook", changes: false },
  { command: "playbook syntax", label: "check syntax", key: "v", web: "operation", mcp: "ansible_action playbook syntax", changes: false },
  { command: "playbook simulate", label: "simulate playbook", key: "s", web: "operation", mcp: "ansible_action playbook simulate", required: YES },
  { command: "playbook run", label: "run playbook", key: "r", web: "operation", mcp: "ansible_action playbook run", required: YES },
  { command: "playbook retry", label: "retry failed machines", key: "r", web: "operation", mcp: "ansible_action playbook retry", required: YES },
  { command: "playbook cancel", label: "cancel execution", key: "c", web: "operation", mcp: "ansible_action playbook cancel" },
  { command: "adhoc", label: "ad-hoc command", key: "a", web: "operation", mcp: "ansible_action adhoc run", required: YES },
  { command: "history list", label: "history", web: `${ANSIBLE_READ}/:project/runs`, mcp: "ansible_projects runs", changes: false },
  { command: "history show", label: "one execution", key: "enter", web: "GET /api/v1/ansible/runs/:id", mcp: "ansible_projects run", changes: false },
  // Spec 0113: the API and the MCP come first; the screens of the TUI and of the web are of the same spec.
  { command: "galaxy list", label: "roles and collections", web: `${ANSIBLE_READ}/:project/galaxy`, mcp: "ansible_projects galaxy", changes: false },
  { command: "galaxy install", label: "install what is asked", key: "i", web: "operation", mcp: "ansible_action galaxy install", required: YES },
  { command: "galaxy upgrade", label: "upgrade what is asked", key: "a", web: "operation", mcp: "ansible_action galaxy upgrade", required: YES },
  { command: "galaxy remove", label: "remove role or collection", key: "d", web: "operation", mcp: "ansible_action galaxy remove", required: YES },
  { command: "module list", label: "modules", web: `${ANSIBLE_READ}/:project/modules`, mcp: "ansible_projects modules", changes: false },
  { command: "module show", label: "one module", key: "enter", web: `${ANSIBLE_READ}/:project/module`, mcp: "ansible_projects module", changes: false },
  { command: "lint run", label: "check project", key: "v", web: "operation", mcp: "ansible_action lint run", changes: false },
  { command: "lint fix", label: "correct project", key: "f", web: "operation", mcp: "ansible_action lint fix", required: YES },
  { command: "template list", label: "templates", web: `${ANSIBLE_READ}/:project/templates`, mcp: "ansible_projects templates", changes: false },
  { command: "template show", label: "one template", key: "enter", web: `${ANSIBLE_READ}/:project/template`, mcp: "ansible_projects template", changes: false },
  { command: "template apply", label: "apply template", key: "a", web: "operation", mcp: "ansible_action template apply", required: YES },
]);

/** The actions of the Ansible module, from the table above. */
const ansibleActions = (): ParityAction[] => ANSIBLE_SURFACES.map(({ command, label, key, web, required, changes = true }) => {
  const path = ["ansible", ...command.split(" ")];
  if (web === null) return { label, command: path, changes, terminalOnly: true };
  return web === "operation" ? op(label, key, path, { changes, ...(required ? { required } : {}) }) : { label, ...(key ? { key } : {}), command: path, route: web, changes };
});

/** Where a command of the one Tailscale credential is outside the CLI, or why it is not there (spec 0117, DEC-008 to DEC-010). */
interface TailscaleNetworkSurface {
  /** Words after `tailscale`. */
  command: string;
  label: string;
  /** View of the Tailscale module of the TUI and the web: Credential, This machine or Network. */
  view: "credential" | "this machine" | "network";
  /** Key of the TUI in that view (DEC-010); none when the view itself is the read. */
  key?: string;
  /** Route of the API, or `operation` for the ones of the catalog. */
  web: string;
  /** `<tool> <resource|action>`. */
  mcp?: string;
  /** Why the MCP does not have it (DEC-008 and DEC-009). */
  mcpReason?: string;
  required?: string[];
  /** False when it only reads. */
  changes?: boolean;
  /** Only a terminal shows its result: the web, the TUI and the MCP show the command to copy (DEC-008). */
  terminalOnly?: boolean;
}

const TS_READ = "GET /api/v1/tailscale";
/** Why an agent leaves the changes of the tailnet to a person (spec 0117, DEC-009). */
const TS_PERSON = "DEC-009: it may cut the access of the tailnet or hand the network to the context of an agent, so a person does it in the CLI, in the TUI or in the web interface.";

/**
 * Every command of the one Tailscale credential (spec 0117) and its place in
 * the TUI, the web and the MCP. The actions of the Tailscale row and
 * `tailscaleNetworkSurfaces` come from here. The web enters with `--after 5`,
 * so the answer arrives before the tailnet connection drops; the result is
 * read from `GET /api/v1/tailscale/enroll`.
 */
export const TAILSCALE_NETWORK_SURFACES: readonly TailscaleNetworkSurface[] = Object.freeze([
  { command: "credential show", label: "credential", view: "credential", web: `${TS_READ}/credential`, mcp: "tailscale_network credential", changes: false },
  { command: "credential connect", label: "connect credential", view: "credential", key: "C", web: "POST /api/v1/tailscale/credential", mcpReason: "DEC-009: an agent never receives the credential, which gives the whole tailnet: a person pastes it in the CLI, in the TUI or in the web interface." },
  { command: "credential remove", label: "remove credential", view: "credential", key: "X", web: "operation", mcpReason: TS_PERSON, required: YES },
  { command: "network prepare", label: "prepare the tag", view: "network", key: "t", web: "operation", mcpReason: `${TS_PERSON} The plan, with the difference, is read with tailscale_network policy.`, required: YES },
  { command: "enroll", label: "enter with the credential", view: "this machine", key: "e", web: "operation", mcpReason: TS_PERSON, required: ["--yes", "--after", "5"] },
  { command: "key create", label: "key for a new server", view: "network", key: "N", web: `${TS_READ}/network/key`, mcpReason: "DEC-008: the entry key only leaves through tailscale key create --reveal, in a terminal; tailscale_network key shows that command.", terminalOnly: true },
  { command: "devices", label: "machines of the tailnet", view: "network", web: `${TS_READ}/network`, mcp: "tailscale_network devices", changes: false },
  { command: "device show", label: "one machine", view: "network", key: "enter", web: `${TS_READ}/network/devices/:id`, mcp: "tailscale_network device", changes: false },
  { command: "device approve", label: "approve machine", view: "network", key: "A", web: "operation", mcp: "tailscale_network_action approve", required: YES },
  { command: "device expiry", label: "key expiry", view: "network", key: "V", web: "operation", mcpReason: TS_PERSON, required: YES },
  { command: "device remove", label: "remove machine", view: "network", key: "R", web: "operation", mcpReason: TS_PERSON, required: YES },
]);

/** The actions of the Tailscale row for the one credential, from the table above. */
const tailscaleNetworkActions = (): ParityAction[] => [
  ...TAILSCALE_NETWORK_SURFACES.map(({ command, label, key, web, required, changes = true, terminalOnly }) => {
    const path = ["tailscale", ...command.split(" ")];
    if (web === "operation") return op(label, key, path, { changes, ...(required ? { required } : {}) });
    return { label, ...(key ? { key } : {}), command: path, route: web, changes, ...(terminalOnly ? { terminalOnly } : {}) };
  }),
  read("result of the entry", undefined, `${TS_READ}/enroll`),
];

/** Where a command of managed SSH machines is outside the CLI, or why it is not there (spec 0118, DEC-008 to DEC-010). */
interface MachineSurface {
  /** Words after `machines`. */
  command: string;
  label: string;
  /** View of the Machines module of the TUI and the web: List or Keys. */
  view: "list" | "keys";
  /** Key of the TUI in that view (DEC-010). */
  key?: string;
  /** Route of the API, `operation` for the ones of the catalog, or null for terminal-only commands. */
  web: string | null;
  /** `<tool> <resource|action>`. */
  mcp?: string;
  /** Why the MCP does not have it (DEC-008 and DEC-009). */
  mcpReason?: string;
  required?: string[];
  /** False when it only reads. */
  changes?: boolean;
  /** Only a terminal runs it: the web shows the command to copy (DEC-009). */
  terminalOnly?: boolean;
  /** Why the web has no place for a terminal-only command, when it is not the SSH key passphrase. */
  webReason?: string;
}

/** Why the web and the MCP open no terminal and run no free command (spec 0119, DEC-008 and DEC-009). */
const NO_WEB_TERMINAL = "DEC-009 (spec 0119): the web has no terminal and no free command; the machine page shows the CLI command to copy.";
const NO_MCP_TERMINAL = "DEC-008 (spec 0119): a terminal does not fit the MCP, and a free command would hand root on the machine to the agent; a person runs it in the CLI or in the TUI.";
const NO_MCP_ACTION = (why: string) => `DEC-008 (spec 0119): ${why}, so a person does it in the CLI, in the TUI or in the web interface.`;

const MACHINES_READ = "GET /api/v1/machines";
const MACHINES_PERSON = "DEC-008: changing managed hosts, host trust, SSH keys or target addresses alters who connects where, so a person does it in the CLI, in the TUI or in the web interface.";

/**
 * Every command of managed SSH machines (spec 0118) and its place in the TUI,
 * the web and the MCP. The Machines parity row and `machinesSurfaces` come
 * from here.
 */
export const MACHINES_SURFACES: readonly MachineSurface[] = Object.freeze([
  { command: "list", label: "machines", view: "list", web: MACHINES_READ, mcp: "machines list", changes: false },
  { command: "show", label: "machine detail", view: "list", key: "enter", web: `${MACHINES_READ}/:name`, mcp: "machines show", changes: false },
  { command: "add", label: "add machine", view: "list", key: "n", web: "operation", mcpReason: MACHINES_PERSON },
  { command: "edit", label: "edit machine", view: "list", key: "e", web: "operation", mcpReason: MACHINES_PERSON },
  { command: "remove", label: "remove machine", view: "list", key: "R", web: "operation", mcpReason: MACHINES_PERSON },
  { command: "import", label: "import machines", view: "list", key: "i", web: "operation", mcpReason: MACHINES_PERSON, required: YES },
  { command: "trust", label: "trust host identity", view: "list", key: "c", web: "operation", mcpReason: MACHINES_PERSON },
  { command: "status", label: "read machine status", view: "list", key: "u", web: "operation", mcp: "machines_action status", changes: false },
  { command: "keys list", label: "local SSH keys", view: "keys", web: `${MACHINES_READ}/keys`, mcp: "machines keys", changes: false },
  { command: "keys create", label: "create SSH key", view: "keys", key: "n", web: null, mcpReason: "DEC-009: ssh-keygen asks for the passphrase in a terminal and never passes it through SetupVibe, so a new key is created only in the CLI or in the TUI.", terminalOnly: true },
  { command: "keys install", label: "install SSH key", view: "list", key: "k", web: "operation", mcpReason: MACHINES_PERSON, required: YES },
  { command: "keys remove", label: "remove SSH key", view: "keys", key: "X", web: "operation", mcpReason: MACHINES_PERSON },
  { command: "tailscale install", label: "install Tailscale", view: "list", key: "t", web: "operation", mcp: "machines_action tailscale-install", required: YES },
  { command: "tailscale use-address", label: "use tailnet address", view: "list", key: "w", web: "operation", mcpReason: MACHINES_PERSON, required: YES },
  // Spec 0119: the daily actions, with the TUI keys of its DEC-010.
  { command: "ssh", label: "open terminal", view: "list", key: "s", web: null, terminalOnly: true, webReason: NO_WEB_TERMINAL, mcpReason: NO_MCP_TERMINAL },
  { command: "run", label: "run command", view: "list", key: "x", web: null, terminalOnly: true, webReason: NO_WEB_TERMINAL, mcpReason: NO_MCP_TERMINAL },
  { command: "update", label: "update packages", view: "list", key: "U", web: "operation", mcp: "machines_action update", required: YES },
  { command: "reboot", label: "reboot machine", view: "list", key: "B", web: "operation", mcpReason: NO_MCP_ACTION("a reboot takes the services of the machine down") },
  { command: "remote-init", label: "install SetupVibe remote", view: "list", key: "I", web: "operation", mcpReason: NO_MCP_ACTION("remote init creates accounts and installs programs"), required: YES },
  { command: "ansible-inventory", label: "generate Ansible inventory", view: "list", key: "G", web: "operation", mcpReason: NO_MCP_ACTION("the inventory writes files of a project that may be in a shared Git repository"), required: YES },
  { command: "runs", label: "action history", view: "list", key: "h", web: `${MACHINES_READ}/runs`, mcp: "machines view runs", changes: false },
]);

/** The actions of the Machines module, from the table above. */
const machinesActions = (): ParityAction[] => [
  ...MACHINES_SURFACES.map(({ command, label, key, web, required, changes = true, terminalOnly }) => {
    const path = ["machines", ...command.split(" ")];
    if (web === null) return { label, ...(key ? { key } : {}), command: path, changes, terminalOnly: true };
    if (web === "operation") return op(label, key, path, { changes, ...(required ? { required } : {}) });
    return { label, ...(key ? { key } : {}), command: path, route: web, changes, ...(terminalOnly ? { terminalOnly } : {}) };
  }),
  read("last saved status", undefined, `${MACHINES_READ}/:name/status`),
  read("import preview", undefined, `${MACHINES_READ}/import/:source`),
  read("action history of one machine", undefined, `${MACHINES_READ}/:name/runs`),
];

/** Where a command of the groups of Proxmox is outside the CLI, or why it is not there (spec 0108). */
interface GroupSurface {
  /** Words after `proxmox`. */
  command: string;
  /** Key of the TUI, in the panel of the groups, in the list of guests or in the screen of the node. */
  key: string;
  label: string;
  /** Route of the API, or `operation` for the ones of the catalog. */
  web: string;
  /** `<tool> <resource> [action]`. */
  mcp?: string;
  /** Why the MCP does not have it. */
  mcpReason?: string;
}

/** Where a command of the Swarm resources is outside the CLI (spec 0114, FR-008, FR-009, DEC-009). */
interface SwarmSurface {
  /** Words after `docker`. */
  command: string;
  /** Key of the TUI, in the tab of the resource (DEC-009). */
  key: string;
  label: string;
  /** Route of the API, or `operation` for the ones of the catalog. */
  web: string;
  /** `<tool> <resource> [action]`. */
  mcp?: string;
  /** Why the MCP does not have it (DEC-007). */
  mcpReason?: string;
}

const DOCKER_READ = "GET /api/v1/docker";
/** Why the MCP leaves a change of the cluster to a person (spec 0114, DEC-007). */
const SWARM_PERSON = "It changes where the services run or who manages the Swarm, and an agent cannot undo it safely: a person does it in the CLI, in the TUI or in the web interface.";
const SWARM_SECRET_PERSON = "A secret is a value an agent must not hold: a person creates or removes it in the CLI, in the TUI or in the web interface.";

/**
 * Every command of the Swarm resources of spec 0114 and its place in the TUI,
 * the web and the MCP. The rows of the parity table and `swarmSurfaces` come
 * from here.
 */
export const SWARM_SURFACES: readonly SwarmSurface[] = Object.freeze([
  { command: "nodes", key: "tab", label: "swarm nodes", web: `${DOCKER_READ}/nodes`, mcp: "docker_swarm nodes" },
  { command: "node show", key: "enter", label: "swarm node detail", web: `${DOCKER_READ}/nodes/:id`, mcp: "docker_swarm node" },
  { command: "node availability", key: "a", label: "node availability", web: "operation", mcp: "docker_swarm_action node availability active" },
  { command: "node promote", key: "p", label: "promote node", web: "operation", mcpReason: SWARM_PERSON },
  { command: "node demote", key: "D", label: "demote node", web: "operation", mcpReason: SWARM_PERSON },
  { command: "node label add", key: "e", label: "add node label", web: "operation", mcp: "docker_swarm_action node label_add" },
  { command: "node label remove", key: "e", label: "remove node label", web: "operation", mcp: "docker_swarm_action node label_remove" },
  { command: "node remove", key: "x", label: "remove node", web: "operation", mcpReason: SWARM_PERSON },
  { command: "swarm join", key: "J", label: "join a node", web: `${DOCKER_READ}/swarm/join/:role`, mcp: "docker_swarm join" },
  { command: "swarm rotate", key: "r", label: "rotate join token", web: "operation", mcpReason: "A new token cuts every pending join of that role: a person rotates it in the CLI, in the TUI or in the web interface." },
  { command: "network show", key: "enter", label: "network detail", web: `${DOCKER_READ}/networks/:id`, mcp: "docker_swarm network" },
  { command: "network create", key: "n", label: "create network", web: "operation", mcp: "docker_swarm_action network create" },
  { command: "volume show", key: "enter", label: "volume detail", web: `${DOCKER_READ}/volumes/:name`, mcp: "docker_swarm volume" },
  { command: "volume create", key: "n", label: "create volume", web: "operation", mcp: "docker_swarm_action volume create" },
  { command: "secrets", key: "tab", label: "swarm secrets", web: `${DOCKER_READ}/secrets`, mcp: "docker_swarm secrets" },
  { command: "secret show", key: "enter", label: "secret detail", web: `${DOCKER_READ}/secrets/:id`, mcp: "docker_swarm secret" },
  { command: "secret create", key: "n", label: "create secret", web: "POST /api/v1/docker/secrets", mcpReason: SWARM_SECRET_PERSON },
  { command: "secret remove", key: "x", label: "remove secret", web: "operation", mcpReason: SWARM_SECRET_PERSON },
  { command: "configs", key: "tab", label: "swarm configs", web: `${DOCKER_READ}/configs`, mcp: "docker_swarm configs" },
  { command: "config show", key: "enter", label: "config detail", web: `${DOCKER_READ}/configs/:id`, mcp: "docker_swarm config" },
  { command: "config create", key: "n", label: "create config", web: "POST /api/v1/docker/configs", mcp: "docker_swarm_action config create" },
  { command: "config remove", key: "x", label: "remove config", web: "operation", mcpReason: "A service may still need the config after it is gone: a person removes it in the CLI, in the TUI or in the web interface." },
]);
/** Where a command of the Docker log history is outside the CLI (spec 0115, FR-006 to FR-009). */
interface LogHistorySurface {
  /** Words after `docker`. */
  command: string;
  /** Key of the TUI, in the history screen of the Docker tab; none where the TUI does not have it. */
  key?: string;
  label: string;
  /** Route of the API, or `operation` for the ones of the catalog. */
  web: string;
  /** Name of the MCP tool. */
  mcp?: string;
  /** Why the MCP does not have it (DEC-006). */
  mcpReason?: string;
  /** Why the TUI does not have it. */
  tuiReason?: string;
}

const HISTORY_READ = "GET /api/v1/docker/logs/history";
/** Why the MCP leaves turning the history off and clearing it to a person (spec 0115, DEC-006). */
const HISTORY_PERSON = "It stops or erases the history a person relies on to look into a failure, and an agent cannot bring it back: a person does it in the CLI, in the TUI or in the web interface.";

/**
 * Every command of the Docker log history of spec 0115 and its place in the
 * TUI, the web and the MCP. The rows of the parity table and
 * `logHistorySurfaces` come from here.
 */
export const LOG_HISTORY_SURFACES: readonly LogHistorySurface[] = Object.freeze([
  { command: "sources", key: "H", label: "log history sources", web: HISTORY_READ, mcp: "docker_log_history_sources" },
  { command: "show", key: "enter", label: "log history source", web: `${HISTORY_READ}/:kind/:ref`, mcp: "docker_log_history_sources" },
  { command: "read", key: "enter", label: "log history lines", web: `${HISTORY_READ}/:kind/:ref/entries`, mcp: "docker_log_history_read" },
  { command: "export", label: "download log history", web: `${HISTORY_READ}/:kind/:ref/download`, mcpReason: "An agent reads the history in pages with docker_log_history_read; the whole cut as a file is a download for a person in the CLI or in the web interface.", tuiReason: "The TUI pages the lines; the cut as a file comes from the CLI or the web interface." },
  { command: "enable", key: "e", label: "turn on log history", web: "operation", mcp: "docker_log_history_enable" },
  { command: "disable", key: "d", label: "turn off log history", web: "operation", mcpReason: HISTORY_PERSON },
  { command: "clear", key: "x", label: "clear log history", web: "operation", mcpReason: HISTORY_PERSON },
]);
/** History commands that take `--yes` when the web runs them; `clear` has no prompt, only `--confirm-name`. */
const HISTORY_NO_YES: readonly string[] = Object.freeze(["clear"]);

/** Swarm commands that take `--yes` when the web runs them; `node remove` has no prompt, only `--confirm-name`. */
const SWARM_NO_YES: readonly string[] = Object.freeze(["node remove"]);

const PROXMOX_READ = "GET /api/v1/proxmox/:connection";
/** Why the MCP has no action that turns several machines off or touches a whole node (spec 0108, DEC-004). */
const GROUP_PERSON = "An agent that takes several machines down at once cannot bring them back: a person does it in the CLI, in the TUI or in the web interface.";

/**
 * Every command of the pools, the tags and the actions on a group of Proxmox
 * (spec 0108, AC-017 and NFR-004). The rows of the parity table and
 * `groupSurfaces` come from here.
 */
export const GROUP_SURFACES: readonly GroupSurface[] = Object.freeze([
  { command: "pool list", key: "#", label: "resource pools", web: `${PROXMOX_READ}/pools`, mcp: "proxmox_groups pools" },
  { command: "pool show", key: "#", label: "one resource pool", web: `${PROXMOX_READ}/pools/detail`, mcp: "proxmox_groups pool" },
  { command: "pool create", key: "n", label: "create resource pool", web: "operation", mcp: "proxmox_groups_action pool create" },
  { command: "pool set", key: "i", label: "update resource pool", web: "operation", mcp: "proxmox_groups_action pool set" },
  { command: "pool add", key: "e", label: "add pool members", web: "operation", mcp: "proxmox_groups_action pool add" },
  { command: "pool drop", key: "r", label: "drop pool members", web: "operation", mcp: "proxmox_groups_action pool drop" },
  { command: "pool remove", key: "d", label: "remove resource pool", web: "operation", mcpReason: "Removing a pool is left to a person: it is done in the CLI, in the TUI or in the web interface, with its name typed." },
  { command: "tag list", key: "#", label: "tags in use", web: `${PROXMOX_READ}/tags`, mcp: "proxmox_groups tags" },
  { command: "tag show", key: "#", label: "guests of a tag", web: `${PROXMOX_READ}/tags/detail`, mcp: "proxmox_groups tag" },
  { command: "tag add", key: "@", label: "add tag", web: "operation", mcp: "proxmox_groups_action tag add" },
  { command: "tag remove", key: "@", label: "remove tag", web: "operation", mcp: "proxmox_groups_action tag remove" },
  { command: "bulk plan", key: "S", label: "plan of a group action", web: `${PROXMOX_READ}/bulk/selection`, mcp: "proxmox_groups selection" },
  { command: "bulk start", key: "S", label: "start group", web: "operation", mcp: "proxmox_groups_action group start" },
  { command: "bulk shutdown", key: "s", label: "shut down group", web: "operation", mcpReason: GROUP_PERSON },
  { command: "bulk stop", key: "x", label: "stop group", web: "operation", mcpReason: GROUP_PERSON },
  { command: "bulk reboot", key: "R", label: "reboot group", web: "operation", mcpReason: GROUP_PERSON },
  { command: "bulk suspend", key: "z", label: "suspend group", web: "operation", mcpReason: GROUP_PERSON },
  { command: "node guests start", key: "S", label: "start all guests of node", web: "operation", mcpReason: GROUP_PERSON },
  { command: "node guests stop", key: "x", label: "stop all guests of node", web: "operation", mcpReason: GROUP_PERSON },
  { command: "node guests migrate", key: "m", label: "migrate all guests of node", web: "operation", mcpReason: GROUP_PERSON },
]);

/** The parity table of section 10 of spec 0034, one row per line. */
const ROWS: readonly ParityRow[] = Object.freeze([
  {
    tui: "overview", kind: "global", web: "/", editions: ALL, owner: "SPEC-0033",
    data: ["cards per module with summary", "next step"],
    actions: [read("open module", "enter", "GET /api/v1/modules"), read("reload", "u", "GET /api/v1/overview")],
  },
  {
    // Spec 0048: the screen exists only while the migration is possible, so it stays out of availableScreens() (DEC-006).
    tui: "migrate", kind: "module", web: "/migrate", editions: ["remote", "server", "linux"], owner: "SPEC-0048",
    data: ["SetupVibe 1 traces and edition", "files converted and lines that move, secrets masked", "plan of migrate --dry-run", "duplicates to remove"],
    actions: [read("read", "u", "GET /api/v1/migration"), op("migrate", "m", ["migrate"])],
  },
  {
    tui: "edition", kind: "global", web: "/settings#edicao", editions: ALL, owner: "SPEC-0033",
    data: ["edition of the service", "default edition"],
    actions: [op("save default edition", "E", ["edition", "set"])],
  },
  { tui: "help", kind: "global", web: "dialog:shortcuts", editions: ALL, owner: "SPEC-0033", data: ["keys of the module", "global keys"], actions: [] },
  {
    // Spec 0055: color theme (tui.palette) is shared by TUI (P / c) and web (/settings/appearance), independent from mode.
    tui: "preferences", kind: "global", web: "topbar, /settings/appearance", editions: ALL, owner: "SPEC-0033",
    data: ["language", "theme", "color palette"],
    actions: [{ label: "color palette", key: "P", command: ["config", "set"], route: "PATCH /api/v1/settings", changes: true }],
  },
  {
    tui: "inventory", kind: "module", web: "/inventory", editions: ALL,
    data: ["categories with installed/total", "items with mark, id, name, status, versions, method, site and other copy", "filters all, actionable, installed, problems", "bundles with icon, name, description, installed/total, state and what is missing", "item sheet with long description, install date, program, documentation, requires, required by, bundles and command", "language version choice: recommended, latest, line or exact, with the recommended version and whether it is pinned"],
    actions: [
      read("list", undefined, "GET /api/v1/inventory"),
      // Spec 0052: the item sheet, the item screen of the TUI and the drawer of the web.
      read("open item", "enter", "GET /api/v1/inventory/:id"),
      op("install", "i", ["install"]),
      op("remove", "r", ["remove"], { required: ["--yes"] }),
      op("update", "U", ["update"]),
      // Spec 0051: the Bundles view, first view of the module where the edition offers bundles.
      read("bundles", "v", "GET /api/v1/bundles"),
      read("open bundle", "enter", "GET /api/v1/bundles/:id"),
      op("install bundle", "i", ["bundle", "install"]),
      // Spec 0077: version choice of a language installed by mise, on the item screen of the TUI and the item page of the web.
      read("language versions", undefined, "GET /api/v1/languages/:id"),
      op("language version", "V", ["languages", "set"]),
    ],
  },
  {
    tui: "user", kind: "module", web: "/users", editions: ALL,
    data: ["accounts with UID, name, shell, groups and sudo", "details with groups, home, shell, sudo rules and password dates", "checklist of the working user"],
    actions: [
      read("list", undefined, "GET /api/v1/users"),
      read("details", "enter", "GET /api/v1/users/:name"),
      op("create user", "n", ["user", "create"], { required: ["--password-stdin"] }),
      op("grant sudo", "s", ["user", "sudo"]),
    ],
  },
  {
    tui: "doctor", kind: "module", web: "/doctor", editions: ALL,
    data: ["problems, warnings and passed checks", "command that fixes each one", "safe fix mark", "state of init"],
    actions: [read("check again", "u", "GET /api/v1/doctor"), op("apply safe fixes", "f", ["doctor"], { required: ["--fix"] })],
  },
  {
    tui: "logs", kind: "module", web: "/logs", editions: ALL,
    data: ["runs newest first", "strip of the last 16", "events with time, status, item, action and error"],
    actions: [read("list runs", undefined, "GET /api/v1/logs"), read("choose run", "j/k", "GET /api/v1/logs/:id")],
  },
  {
    tui: "tailscale", kind: "module", web: "/tailscale", editions: ALL,
    // Spec 0049: Tailscale as a manager, with six views (This machine, Services, Funnel, Settings, Machines, Diagnosis).
    data: ["this machine and session", "published services with address, protocol, port, path, target and Funnel", "Funnel availability and open addresses", "node settings without keys and sudoRequired", "health warnings", "machines of the tailnet and details", "network check"],
    actions: [
      read("reload", "u", "GET /api/v1/tailscale"),
      read("network check", "n", "GET /api/v1/tailscale/netcheck"),
      read("node settings", undefined, "GET /api/v1/tailscale/prefs"),
      op("login with URL and QR", "l", ["tailscale", "login"], { required: ["--url-only"] }),
      op("publish service", "a", ["tailscale", "serve", "add"]),
      op("remove service", "x", ["tailscale", "serve", "remove"]),
      op("open to the internet", "f", ["tailscale", "funnel", "on"]),
      op("close to the internet", "f", ["tailscale", "funnel", "off"]),
      // Spec 0054: the Panel view publishes the SetupVibe panel by the machine name in the tailnet.
      read("panel", undefined, "GET /api/v1/tailscale/panel"),
      op("publish the panel", "space", ["tailscale", "panel", "on"]),
      op("stop publishing the panel", "space", ["tailscale", "panel", "off"]),
      op("change setting", "space", ["tailscale", "set"]),
      op("connect", "c", ["tailscale", "up"]),
      op("disconnect", "d", ["tailscale", "down"]),
      op("sign out", "o", ["tailscale", "logout"]),
      // Spec 0117: the one credential, with the views Credential and Network (DEC-010).
      ...tailscaleNetworkActions(),
      op("install Tailscale", undefined, ["install"]),
    ],
    owner: "SPEC-0049",
  },
  {
    tui: "machine", kind: "module", web: "/machine", editions: ALL,
    data: [
      "system",
      "CPU total, 60 s, load, temperature, cores",
      "RAM and swap",
      "network per interface",
      "disks",
      "processes",
      "7-day minute-by-minute history (24h, 48h, 72h, week) and 48h forecast with uncertainty band",
      "Docker containers by name (CPU, memory, state)",
    ],
    actions: [
      read("reload", "u", "GET /api/v1/machine"),
      read("history", "p", "GET /api/v1/stats/history"),
      read("forecast", undefined, "GET /api/v1/stats/forecast"),
      read("tracked items", undefined, "GET /api/v1/stats/items"),
    ],
  },
  {
    tui: "about", kind: "module", web: "/about", editions: ALL,
    data: ["binary, version, edition", "update and outdated items", "system, language, project, license, credits and standards"],
    actions: [read("read", undefined, "GET /api/v1/system"), op("upgrade now", "U", ["upgrade"])],
  },
  {
    tui: "qemu", kind: "module", web: "/qemu", editions: ["omarchy"],
    data: ["host (KVM, tools, init)", "VMs with state, vCPUs and memory", "details with phase, ISO, disk, PID and SSH"],
    actions: [
      read("list", "u", "GET /api/v1/qemu"),
      op("status", undefined, ["qemu", "vm", "status"], { changes: false }),
      op("start", undefined, ["qemu", "vm", "start"]),
      op("stop", undefined, ["qemu", "vm", "stop"]),
      { label: "console", command: ["qemu", "vm", "console"], changes: false, terminalOnly: true },
      op("provision", undefined, ["qemu", "vm", "provision"]),
      op("replace host key", undefined, ["qemu", "vm", "rekey"]),
      op("eject ISO", undefined, ["qemu", "vm", "eject"]),
      op("remove", undefined, ["qemu", "vm", "remove"]),
      op("create VM", undefined, ["qemu", "vm", "create"]),
      op("host doctor", undefined, ["qemu", "doctor"], { changes: false }),
      op("host init", undefined, ["qemu", "init"]),
      op("list ISOs", undefined, ["qemu", "iso", "list"], { changes: false }),
      op("download ISO", undefined, ["qemu", "iso", "fetch"]),
    ],
  },
  {
    tui: "docker", kind: "module", web: "/docker", editions: ALL,
    data: ["containers with short ID, name, image, state, status, ports, CPU, memory and creation", "services with mode, replicas and image", "stacks with services, replicas, file origin and last update", "networks with driver, scope and containers", "volumes with driver, mount point, size and measurement time", "images with tags, size, creation and use"],
    actions: [
      read("collections", "tab", "GET /api/v1/docker/containers"),
      read("stacks", "tab", "GET /api/v1/docker/stacks"),
      read("stack candidates", "f", "GET /api/v1/docker/stacks/candidates"),
      read("stack detail", "enter", "GET /api/v1/docker/stacks/:name"),
      read("stack graph", "m", "GET /api/v1/docker/stacks/:name/graph"),
      read("logs", "l", "GET /api/v1/docker/logs"),
      op("stop", "s", ["docker", "container", "stop"]),
      op("start", "S", ["docker", "container", "start"]),
      op("restart", "R", ["docker", "container", "restart"]),
      op("remove container", "x", ["docker", "container", "remove"], { required: ["--yes"] }),
      op("scale", "s", ["docker", "service", "scale"]),
      op("restart service", "r", ["docker", "service", "restart"]),
      op("remove service", "x", ["docker", "service", "remove"], { required: ["--yes"] }),
      { label: "new stack", key: "n", command: ["docker", "stack", "save"], changes: true },
      op("adopt stack", "s", ["docker", "stack", "adopt"], { required: ["--yes"] }),
      op("release stack", "s", ["docker", "stack", "release"], { required: ["--yes"] }),
      op("save stack", "e", ["docker", "stack", "save"]),
      op("deploy stack", "d", ["docker", "stack", "deploy"], { required: ["--yes"] }),
      op("remove stack", "x", ["docker", "stack", "remove"], { required: ["--yes"] }),
      op("remove image", "x", ["docker", "image", "remove"], { required: ["--yes"] }),
      op("remove volume", "x", ["docker", "volume", "remove"], { required: ["--yes"] }),
      op("remove network", "x", ["docker", "network", "remove"], { required: ["--yes"] }),
      // Spec 0114: nodes, joining, networks, volumes, secrets and configs of the Swarm. SWARM_SURFACES has the key of the TUI, the route or the operation and the tool of each one; the value of a secret and the content of a config go only by their routes.
      ...SWARM_SURFACES.filter((s) => s.web.startsWith("GET ")).map((s) => read(s.label, s.key, s.web)),
      ...SWARM_SURFACES.filter((s) => s.web === "operation").map((s) => op(s.label, s.key, ["docker", ...s.command.split(" ")], SWARM_NO_YES.includes(s.command) ? {} : { required: ["--yes"] })),
      ...SWARM_SURFACES.filter((s) => s.web.startsWith("POST ")).map((s): ParityAction => ({ label: s.label, key: s.key, command: ["docker", ...s.command.split(" ")], route: s.web, changes: true })),
      // Spec 0115: the local history of the logs. LOG_HISTORY_SURFACES has the key of the TUI, the route or the operation and the tool of each one.
      ...LOG_HISTORY_SURFACES.filter((s) => s.web.startsWith("GET ")).map((s) => read(s.label, s.key, s.web)),
      ...LOG_HISTORY_SURFACES.filter((s) => s.web === "operation").map((s) => op(s.label, s.key, ["docker", "logs", "history", s.command], HISTORY_NO_YES.includes(s.command) ? {} : { required: ["--yes"] })),
      op("install Docker", undefined, ["install"]),
    ],
  },
  {
    tui: "proxmox", kind: "module", web: "/proxmox", editions: ALL,
    data: ["connections with address, token id, TLS check, last test, version and error", "nodes with state, CPU, memory, root disk and uptime", "VMs and containers with vmid, name, type, node, state, CPU, memory, disk, uptime and tags", "guest detail with system, boot order, disks, unused disks, networks and cloud-init", "snapshots with name, description, date, parent and memory", "backups with volume, guest, date, size, storage, node, protection and notes", "backup jobs with schedule, state, storage, guests, retention and next run", "guests in no backup job", "storage with type, content, use and state", "defined storages with type, content, nodes, state, fields, use per node and what uses each one", "ISOs and container templates with volume, storage, node and size", "catalog of container templates with version, section, system and volume", "bridges with node, state, address and comment", "network interfaces of each node with type, state, address, ports and start, the pending changes and the management interface", "users, groups, roles, API tokens and permissions of the access control, without any secret, and what is in effect for someone on a path", "firewall of the datacenter, of each node and of each guest: state, policies, options, rules, security groups, aliases, IP sets, macros and log, and whether port 8006 is accepted", "cluster with quorum, votes, nodes and links, what another node needs to join it, and the options of the datacenter", "high availability with its manager, the machines it watches and the groups of nodes", "physical disks of each node with model, serial, size, use, health, wear, partitions and SMART, and the LVM groups, LVM-thin pools, ZFS pools and directories over them, with size, free space, health, disks and storages"],
    actions: [
      read("proxmox connection list", "c", "GET /api/v1/proxmox"),
      read("proxmox nodes", "u", "GET /api/v1/proxmox"),
      read("proxmox guests", "g", "GET /api/v1/proxmox"),
      read("proxmox guest show", undefined, "GET /api/v1/proxmox/:connection/guests/:vmid"),
      // Spec 0096: the order and the devices that can be in it are in the detail of the guest.
      read("proxmox guest boot", "U", "GET /api/v1/proxmox/:connection/guests/:vmid"),
      // Spec 0097: the cloud-init is in the detail of the guest too. One key opens it in the TUI, and the actions are in a list there.
      read("proxmox guest cloudinit", ",", "GET /api/v1/proxmox/:connection/guests/:vmid"),
      read("proxmox guest cloudinit dump", ",", "GET /api/v1/proxmox/:connection/guests/:vmid/cloudinit-dump"),
      // Spec 0098: a session belongs to a person in a terminal; the route only reads its address and its command. One key opens both in the TUI: the guest with the focus on the guests, the node with the focus on the servers.
      { label: "proxmox guest console", key: ".", command: ["proxmox", "guest", "console"], route: "GET /api/v1/proxmox/:connection/guests/:vmid", changes: false, terminalOnly: true },
      { label: "proxmox node console", key: ".", command: ["proxmox", "node", "console"], route: "GET /api/v1/proxmox", changes: false, terminalOnly: true },
      read("proxmox snapshot list", "p", "GET /api/v1/proxmox/:connection/guests/:vmid/snapshots"),
      // Spec 0092: the keys of the backups and of the migration come with the panel of the TUI.
      read("proxmox backup list", "o", "GET /api/v1/proxmox/:connection/backups"),
      // Spec 0093: one panel of the TUI has the jobs, the machines each one covers and the ones in none.
      read("proxmox backup job list", "h", "GET /api/v1/proxmox/:connection/backup-jobs"),
      read("proxmox backup job show", "h", "GET /api/v1/proxmox/:connection/backup-jobs/:id"),
      read("proxmox backup uncovered", "h", "GET /api/v1/proxmox/:connection/backup-jobs/uncovered"),
      read("proxmox storage", "u", "GET /api/v1/proxmox"),
      // Spec 0100: the definitions; `proxmox storage` alone is the use per node.
      read("proxmox storage list", "=", "GET /api/v1/proxmox/:connection/storages"),
      read("proxmox storage show", "=", "GET /api/v1/proxmox/:connection/storages/:storage"),
      // Spec 0101: the access control, one panel with a list of each, and what is in effect of a user or of a token on its own key.
      read("proxmox access user list", "-", "GET /api/v1/proxmox/:connection/access/users"),
      read("proxmox access user show", "-", "GET /api/v1/proxmox/:connection/access/users/:userid"),
      read("proxmox access group list", "-", "GET /api/v1/proxmox/:connection/access/groups"),
      read("proxmox access role list", "-", "GET /api/v1/proxmox/:connection/access/roles"),
      read("proxmox access role show", "-", "GET /api/v1/proxmox/:connection/access/roles/:roleid"),
      read("proxmox access token list", "-", "GET /api/v1/proxmox/:connection/access/tokens"),
      read("proxmox access acl list", "-", "GET /api/v1/proxmox/:connection/access/acl"),
      read("proxmox access permissions", "p", "GET /api/v1/proxmox/:connection/access/permissions"),
      // Spec 0102: the firewall of the datacenter, of a node, of a guest or of a security group.
      read("proxmox firewall show", "[", "GET /api/v1/proxmox/:connection/firewall/summary"),
      read("proxmox firewall rule list", "[", "GET /api/v1/proxmox/:connection/firewall/rules"),
      read("proxmox firewall group list", "[", "GET /api/v1/proxmox/:connection/firewall/groups"),
      read("proxmox firewall group show", "[", "GET /api/v1/proxmox/:connection/firewall/groups/:group"),
      read("proxmox firewall alias list", "[", "GET /api/v1/proxmox/:connection/firewall/aliases"),
      read("proxmox firewall ipset list", "[", "GET /api/v1/proxmox/:connection/firewall/ipsets"),
      read("proxmox firewall ipset show", "[", "GET /api/v1/proxmox/:connection/firewall/ipsets/:name"),
      read("proxmox firewall macros", "n", "GET /api/v1/proxmox/:connection/firewall/macros"),
      read("proxmox firewall log", "r", "GET /api/v1/proxmox/:connection/firewall/log"),
      // Spec 0103: the cluster, the options of the datacenter and the high availability.
      read("proxmox cluster status", "]", "GET /api/v1/proxmox/:connection/cluster/status"),
      read("proxmox cluster options show", "]", "GET /api/v1/proxmox/:connection/cluster/options"),
      read("proxmox cluster join-info", "e", "GET /api/v1/proxmox/:connection/cluster/join-info"),
      read("proxmox ha status", "]", "GET /api/v1/proxmox/:connection/ha/status"),
      read("proxmox ha resource list", "]", "GET /api/v1/proxmox/:connection/ha/resources"),
      read("proxmox ha resource show", "]", "GET /api/v1/proxmox/:connection/ha/resources/:vmid"),
      read("proxmox ha group list", "]", "GET /api/v1/proxmox/:connection/ha/groups"),
      read("proxmox ha group show", "]", "GET /api/v1/proxmox/:connection/ha/groups/:group"),
      // Spec 0095: the panel of images. The forms of the creation (0094) read them too.
      read("proxmox image list", "y", "GET /api/v1/proxmox/:connection/images"),
      read("proxmox bridges", "M", "GET /api/v1/proxmox/:connection/bridges"),
      // Spec 0099: the panel of the network of a node.
      read("proxmox network list", ";", "GET /api/v1/proxmox/:connection/network"),
      read("proxmox network show", ";", "GET /api/v1/proxmox/:connection/network/:iface"),
      // Spec 0095: the download, inside the images panel, reads the catalog.
      read("proxmox image catalog", "n", "GET /api/v1/proxmox/:connection/image-catalog"),
      // Spec 0104: the files that go to the storages. The upload and the template are inside the images panel.
      read("proxmox image targets", "e", "GET /api/v1/proxmox/:connection/image-targets"),
      read("proxmox snippet list", "\\", "GET /api/v1/proxmox/:connection/snippets"),
      read("proxmox snippet show", "\\", "GET /api/v1/proxmox/:connection/snippets/content"),
      // Not operations: the first has the file in its body, and the content of the second may have a password, which an operation would store.
      { label: "upload image", key: "e", command: ["proxmox", "image", "upload"], route: "POST /api/v1/proxmox/:connection/images/upload", changes: true },
      { label: "save snippet", key: "n", command: ["proxmox", "snippet", "write"], route: "PUT /api/v1/proxmox/:connection/snippets/content", changes: true },
      op("create template from image", "t", ["proxmox", "image", "template"], { required: ["--yes"] }),
      op("remove snippet", "d", ["proxmox", "snippet", "remove"], { required: ["--yes"] }),
      // Spec 0105: the physical disks and the pools over them. A wipe also asks for `--confirm` with the path, and the removal of a pool for `--confirm-name`: both come from the request, and `--yes` does not replace them.
      read("proxmox disk list", "'", "GET /api/v1/proxmox/:connection/disks"),
      read("proxmox disk show", "'", "GET /api/v1/proxmox/:connection/disks/detail"),
      read("proxmox disk pool list", "'", "GET /api/v1/proxmox/:connection/disk-pools"),
      read("proxmox disk pool show", "'", "GET /api/v1/proxmox/:connection/disk-pools/detail"),
      op("initialize physical disk", "i", ["proxmox", "disk", "init"], { required: ["--yes"] }),
      op("wipe physical disk", "d", ["proxmox", "disk", "wipe"], { required: ["--yes"] }),
      op("create disk pool", "n", ["proxmox", "disk", "pool", "create"], { required: ["--yes"] }),
      op("remove disk pool", "d", ["proxmox", "disk", "pool", "remove"], { required: ["--yes"] }),
      // Spec 0106: one node. The restart and the reload of an essential service also ask for `--allow-essential`, and the power for `--confirm-name`, and `--allow-quorum-loss` when the quorum is lost: all come from the request, and `--yes` does not replace them. The guide of the updates is in their route, with `plan`.
      read("proxmox node show", "`", "GET /api/v1/proxmox/:connection/nodes/:node/status"),
      read("proxmox node service list", "`", "GET /api/v1/proxmox/:connection/nodes/:node/services"),
      read("proxmox node update list", "`", "GET /api/v1/proxmox/:connection/nodes/:node/updates"),
      read("proxmox node update plan", "i", "GET /api/v1/proxmox/:connection/nodes/:node/updates"),
      read("proxmox node update changelog", "`", "GET /api/v1/proxmox/:connection/nodes/:node/updates/changelog"),
      read("proxmox node dns show", "`", "GET /api/v1/proxmox/:connection/nodes/:node/dns"),
      read("proxmox node time show", "`", "GET /api/v1/proxmox/:connection/nodes/:node/time"),
      read("proxmox node certificate list", "`", "GET /api/v1/proxmox/:connection/nodes/:node/certificates"),
      read("proxmox node log", "`", "GET /api/v1/proxmox/:connection/nodes/:node/log"),
      read("proxmox node task list", "`", "GET /api/v1/proxmox/:connection/nodes/:node/tasks"),
      read("proxmox node task show", "`", "GET /api/v1/proxmox/:connection/nodes/:node/tasks/detail"),
      op("start node service", "s", ["proxmox", "node", "service", "start"], { required: ["--yes"] }),
      op("stop node service", "x", ["proxmox", "node", "service", "stop"], { required: ["--yes"] }),
      op("restart node service", "r", ["proxmox", "node", "service", "restart"], { required: ["--yes"] }),
      op("reload node service", "e", ["proxmox", "node", "service", "reload"], { required: ["--yes"] }),
      op("refresh the list of packages", "r", ["proxmox", "node", "update", "refresh"], { required: ["--yes"] }),
      op("update node DNS", "i", ["proxmox", "node", "dns", "set"], { required: ["--yes"] }),
      op("update node time zone", "z", ["proxmox", "node", "time", "set"], { required: ["--yes"] }),
      op("reboot node", "b", ["proxmox", "node", "power", "reboot"], { required: ["--yes"] }),
      op("shut down node", "d", ["proxmox", "node", "power", "shutdown"], { required: ["--yes"] }),
      // Spec 0107: the history of use only reads, so none of them is an operation.
      read("proxmox metrics node", "%", "GET /api/v1/proxmox/:connection/metrics/node"),
      read("proxmox metrics guest", "%", "GET /api/v1/proxmox/:connection/metrics/guest"),
      read("proxmox metrics storage", "%", "GET /api/v1/proxmox/:connection/metrics/storage"),
      read("proxmox metrics top", "%", "GET /api/v1/proxmox/:connection/metrics/top"),
      read("proxmox metrics forecast", "%", "GET /api/v1/proxmox/:connection/metrics/forecast"),
      // Spec 0108: resource pools, tags and actions on a group. GROUP_SURFACES has the key of the TUI, the route or the operation and the tool of each one.
      // The removal of a pool and the whole node take `--confirm-name`, and the group actions that are not a start `--confirm-count`: both come from the request, and `--yes` does not replace them.
      ...GROUP_SURFACES.filter((s) => s.web !== "operation").map((s) => read(`proxmox ${s.command}`, s.key, s.web)),
      ...GROUP_SURFACES.filter((s) => s.web === "operation").map((s) => op(s.label, s.key, ["proxmox", ...s.command.split(" ")], { required: ["--yes"] })),
      // Not an operation: the operations are stored and this one carries the token secret.
      { label: "add connection", key: "a", command: ["proxmox", "connection", "add"], route: "POST /api/v1/proxmox/connections", changes: true },
      // Spec 0120: not an operation either, for the same secret; the API key changes only the token id and turns the certificate check back on.
      { label: "edit connection", key: "i", command: ["proxmox", "connection", "edit"], route: "PATCH /api/v1/proxmox/connections/:name", changes: true },
      op("test connection", "t", ["proxmox", "connection", "test"], { changes: false }),
      // `--confirm` here, in stop, in the rollback, in the removals and in the restore with `--force` comes from the request, in the plan and in the run.
      op("remove connection", "x", ["proxmox", "connection", "remove"]),
      op("start", "S", ["proxmox", "guest", "start"], { required: ["--yes"] }),
      op("shutdown", "s", ["proxmox", "guest", "shutdown"], { required: ["--yes"] }),
      op("stop", "x", ["proxmox", "guest", "stop"]),
      op("reboot", "R", ["proxmox", "guest", "reboot"], { required: ["--yes"] }),
      op("suspend", "z", ["proxmox", "guest", "suspend"], { required: ["--yes"] }),
      op("resume", "v", ["proxmox", "guest", "resume"], { required: ["--yes"] }),
      op("create snapshot", "n", ["proxmox", "snapshot", "create"], { required: ["--yes"] }),
      op("roll back to snapshot", "b", ["proxmox", "snapshot", "rollback"]),
      op("remove snapshot", "d", ["proxmox", "snapshot", "remove"]),
      op("clone guest", "l", ["proxmox", "guest", "clone"], { required: ["--yes"] }),
      op("remove guest", "d", ["proxmox", "guest", "remove"]),
      op("create backup", "n", ["proxmox", "backup", "create"], { required: ["--yes"] }),
      op("remove backup", "d", ["proxmox", "backup", "remove"]),
      // With `--force` the command asks for `--confirm` and `--yes` does not replace it.
      op("restore backup", "r", ["proxmox", "backup", "restore"], { required: ["--yes"] }),
      // Taking the protection off asks for `--confirm` and `--yes` does not replace it.
      op("update backup", "i", ["proxmox", "backup", "update"], { required: ["--yes"] }),
      op("create backup job", "n", ["proxmox", "backup", "job", "create"], { required: ["--yes"] }),
      // The key `w` runs the same command with `--enable` or `--disable`.
      op("update backup job", "i", ["proxmox", "backup", "job", "update"], { required: ["--yes"] }),
      op("remove backup job", "d", ["proxmox", "backup", "job", "remove"]),
      op("migrate guest", "m", ["proxmox", "guest", "migrate"], { required: ["--yes"] }),
      op("create VM", "M", ["proxmox", "vm", "create"], { required: ["--yes"] }),
      op("create container", "M", ["proxmox", "ct", "create"], { required: ["--yes"] }),
      op("update guest", "i", ["proxmox", "guest", "set"], { required: ["--yes"] }),
      op("resize disk", "r", ["proxmox", "guest", "resize"], { required: ["--yes"] }),
      op("download image", "n", ["proxmox", "image", "download"], { required: ["--yes"] }),
      op("remove image", "d", ["proxmox", "image", "remove"]),
      op("add disk", "b", ["proxmox", "guest", "disk", "add"], { required: ["--yes"] }),
      // With `--destroy`, or on an unused disk, the command asks for `--confirm` and `--yes` does not replace it.
      op("remove disk", "b", ["proxmox", "guest", "disk", "remove"], { required: ["--yes"] }),
      op("add network card", "w", ["proxmox", "guest", "nic", "add"], { required: ["--yes"] }),
      op("update network card", "w", ["proxmox", "guest", "nic", "set"], { required: ["--yes"] }),
      op("remove network card", "w", ["proxmox", "guest", "nic", "remove"], { required: ["--yes"] }),
      op("change media", "t", ["proxmox", "guest", "media"], { required: ["--yes"] }),
      op("change boot order", "U", ["proxmox", "guest", "boot"], { required: ["--yes"] }),
      op("move disk", "b", ["proxmox", "guest", "disk", "move"], { required: ["--yes"] }),
      op("update cloud-init", ",", ["proxmox", "guest", "cloudinit", "set"], { required: ["--yes"] }),
      op("change cloud-init drive", ",", ["proxmox", "guest", "cloudinit", "drive"], { required: ["--yes"] }),
      op("regenerate cloud-init image", ",", ["proxmox", "guest", "cloudinit", "regenerate"], { required: ["--yes"] }),
      op("run backup job", "r", ["proxmox", "backup", "job", "run"], { required: ["--yes"] }),
      // Spec 0099: the first three only save the change; what touches the management interface also asks for `--allow-management`, which comes from the request.
      op("create network interface", "n", ["proxmox", "network", "create"], { required: ["--yes"] }),
      op("update network interface", "i", ["proxmox", "network", "set"], { required: ["--yes"] }),
      op("remove network interface", "d", ["proxmox", "network", "remove"], { required: ["--yes"] }),
      op("apply network changes", "a", ["proxmox", "network", "apply"], { required: ["--yes"] }),
      op("discard network changes", "x", ["proxmox", "network", "revert"], { required: ["--yes"] }),
      // Spec 0100: the route creates the ones with a password, which no operation takes; the operation creates the others.
      op("create storage", "n", ["proxmox", "storage", "create"], { required: ["--yes"], route: "POST /api/v1/proxmox/:connection/storages" }),
      op("update storage", "i", ["proxmox", "storage", "set"], { required: ["--yes"] }),
      op("remove storage", "d", ["proxmox", "storage", "remove"], { required: ["--yes"] }),
      // Spec 0101: the route creates a user with a password, which no operation takes; what may take the access of the connection away also asks for `--allow-self`, which comes from the request.
      op("create user", "n", ["proxmox", "access", "user", "create"], { required: ["--yes"], route: "POST /api/v1/proxmox/:connection/access/users" }),
      op("update user", "i", ["proxmox", "access", "user", "set"], { required: ["--yes"] }),
      op("remove user", "d", ["proxmox", "access", "user", "remove"], { required: ["--yes"] }),
      op("create group", "n", ["proxmox", "access", "group", "create"], { required: ["--yes"] }),
      op("update group", "i", ["proxmox", "access", "group", "set"], { required: ["--yes"] }),
      op("remove group", "d", ["proxmox", "access", "group", "remove"], { required: ["--yes"] }),
      op("create role", "n", ["proxmox", "access", "role", "create"], { required: ["--yes"] }),
      op("update role", "i", ["proxmox", "access", "role", "set"], { required: ["--yes"] }),
      op("remove role", "d", ["proxmox", "access", "role", "remove"], { required: ["--yes"] }),
      // Not an operation: the operations are stored and this one answers the secret of the token.
      { label: "create token", key: "n", command: ["proxmox", "access", "token", "create"], route: "POST /api/v1/proxmox/:connection/access/tokens", changes: true },
      op("update token", "i", ["proxmox", "access", "token", "set"], { required: ["--yes"] }),
      op("remove token", "d", ["proxmox", "access", "token", "remove"], { required: ["--yes"] }),
      op("grant permission", "n", ["proxmox", "access", "acl", "grant"], { required: ["--yes"] }),
      op("revoke permission", "d", ["proxmox", "access", "acl", "revoke"], { required: ["--yes"] }),
      // Spec 0102: what may close the management port also asks for `--allow-lockout`, which comes from the request.
      op("add firewall rule", "n", ["proxmox", "firewall", "rule", "add"], { required: ["--yes"] }),
      op("update firewall rule", "i", ["proxmox", "firewall", "rule", "set"], { required: ["--yes"] }),
      op("move firewall rule", "<", ["proxmox", "firewall", "rule", "move"], { required: ["--yes"] }),
      op("remove firewall rule", "d", ["proxmox", "firewall", "rule", "remove"], { required: ["--yes"] }),
      op("create security group", "n", ["proxmox", "firewall", "group", "create"], { required: ["--yes"] }),
      op("update security group", "i", ["proxmox", "firewall", "group", "set"], { required: ["--yes"] }),
      op("remove security group", "d", ["proxmox", "firewall", "group", "remove"], { required: ["--yes"] }),
      op("create firewall alias", "n", ["proxmox", "firewall", "alias", "create"], { required: ["--yes"] }),
      op("update firewall alias", "i", ["proxmox", "firewall", "alias", "set"], { required: ["--yes"] }),
      op("remove firewall alias", "d", ["proxmox", "firewall", "alias", "remove"], { required: ["--yes"] }),
      op("create IP set", "n", ["proxmox", "firewall", "ipset", "create"], { required: ["--yes"] }),
      op("remove IP set", "d", ["proxmox", "firewall", "ipset", "remove"], { required: ["--yes"] }),
      op("add IP set entry", "e", ["proxmox", "firewall", "ipset", "add"], { required: ["--yes"] }),
      op("remove IP set entry", "x", ["proxmox", "firewall", "ipset", "delete"], { required: ["--yes"] }),
      op("update firewall options", "i", ["proxmox", "firewall", "options", "set"], { required: ["--yes"] }),
      // Spec 0103: creating a cluster and removing a node also ask for the name typed again, which comes from the request; joining a cluster only has a plan, and its run is always refused.
      op("update datacenter options", "i", ["proxmox", "cluster", "options", "set"], { required: ["--yes"] }),
      op("create cluster", "n", ["proxmox", "cluster", "create"], { required: ["--yes"] }),
      op("plan the entry in a cluster", "e", ["proxmox", "cluster", "join"], { required: ["--yes"] }),
      op("remove node from cluster", "d", ["proxmox", "cluster", "node", "remove"], { required: ["--yes"] }),
      op("add machine to high availability", "n", ["proxmox", "ha", "resource", "add"], { required: ["--yes"] }),
      op("update machine in high availability", "i", ["proxmox", "ha", "resource", "set"], { required: ["--yes"] }),
      op("remove machine from high availability", "d", ["proxmox", "ha", "resource", "remove"], { required: ["--yes"] }),
      op("migrate machine in high availability", "m", ["proxmox", "ha", "resource", "migrate"], { required: ["--yes"] }),
      op("relocate machine in high availability", "r", ["proxmox", "ha", "resource", "relocate"], { required: ["--yes"] }),
      op("create high availability group", "n", ["proxmox", "ha", "group", "create"], { required: ["--yes"] }),
      op("update high availability group", "i", ["proxmox", "ha", "group", "set"], { required: ["--yes"] }),
      op("remove high availability group", "d", ["proxmox", "ha", "group", "remove"], { required: ["--yes"] }),
    ],
  },
  {
    // Spec 0109 & 0110: the API and the MCP come first; the screens of the TUI and of the web are of the same spec.
    tui: "ansible", kind: "module", web: "/ansible", editions: ALL, owner: "SPEC-0109",
    data: ["projects with their environments", "groups, machines and variables with the file of each one", "names of the secrets, where each is used and where it is missing", "open secrets in the files", "state of the keys and date of the copy", "connection, facts and diagnosis", "playbooks with their tasks, tags and targets", "execution history with per-machine totals and masked events", "roles and collections with version and origin", "modules with their options and examples", "findings of the check and the difference of the correction", "templates with variables, secrets and warnings"],
    actions: ansibleActions(),
  },
  {
    // Spec 0118: managed SSH machines; web and TUI screens arrive in batches 4 and 5.
    tui: "machines", kind: "module", web: "/machines", editions: ALL, owner: "SPEC-0118",
    data: ["managed SSH machines with address, user, port, key, tags, origins, module links and last saved state", "local SSH keys with type, SHA256 fingerprint, comment, passphrase state, agent state and machines using each", "passive import previews from ssh-config, tailscale, swarm, ansible and proxmox", "confirmed host fingerprints and duplicate SSH identity warnings", "history of the machine actions with machine, action, origin, state, code and a clean summary, never the full output (spec 0119)"],
    actions: machinesActions(),
  },
  {
    tui: "service", kind: "module", web: "/settings", editions: ALL, owner: "SPEC-0033",
    data: ["state of the service", "URL", "API, Docker, key, MCP URL and color palette (/settings/appearance)"],
    actions: [
      { label: "state", command: ["service", "status"], changes: false },
      { label: "addresses", command: ["service", "url"], changes: false },
      { label: "turn accesses on and off", command: ["service", "settings"], route: "PATCH /api/v1/settings", changes: true },
      { label: "color palette", key: "c", command: ["config", "set"], route: "PATCH /api/v1/settings", changes: true },
      { label: "API key", command: ["service", "api-key", "create"], route: "POST /api/v1/settings/api-key", changes: true },
      { label: "MCP URL", command: ["service", "mcp-url"], changes: true },
      { label: "change PIN", command: ["service", "reset-pin"], changes: true },
    ],
  },
]);

/** Rows of an edition; empty outside the four editions with the web. */
export function parityRows(edition: EditionId): ParityRow[] {
  if (!PARITY_EDITIONS.includes(edition)) return [];
  return ROWS.filter((row) => row.editions.includes(edition)).map((row) => ({ ...row, actions: row.actions.filter((a) => !a.editions || a.editions.includes(edition)) }));
}

/** Command actions the web may ask through the operations route in an edition. */
export function webOperations(edition: EditionId): ParityAction[] {
  return parityRows(edition).flatMap((row) => row.actions.filter((a) => a.operation && a.command && !a.terminalOnly));
}

/**
 * True when `argv` (the words after the edition) is a command of the table
 * for that edition: it starts with the command path of an operation action
 * and carries the options that action always takes. Anything else, such as
 * `self uninstall`, is refused.
 */
export function webCommandAllowed(edition: EditionId, argv: readonly string[]): boolean {
  if (!argv.length) return false;
  return webOperations(edition).some((action) => {
    const path = action.command!;
    if (argv.length < path.length || !path.every((word, i) => argv[i] === word)) return false;
    return (action.required ?? []).every((option) => argv.includes(option));
  });
}

/** A place of a command in a surface, or the reason not to have one. */
export interface SurfacePlace {
  at?: string;
  reason?: string;
  /** Spec that delivers this place in a later batch, as `owner` in a row of the table. */
  owner?: string;
}

/** Editions with Ansible: all but Windows, where Ansible does not run. */
const ANSIBLE_EDITIONS: readonly EditionId[] = Object.freeze(["remote", "macos", "wsl", "omarchy", "linux", "server"]);

/**
 * Where each command of `ansible` is in the four surfaces of an edition (spec
 * 0109, AC-023), with the reason of each absence. The macos and wsl editions
 * have no service: no web interface there, and the MCP only over stdio.
 */
export function ansibleSurfaces(edition: EditionId): Array<{ command: string; surfaces: Record<"cli" | "tui" | "web" | "mcp", SurfacePlace> }> {
  if (!ANSIBLE_EDITIONS.includes(edition)) return [];
  const service = PARITY_EDITIONS.includes(edition);
  return ANSIBLE_SURFACES.map(({ command, web, mcp, mcpReason }) => ({
    command,
    surfaces: {
      cli: { at: `ansible ${command}` },
      tui: { at: "ansible" },
      web: !service ? { reason: "This edition has no service, so it has no web interface." }
        : web === null ? { reason: "The value is only shown in a terminal: the web shows the command to copy." }
        : { at: web === "operation" ? `operation ansible ${command}` : web },
      mcp: mcp ? { at: mcp } : { reason: mcpReason! },
    },
  }));
}

/**
 * Where each command of the groups of Proxmox is in the four surfaces of an
 * edition (spec 0108, AC-017 and NFR-004), with the reason of each absence in
 * the MCP.
 */
export function groupSurfaces(edition: EditionId): Array<{ command: string; surfaces: Record<"cli" | "tui" | "web" | "mcp", SurfacePlace> }> {
  if (!PARITY_EDITIONS.includes(edition)) return [];
  return GROUP_SURFACES.map(({ command, key, web, mcp, mcpReason }) => ({
    command,
    surfaces: {
      cli: { at: `proxmox ${command}` },
      tui: { at: `proxmox [${key}]` },
      web: { at: web === "operation" ? `operation proxmox ${command}` : web },
      mcp: mcp ? { at: mcp } : { reason: mcpReason! },
    },
  }));
}

/**
 * Where each command of the Swarm resources is in the four surfaces of an
 * edition (spec 0114, AC-024 and NFR-005), with the reason of each absence in
 * the MCP. Empty in the editions without Docker.
 */
export function swarmSurfaces(edition: EditionId): Array<{ command: string; surfaces: Record<"cli" | "tui" | "web" | "mcp", SurfacePlace> }> {
  if (!PARITY_EDITIONS.includes(edition)) return [];
  return SWARM_SURFACES.map(({ command, key, web, mcp, mcpReason }) => ({
    command,
    surfaces: {
      cli: { at: `docker ${command}` },
      tui: { at: `docker [${key}]` },
      web: { at: web === "operation" ? `operation docker ${command}` : web },
      mcp: mcp ? { at: mcp } : { reason: mcpReason! },
    },
  }));
}

/**
 * Where each command of the Docker log history is in the four surfaces of an
 * edition (spec 0115, AC-017 and NFR-005), with the reason of each absence.
 * Empty in the editions without the service.
 */
export function logHistorySurfaces(edition: EditionId): Array<{ command: string; surfaces: Record<"cli" | "tui" | "web" | "mcp", SurfacePlace> }> {
  if (!PARITY_EDITIONS.includes(edition)) return [];
  return LOG_HISTORY_SURFACES.map(({ command, key, web, mcp, mcpReason, tuiReason }) => ({
    command: `logs history ${command}`,
    surfaces: {
      cli: { at: `docker logs history ${command}` },
      tui: key ? { at: `docker [H] [${key}]` } : { reason: tuiReason! },
      web: { at: web === "operation" ? `operation docker logs history ${command}` : web },
      mcp: mcp ? { at: mcp } : { reason: mcpReason! },
    },
  }));
}

const VIEW_NAME: Record<TailscaleNetworkSurface["view"], string> = { credential: "Credential", "this machine": "This machine", network: "Network" };

/**
 * Where each command of the one Tailscale credential is in the four surfaces
 * of an edition (spec 0117, AC-025, AC-032 and NFR-005), with the reason of
 * each absence in the MCP. The TUI places follow DEC-010 and live in
 * shared/tui/tailscale-network.ts. Empty in the editions without the service.
 */
export function tailscaleNetworkSurfaces(edition: EditionId): Array<{ command: string; surfaces: Record<"cli" | "tui" | "web" | "mcp", SurfacePlace> }> {
  if (!PARITY_EDITIONS.includes(edition)) return [];
  return TAILSCALE_NETWORK_SURFACES.map(({ command, view, key, web, mcp, mcpReason, terminalOnly }) => ({
    command,
    surfaces: {
      cli: { at: `tailscale ${command}` },
      tui: { at: `tailscale ${VIEW_NAME[view]}${key ? ` [${key}]` : ""}`, ...(terminalOnly ? { reason: "DEC-008: the TUI shows the command to copy, never the key." } : {}) },
      web: terminalOnly ? { at: web, reason: "DEC-008: the web shows the command to copy, never the key." } : { at: web === "operation" ? `operation tailscale ${command}` : web },
      mcp: mcp ? { at: mcp } : { reason: mcpReason! },
    },
  }));
}

const MACHINE_VIEW_NAME: Record<MachineSurface["view"], string> = { list: "List", keys: "Keys" };

/**
 * Where each command of managed SSH machines is in the four surfaces of an
 * edition (spec 0118, AC-035, AC-042 and NFR-006), with the reason of each
 * absence in the MCP (DEC-008, DEC-009) and the TUI keys of DEC-010. Empty in
 * the editions without the module.
 */
export function machinesSurfaces(edition: EditionId): Array<{ command: string; surfaces: Record<"cli" | "tui" | "web" | "mcp", SurfacePlace> }> {
  if (!PARITY_EDITIONS.includes(edition)) return [];
  return MACHINES_SURFACES.map(({ command, view, key, web, mcp, mcpReason, terminalOnly, webReason }) => ({
    command,
    surfaces: {
      cli: { at: `machines ${command}` },
      tui: { at: `machines ${MACHINE_VIEW_NAME[view]}${key ? ` [${key}]` : ""}` },
      web: terminalOnly
        ? { reason: webReason ?? "DEC-009: the web shows the CLI command to copy because ssh-keygen asks for the passphrase in a terminal." }
        : { at: web === "operation" ? `operation machines ${command}` : web! },
      mcp: mcp ? { at: mcp } : { reason: mcpReason! },
    },
  }));
}
