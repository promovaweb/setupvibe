/**
 * Console of Proxmox guests and nodes (spec 0098): the address in the web
 * interface of Proxmox and the text session in the terminal.
 *
 * `consoleOf` and `nodeConsoleOf` only build data, for the reads of
 * `resources.ts`. `attachGuestConsole` and `attachNodeConsole` open a session
 * for a person in a terminal: through the API, `termproxy` gives a ticket and
 * the WebSocket carries the terminal, in the protocol of the xterm.js of
 * Proxmox; on the node itself, `qm terminal` and `pct console` run attached.
 *
 * The ticket lives only in the memory of the session. The address never has
 * it, nothing here writes a log, and every error goes through `maskSession`:
 * Bun quotes the address of a WebSocket, with the ticket, when it fails.
 */
import { z } from "zod";
import { error } from "../core/app/errors.ts";
import { manifest } from "../core/app/manifest.ts";
import { isRoot as runningAsRoot } from "../exec/runner.ts";
import { apiAccess, openTransport, type ProxmoxConnection, type ProxmoxDeps } from "./connections.ts";
import { getGuest, guestPath, listNodeAddresses, listNodes, type ProxmoxGuest, type ProxmoxNode } from "./resources.ts";
import { throughTailnet } from "./tailnet.ts";
import { apiHeaders, apiTls, networkFailure, ProxmoxError, REQUEST_TIMEOUT_MS, type ConnectionOrigin, type ProxmoxParams, type ProxmoxTransport } from "./transport.ts";

/* ----------------------------------------------------------------- Address */

export const CONSOLE_KINDS = ["container", "serial", "graphical"] as const;
export type ConsoleKind = (typeof CONSOLE_KINDS)[number];
export const CONSOLE_REASONS = ["stopped", "template", "no-serial"] as const;
export type ConsoleReason = (typeof CONSOLE_REASONS)[number];
/** `cmode` of a container: a terminal with a login, `/dev/console`, or a shell without a login. */
export const CONSOLE_MODES = ["tty", "console", "shell"] as const;
export type ConsoleMode = (typeof CONSOLE_MODES)[number];

export interface GuestConsole {
  /** `serial` is a VM with a serial port, which has the graphical console too. */
  kind: ConsoleKind;
  /** Console mode of a container; null on a VM. */
  mode: ConsoleMode | null;
  /** Whether a text session can be opened now. */
  text: boolean;
  /** Why it cannot; null when it can. */
  reason: ConsoleReason | null;
  /** Address in the web interface of Proxmox, which asks for its login; null without an address of the node. */
  url: string | null;
  /** Command that opens the text session; null on a VM without a serial port. */
  command: string | null;
}

export interface NodeConsole {
  url: string | null;
  command: string;
  online: boolean;
}

type ConsoleGuest = Pick<ProxmoxGuest, "vmid" | "name" | "type" | "node" | "status" | "template"> & { /** Whether `serial0` is a socket. */ serial: boolean; /** `cmode` of the configuration; null leaves the default of Proxmox. */ cmode: string | null };

/** Parameters encoded as the interface of Proxmox does it, with `%20` for a space. */
const addressOf = (origin: ConnectionOrigin, params: Array<[string, string | number]>) =>
  origin.url === null ? null : `${origin.url}/?${params.map(([name, value]) => `${name}=${encodeURIComponent(value)}`).join("&")}`;

const commandOf = (origin: ConnectionOrigin, target: string) => `${manifest.bin} proxmox ${target}${origin.only ? "" : ` --connection ${origin.name}`}`;

export function consoleOf(origin: ConnectionOrigin, guest: ConsoleGuest): GuestConsole {
  const { vmid, name, type, node } = guest;
  const kind: ConsoleKind = type === "lxc" ? "container" : guest.serial ? "serial" : "graphical";
  const reason: ConsoleReason | null = guest.template ? "template" : guest.status !== "running" ? "stopped" : kind === "graphical" ? "no-serial" : null;
  const viewer: Array<[string, string | number]> = type === "lxc" ? [["console", "lxc"], ["xtermjs", 1]] : [["console", "kvm"], ["novnc", 1]];
  return {
    kind,
    mode: type === "lxc" ? (CONSOLE_MODES.find((mode) => mode === guest.cmode) ?? "tty") : null,
    text: reason === null,
    reason,
    url: addressOf(origin, [...viewer, ["vmid", vmid], ["vmname", name], ["node", node], ...(type === "lxc" ? [] : [["resize", "off"] as [string, string]])]),
    command: reason === "no-serial" ? null : commandOf(origin, `guest console ${vmid}`),
  };
}

