/** Gerencia chaves do cliente e pareia um destino SSH já conhecido pelo usuário. */
import { existsSync, linkSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { error, AppError } from "../../shared/core/app/errors.ts";
import { ExitCode } from "../../shared/core/app/exit-codes.ts";
import type { Command, Context, Result } from "../../shared/core/cli/registry.ts";
import { SSH_TARGET, defaultPublicKey } from "../../shared/ops/maintenance.ts";
import { publicKey } from "../../shared/init/remote-account.ts";
import type { Host } from "./host.ts";

const keyOption = { name: "--key", argument: { name: "arquivo.pub" }, description: "Caminho da chave pública de identidade." };
const portOption = { name: "--port", argument: { name: "porta" }, description: "Porta do servidor SSH (padrão 22)." };

// A comparação pelo material público preserva opções restritivas e comentários de chaves existentes.
const COPY_ID_REMOTE = `set -eu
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
  if (!path) throw error.notFound(`Instale o cliente OpenSSH para usar ${name}.`);
  return path;
}

async function fingerprint(host: Host, file: string) {
  const r = await host.runner.exec({ argv: [binary(host, "ssh-keygen"), "-l", "-E", "sha256", "-f", file] });
  if (r.code) throw error.usage(`Chave pública inválida em ${file}.`);
  return r.stdout.trim();
}

async function createKey(ctx: Context, host: Host): Promise<Result> {
  const name = ctx.options.name;
  if (typeof name !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(name) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(name)) {
    throw error.usage("Use --name com até 64 letras, números, hífens ou sublinhados.");
  }
  const plain = ctx.options["no-passphrase"] === true;
  if (!plain && (!ctx.interactive || ctx.json)) throw error.usage("Use um terminal para definir a senha ou escolha --no-passphrase.");
  const exe = binary(host, "ssh-keygen");
  const dir = join(host.home, ".ssh");
  const file = join(dir, name);
  if (existsSync(file) || existsSync(file + ".pub")) throw error.usage(`Já existe uma chave com o nome ${name}.`);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const temp = mkdtempSync(join(dir, ".setupvibe-key-"));
  try {
    const generated = join(temp, "key");
    const argv = [exe, "-q", "-t", "ed25519", "-f", generated];
    const code = plain ? (await host.runner.exec({ argv: [...argv, "-N", ""] })).code :
      Bun.spawnSync(argv, { stdin: "inherit", stdout: "inherit", stderr: "inherit" }).exitCode;
    if (code) throw error.credentials("O OpenSSH não concluiu a geração da chave.");
    const signature = await fingerprint(host, generated + ".pub");
    // Links exclusivos conservam permissões/ACLs e protegem um nome criado por outra sessão.
    linkSync(generated, file);
    try { linkSync(generated + ".pub", file + ".pub"); } catch (e) { rmSync(file); throw e; }
    return { data: { publicKey: file + ".pub", fingerprint: signature }, text: `${file}.pub\n${signature}` };
  } finally { rmSync(temp, { recursive: true, force: true }); }
}

async function connect(ctx: Context, host: Host, pair: boolean): Promise<Result> {
  const target = ctx.args[0] ?? "";
  const port = String(ctx.options.port ?? 22);
  if (!target || target.startsWith("-") || !SSH_TARGET.test(target) || /\s/.test(target)) throw error.usage("Informe um destino SSH válido, como dev@vps.");
  if (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535) throw error.usage("A porta deve estar entre 1 e 65535.");
  const file = typeof ctx.options.key === "string" ? resolve(ctx.options.key) : pair ? defaultPublicKey(host.home) : undefined;
  if ((pair || file) && (!file || !file.endsWith(".pub") || !existsSync(file))) throw error.usage("Indique uma chave pública existente com --key arquivo.pub.");
  const ssh = binary(host, "ssh");
  const args = [ssh, "-T", "-p", port, "-o", "ConnectTimeout=10", "-o", "StrictHostKeyChecking=yes",
    "-o", "ClearAllForwardings=yes", "-o", "ForwardAgent=no", "-o", "ControlPath=none"];
  let signature: string | undefined;
  if (file) {
    signature = await fingerprint(host, file);
    const contents = publicKey(file)!;
    if (pair) {
      // Remove o comentário local da chave antes de enviá-la. O comando remoto é constante.
      const input = contents.split(" ").slice(0, 2).join(" ") + "\n";
      const interactive = ctx.interactive && !ctx.json;
      const argv = [...args, "-o", `BatchMode=${interactive ? "no" : "yes"}`, "--", target, COPY_ID_REMOTE];
      const code = interactive ? Bun.spawnSync(argv, { stdin: Buffer.from(input), stdout: "ignore", stderr: "inherit" }).exitCode :
        (await host.runner.exec({ argv, input })).code;
      if (code) throw new AppError(ExitCode.PARTIAL, "Confira a fingerprint do host por um canal confiável, registre-a no known_hosts e verifique o acesso inicial.");
    }
    args.push("-i", file.slice(0, -4), "-o", "IdentitiesOnly=yes");
  }
  args.push("-o", "BatchMode=yes", "-o", "PreferredAuthentications=publickey", "--", target, "true");
  if (file) args.splice(1, 0, "-v", "-o", "FingerprintHash=sha256");
  const r = await host.runner.exec({ argv: args, timeoutMs: 20000 });
  // Um IdentityFile adicional no ssh_config poderia autenticar a sessão com outra chave.
  const accepted = r.stderr.split(/\r?\n/).filter(line => line.includes("Server accepts key:")).at(-1);
  const expected = signature?.match(/SHA256:[A-Za-z0-9+/=]+/)?.[0];
  const verified = !r.code && (!file || Boolean(expected && accepted?.split(/\s+/).includes(expected)));
  const code = verified ? ExitCode.SUCCESS : ExitCode.PARTIAL;
  return { code, data: { target, port: Number(port), publicKey: file, fingerprint: signature, paired: pair, verified },
    text: verified ? `Conexão por chave verificada em ${target}.` : "A nova sessão com chave falhou. Confira known_hosts, ssh-agent e a identidade escolhida." };
}

/** O host é validado antes de ler a pasta pessoal ou chamar OpenSSH. */
export function nativeSshCommand(getHost: (ctx: Context) => Host): Command {
  const target = [{ name: "destino", required: true, description: "Conta e endereço do servidor SSH." }];
  return { name: "ssh", description: "Gerencia o acesso de saída do cliente OpenSSH.", subcommands: [
    { name: "key", description: "Gerencia as chaves locais.", subcommands: [
      { name: "list", description: "Lista chaves públicas e fingerprints SHA-256.", run: async ctx => {
        const host = getHost(ctx);
        const dir = join(host.home, ".ssh");
        const keys = [];
        for (const name of (existsSync(dir) ? readdirSync(dir) : []).filter(n => n.endsWith(".pub")).sort()) {
          const path = join(dir, name);
          try { keys.push({ path, fingerprint: await fingerprint(host, path) }); }
          catch (e) { keys.push({ path, error: e instanceof Error ? e.message : String(e) }); }
        }
        return { code: keys.some(k => k.error) ? ExitCode.PARTIAL : ExitCode.SUCCESS, data: { keys },
          text: keys.map(k => `${k.path}  ${k.fingerprint ?? k.error}`).join("\n") || "Nenhuma chave pública encontrada." };
      } },
      { name: "create", description: "Cria um par Ed25519 com um nome livre.", options: [
        { name: "--name", argument: { name: "nome" }, description: "Nome da nova chave." },
        { name: "--no-passphrase", description: "Autoriza criar a chave privada sem senha." },
      ], run: ctx => createKey(ctx, getHost(ctx)) },
    ] },
    { name: "copy-id", description: "Envia a chave pública a um servidor Unix conhecido e testa outra conexão.",
      arguments: target, options: [keyOption, portOption], run: ctx => connect(ctx, getHost(ctx), true) },
    { name: "test", description: "Testa uma conexão por chave sem pedir senha.", arguments: target,
      options: [keyOption, portOption], run: ctx => connect(ctx, getHost(ctx), false) },
  ] };
}
