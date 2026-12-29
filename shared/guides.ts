/**
 * Embedded bilingual usage guides for inventory items (spec 0072).
 *
 * Each tool has its own JSON file under `shared/guides/<id>.json`, validated
 * against `shared/guides.schema.json`. Static JSON imports embed every guide
 * directly into the compiled Bun executable so the CLI, TUI, API and MCP
 * serve full item guides offline without network or disk reads.
 *
 * Missing guides are handled gracefully: `guideOf(id)` returns `undefined`.
 */
import type { Inventory, Localized } from "./inventory.ts";

import agentlytics from "./guides/agentlytics.json" with { type: "json" };
import ansible from "./guides/ansible.json" with { type: "json" };
import ansibleLint from "./guides/ansible-lint.json" with { type: "json" };
import antigravity from "./guides/antigravity.json" with { type: "json" };
import bandwhich from "./guides/bandwhich.json" with { type: "json" };
import bat from "./guides/bat.json" with { type: "json" };
import buildDeps from "./guides/build-deps.json" with { type: "json" };
import bun from "./guides/bun.json" with { type: "json" };
import bundler from "./guides/bundler.json" with { type: "json" };
import calibre from "./guides/calibre.json" with { type: "json" };
import claudeCode from "./guides/claude-code.json" with { type: "json" };
import codex from "./guides/codex.json" with { type: "json" };
import composer from "./guides/composer.json" with { type: "json" };
import copilot from "./guides/copilot.json" with { type: "json" };
import cronboard from "./guides/cronboard.json" with { type: "json" };
import ctop from "./guides/ctop.json" with { type: "json" };
import docker from "./guides/docker.json" with { type: "json" };
import duf from "./guides/duf.json" with { type: "json" };
import eza from "./guides/eza.json" with { type: "json" };
import fail2ban from "./guides/fail2ban.json" with { type: "json" };
import fastfetch from "./guides/fastfetch.json" with { type: "json" };
import fd from "./guides/fd.json" with { type: "json" };
import fontconfig from "./guides/fontconfig.json" with { type: "json" };
import fzf from "./guides/fzf.json" with { type: "json" };
import gh from "./guides/gh.json" with { type: "json" };
import glow from "./guides/glow.json" with { type: "json" };
import go from "./guides/go.json" with { type: "json" };
import gping from "./guides/gping.json" with { type: "json" };
import herdr from "./guides/herdr.json" with { type: "json" };
import hermes from "./guides/hermes.json" with { type: "json" };
import imagemagick from "./guides/imagemagick.json" with { type: "json" };
import jq from "./guides/jq.json" with { type: "json" };
import kimi from "./guides/kimi.json" with { type: "json" };
import laravelInstaller from "./guides/laravel-installer.json" with { type: "json" };
import lazydocker from "./guides/lazydocker.json" with { type: "json" };
import lazygit from "./guides/lazygit.json" with { type: "json" };
import linger from "./guides/linger.json" with { type: "json" };
import mediaTools from "./guides/media-tools.json" with { type: "json" };
import mise from "./guides/mise.json" with { type: "json" };
import mosh from "./guides/mosh.json" with { type: "json" };
import neovim from "./guides/neovim.json" with { type: "json" };
import nerdFonts from "./guides/nerd-fonts.json" with { type: "json" };
import networkTools from "./guides/network-tools.json" with { type: "json" };
import node from "./guides/node.json" with { type: "json" };
import ohMyZsh from "./guides/oh-my-zsh.json" with { type: "json" };
import opencode from "./guides/opencode.json" with { type: "json" };
import opensshServer from "./guides/openssh-server.json" with { type: "json" };
import pandoc from "./guides/pandoc.json" with { type: "json" };
import php from "./guides/php.json" with { type: "json" };
import phpBuildDeps from "./guides/php-build-deps.json" with { type: "json" };
import playwrightChromium from "./guides/playwright-chromium.json" with { type: "json" };
import pm2 from "./guides/pm2.json" with { type: "json" };
import pnpm from "./guides/pnpm.json" with { type: "json" };
import poppler from "./guides/poppler.json" with { type: "json" };
import portainer from "./guides/portainer.json" with { type: "json" };
import python from "./guides/python.json" with { type: "json" };
import qrcode from "./guides/qrcode.json" with { type: "json" };
import rails from "./guides/rails.json" with { type: "json" };
import ripgrep from "./guides/ripgrep.json" with { type: "json" };
import ruby from "./guides/ruby.json" with { type: "json" };
import rust from "./guides/rust.json" with { type: "json" };
import rustscan from "./guides/rustscan.json" with { type: "json" };
import skills from "./guides/skills.json" with { type: "json" };
import specKit from "./guides/spec-kit.json" with { type: "json" };
import sshpass from "./guides/sshpass.json" with { type: "json" };
import starship from "./guides/starship.json" with { type: "json" };
import swap from "./guides/swap.json" with { type: "json" };
import tailscale from "./guides/tailscale.json" with { type: "json" };
import timeSync from "./guides/time-sync.json" with { type: "json" };
import tlrc from "./guides/tlrc.json" with { type: "json" };
import tmux from "./guides/tmux.json" with { type: "json" };
import tpm from "./guides/tpm.json" with { type: "json" };
import trippy from "./guides/trippy.json" with { type: "json" };
import ufw from "./guides/ufw.json" with { type: "json" };
import unattendedUpgrades from "./guides/unattended-upgrades.json" with { type: "json" };
import unzip from "./guides/unzip.json" with { type: "json" };
import uv from "./guides/uv.json" with { type: "json" };
import weasyprint from "./guides/weasyprint.json" with { type: "json" };
import windowsEssentials from "./guides/windows-essentials.json" with { type: "json" };
import wsl from "./guides/wsl.json" with { type: "json" };
import xmllint from "./guides/xmllint.json" with { type: "json" };
import zoxide from "./guides/zoxide.json" with { type: "json" };
import zsh from "./guides/zsh.json" with { type: "json" };
import zshAutosuggestions from "./guides/zsh-autosuggestions.json" with { type: "json" };
import zshSyntaxHighlighting from "./guides/zsh-syntax-highlighting.json" with { type: "json" };

