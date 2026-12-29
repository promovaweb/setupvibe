/**
 * Closed catalog of the operations the API may run (spec 0031, FR-006,
 * FR-011, NFR-001 and NFR-004).
 *
 * The catalog is derived from the parity table of `shared/parity.ts` (spec
 * 0034): one entry per command of an action with `operation: true` in the
 * edition, with the options that action always takes (`--yes` of the
 * removals, `--fix` of doctor, `--url-only` of the Tailscale login,
 * `--password-stdin` of user create) added by the API. A command outside
 * that table answers 403 `command_not_allowed`, checked with
 * `webCommandAllowed` on the final argv. An entry counts for an edition only
 * when `commandShape()` finds the command there (400 `not_in_catalog`
 * otherwise), and whether its plan is a real `--dry-run` preview comes from
 * the same shape. Commands that need a terminal (`TERMINAL_ONLY`: the
 * consoles) answer 400 `not_in_catalog` and say so.
 *
 * `validateOperation` turns a request into the argv of the command:
 * arguments and options are checked against the registered tree of the
 * edition (`unknown_option`, `invalid_argument`), an argument never starts
 * with `-`, and options the API controls itself (`--dry-run`, `--json`) or
 * that read files or stdin are refused unless the action always takes them.
 * A confirmed run of `TYPED_CONFIRMATION` is refused without its typed
 * `--confirm` (specs 0091 to 0095, NFR-001); the plan does not need it.
 * `ONE_OF` refuses a request without the option that makes it a change
 * (spec 0096): `proxmox guest boot` alone is a read, not an operation.
 * `REPEATABLE_OPTIONS` take a list, which goes to the command one value per
 * line, and the cloud-init operations refuse a password (spec 0097).
 * `COMMA_OPTIONS` take a list too, which goes with commas (spec 0099).
 * The storage operations take no password in any form, nor create the types
 * that have one: the routes of `routes/proxmox.ts` do (spec 0100). Those of
 * the access control take no password and create no token, whose secret would
 * be in the stored result (spec 0101). Those of the firewall take
 * `--allow-lockout`, `--force` and `--expect` from the request, as the CLI
 * (spec 0102): the command refuses what may close the management port without
 * the first, and a list of rules that changed since the digest of the last.
 * Those of the cluster take `--confirm-name` and `--confirm-node` from the
 * request too (spec 0103): the command checks them, and refuses the entry in a
 * cluster, which only has a plan. The proxy of the datacenter is refused here
 * with a user and a password, because operations are stored. Those of the
 * physical disks take `--confirm`, of the wipe, and `--confirm-name`, of the
 * removal of a pool, from the request as well (spec 0105): without the right
 * one the command refuses, and the operation ends as failed with the reason.
 * So do `--allow-essential` of the services of a node, and `--confirm-name`
 * and `--allow-quorum-loss` of its power (spec 0106). The pools, the tags and
 * the actions on a group take `--confirm-name`, of the removal of a pool and
 * of the stop and the migration of every guest of a node, and
 * `--confirm-count`, of the actions on a group that are not a start, from the
 * request too (spec 0108): the command checks them, and a run without the
 * right one ends as failed with the reason. The run of an action on a group or
 * of a tag acts only on the guests of its plan (`SELECTION_TIED`).
 * The operations of Ansible take no value, key or phrase, nor a variable that
 * has a secret of the project, and the change and the removal of a key need the
 * name of the environment (spec 0109): `routes/ansible.ts` takes the values.
 * `tailscale credential connect` is refused with its own route and `tailscale
 * key create` with the terminal, and `tailscale enroll` always runs with
 * `--after 5`, so the answer arrives before the tailnet drops (spec 0117).
 *
 * The machine actions of spec 0119 take `--confirm-name` with every target
 * on the run of a reboot, the whole path of a `.pub` file in the
 * `--ssh-key` of remote init, and one token in each name option; `machines
 * ssh` and `machines run` are refused however they are written, with the
 * command of the CLI, and the name `runs` is refused in `machines add`.
 *
 * `MACHINE_COMMANDS` is not a catalog of the API: it tells the MCP over
 * HTTP (spec 0032) which commands change the machine, so they are recorded
 * as operations and wait for the one running.
 */
import { isAbsolute, normalize } from "node:path";
import { holdsSecret, holdsSecretInArgs, holdsSecretInTemplateVar, holdsSecretInVar } from "../../../ansible/guard.ts";
import { looksSecret } from "../../../ansible/run.ts";
import type { EditionId } from "../../../core/app/edition.ts";
import { commandShape } from "../../../core/cli/lookup.ts";
import { webCommandAllowed, webOperations } from "../../../parity.ts";
import { RESERVED_MACHINE_NAMES } from "../../../machines/store.ts";
import { carriesAccessSecret } from "../../../proxmox/access.ts";
import { carriesSecret } from "../../../proxmox/storage.ts";
import { apiError } from "../errors.ts";

export interface CatalogEntry {
  /** Command path, such as ["install"] or ["qemu", "vm", "start"]. */
  path: string[];
  /** Options always added (remove needs --yes without a terminal). */
  fixed?: string[];
  /** The command reads a secret from stdin (`--password-stdin`): the run takes `stdin_secret`. */
  stdinSecret?: boolean;
  /** TUI modules that run this command. */
  tui?: string[];
  /** Only reads: the plan is the command line. */
  readOnly?: boolean;
}

/** An entry resolved for one edition. */
export interface EditionEntry extends CatalogEntry {
  dryRun: boolean;
  options: string[];
  arguments: string[];
}

