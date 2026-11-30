/** Linux account boundary for the Remote bootstrap. */
import { lstatSync, readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Runner, Step } from "../exec/runner.ts";
import { parseAccounts, type LinuxAccount } from "../users/accounts.ts";
import { SSH_KEY, USER_NAME, sudoersPath } from "../users/create.ts";

const serviceNames = new Set("root daemon bin sys sync games man lp mail news uucp proxy www-data backup list irc gnats nobody messagebus sshd ssh polkitd postfix postgres redis mysql nginx apache docker tailscale sudo adm".split(" "));

export function validateRemoteName(name: string) {
  if (!USER_NAME.test(name) || name.startsWith("_") || name.startsWith("systemd-") || serviceNames.has(name)) {
    throw error.usage("Choose a personal Linux login name. Root and service accounts cannot be working users.");
  }
}

/** NSS failures must not be mistaken for a missing login. */
export async function lookupAccount(runner: Runner, name: string): Promise<LinuxAccount | undefined> {
  const result = await runner.exec({ argv: ["getent", "passwd", name] });
  if (result.code === 2) return undefined;
  const account = parseAccounts(result.stdout)[0];
  if (result.code || account?.name !== name) throw error.config("Cannot resolve the working user through NSS.");
  return account;
}

export function validateLogin(account: LinuxAccount, limits: string, shells: string) {
  validateRemoteName(account.name);
  const min = Number(/^UID_MIN\s+(\d+)/m.exec(limits)?.[1] ?? 1000);
  const max = Number(/^UID_MAX\s+(\d+)/m.exec(limits)?.[1] ?? 60000);
  if (account.uid < min || account.uid > max || account.uid === 0 || account.uid === 65534 || account.gid === 0 ||
      !shells.split(/\s+/).includes(account.shell) || !/\/(?:ba|da|z|fi|k|tc|c|a)?sh$/.test(account.shell) ||
      !/^\/(?:[a-zA-Z0-9._-]+\/)*[a-zA-Z0-9._-]+$/.test(account.home) ||
      account.home.split("/").some(part => part === "." || part === "..") || account.home === "/root") {
    throw error.usage("This account does not have a regular login UID, home and shell.");
  }
}

export function inspectHome(account: LinuxAccount) {
  validateLogin(account, readFileSync("/etc/login.defs", "utf8"), readFileSync("/etc/shells", "utf8"));
  const dir = lstatSync(account.home);
  if (!dir.isDirectory() || dir.uid !== account.uid) throw error.usage("The working user must own their home directory.");
}

/** Accept one public key and reject options or extra lines even in a file. */
export function publicKey(value?: string): string | undefined {
  if (value === undefined) return;
  let key: string;
  try {
    key = /^(?:ssh-|sk-|ecdsa-)/.test(value) ? value : readFileSync(value, "utf8");
  } catch { throw error.usage("Cannot read the SSH public key file."); }
  key = key.replace(/\r?\n$/, "");
  if (!SSH_KEY.test(key) || /[\x00-\x1f\x7f]/.test(key)) throw error.usage("Supply exactly one SSH public key.");
  const [type, b64] = key.split(" ");
  const bytes = Buffer.from(b64!, "base64");
  if (bytes.length <= 4 + type!.length || bytes.readUInt32BE(0) !== type!.length ||
      bytes.subarray(4, 4 + type!.length).toString() !== type) throw error.usage("Invalid SSH public key encoding.");
  return key;
}

// Only a successful useradd arms rollback. A preexisting login, home or rule belongs to its owner.
const create = `set -eu
home=/home/$1
rule=$2
[ ! -e "$home" ] && [ ! -L "$home" ] && [ ! -e "$rule" ] && [ ! -L "$rule" ] || { echo 'Home or sudo rule already exists.' >&2; exit 1; }
IFS= read -r password
useradd --create-home --home-dir "$home" --shell /bin/bash --groups sudo -- "$1"
tmp=''
cleanup() {
  [ -z "$tmp" ] || rm -f -- "$tmp"
  rm -f -- "$rule"
  userdel --remove -- "$1"
}
trap 'cleanup "$1"' EXIT
trap 'exit 1' HUP INT TERM
if [ "$3" = key ]; then
  tmp=$(mktemp /etc/sudoers.d/.setupvibe-XXXXXXXX)
  printf '%s ALL=(ALL:ALL) NOPASSWD: ALL\\n' "$1" > "$tmp"
  chmod 0440 "$tmp"
  visudo -cf "$tmp" >/dev/null
  mv -T -- "$tmp" "$rule"
fi
printf '%s:%s\\n' "$1" "$password" | chpasswd >/dev/null 2>&1 || { echo 'The system rejected the account password.' >&2; exit 1; }
trap - EXIT HUP INT TERM`;

export function createAccountStep(name: string, password?: string): Step {
  validateRemoteName(name);
  // An unguessable credential allows public-key login on hosts that reject locked accounts.
  return { id: "create-user", description: password === undefined ? "Create working user with key-only access and passwordless sudo" : "Create working user with password-authenticated sudo",
    commands: [{ argv: ["sh", "-c", create, "setupvibe", name, sudoersPath(name), password === undefined ? "key" : "password"],
      sudo: true, input: (password ?? randomBytes(48).toString("base64url")) + "\n" }] };
}

/** Preserve authorized_keys options when the same key arrives with a different comment. */
const installKey = `set -eu
cd "$HOME"
umask 077
mkdir -p .ssh
chmod 700 .ssh
cd .ssh
touch authorized_keys
chmod 600 authorized_keys
exec 9>>authorized_keys
flock -x 9
IFS= read -r key
identity=$(printf '%s\\n' "$key" | ssh-keygen -E sha256 -lf -)
fingerprint=$(printf '%s\\n' "$identity" | awk '{print $2}')
if ! ssh-keygen -E sha256 -lf authorized_keys 2>/dev/null | awk -v fp="$fingerprint" '$2 == fp {found=1} END {exit !found}'; then
  if [ -s authorized_keys ] && [ "$(tail -c 1 authorized_keys | wc -l)" -eq 0 ]; then printf '\\n' >&9; fi
  printf '%s\\n' "$key" >&9
fi`;

export function installKeyStep(account: LinuxAccount, key: string, root: boolean): Step {
  const args = ["env", "-i", "PATH=/usr/bin:/bin", "HOME=" + account.home, "sh", "-c", installKey];
  return { id: "ssh-key", description: "Install the public key as the working user", commands: [
    { argv: root ? ["runuser", "-u", account.name, "--", ...args] : args, input: key + "\n" },
  ] };
}

/** Test a fresh sudo session. Locked passwords cannot satisfy a password-based policy. */
export async function verifyAccountSudo(runner: Runner, name: string) {
  const policy = await runner.exec({ argv: ["sudo", "-n", "-l", "-U", name, "--", "/usr/bin/apt-get"] });
  if (!policy.code) {
    if ((await runner.exec({ argv: ["runuser", "-u", name, "--", "sudo", "-kn", "--", "/usr/bin/apt-get", "--version"] })).code === 0) return;
    const password = await runner.exec({ argv: ["passwd", "-S", "--", name] });
    if (!password.code && password.stdout.split(/\s+/)[1] === "P") return;
  }
  throw new AppError(ExitCode.SUDO_PASSWORD, "The account needs usable sudo. Configure its password and sudo policy explicitly, then repeat remote init.");
}
