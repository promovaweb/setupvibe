/** Monta o plano de instalação automática, da seleção de pacotes à configuração do sistema. */
import type { EditionId } from "../core/app/edition.ts";
import { readFileSync } from "node:fs";
import { homedir } from "../system/home.ts";
import { join } from "node:path";
import type { Inventory, Item, System } from "../inventory.ts";
import { resolveInstall } from "../inventory.ts";
import type { Step } from "../exec/runner.ts";
import { itemSteps, miseCmd, misePlatform, nativeInstallCmd, nativeRefreshCmd, nativeRefreshDescription, usesApt, type DistroInfo } from "../install/methods.ts";
import { initPlan } from "../init/plan.ts";
import { securityPlan } from "../security/plan.ts";
import { removeNopasswdStep } from "../users/create.ts";
import { applyBlock, shellSteps } from "../shell/config.ts";
import { migrateSteps, type V1Detection } from "../legacy/v1.ts";
import type { AutoAnswers } from "./answers.ts";
import type { Selection } from "./selection.ts";

export interface AutoContext {
  inventory: Inventory;
  edition: EditionId;
  system: System;
  arch: string;
  distro?: DistroInfo;
  variant: "local" | "remote-headless" | "remote-exposed";
  user: string;
  userHasKey: boolean;
  initDone: boolean;
  /** Total memory in GB, to decide the swap file. */
  memoryGb: number;
  answers: AutoAnswers;
  selection: Selection;
  /** The working user was created by this run with a temporary sudo rule. */
  createdNopasswd: boolean;
  home?: string;
  /** Configure the shell environment (spec section 7). Default true. */
  shell?: boolean;
  /** Load the agent aliases (cco, cxo, oco, cx, oc). Default true. */
  agentAliases?: boolean;
  /** SetupVibe 1 files on the machine: converted before the shell blocks are written. */
  legacy?: V1Detection;
  /** Whether Tailscale is already installed on the machine (used to warn when restricting Portainer to tailscale0). */
  tailscaleInstalled?: boolean;
}

export interface AutoPlan {
  steps: Step[];
  skipped: { id: string; reason: string }[];
  /** True when the security module runs. */
  security: boolean;
}

/** True when the security module applies (spec sections 12 and 18). */
export function securityApplies(edition: EditionId, variant: AutoContext["variant"], selection: Selection): boolean {
  if (edition === "omarchy") return false;
  if (edition === "server") return true;
  if (edition !== "remote" && variant === "remote-exposed") return true;
  return selection.items.some((i) => i.securityModule);
}

/** Swap file size in GB for a machine with `memoryGb` of RAM. */
export function swapSizeGb(memoryGb: number): number {
  if (memoryGb < 2) return 2;
  if (memoryGb < 4) return 4;
  return 0;
}

