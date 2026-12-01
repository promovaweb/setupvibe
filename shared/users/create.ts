/** Planos compartilhados de criação de contas Linux e concessão de sudo. */
import type { System } from "../inventory.ts";
import { installKey, parsePublicKey } from "./ssh-key.ts";
import { validPassword } from "./password.ts";
import type { Step } from "../exec/runner.ts";

/** Valid Linux user names (conservative subset of useradd rules). */
export const USER_NAME = /^[a-z_][a-z0-9_-]{0,31}$/;

export interface UserCreateOptions {
  name: string;
  system: System;
  sshKey?: string;
  sudo?: boolean;
  password?: string;
  /** O instalador pode continuar com a conta de trabalho que já existe. */
  adoptExisting?: boolean;
  /** Sudo without password (temporary in `auto`, spec section 9). */
  nopasswd?: boolean;
  /** Login shell; bash by default, zsh is set later by the shell items. */
  shell?: string;
}

/** Sudo group of a system. */
export function sudoGroup(system: System): string {
  return system === "omarchy" ? "wheel" : "sudo";
}

/** Path of the SetupVibe sudoers rule for a user. */
export function sudoersPath(name: string): string {
  if (!USER_NAME.test(name) || name === "root") throw new Error("Invalid user name for a sudo rule.");
  return `/etc/sudoers.d/90-setupvibe-${name}`;
}

/**
 * Validates the options.
 *
 * @throws when the name or the key is invalid, or the system has no useradd
 */
export function validateUserOptions(o: UserCreateOptions): void {
  if (!USER_NAME.test(o.name)) throw new Error(`Invalid user name: ${o.name}. Use lowercase letters, digits, - and _.`);
  if (o.name === "root") throw new Error("The working user cannot be root.");
  if (o.sshKey !== undefined) parsePublicKey(o.sshKey);
  if (o.system === "macos" || o.system === "windows") throw new Error(`user create is not available on ${o.system}; create the account in the system settings.`);
}

// useradd começa com o login bloqueado. Só depois de o PAM aceitar a senha
// o plano habilita sudo ou SSH. Em caso de falha, desfaz a criação desta execução.
const CREATE_WITH_PASSWORD = [
  "set -eu",
  "unset password",
  'IFS= read -r password && [ -n "$password" ] || { echo "Missing account password" >&2; exit 1; }',
  `base=$(useradd -D | sed -n 's/^HOME=//p')`,
  'case "$base" in /*) ;; *) echo "Invalid useradd home directory" >&2; exit 1 ;; esac',
  'home=${base%/}/$1',
  'for path in "$home" "$3"; do if [ -e "$path" ] || [ -L "$path" ]; then echo "Home or sudo rule already exists." >&2; exit 1; fi; done',
  'useradd --create-home --home-dir "$home" --shell "$2" -- "$1"',
  `trap 'userdel --remove -- "$1"' EXIT`,
  `trap 'exit 1' HUP INT TERM`,
  `printf '%s:%s\\n' "$1" "$password" | chpasswd >/dev/null 2>&1 || { echo "The system could not set the account password." >&2; exit 1; }`,
  "trap - EXIT HUP INT TERM",
].join("\n");

/** Steps that create the user. Run as root. */
export function userCreatePlan(o: UserCreateOptions): Step[] {
  validateUserOptions(o);
  if (o.password !== undefined && !validPassword(o.password)) throw new Error("Invalid account password.");
  const admin = o.sudo || o.nopasswd;
  const steps: Step[] = [o.adoptExisting ? {
    id: "user", description: `Adopt existing login ${o.name}`, stopOnFailure: true,
    commands: [{ argv: ["id", "-u", o.name] }],
  } : {
    id: "user",
    description: `Create ${o.name} with a home folder and a local password`,
    stopOnFailure: true,
    commands: [{
      argv: ["sh", "-c", CREATE_WITH_PASSWORD, "setupvibe-user", o.name, o.shell ?? "/bin/bash", sudoersPath(o.name)],
      sudo: true,
      input: o.password === undefined ? undefined : `${o.password}\n`,
    }],
  }];
  if (admin && !o.adoptExisting) steps.push(groupStep(o.name, o.system));
  if (o.sshKey) {
    // O OpenSSH verifica a chave inteira antes de qualquer alteração da conta.
    steps[0]!.commands.unshift({ argv: ["ssh-keygen", "-lf", "-"], input: o.sshKey + "\n" });
    steps.push({
      id: "ssh-key",
      stopOnFailure: true,
      description: `Install the SSH public key for ${o.name}`,
      commands: [
        { argv: ["runuser", "-u", o.name, "--", "sh", "-c", installKey], sudo: true, input: o.sshKey + "\n" },
      ],
    });
  }
  if (o.nopasswd) steps.push(nopasswdStep(o.name));
  return steps;
}

/** Conserva os grupos suplementares da conta e interrompe o plano se ela não existir. */
function groupStep(name: string, system: System): Step {
  const group = sudoGroup(system);
  return { id: "group", description: `Add ${name} to ${group}`, stopOnFailure: true,
    commands: [{ argv: ["usermod", "--append", "--groups", group, name], sudo: true }] };
}

export function userSudoPlan(name: string, system: System, nopasswd: boolean): Step[] {
  validateUserOptions({ name, system });
  return [groupStep(name, system), nopasswd ? nopasswdStep(name) : removeNopasswdStep(name)];
}

/** Cada execução valida um arquivo temporário próprio no diretório protegido. */
export function nopasswdStep(name: string): Step {
  return installRuleStep(name, sudoersPath(name));
}

/** A fase root remove apenas a regra temporária desta execução. */
export function temporarySudoRule(name: string) {
  const path = `${sudoersPath(name)}-auto-${crypto.randomUUID()}`;
  return { path, step: installRuleStep(name, path) };
}

function installRuleStep(name: string, target: string): Step {
  const installRule = [
    'set -eu',
    'tmp=$(mktemp "${1}.XXXXXXXX")',
    `trap 'rm -f -- "$tmp"' EXIT`,
    'cat > "$tmp"',
    'chmod 0440 "$tmp"',
    'visudo -cf "$tmp"',
    'mv -f -- "$tmp" "$1"',
  ].join("\n");
  return {
    id: "sudo-nopasswd",
    description: `Allow ${name} to use sudo without a password`,
    commands: [{ argv: ["sh", "-c", installRule, "sh", target], sudo: true,
      input: `# Managed by SetupVibe\n${name} ALL=(ALL) NOPASSWD:ALL\n` }],
  };
}

/** Step that removes the NOPASSWD rule (end of `auto`, unless --keep-nopasswd). */
export function removeNopasswdStep(name: string): Step {
  return {
    id: "sudo-nopasswd-remove",
    description: `Remove the sudo rule without password for ${name}`,
    commands: [{ argv: ["rm", "-f", sudoersPath(name)], sudo: true }],
  };
}