/** Commands that change the machine, for the MCP over HTTP (spec 0032); the API catalog comes from the parity table. */
export const MACHINE_COMMANDS: readonly CatalogEntry[] = Object.freeze([
  { path: ["install"], tui: ["inventory"] },
  { path: ["remove"], fixed: ["--yes"], tui: ["inventory"] },
  { path: ["update"] },
  { path: ["upgrade"], tui: ["about"] },
  { path: ["bundle", "install"], tui: ["inventory"] },
  { path: ["check"], readOnly: true },
  { path: ["doctor"], tui: ["doctor"] },
  { path: ["init"] },
  { path: ["shell", "apply"] },
  { path: ["shell", "remove"] },
  { path: ["migrate"] },
  { path: ["security", "apply"] },
  // Spec 0104: over the API they have routes of their own; the MCP sends the path of a file, and the record only has the path.
  { path: ["proxmox", "image", "upload"], fixed: ["--yes"], tui: ["proxmox"] },
  { path: ["proxmox", "snippet", "write"], fixed: ["--yes"], tui: ["proxmox"] },
  { path: ["security", "remove"] },
  { path: ["tailscale", "serve", "add"] },
  { path: ["proxmox", "connection", "add"] },
  { path: ["proxmox", "connection", "edit"] },
  { path: ["tailscale", "serve", "remove"] },
  { path: ["tailscale", "funnel", "on"] },
  { path: ["tailscale", "funnel", "off"] },
  { path: ["tailscale", "panel", "on"] },
  { path: ["tailscale", "panel", "off"] },
  { path: ["tailscale", "set"] },
  { path: ["tailscale", "up"] },
  { path: ["tailscale", "down"] },
  { path: ["tailscale", "logout"] },
  { path: ["skill", "install"] },
  { path: ["skill", "update"] },
  { path: ["skill", "remove"] },
  { path: ["user", "create"], tui: ["user"] },
  { path: ["user", "sudo"], tui: ["user"] },
  { path: ["user", "nopasswd"] },
  { path: ["pack", "install"] },
  { path: ["pack", "update"] },
  { path: ["pack", "remove"] },
  { path: ["qemu", "doctor"], tui: ["qemu"], readOnly: true },
  { path: ["qemu", "init"], tui: ["qemu"] },
  { path: ["qemu", "iso", "list"], tui: ["qemu"], readOnly: true },
  { path: ["qemu", "iso", "fetch"], tui: ["qemu"] },
  { path: ["qemu", "vm", "list"], tui: ["qemu"], readOnly: true },
  { path: ["qemu", "vm", "status"], tui: ["qemu"], readOnly: true },
  { path: ["qemu", "vm", "create"], tui: ["qemu"] },
  { path: ["qemu", "vm", "start"], tui: ["qemu"] },
  { path: ["qemu", "vm", "stop"], tui: ["qemu"] },
  { path: ["qemu", "vm", "eject"], tui: ["qemu"] },
  { path: ["qemu", "vm", "provision"], tui: ["qemu"] },
  { path: ["qemu", "vm", "rekey"], tui: ["qemu"] },
  { path: ["qemu", "vm", "remove"], tui: ["qemu"] },
]);

/**
 * Commands that need a terminal: the graphical console of a QEMU VM and the
 * console of a Proxmox guest or node, whose session carries a ticket (spec
 * 0098, DEC-003). The API cannot drive them, not even with `--link`: the
 * reads of Proxmox bring that address. The Tailscale login runs through the API only
 * as `tailscale login --url-only` (the parity table requires the option);
 * the interactive login with the QR code stays in the terminal.
 */
export const TERMINAL_ONLY: readonly string[] = Object.freeze(["qemu vm console", "proxmox guest console", "proxmox node console"]);

/**
 * Command roots the catalog never holds. `edition` left this list when
 * `edition set` gained `--dry-run` and its row of the parity table became
 * an operation (spec 0033, FR-013); the bare `edition` stays out because
 * the parity table does not list it.
 */
export const FORBIDDEN_ROOTS: readonly string[] = Object.freeze(["tui", "mcp", "service", "completion", "credentials", "config"]);

/** Options the API refuses: it sets them itself, or they read stdin or local files. */
export const BLOCKED_OPTIONS: readonly string[] = Object.freeze(["--dry-run", "--json", "--password-stdin", "--sudo-stdin", "--stdin", "--config", "--ca-file", "--cache-dir", "--reveal"]);

const ARGUMENT = /^[^\s-][^\s\0]{0,255}$/;
const VALUE = /^[^\r\n\0]{1,1024}$/;
/** A variable of a template may be a list of people with their public keys. */
const TEMPLATE_VALUE = /^[^\r\n\0]{1,16384}$/;
/** An OpenSSH public key line: type, base64 body and an optional comment. */
const SSH_PUBLIC_KEY = /^(ssh-(ed25519|rsa)|ecdsa-sha2-nistp(256|384|521)|sk-(ssh-ed25519|ecdsa-sha2-nistp256)@openssh\.com) [A-Za-z0-9+/]{40,}={0,3}( [^\r\n\0]{0,200})?$/;

/**
 * Where the text of `--confirm` comes from: an argument, by its position, or
 * an option. With `when`, only if that option is sent; with `any`, only if one
 * of those options is sent and, with `is`, its value matches.
 */
export type TypedConfirmation = number | { option: string; when: string } | { argument: number; any: ReadonlyArray<{ option: string; is?: RegExp }> };

/**
 * Commands whose real run needs a typed `--confirm`: the vmid of the forced
 * stop and of the guest removal, the snapshot name of the rollback and of the
 * snapshot removal, the volume of the backup removal, the id of the job
 * removal, the vmid of the guest that a restore replaces, only with `--force`,
 * the volume of the backup that loses its protection, the volume of the image
 * removal and the vmid of the disk removal, only when the volume goes too: with
 * `--destroy` or on an unused disk.
 */
export const TYPED_CONFIRMATION: Readonly<Record<string, TypedConfirmation>> = Object.freeze({
  "proxmox guest stop": 0,
  "proxmox guest remove": 0,
  "proxmox snapshot rollback": 1,
  "proxmox snapshot remove": 1,
  "proxmox backup remove": 0,
  "proxmox backup restore": { option: "--vmid", when: "--force" },
  "proxmox backup job remove": 0,
  "proxmox backup update": { argument: 0, any: [{ option: "--protected", is: /^false$/ }] },
  "proxmox image remove": 0,
  "proxmox guest disk remove": { argument: 0, any: [{ option: "--destroy" }, { option: "--disk", is: /^\s*unused\d+\s*$/ }] },
});

/** Options that take `true` or `false` as text: a false sent as a boolean is a value there, not an option left out. */
const STATE_OPTIONS: Readonly<Record<string, readonly string[]>> = Object.freeze({ "proxmox backup update": ["--protected"], "proxmox guest set": ["--onboot"], "proxmox guest nic add": ["--firewall"], "proxmox guest nic set": ["--firewall"] });

/** Values of a network interface that may be taken out (spec 0099). */
const NETWORK_EMPTY = ["--address", "--gateway", "--address6", "--gateway6", "--comment", "--mtu", "--ports", "--bond-primary"] as const;

/** Values of a storage that may be taken out, and the nodes, where empty is every node (spec 0100). */
const STORAGE_EMPTY = ["--nodes", "--mount-options", "--namespace", "--prune-backups", "--domain", "--fingerprint"] as const;