function configSteps(item: Item, ctx: AutoContext): Step[] {
  const entry = resolveInstall(item, ctx.system);
  if (!entry) return [];
  const home = ctx.home ?? homedir();
  if (entry.method === "config" && entry.action === "playwright-chromium") {
    // O prefixo privado fixa a versão que escolhe a revisão do Chromium no cache do usuário.
    const prefix = join(home, ".setupvibe", "playwright");
    const mise = miseCmd(home, ctx.system);
    const cli = join(prefix, "node_modules", "playwright", "cli.js");
    const apt = usesApt(ctx.system);
    return [{
      id: item.id,
      description: "Instalar o Chromium do Playwright para gerar capas e PDFs",
      actionSudo: apt,
      commands: [
        // Omarchy and the Arch family install the Chromium libraries from pacman; Playwright's --with-deps only knows APT.
        ...(ctx.system === "omarchy" || ctx.system === "arch" ? nativeInstallCmd(ctx.system, ["chromium"]) : []),
        { argv: [mise, "exec", "--", "npm", "install", "--prefix", prefix, "--no-audit", "--no-fund", "--no-save", "playwright@" + item.version], retries: 2 },
        { argv: [mise, "exec", "--", "node", cli, "install", ...(apt ? ["--with-deps"] : []), "chromium"], retries: 2 },
      ],
    }];
  }
  if (entry.method === "config" && entry.action === "loginctl enable-linger") {
    return [{ id: item.id, description: `Keep ${ctx.user}'s services running after logout`, commands: [{ argv: ["loginctl", "enable-linger", ctx.user], sudo: true }] }];
  }
  if (entry.method === "config" && entry.action === "wsl-base") {
    // WSL 2 base without a distribution (spec section 14.6). Needs an elevated
    // PowerShell, which auto requires on Windows; a restart may follow.
    return [
      {
        id: item.id,
        description: "Install the WSL 2 base without a Linux distribution",
        skipIf: { argv: ["wsl.exe", "--status"] },
        commands: [
          { argv: ["wsl.exe", "--install", "--no-distribution", "--web-download"], retries: 2 },
          { argv: ["wsl.exe", "--set-default-version", "2"], optional: true },
        ],
      },
      {
        id: "wslconfig",
        description: "Mirrored networking, DNS tunneling, proxy, memory reclaim and sparse disks in ~/.wslconfig",
        commands: [],
        actionDescription: `write the SetupVibe block in ${join(home, ".wslconfig")}, after a backup`,
        action: async () => applyBlock(join(home, ".wslconfig"), WSL_CONFIG, home),
      },
    ];
  }
  if (entry.method === "config" && entry.action === "swapfile") {
    const size = swapSizeGb(ctx.memoryGb);
    if (size === 0) return [];
    return [
      {
        id: item.id,
        description: `Create a ${size} GB swap file`,
        skipIf: { argv: ["sh", "-c", "swapon --show=NAME --noheadings | grep -q ."] },
        commands: [
          { argv: ["fallocate", "-l", `${size}G`, "/swapfile"], sudo: true },
          { argv: ["chmod", "0600", "/swapfile"], sudo: true },
          { argv: ["mkswap", "/swapfile"], sudo: true },
          { argv: ["swapon", "/swapfile"], sudo: true },
          { argv: ["sh", "-c", "grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab"], sudo: true },
        ],
      },
    ];
  }
  if (entry.method === "stack" && item.id === "portainer") {
    const port = entry.port ?? 9443;
    const dir = join(home, ".setupvibe", "portainer");
    const composeData = join(dir, "data");
    const legacyData = join(home, ".setupvibe", "portainer_data");
    const legacyCompose = join(dir, "compose.yml");
    const stackFile = join(dir, "stack.yml");
    const image = (entry.image ?? "portainer/portainer-ce:{version}").replaceAll("{version}", item.version);
    const stack = portainerStackYaml(image, item.version, port);
    const needsFirewall = ctx.edition === "remote" || ctx.edition === "server" || (ctx.edition === "linux" && ctx.variant !== "local");
    const hasTailscale = ctx.tailscaleInstalled ?? ctx.selection.items.some((i) => i.id === "tailscale");
    const steps: Step[] = [
      {
        id: item.id,
        description: `Deploy Portainer ${item.version} as a Docker Swarm stack on port ${port}${ctx.answers.join ? " (requires a Swarm manager node; workers cannot run Portainer)" : ""}`,
        commands: [
          { argv: ["mkdir", "-p", dir] },
          { argv: ["tee", stackFile], input: stack },
          { argv: ["sh", "-c", PORTAINER_TAKEOVER, "sh", composeData, legacyData, legacyCompose], sudo: true },
          { argv: ["docker", "stack", "deploy", "--detach=true", "-c", stackFile, "portainer"], sudo: true },
          { argv: ["sh", "-c", PORTAINER_WAIT], sudo: true },
        ],
      },
    ];
    if (needsFirewall) {
      const accessNote = hasTailscale
        ? ""
        : "; without Tailscale installed, reach Portainer through Tailscale after installing it or over an SSH tunnel";
      steps.push({
        id: "portainer:firewall",
        description: `Restrict Portainer port ${port} to tailscale0 in DOCKER-USER (iptables and ip6tables, persisted by systemd)${accessNote}`,
        commands: [
          { argv: ["tee", PORTAINER_FIREWALL_UNIT_PATH], sudo: true, input: portainerFirewallUnit(port) },
          { argv: ["systemctl", "daemon-reload"], sudo: true },
          { argv: ["systemctl", "enable", "--now", PORTAINER_FIREWALL_UNIT], sudo: true },
        ],
      });
    }
    return steps;
  }
  return [];
}

