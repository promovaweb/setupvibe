/** Instala o build Linux da versão do host e executa a Remote dentro do Debian escolhido. */
import { manifest } from "../core/app/manifest.ts";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode, exitCodeDescriptions } from "../core/app/exit-codes.ts";
import { RELEASES_BASE } from "../repo.ts";
import { validateRemoteName } from "../init/remote-account.ts";
import { parseOsRelease, normalizeArch } from "../system/detect.ts";
import type { CmdResult } from "../exec/runner.ts";

export type GuestExec = (argv: string[]) => Promise<CmdResult>;
export async function guestOutput(exec: GuestExec, argv: string[]) {
  const r = await exec(argv);
  if (r.code) throw error.config("Verifique " + argv[0] + " no convidado.", { exit: r.code, diagnostic: r.stderr.trim().slice(-1000) });
  return r.stdout.trim();
}

export async function requireDebian(exec: GuestExec) {
  const fields = parseOsRelease(await guestOutput(exec, ["cat", "/etc/os-release"]));
  if (fields.ID !== "debian" || !/^(12|13)(\.|$)/.test(fields.VERSION_ID ?? "")) {
    throw new AppError(ExitCode.UNSUPPORTED_SYSTEM, "Selecione um Debian 12 ou 13.", { system: fields.ID, version: fields.VERSION_ID });
  }
  return fields.VERSION_ID;
}

/** O transporte já selecionou a instância e adquiriu o usuário root. Cada chamada recebe argv. */
export async function provisionGuest(exec: GuestExec, user: string, extra: string[] = []) {
  validateRemoteName(user);
  await requireDebian(exec);
  const arch = normalizeArch(await guestOutput(exec, ["uname", "-m"]));
  if (!["x64", "arm64"].includes(arch)) throw new AppError(ExitCode.UNSUPPORTED_SYSTEM, "CPU Linux incompatível.", { arch });
  const version = manifest.version;
  const asset = "setupvibe-linux-" + arch;
  const url = RELEASES_BASE + "/v" + version + "/";
  const bin = "/usr/local/bin/setupvibe";
  const current = await exec([bin, "--version"]);
  if (current.code || !current.stdout.trim().split(/\s+/).includes(version)) {
    const curl = await exec(["curl", "--version"]);
    const trust = await exec(["test", "-s", "/etc/ssl/certs/ca-certificates.crt"]);
    if (curl.code || trust.code) {
      const apt = ["env", "DEBIAN_FRONTEND=noninteractive", "apt-get"];
      await guestOutput(exec, [...apt, "update"]);
      await guestOutput(exec, [...apt, "install", "-y", "--no-install-recommends", "ca-certificates", "curl"]);
    }
    const tmp = await guestOutput(exec, ["mktemp", "-d", "/tmp/setupvibe-XXXXXXXXXX"]);
    if (!/^\/tmp\/setupvibe-[a-zA-Z0-9]{10}$/.test(tmp)) throw error.config("Diretório temporário inválido no convidado.");
    try {
      for (const name of ["SHA256SUMS", asset]) {
        await guestOutput(exec, ["curl", "-q", "--fail", "--silent", "--show-error", "--location", "--proto", "=https", "--proto-redir", "=https", "--retry", "2", "-o", tmp + "/" + name, url + name]);
      }
      const sums = await guestOutput(exec, ["cat", tmp + "/SHA256SUMS"]);
      const wanted = sums.split(/\r?\n/).map(line => /^([a-f0-9]{64})\s+\*?(\S+)$/.exec(line)).filter(line => line?.[2] === asset);
      const actual = await guestOutput(exec, ["sha256sum", tmp + "/" + asset]);
      if (wanted.length !== 1 || actual.split(/\s/)[0] !== wanted[0]![1]) throw error.config("O SHA-256 do binário Linux diverge da release.");
      const staged = await guestOutput(exec, ["mktemp", "/usr/local/bin/.setupvibe-XXXXXXXXXX"]);
      if (!/^\/usr\/local\/bin\/\.setupvibe-[a-zA-Z0-9]{10}$/.test(staged)) throw error.config("Destino temporário inválido.");
      try {
        await guestOutput(exec, ["install", "-m", "0755", tmp + "/" + asset, staged]);
        await guestOutput(exec, ["mv", "-fT", staged, bin]);
      } finally { await exec(["rm", "-f", staged]); }
    } finally { await exec(["rm", "-rf", tmp]); }
  }
  const result = await exec([bin, "remote", "init", "--user", user, "--non-interactive", "--yes", "--json", ...extra]);
  if (result.code) {
    const code = exitCodeDescriptions.find(c => c.code === result.code)?.code ?? ExitCode.PARTIAL;
    let message = "Confira o diagnóstico da Remote dentro do convidado.";
    try { const parsed = JSON.parse(result.stdout); if (typeof parsed.error?.message === "string") message = parsed.error.message; } catch {}
    throw new AppError(code, message, { user, version, guestExit: result.code });
  }
  return { user, version, arch, provisionedAt: new Date().toISOString() };
}