/** Values of a user of Proxmox that may be taken out: no groups, and an expiration that is never (spec 0101). */
const USER_EMPTY = ["--email", "--firstname", "--lastname", "--comment", "--groups", "--expire"] as const;

/** Values of a rule of the firewall that may be taken out (spec 0102). */
const RULE_EMPTY = ["--macro", "--proto", "--source", "--dest", "--sport", "--dport", "--iface", "--log", "--comment"] as const;

/** Options of the datacenter: an empty one goes back to its default (spec 0103). */
const DATACENTER_EMPTY = ["--keyboard", "--language", "--console", "--migration-type", "--migration-network", "--bwlimit", "--mac-prefix", "--email-from", "--http-proxy", "--ha-shutdown-policy", "--description", "--max-workers"] as const;

/** Options whose empty text means something: it erases the notes of the backup or the description of the guest, or takes a value out of a network interface, a storage, the access control, the firewall, the datacenter or the high availability. */
const EMPTY_OPTIONS: Readonly<Record<string, readonly string[]>> = Object.freeze({ "proxmox backup update": ["--notes"], "proxmox guest set": ["--description"], "proxmox guest cloudinit set": ["--user", "--nameserver", "--searchdomain", "--custom-user", "--custom-network", "--custom-meta", "--custom-vendor"], "proxmox network create": NETWORK_EMPTY, "proxmox network set": NETWORK_EMPTY, "proxmox storage create": STORAGE_EMPTY, "proxmox storage set": STORAGE_EMPTY, "proxmox access user create": USER_EMPTY, "proxmox access user set": USER_EMPTY, "proxmox access group create": ["--comment"], "proxmox access group set": ["--comment"], "proxmox access role set": ["--add-privs", "--remove-privs"], "proxmox access token set": ["--comment", "--expire"], "proxmox firewall rule add": RULE_EMPTY, "proxmox firewall rule set": RULE_EMPTY, "proxmox firewall group create": ["--comment"], "proxmox firewall group set": ["--comment"], "proxmox firewall alias create": ["--comment"], "proxmox firewall alias set": ["--comment"], "proxmox firewall ipset create": ["--comment"], "proxmox firewall ipset add": ["--comment"], "proxmox cluster options set": DATACENTER_EMPTY, "proxmox ha resource add": ["--group", "--comment"], "proxmox ha resource set": ["--group", "--comment"], "proxmox ha group create": ["--comment"], "proxmox ha group set": ["--comment"] });

/** Options that take `on` or `off`: a boolean is that word, not a flag. */
const SWITCH_OPTIONS: Readonly<Record<string, readonly string[]>> = Object.freeze({ "proxmox guest cloudinit set": ["--upgrade"] });

/**
 * The pools, the tags and the actions on a group (spec 0108): the selection
 * takes several tags and vmids, and the members of a pool several vmids and
 * storages.
 */
const SELECTOR_REPEATABLE = ["--tag", "--vmid"] as const;
const GROUP_REPEATABLE: Readonly<Record<string, readonly string[]>> = Object.freeze({
  "proxmox pool add": ["--vmid", "--storage"],
  "proxmox pool drop": ["--vmid", "--storage"],
  ...Object.fromEntries(["tag add", "tag remove", "bulk start", "bulk shutdown", "bulk stop", "bulk reboot", "bulk suspend"].map((command) => [`proxmox ${command}`, SELECTOR_REPEATABLE])),
});

/** Options that take a text or a list of texts; the command reads one value per line. */
const REPEATABLE_OPTIONS: Readonly<Record<string, readonly string[]>> = Object.freeze({ "ansible project init": ["--env"], "ansible host add": ["--group"], "ansible host set": ["--group", "--remove-group"], "ansible playbook run": ["--tag", "--skip-tag", "--var"], "ansible playbook simulate": ["--tag", "--skip-tag", "--var"], "ansible lint fix": ["--rule"], "ansible template apply": ["--var"], "proxmox guest cloudinit set": ["--ssh-key", "--ip", "--ip6"], "proxmox disk init": ["--expect-serial"], "proxmox disk wipe": ["--expect-serial"], "proxmox disk pool create": ["--device", "--expect-serial"], "proxmox node dns set": ["--server"], "docker network create": ["--label"], "docker volume create": ["--label"], "machines add": ["--tag"], "machines edit": ["--tag", "--untag"], "machines import": ["--address", "--rename"], ...GROUP_REPEATABLE });

/**
 * Operations whose run acts on the guests its plan listed, and only on them
 * (spec 0108, NFR-003): the vmids of the plan replace the selection of the
 * request in the run, and the service plans again before it and refuses when
 * the list is another, also with the same count. Each one names where the
 * plan has its guests: the targets of an action on a group, or the guests a
 * tag changes.
 */
export const SELECTION_TIED: Readonly<Record<string, "targets" | "changes">> = Object.freeze({
  ...Object.fromEntries(["start", "shutdown", "stop", "reboot", "suspend"].map((action) => [`proxmox bulk ${action}`, "targets" as const])),
  "proxmox tag add": "changes",
  "proxmox tag remove": "changes",
});

/** The vmids of the guests a plan of `SELECTION_TIED` acts on, in its order; undefined for another command or a plan without them. */
export function plannedGuests(command: readonly string[], plan: unknown): number[] | undefined {
  const where = SELECTION_TIED[command.join(" ")];
  if (!where) return undefined;
  const found = (plan as { data?: { plan?: Record<string, unknown> } } | null)?.data?.plan?.[where];
  if (!Array.isArray(found)) return undefined;
  const vmids = found.map((guest) => (guest as { vmid?: unknown }).vmid);
  return vmids.every((vmid) => typeof vmid === "number" && Number.isInteger(vmid)) ? (vmids as number[]) : undefined;
}

/** Options that are a check: null and false are refused, because leaving them out would run without it (spec 0105). The plan of a disk without a serial number answers null. */
const CHECK_OPTIONS: readonly string[] = Object.freeze(["--expect-serial"]);

/** Options that take a text with commas or a list of names, which goes to the command with commas. */
const COMMA_OPTIONS: Readonly<Record<string, readonly string[]>> = Object.freeze({ "proxmox network create": ["--ports", "--members"], "proxmox network set": ["--ports", "--members"], "proxmox storage create": ["--content", "--nodes"], "proxmox storage set": ["--content", "--nodes"], "proxmox access user create": ["--groups"], "proxmox access user set": ["--groups"], "proxmox access role create": ["--privs"], "proxmox access role set": ["--privs", "--add-privs", "--remove-privs"], "proxmox ha group create": ["--nodes"], "proxmox ha group set": ["--nodes"] });