/** Name and path of the systemd unit that persists the Portainer DOCKER-USER rule. */
export const PORTAINER_FIREWALL_UNIT = "setupvibe-portainer-firewall.service";
export const PORTAINER_FIREWALL_UNIT_PATH = `/etc/systemd/system/${PORTAINER_FIREWALL_UNIT}`;

/** Idempotent shell command that drops TCP traffic to `port` outside tailscale0 in DOCKER-USER. */
export function portainerFirewallApplyCmd(port = 9443): string {
  return [
    `iptables -C DOCKER-USER ! -i tailscale0 -p tcp --dport ${port} -j DROP 2>/dev/null || iptables -I DOCKER-USER 1 ! -i tailscale0 -p tcp --dport ${port} -j DROP`,
    `if command -v ip6tables >/dev/null 2>&1; then ip6tables -C DOCKER-USER ! -i tailscale0 -p tcp --dport ${port} -j DROP 2>/dev/null || ip6tables -I DOCKER-USER 1 ! -i tailscale0 -p tcp --dport ${port} -j DROP; fi`,
  ].join("; ");
}

/** Idempotent shell command that removes the Portainer DOCKER-USER rule from iptables and ip6tables. */
export function portainerFirewallRemoveCmd(port = 9443): string {
  return [
    `iptables -D DOCKER-USER ! -i tailscale0 -p tcp --dport ${port} -j DROP 2>/dev/null || true`,
    `if command -v ip6tables >/dev/null 2>&1; then ip6tables -D DOCKER-USER ! -i tailscale0 -p tcp --dport ${port} -j DROP 2>/dev/null || true; fi`,
  ].join("; ");
}

/** Systemd unit that reapplies the Portainer DOCKER-USER rule after docker.service starts. */
export function portainerFirewallUnit(port = 9443): string {
  return [
    "[Unit]",
    `Description=Restrict Portainer port ${port} to Tailscale in DOCKER-USER`,
    "After=docker.service",
    "Requires=docker.service",
    "",
    "[Service]",
    "Type=oneshot",
    "RemainAfterExit=yes",
    `ExecStart=/bin/sh -c '${portainerFirewallApplyCmd(port)}'`,
    `ExecStop=/bin/sh -c '${portainerFirewallRemoveCmd(port)}'`,
    "",
    "[Install]",
    "WantedBy=multi-user.target",
    "",
  ].join("\n");
}

/** Portainer Swarm stack YAML in the Stacksfy pattern (agent global + portainer on manager, mode: host, no Traefik labels). */
export function portainerStackYaml(image: string, version: string, port = 9443): string {
  return `# Managed by SetupVibe
services:
  agent:
    image: portainer/agent:${version}
    networks:
      - network_swarm_public
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
      - /var/lib/docker/volumes:/var/lib/docker/volumes
    deploy:
      mode: global
      placement:
        constraints:
          - node.platform.os == linux
  portainer:
    image: ${image}
    hostname: "{{.Service.Name}}.{{.Task.Slot}}"
    networks:
      - network_swarm_public
    command: -H tcp://tasks.agent:9001 --tlsskipverify
    ports:
      - target: ${port}
        published: ${port}
        protocol: tcp
        mode: host
    volumes:
      - portainer_data:/data
    deploy:
      mode: replicated
      replicas: 1
      placement:
        constraints:
          - node.role == manager

volumes:
  portainer_data:
    external: true
    name: portainer_data

networks:
  network_swarm_public:
    external: true
    name: network_swarm_public
`;
}

/**
 * Migrates a legacy Portainer container (either the Compose container with
 * label com.docker.compose.project=portainer from SetupVibe 2 up to dev.96, or
 * the SetupVibe 1 container) to the Docker Swarm stack volume `portainer_data`.
 *
 * Ensures the `portainer_data` volume exists, stops the old `portainer`
 * container, copies existing data from `$1` (~/.setupvibe/portainer/data) or
 * `$2` (~/.setupvibe/portainer_data) into `portainer_data` only when the
 * volume is empty, removes the old container and deletes the old Compose file
 * `$3`. The old data directories are never modified or deleted.
 */
