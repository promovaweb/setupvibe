/**
 * Connection test, facts and diagnosis of an Ansible project (spec 0109,
 * FR-004).
 *
 * `ping` and `facts` run `ansible -m ping` and `-m setup` with the answer in
 * JSON, which comes from the callback of the collection `ansible.posix`. Each
 * machine gets its own state, so one that is down never hides the others. The
 * SSH identity check is never turned off: a server that changed identity is
 * refused and explained.
 */
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import { readProjectFile } from "./files.ts";
import { EnvironmentFiles, readInventory, sourceArgs, type InventoryReading } from "./inventory.ts";
import { configValue, projectExists, readContent, type AnsibleEnvironment, type AnsibleProject } from "./projects.ts";
import { ansibleFailure, environmentKey, failureText, installHint, MASK, Masker, runAnsible, type AnsibleDeps, type AnsibleResult } from "./run.ts";

/** `reached` answered, `refused` did not let in, `down` did not answer and `failed` let in but could not run the module. */
export type HostStatus = "reached" | "refused" | "down" | "failed";
export type HostReason = "access" | "sudo" | "identity-changed" | "identity-unknown" | "unreachable" | "no-python" | "remote-folder" | "module";

export interface HostCheck {
  host: string;
  status: HostStatus;
  reason: HostReason | null;
  /** Time of the check. Ansible measures the task, so machines tested together share it. */
  durationMs: number | null;
  message: string | null;
}

interface HostResult {
  unreachable?: boolean;
  failed?: boolean;
  msg?: unknown;
  module_stderr?: unknown;
  rc?: unknown;
  ansible_facts?: Record<string, any>;
}

interface PlayOutput {
  plays: Array<{ tasks: Array<{ duration?: { start?: string; end?: string }; hosts: Record<string, HostResult> }> }>;
}

/** Turns the message of a machine into its state. SSH reports everything as unreachable, so the text decides. */
function classify(result: HostResult): Pick<HostCheck, "status" | "reason"> {
  const text = `${String(result.msg ?? "")}\n${String(result.module_stderr ?? "")}`;
  if (/REMOTE HOST IDENTIFICATION HAS CHANGED|host key for .* has changed/i.test(text)) return { status: "refused", reason: "identity-changed" };
  if (/Host key verification failed|authenticity of host/i.test(text)) return { status: "refused", reason: "identity-unknown" };
  if (/missing sudo password|incorrect (sudo|become) password|a password is required|sorry, try again/i.test(text)) return { status: "refused", reason: "sudo" };
  // Ansible names both possibilities here, but the login already worked.
  if (/Failed to create temporary directory/i.test(text)) return { status: "failed", reason: "remote-folder" };
  if (/Permission denied|Too many authentication failures|Authentication fail|invalid\/incorrect password/i.test(text)) return { status: "refused", reason: "access" };
  if (result.unreachable) return { status: "down", reason: "unreachable" };
  if (/interpreter .*not found|python[\d.]*: (not found|No such file)|python[\d.]*: command not found/i.test(text)) return { status: "failed", reason: "no-python" };
  if (result.failed) return { status: "failed", reason: "module" };
  return { status: "reached", reason: null };
}

/** Address as `ssh-keygen -R` takes it: with brackets and the port when it is not 22, because known_hosts keeps it that way. */
function knownHost(host: string, known: { address?: unknown; port?: unknown } | undefined): string {
  const address = known?.address === MASK ? "<address>" : String(known?.address ?? host);
  const port = known?.port === MASK ? "<port>" : String(known?.port ?? 22);
  return port === "22" ? address : `"[${address}]:${port}"`;
}

/** What a person can do about each reason. `known` is the machine as the inventory has it. */
export function reasonHint(reason: HostReason, host: string, known?: { address?: unknown; port?: unknown }): string {
  switch (reason) {
    case "access": return "The machine did not accept the login: check the user and the SSH key.";
    case "sudo": return "The machine asks for a sudo password: save it with ansible secret set.";
    case "identity-changed": return `The SSH identity of ${host} is not the known one. It may be a new installation or someone in the middle: confirm it with whoever runs the machine, then drop the old one with ssh-keygen -R ${knownHost(host, known)} and connect once with ssh.`;
    case "identity-unknown": return `The SSH identity of ${host} is not known yet: connect once with ssh and check it.`;
    case "unreachable": return "The machine did not answer: check that it is on, the address and the port.";
    case "no-python": return "The machine has no Python for Ansible: install python3 on it.";
    case "remote-folder": return "The user cannot create the temporary folder of Ansible on the machine: check the disk, the home folder and remote_tmp.";
    case "module": return "The machine let Ansible in, but the module failed.";
  }
}