export interface ItemGuideQuickStart {
  title: string;
  command: string;
  explain: string;
}

export interface ItemGuideLocale {
  purpose: string;
  whatItDoes: string;
  howToUse: string[];
  quickStart: ItemGuideQuickStart[];
  tips: string[];
}

export interface ItemGuideLink {
  label: Localized;
  url: string;
}

export interface ItemGuide {
  id: string;
  "pt-BR": ItemGuideLocale;
  en: ItemGuideLocale;
  links: ItemGuideLink[];
}

const RAW_GUIDES: readonly ItemGuide[] = [
  agentlytics,
  ansible,
  ansibleLint,
  antigravity,
  bandwhich,
  bat,
  buildDeps,
  bun,
  bundler,
  calibre,
  claudeCode,
  codex,
  composer,
  copilot,
  cronboard,
  ctop,
  docker,
  duf,
  eza,
  fail2ban,
  fastfetch,
  fd,
  fontconfig,
  fzf,
  gh,
  glow,
  go,
  gping,
  herdr,
  hermes,
  imagemagick,
  jq,
  kimi,
  laravelInstaller,
  lazydocker,
  lazygit,
  linger,
  mediaTools,
  mise,
  mosh,
  neovim,
  nerdFonts,
  networkTools,
  node,
  ohMyZsh,
  opencode,
  opensshServer,
  pandoc,
  php,
  phpBuildDeps,
  playwrightChromium,
  pm2,
  pnpm,
  poppler,
  portainer,
  python,
  qrcode,
  rails,
  ripgrep,
  ruby,
  rust,
  rustscan,
  skills,
  specKit,
  sshpass,
  starship,
  swap,
  tailscale,
  timeSync,
  tlrc,
  tmux,
  tpm,
  trippy,
  ufw,
  unattendedUpgrades,
  unzip,
  uv,
  weasyprint,
  windowsEssentials,
  wsl,
  xmllint,
  zoxide,
  zsh,
  zshAutosuggestions,
  zshSyntaxHighlighting,
] as unknown as readonly ItemGuide[];

/** All embedded tool guides indexed by inventory item id. */
export const GUIDES: Readonly<Record<string, ItemGuide>> = Object.freeze(
  Object.fromEntries(RAW_GUIDES.map((guide) => [guide.id, guide])),
);

/** Returns the embedded guide of one inventory item, or undefined when absent. */
export function guideOf(id: string): ItemGuide | undefined {
  return Object.prototype.hasOwnProperty.call(GUIDES, id) ? GUIDES[id] : undefined;
}