/** Whether the console that opens now is the one of a container that asks for its login. */
export const asksContainerLogin = ({ mode, text }: Pick<GuestConsole, "mode" | "text">) => text && mode !== null && mode !== "shell";

/** What to know before the login of a container: SetupVibe creates it without a password. */
export const containerLoginNote = (vmid: number) => `The console asks for the login of the container. If it was created without a password, enter it from its node with \`pct enter ${vmid}\`.`;

export function nodeConsoleOf(origin: ConnectionOrigin, node: Pick<ProxmoxNode, "name" | "status">): NodeConsole {
  return {
    url: addressOf(origin, [["console", "shell"], ["xtermjs", 1], ["node", node.name]]),
    command: commandOf(origin, `node console ${node.name}`),
    online: node.status === "online",
  };
}

/* ------------------------------------------------------------ Dependencies */

/** What a session sends through; closing twice is harmless. */
export interface ConsoleSocket {
  send(data: string | Uint8Array): void;
  close(): void;
}

export interface ConsoleSocketEvents {
  open(): void;
  message(data: Uint8Array): void;
  error(e: unknown): void;
  close(): void;
}

export type OpenConsoleSocket = (url: string, init: { headers: Record<string, string>; tls?: { rejectUnauthorized: boolean } }, on: ConsoleSocketEvents) => ConsoleSocket;

/** The terminal of the person. `onData` and `onResize` return what stops them. */
export interface ConsoleTerminal {
  readonly isTTY: boolean;
  readonly columns: number;
  readonly rows: number;
  setRawMode(on: boolean): void;
  onData(listener: (data: Uint8Array) => void): () => void;
  onResize(listener: () => void): () => void;
  write(data: string | Uint8Array): void;
}

/** Timers; each returns what cancels it. */
export interface ConsoleSchedule {
  after(ms: number, run: () => void): () => void;
  every(ms: number, run: () => void): () => void;
}

/** Everything a session touches, replaceable in tests. */
export interface ConsoleDeps {
  openSocket?: OpenConsoleSocket;
  terminal?: ConsoleTerminal;
  schedule?: ConsoleSchedule;
  /** Runs a program attached to the terminal and returns its exit code. */
  runProgram?: (argv: string[]) => Promise<number>;
}

const openWebSocket: OpenConsoleSocket = (url, init, on) => {
  let socket: WebSocket | undefined;
  let closed = false;
  const connect = async () => {
    const target = await throughTailnet(url, init);
    if (closed) return;
    // Bun takes the headers and the TLS options here, which the type of the DOM does not have.
    socket = new WebSocket(target.url, target.init as unknown as string[]);
    socket.binaryType = "arraybuffer";
    socket.onopen = () => on.open();
    socket.onmessage = ({ data }) => on.message(typeof data === "string" ? Buffer.from(data) : new Uint8Array(data as ArrayBuffer));
    socket.onerror = (event) => on.error((event as ErrorEvent).error ?? event);
    socket.onclose = () => on.close();
  };
  connect().catch((e: unknown) => on.error(e));
  return {
    send: (data) => { socket?.send(data as string); },
    close: () => {
      closed = true;
      socket?.close();
    },
  };
};

const processTerminal: ConsoleTerminal = {
  get isTTY() { return Boolean(process.stdin.isTTY && process.stdout.isTTY); },
  get columns() { return process.stdout.columns || 80; },
  get rows() { return process.stdout.rows || 24; },
  setRawMode: (on) => { process.stdin.setRawMode(on); },
  onData(listener) {
    const receive = (data: string | Uint8Array) => listener(typeof data === "string" ? Buffer.from(data) : data);
    process.stdin.on("data", receive);
    process.stdin.resume();
    return () => {
      process.stdin.off("data", receive);
      // Otherwise the open stdin keeps the process alive.
      process.stdin.pause();
    };
  },
  onResize(listener) {
    process.stdout.on("resize", listener);
    return () => { process.stdout.off("resize", listener); };
  },
  write: (data) => { process.stdout.write(data); },
};