/** The password of cloud-init goes through no operation (spec 0097, DEC-003): the refusal names the option, never the value. */
const PASSWORD_OPTIONS: readonly string[] = Object.freeze(["--password", "--cipassword"]);

/**
 * What an operation of the storages refuses because operations are stored
 * (spec 0100, DEC-003): the password, in any option, and the types that have
 * one. The refusals name the option, never the value.
 */
const STORAGE_PASSWORD_OPTIONS: readonly string[] = Object.freeze(["--password", "--password-stdin", "--password-env"]);
const STORAGE_PASSWORD_TYPES: readonly string[] = Object.freeze(["cifs", "pbs"]);
const STORAGE_PASSWORD_ROUTES = "send it to POST /api/v1/proxmox/:connection/storages, to create, or to PUT /api/v1/proxmox/:connection/storages/:storage/secret, to change it";

function refuseStorageSecret(option: string, value: unknown): void {
  const refuse = (message: string) => apiError("invalid_argument", message, { field: "options", option });
  if (STORAGE_PASSWORD_OPTIONS.includes(option)) throw refuse(`An operation does not take the password of a storage, because operations are stored: ${STORAGE_PASSWORD_ROUTES}.`);
  if (option === "--mount-options" && typeof value === "string" && carriesSecret(value)) throw refuse(`The mount options do not take a password: ${STORAGE_PASSWORD_ROUTES}.`);
  if (option === "--type" && typeof value === "string" && STORAGE_PASSWORD_TYPES.includes(value.trim())) throw refuse("A cifs or pbs storage is created by its own route, which takes the password and does not store it: POST /api/v1/proxmox/:connection/storages.");
}

/** The secrets of the access control go through no operation (spec 0101, DEC-003 and DEC-008): the refusals name the option, never the value. */
const TOKEN_CREATE = "proxmox access token create";
const TOKEN_SECRET_PASTED = "This has the secret of a token or a password, and operations are stored. Send only the identifier, user@realm!token, or a text without it.";

function refuseAccessSecret(key: string, option: string, value: unknown): void {
  const refuse = (message: string) => apiError("invalid_argument", message, { field: "options", option });
  if (STORAGE_PASSWORD_OPTIONS.includes(option)) {
    throw refuse(key === "proxmox access user set"
      ? "Proxmox does not take the change of a password from an API token. Change it in its web interface, or on a node with: pveum passwd <user>."
      : "An operation does not take a password, because operations are stored: a new user with one is created by POST /api/v1/proxmox/:connection/access/users.");
  }
  if ([value].flat().some((text) => typeof text === "string" && carriesAccessSecret(text))) throw refuse(TOKEN_SECRET_PASTED);
}

/** Commands that read a file of this machine: over the API the file comes in the body of a route of its own, and never in an operation, which is stored (spec 0104). */
const FILE_ROUTES: Readonly<Record<string, string>> = Object.freeze({
  "proxmox image upload": "An operation does not take a file: send it in the body of POST /api/v1/proxmox/:connection/images/upload.",
  "proxmox snippet write": "An operation does not take the content of a snippet, because it may have a password and operations are stored: send it to PUT /api/v1/proxmox/:connection/snippets/content.",
});

/**
 * The commands of the one Tailscale credential that are not operations (spec
 * 0117, FR-010 and DEC-008): the credential has a route of its own, only for a
 * session, and the entry key only leaves through a terminal.
 */
const TAILSCALE_ROUTES: Readonly<Record<string, string>> = Object.freeze({
  "tailscale credential connect": "An operation does not take the Tailscale credential, because operations are stored: send it to POST /api/v1/tailscale/credential, which takes a signed-in session.",
  "tailscale key create": "The API never creates an entry key, because its value would be in the answer and in the history of operations: run tailscale key create --reveal in a terminal of this machine. GET /api/v1/tailscale/network/key answers the plan and that command.",
});

/**
 * Commands of managed SSH machines that stay in a terminal (spec 0118,
 * FR-016, DEC-009): ssh-keygen asks for the passphrase directly in a terminal.
 */
const MACHINES_ROUTES: Readonly<Record<string, string>> = Object.freeze({
  "machines keys create": "The API never creates an SSH key, because the passphrase is asked by ssh-keygen in a terminal and never passes through SetupVibe: run machines keys create <name> in a terminal of this machine.",
});
/**
 * Commands of managed SSH machines that only a person runs in a terminal
 * (spec 0119, FR-009, DEC-008 and DEC-009): the interactive terminal and the
 * free command, which would hand root on the machines to whoever calls the
 * API. Matched on the words of the path in any case and spacing, so no
 * spelling reaches the parity table check with a plainer refusal.
 */
const MACHINES_TERMINAL: Readonly<Record<string, (edition: EditionId) => string>> = Object.freeze({
  ssh: (edition) => `machines ssh opens an interactive terminal, which the API, the web and the MCP never do: run setupvibe ${edition} machines ssh <name> in a terminal of this machine (CLI or TUI).`,
  run: (edition) => `machines run sends a free command to the machines, which the API, the web and the MCP never take: run setupvibe ${edition} machines run <names> -- <command> in a terminal of this machine (CLI or TUI).`,
});

/** Refuses `machines ssh` and `machines run` however the path is written, in the editions with the module. */
function refuseMachinesTerminal(edition: EditionId, path: readonly string[]): void {
  const words = path.flatMap((word) => word.trim().toLowerCase().split(/\s+/)).filter(Boolean);
  const message = words[0] === "machines" ? MACHINES_TERMINAL[words[1] ?? ""] : undefined;
  if (message && commandShape(edition, ["machines", "list"])) throw apiError("not_in_catalog", message(edition), { field: "command" });
}

/** An OpenSSH public key file of this machine, given by its whole path (spec 0119, remote-init). */
const PUBLIC_KEY_PATH = /^(\/|~\/)[^\r\n\0]{1,1000}\.pub$/;
/** Options of the machine actions that become a word of the command: one token that never starts with -. */
const MACHINES_TOKEN_OPTIONS: readonly string[] = Object.freeze(["--user", "--project", "--environment", "--group", "--tag", "--confirm-name"]);