/**
 * Waits up to 180 seconds for the portainer_portainer service to report 1/1
 * replicas. `docker stack deploy --detach=false` waits with no limit when a
 * task never starts; this bounded wait fails with the last task errors.
 */
export const PORTAINER_WAIT = [
  "i=0",
  "until [ \"$(docker service ls --filter name=portainer_portainer --format '{{.Replicas}}')\" = \"1/1\" ]; do",
  "  i=$((i + 1))",
  "  if [ \"$i\" -ge 60 ]; then",
  "    echo 'Portainer did not reach 1/1 replicas in 180 s:' >&2",
  "    docker service ps --no-trunc --format '{{.CurrentState}} {{.Error}}' portainer_portainer | head -3 >&2",
  "    exit 1",
  "  fi",
  "  sleep 3",
  "done",
].join("\n");

export const PORTAINER_TAKEOVER = [
  "docker volume inspect portainer_data >/dev/null 2>&1 || docker volume create portainer_data >/dev/null",
  "if docker inspect portainer >/dev/null 2>&1; then",
  "  docker stop portainer >/dev/null 2>&1 || true",
  "fi",
  'src=""',
  'if [ -d "$1" ] && [ -n "$(ls -A "$1" 2>/dev/null)" ]; then',
  '  src="$1"',
  'elif [ -d "$2" ] && [ -n "$(ls -A "$2" 2>/dev/null)" ]; then',
  '  src="$2"',
  "fi",
  'if [ -n "$src" ]; then',
  '  docker run --rm -v portainer_data:/to -v "$src":/from:ro alpine sh -c \'if [ -z "$(ls -A /to 2>/dev/null)" ]; then cp -a /from/. /to/; fi\'',
  "fi",
  "if docker inspect portainer >/dev/null 2>&1; then",
  "  docker rm -f portainer >/dev/null",
  "fi",
  'rm -f "$3"',
].join("\n");

/**
 * SetupVibe block of ~/.wslconfig (spec section 14.6). The Hyper-V firewall
 * stays on with its default: inbound connections to WSL are blocked until
 * the person opens a port, which doctor explains. SetupVibe 1 opened every
 * inbound connection.
 */
export const WSL_CONFIG = [
  "[wsl2]",
  "networkingMode=mirrored",
  "dnsTunneling=true",
  "autoProxy=true",
  "firewall=true",
  "",
  "[experimental]",
  "autoMemoryReclaim=gradual",
  "sparseVhd=true",
].join("\n");

