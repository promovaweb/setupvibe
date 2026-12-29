/**
 * Commands of the one Tailscale credential (spec 0117, T037), mounted in
 * the `tailscale` command of the four editions with the service:
 *
 * - `tailscale credential show|connect|remove`
 * - `tailscale network prepare`
 * - `tailscale enroll`
 * - `tailscale key create`
 * - `tailscale devices` and `tailscale device show|approve|expiry|remove`
 *
 * The credential enters only by stdin or by a hidden field in a terminal:
 * `connect` has no option and no argument that takes the value, and it
 * never reads the environment (DEC-003). Every change has a plan
 * (`--dry-run`) and a confirmation (`--yes`, or the question in a
 * terminal); the removals ask for the name typed with `--confirm-name`.
 * The entry key leaves only through `key create --reveal`, in a terminal
 * and without `--json` (DEC-008); without `--reveal` no key is created,
 * because nobody could see or use it.
 *
 * `enroll --after <s>` (the web path) creates the key, starts a detached
 * copy of this binary with the key and the argv on its stdin (never in argv,
 * environment or disk) and answers at once; the copy, run with the hidden
 * `--detached-run`, waits, enters and writes a record without the key.
 */
import { spawn } from "node:child_process";
import { error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import { activeSudoSecret, loadSudoSecret } from "../exec/sudo-secret.ts";
import { selfArgv } from "./auto.ts";
import { confirm, readSecret, readStdin } from "../core/cli/input.ts";
import type { Command, Context, OptionDefinition } from "../core/cli/registry.ts";
import {
  confirmNameOf, CREDENTIALS_PAGE, credentialStatus, KEYS_PAGE, pageOf, EXPIRY_WARNING_DAYS, NO_CREDENTIAL, openStoredClient, parseCredentialInput, parseExpires,
  readCredentialMeta, removeStoredCredential, saveCredential, testCredential, unavailable, type ScopeState,
} from "../tailscale/credential.ts";
import { approveDevice, listDevices, readLocalSelf, removeDevice, resolveDevice, setKeyExpiry, type NetworkDevice } from "../tailscale/devices.ts";
import {
  createEnrollKey, createEntryKey, deleteEntryKey, ENROLL_EXPLANATION, ENROLL_KEY_SECONDS, enrollRecordPath, keyRequest, parseDetachedEnroll, planEnroll, runDetachedEnroll, runEnroll, SERVER_KEY_HOURS, withCurrentSettings,
} from "../tailscale/keys.ts";
import { clientInstalled } from "../tailscale/manage.ts";
import { planPrepare, TAG, writePrepared } from "../tailscale/policy.ts";
import { tailscaleApiDeps } from "../tailscale/api.ts";
import { DRY_RUN_OPTION } from "./execute.ts";

/** Replaceable parts, for tests: stdin, the hidden field, the question, the terminal and the client. */
export const tailscaleNetworkDeps = {
  readStdin: (): Promise<string> => readStdin(),
  readHidden: (label: string): Promise<string> => readSecret(label),
  /** A visible line typed in the terminal, for the expiry date. */
  readLine: async (question: string): Promise<string> => prompt(question) ?? "",
  /**
   * Starts a detached process with `input` on its stdin. The input goes
   * through a pipe, so it never reaches argv, environment or disk. Resolves
   * only after the pipe took all of it: this process may exit right after.
   */
  spawnDetached: (argv: string[], input: string): Promise<void> =>
    new Promise((resolve, reject) => {
      const child = spawn(argv[0]!, argv.slice(1), { detached: true, stdio: ["pipe", "ignore", "ignore"] });
      child.once("error", reject);
      child.stdin!.once("error", reject);
      child.stdin!.end(input, () => {
        child.unref();
        resolve();
      });
    }),
  confirm: (question: string): Promise<boolean> => confirm(question),
  stdoutIsTTY: (): boolean => Boolean(process.stdout.isTTY),
  clientInstalled: (): boolean => clientInstalled(),
};

const bin = manifest.bin;
const YES_OPTION: OptionDefinition = { name: "--yes", aliases: ["-y"], description: "Do not ask for confirmation." };
const CONFIRM_NAME = (what: string): OptionDefinition => ({ name: "--confirm-name", argument: { name: "name" }, description: `Type the name of ${what} to confirm the removal.` });
const READ_CODES = [ExitCode.CONFIG, ExitCode.CREDENTIALS, ExitCode.NETWORK_OR_API];
const WRITE_CODES = [ExitCode.CONFIG, ExitCode.CREDENTIALS, ExitCode.NETWORK_OR_API, ExitCode.NOT_FOUND, ExitCode.SUDO_PASSWORD];

/** The steps shown before the credential is asked for (AC-001). */
export const CONNECT_STEPS = [
  "Conectar o Tailscale com uma credencial só:",
  `1. Recomendado: crie um cliente OAuth com o escopo all em ${CREDENTIALS_PAGE} (Credential, depois OAuth). Ele libera todas as permissões e etiquetas, e o SetupVibe só usa tokens de 1 hora.`,
  `2. Alternativa: gere um token de API em ${KEYS_PAGE} (Generate access token), com vencimento de 1 a 90 dias. Depois do token, o SetupVibe pergunta a data de vencimento.`,
  "3. Cole o ID do cliente e depois o segredo, ou só o token. O que você digita não aparece na tela.",
].join("\n");

/** Asks for the confirmation: --yes, or the question in a terminal. */
async function confirmed(ctx: Context, question: string): Promise<void> {
  if (ctx.options.yes) return;
  if (ctx.interactive && !ctx.json) {
    if (await tailscaleNetworkDeps.confirm(question)) return;
    throw error.interrupted("Cancelado; nada mudou.");
  }
  throw error.usage("Confirme com --yes.", { option: "--yes" });
}

const SYMBOL = { granted: "✓", missing: "✗", unchecked: "?" } as const;
const WORD = { granted: "liberada", missing: "faltando", unchecked: "não conferida" } as const;

/** The permission lines, with what each one enables or stops. */
function scopeLines(scopes: ScopeState[]): string[] {
  if (scopes.every((s) => s.status === "granted")) return ["A credencial permite tudo o que o SetupVibe usa."];
  return scopes.map((s) => s.status === "missing"
    ? `${SYMBOL.missing} ${s.name} ${WORD.missing}: ${s.enables} deixa de funcionar.`
    : `${SYMBOL[s.status]} ${s.name} ${WORD[s.status]}: ${s.enables}.`);
}

// --- credential -----------------------------------------------------------------

/** Asks the expiry date of an API token in the terminal, with the format shown, up to three times. */
async function askExpires(ctx: Context): Promise<string> {
  let last: unknown;
  for (let i = 0; i < 3; i++) {
    const typed = (await tailscaleNetworkDeps.readLine(`Vencimento do token, como no painel do Tailscale (AAAA-MM-DD, de 1 a 90 dias): `)).trim();
    try {
      return parseExpires(typed);
    } catch (e) {
      last = e;
      ctx.stderr(e instanceof Error ? e.message : String(e));
    }
  }
  throw last;
}

async function connect(ctx: Context) {
  if (ctx.args.length) throw error.usage("A credencial não é aceita como argumento, onde outros programas a veriam. Mande pelo stdin ou rode num terminal para digitar num campo oculto.");
  const dry = Boolean(ctx.options["dry-run"]);
  const current = readCredentialMeta();
  if (current && !dry && !ctx.options.replace) throw error.usage(`Já há uma credencial guardada da rede ${current.tailnet}. Use --replace para trocar: a nova é testada antes de a antiga sair.`, { option: "--replace" });
  let text: string;
  if (ctx.interactive) {
    ctx.stderr(CONNECT_STEPS);
    const first = await tailscaleNetworkDeps.readHidden("ID do cliente OAuth (ou o token de API)");
    const second = await tailscaleNetworkDeps.readHidden("Segredo do cliente OAuth (deixe vazio para token de API)");
    text = second ? `${first}\n${second}` : first;
  } else {
    text = await tailscaleNetworkDeps.readStdin();
  }
  const credential = parseCredentialInput(text);
  text = "";
  let expires: string | undefined;
  if (credential.kind === "api-token") {
    if (ctx.options.expires === undefined && ctx.interactive && !ctx.json) {
      expires = await askExpires(ctx);
    } else if (ctx.options.expires === undefined) throw error.usage("O token de API precisa da data de vencimento: informe --expires AAAA-MM-DD, a mesma do painel do Tailscale.", { option: "--expires" });
    else expires = parseExpires(ctx.options.expires);
  } else if (ctx.options.expires !== undefined) {
    throw error.usage("--expires vale só para o token de API: o cliente OAuth não vence.", { option: "--expires" });
  }
  const result = await testCredential(credential, expires ? { expires } : {});
  if (!dry) saveCredential(credential, result);
  const data = { kind: result.kind, tailnet: result.tailnet, tailnetKnown: result.tailnetKnown, scopes: result.scopes, devices: result.devices, ...(result.expiresAt ? { expiresAt: result.expiresAt } : {}), warnings: result.warnings, saved: !dry, dryRun: dry };
  const lines = [
    `${result.kind === "oauth" ? "Cliente OAuth" : "Token de API"} da rede ${result.tailnet}, com ${result.devices} máquina(s).`,
    ...scopeLines(result.scopes),
    ...(result.expiresAt ? [`Vence em ${result.expiresAt}.`] : []),
    ...result.warnings.map((w) => `! ${w}`),
    dry ? "Teste sem guardar: nada mudou no cofre." : "Credencial guardada cifrada no cofre do SetupVibe.",
  ];
  return { data, text: lines.join("\n") };
}

function show() {
  const status = credentialStatus();
  if (!status.configured) return { data: status, text: `Nenhuma credencial do Tailscale guardada. Conecte uma com ${status.next}.` };
  const lines = [
    `${status.kind === "oauth" ? "Cliente OAuth" : "Token de API"} da rede ${status.tailnet}.`,
    ...scopeLines(status.scopes as ScopeState[]),
    `Guardada em ${status.savedAt}; último teste em ${status.checkedAt}.`,
    ...(status.expiresAt ? [status.expired ? `! O token venceu em ${status.expiresAt}. Gere outro em ${KEYS_PAGE} e conecte com ${bin} tailscale credential connect --replace.` : status.expiresSoon ? `! O token vence em ${status.expiresAt}, em menos de ${EXPIRY_WARNING_DAYS} dias. Gere outro em ${KEYS_PAGE} antes disso.` : `Vence em ${status.expiresAt}.`] : []),
  ];
  return { data: status, text: lines.join("\n") };
}

function removeCredentialCommand(ctx: Context) {
  const meta = readCredentialMeta();
  if (!meta) return { data: { removed: false }, text: "Nenhuma credencial do Tailscale guardada; nada mudou." };
  const name = confirmNameOf(meta);
  if (ctx.options["confirm-name"] !== name) throw error.usage(`Para remover a credencial, digite o nome da rede: --confirm-name ${name}.`, { option: "--confirm-name", expected: name });
  const page = pageOf(meta.kind);
  const effect = `Revogue a credencial também no painel do Tailscale: ${page}. As máquinas já na rede seguem conectadas.`;
  if (ctx.options["dry-run"]) return { data: { dryRun: true, tailnet: meta.tailnet, steps: [{ id: "tailscale-credential-remove", description: `Remove the Tailscale credential of ${meta.tailnet} from the vault`, commands: [] }], effect }, text: `Remover a credencial da rede ${meta.tailnet}. ${effect}` };
  removeStoredCredential();
  return { data: { removed: true, tailnet: meta.tailnet, revokeAt: page, devicesStayConnected: true }, text: `Credencial da rede ${meta.tailnet} removida do SetupVibe. ${effect}` };
}

// --- network prepare ----------------------------------------------------------

async function prepare(ctx: Context) {
  const { client, meta } = openStoredClient();
  const plan = await planPrepare(client);
  const data = { tailnet: meta.tailnet, tag: TAG, status: plan.status, changed: plan.changed, ...(plan.diff ? { diff: plan.diff } : {}), snippet: plan.snippet, ...(plan.reason ? { reason: plan.reason } : {}), ...(plan.validation ? { validation: plan.validation } : {}), written: false };
  if (plan.status === "present") return { data, text: `A etiqueta ${TAG} já está em tagOwners na rede ${meta.tailnet}. Nada muda.` };
  const pasteText = `Trecho para colar no painel do Tailscale, em Access controls:\n${plan.snippet}`;
  if (ctx.options["dry-run"]) {
    const body = plan.diff ? `${plan.diff}\n\nValidação: ${plan.validation?.ok ? "aprovada pelo Tailscale" : plan.validation?.message ?? "não feita"}` : pasteText;
    return { data: { ...data, dryRun: true, steps: [{ id: "tailscale-network-prepare", description: `Add ${TAG} to tagOwners of the tailnet policy`, commands: [] }] }, text: `${plan.reason ? `${plan.reason}\n` : ""}${body}` };
  }
  if (!plan.canWrite) throw error.config(`${plan.reason ?? "A política não pode ser editada com segurança."}\n${pasteText}`, data);
  await confirmed(ctx, `Gravar a etiqueta ${TAG} na política da rede ${meta.tailnet}?`);
  await writePrepared(client, plan);
  return { data: { ...data, written: true }, text: `A etiqueta ${TAG} foi gravada em tagOwners da rede ${meta.tailnet}.` };
}

// --- enroll -------------------------------------------------------------------

/** The hidden half of `enroll --after`: reads the job from stdin, waits and enters. */
async function enrollDetached() {
  const job = parseDetachedEnroll(await tailscaleNetworkDeps.readStdin());
  if (job.sudo) loadSudoSecret({ SETUPVIBE_SUDO_FD: "3" }, () => job.sudo!);
  const { client } = openStoredClient();
  const result = await runDetachedEnroll(client, job, async () => (await readLocalSelf()).state ?? "");
  return { data: result, text: `Entrada na rede concluída; registro em ${enrollRecordPath()}.` };
}

async function enroll(ctx: Context) {
  if (ctx.options["detached-run"]) return enrollDetached();
  if (!tailscaleNetworkDeps.clientInstalled()) throw error.notFound("Instale o Tailscale com setupvibe <edição> init.");
  const after = ctx.options.after === undefined ? undefined : String(ctx.options.after);
  if (after !== undefined && (!/^\d{1,2}$/.test(after) || Number(after) < 1 || Number(after) > 60)) throw error.usage("--after aceita de 1 a 60 segundos.", { option: "--after" });
  const { client, meta } = openStoredClient();
  const local = await readLocalSelf();
  const first = planEnroll(local, meta, { tag: Boolean(ctx.options.tag), confirmDisconnect: Boolean(ctx.options["confirm-disconnect"]) });
  const plan = first.action === "enroll" ? await withCurrentSettings(first) : first;
  if (plan.action === "already") return { data: { already: true, state: plan.state, tailnet: meta.tailnet }, text: `Esta máquina já está na rede ${meta.tailnet}. Nada muda.` };
  if (plan.action === "pending") return { code: ExitCode.CONFIG, data: { state: plan.state, next: plan.next }, text: plan.next };
  const key = { reusable: false, preauthorized: true, ephemeral: false, expirySeconds: ENROLL_KEY_SECONDS, tags: [TAG] };
  if (ctx.options["dry-run"]) {
    const base = { dryRun: true, tailnet: meta.tailnet, tag: TAG, key, explanation: ENROLL_EXPLANATION };
    if (plan.action === "confirm") return { data: { ...base, needsConfirmDisconnect: true, warning: plan.reason }, text: plan.reason };
    const description = `Enroll this machine in ${meta.tailnet} with a single use, pre-approved key with ${TAG} that expires in 15 minutes`;
    return { data: { ...base, forceReauth: plan.forceReauth, argv: plan.argv, steps: [{ id: "tailscale-enroll", description, commands: [plan.argv.join(" ")] }] }, text: `Entrar na rede ${meta.tailnet} com a etiqueta ${TAG}: chave de uso único, pré-aprovada, que vence em 15 minutos.\n${plan.argv.join(" ")}\n\n${ENROLL_EXPLANATION}` };
  }
  if (plan.action === "confirm") throw error.usage(plan.reason, { option: "--confirm-disconnect" });
  await confirmed(ctx, `Colocar esta máquina na rede ${meta.tailnet} com a etiqueta ${TAG}?`);
  if (after !== undefined) {
    const seconds = Number(after);
    const made = await createEnrollKey(client, local.name);
    const sudo = activeSudoSecret();
    const job = JSON.stringify({ keyId: made.id, key: made.key, argv: plan.argv, after: seconds, ...(sudo !== undefined ? { sudo } : {}) });
    try {
      await tailscaleNetworkDeps.spawnDetached([...selfArgv(), manifest.edition, "tailscale", "enroll", "--detached-run"], job);
    } catch {
      const deleted = await deleteEntryKey(made.id, { client }).then(() => true, () => false);
      throw error.network(`Não foi possível iniciar a entrada em segundo plano; nada mudou nesta máquina. ${deleted ? `A chave ${made.id} foi apagada.` : `Não foi possível apagar a chave ${made.id}: ela vence sozinha em 15 minutos.`}`);
    }
    return { data: { scheduled: true, after: seconds, keyId: made.id, tailnet: meta.tailnet, tag: TAG, record: enrollRecordPath() }, text: `Esta máquina entra na rede ${meta.tailnet} em ${seconds} s, com a chave ${made.id}. O resultado fica em ${enrollRecordPath()}.` };
  }
  const result = await runEnroll(client, plan, { interactive: ctx.interactive, ...(local.name ? { host: local.name } : {}), readState: async () => (await readLocalSelf()).state ?? "" });
  return { data: { ...result, tailnet: meta.tailnet, tag: TAG }, text: result.next ?? `Esta máquina entrou na rede ${meta.tailnet} com a etiqueta ${TAG}. A chave ${result.keyId} foi usada e não vale mais.` };
}

// --- key create ---------------------------------------------------------------

const REVEAL_COMMAND = `${bin} tailscale key create --reveal`;

async function keyCreate(ctx: Context) {
  const raw = ctx.options.hours === undefined ? String(SERVER_KEY_HOURS.default) : String(ctx.options.hours);
  if (!/^\d{1,2}$/.test(raw) || Number(raw) < 1 || Number(raw) > SERVER_KEY_HOURS.max) throw error.usage(`--hours aceita de 1 a ${SERVER_KEY_HOURS.max} horas.`, { option: "--hours" });
  const hours = Number(raw);
  const reveal = Boolean(ctx.options.reveal);
  if (reveal && !ctx.options["dry-run"] && (ctx.json || !ctx.interactive || !tailscaleNetworkDeps.stdoutIsTTY())) throw error.usage("--reveal só mostra a chave num terminal e sem --json, para ela não ficar em arquivo, registro ou outro programa. Nenhuma chave foi criada.", { option: "--reveal" });
  const request = keyRequest(hours * 3600, "setupvibe server key");
  if (!reveal && !ctx.options["dry-run"]) throw error.usage(`Sem --reveal a chave não seria vista por ninguém e ficaria sem uso. Nenhuma chave foi criada. Num terminal, rode ${REVEAL_COMMAND}; para ver o plano, use --dry-run.`, { option: "--reveal" });
  if (ctx.options["dry-run"]) return { data: { dryRun: true, key: request.capabilities.devices.create, expirySeconds: request.expirySeconds, command: REVEAL_COMMAND, steps: [{ id: "tailscale-key-create", description: `Create a single use, pre-approved entry key with ${TAG} that expires in ${hours} h`, commands: [] }] }, text: `Criar uma chave de uso único, pré-aprovada, com ${TAG}, que vence em ${hours} h. Para ver a chave, rode num terminal: ${REVEAL_COMMAND}` };
  const { client } = openStoredClient();
  await confirmed(ctx, `Criar uma chave de entrada que vence em ${hours} h?`);
  const made = await createEntryKey({ hours, description: "setupvibe server key" }, { client });
  const data = { id: made.id, tags: made.tags, expires: made.expires, reusable: false, preauthorized: true, revealed: reveal, command: REVEAL_COMMAND };
  return { data, text: `${made.key}\n\nEsta chave dá entrada na rede até vencer (${made.expires}) ou ser usada uma vez. Ela não aparece de novo: use agora e não guarde em arquivo.` };
}

// --- devices ------------------------------------------------------------------

const DAY = 86_400_000;

function seen(d: NetworkDevice): string {
  if (d.connected) return "conectada agora";
  return d.lastSeen ? `vista em ${d.lastSeen}` : "nunca vista";
}

function deviceLine(d: NetworkDevice): string {
  const flags = [!d.authorized ? "aguardando aprovação" : "", d.updateAvailable ? "versão nova disponível" : "", d.keyExpiryDisabled ? "chave sem vencimento" : d.keyExpiry ? `chave vence em ${d.keyExpiry}` : "", d.self ? "esta máquina" : ""].filter(Boolean);
  return `${d.name} (${d.id}) ${d.tags.join(",") || d.user || "-"} · ${seen(d)}${flags.length ? ` · ${flags.join(" · ")}` : ""}`;
}

/** A read with the stored credential that answers available:false instead of failing. */
async function readNetwork(): Promise<{ available: true; tailnet: string; devices: NetworkDevice[] } | { available: false; reason: string; scope?: string }> {
  let opened;
  try {
    opened = openStoredClient();
  } catch (e) {
    return unavailable(e) ?? { available: false, reason: NO_CREDENTIAL };
  }
  try {
    return { available: true, tailnet: opened.meta.tailnet, devices: await listDevices({ client: opened.client }) };
  } catch (e) {
    const reason = unavailable(e);
    if (reason) return reason;
    throw e;
  }
}

async function devicesCommand() {
  const read = await readNetwork();
  if (!read.available) return { data: read, text: read.reason };
  const now = tailscaleApiDeps.now();
  const summary = {
    total: read.devices.length,
    approved: read.devices.filter((d) => d.authorized).length,
    waiting: read.devices.filter((d) => !d.authorized).length,
    expiringSoon: read.devices.filter((d) => !d.keyExpiryDisabled && d.keyExpiry && Date.parse(d.keyExpiry) - now <= EXPIRY_WARNING_DAYS * DAY).length,
  };
  return { data: { ...read, summary }, text: read.devices.map(deviceLine).join("\n") || `Nenhuma máquina na rede ${read.tailnet}.` };
}

async function deviceShow(ctx: Context) {
  const read = await readNetwork();
  if (!read.available) return { data: read, text: read.reason };
  const device = resolveDevice(read.devices, String(ctx.args[0] ?? ""));
  return { data: { available: true, tailnet: read.tailnet, device }, text: [deviceLine(device), `Endereços: ${device.addresses.join(", ") || "-"}`, `Sistema: ${device.os || "-"}; cliente ${device.clientVersion || "-"}`].join("\n") };
}

/** The device of an action, with the client that changes it. */
async function deviceFor(ctx: Context) {
  const { client, meta } = openStoredClient();
  const device = resolveDevice(await listDevices({ client }), String(ctx.args[0] ?? ""));
  return { client, meta, device };
}

const plan = (id: string, description: string, extra: Record<string, unknown>, text: string) => ({ data: { dryRun: true, steps: [{ id, description, commands: [] }], ...extra }, text });

async function deviceApprove(ctx: Context) {
  const { client, device } = await deviceFor(ctx);
  if (device.authorized) return { data: { changed: false, device: device.id }, text: `${device.name} já está aprovada. Nada muda.` };
  if (ctx.options["dry-run"]) return plan("tailscale-device-approve", `Approve ${device.name} in the tailnet`, { device: device.id }, `Aprovar ${device.name} (${device.id}) na rede.`);
  await confirmed(ctx, `Aprovar ${device.name} na rede?`);
  await approveDevice(client, device);
  return { data: { changed: true, device: device.id, authorized: true }, text: `${device.name} aprovada na rede.` };
}

async function deviceExpiry(ctx: Context) {
  const state = String(ctx.args[1] ?? "");
  if (state !== "on" && state !== "off") throw error.usage("Informe on (a chave vence) ou off (a chave não vence) depois da máquina.");
  const disabled = state === "off";
  const { client, device } = await deviceFor(ctx);
  if (device.keyExpiryDisabled === disabled) return { data: { changed: false, device: device.id, keyExpiryDisabled: disabled }, text: `O vencimento da chave de ${device.name} já está ${disabled ? "desligado" : "ligado"}. Nada muda.` };
  const warning = disabled ? `${device.name} não pedirá novo login: a chave dela deixa de vencer.` : `${device.name} vai pedir novo login quando a chave vencer${device.keyExpiry ? ` (${device.keyExpiry})` : ""}.`;
  if (ctx.options["dry-run"]) return plan("tailscale-device-expiry", `Turn the key expiry of ${device.name} ${state}`, { device: device.id, keyExpiryDisabled: disabled, warning }, warning);
  await confirmed(ctx, `${warning} Continuar?`);
  await setKeyExpiry(client, device, disabled);
  return { data: { changed: true, device: device.id, keyExpiryDisabled: disabled }, text: warning };
}

async function deviceRemove(ctx: Context) {
  const { client, device } = await deviceFor(ctx);
  if (device.self) throw error.usage(`${device.name} é esta máquina e não é removida por aqui, porque a conexão desta sessão cairia. Para tirá-la da rede, use ${bin} tailscale logout.`);
  if (ctx.options["confirm-name"] !== device.name) throw error.usage(`Para remover a máquina, digite o nome dela: --confirm-name ${device.name}.`, { option: "--confirm-name", expected: device.name });
  const effect = `${device.name} sai da rede e precisa de nova entrada para voltar.`;
  if (ctx.options["dry-run"]) return plan("tailscale-device-remove", `Remove ${device.name} from the tailnet`, { device: device.id, effect }, effect);
  await removeDevice(client, device);
  return { data: { removed: true, device: device.id }, text: effect };
}

const DEVICE_ARG = { name: "device", required: true, description: "Name or ID of the machine in the tailnet." } as const;

/** Subcommands added to `tailscale`. */
export const tailscaleNetworkCommands: Command[] = [
  { name: "credential", description: "Credencial única do Tailscale: cliente OAuth ou token de API, guardada cifrada.", subcommands: [
    { name: "show", exitCodes: [ExitCode.CONFIG, ExitCode.CREDENTIALS], description: "Mostra o tipo, a rede, as permissões e o vencimento, sem o valor.", run: () => show() },
    { name: "connect", exitCodes: READ_CODES, description: "Testa e guarda a credencial lida do stdin ou de um campo oculto.",
      longDescription: `${CONNECT_STEPS}\n\nDuas linhas no stdin são um cliente OAuth (ID e depois segredo); uma linha é um token de API. A credencial é testada com uma leitura das máquinas antes de ser guardada. Nenhuma opção, argumento ou variável de ambiente recebe o valor.`,
      options: [
        { name: "--expires", argument: { name: "YYYY-MM-DD" }, description: "Expiry date of an API token, from 1 to 90 days ahead; required for an API token." },
        { name: "--replace", description: "Replace the stored credential; the new one is tested before the old one leaves." },
        DRY_RUN_OPTION,
      ],
      examples: [`${bin} tailscale credential connect`, `${bin} tailscale credential connect --dry-run < oauth-client.txt`, `${bin} tailscale credential connect --expires 2027-02-01 < api-token.txt`],
      run: (ctx) => connect(ctx) },
    { name: "remove", exitCodes: [ExitCode.CONFIG, ExitCode.CREDENTIALS], description: "Remove a credencial do cofre e lembra de revogá-la no painel do Tailscale.", options: [CONFIRM_NAME("the tailnet (tailscale when it is unknown)"), YES_OPTION, DRY_RUN_OPTION], run: (ctx) => removeCredentialCommand(ctx) },
  ] },
  { name: "network", description: "Prepara a rede do Tailscale para o SetupVibe.", subcommands: [
    { name: "prepare", exitCodes: WRITE_CODES, description: `Cria ${TAG} em tagOwners da política, com a diferença, a validação e a versão lida.`,
      longDescription: "Só a linha da etiqueta muda: comentários, vírgulas e o resto do arquivo ficam como estão. Quando a edição não é segura, nada é gravado e sai o trecho para colar no painel do Tailscale.",
      options: [YES_OPTION, DRY_RUN_OPTION], run: (ctx) => prepare(ctx) },
  ] },
  { name: "enroll", exitCodes: WRITE_CODES, description: "Coloca esta máquina na rede com a credencial, por uma chave de uso único no stdin do tailscale up.",
    longDescription: `${ENROLL_EXPLANATION} O login por URL ou QR segue em ${bin} tailscale login. A chave vence em 15 minutos e é apagada quando a entrada falha.`,
    options: [
      { name: "--tag", description: `Move a machine already in this tailnet without the tag to ${TAG}; needs --confirm-disconnect.` },
      { name: "--confirm-disconnect", description: "Confirm that the current tailnet connection of this machine drops while it enters again." },
      { name: "--after", argument: { name: "seconds" }, description: "Create the key now and enter in the background after this many seconds (1 to 60), so the answer arrives before the tailnet drops." },
      { name: "--detached-run", hidden: true, description: "Internal: the background half of --after; reads the job from stdin." },
      YES_OPTION, DRY_RUN_OPTION,
    ], run: (ctx) => enroll(ctx) },
  { name: "key", description: "Chave de entrada para um servidor novo.", subcommands: [
    { name: "create", exitCodes: WRITE_CODES, description: `Cria e mostra uma vez, num terminal, uma chave de uso único, pré-aprovada, com ${TAG}; pede --reveal.`,
      options: [
        { name: "--hours", argument: { name: "hours" }, description: `Hours until the key expires, from 1 to ${SERVER_KEY_HOURS.max}. Default: ${SERVER_KEY_HOURS.default}.` },
        { name: "--reveal", description: "Required: show the key once, only in a terminal and without --json. Without it no key is created." },
        YES_OPTION, DRY_RUN_OPTION,
      ], examples: [`${bin} tailscale key create --reveal`, `${bin} tailscale key create --hours 4 --reveal`], run: (ctx) => keyCreate(ctx) },
  ] },
  { name: "devices", exitCodes: READ_CODES, description: "Lista as máquinas da rede pela API, com etiqueta, dono, conexão, vencimento e aprovação.", run: () => devicesCommand() },
  { name: "device", description: "Uma máquina da rede pela API.", subcommands: [
    { name: "show", exitCodes: [...READ_CODES, ExitCode.NOT_FOUND], description: "Mostra a máquina com os endereços, o sistema e a versão do cliente.", arguments: [DEVICE_ARG], run: (ctx) => deviceShow(ctx) },
    { name: "approve", exitCodes: WRITE_CODES, description: "Aprova uma máquina que espera aprovação.", arguments: [DEVICE_ARG], options: [YES_OPTION, DRY_RUN_OPTION], run: (ctx) => deviceApprove(ctx) },
    { name: "expiry", exitCodes: WRITE_CODES, description: "Liga ou desliga o vencimento da chave de uma máquina.", arguments: [DEVICE_ARG, { name: "state", required: true, values: ["on", "off"], description: "on: the key expires; off: it does not." }], options: [YES_OPTION, DRY_RUN_OPTION], run: (ctx) => deviceExpiry(ctx) },
    { name: "remove", exitCodes: WRITE_CODES, description: "Remove uma máquina da rede; esta máquina nunca é removida por aqui.", arguments: [DEVICE_ARG], options: [CONFIRM_NAME("the machine"), YES_OPTION, DRY_RUN_OPTION], run: (ctx) => deviceRemove(ctx) },
  ] },
];
