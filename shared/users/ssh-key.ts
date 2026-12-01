/** Leitura e instalação de chaves públicas nas contas Linux. */
import { readFileSync } from "node:fs";
import { error } from "../core/app/errors.ts";

/** Valid SSH public key line. */
const SSH_KEY = /^(ssh-ed25519|ssh-rsa|ecdsa-sha2-nistp(256|384|521)|sk-ssh-ed25519@openssh\.com|sk-ecdsa-sha2-nistp256@openssh\.com) [A-Za-z0-9+/=]+( [^\n]*)?$/;

/** Accept one public key and reject options or extra lines even in a file. */
export function publicKey(value?: string): string | undefined {
  if (value === undefined) return;
  let key: string;
  try {
    key = /^(?:ssh-|sk-|ecdsa-)/.test(value) ? value : readFileSync(value, "utf8");
  } catch { throw error.usage("Cannot read the SSH public key file."); }
  return parsePublicKey(key);
}

/** Valida o texto antes de abrir qualquer arquivo da conta. */
export function parsePublicKey(key: string): string {
  key = key.replace(/\r?\n$/, "");
  if (!SSH_KEY.test(key) || /[\x00-\x1f\x7f]/.test(key)) throw error.usage("Supply exactly one SSH public key.");
  const [type, b64] = key.split(" ");
  const bytes = Buffer.from(b64!, "base64");
  if (bytes.length <= 4 + type!.length || bytes.readUInt32BE(0) !== type!.length ||
      bytes.subarray(4, 4 + type!.length).toString() !== type) throw error.usage("Invalid SSH public key encoding.");
  return key;
}

/** Preserve authorized_keys options when the same key arrives with a different comment. */
export const installKey = `set -eu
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