const MACHINES_SECRET_OPTIONS: readonly string[] = Object.freeze(["--password", "--password-stdin", "--sudo-password", "--sudo-stdin", "--passphrase", "--passphrase-stdin", "--private-key", "--secret", "--reveal"]);
const MACHINES_SAFE_TOKEN = /^[^\s\u0000-\u001f\u007f-][^\s\u0000-\u001f\u007f]{0,252}$/;
const MACHINES_FINGERPRINT = /^SHA256:[A-Za-z0-9+/=]{16,128}$/;

/** Validates machines operations: safe target tokens, typed confirmation and trust fingerprint (spec 0118, AC-029 and AC-033). */
function checkMachinesOperation(key: string, args: string[], options: Record<string, string | true>, confirm: boolean): void {
  for (let i = 0; i < args.length; i++) {
    if (!MACHINES_SAFE_TOKEN.test(args[i]!)) {
      throw apiError("invalid_argument", "Invalid machine argument: must not start with - or contain spaces or control characters.", { field: "args", index: i });
    }
  }
  for (const field of ["--address", "--user"] as const) {
    const raw = options[field];
    if (typeof raw === "string" && (key === "machines add" || key === "machines edit") && !MACHINES_SAFE_TOKEN.test(raw)) {
      throw apiError("invalid_argument", `Invalid ${field.slice(2)}: must not start with - or contain spaces or control characters.`, { field: "options", option: field });
    }
  }
  // The plan of an add is only its command line: a reserved name is refused here, before it is stored (spec 0119: runs).
  if (key === "machines add" && RESERVED_MACHINE_NAMES.has(args[0] ?? "")) {
    throw apiError("invalid_argument", `The name ${args[0]} is reserved for a route of the machines: choose another one.`, { field: "args", index: 0 });
  }
  if (["machines update", "machines reboot", "machines remote-init", "machines ansible-inventory"].includes(key)) {
    for (const field of MACHINES_TOKEN_OPTIONS) {
      const raw = options[field];
      if (typeof raw === "string" && !MACHINES_SAFE_TOKEN.test(raw)) {
        throw apiError("invalid_argument", `Invalid ${field.slice(2)}: must not start with - or contain spaces or control characters.`, { field: "options", option: field });
      }
    }
  }
  if (key === "machines remote-init") {
    const raw = options["--ssh-key"];
    // A file of this machine: the command reads only a valid public key from it and never answers what else it has.
    if (raw !== undefined && !(typeof raw === "string" && PUBLIC_KEY_PATH.test(raw))) {
      throw apiError("invalid_argument", "Send the whole path of an OpenSSH public key file (.pub) of the machine of the service, starting with / or ~/.", { field: "options", option: "--ssh-key" });
    }
  }
  if (key === "machines reboot" && confirm) {
    const typed = typeof options["--confirm-name"] === "string" ? (options["--confirm-name"] as string).split(",").map((n) => n.trim()).filter(Boolean) : [];
    if (typed.length !== new Set(args).size || !args.every((name) => typed.includes(name)) || new Set(typed).size !== typed.length) {
      throw apiError("invalid_argument", `Rebooting requires --confirm-name with every machine name, in the plan and in the run: ${args.join(",")}.`, { field: "options", option: "--confirm-name" });
    }
  }
  if ((key === "machines remove" || key === "machines keys remove") && confirm && options["--confirm-name"] !== args[0]) {
    throw apiError("invalid_argument", "Removing requires --confirm-name equal to the machine name.", { field: "options", option: "--confirm-name" });
  }
  if (key === "machines trust") {
    const fp = options["--fingerprint"];
    if (typeof fp === "string" && !MACHINES_FINGERPRINT.test(fp)) {
      throw apiError("invalid_argument", "Invalid --fingerprint: expected SHA256:...", { field: "options", option: "--fingerprint" });
    }
    if ((confirm || options["--yes"] === true) && typeof fp !== "string") {
      throw apiError("invalid_argument", "Confirming SSH host identity through the API requires --fingerprint matching the fingerprint shown in the plan.", { field: "options", option: "--fingerprint" });
    }
  }
}

/** Internal options of the Tailscale commands that a request never sends: the detached half of enroll --after reads its job from stdin. */
const TAILSCALE_INTERNAL_OPTIONS: readonly string[] = Object.freeze(["--detached-run"]);

/** The Swarm commands that take a value (spec 0114, NFR-003 and NFR-004): operations are stored, so each has a route of its own that takes the session. */
const DOCKER_VALUE_ROUTES: Readonly<Record<string, string>> = Object.freeze({
  "docker secret create": "An operation does not take the value of a secret, because operations are stored: send it to POST /api/v1/docker/secrets, which takes a session.",
  "docker config create": "An operation does not take the content of a config, because operations are stored: send it to POST /api/v1/docker/configs, which takes a session.",
});

/**
 * The Swarm changes tied to the version of the object read in the plan (spec
 * 0114, NFR-002): the run takes that version in the option named here, and the
 * service refuses it when the object changed since the plan. The request never
 * sends the option itself.
 */
export const VERSION_TIED: Readonly<Record<string, string>> = Object.freeze({
  "docker node availability": "--node-version",
  "docker node promote": "--node-version",
  "docker node demote": "--node-version",
  "docker node label add": "--node-version",
  "docker node label remove": "--node-version",
  "docker swarm rotate": "--swarm-version",
});

/** The version a plan of `VERSION_TIED` read, or undefined for another command or a plan without it. */
export function plannedVersion(command: readonly string[], plan: unknown): number | undefined {
  if (!VERSION_TIED[command.join(" ")]) return undefined;
  const version = (plan as { data?: { version?: unknown } } | null)?.data?.version;
  return typeof version === "number" && Number.isInteger(version) && version >= 0 ? version : undefined;
}

/**
 * The commands of Ansible that take a value, a key or a phrase, or that show one
 * (spec 0109, NFR-001): operations are stored, so each has a route of its own.
 */