/** Refuses a `--limit` that would read a file, or that is not a pattern. */
export function validateLimit(limit: string): string {
  if (!/^[\w.*:,!&~[\]-]+$/.test(limit) || limit.startsWith("-")) throw error.usage(`Invalid --limit "${limit}". Use machines or groups, such as web, web-01 or web:!web-02.`, { option: "--limit" });
  return limit;
}

/** Runs one module on the machines and returns the masked play. */
async function runModule(reading: InventoryReading, project: AnsibleProject, environment: AnsibleEnvironment, module: string, limit: string | undefined, deps: AnsibleDeps): Promise<{ result: AnsibleResult; hosts: HostCheck[]; facts: Record<string, Record<string, any>> }> {
  const result = await runAnsible("ansible", ["all", ...sourceArgs(environment), ...(limit === undefined ? [] : [`--limit=${limit}`]), "-m", module], { project: project.name, path: project.path, environment: environment.name }, {
    masker: reading.files.masker,
    shape: "play",
    // The ad hoc command only uses another output when it may load callbacks.
    env: { ANSIBLE_STDOUT_CALLBACK: "json", ANSIBLE_LOAD_CALLBACK_PLUGINS: "1" },
  }, deps);
  const play = result.json as PlayOutput | undefined;
  if (!play && /no hosts to target|No hosts matched|Could not match supplied host pattern/i.test(result.stderr)) {
    throw error.notFound(limit === undefined ? `The environment ${environment.name} has no machine.` : `No machine of ${environment.name} matches "${limit}".`, { limit: limit ?? null });
  }
  if (!play) throw ansibleFailure("Ansible could not run", result);
  const hosts: HostCheck[] = [];
  const facts: Record<string, Record<string, any>> = {};
  for (const task of play.plays.flatMap((p) => p.tasks)) {
    const spent = Date.parse(task.duration?.end ?? "") - Date.parse(task.duration?.start ?? "");
    for (const [host, outcome] of Object.entries(task.hosts)) {
      const { status, reason } = classify(outcome);
      const message = status === "reached" ? null : String(outcome.msg ?? outcome.module_stderr ?? "").replace(/\s+/g, " ").trim().slice(0, 500) || null;
      hosts.push({ host, status, reason, durationMs: Number.isFinite(spent) ? spent : null, message });
      if (outcome.ansible_facts) facts[host] = outcome.ansible_facts;
    }
  }
  if (!hosts.length) throw error.notFound(limit === undefined ? `The environment ${environment.name} has no machine.` : `No machine of ${environment.name} matches "${limit}".`, { limit: limit ?? null });
  return { result, hosts: hosts.sort((a, b) => (a.host < b.host ? -1 : 1)), facts };
}

/** A line of the project that turns the SSH identity check off, over what SetupVibe asks. */
export interface IdentityWarning {
  file: string;
  line: number;
  message: string;
}