const ID_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;
const URL_RE = /^https?:\/\//;
const ALLOWED_TOP_KEYS = new Set(["id", "pt-BR", "en", "links"]);
const ALLOWED_LOCALE_KEYS = new Set(["purpose", "whatItDoes", "howToUse", "quickStart", "tips"]);
const ALLOWED_QS_KEYS = new Set(["title", "command", "explain"]);
const ALLOWED_LINK_KEYS = new Set(["label", "url"]);

const nonEmpty = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;

/**
 * Validates a map of tool guides against the schema rules and the known
 * inventory item ids across editions. Returns an empty array when valid.
 */
export function guideProblems(guides: Readonly<Record<string, unknown>>, inventories: readonly Inventory[]): string[] {
  const out: string[] = [];
  const knownIds = new Set(inventories.flatMap((inv) => inv.items.map((item) => item.id)));

  for (const [key, raw] of Object.entries(guides)) {
    const where = `guide ${key}`;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      out.push(`${where}: must be an object`);
      continue;
    }
    const g = raw as Record<string, unknown>;
    for (const prop of Object.keys(g)) {
      if (!ALLOWED_TOP_KEYS.has(prop)) out.push(`${where}: unexpected property ${prop}`);
    }
    if (!nonEmpty(g.id) || !ID_RE.test(g.id)) out.push(`${where}: id must match ${ID_RE.source}`);
    else if (g.id !== key) out.push(`${where}: id ${g.id} does not match key ${key}`);
    if (knownIds.size > 0 && !knownIds.has(key)) {
      out.push(`${where}: id does not exist in any inventory`);
    }

    for (const lang of ["pt-BR", "en"] as const) {
      const loc = g[lang];
      if (!loc || typeof loc !== "object" || Array.isArray(loc)) {
        out.push(`${where}: missing ${lang}`);
        continue;
      }
      const l = loc as Record<string, unknown>;
      for (const prop of Object.keys(l)) {
        if (!ALLOWED_LOCALE_KEYS.has(prop)) out.push(`${where}.${lang}: unexpected property ${prop}`);
      }
      if (!nonEmpty(l.purpose)) out.push(`${where}.${lang}: purpose must be a non-empty string`);
      if (!nonEmpty(l.whatItDoes)) out.push(`${where}.${lang}: whatItDoes must be a non-empty string`);
      if (!Array.isArray(l.howToUse) || !l.howToUse.length || !l.howToUse.every(nonEmpty)) {
        out.push(`${where}.${lang}: howToUse must be a non-empty string array`);
      }
      if (!Array.isArray(l.quickStart) || !l.quickStart.length) {
        out.push(`${where}.${lang}: quickStart must be a non-empty array`);
      } else {
        l.quickStart.forEach((step, idx) => {
          if (!step || typeof step !== "object" || Array.isArray(step)) {
            out.push(`${where}.${lang}.quickStart[${idx}]: must be an object`);
            return;
          }
          const s = step as Record<string, unknown>;
          for (const prop of Object.keys(s)) {
            if (!ALLOWED_QS_KEYS.has(prop)) out.push(`${where}.${lang}.quickStart[${idx}]: unexpected property ${prop}`);
          }
          if (!nonEmpty(s.title)) out.push(`${where}.${lang}.quickStart[${idx}]: missing title`);
          if (!nonEmpty(s.command)) out.push(`${where}.${lang}.quickStart[${idx}]: missing command`);
          if (!nonEmpty(s.explain)) out.push(`${where}.${lang}.quickStart[${idx}]: missing explain`);
        });
      }
      if (!Array.isArray(l.tips) || !l.tips.length || !l.tips.every(nonEmpty)) {
        out.push(`${where}.${lang}: tips must be a non-empty string array`);
      }
    }

    if (!Array.isArray(g.links)) {
      out.push(`${where}: links must be an array`);
    } else {
      g.links.forEach((entry, idx) => {
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
          out.push(`${where}.links[${idx}]: must be an object`);
          return;
        }
        const e = entry as Record<string, unknown>;
        for (const prop of Object.keys(e)) {
          if (!ALLOWED_LINK_KEYS.has(prop)) out.push(`${where}.links[${idx}]: unexpected property ${prop}`);
        }
        const label = e.label as Record<string, unknown> | undefined;
        if (!label || typeof label !== "object" || !nonEmpty(label["pt-BR"]) || !nonEmpty(label.en)) {
          out.push(`${where}.links[${idx}]: label must have pt-BR and en`);
        }
        if (!nonEmpty(e.url) || !URL_RE.test(e.url)) {
          out.push(`${where}.links[${idx}]: url must start with http:// or https://`);
        }
      });
    }
  }
  return out;
}