const ANSIBLE_ROUTES: Readonly<Record<string, string>> = Object.freeze({
  "ansible secret set": "An operation does not take the value of a secret, because operations are stored: send it to PUT /api/v1/ansible/projects/:project/secrets/:name.",
  "ansible secret show": "The API never shows the value of a secret: run ansible secret show in a terminal of this machine.",
  "ansible key set": "An operation does not take a key, because operations are stored: send it to PUT /api/v1/ansible/projects/:project/keys/:environment.",
  "ansible key export": "An operation does not take a phrase, because operations are stored: send it to POST /api/v1/ansible/projects/:project/keys/:environment/export.",
  "ansible key import": "An operation does not take a phrase, because operations are stored: send it to POST /api/v1/ansible/projects/:project/keys/:environment/import.",
});
const ANSIBLE_SECRET_OPTIONS: readonly string[] = Object.freeze(["--value", "--value-stdin", "--key", "--key-stdin", "--passphrase", "--passphrase-stdin", "--password", "--password-stdin", "--secret", "--reveal"]);
/** Commands whose argument is a folder of this machine, which may have spaces. */
const ANSIBLE_FOLDERS: readonly string[] = Object.freeze(["ansible project add", "ansible project init"]);

/** Checks the arguments of an Ansible command. No refusal repeats what came. */
function checkAnsibleArguments(key: string, args: unknown[], accepted: number): void {
  const refuse = (message: string, index: number) => apiError("invalid_argument", message, { field: "args", index });
  if (args.length > accepted) throw refuse(`This command takes ${accepted} ${accepted === 1 ? "argument" : "arguments"}. A value, a key or a phrase never goes in an operation, because operations are stored.`, accepted);
  args.forEach((arg, index) => {
    if (ANSIBLE_FOLDERS.includes(key)) {
      if (typeof arg !== "string" || !VALUE.test(arg) || !/^(\/|~\/)/.test(arg)) throw refuse("Send the whole path of the folder in the machine of the service, starting with / or ~/.", index);
    } else if (key === "ansible var set" && index === 1) {
      if (typeof arg !== "string" || !VALUE.test(arg)) throw refuse("The value of a variable is a text of one line.", index);
    } else if (typeof arg !== "string" || !ARGUMENT.test(arg)) throw refuse("Each argument is one word that does not start with -.", index);
  });
}

/** Refuses, before the operation is stored, what is or has a secret, a file outside the project and a change of a key without its environment. */
function checkAnsibleOperation(key: string, args: string[], options: Record<string, string | true>, confirm: boolean): void {
  const text = (name: string) => (typeof options[name] === "string" ? (options[name] as string) : undefined);
  const where = { project: text("--project"), environment: text("--env") };
  if (key === "ansible var set") {
    if (args.length < 2) throw apiError("invalid_argument", "Send the name and the value in args.", { field: "args", index: args.length });
    if (looksSecret(args[0]!)) throw apiError("invalid_argument", "The name of this variable looks like a secret, and this command writes open text. Send the value to PUT /api/v1/ansible/projects/:project/secrets/:name.", { field: "args", index: 0 });
    if (holdsSecret(args[1]!, where)) throw apiError("invalid_argument", "This value is or has a secret. Save it as one, and cite its variable here.", { field: "args", index: 1 });
  }
  for (let i = 0; i < args.length; i++) {
    if (key === "ansible var set" && i <= 1) continue;
    if (holdsSecret(args[i]!, where)) throw apiError("invalid_argument", "This argument is or has a secret. Save it as a secret instead.", { field: "args", index: i });
  }
  const extraVars = text("--var");
  if (extraVars !== undefined) {
    const holds = key === "ansible template apply" ? holdsSecretInTemplateVar : holdsSecretInVar;
    for (const entry of extraVars.split("\n")) {
      if (holds(entry, where)) {
        throw apiError("invalid_argument", "An extra variable has a secret name or value, and operations are stored. Save it encrypted with ansible secret set instead.", { field: "options", option: "--var" });
      }
    }
  }
  const adhocArgs = text("--args");
  if (adhocArgs !== undefined && holdsSecretInArgs(adhocArgs, where)) {
    throw apiError("invalid_argument", "The ad-hoc arguments carry a secret, and operations are stored. Save it encrypted with ansible secret set instead.", { field: "options", option: "--args" });
  }
  for (const [option, raw] of Object.entries(options)) {
    if (typeof raw !== "string" || option === "--var" || option === "--args") continue;
    if (holdsSecret(raw, where)) throw apiError("invalid_argument", "This value is or has a secret.", { field: "options", option });
  }
  const file = text("--file");
  if (file !== undefined && (isAbsolute(file) || normalize(file).split("/")[0] === "..")) throw apiError("invalid_argument", "The file is a path inside the project, from its folder or from the one of the environment.", { field: "options", option: "--file" });
  if (key === "ansible key rotate" || key === "ansible key remove") {
    if (where.environment === undefined) throw apiError("invalid_argument", "Send the environment of the key in env.", { field: "options", option: "--env" });
    if (confirm && options["--confirm-name"] !== where.environment) throw apiError("invalid_argument", "This changes what opens the secrets of the environment: send the option confirm-name equal to its name, in the plan and in the run.", { field: "options", option: "--confirm-name" });
  }
}

/** The command refuses the credential of the proxy too, but after the operation is stored (spec 0103, NFR-002): the refusal never has the value. */
function refuseProxyCredential(option: string, value: unknown): void {
  if (option !== "--http-proxy" || typeof value !== "string" || !value.includes("@")) return;
  throw apiError("invalid_argument", "The proxy does not take a user and a password: every user who can read the options of the datacenter would see them. Send http://host:port.", { field: "options", option });
}

/** Options of which a request takes exactly one, in the plan and in the run. */
const ONE_OF: Readonly<Record<string, readonly string[]>> = Object.freeze({ "proxmox guest media": ["--iso", "--eject"], "proxmox guest boot": ["--order"], "proxmox guest cloudinit drive": ["--storage", "--remove"] });

/** The text a real run must bring in `--confirm` and its name; undefined when the request needs none. */
function typedConfirmation(entry: EditionEntry, args: string[], options: Record<string, string | true>): { name: string; expected: string | true | undefined } | undefined {
  const rule = TYPED_CONFIRMATION[entry.path.join(" ")];
  if (rule === undefined) return undefined;
  if (typeof rule === "number") return { name: entry.arguments[rule]!, expected: args[rule] };
  if ("argument" in rule) {
    const applies = rule.any.some(({ option, is }) => options[option] !== undefined && (is === undefined || is.test(String(options[option]))));
    return applies ? { name: entry.arguments[rule.argument]!, expected: args[rule.argument] } : undefined;
  }
  return options[rule.when] === undefined ? undefined : { name: rule.option.slice(2), expected: options[rule.option] };
}

/** Option that hands a secret through stdin; the API adds it when the action requires it. */
export const STDIN_SECRET_OPTION = "--password-stdin";