/** Builds the auto plan. */
export function autoPlan(ctx: AutoContext): AutoPlan {
  const steps: Step[] = [];
  const skipped = [...ctx.selection.skipped];
  const home = ctx.home ?? homedir();

  if (!ctx.initDone) steps.push(...initPlan({ inventory: ctx.inventory, system: ctx.system, arch: ctx.arch, distro: ctx.distro, home }));
  else if (ctx.edition !== "remote" || ctx.selection.items.some(item => resolveInstall(item, ctx.system)?.method === "native")) {
    const refresh = nativeRefreshCmd(ctx.system);
    if (refresh) steps.push({ id: "package-index", description: nativeRefreshDescription(ctx.system), commands: [refresh] });
  }

  const stackItems: Item[] = [];
  for (const item of ctx.selection.items) {
    if (item.securityModule) continue;
    const entry = resolveInstall(item, ctx.system);
    // Stack items (e.g. Portainer) need the Docker daemon, Swarm and overlay network first.
    if (entry?.method === "stack") stackItems.push(item);
    else if (entry?.method === "config") steps.push(...configSteps(item, ctx));
    else steps.push(...itemSteps(item, ctx.system, { arch: ctx.arch, inventory: ctx.inventory, distro: ctx.distro, home }));
  }

  if (ctx.selection.items.some((i) => i.id === "docker") && !["macos", "windows"].includes(ctx.system) && resolveInstall(ctx.selection.items.find((i) => i.id === "docker")!, ctx.system)?.method === "native") {
    steps.push({
      id: "docker-group",
      description: `Add ${ctx.user} to the docker group`,
      commands: [
        { argv: ["usermod", "--append", "--groups", "docker", ctx.user], sudo: true },
        { argv: ["systemctl", "enable", "--now", "docker"], sudo: true },
      ],
    });
  }

  if (ctx.selection.items.some((i) => i.id === "openssh-server") && resolveInstall(ctx.selection.items.find((i) => i.id === "openssh-server")!, ctx.system)?.method === "native") {
    // Debian and Ubuntu start ssh on install; Arch ships sshd disabled.
    steps.push({
      id: "openssh-service",
      description: "Enable and start the SSH server",
      commands: [{ argv: ["sh", "-c", "systemctl enable --now ssh 2>/dev/null || systemctl enable --now sshd"], sudo: true }],
    });
  }

  const dockerItem = ctx.selection.items.find((i) => i.id === "docker");
  const dockerEntry = dockerItem ? resolveInstall(dockerItem, ctx.system) : undefined;
  const hasNativeDocker = Boolean(dockerEntry?.method === "native");
  if (hasNativeDocker) steps.push(dockerDaemonStep(ctx.edition, ctx.variant));

  const dockerInventoryItem = ctx.inventory.items.find((i) => i.id === "docker");
  const hasPreinstalledDocker = Boolean(
    dockerInventoryItem &&
      resolveInstall(dockerInventoryItem, ctx.system)?.method === "preinstalled" &&
      ctx.selection.skipped.some((s) => s.id === "docker"),
  );
  const hasDocker = Boolean(dockerItem) || hasPreinstalledDocker;
  if (
    ctx.system !== "windows" &&
    (hasDocker || stackItems.length > 0 || (ctx.edition === "server" && (ctx.answers.manager || Boolean(ctx.answers.join))))
  ) {
    steps.push(...swarmSteps(ctx.answers, ctx.system));
  }

  for (const item of stackItems) steps.push(...configSteps(item, ctx));

  const pm2Item = ctx.selection.items.find((i) => i.id === "pm2");
  if (pm2Item && ctx.answers.pm2Autostart && !["windows", "macos"].includes(ctx.system)) {
    const mise = join(home, ".local", "bin", "mise");
    steps.push({
      id: "pm2-autostart",
      description: "Start PM2 and its saved apps at boot (systemd)",
      commands: [
        { argv: ["sh", "-c", `"${mise}" exec -- pm2 save --force`] },
        { argv: ["sh", "-c", `env PATH="$("${mise}" bin-paths | tr '\\n' ':')$PATH" "$("${mise}" which pm2)" startup systemd -u "$1" --hp "$2"`, "sh", ctx.user, home], sudo: true },
      ],
    });
  }

  if (ctx.edition !== "omarchy" && ctx.selection.items.some((i) => resolveInstall(i, ctx.system)?.method === "mise")) {
    steps.push({
      id: "mise-lock",
      description: `Record the checksums of the mise tools for ${misePlatform(ctx.system, ctx.arch)} in ~/.config/mise/mise.lock`,
      // The lockfile is rebuilt for this platform only, which also repairs one
      // that older versions wrote for seven platforms.
      commands: [
        { argv: ["rm", "-f", join(home, ".config", "mise", "mise.lock")], optional: true },
        { argv: [miseCmd(home, ctx.system), "lock", "--global", "--platform", misePlatform(ctx.system, ctx.arch)], retries: 2, optional: true },
      ],
    });
  }

  if (ctx.shell !== false && ctx.system !== "windows") {
    // A SetupVibe 1 .zshrc or .tmux.conf is converted first (backup, personal lines to .local),
    // so the new block never lands on top of the old file.
    if (ctx.edition !== "omarchy" && ctx.legacy?.found) steps.push(...migrateSteps({ home, detection: { ...ctx.legacy, sshCopyId: false } }));
    const has = (id: string) => ctx.selection.items.some((i) => i.id === id) || resolveInstall(ctx.inventory.items.find((i) => i.id === id) ?? ({ install: {} } as Item), ctx.system)?.method === "preinstalled";
    steps.push(...shellSteps({ system: ctx.system, edition: ctx.edition, bin: "setupvibe", user: ctx.user, home, agentAliases: ctx.agentAliases ?? true, zsh: has("zsh"), tmux: has("tmux") && has("tpm"), starship: has("starship") }));
  }

  const security = securityApplies(ctx.edition, ctx.variant, ctx.selection);
  if (security) {
    const plan = securityPlan({
      system: ctx.system,
      edition: ctx.edition,
      user: ctx.user,
      userHasKey: ctx.userHasKey,
      swarm: ctx.edition === "server" && (ctx.answers.manager || Boolean(ctx.answers.join) || hasNativeDocker || stackItems.length > 0),
      timezone: ctx.answers.timezone,
    });
    steps.push(...plan.steps);
    skipped.push(...plan.skipped.map((s) => ({ id: s.part, reason: s.reason })));
  }

  if (ctx.answers.gitName || ctx.answers.gitEmail) {
    steps.push({
      id: "git-identity",
      description: "Set the Git name and e-mail",
      commands: [
        ...(ctx.answers.gitName ? [{ argv: ["git", "config", "--global", "user.name", ctx.answers.gitName] }] : []),
        ...(ctx.answers.gitEmail ? [{ argv: ["git", "config", "--global", "user.email", ctx.answers.gitEmail] }] : []),
        { argv: ["git", "config", "--global", "init.defaultBranch", "main"] },
      ],
    });
  } else {
    skipped.push({ id: "git-identity", reason: "no --git-name or --git-email" });
  }

  if (ctx.selection.items.some((i) => i.id === "tailscale")) {
    if (ctx.answers.tailscaleAuthKey) {
      steps.push({
        id: "tailscale-up",
        description: "Join the Tailscale network with TAILSCALE_AUTHKEY",
        skipIf: { argv: ["sh", "-c", "tailscale status >/dev/null 2>&1"] },
        commands: [{ argv: ["sh", "-c", `tailscale up --authkey="$TAILSCALE_AUTHKEY"${ctx.answers.tailscaleSsh ? " --ssh" : ""}`], sudo: true, env: { TAILSCALE_AUTHKEY: ctx.answers.tailscaleAuthKey } }],
      });
    } else {
      skipped.push({ id: "tailscale-up", reason: "installed without joining; set TAILSCALE_AUTHKEY to join" });
    }
    if (ctx.answers.tailscaleSsh) {
      // Also covers a machine that had already joined, where tailscale up is skipped.
      steps.push({ id: "tailscale-ssh", description: "Turn on Tailscale SSH", commands: [{ argv: ["tailscale", "set", "--ssh"], sudo: true }] });
    }
  }

  if (ctx.createdNopasswd && !ctx.answers.keepNopasswd) steps.push(removeNopasswdStep(ctx.user));

  return { steps, skipped, security };
}

