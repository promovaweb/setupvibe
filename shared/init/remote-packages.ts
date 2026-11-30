/** Compare the Remote base with dpkg before touching APT or enabling a newly installed SSH service. */
import { existsSync } from "node:fs";
import { error } from "../core/app/errors.ts";
import { resolveInstall, type Inventory } from "../inventory.ts";
import { nativeInstallCmd, nativeRefreshCmd, type DistroInfo } from "../install/methods.ts";
import type { Runner, Step } from "../exec/runner.ts";
import { tailscalePackages } from "./remote-network.ts";
import type { RemoteSystem } from "./remote-environment.ts";

export async function remotePackages(inventory: Inventory, system: RemoteSystem, distro: DistroInfo, runner: Runner) {
  const required = new Set(["sudo", "git", "zsh", "openssh-client", "openssh-server", "ca-certificates", "curl", "gnupg", "passwd", "util-linux"]);
  for (const item of inventory.items.filter(i => i.initOnly && i.id !== "mise")) {
    const method = resolveInstall(item, system);
    if (method?.method !== "native" || !method.packages?.length) throw error.config("Unsupported Remote prerequisite: " + item.id);
    for (const pkg of method.packages) required.add(pkg);
  }
  required.add("tailscale");
  const query = await runner.exec({ argv: ["dpkg-query", "--show", "--showformat=${Package}\\t${Status}\\n", "--", ...required] });
  // dpkg-query returns 1 if any requested package is unknown, while still listing the other packages.
  if (query.code !== 0 && query.code !== 1) throw error.config("Cannot query the dpkg package database.");
  const installed = new Set<string>();
  for (const line of query.stdout.split("\n")) {
    const [name, status] = line.split("\t");
    if (name && required.has(name) && /^(?:install|hold) ok installed$/.test(status ?? "")) installed.add(name);
  }
  const missing = [...required].filter(pkg => !installed.has(pkg));
  const base = missing.filter(pkg => pkg !== "tailscale");
  const steps: Step[] = [];
  if (missing.length) steps.push({ id: "package-index", description: "Refresh the package index", commands: [nativeRefreshCmd(system)!] });
  if (base.length) steps.push({
    id: "remote-packages", description: "Install missing Remote packages: " + base.join(", "),
    // openssh-server uses ucf for sshd_config on Debian and Ubuntu. Also retain existing dpkg conffiles.
    commands: nativeInstallCmd(system, base).map(cmd => ({ ...cmd, env: { UCF_FORCE_CONFFOLD: "1" },
      argv: cmd.argv.filter((arg, index) => arg !== "Dpkg::Options::=--force-confdef" && !(arg === "-o" && cmd.argv[index + 1] === "Dpkg::Options::=--force-confdef")) })),
  });
  const network = missing.includes("tailscale") ? tailscalePackages(system, distro, inventory.repositories.tailscale!) : [];
  return { installed: [...installed].sort(), missing, steps, network };
}

/** Leave an existing SSH listener and its activation policy alone. Only start a server installed by this run. */
export async function checkSshServer(newServer: boolean, systemd: boolean, runner: Runner): Promise<{ state: string; next?: string }> {
  const running = async () => {
    if ((await runner.exec({ argv: ["pgrep", "-x", "sshd"] })).code === 0) return true;
    return systemd && (await runner.exec({ argv: ["systemctl", "is-active", "--quiet", "ssh.socket"] })).code === 0;
  };
  if (await running()) return { state: "active" };
  if (newServer) {
    if (systemd) await runner.exec({ argv: ["systemctl", "enable", "--now", "ssh.service"], sudo: true });
    else if (existsSync("/etc/init.d/ssh")) await runner.exec({ argv: ["/etc/init.d/ssh", "start"], sudo: true });
    if (await running()) return { state: "active" };
  }
  return { state: "activation-pending", next: "Check sshd -t and start the SSH service using the host's service manager." };
}