/** Entries of the parity table for an edition, one per command path. */
function parityEntries(edition: EditionId): CatalogEntry[] {
  const byPath = new Map<string, CatalogEntry>();
  for (const action of webOperations(edition)) {
    const key = action.command!.join(" ");
    if (byPath.has(key)) continue;
    const fixed = action.required ?? [];
    byPath.set(key, { path: [...action.command!], ...(fixed.length ? { fixed: [...fixed] } : {}), ...(fixed.includes(STDIN_SECRET_OPTION) ? { stdinSecret: true } : {}), readOnly: !action.changes });
  }
  return [...byPath.values()];
}

/** Entries available in an edition: the parity table resolved against the registered commands. */
export function operationCatalog(edition: EditionId): EditionEntry[] {
  return resolve(edition, parityEntries(edition));
}

/** Commands that change the machine in an edition, for the MCP over HTTP: MACHINE_COMMANDS plus the API catalog. */
export function machineCommands(edition: EditionId): EditionEntry[] {
  const own = resolve(edition, MACHINE_COMMANDS);
  const paths = new Set(own.map((e) => e.path.join(" ")));
  return [...own, ...operationCatalog(edition).filter((e) => !paths.has(e.path.join(" ")))];
}

function resolve(edition: EditionId, entries: readonly CatalogEntry[]): EditionEntry[] {
  return entries.flatMap((entry) => {
    if (FORBIDDEN_ROOTS.includes(entry.path[0]!)) return [];
    const shape = commandShape(edition, entry.path);
    if (!shape) return [];
    return [{ ...entry, dryRun: shape.options.includes("--dry-run"), options: shape.options, arguments: shape.arguments }];
  });
}

export interface OperationRequest {
  command: unknown;
  args?: unknown;
  options?: unknown;
  /** True on the real run of a plan; only `TYPED_CONFIRMATION` reads it. */
  confirm?: unknown;
}

/** A request checked against the catalog, ready to run. */
export interface ValidOperation {
  entry: EditionEntry;
  command: string[];
  args: string[];
  /** Options with their `--` name, sorted. */
  options: Record<string, string | true>;
  /**
   * argv after the binary, for the plan or the real run; `expect` ties the run
   * to the digest of the plan, and `guests` replaces the `--vmid` of the
   * selection with the vmids of the plan (`SELECTION_TIED`), and `pinned`
   * adds the version read in the plan (`VERSION_TIED`).
   */
  argv(dryRun: boolean, expect?: string, guests?: readonly number[], pinned?: readonly string[]): string[];
  /** Key that two equal requests share. */
  key: string;
}

/**
 * Checks a request against the catalog of the edition.
 *
 * @throws ApiError not_in_catalog, unknown_option or invalid_argument
 */
