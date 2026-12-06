/**
 * Outgoing SSH on the macOS and Windows editions (spec 0023, batch 5).
 *
 * | Command | Function |
 * | --- | --- |
 * | `ssh key list` | public keys in `~/.ssh` with their SHA-256 fingerprints |
 * | `ssh key create --name <name>` | new Ed25519 pair; `--no-passphrase` allows a key without a passphrase |
 * | `ssh copy-id <target>` | sends the public key to a known Unix server and tests a new key-only session |
 * | `ssh test <target>` | tests a key-only session without asking for a password |
 *
 * The host key must already be in `known_hosts` (`StrictHostKeyChecking=yes`).
 * The test only passes when the server accepted the chosen key, read from
 * the verbose output, so an extra `IdentityFile` cannot fake the result.
 */
import { existsSync, linkSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { error, AppError } from "../../shared/core/app/errors.ts";
import { ExitCode } from "../../shared/core/app/exit-codes.ts";
import type { Command, Context, Result } from "../../shared/core/cli/registry.ts";
import { SSH_TARGET, defaultPublicKey } from "../../shared/ops/maintenance.ts";
import { publicKey } from "../../shared/init/remote-account.ts";
import type { Host } from "./host.ts";

const keyOption = { name: "--key", argument: { name: "file.pub" }, description: "Public key of the identity to use." };
const portOption = { name: "--port", argument: { name: "port" }, description: "SSH server port (22 by default)." };


// Comparing the public material keeps restrictive options and comments of existing keys.
export const COPY_ID_REMOTE = `set -eu
umask 077
cd "$HOME"
mkdir -p .ssh
cd .ssh
exec 9>>authorized_keys
flock -x 9
IFS=' ' read -r algorithm blob
if awk -v alg="$algorithm" -v key="$blob" '$1 !~ /^#/ {for (i=1;i<NF;i++) if ($i==alg && $(i+1)==key) found=1} END {exit !found}' authorized_keys; then exit 0; else [ "$?" -eq 1 ] || exit 1; fi
if [ -s authorized_keys ] && [ "$(tail -c 1 authorized_keys | wc -l)" -eq 0 ]; then printf '\\n' >&9; fi
printf '%s %s\\n' "$algorithm" "$blob" >&9`;

function binary(host: Host, name: string) {
  const path = host.which(name);
  if (!path) throw error.notFound(`Install the OpenSSH client to use ${name}.`);
  return path;
}

async function fingerprint(host: Host, file: string) {
  const r = await host.runner.exec({ argv: [binary(host, "ssh-keygen"), "-l", "-E", "sha256", "-f", file] });
  if (r.code) throw error.usage(`Invalid public key in ${file}.`);
  return r.stdout.trim();
}

async function createKey(ctx: Context, host: Host): Promise<Result> {
  const name = ctx.options.name;
  if (typeof name !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(name) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(name)) {
    throw error.usage("Use --name with up to 64 letters, digits, hyphens or underscores.");
  }
  const plain = ctx.options["no-passphrase"] === true;
  if (!plain && (!ctx.interactive || ctx.json)) throw error.usage("Use a terminal to set the passphrase or pass --no-passphrase.");
  const exe = binary(host, "ssh-keygen");
  const dir = join(host.home, ".ssh");
  const file = join(dir, name);
  if (existsSync(file) || existsSync(file + ".pub")) throw error.usage(`A key named ${name} already exists.`);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const temp = mkdtempSync(join(dir, ".setupvibe-key-"));
  try {
    const generated = join(temp, "key");
    const argv = [exe, "-q", "-t", "ed25519", "-f", generated];
    const code = plain ? (await host.runner.exec({ argv: [...argv, "-N", ""] })).code :
      Bun.spawnSync(argv, { stdin: "inherit", stdout: "inherit", stderr: "inherit" }).exitCode;
    if (code) throw error.credentials("OpenSSH did not finish generating the key.");
    const signature = await fingerprint(host, generated + ".pub");
    // Exclusive links keep the modes and ACLs and protect a name created by another session.
    linkSync(generated, file);
    try { linkSync(generated + ".pub", file + ".pub"); } catch (e) { rmSync(file); throw e; }
    return { data: { publicKey: file + ".pub", fingerprint: signature }, text: `${file}.pub\n${signature}` };
  } finally { rmSync(temp, { recursive: true, force: true }); }
}

async function connect(ctx: Context, host: Host, pair: boolean): Promise<Result> {
  const target = ctx.args[0] ?? "";
  const port = String(ctx.options.port ?? 22);
  if (!target || target.startsWith("-") || !SSH_TARGET.test(target) || /\s/.test(target)) throw error.usage("Provide a valid SSH target, such as dev@vps.");
  if (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535) throw error.usage("The port must be between 1 and 65535.");
  const file = typeof ctx.options.key === "string" ? resolve(ctx.options.key) : pair ? defaultPublicKey(host.home) : undefined;
  if ((pair || file) && (!file || !file.endsWith(".pub") || !existsSync(file))) throw error.usage("Point --key to an existing public key file.pub.");
  const ssh = binary(host, "ssh");
  const args = [ssh, "-T", "-p", port, "-o", "ConnectTimeout=10", "-o", "StrictHostKeyChecking=yes",
    "-o", "ClearAllForwardings=yes", "-o", "ForwardAgent=no", "-o", "ControlPath=none"];
  let signature: string | undefined;
  if (file) {
    signature = await fingerprint(host, file);
    const contents = publicKey(file);
    if (!contents) throw error.usage(`Invalid public key in ${file}.`);
    if (pair) {
      // The local comment of the key is dropped before sending it. The remote command is constant.
      const input = contents.split(" ").slice(0, 2).join(" ") + "\n";
      const interactive = ctx.interactive && !ctx.json;
      const argv = [...args, "-o", `BatchMode=${interactive ? "no" : "yes"}`, "--", target, COPY_ID_REMOTE];
      const code = interactive ? Bun.spawnSync(argv, { stdin: Buffer.from(input), stdout: "ignore", stderr: "inherit" }).exitCode :
        (await host.runner.exec({ argv, input })).code;
      if (code) throw new AppError(ExitCode.PARTIAL, "Check the host fingerprint through a trusted channel, add it to known_hosts and check the first access.");
    }
    args.push("-i", file.slice(0, -4), "-o", "IdentitiesOnly=yes");
  }
  args.push("-o", "BatchMode=yes", "-o", "PreferredAuthentications=publickey", "--", target, "true");
  if (file) args.splice(1, 0, "-v", "-o", "FingerprintHash=sha256");
  const r = await host.runner.exec({ argv: args, timeoutMs: 20000 });
  // An extra IdentityFile in ssh_config could authenticate the session with another key.
  const accepted = r.stderr.split(/\r?\n/).filter((line) => line.includes("Server accepts key:")).at(-1);
  const expected = signature?.match(/SHA256:[A-Za-z0-9+/=]+/)?.[0];
  const verified = !r.code && (!file || Boolean(expected && accepted?.split(/\s+/).includes(expected)));
  const code = verified ? ExitCode.SUCCESS : ExitCode.PARTIAL;
  return { code, data: { target, port: Number(port), publicKey: file, fingerprint: signature, paired: pair, verified },
    text: verified ? `Key-based access verified on ${target}.` : "The new key-based session failed. Check known_hosts, ssh-agent and the chosen identity." };
}

/** The host is validated before reading the home folder or calling OpenSSH. */
export function nativeSshCommand(getHost: (ctx: Context) => Host, bin = "setupvibe", session: readonly ExitCode[] = [ExitCode.UNSUPPORTED_SYSTEM]): Command {
  // Every subcommand can also fail without the OpenSSH client (6).
  const codes = (...extra: ExitCode[]) => [ExitCode.NOT_FOUND, ...session, ...extra].sort((a, b) => a - b);
  const target = [{ name: "target", required: true, description: "Account and address of the SSH server." }];
  return { name: "ssh", description: "Manage outgoing access with the OpenSSH client.", subcommands: [
    { name: "key", description: "Manage the local keys.", subcommands: [
      { name: "list", description: "List public keys and their SHA-256 fingerprints.", exitCodes: codes(ExitCode.PARTIAL),
        run: async (ctx) => {
          const host = getHost(ctx);
          const dir = join(host.home, ".ssh");
          const keys: Array<{ path: string; fingerprint?: string; error?: string }> = [];
          for (const name of (existsSync(dir) ? readdirSync(dir) : []).filter((n) => n.endsWith(".pub")).sort()) {
            const path = join(dir, name);
            try { keys.push({ path, fingerprint: await fingerprint(host, path) }); }
            catch (e) { if (e instanceof AppError && e.code === ExitCode.NOT_FOUND) throw e; keys.push({ path, error: e instanceof Error ? e.message : String(e) }); }
          }
          return { code: keys.some((k) => k.error) ? ExitCode.PARTIAL : ExitCode.SUCCESS, data: { keys },
            text: keys.map((k) => `${k.path}  ${k.fingerprint ?? k.error}`).join("\n") || "No public key found." };
        } },
      { name: "create", description: "Create an Ed25519 pair with a name of your choice.",
        exitCodes: codes(ExitCode.CREDENTIALS),
        examples: [`${bin} ssh key create --name work`, `${bin} ssh key create --name ci --no-passphrase`],
        options: [
          { name: "--name", argument: { name: "name" }, required: true, description: "Name of the new key in ~/.ssh." },
          { name: "--no-passphrase", description: "Allow a private key without a passphrase." },
        ], run: (ctx) => createKey(ctx, getHost(ctx)) },
    ] },
    { name: "copy-id", description: "Send the public key to a known Unix server and test a new session.",
      arguments: target, options: [keyOption, portOption], exitCodes: codes(ExitCode.PARTIAL),
      examples: [`${bin} ssh copy-id dev@vps`, `${bin} ssh copy-id dev@vps --key ~/.ssh/work.pub --port 2222`],
      run: (ctx) => connect(ctx, getHost(ctx), true) },
    { name: "test", description: "Test a key-based connection without asking for a password.", arguments: target,
      options: [keyOption, portOption], exitCodes: codes(ExitCode.PARTIAL),
      examples: [`${bin} ssh test dev@vps --key ~/.ssh/work.pub`],
      run: (ctx) => connect(ctx, getHost(ctx), false) },
  ] };
}