const SSH_ARGUMENTS = /^(ansible_)?(ssh_args|ssh_common_args|ssh_extra_args|scp_extra_args|sftp_extra_args)$/;
const CHECK_OFF = /StrictHostKeyChecking["']?[\s=]+["']?(no|off)\b|UserKnownHostsFile["']?[\s=]+["']?\/dev\/null/i;
const VARIABLE_OFF = /^ansible_(ssh_)?host_key_checking$/;

/**
 * Lines of ansible.cfg and of the files of the environments that turn the SSH
 * identity check off. The arguments of ssh and the variables of a machine win
 * over `ANSIBLE_HOST_KEY_CHECKING`, so a person has to know. The value is not
 * repeated: it may hold more than this option.
 */
export function identityWarnings(project: AnsibleProject, environments: EnvironmentFiles[]): IdentityWarning[] {
  const found = new Map<string, IdentityWarning>();
  const add = (file: string, line: number, name: string) => {
    found.set(`${file}:${line}`, { file, line, message: `${file}:${line} turns the SSH identity check off (${name}), and it wins over SetupVibe: another server can answer in the place of yours.` });
  };
  let option = "";
  for (const [i, line] of (readProjectFile(project.path, "ansible.cfg") ?? "").split(/\r?\n/).entries()) {
    if (/^\s*[#;]/.test(line) || !line.trim()) continue;
    // An indented line goes on with the option above.
    if (!/^\s/.test(line)) option = /^([\w-]+)\s*[=:]/.exec(line)?.[1] ?? "";
    if (SSH_ARGUMENTS.test(option) && CHECK_OFF.test(line)) add("ansible.cfg", i + 1, option);
  }
  for (const files of environments) {
    for (const v of files.everyVariable()) {
      if (SSH_ARGUMENTS.test(v.name) ? CHECK_OFF.test(String(v.value)) : VARIABLE_OFF.test(v.name) && /^(false|no|off|0)$/i.test(String(v.value))) add(v.file, v.line, v.name);
    }
  }
  return [...found.values()];
}

export interface PingResult {
  project: string;
  environment: string;
  limit: string | null;
  reached: number;
  failed: number;
  /** Each machine with what to do about its reason, null when it was reached. */
  hosts: Array<HostCheck & { solution: string | null }>;
  warnings: IdentityWarning[];
}

/** Tests the connection with every machine, or with the ones of `limit`. */
export async function pingHosts(project: AnsibleProject, environment: AnsibleEnvironment, limit: string | undefined, deps: AnsibleDeps = {}): Promise<PingResult> {
  if (limit !== undefined) validateLimit(limit);
  // The inventory teaches the mask what Ansible may print.
  const reading = await readInventory(project, environment, deps);
  const { hosts } = await runModule(reading, project, environment, "ping", limit, deps);
  const reached = hosts.filter((h) => h.status === "reached").length;
  const checks = hosts.map((h) => ({ ...h, solution: h.reason && reasonHint(h.reason, h.host, reading.host(h.host)) }));
  return { project: project.name, environment: environment.name, limit: limit ?? null, reached, failed: hosts.length - reached, hosts: checks, warnings: identityWarnings(project, [reading.files]) };
}

export interface HostDisk {
  mount: string;
  device: string;
  type: string;
  sizeBytes: number;
  freeBytes: number;
}

export interface HostFacts {
  host: string;
  hostname: string | null;
  system: string | null;
  version: string | null;
  kernel: string | null;
  architecture: string | null;
  processor: string | null;
  cores: number | null;
  memoryBytes: number | null;
  memoryFreeBytes: number | null;
  disks: HostDisk[];
  addresses: string[];
  python: string | null;
}

const text = (value: unknown) => (typeof value === "string" && value ? value : null);
const count = (value: unknown) => (typeof value === "number" ? value : null);
const megabytes = (value: unknown) => (typeof value === "number" ? value * 1024 * 1024 : null);

/** The fields a person reads. The rest of the facts, which includes the environment of the user, is dropped. */
function pickFacts(host: string, f: Record<string, any>): HostFacts {
  // Linux gives [number, vendor, model] for each processor, and macOS only the model.
  const processors: unknown[] = Array.isArray(f.ansible_processor) ? f.ansible_processor : [f.ansible_processor];
  const model = processors.filter((p): p is string => typeof p === "string" && !/^\d+$/.test(p)).sort((a, b) => b.length - a.length)[0];
  return {
    host,
    hostname: text(f.ansible_hostname),
    system: text(f.ansible_distribution),
    version: text(f.ansible_distribution_version),
    kernel: text(f.ansible_kernel),
    architecture: text(f.ansible_architecture),
    processor: model ?? null,
    cores: count(f.ansible_processor_vcpus) ?? count(f.ansible_processor_cores),
    memoryBytes: megabytes(f.ansible_memtotal_mb),
    memoryFreeBytes: megabytes(f.ansible_memfree_mb),
    disks: ((f.ansible_mounts ?? []) as Array<Record<string, any>>).filter((m) => typeof m.size_total === "number" && m.size_total > 0)
      .map((m) => ({ mount: String(m.mount), device: String(m.device), type: String(m.fstype), sizeBytes: m.size_total as number, freeBytes: count(m.size_available) ?? 0 })),
    addresses: [...(f.ansible_all_ipv4_addresses ?? []), ...(f.ansible_all_ipv6_addresses ?? [])].map(String),
    python: text(f.ansible_python_version),
  };
}

/** Reads the system, the hardware and the addresses of one machine. */
export async function readFacts(project: AnsibleProject, environment: AnsibleEnvironment, host: string, deps: AnsibleDeps = {}): Promise<{ facts: HostFacts; warnings: IdentityWarning[] }> {
  const reading = await readInventory(project, environment, deps);
  const known = reading.host(host);
  if (!known) throw error.notFound(`No machine "${host}" in ${environment.name}.`, { host });
  const { hosts, facts } = await runModule(reading, project, environment, "setup", host, deps);
  const check = hosts.find((h) => h.host === host);
  if (!check || check.status !== "reached" || !facts[host]) {
    const reason = check?.reason ?? "module";
    throw error.network(`Could not read ${host}. ${reasonHint(reason, host, known)}${check?.message ? ` Ansible said: ${check.message}` : ""}`, { host, status: check?.status ?? "failed", reason });
  }
  return { facts: pickFacts(host, facts[host]), warnings: identityWarnings(project, [reading.files]) };
}

/* ------------------------------------------------------------------ Doctor */

export interface DoctorCheck {
  id: string;
  status: "ok" | "warn" | "fail";
  message: string;
  /** What to do, null when there is nothing. */
  solution: string | null;
}

export interface DoctorResult {
  project: string;
  checks: DoctorCheck[];
}

/** Version of ansible-core the recorded outputs come from: older ones, and another major one, are not tested. */
const TESTED_CORE = { major: 2, minor: 19 };

const reasonOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Checks the installation and the project. Each problem has its solution. */
export async function diagnose(project: AnsibleProject, deps: AnsibleDeps = {}): Promise<DoctorResult> {
  const checks: DoctorCheck[] = [];
  const add = (id: string, status: DoctorCheck["status"], message: string, solution: string | null = null) => { checks.push({ id, status, message, solution }); };
  const command = `${manifest.bin} ${manifest.edition} ansible`;
  const exists = projectExists(project);
  const target = { project: project.name, path: exists ? project.path : "/" };

  let installed = true;
  try {
    const version = await runAnsible("ansible", ["--version"], target, { masker: new Masker(), timeoutMs: 60_000 }, deps);
    const core = /core (\d+)\.(\d+)[\w.]*/.exec(version.stdout);
    const range = `tested with ansible-core ${TESTED_CORE.major}.${TESTED_CORE.minor} and later ${TESTED_CORE.major}.x`;
    if (!core) add("ansible", "fail", `Ansible does not answer its version: ${failureText(version)}`, `Install it again with: ${installHint()}`);
    else if (Number(core[1]) !== TESTED_CORE.major || Number(core[2]) < TESTED_CORE.minor) add("ansible", "warn", `ansible-core ${core[0].slice(5)}, ${range}.`, `Update it with: ${installHint()}`);
    else add("ansible", "ok", `ansible-core ${core[0].slice(5)}, ${range}.`);
  } catch (e) {
    if (!(e instanceof AppError) || e.code !== ExitCode.NOT_FOUND) throw e;
    installed = false;
    add("ansible", "fail", "Ansible is not installed.", `Install it with: ${installHint()}`);
  }

  if (!exists) {
    add("folder", "fail", `The folder is gone: ${project.path}.`, `Point to the new place with: ${command} project add <folder> --name ${project.name}`);
    return { project: project.name, checks };
  }
  const content = readContent(project.path);
  if (!content.config) add("config", "warn", "There is no ansible.cfg.", "Create one with [defaults] and the inventory, so the project also works without SetupVibe.");
  else {
    const config = readProjectFile(project.path, "ansible.cfg") ?? "";
    const unchecked = /^(false|no|0|off)$/i.test(configValue(config, "host_key_checking") ?? "");
    if (unchecked) add("config", "warn", "ansible.cfg turns the SSH identity check off (host_key_checking).", "Take that line out: without the check another server can answer in the place of yours. SetupVibe keeps it on.");
    else add("config", "ok", "ansible.cfg found.");
  }
  content.warnings.forEach((message, i) => add(`inventory-path:${i + 1}`, "warn", message, "Keep the inventory inside the project."));
  if (!content.environments.length) add("environments", "fail", "The project has no inventory.", "Create inventory/<environment>/hosts.yml.");

  const readable = content.environments.flatMap((environment) => {
    try {
      const files = new EnvironmentFiles(project, environment);
      identityWarnings(project, [files]);
      return [files];
    } catch (e) {
      // The check of the environment, below, tells what is wrong with it.
      if (!(e instanceof AppError)) throw e;
      return [];
    }
  });
  identityWarnings(project, readable).forEach((w, i) => add(`ssh-identity:${i + 1}`, "warn", w.message, "Take the option out of that line and connect once with ssh to each new server."));

  for (const environment of content.environments) {
    const { name } = environment;
    const hasKey = environmentKey(project.name, name) !== undefined;
    const flags = `--project ${project.name} --env ${name}`;
    let key = hasKey ? "ok" : "not-needed";
    if (installed) {
      try {
        const { inventory } = await readInventory(project, environment, deps);
        key = inventory.key;
        const machines = `${inventory.hosts.length} ${inventory.hosts.length === 1 ? "machine" : "machines"}`;
        if (inventory.warnings.length) add(`environment:${name}`, "fail", inventory.warnings.join(" "), "Fix the file and run the check again.");
        else add(`environment:${name}`, "ok", `${machines} in ${environment.sources.join(", ")}.`);
      } catch (e) {
        add(`environment:${name}`, "fail", reasonOf(e), "Fix the inventory and run the check again.");
        continue;
      }
    }
    if (key === "missing") add(`key:${name}`, "fail", `The key of ${name} is not in the vault, and there are encrypted files.`, `Save it with: ${command} key set ${flags} --key-stdin`);
    else if (key === "wrong") add(`key:${name}`, "fail", `The key of ${name} does not open its files.`, `Save the right one with: ${command} key set ${flags} --key-stdin`);
    else if (key === "external") add(`key:${name}`, "warn", `The files of ${name} open by the configuration of the project, not by the vault of SetupVibe.`, `Save the key with: ${command} key set ${flags} --key-stdin`);
    else if (hasKey && !project.keyExports[name]) add(`key:${name}`, "warn", `The key of ${name} has no copy: without it the secrets do not open.`, `Export it with: ${command} key export ${flags} --out <file>`);
    else if (hasKey) add(`key:${name}`, "ok", `The key of ${name} opens its files; exported on ${project.keyExports[name]!.slice(0, 10)}.`);
  }

  if (installed) {
    const listed = await runAnsible("ansible-galaxy", ["collection", "list", "--format", "json"], target, { masker: new Masker(), timeoutMs: 120_000 }, deps).catch((e: unknown) => {
      if (e instanceof AppError && e.code === ExitCode.NOT_FOUND) return undefined;
      throw e;
    });
    const present = new Map(Object.values((listed?.json ?? {}) as Record<string, Record<string, { version?: string }>>).flatMap((folder) => Object.entries(folder)).map(([name, c]) => [name, c?.version ?? "?"]));
    if (!listed?.json) add("collections", "warn", "Ansible did not list the installed collections.", "Check ansible-galaxy collection list.");
    else {
      // The JSON output of ping and facts comes from ansible.posix.
      const wanted = [...content.collections.map((c) => c.name), ...(content.collections.some((c) => c.name === "ansible.posix") ? [] : ["ansible.posix"])];
      for (const name of wanted) {
        const version = present.get(name);
        if (version === undefined) add(`collection:${name}`, "fail", `The collection ${name} is missing.`, `Install it with: ansible-galaxy collection install ${name}`);
        else add(`collection:${name}`, "ok", `${name} ${version}.`);
      }
    }
  }
  return { project: project.name, checks };
}