/**
 * Docker daemon settings (spec section 11, spec 0084 and spec 0085): log
 * rotation everywhere, without live-restore because dockerd refuses
 * live-restore in Swarm mode (enabled across all Docker editions). An existing
 * daemon.json is merged, not replaced, and any previous live-restore flag is
 * cleared.
 */
export function daemonSettings(edition: EditionId, current: Record<string, unknown> = {}, variant: AutoContext["variant"] = "local"): Record<string, unknown> {
  const next: Record<string, unknown> = {
    ...current,
    // A Linux edition machine reachable from outside publishes container ports on 127.0.0.1
    // by default; Docker writes its own iptables rules and skips UFW.
    ...(edition === "linux" && variant !== "local" && current.ip === undefined ? { ip: "127.0.0.1" } : {}),
    "log-driver": current["log-driver"] ?? "json-file",
    "log-opts": { "max-size": "10m", "max-file": "3", ...(current["log-opts"] as Record<string, string> | undefined) },
  };
  delete next["live-restore"];
  return next;
}

function dockerDaemonStep(edition: EditionId, variant: AutoContext["variant"]): Step {
  const file = "/etc/docker/daemon.json";
  return {
    id: "docker-daemon",
    description: `Docker daemon: log rotation in ${file}`,
    commands: [],
    actionDescription: `merge the SetupVibe settings into ${file} and restart Docker`,
    actionSudo: true,
    action: async (runner) => {
      let current: Record<string, unknown> = {};
      try {
        current = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
      } catch {
        // Missing or unreadable: start from the defaults.
      }
      const next = daemonSettings(edition, current, variant);
      if (JSON.stringify(next) === JSON.stringify(current)) return;
      for (const cmd of [
        { argv: ["install", "-d", "-m", "0755", "/etc/docker"], sudo: true },
        { argv: ["tee", file], sudo: true, input: `${JSON.stringify(next, null, 2)}\n` },
        { argv: ["systemctl", "restart", "docker"], sudo: true },
      ]) {
        const r = await runner.exec(cmd);
        if (r.code !== 0) throw new Error(`${cmd.argv.join(" ")} failed: ${r.stderr.trim()}`);
      }
    },
  };
}