const realSchedule: ConsoleSchedule = {
  after: (ms, run) => { const timer = setTimeout(run, ms); return () => clearTimeout(timer); },
  every: (ms, run) => { const timer = setInterval(run, ms); return () => clearInterval(timer); },
};

async function runAttached(argv: string[]): Promise<number> {
  try {
    return await Bun.spawn(argv, { stdin: "inherit", stdout: "inherit", stderr: "inherit" }).exited;
  } catch (e) {
    if ((e as { code?: string }).code === "ENOENT") throw new ProxmoxError("unreachable", `${argv[0]} was not found: this machine is not a Proxmox node.`);
    throw e;
  }
}

/* ----------------------------------------------------------------- Secrets */

/** Takes the ticket, any `vncticket=` and the credential out of a text. */
export function maskSession(text: string, secrets: string[]): string {
  let masked = text.replace(/(vncticket=)[^&\s'"]*/gi, "$1***");
  for (const secret of secrets.filter(Boolean)) masked = masked.replaceAll(secret, "***").replaceAll(encodeURIComponent(secret), "***");
  return masked;
}

/* ----------------------------------------------------------------- Session */

/** Ctrl+], which closes the session and never reaches the machine. */
const ESCAPE_KEY = 0x1d;
export const ESCAPE_NAME = "Ctrl+]";
const KEEP_ALIVE_MS = 30_000;

export interface ConsoleEnd {
  /** `not-needed`: a local connection asked for the shell of its own node, so nothing was opened. */
  ended: "escape" | "closed" | "error" | "not-needed";
  /** Cause of an `error`, without secrets. */
  message?: string;
  /** Exit code of the program of a local connection. */
  exitCode?: number;
}

export const noTerminalError = () => error.usage("The console needs an interactive terminal. Use --link to get its address in the web interface of Proxmox.", { option: "--link" });

const alternative = (url: string | null) => (url === null ? "" : ` The console in the web interface of Proxmox: ${url}`);

const ticketSchema = z.object({ port: z.coerce.number().int(), ticket: z.string().min(1), user: z.string().min(1) });

interface SessionRequest {
  /** API path of the guest or of the node. */
  path: string;
  params?: ProxmoxParams;
  /** Machine or node, for the person. */
  label: string;
  /** Shown before the session, after the key that leaves it. */
  note?: string;
}

/** Asks for a session and carries it until it ends. A failure before the terminal is attached is thrown; a later one is an `error` end. */
async function runApiSession(connection: ProxmoxConnection, transport: ProxmoxTransport, terminal: ConsoleTerminal, request: SessionRequest, deps: ConsoleDeps): Promise<ConsoleEnd> {
  const access = apiAccess(connection);
  const secrets = [access.secret];
  const clean = (text: string) => maskSession(text, secrets);
  terminal.write(`Connecting to ${request.label}, connection ${connection.name}. Press ${ESCAPE_NAME} to leave.\n${request.note ?? ""}`);

  const answer = ticketSchema.safeParse(await transport.request("POST", `${request.path}/termproxy`, request.params));
  // The answer has the ticket: it is not quoted.
  if (!answer.success) throw new ProxmoxError("unexpected-response", `Proxmox answered ${request.path}/termproxy in an unexpected format.`, { path: request.path });
  const { port, ticket, user } = answer.data;
  secrets.unshift(ticket);

  const { openSocket = openWebSocket, schedule = realSchedule } = deps;
  const socketPath = `${request.path}/vncwebsocket`;
  const details = { path: socketPath };
  const target = `${access.url.replace(/^https:/, "wss:")}/api2/json${socketPath.split("/").map(encodeURIComponent).join("/")}?port=${port}&vncticket=${encodeURIComponent(ticket)}`;

  /** The socket did not open. Bun puts the whole address before the reason. */
  const notOpened = (e: unknown): ProxmoxError => {
    const { code, message = "" } = (e ?? {}) as { code?: string; message?: string };
    const reason = message.replace(/^WebSocket connection to '[^']*' failed: /, "");
    const failure = networkFailure({ code, message: reason }, access.url, REQUEST_TIMEOUT_MS, clean);
    return new ProxmoxError(failure.kind, `The console at ${socketPath} did not open. ${failure.message}`, details);
  };
  const notAccepted = (what: string) => new ProxmoxError(
    "unauthorized",
    `Proxmox ${what} at ${socketPath}. Older versions of Proxmox VE refuse a console opened with an API token: update the node, or use --link for the address in the web interface.`,
    details,
  );

  return new Promise<ConsoleEnd>((resolve, reject) => {
    let stage: "opening" | "authenticating" | "attached" | "ended" = "opening";
    let socket: ConsoleSocket | undefined;
    let greeting = Buffer.alloc(0);
    /** What gives the terminal and the timers back, in the order it was taken. */
    const undo: Array<() => void> = [];

    const finish = (settle: () => void) => {
      if (stage === "ended") return;
      stage = "ended";
      // One step that fails does not keep the others from running: the terminal always comes back.
      for (const step of [...undo.reverse(), () => socket?.close()]) {
        try {
          step();
        } catch {
          // Nothing to tell: the session is over.
        }
      }
      settle();
    };
    const fail = (e: ProxmoxError) => finish(() => reject(e));
    const broken = (e: unknown) => finish(() => resolve({ ended: "error", message: clean(e instanceof Error ? e.message : "the connection failed") }));
    /** Runs a listener of the attached session: an exception ends it instead of leaving the terminal in raw mode. */
    const guarded = (run: () => void) => {
      if (stage === "ended") return;
      try {
        run();
      } catch (e) {
        if (stage === "attached") broken(e);
        else fail(new ProxmoxError("unexpected-response", clean(e instanceof Error ? e.message : String(e)), details));
      }
    };
    const limit = (failure: () => ProxmoxError) => {
      undo.pop()?.();
      undo.push(schedule.after(REQUEST_TIMEOUT_MS, () => fail(failure())));
    };

    const sendSize = () => socket!.send(`1:${terminal.columns}:${terminal.rows}:`);
    const onKeys = (data: Uint8Array) => {
      const escape = data.indexOf(ESCAPE_KEY);
      const keys = escape < 0 ? data : data.subarray(0, escape);
      // The bytes go as they came: a character may be cut between two reads.
      if (keys.length) socket!.send(Buffer.concat([Buffer.from(`0:${keys.length}:`), keys]));
      if (escape >= 0) finish(() => resolve({ ended: "escape" }));
    };
    const attach = () => {
      undo.pop()?.();
      stage = "attached";
      sendSize();
      // Registered first: a terminal that fails half way is given back too.
      undo.push(() => terminal.setRawMode(false));
      terminal.setRawMode(true);
      undo.push(terminal.onData((data) => guarded(() => onKeys(data))));
      undo.push(terminal.onResize(() => guarded(sendSize)));
      undo.push(schedule.every(KEEP_ALIVE_MS, () => guarded(() => socket!.send("2"))));
    };

    limit(() => new ProxmoxError("timeout", `The console at ${socketPath} did not open in ${REQUEST_TIMEOUT_MS / 1000} s.`, details));
    try {
      socket = openSocket(target, { headers: apiHeaders(access), ...apiTls(access.tlsVerify) }, {
        open: () => guarded(() => {
          stage = "authenticating";
          limit(() => notAccepted(`did not answer the authentication in ${REQUEST_TIMEOUT_MS / 1000} s`));
          socket!.send(`${user}:${ticket}\n`);
        }),
        message: (data) => guarded(() => {
          if (stage === "attached") {
            terminal.write(data);
            return;
          }
          greeting = Buffer.concat([greeting, data]);
          if (!"OK".startsWith(greeting.toString("latin1", 0, 2))) {
            fail(notAccepted("did not accept the session"));
            return;
          }
          if (greeting.length < 2) return;
          attach();
          if (greeting.length > 2) terminal.write(greeting.subarray(2));
        }),
        error: (e) => {
          if (stage === "attached") broken(e);
          else fail(stage === "opening" ? notOpened(e) : notAccepted("did not accept the session"));
        },
        close: () => {
          if (stage === "attached") finish(() => resolve({ ended: "closed" }));
          else fail(stage === "opening" ? notOpened(new Error("the connection was closed")) : notAccepted("did not accept the session"));
        },
      });
    } catch (e) {
      fail(notOpened(e));
    }
  });
}

/** Programs of the node, with the keys that leave each one. A container in the shell mode has no key: `SHELL_LEAVE` does it. */
export const LOCAL_CONSOLE = {
  vm: { argv: ["qm", "terminal"], leave: "Ctrl+O" },
  lxc: { argv: ["pct", "console"], leave: "Ctrl+A and then q" },
} as const;
/** In the shell mode `pct console` runs `lxc-attach`, which ends with the shell. */
export const SHELL_LEAVE = "exit";

const guestLabel = (guest: Pick<ProxmoxGuest, "type" | "vmid" | "name">) => `${guest.type === "vm" ? "VM" : "container"} ${guest.vmid} (${guest.name || "no name"})`;

/** Attaches the terminal to the text console of a VM or container, until the session ends. */
export async function attachGuestConsole(connection: ProxmoxConnection, vmid: number, deps: ProxmoxDeps & ConsoleDeps = {}): Promise<ConsoleEnd> {
  const { terminal = processTerminal, runProgram = runAttached, isRoot = runningAsRoot } = deps;
  if (!terminal.isTTY) throw noTerminalError();
  const transport = openTransport(connection, deps);
  const guest = await getGuest(transport, connection.name, vmid);
  const { reason, url, mode } = guest.console;
  const note = asksContainerLogin(guest.console) ? `${containerLoginNote(vmid)}\n` : "";
  const label = guestLabel(guest);
  const refuse = (message: string) => error.usage(message, { vmid, node: guest.node, ...(reason ? { reason } : {}), url });
  if (reason === "template") throw refuse(`The ${label} is a template: it never runs, so it has no console.`);
  if (reason === "stopped") throw refuse(`The ${label} is ${guest.status}: its console needs it running.`);
  if (reason === "no-serial") {
    throw refuse(`The ${label} has no text console, because it has no serial port. To create one, run \`qm set ${vmid} --serial0 socket\` on node ${guest.node}, add console=ttyS0 to the kernel parameters of its system, and stop and start it.${alternative(url)}`);
  }
  if (connection.mode === "api") return runApiSession(connection, transport, terminal, { path: guestPath(guest), params: guest.type === "vm" ? { serial: "serial0" } : {}, label: `${label} on node ${guest.node}`, note }, deps);

  // `qm` and `pct` only reach the guests of their own node.
  const here = (await listNodeAddresses(transport)).find((n) => n.local)?.name;
  if (guest.node !== here) throw refuse(`The ${label} is on node ${guest.node}, and this connection only opens the consoles of ${here ? `node ${here}` : "its own node"}.${alternative(url)}`);
  const { argv, leave } = LOCAL_CONSOLE[guest.type];
  terminal.write(`Opening the console of ${label} with ${argv.join(" ")}. ${mode === "shell" ? `Type ${SHELL_LEAVE}` : `Press ${leave}`} to leave.\n${note}`);
  // Without -n, unlike pvesh: there is a person here to type the password of sudo.
  const exitCode = await runProgram([...(isRoot() ? [] : ["sudo"]), ...argv, String(vmid)]);
  return { ended: exitCode === 0 ? "closed" : "error", exitCode, ...(exitCode === 0 ? {} : { message: `${argv.join(" ")} ended with code ${exitCode}` }) };
}

/** The node, or `not-found` with the ones that exist. */
export async function requireNode(transport: ProxmoxTransport, connection: string, name: string): Promise<ProxmoxNode> {
  const nodes = await listNodes(transport);
  const node = nodes.find((n) => n.name === name);
  if (!node) throw new ProxmoxError("not-found", `No node "${name}" on connection "${connection}". Its nodes: ${nodes.map((n) => n.name).join(", ") || "none"}.`, { connection, node: name });
  return node;
}

/** Attaches the terminal to the shell of a node, until the session ends. */
export async function attachNodeConsole(connection: ProxmoxConnection, name: string, deps: ProxmoxDeps & ConsoleDeps = {}): Promise<ConsoleEnd> {
  const { terminal = processTerminal } = deps;
  if (!terminal.isTTY) throw noTerminalError();
  const transport = openTransport(connection, deps);
  const node = await requireNode(transport, connection.name, name);
  if (connection.mode === "local") {
    if ((await listNodeAddresses(transport)).some((n) => n.local && n.name === name)) return { ended: "not-needed" };
    throw error.usage(`This connection runs on its own node: the shell of node ${name} needs a connection through the API.${alternative(node.console.url)}`, { node: name, url: node.console.url });
  }
  if (!node.console.online) throw new ProxmoxError("unreachable", `Node ${name} is ${node.status}: its shell needs it online.`, { node: name });
  return runApiSession(connection, transport, terminal, { path: `/nodes/${name}`, label: `node ${name}` }, deps);
}
