/** Install the Tailscale package and distinguish local service health from tailnet enrollment. */
import type { Runner, Step } from "../exec/runner.ts";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { nativeInstallCmd, type DistroInfo } from "../install/methods.ts";
import type { Repository } from "../inventory.ts";
import { parseStatus } from "../tailscale/status.ts";

// Export only the pinned primary key from an isolated keyring. Temporary files live in a root-owned directory.
const repository = `set -eu
tmp=$(mktemp -d /etc/apt/.setupvibe-tailscale-XXXXXXXX)
trap 'rm -rf -- "$tmp"' EXIT
curl --proto '=https' --tlsv1.2 --retry 3 --max-time 60 -fsSL --output "$tmp/download" "$1"
gpg --batch --homedir "$tmp" --import "$tmp/download"
gpg --batch --homedir "$tmp" --export "$2" > "$tmp/key"
test -s "$tmp/key"
install -d -m 0755 /etc/apt/keyrings
chmod 0644 "$tmp/key"
mv -T "$tmp/key" /etc/apt/keyrings/setupvibe-tailscale.gpg
printf '%s\\n' "$3" > "$tmp/source"
chmod 0644 "$tmp/source"
mv -T "$tmp/source" /etc/apt/sources.list.d/setupvibe-tailscale.list
apt-get -o DPkg::Lock::Timeout=600 update`;

export function tailscalePackages(system: "debian" | "ubuntu", distro: DistroInfo, repo: Repository): Step[] {
  if (!/^[a-z0-9-]+$/.test(distro.codename) || !repo?.fingerprints[0]) throw error.config("Missing Tailscale repository details.");
  const fill = (url: string) => url.replaceAll("{distro}", system).replaceAll("{codename}", distro.codename);
  const source = ["deb", "[signed-by=/etc/apt/keyrings/setupvibe-tailscale.gpg]", fill(repo.url), fill(repo.suite), ...repo.components].join(" ");
  return [
    { id: "tailscale-repository", description: "Add the pinned Tailscale APT repository when the package is unavailable",
      skipIf: { argv: ["sh", "-c", "apt-cache madison tailscale | grep -q ."] },
      commands: [{ argv: ["sh", "-c", repository, "setupvibe", fill(repo.key), repo.fingerprints[0], source], sudo: true }] },
    { id: "tailscale", description: "Install the Tailscale client and daemon", commands: nativeInstallCmd(system, ["tailscale"]) },
  ];
}

export interface Pairing {
  state: "connected" | "daemon-pending" | "login-pending" | "approval-pending" | "startup-pending";
  next?: string;
}

/** Keep auth URLs on the interactive terminal and keys on stdin. Never log raw tailscale output. */
export async function pairRemote(runner: Runner, systemd: boolean, authKey?: string, display?: (line: string) => void): Promise<Pairing> {
  const status = async () => parseStatus((await runner.exec({ argv: ["tailscale", "status", "--json"], sudo: true, timeoutMs: 6000 })).stdout);
  if (systemd) {
    const daemon = await runner.exec({ argv: ["systemctl", "enable", "--now", "tailscaled"], sudo: true, timeoutMs: 45000 });
    if (daemon.code) throw new AppError(ExitCode.PARTIAL, "Could not start tailscaled. Check systemctl status tailscaled and repeat remote init.");
  }
  let current = await status();
  for (let attempt = 0; attempt < 3 && (["Starting", "NoState"].includes(current.state) || (systemd && !current.state)); attempt++) {
    await Bun.sleep(400);
    current = await status();
  }
  if (!current.state) {
    if (systemd) throw new AppError(ExitCode.PARTIAL, "The tailscaled system service did not respond. Check journalctl -u tailscaled.");
    return { state: "daemon-pending", next: "Start tailscaled with the host service manager, then repeat remote init." };
  }
  const approval = (): Pairing => ({ state: "approval-pending", next: "Approve this device in the tailnet admin console, then repeat remote init." });
  if (current.state === "NeedsMachineAuth") return approval();
  if (current.state === "Running") return { state: "connected" };
  if (current.state !== "NeedsLogin" && current.state !== "Stopped") return { state: "startup-pending", next: "Check tailscale status and repeat remote init when the daemon is ready." };
  if (authKey || display || current.state === "Stopped") {
    const args = ["tailscale", "up", "--timeout=8s"];
    if (authKey) args.push("--auth-key=file:/dev/stdin");
    const up = await runner.exec({ argv: args, sudo: true, input: authKey, timeoutMs: 15000 });
    current = await status();
    if (current.state === "Running") return { state: "connected" };
    if (current.state === "NeedsMachineAuth") return approval();
    if (authKey && up.code) throw new AppError(ExitCode.NETWORK_OR_API, "Tailscale enrollment failed. Check the enrollment key and network, then repeat remote init.");
    if (authKey) throw new AppError(ExitCode.NETWORK_OR_API, "Tailscale has not confirmed enrollment. Check tailscale status and repeat remote init.");
  }
  if (display && current.authUrl && /^https:\/\/[^\s\x00-\x1f\x7f]+$/.test(current.authUrl)) display("Authorize this device: " + current.authUrl);
  return { state: "login-pending", next: "Run sudo tailscale up to authorize this device, then repeat remote init." };
}
