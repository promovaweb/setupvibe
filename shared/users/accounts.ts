/** Contas enumeradas pelo NSS do Linux, inclusive usuários de serviço e de diretórios externos. */
import { execFile, type ExecFileException } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

export interface LinuxAccount {
  name: string;
  uid: number;
  gid: number;
  gecos: string;
  home: string;
  shell: string;
}

/** Descarta o campo de senha antes de expor os dados ao CLI ou à TUI. */
export function parseAccounts(passwd: string): LinuxAccount[] {
  return passwd.split("\n").flatMap((line) => {
    const [name, , uid, gid, gecos, home, shell] = line.split(":");
    if (!name || !uid || !gid || !/^\d+$/.test(uid) || !/^\d+$/.test(gid) || shell === undefined || home === undefined) return [];
    return [{ name, uid: Number(uid), gid: Number(gid), gecos: gecos ?? "", home, shell }];
  });
}

export async function listAccounts(): Promise<LinuxAccount[]> {
  const { stdout } = await run("getent", ["passwd"], { encoding: "utf8", maxBuffer: 32 * 1024 * 1024, timeout: 30000 });
  return parseAccounts(stdout);
}

/** Consulta apenas a conta aberta, com os privilégios do operador e sem solicitar autenticação. */
export async function readAccountDetails(name: string, signal: AbortSignal) {
  async function query(file: string, args: string[]) {
    try {
      const { stdout } = await run(file, args, { signal, timeout: 4000, maxBuffer: 1024 * 1024, env: { ...process.env, LC_ALL: "C" } });
      return stdout.trimEnd();
    } catch (err) {
      // Algumas versões do sudo escrevem a negação e devolvem código 1.
      const failure = err as ExecFileException;
      if (file === "sudo" && failure.code === 1) return [failure.stdout, failure.stderr].filter(Boolean).join("\n");
      return undefined;
    }
  }
  const [primary, groups, policy, password, aging] = await Promise.all([
    query("id", ["-gn", "--", name]), query("id", ["-Gnz", "--", name]),
    query("sudo", ["-n", "-l", "-U", name]), query("passwd", ["-S", "--", name]), query("chage", ["-l", "--", name]),
  ]);
  const dates = new Map(aging?.split("\n").map(line => {
    const i = line.indexOf(":");
    return [line.slice(0, i).trim(), line.slice(i + 1).trim()];
  }));
  return {
    primary, groups: groups?.split("\0").filter(Boolean),
    rules: sudoRules(name, policy), password: password?.startsWith(name + " ") ? password.slice(name.length).trimStart().split(/\s+/)[0] : undefined,
    changed: dates.get("Last password change"), expires: dates.get("Password expires"),
    inactive: dates.get("Password inactive"), accountExpires: dates.get("Account expires"),
    minDays: dates.get("Minimum number of days between password change"),
    maxDays: dates.get("Maximum number of days between password change"),
    warnDays: dates.get("Number of days of warning before password expires"),
  };
}

/** Omite os Defaults do sudo. Uma consulta indisponível é distinta de uma negação explícita. */
export function sudoRules(name: string, listing?: string): string[] | undefined {
  if (!listing) return undefined;
  const lines = listing.split("\n");
  if (lines.some(line => line.startsWith(`User ${name} is not allowed to run sudo on `))) return [];
  const header = lines.findIndex(line => line.startsWith(`User ${name} may run the following commands on `));
  if (header < 0) return undefined;
  return lines.slice(header + 1).map(line => line.trim()).filter(Boolean);
}
