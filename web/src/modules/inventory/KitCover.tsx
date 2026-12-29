/**
 * Cover of a kit in the list of the Inventory: the technology of the kit in
 * the middle, two of its tools at the sides, over a wash in the hue of the kit
 * (`--color-kit-*`). It is drawn with the tokens, so it follows the palette and
 * the theme. The name of the kit is right under it, so the drawing is hidden
 * from screen readers.
 */
import { useEffect, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { conceptIcon } from "../../lib/icons.ts";
import type { KitLogo } from "./kit-logos.ts";

type Mark = KitLogo | LucideIcon;
interface Cover {
  hue: string;
  /** Left, middle and right. */
  marks: readonly [Mark, Mark, Mark];
}

const COVERS: Record<string, Cover> = {
  base: { hue: "base", marks: ["zsh", "gnubash", "tmux"] },
  "laravel-php": { hue: "laravel", marks: ["php", "laravel", "nodedotjs"] },
  "laravel-go": { hue: "go", marks: ["go", "laravel", "nodedotjs"] },
  "laravel-rust": { hue: "rust", marks: ["rust", "laravel", "nodedotjs"] },
  javascript: { hue: "node", marks: ["javascript", "nodedotjs", "bun"] },
  "astro-sites": { hue: "astro", marks: ["nodedotjs", "astro", "cloudflare"] },
  python: { hue: "python", marks: ["uv", "python", "pypi"] },
  go: { hue: "go", marks: [conceptIcon("terminal"), "go", conceptIcon("box")] },
  rust: { hue: "rust", marks: [conceptIcon("terminal"), "rust", conceptIcon("box")] },
  ruby: { hue: "ruby", marks: [conceptIcon("terminal"), "ruby", "rubyonrails"] },
  ai: { hue: "ai", marks: ["opencode", "claude", "githubcopilot"] },
  devops: { hue: "docker", marks: ["ansible", "docker", "portainer"] },
  network: { hue: "network", marks: [conceptIcon("terminal"), "tailscale", conceptIcon("activity")] },
  security: { hue: "security", marks: [conceptIcon("secrets"), conceptIcon("security"), conceptIcon("logs")] },
  documents: { hue: "documents", marks: ["markdown", conceptIcon("documents"), "pandoc"] },
  promovaweb: { hue: "promovaweb", marks: [conceptIcon("sparkles"), conceptIcon("promovaweb"), conceptIcon("terminal")] },
};
/** Earlier ids that a service may still answer. */
const ALIASES: Record<string, string> = { laravel: "laravel-php" };

/** The outlines are heavy and only this list draws them, so they come in a chunk of their own on the first visit. */
type Logos = Record<KitLogo, string>;
let loaded: Logos | null = null;
function useLogos(): Logos | null {
  const [logos, setLogos] = useState(loaded);
  useEffect(() => {
    if (loaded) return;
    let live = true;
    // Without the chunk (offline, a new version on the service) the tile stays empty and the kit keeps its name.
    import("./kit-logos.ts").then(({ KIT_LOGOS }) => {
      loaded = KIT_LOGOS;
      if (live) setLogos(loaded);
    }, () => undefined);
    return () => {
      live = false;
    };
  }, []);
  return logos;
}

function Drawn({ mark, size }: { mark: Mark; size: number }) {
  const logos = useLogos();
  if (typeof mark !== "string") {
    const Icon = mark;
    return <Icon size={size} strokeWidth={1.6} />;
  }
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor">
      {logos ? <path d={logos[mark]} /> : null}
    </svg>
  );
}

export function KitCover({ id, icon }: { id: string; icon: LucideIcon }) {
  const cover = COVERS[ALIASES[id] ?? id];
  const [left, middle, right] = cover?.marks ?? [undefined, icon, undefined];
  return (
    <div data-kit-cover={cover?.hue ?? "base"} data-cell-icon="" aria-hidden="true" className="hue-wash relative flex h-36 items-center justify-center gap-5 overflow-hidden rounded-t-lg border-b border-rule">
      {left ? <span className="kit-side flex size-12 items-center justify-center rounded-lg border"><Drawn mark={left} size={24} /></span> : null}
      <span className="kit-main flex size-20 items-center justify-center rounded-lg border motion-safe:transition-transform duration-(--dur-short) ease-out motion-safe:group-hover:scale-105"><Drawn mark={middle} size={46} /></span>
      {right ? <span className="kit-side flex size-12 items-center justify-center rounded-lg border"><Drawn mark={right} size={24} /></span> : null}
    </div>
  );
}
