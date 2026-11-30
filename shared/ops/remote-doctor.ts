import { join, delimiter } from "node:path";
import { homedir } from "../system/home.ts";
import { miseShims } from "../install/methods.ts";
import type { Finding } from "./maintenance.ts";
import { realRunner } from "../exec/runner.ts";

const base = ["git", "zsh", "mise", "starship", "tailscale"];
const workPath = () => [join(homedir(), ".local", "bin"), miseShims(homedir()), process.env.PATH].join(delimiter);

/** A consulta considera também a sessão SSH sem shell de login. */
export function remoteBaseFindings(
  which = (name: string) => Bun.which(name, { PATH: workPath() }),
): Finding[] {
  const missing = base.filter(name => !which(name));
  return missing.length
    ? [{ id: "remote-base", level: "fail", text: `Faltam ferramentas da base Remote: ${missing.join(", ")}.`, fix: "setupvibe remote init" }]
    : [{ id: "remote-base", level: "ok", text: "Git, Zsh, mise, Starship e Tailscale disponíveis." }];
}

/** Um shim pode continuar no PATH mesmo depois da remoção do programa. */
export async function verifyRemoteBase(): Promise<Finding> {
  const env = { PATH: workPath() };
  const runner = realRunner();
  const available = new Set<string>();
  await Promise.all(base.map(async name => {
    const path = Bun.which(name, env);
    if (!path) return;
    const check = await runner.exec({ argv: [path, name === "tailscale" ? "version" : "--version"], env, timeoutMs: 10000 });
    if (check.code === 0) available.add(name);
  }));
  return remoteBaseFindings(name => available.has(name) ? name : null)[0]!;
}

export function remoteNetworkFinding(state: string, systemd: boolean): Finding {
  if (state === "Running") return { id: "remote-network", level: "ok", text: "Dispositivo conectado à tailnet." };
  if (state === "NeedsMachineAuth") return { id: "remote-network", level: "warn", text: "Aguardando aprovação do dispositivo pelo administrador da tailnet." };
  if (state === "NeedsLogin" || state === "Stopped") return { id: "remote-network", level: "warn", text: `Tailscale aguarda conexão (${state}).`, fix: "setupvibe remote tailscale login" };
  if (state) return { id: "remote-network", level: "warn", text: `Estado do Tailscale: ${state}.`, fix: "setupvibe remote tailscale status" };
  return { id: "remote-network", level: systemd ? "fail" : "warn", text: "O cliente não obteve o estado do daemon tailscaled.", fix: systemd ? "sudo systemctl enable --now tailscaled" : "Inicie tailscaled no supervisor deste ambiente." };
}