export function validateOperation(edition: EditionId, request: OperationRequest): ValidOperation {
  const command = request.command;
  if (!Array.isArray(command) || !command.length || !command.every((c) => typeof c === "string")) throw apiError("usage", "command takes a list of words, such as [\"install\"].", { field: "command" });
  const path = command as string[];
  refuseMachinesTerminal(edition, path);
  if (TERMINAL_ONLY.includes(path.join(" ")) && commandShape(edition, path)) {
    throw apiError("not_in_catalog", "This command needs a terminal: a person runs it in the CLI or in the TUI. The API does not open its session.", { field: "command" });
  }
  if (path.join(" ") === TOKEN_CREATE && commandShape(edition, path)) {
    throw apiError("invalid_argument", "An operation does not create a token, because operations are stored and its secret would be too: send it to POST /api/v1/proxmox/:connection/access/tokens, which answers the secret once.", { field: "command" });
  }
  const fileRoute = FILE_ROUTES[path.join(" ")] ?? ANSIBLE_ROUTES[path.join(" ")] ?? DOCKER_VALUE_ROUTES[path.join(" ")] ?? TAILSCALE_ROUTES[path.join(" ")] ?? MACHINES_ROUTES[path.join(" ")];
  if (fileRoute !== undefined && commandShape(edition, path)) throw apiError("invalid_argument", fileRoute, { field: "command" });
  if (FORBIDDEN_ROOTS.includes(path[0]!) || !webOperations(edition).some((a) => a.command!.join(" ") === path.join(" "))) {
    throw apiError("command_not_allowed", "This command is not one the web may run: it is outside the parity table of this edition.", { field: "command" });
  }
  const entry = operationCatalog(edition).find((e) => e.path.join(" ") === path.join(" "));
  if (!entry) throw apiError("not_in_catalog", "This command is not one the API runs in this edition.", { field: "command" });
  const rawArgs = request.args ?? [];
  if (!Array.isArray(rawArgs)) throw apiError("invalid_argument", "args takes a list of words.", { field: "args" });
  if (rawArgs.length && !entry.arguments.length) throw apiError("invalid_argument", "This command takes no arguments.", { field: "args" });
  if (path[0] === "ansible") checkAnsibleArguments(path.join(" "), rawArgs, entry.arguments.length);
  else rawArgs.forEach((arg, index) => {
    if (typeof arg !== "string" || !ARGUMENT.test(arg)) throw apiError("invalid_argument", "Each argument is one word that does not start with -.", { field: "args", index });
  });
  if (path[0] === "proxmox" && path[1] === "access") {
    const index = (rawArgs as string[]).findIndex(carriesAccessSecret);
    if (index >= 0) throw apiError("invalid_argument", TOKEN_SECRET_PASTED, { field: "args", index });
  }
  const rawOptions = request.options ?? {};
  if (typeof rawOptions !== "object" || rawOptions === null || Array.isArray(rawOptions)) throw apiError("usage", "options takes an object of option names and values.", { field: "options" });
  const options: Record<string, string | true> = {};
  const key = path.join(" ");
  for (const [name, sent] of Object.entries(rawOptions as Record<string, unknown>)) {
    const option = `--${name.replace(/^-+/, "")}`;
    // An option the action always takes is added by the API; sending it too changes nothing.
    if ((entry.fixed ?? []).includes(option)) continue;
    if (key.startsWith("proxmox guest cloudinit ") && PASSWORD_OPTIONS.includes(option)) {
      throw apiError("invalid_argument", "SetupVibe never takes the password of cloud-init: give a public key in ssh-key.", { field: "options", option });
    }
    if (path[0] === "ansible" && ANSIBLE_SECRET_OPTIONS.includes(option)) {
      throw apiError("invalid_argument", "An operation does not take a value, a key or a phrase, because operations are stored: each has a route of its own under /api/v1/ansible/projects.", { field: "options", option });
    }
    if (path[0] === "machines" && MACHINES_SECRET_OPTIONS.includes(option)) {
      throw apiError("invalid_argument", "An operation for machines never accepts an SSH password, sudo password, private key or passphrase: run it in a terminal of this machine when a password is needed.", { field: "options", option });
    }
    if (VERSION_TIED[key] === option) {
      throw apiError("unknown_option", "The service sends the version read in the plan itself: plan the operation and run it with the plan_id.", { field: "options", option });
    }
    if (path[0] === "tailscale" && TAILSCALE_INTERNAL_OPTIONS.includes(option)) {
      throw apiError("unknown_option", "This option is not accepted for this command through the API.", { field: "options", option });
    }
    if (key.startsWith("proxmox storage ")) refuseStorageSecret(option, sent);
    if (key.startsWith("proxmox access ")) refuseAccessSecret(key, option, sent);
    if (key === "proxmox cluster options set") refuseProxyCredential(option, sent);
    if (!/^--[a-z][a-z0-9-]{0,40}$/.test(option) || BLOCKED_OPTIONS.includes(option) || !entry.options.includes(option)) {
      throw apiError("unknown_option", "This option is not accepted for this command through the API.", { field: "options", option: /^--[a-z][a-z0-9-]{0,40}$/.test(option) ? option : "invalid" });
    }
    if (CHECK_OPTIONS.includes(option) && (sent === null || sent === false)) {
      throw apiError("invalid_argument", "This option takes the serial number that the plan showed. A disk that reports none cannot be checked: leave the option out only after looking at its model and size.", { field: "options", option });
    }
    const takesList = COMMA_OPTIONS[key]?.includes(option) === true;
    const listed = takesList && Array.isArray(sent) ? sent : undefined;
    if ((takesList && sent === true) || (listed && !listed.every((item) => typeof item === "string" && VALUE.test(item) && !item.includes(",")))) {
      throw apiError("invalid_argument", "This option takes a text with commas or a list of names.", { field: "options", option });
    }
    const value = listed ? listed.join(",") : typeof sent !== "boolean" ? sent : STATE_OPTIONS[key]?.includes(option) ? String(sent) : SWITCH_OPTIONS[key]?.includes(option) ? (sent ? "on" : "off") : sent;
    if (value === false || value === undefined || value === null) continue;
    if (REPEATABLE_OPTIONS[key]?.includes(option)) {
      const lines: unknown[] = Array.isArray(value) ? value : typeof value === "string" ? value.split("\n") : [];
      const accepted = option === "--ssh-key" ? SSH_PUBLIC_KEY : key === "ansible template apply" ? TEMPLATE_VALUE : VALUE;
      if (!lines.length || !lines.every((line) => typeof line === "string" && accepted.test(line))) {
        throw apiError("invalid_argument", option === "--ssh-key" ? "Send the SSH public keys themselves, a text or a list of texts, not file paths." : "This option takes a text or a list of texts.", { field: "options", option });
      }
      options[option] = lines.join("\n");
      continue;
    }
    // `--ssh-key` takes a key or a file on the CLI; through the API only the key text, never a path on the server.
    // `machines remote-init` takes the path of a public key file, checked with the other machines options.
    if (option === "--ssh-key" && key !== "machines remote-init" && !(typeof value === "string" && SSH_PUBLIC_KEY.test(value))) {
      throw apiError("invalid_argument", "Send the SSH public key itself, not a file path.", { field: "options", option });
    }
    if (value === true) options[option] = true;
    else if (value === "" && EMPTY_OPTIONS[key]?.includes(option)) options[option] = "";
    else if ((typeof value === "string" || typeof value === "number") && VALUE.test(String(value))) options[option] = String(value);
    else throw apiError("invalid_argument", "Option values are true, false, text or a number.", { field: "options", option });
  }
  const sorted = Object.fromEntries(Object.entries(options).sort(([a], [b]) => a.localeCompare(b)));
  const args = rawArgs as string[];
  if (path[0] === "ansible") checkAnsibleOperation(key, args, sorted, request.confirm === true);
  if (path[0] === "machines") checkMachinesOperation(key, args, sorted, request.confirm === true);
  const oneOf = ONE_OF[key];
  if (oneOf && oneOf.filter((option) => sorted[option] !== undefined).length !== 1) {
    throw apiError("invalid_argument", oneOf.length === 1 ? `This operation needs the option ${oneOf[0]!.slice(2)}.` : `This operation takes one of the options ${oneOf.map((o) => o.slice(2)).join(" and ")}, and only one.`, { field: "options", option: oneOf[0] });
  }
  const typed = typedConfirmation(entry, args, sorted);
  // A flag without a value (`true`) is never the typed text.
  if (request.confirm === true && typed && (typeof typed.expected !== "string" || sorted["--confirm"] !== typed.expected)) {
    throw apiError("invalid_argument", `This command deletes data, cuts the power or takes a protection off: send the option confirm equal to its ${typed.name}, in the plan and in the run.`, { field: "options", option: "--confirm" });
  }
  // A value that is empty or starts with - (a description, for example) only reaches the command as --name=value.
  const optionWords = (options: Record<string, string | true>) => Object.entries(options).flatMap(([name, value]) => (value === true ? [name] : value === "" || value.startsWith("-") ? [`${name}=${value}`] : [name, value]));
  const optionArgs = optionWords(sorted);
  const pinned = (guests: readonly number[]) => optionWords(Object.fromEntries(Object.entries({ ...sorted, "--vmid": guests.join("\n") }).sort(([a], [b]) => a.localeCompare(b))));
  // The value of a variable may have spaces or start with a hyphen.
  const words = key === "ansible var set" ? [args[0]!, `--value=${args[1]}`] : args;
  if (!webCommandAllowed(edition, [...path, ...words, ...optionArgs, ...(entry.fixed ?? [])])) {
    throw apiError("command_not_allowed", "This command is not one the web may run: it is outside the parity table of this edition.", { field: "command" });
  }
  return {
    entry,
    command: path,
    args,
    options: sorted,
    argv: (dryRun, expect, guests, version) => [edition, ...path, ...words, ...(guests === undefined ? optionArgs : pinned(guests)), ...(version ?? []), ...(expect === undefined ? [] : ["--expect", expect]), ...(entry.fixed ?? []), ...(dryRun ? ["--dry-run"] : []), "--json"],
    key: JSON.stringify({ command: path, args, options: sorted }),
  };
}