/**
 * Resolves the default-route IPv4 address for `docker swarm init --advertise-addr`
 * when the machine has multiple interfaces and no explicit address was passed.
 */
export const SWARM_INIT_DEFAULT_ROUTE =
  'ip=$(ip -4 route get 1.1.1.1 2>/dev/null | awk \'{for(i=1;i<=NF;i++) if($i=="src"){print $(i+1); exit}}\'); [ -n "$ip" ] || ip=$(hostname -I 2>/dev/null | awk \'{print $1}\'); if [ -n "$ip" ]; then docker swarm init --advertise-addr "$ip"; else docker swarm init; fi';

/**
 * Waits up to 180 seconds for the Docker Desktop daemon on macOS to respond.
 * Fails with an actionable message if Docker Desktop is not running.
 */
export const DOCKER_DESKTOP_WAIT = [
  "i=0",
  "until docker info >/dev/null 2>&1; do",
  "  i=$((i + 1))",
  '  if [ "$i" -ge 60 ]; then',
  "    echo 'abra o Docker Desktop e rode de novo' >&2",
  "    exit 1",
  "  fi",
  "  sleep 3",
  "done",
].join("\n");

/** Docker Swarm steps: init as manager (default) or join an existing swarm (--join). */
export function swarmSteps(answers: AutoAnswers, system: System = "debian"): Step[] {
  const sudo = system !== "macos";
  const withSudo = <T extends Record<string, unknown>>(cmd: T): T & { sudo?: boolean } => (sudo ? { ...cmd, sudo: true } : cmd);
  const active = withSudo({ argv: ["sh", "-c", "docker info --format '{{.Swarm.LocalNodeState}}' | grep -qx active"] });
  if (answers.join) {
    if (!answers.advertiseAddr) throw new Error("--join needs --advertise-addr with the manager address (host:2377).");
    return [
      {
        id: "swarm-join",
        description: `Join the Docker Swarm managed at ${answers.advertiseAddr}`,
        skipIf: active,
        commands: [
          withSudo({
            argv: ["sh", "-c", 'docker swarm join --token "$SETUPVIBE_SWARM_TOKEN" "$1"', "sh", answers.advertiseAddr],
            env: { SETUPVIBE_SWARM_TOKEN: answers.join },
          }),
        ],
      },
    ];
  }

  const initCommands = [];
  if (system === "macos") {
    initCommands.push({ argv: ["sh", "-c", DOCKER_DESKTOP_WAIT] });
  } else if (system === "omarchy") {
    initCommands.push({ argv: ["sh", "-c", "systemctl is-active --quiet docker || systemctl enable --now docker"], sudo: true });
  }
  initCommands.push(
    answers.advertiseAddr
      ? withSudo({ argv: ["docker", "swarm", "init", "--advertise-addr", answers.advertiseAddr] })
      : system === "macos"
        ? // Docker Desktop runs the engine in a VM: the Mac IP is not on its interfaces, so no --advertise-addr.
          { argv: ["docker", "swarm", "init"] }
        : withSudo({ argv: ["sh", "-c", SWARM_INIT_DEFAULT_ROUTE] }),
  );

  return [
    {
      id: "swarm-init",
      description: `Initialize Docker Swarm as manager${answers.advertiseAddr ? ` on ${answers.advertiseAddr}` : " using the default-route IP"}`,
      skipIf: active,
      commands: initCommands,
    },
    {
      id: "swarm-network",
      description: "Create the overlay network network_swarm_public",
      skipIf: withSudo({ argv: ["docker", "network", "inspect", "network_swarm_public"] }),
      commands: [
        withSudo({
          argv: ["docker", "network", "create", "--driver", "overlay", "--attachable", ...(answers.encryptedNetwork ? ["--opt", "encrypted"] : []), "network_swarm_public"],
        }),
      ],
    },
  ];
}
