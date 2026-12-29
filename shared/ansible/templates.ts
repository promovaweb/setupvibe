/**
 * Ready playbooks (spec 0113, FR-005 and FR-006).
 *
 * Each one is a folder of `templates/`, which enters the binary as text. The
 * names of the tasks and the default values are read from the playbook itself,
 * so what is shown never differs from what is written. Here are only the
 * texts, the types of the variables and what a value may be.
 *
 * Applying creates files and never changes one, except for the requirements,
 * which gain the collections that are missing. A value of a person is written
 * as data: it cannot be an expression of Ansible, nor a secret.
 */
import { existsSync, lstatSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import { isAlias, isCollection, isMap, isScalar, isSeq, parse, parseDocument, type Node, type Pair, type YAMLMap } from "yaml";
import { AppError, error } from "../core/app/errors.ts";
import { manifest } from "../core/app/manifest.ts";
import type { Localized } from "../inventory.ts";
import { applyFileChanges, planFileChanges, projectPath, readProjectFile, requireExpectedPlan, unifiedDiff, type FilePlan, type WantedFile } from "./files.ts";
import { listGalaxy, projectMasker } from "./galaxy.ts";
import { holdsSecret, holdsSecretInVar } from "./guard.ts";
import { EnvironmentFiles, readInventory, type InventoryGroup } from "./inventory.ts";
import { hideCredentials, readRequirements, requireFolder, resolveEnvironment, type AnsibleEnvironment, type AnsibleProject } from "./projects.ts";
import type { AnsibleDeps } from "./run.ts";
import backupEnv from "./templates/backup-offsite/env.j2" with { type: "text" };
import backupPlaybook from "./templates/backup-offsite/playbook.yml" with { type: "text" };
import backupScript from "./templates/backup-offsite/restic.sh.j2" with { type: "text" };
import backupService from "./templates/backup-offsite/backup.service.j2" with { type: "text" };
import backupTimer from "./templates/backup-offsite/backup.timer.j2" with { type: "text" };
import composeExample from "./templates/compose-app/compose.yml" with { type: "text" };
import composePlaybook from "./templates/compose-app/playbook.yml" with { type: "text" };
import dockerPlaybook from "./templates/docker-host/playbook.yml" with { type: "text" };
import checkPlaybook from "./templates/server-check/playbook.yml" with { type: "text" };
import updatePlaybook from "./templates/system-update/playbook.yml" with { type: "text" };
import teamPlaybook from "./templates/team-access/playbook.yml" with { type: "text" };
import vpsPlaybook from "./templates/vps-setup/playbook.yml" with { type: "text" };

/* ------------------------------------------------------------------- Types */

/** `file` is a file of the project, and `people` a list of `{ name, groups, keys }`. */
export type TemplateVariableType = "text" | "integer" | "boolean" | "texts" | "integers" | "public-key" | "file" | "people";

export interface TemplateVariable {
  name: string;
  type: TemplateVariableType;
  /** As written in the playbook; it may cite another variable. */
  default: unknown;
  /** True when the default does not serve and a value has to be given. */
  required: boolean;
  description: Localized;
  /** What a value has to be, for the forms and the refusals. */
  rule: Localized | null;
}

export interface TemplateSecret {
  name: string;
  description: Localized;
  optional: boolean;
}

export interface TemplateCollection {
  name: string;
  /** Range tested with the template. */
  version: string;
}

export interface TemplateTask {
  play: string;
  name: string;
  /** `on-failure` runs when a task of its block fails, and `on-change` when another task asks for it. */
  when: "always" | "on-failure" | "on-change";
}

export interface TemplateSummary {
  id: string;
  title: Localized;
  summary: Localized;
  collections: TemplateCollection[];
  /** True when it changes who can enter the server. */
  changesAccess: boolean;
  systems: string[];
  warnings: Localized[];
}

export interface TemplateDetail extends TemplateSummary {
  variables: TemplateVariable[];
  secrets: TemplateSecret[];
  tasks: TemplateTask[];
}

interface VariableRule extends Omit<TemplateVariable, "name" | "default" | "required" | "rule"> {
  required?: boolean;
  rule?: Localized;
  /** Of the text, or of each item of a list. */
  pattern?: RegExp;
  min?: number;
  max?: number;
}

interface TemplateDefinition extends TemplateSummary {
  playbook: string;
  /** Files beside the playbook, in the folder where Ansible looks for each kind. */
  files: Array<{ name: string; folder: "templates" | "files"; content: string }>;
  rules: Record<string, VariableRule>;
  secrets: TemplateSecret[];
}

/* -------------------------------------------------------------- Definitions */

const text = (en: string, pt: string): Localized => ({ en, "pt-BR": pt });

const POSIX: TemplateCollection = { name: "ansible.posix", version: ">=2.1.0,<3.0.0" };
const GENERAL: TemplateCollection = { name: "community.general", version: ">=11.2.1,<14.0.0" };
const DOCKER: TemplateCollection = { name: "community.docker", version: ">=4.7.0,<6.0.0" };
const SYSTEMS = ["debian", "ubuntu"];

const ACCOUNT = /^(?!root$)[a-z_][a-z0-9_-]{0,31}$/;
const ACCOUNT_RULE = text("Lower-case letters, digits, hyphens and underscores, up to 32, other than root.", "Letras minúsculas, números, hífen e sublinhado, até 32, menos root.");
const ABSOLUTE = /^\/[^\0\r\n]*$/;
const ABSOLUTE_RULE = text("Full paths, starting with a slash.", "Caminhos completos, começando com barra.");
const NOT_A_TEST = text("A simulation installs nothing, so it skips what depends on a new package.", "A simulação não instala nada, por isso pula o que depende de um pacote novo.");

const DEFINITIONS: TemplateDefinition[] = [
  {
    id: "vps-setup",
    title: text("Prepare a new VPS", "Preparar uma VPS nova"),
    summary: text("Updates the system, creates the administrator, turns on firewall, fail2ban and automatic updates, sets time zone and swap, and closes the password and root after proving the new way in.", "Atualiza o sistema, cria o administrador, liga firewall, fail2ban e atualizações automáticas, ajusta fuso e swap e fecha a senha e o root depois de provar o acesso novo."),
    collections: [POSIX, GENERAL],
    changesAccess: true,
    systems: SYSTEMS,
    warnings: [
      text("At the end nobody enters with a password or as root. If the key does not work, it stops before closing and the first way in goes on working.", "No fim, ninguém entra com senha nem como root. Se a chave não funcionar, ele para antes de fechar, e a entrada antiga continua valendo."),
      text("A simulation does not connect as the new user, so it does not prove the new way in.", "A simulação não conecta com o usuário novo, por isso não prova o acesso novo."),
      text("When it ends, change the user of the machine in the inventory to the administrator with ansible host set. Entering as root no longer works.", "Ao terminar, troque o usuário da máquina no inventário para o administrador com ansible host set. Entrar como root não funciona mais."),
      text("The firewall closes every port besides the one of the SSH connection in use and the ones of the list.", "O firewall fecha todas as portas, menos a da conexão SSH em uso e as da lista."),
      text("Without the two secrets of the sudo password, the administrator becomes root without a password. With them, set ansible_become_password in the inventory to the reference of vault_admin_password before running again.", "Sem os dois segredos da senha do sudo, o administrador vira root sem senha. Com eles, aponte ansible_become_password no inventário para vault_admin_password antes de executar de novo."),
      text("The port of SSH is not changed. fail2ban never blocks the address you connect from.", "A porta do SSH não muda. O fail2ban nunca bloqueia o endereço de onde você conecta."),
    ],
    playbook: String(vpsPlaybook),
    files: [],
    rules: {
      admin_user: { type: "text", pattern: ACCOUNT, rule: ACCOUNT_RULE, description: text("Account that manages the server from now on.", "Conta que administra o servidor daqui em diante.") },
      admin_public_key: { type: "public-key", required: true, description: text("Public key of the administrator: the whole line of the .pub file.", "Chave pública do administrador: a linha inteira do arquivo .pub.") },
      extra_tcp_ports: { type: "integers", min: 1, max: 65_535, rule: text("Ports from 1 to 65535.", "Portas de 1 a 65535."), description: text("Ports open to everyone, besides the one of SSH.", "Portas abertas para todos, além da do SSH.") },
      timezone: { type: "text", pattern: /^[A-Za-z0-9_+-]+(\/[A-Za-z0-9_+-]+){0,2}$/, rule: text("A name such as America/Sao_Paulo.", "Um nome como America/Sao_Paulo."), description: text("Time zone of the server.", "Fuso horário do servidor.") },
      swap_size_mb: { type: "integer", min: 0, max: 1_048_576, rule: text("Zero or more, in MB.", "Zero ou mais, em MB."), description: text("Size of the swap file in MB. Zero creates none, and swap that exists is kept.", "Tamanho do arquivo de swap em MB. Zero não cria, e o swap que já existe fica.") },
      auto_reboot: { type: "boolean", description: text("Restart at four in the morning when an automatic update asks for it.", "Reiniciar às quatro da manhã quando uma atualização automática pedir.") },
    },
    secrets: [
      { name: "vault_admin_password_hash", optional: true, description: text("SHA-512 hash of the sudo password of the administrator. It goes together with vault_admin_password.", "Hash SHA-512 da senha do sudo do administrador. Anda junto com vault_admin_password.") },
      { name: "vault_admin_password", optional: true, description: text("The same sudo password, so Ansible can become root.", "A mesma senha do sudo, para o Ansible virar root.") },
      { name: "vault_root_password", optional: true, description: text("First password of the VPS, when it comes with one. Cite it in ansible_password in the inventory.", "Primeira senha da VPS, quando ela vem com uma. Cite-a em ansible_password no inventário.") },
    ],
  },
  {
    id: "docker-host",
    title: text("Server with Docker", "Servidor com Docker"),
    summary: text("Installs Docker Engine and Compose from the official repository and limits the size of the logs.", "Instala o Docker Engine e o Compose pelo repositório oficial e limita o tamanho dos logs."),
    collections: [],
    changesAccess: false,
    systems: SYSTEMS,
    warnings: [
      text("Who is in the docker group can become root of the machine.", "Quem está no grupo docker pode virar root da máquina."),
      text("A port published by a container is open to the internet even when UFW does not allow it. Publish on 127.0.0.1 what only the machine should reach.", "Porta publicada por um container fica aberta para a internet mesmo sem liberação no UFW. Publique em 127.0.0.1 o que só a máquina deve alcançar."),
      text("A change in the settings of Docker restarts it, and the containers with it.", "Mudança na configuração do Docker reinicia o Docker e os containers."),
      NOT_A_TEST,
    ],
    playbook: String(dockerPlaybook),
    files: [],
    rules: {
      docker_users: { type: "texts", pattern: ACCOUNT, rule: ACCOUNT_RULE, description: text("Accounts that use docker without sudo. They must exist.", "Contas que usam o docker sem sudo. Elas precisam existir.") },
      docker_log_max_size: { type: "text", pattern: /^[1-9]\d{0,5}[kmg]$/, rule: text("A number with k, m or g, such as 20m.", "Um número com k, m ou g, como 20m."), description: text("Size at which the log of a container starts a new file.", "Tamanho em que o log de um container começa outro arquivo.") },
      docker_log_max_file: { type: "integer", min: 1, max: 1000, rule: text("From 1 to 1000.", "De 1 a 1000."), description: text("How many files of log each container keeps.", "Quantos arquivos de log cada container guarda.") },
    },
    secrets: [],
  },
  {
    id: "compose-app",
    title: text("Publish an application with Compose", "Publicar uma aplicação com Compose"),
    summary: text("Sends the compose file and the .env, downloads the images and starts the containers.", "Envia o arquivo do Compose e o .env, baixa as imagens e sobe os containers."),
    collections: [DOCKER],
    changesAccess: false,
    systems: SYSTEMS,
    warnings: [
      text("The server needs Docker: run docker-host first.", "O servidor precisa do Docker: execute antes o docker-host."),
      text("A port published by a container is open to the internet even when UFW does not allow it.", "Porta publicada por um container fica aberta para a internet mesmo sem liberação no UFW."),
      text("Without a compose file of yours, it publishes an example that answers only inside the machine.", "Sem um arquivo do Compose seu, ele publica um exemplo que só responde dentro da máquina."),
    ],
    playbook: String(composePlaybook),
    files: [{ name: "compose.yml", folder: "files", content: String(composeExample) }],
    rules: {
      app_name: { type: "text", pattern: /^[a-z0-9][a-z0-9_-]{0,62}$/, rule: text("Lower-case letters, digits, hyphens and underscores.", "Letras minúsculas, números, hífen e sublinhado."), description: text("Name of the project in Compose.", "Nome do projeto no Compose.") },
      app_dir: { type: "text", pattern: /^\/[\w.-]+(\/[\w.-]+)+$/, rule: text("Full path of a folder inside another one, such as /opt/app.", "Caminho completo de uma pasta dentro de outra, como /opt/app."), description: text("Folder of the application on the server.", "Pasta da aplicação no servidor.") },
      compose_source: { type: "file", rule: text("A file of the project.", "Um arquivo do projeto."), description: text("Compose file to send. Without it, an example is created to edit.", "Arquivo do Compose a enviar. Sem ele, nasce um exemplo para editar.") },
    },
    secrets: [{ name: "vault_app_env", optional: true, description: text("Whole text of the .env file of the application.", "Texto inteiro do arquivo .env da aplicação.") }],
  },
  {
    id: "backup-offsite",
    title: text("Backup to outside of the server", "Backup para fora do servidor"),
    summary: text("Copies folders every day with restic, keeps the last days and weeks and checks the copy.", "Copia pastas todo dia com o restic, guarda os últimos dias e semanas e confere a cópia."),
    collections: [],
    changesAccess: false,
    systems: SYSTEMS,
    warnings: [
      text("Losing the password of restic is losing the backup. Keep a copy of it outside of this project.", "Perder a senha do restic é perder o backup. Guarde uma cópia dela fora deste projeto."),
      text("A database needs a dump: its folder copied while it runs may not open again.", "Banco de dados precisa de dump: a pasta dele copiada em uso pode não abrir de novo."),
      text("Copies older than the days and weeks chosen are deleted from the repository.", "Cópias mais antigas que os dias e as semanas escolhidos são apagadas do repositório."),
      NOT_A_TEST,
    ],
    playbook: String(backupPlaybook),
    files: [
      { name: "env.j2", folder: "templates", content: String(backupEnv) },
      { name: "restic.sh.j2", folder: "templates", content: String(backupScript) },
      { name: "backup.service.j2", folder: "templates", content: String(backupService) },
      { name: "backup.timer.j2", folder: "templates", content: String(backupTimer) },
    ],
    rules: {
      backup_paths: { type: "texts", pattern: ABSOLUTE, min: 1, rule: ABSOLUTE_RULE, description: text("Folders to copy. They must exist on the server.", "Pastas a copiar. Elas precisam existir no servidor.") },
      backup_repository: { type: "text", required: true, pattern: /^\S+$/, rule: text("The address without a password, such as s3:https://server/bucket.", "O endereço sem senha, como s3:https://servidor/bucket."), description: text("Where the copy goes, as restic writes it.", "Para onde vai a cópia, como o restic escreve.") },
      backup_time: { type: "text", pattern: /^([01]\d|2[0-3]):[0-5]\d$/, rule: text("Hour and minute, such as 03:30.", "Hora e minuto, como 03:30."), description: text("Time of the day, in the time zone of the server.", "Hora do dia, no fuso do servidor.") },
      backup_keep_daily: { type: "integer", min: 1, max: 3650, rule: text("From 1 to 3650.", "De 1 a 3650."), description: text("How many daily copies to keep.", "Quantas cópias diárias guardar.") },
      backup_keep_weekly: { type: "integer", min: 0, max: 520, rule: text("From 0 to 520.", "De 0 a 520."), description: text("How many weekly copies to keep.", "Quantas cópias semanais guardar.") },
    },
    secrets: [
      { name: "vault_restic_password", optional: false, description: text("Password that encrypts the backup.", "Senha que criptografa o backup.") },
      { name: "vault_backup_access_key", optional: true, description: text("Access key of an S3 storage.", "Chave de acesso de um armazenamento S3.") },
      { name: "vault_backup_secret_key", optional: true, description: text("Secret key of an S3 storage.", "Chave secreta de um armazenamento S3.") },
    ],
  },
  {
    id: "system-update",
    title: text("Update the servers", "Atualizar os servidores"),
    summary: text("Updates one machine at a time, restarts it only when allowed and stops at the first failure.", "Atualiza uma máquina por vez, reinicia só com permissão e para na primeira falha."),
    collections: [],
    changesAccess: false,
    systems: SYSTEMS,
    warnings: [
      text("An updated service may restart during the update.", "Um serviço atualizado pode reiniciar durante a atualização."),
      text("With the restart allowed, the machine is out of the air until it comes back.", "Com o reinício permitido, a máquina fica fora do ar até voltar."),
    ],
    playbook: String(updatePlaybook),
    files: [],
    rules: {
      update_serial: { type: "integer", min: 1, max: 1000, rule: text("One or more.", "Um ou mais."), description: text("How many machines to update at the same time.", "Quantas máquinas atualizar ao mesmo tempo.") },
      allow_reboot: { type: "boolean", description: text("Restart a machine when an update asks for it.", "Reiniciar a máquina quando uma atualização pedir.") },
      reboot_timeout: { type: "integer", min: 30, max: 7200, rule: text("From 30 to 7200 seconds.", "De 30 a 7200 segundos."), description: text("How long to wait for a machine to come back, in seconds.", "Quanto esperar a máquina voltar, em segundos.") },
    },
    secrets: [],
  },
  {
    id: "team-access",
    title: text("Access of the team", "Acesso da equipe"),
    summary: text("Creates the accounts and SSH keys of the team and takes the access away from who left.", "Cria as contas e as chaves SSH da equipe e retira o acesso de quem saiu."),
    collections: [POSIX],
    changesAccess: true,
    systems: SYSTEMS,
    warnings: [
      text("The keys of each person become exactly the ones of the list. The account of the connection only gains keys and is never removed.", "As chaves de cada pessoa passam a ser exatamente as da lista. A conta da conexão só ganha chaves e nunca é retirada."),
      text("An account that leaves is locked and loses its keys, and its folder stays. A session that is open goes on until it ends.", "A conta de quem saiu é bloqueada e perde as chaves, e a pasta fica. Uma sessão aberta continua até terminar."),
      text("The accounts have no password. For someone of the sudo group to become root, create one on the server with: sudo passwd <name>.", "As contas não têm senha. Para alguém do grupo sudo virar root, crie uma no servidor com: sudo passwd <nome>."),
    ],
    playbook: String(teamPlaybook),
    files: [],
    rules: {
      team_users: { type: "people", rule: text("Each person with name, keys and, when needed, groups.", "Cada pessoa com name, keys e, quando preciso, groups."), description: text("People with access: name, groups that exist and public keys.", "Pessoas com acesso: nome, grupos que existem e chaves públicas.") },
      removed_users: { type: "texts", pattern: ACCOUNT, rule: ACCOUNT_RULE, description: text("Accounts that lose the access.", "Contas que perdem o acesso.") },
    },
    secrets: [],
  },
  {
    id: "server-check",
    title: text("General check", "Conferência geral"),
    summary: text("Reports disk, memory, pending restart, services that failed and certificates. Changes nothing.", "Mostra disco, memória, reinício pendente, serviços com falha e certificados. Não muda nada."),
    collections: [],
    changesAccess: false,
    systems: SYSTEMS,
    warnings: [],
    playbook: String(checkPlaybook),
    files: [],
    rules: {
      disk_warn_percent: { type: "integer", min: 1, max: 100, rule: text("From 1 to 100.", "De 1 a 100."), description: text("Use of a disk, in percent, from which it is a warning.", "Uso de um disco, em porcentagem, a partir do qual ele é um aviso.") },
      certificate_paths: { type: "texts", pattern: ABSOLUTE, rule: ABSOLUTE_RULE, description: text("Certificates whose validity to check.", "Certificados cuja validade conferir.") },
    },
    secrets: [],
  },
];

/* ----------------------------------------------------------- List and show */

const summaryOf = ({ id, title, summary, collections, changesAccess, systems, warnings }: TemplateDefinition): TemplateSummary => structuredClone({ id, title, summary, collections, changesAccess, systems, warnings });

/** Every template, in the order to show. */
export function listTemplates(): TemplateSummary[] {
  return DEFINITIONS.map(summaryOf);
}

function requireTemplate(id: string): TemplateDefinition {
  const found = DEFINITIONS.find((t) => t.id === id);
  if (!found) throw error.notFound(`There is no template with this name. There are: ${DEFINITIONS.map((t) => t.id).join(", ")}.`, { templates: DEFINITIONS.map((t) => t.id) });
  return found;
}

type RawTask = Record<string, unknown> & { name: string; block?: RawTask[]; rescue?: RawTask[]; always?: RawTask[] };
interface RawPlay { name: string; vars: Record<string, unknown>; tasks?: RawTask[]; handlers?: RawTask[] }

const playsOf = (template: TemplateDefinition) => parse(template.playbook, { merge: true }) as RawPlay[];

function tasksOf(plays: RawPlay[]): TemplateTask[] {
  const visit = (play: string, tasks: RawTask[], when: TemplateTask["when"]): TemplateTask[] =>
    tasks.flatMap((t) => (t.block ? [...visit(play, t.block, when), ...visit(play, t.rescue ?? [], "on-failure"), ...visit(play, t.always ?? [], when)] : [{ play, name: t.name, when }]));
  return plays.flatMap((p) => [...visit(p.name, p.tasks ?? [], "always"), ...visit(p.name, p.handlers ?? [], "on-change")]);
}

/** A template with its variables, secrets and tasks, in the order they run. */
export function showTemplate(id: string): TemplateDetail {
  const template = requireTemplate(id);
  const plays = playsOf(template);
  const variables = Object.entries(template.rules).map(([name, { type, required, description, rule }]): TemplateVariable => ({ name, type, default: plays[0]!.vars[name], required: required ?? false, description, rule: rule ?? null }));
  return { ...summaryOf(template), variables: structuredClone(variables), secrets: structuredClone(template.secrets), tasks: tasksOf(plays) };
}

/* ------------------------------------------------------------------ Values */

const KEY_TYPES = /^(ssh-ed25519|ssh-rsa|ecdsa-sha2-nistp(256|384|521)|sk-ssh-ed25519@openssh\.com|sk-ecdsa-sha2-nistp256@openssh\.com)$/;
const PRIVATE = /BEGIN [A-Z0-9 ]*PRIVATE KEY|PuTTY-User-Key-File/i;
/** Expressions of Ansible: a value is data, and one of these would run. */
const EXPRESSION = /\{\{|\{%|\{#/;
const CONTROL = /[\u0000-\u001f\u007f\u0085\u2028\u2029]/;

/** True for the whole line of a `.pub` file: the type outside is the same as inside, and every part is there. */
export function isPublicKey(line: string): boolean {
  const [type = "", data = ""] = line.trim().split(/ +/);
  if (CONTROL.test(line.trim()) || !KEY_TYPES.test(type) || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return false;
  const bytes = Buffer.from(data, "base64");
  const parts: Buffer[] = [];
  for (let at = 0; at < bytes.length;) {
    if (at + 4 > bytes.length) return false;
    const end = at + 4 + bytes.readUInt32BE(at);
    if (end > bytes.length) return false;
    parts.push(bytes.subarray(at + 4, end));
    at = end;
  }
  if (parts[0]?.toString() !== type || parts.length < 2) return false;
  if (type === "ssh-ed25519") return parts.length === 2 && parts[1]!.length === 32;
  return type !== "ssh-rsa" || (parts.length === 3 && parts[2]!.length >= 256);
}

export interface TemplatePerson {
  name: string;
  groups: string[];
  keys: string[];
}

/** What a value has to be, when the variable has no rule of its own. */
const TYPE_RULES: Record<TemplateVariableType, string> = {
  text: "Give a text of one line, without an expression of Ansible.",
  integer: "Give a whole number.",
  boolean: "Give true or false.",
  texts: "Give a list of texts.",
  integers: "Give a list of whole numbers.",
  "public-key": "Give the whole line of a .pub file, with ssh-ed25519, ssh-rsa of 2048 bits or more, or ecdsa.",
  file: "Give a file of the project.",
  people: "Give a list of people.",
};

const textOf = (value: unknown) => (typeof value === "string" && !EXPRESSION.test(value) && !CONTROL.test(value.trim()) ? value.trim() : undefined);
const integerOf = (value: unknown) => (typeof value === "number" && Number.isSafeInteger(value) ? value : typeof value === "string" && /^-?\d{1,15}$/.test(value.trim()) ? Number(value) : undefined);

/** A list as it comes: an array, JSON or texts between commas. */
function listOf(value: unknown): unknown[] | undefined {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string") return typeof value === "number" ? [value] : undefined;
  if (!value.trim()) return [];
  if (/^\s*\[/.test(value)) {
    try {
      const parsed: unknown = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : undefined;
    } catch {
      return undefined;
    }
  }
  return value.split(",").map((v) => v.trim());
}

function personOf(value: unknown): TemplatePerson | undefined {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return undefined;
  const { name, groups = [], keys, ...rest } = value as Record<string, unknown>;
  const person = { name: textOf(name), groups: listOf(groups)?.map(textOf), keys: listOf(keys)?.map(textOf) };
  if (Object.keys(rest).length || !person.name || !ACCOUNT.test(person.name)) return undefined;
  if (!person.groups?.every((g) => g !== undefined && /^[a-z_][a-z0-9_-]{0,31}$/.test(g))) return undefined;
  return person.keys?.length && person.keys.every((k) => k !== undefined && isPublicKey(k)) ? (person as TemplatePerson) : undefined;
}

/** The value with its type, or undefined when it is not what the variable takes. */
function typed(value: unknown, rule: VariableRule): unknown {
  const fits = (v: unknown) => (typeof v === "number" ? v >= (rule.min ?? -Infinity) && v <= (rule.max ?? Infinity) : typeof v === "string" && v !== "" && (rule.pattern?.test(v) ?? true));
  const every = (items: unknown[] | undefined) => (items?.every(fits) ? [...new Set(items)] : undefined);
  switch (rule.type) {
    case "integer": return fits(integerOf(value)) ? integerOf(value) : undefined;
    case "integers": return every(listOf(value)?.map(integerOf));
    case "boolean": return typeof value === "boolean" ? value : /^(true|false)$/i.test(String(value).trim()) ? /^true$/i.test(String(value).trim()) : undefined;
    case "texts": {
      const items = every(listOf(value)?.map(textOf));
      return items && items.length >= (rule.min ?? 0) ? items : undefined;
    }
    case "public-key": return typeof value === "string" && textOf(value) && isPublicKey(value) ? value.trim() : undefined;
    case "people": {
      const people = listOf(value)?.map(personOf);
      return people?.every((p) => p !== undefined) && new Set(people.map((p) => p!.name)).size === people.length ? people : undefined;
    }
    default: return fits(textOf(value)) ? textOf(value) : undefined;
  }
}

/** Every text inside a value, names of maps included. */
const textsIn = (value: unknown): string[] => (value !== null && typeof value === "object" ? Object.entries(value).flatMap(([k, v]) => [...(Array.isArray(value) ? [] : [k]), ...textsIn(v)]) : [String(value)]);

/** Checks what a person gave. A secret is looked for before anything else, and no refusal repeats a value. */
function readValues(template: TemplateDefinition, given: Record<string, unknown>, where: { project: string; environment: string }, deps: AnsibleDeps): Map<string, unknown> {
  const secret = (what: string, field?: string) => error.usage(`${what} is or looks like a secret, and a playbook is open text. Save it with ansible secret set, and the playbook reads it from there.`, { ...(field ? { field } : {}), reason: "secret" });
  for (const [name, value] of Object.entries(given)) {
    if (holdsSecret(name, where, deps)) throw secret("The name of a variable");
    for (const part of [typeof value === "string" ? value : JSON.stringify(value) ?? "", ...textsIn(value)]) {
      if (PRIVATE.test(part)) throw error.usage(`${name} has a private key. It never leaves your machine: give the public one, from the .pub file.`, { field: name, reason: "secret" });
      if (holdsSecretInVar(`${name}=${part}`, where, deps)) throw secret(name, name);
    }
  }
  const names = Object.keys(template.rules);
  const values = new Map<string, unknown>();
  for (const [name, value] of Object.entries(given)) {
    const rule = Object.hasOwn(template.rules, name) ? template.rules[name] : undefined;
    if (!rule) throw error.usage(`${template.id} has no variable "${name}". It has: ${names.join(", ")}.`, { field: name, reason: "unknown", variables: names });
    const result = typed(value, rule);
    if (result === undefined) throw error.usage(`The value of ${name} does not serve. ${rule.rule?.en ?? TYPE_RULES[rule.type]}`, { field: name, reason: "invalid", type: rule.type });
    values.set(name, result);
  }
  const missing = names.find((name) => template.rules[name]!.required && !values.has(name));
  if (missing) throw error.usage(`Give a value to ${missing}: ${template.rules[missing]!.description.en}`, { field: missing, reason: "required" });
  const people = (values.get("team_users") ?? []) as TemplatePerson[];
  const both = ((values.get("removed_users") ?? []) as string[]).filter((name) => people.some((p) => p.name === name));
  if (both.length) throw error.usage(`${both.join(", ")} cannot be in team_users and in removed_users.`, { field: "removed_users", reason: "invalid" });
  return values;
}

/* ----------------------------------------------------------------- Writing */

interface Edit { from: number; to: number; text: string }
const edited = (source: string, edits: Edit[]) => edits.sort((a, b) => b.from - a.from).reduce((out, e) => out.slice(0, e.from) + e.text + out.slice(e.to), source);
const rangeOf = (node: unknown) => (node as Node).range!;
const keyName = (pair: Pair) => (isScalar(pair.key) ? String(pair.key.value) : "");

/** A value in YAML. JSON is YAML, and quotes keep any text as data. */
function yamlOf(value: unknown, indent: string): string {
  if (!Array.isArray(value)) return JSON.stringify(value);
  const flow = (items: unknown[]) => `[${items.map((v) => JSON.stringify(v)).join(", ")}]`;
  if (!value.length || typeof value[0] !== "object") return flow(value);
  return (value as TemplatePerson[]).map((p) => `\n${indent}  - name: ${JSON.stringify(p.name)}\n${indent}    groups: ${flow(p.groups)}\n${indent}    keys:${p.keys.map((k) => `\n${indent}      - ${JSON.stringify(k)}`).join("")}`).join("");
}

/** The playbook with the target and the values in their places, and every comment kept. */
function fillPlaybook(source: string, target: string, values: Map<string, unknown>): string {
  const plays = (parseDocument(source).contents as unknown as { items: YAMLMap[] }).items;
  const edits: Edit[] = [];
  const left = new Set(values.keys());
  for (const play of plays) {
    for (const pair of play.items as Pair[]) {
      if (keyName(pair) === "hosts") edits.push({ from: rangeOf(pair.value)[0], to: rangeOf(pair.value)[1], text: JSON.stringify(target) });
      if (keyName(pair) !== "vars" || !isMap(pair.value)) continue;
      for (const variable of pair.value.items as Pair[]) {
        const name = keyName(variable);
        if (!left.delete(name)) continue;
        const start = rangeOf(variable.key)[0];
        const [from, to] = rangeOf(variable.value);
        const written = yamlOf(values.get(name), " ".repeat(start - source.lastIndexOf("\n", start) - 1));
        // A list of its own lines starts right after the colon.
        edits.push({ from: written.startsWith("\n") ? from - 1 : from, to, text: written });
      }
    }
  }
  return edited(source, edits);
}

/* ------------------------------------------------------------ Requirements */

const REQUIREMENT_FILES = ["requirements.yml", "requirements.yaml", "collections/requirements.yml", "collections/requirements.yaml"];

/** End of the last line that a node uses. A block has the comments that follow it in its range, so its last item says where it ends. */
function lineAfter(source: string, node: unknown): number {
  let last = node;
  while (isCollection(last) && !last.flow && last.items.length) {
    const item = last.items.at(-1) as Pair | Node;
    last = "key" in item ? (item.value ?? item.key) : item;
  }
  const end = source.indexOf("\n", rangeOf(last)[1]);
  return end < 0 ? source.length : end;
}

/** The text of a requirements file with more collections. Everything else stays byte by byte. */
function withCollections(source: string, added: TemplateCollection[], file: string): string {
  const cannot = () => error.config(`${file} cannot be changed here. Add to its collections: ${added.map((c) => `${c.name} ${c.version}`).join(", ")}.`, { path: file, reason: "requirements" });
  const block = (indent: string) => added.map((c) => `\n${indent}- name: ${c.name}\n${indent}  version: ${JSON.stringify(c.version)}`).join("");
  const document = parseDocument(source, { logLevel: "silent" });
  const contents = document.contents as Node | null;
  // A file with nothing, or only with comments, is an empty value.
  const empty = contents === null || (isScalar(contents) && contents.value === null);
  if (document.errors.length || (!empty && !isMap(contents))) throw cannot();
  const pair = isMap(contents) ? (contents.items as Pair[]).find((p) => keyName(p) === "collections") : undefined;
  const value = pair?.value;
  let after: string;
  if (!pair) after = `${source}${source === "" || source.endsWith("\n") ? "" : "\n"}collections:${block("  ")}\n`;
  else if (isAlias(value)) throw cannot();
  else if (isSeq(value) && value.items.length && !value.flow) {
    const first = rangeOf(value)[0];
    const at = lineAfter(source, value);
    after = edited(source, [{ from: at, to: at, text: block(" ".repeat(first - source.lastIndexOf("\n", first - 1) - 1)) }]);
  } else if (isSeq(value) && value.items.length) {
    const close = rangeOf(value)[1] - 1;
    after = edited(source, [{ from: close, to: close, text: added.map((c) => `, {name: ${c.name}, version: ${JSON.stringify(c.version)}}`).join("") }]);
  } else if (isSeq(value)) after = edited(source, [{ from: rangeOf(value)[0] - 1, to: rangeOf(value)[1], text: block("  ") }]);
  else {
    const at = lineAfter(source, pair.key);
    after = edited(source, [{ from: at, to: at, text: block("  ") }]);
  }
  // The proof that nothing else changed is reading it again.
  const before = (parse(source, { logLevel: "silent" }) ?? {}) as { collections?: unknown[] | null };
  const wanted = { ...before, collections: [...(before.collections ?? []), ...added.map(({ name, version }) => ({ name, version }))] };
  let now: unknown;
  try {
    now = parse(after, { logLevel: "silent" });
  } catch {
    throw cannot();
  }
  if (!Bun.deepEquals(now, wanted)) throw cannot();
  return after;
}

/** The file that gains the collections: the one that has some, one that can have them, or a new one. */
function requirementsWith(root: string, added: TemplateCollection[]): WantedFile {
  const present = REQUIREMENT_FILES.map((path) => ({ path, source: readProjectFile(root, path) })).filter((f): f is { path: string; source: string } => f.source !== undefined);
  const contents = (source: string) => parseDocument(source, { logLevel: "silent" }).contents;
  const chosen = present.find((f) => { const c = contents(f.source); return isMap(c) && c.has("collections"); }) ?? present.find((f) => !isSeq(contents(f.source)));
  if (chosen) return { path: chosen.path, after: withCollections(chosen.source, added, chosen.path) };
  // The old form is only a list of roles, and has no place for collections.
  const path = present.length ? "collections/requirements.yml" : "requirements.yml";
  return { path, after: withCollections(readProjectFile(root, path) ?? "---\n", added, path) };
}

/* -------------------------------------------------------------------- Plan */

export interface TemplateRequest {
  template: string;
  /** Environment of the project. It may be left out when there is only one. */
  environment?: string;
  /** Group or machine. Left out, it is the only group; `all` has to be asked for. */
  hosts?: string;
  variables?: Record<string, unknown>;
  /** Name of the playbook inside `playbooks/`; the name of the template when left out. */
  file?: string;
}

export interface TemplateTarget {
  name: string;
  kind: "group" | "host";
  hosts: string[];
}

export interface TemplateFile {
  path: string;
  action: "create" | "update";
  /** The whole text, with any known secret replaced. */
  content: string;
  diff: string;
}

export interface PlannedCollection extends TemplateCollection {
  /** Already in the requirements, with the version asked there. */
  requested: boolean;
  requestedVersion: string | null;
  /** True when this plan writes it in the requirements. */
  added: boolean;
  /** Version Ansible finds, null when there is none or it is not known. */
  installed: string | null;
  /** Null when it could not be checked, such as without Ansible. */
  missing: boolean | null;
}

export interface PlannedSecret extends TemplateSecret {
  /** `unknown` when an encrypted file does not open here. */
  state: "present" | "missing" | "unknown";
  /** Command that creates it, null when it is there. */
  command: string | null;
}

export interface TemplatePlan {
  project: string;
  environment: string;
  template: string;
  target: TemplateTarget;
  /** The playbook, relative to the project. */
  file: string;
  files: TemplateFile[];
  collections: PlannedCollection[];
  /** Command that installs the collections that are missing, null when there is none. */
  install: string | null;
  secrets: PlannedSecret[];
  warnings: Localized[];
  /** Identifies this change, to refuse it when a file changes before the confirmation. */
  digest: string;
}

const command = (...words: string[]) => [manifest.bin, manifest.edition, "ansible", ...words].join(" ");

/** Path of the playbook, always where the project looks for playbooks. */
function playbookPath(template: TemplateDefinition, file: string | undefined): string {
  if (file === undefined) return `playbooks/${template.id}.yml`;
  const parts = file.replace(/^playbooks\//, "").split("/");
  const name = parts.pop()!;
  const plain = (part: string) => /^\w[\w.-]*$/.test(part) && !part.includes("..");
  const reserved = /^(group_vars|host_vars|vars|roles|tasks|templates|files|venv|node_modules|__pycache__)$/;
  if (!plain(name) || !/^[^.]+$|\.ya?ml$/.test(name) || parts.length > 3 || !parts.every((p) => plain(p) && !reserved.test(p))) {
    throw error.usage("Give the name of the playbook, such as web.yml or production/web.yml. It goes in the playbooks folder of the project.", { field: "file", reason: "invalid" });
  }
  return ["playbooks", ...parts, /\.ya?ml$/.test(name) ? name : `${name}.yml`].join("/");
}

/** Finds the group or the machine, in the files first and then by Ansible, which knows the ones of a script. */
async function findTarget(files: EnvironmentFiles, wanted: string | undefined, deps: AnsibleDeps): Promise<TemplateTarget> {
  const groups = new Map<string, Set<string>>();
  const hosts = new Set(files.hosts);
  const collect = (name: string, seen: string[] = []): string[] => {
    const group = files.groups.get(name);
    return !group || seen.includes(name) ? [] : [...group.hosts, ...[...group.children].flatMap((c) => collect(c, [...seen, name]))];
  };
  for (const name of files.groups.keys()) groups.set(name, new Set(collect(name)));
  const written = wanted !== undefined && (groups.has(wanted) || hosts.has(wanted));
  if (!written && files.sources.some((s) => s.format === "dynamic" || s.format === "encrypted")) {
    const { inventory } = await readInventory(files.project, files.environment, deps);
    const add = (group: InventoryGroup): string[] => {
      const all = [...group.hosts, ...group.children.flatMap(add)];
      groups.set(group.name, new Set([...(groups.get(group.name) ?? []), ...all]));
      return all;
    };
    inventory.groups.forEach(add);
    inventory.hosts.forEach((h) => hosts.add(h.name));
  }
  const names = [...groups.keys()].filter((n) => n !== "all" && n !== "ungrouped").sort();
  const known = names.length ? `${files.environment.name} has: ${names.join(", ")}.` : `${files.environment.name} has no group: create one with ansible group add, or give a machine.`;
  if (wanted === undefined) {
    if (names.length !== 1) throw error.usage(`Choose the group of machines. ${known} Use all only to reach every machine.`, { field: "hosts", reason: "target", groups: names });
    wanted = names[0]!;
  }
  if (wanted === "all") return { name: "all", kind: "group", hosts: [...hosts].sort() };
  const group = wanted === "ungrouped" ? undefined : groups.get(wanted);
  if (group) return { name: wanted, kind: "group", hosts: [...group].sort() };
  if (hosts.has(wanted)) return { name: wanted, kind: "host", hosts: [wanted] };
  throw error.notFound(`There is no such group or machine. ${known}`, { field: "hosts", reason: "target", groups: names });
}

/** Which secrets the target already sees: its own, the ones of the groups above it and the ones of everyone. */
function planSecrets(template: TemplateDefinition, files: EnvironmentFiles, target: TemplateTarget): PlannedSecret[] {
  const above = (name: string, seen: string[] = []): string[] => (seen.includes(name) ? [] : [name, ...[...files.groups].filter(([, g]) => g.children.has(name)).flatMap(([parent]) => above(parent, [...seen, name]))]);
  const known = new Set(target.kind === "host" ? files.effective(target.name).keys() : ["all", ...above(target.name)].flatMap((g) => files.definitions("group", g).map((v) => v.name)));
  const locked = files.locked().length > 0;
  const { project, environment } = files;
  const scope = target.name === "all" ? [] : [`--${target.kind}`, target.name];
  return template.secrets.map((secret) => {
    const state = known.has(secret.name) ? "present" : locked ? "unknown" : "missing";
    // Only a password that nobody else has to know can be a random one.
    const verb = secret.name === "vault_restic_password" ? "generate" : "set";
    return { ...structuredClone(secret), state, command: state === "present" ? null : command("secret", verb, secret.name, "--project", project.name, "--env", environment.name, ...scope) };
  });
}

const satisfies = (version: string, range: string) => Bun.semver.satisfies(version, range.replaceAll(",", " "));

/** What the requirements ask and what Ansible finds. A machine without Ansible still gets a plan. */
async function planCollections(template: TemplateDefinition, project: AnsibleProject, deps: AnsibleDeps): Promise<{ collections: PlannedCollection[]; warnings: Localized[] }> {
  if (!template.collections.length) return { collections: [], warnings: [] };
  const asked = readRequirements(project.path).items.filter((r) => r.kind === "collection");
  let present: Array<{ name: string; version: string | null }> | null = null;
  try {
    present = (await listGalaxy(project, deps)).collections.filter((c) => c.used);
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
  }
  const warnings: Localized[] = [];
  const collections = template.collections.map((c): PlannedCollection => {
    const request = asked.find((r) => r.name === c.name);
    const found = present?.find((p) => p.name === c.name);
    const installed = found?.version ?? null;
    const old = [request?.version, installed].find((v) => v && /^\d+\.\d+\.\d+/.test(v) && !satisfies(v, c.version));
    if (old) warnings.push(text(`${c.name} ${old} was not tested with this template, which asks for ${c.version}. Change it in the requirements if a task fails.`, `${c.name} ${old} não foi testada com este modelo, que pede ${c.version}. Troque a versão nos requisitos se uma tarefa falhar.`));
    return { ...c, requested: request !== undefined, requestedVersion: request?.version ?? null, added: !request, installed, missing: present === null || (found && installed === null) ? null : installed === null || !satisfies(installed, c.version) };
  });
  return { collections, warnings };
}

async function build(project: AnsibleProject, request: TemplateRequest, deps: AnsibleDeps): Promise<{ plan: TemplatePlan; changes: FilePlan }> {
  requireFolder(project);
  const template = requireTemplate(request.template);
  const environment: AnsibleEnvironment = resolveEnvironment(project, request.environment);
  const values = readValues(template, request.variables ?? {}, { project: project.name, environment: environment.name }, deps);
  const file = playbookPath(template, request.file);
  const folder = dirname(file);
  const name = basename(file).replace(/\.ya?ml$/, "");

  let own = template.files;
  for (const [variable, rule] of Object.entries(template.rules)) {
    if (rule.type !== "file" || !values.has(variable)) continue;
    const path = values.get(variable) as string;
    const real = projectPath(project.path, path);
    if (!existsSync(real) || !lstatSync(real).isFile()) throw error.notFound(`The file of ${variable} was not found in ${project.name}. Give a path from the folder of the project.`, { field: variable, reason: "invalid" });
    values.set(variable, `{{ playbook_dir }}/${relative(projectPath(project.path, folder), real)}`);
    // The example only serves who has no file yet.
    own = [];
  }

  const files = new EnvironmentFiles(project, environment);
  const target = await findTarget(files, request.hosts, deps);
  let playbook = fillPlaybook(template.playbook, target.name, values);
  // The extra files go in a folder with the name of the playbook, so the same template serves more than once.
  for (const f of own) playbook = playbook.replaceAll(`${template.id}/${f.name}`, `${name}/${f.name}`);
  const created: WantedFile[] = [{ path: file, after: playbook }, ...own.map((f) => ({ path: `${folder}/${f.folder}/${name}/${f.name}`, after: f.content }))];
  const existing = created.filter((f) => {
    try {
      lstatSync(join(project.path, f.path));
      return true;
    } catch {
      return false;
    }
  }).map((f) => f.path);
  if (existing.length) throw error.usage(`${project.name} already has ${existing.join(", ")}, and a template never overwrites a file. Give the playbook another name.`, { field: "file", reason: "exists", existing });

  const { collections, warnings } = await planCollections(template, project, deps);
  const added = collections.filter((c) => c.added);
  const changes = planFileChanges(project.path, [...created, ...(added.length ? [requirementsWith(project.path, added)] : [])]);
  const masker = projectMasker(project);
  readRequirements(project.path).teach(masker);
  const line = (l: string) => hideCredentials(masker.line(l));
  return {
    changes,
    plan: {
      project: project.name,
      environment: environment.name,
      template: template.id,
      target,
      file,
      files: changes.files.map((f): TemplateFile => {
        // The text of a template is public. Only a file of the person may have an open secret under a name.
        const mask = created.some((c) => c.path === f.path) ? (l: string) => masker.text(l) : line;
        return { path: f.path, action: f.before === null ? "create" : "update", content: f.after!.split("\n").map(mask).join("\n"), diff: unifiedDiff(f.before ?? "", f.after!, mask) };
      }),
      collections,
      install: collections.some((c) => c.missing !== false) ? command("galaxy", "install", "--project", project.name) : null,
      secrets: planSecrets(template, files, target),
      warnings: [...structuredClone(template.warnings), ...warnings],
      digest: changes.digest,
    },
  };
}

/** What applying a template would write, where it would run and what is missing for that. Writes nothing. */
export async function planTemplate(project: AnsibleProject, request: TemplateRequest, deps: AnsibleDeps = {}): Promise<TemplatePlan> {
  return (await build(project, request, deps)).plan;
}

/** Writes the plan that was confirmed: all the files or none. Installs nothing and runs nothing. */
export async function applyTemplate(project: AnsibleProject, request: TemplateRequest, options: { expected?: string } = {}, deps: AnsibleDeps = {}): Promise<TemplatePlan> {
  const { plan, changes } = await build(project, request, deps);
  requireExpectedPlan(changes, options.expected);
  await applyFileChanges(changes);
  return plan;
}
