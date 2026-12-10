/**
 * Icons of the TUI.
 *
 * SetupVibe installs a Nerd Font (JetBrains Mono Nerd Font) on desktops, so
 * the TUI uses its glyphs for modules, inventory categories and states. On a
 * terminal without a Nerd Font, `tui.icons` set to false (or
 * SETUPVIBE_ICONS=0) switches to plain symbols that every font has.
 */
import { getPath, readSettings } from "../core/config/settings.ts";

const NERD: Record<string, string> = {
  overview: "", // house
  inventory: "", // archive box
  user: "", // user
  doctor: "", // stethoscope
  logs: "", // book
  tailscale: "󰌗", // network wired
  machine: "", // desktop
  wsl: "", // terminal
  qemu: "", // server
  docker: "\uf308", // docker whale (spec 0034)
  service: "\uf233", // server: the Service module (spec 0033)
  about: "", // info circle
  // inventory categories
  system: "",
  languages: "",
  terminal: "",
  shell: "",
  devops: "",
  network: "",
  ai: "󰚩",
  security: "",
  remote: "",
  // install bundles (spec 0051)
  bundles: "\uf1b3",
  php: "\ue73d",
  node: "\ue718",
  python: "\ue73c",
  go: "\ue724",
  rust: "\ue7a8",
  ruby: "\ue739",
  documents: "\uf15c",
  promovaweb: "\uf135",
  // states
  cpu: "",
  memory: "󰍛",
  disk: "",
  process: "",
  services: "",
  peers: "",
  details: "",
  checklist: "",
  heart: "",
  binary: "",
  project: "",
  standards: "",
  categories: "",
  plan: "",
  events: "",
  health: "",
  check: "󰄲",
  uncheck: "󰄱",
  night: "",
  day: "",
  clock: "",
  back: "",
  update: "",
  ok: "",
  warn: "",
  error: "",
  // semantic screen concepts (spec 0071)
  migrate: "\uf0ec",
  api: "\uf121",
  key: "\uf084",
  funnel: "\uf0b0",
  radar: "\uf0ac",
  settings: "\uf013",
  volumes: "\uf1c0",
  images: "\uf03e",
  containers: "\uf308",
  history: "\uf201",
  temp: "\uf2c9",
  load: "\uf0e4",
  swap: "\uf0ec",
  home: "\uf015",
  found: "\uf002",
  changes: "\uf044",
  safe: "\uf132",
  vm: "\uf108",
  iso: "\uf0a0",
  endpoint: "\uf0c1",
  palette: "\uf1fc",
  edition: "\uf0c9",
  // second pass: inventory, guides, legend, dashboard (spec 0071)
  legend: "\uf059",
  guide: "\uf02d",
  tips: "\uf0eb",
  nextStep: "\uf061",
  install: "\uf019",
  remove: "\uf1f8",
  filter: "\uf0b0",
  outdated: "\uf0aa",
  available: "\uf055",
};

const PLAIN: Record<string, string> = {
  overview: "⌂",
  inventory: "▣",
  user: "◉",
  doctor: "✚",
  logs: "≡",
  tailscale: "⇄",
  machine: "▤",
  wsl: "❯",
  qemu: "▣",
  docker: "◈",
  service: "◎",
  about: "ⓘ",
  system: "⚙",
  languages: "λ",
  terminal: "›",
  shell: "$",
  devops: "◆",
  network: "≈",
  ai: "✦",
  security: "◈",
  remote: "☁",
  bundles: "▣",
  php: "φ",
  node: "⬢",
  python: "π",
  go: "»",
  rust: "®",
  ruby: "◆",
  documents: "▤",
  promovaweb: "★",
  cpu: "▦",
  memory: "▥",
  disk: "◫",
  process: "≣",
  services: "◎",
  peers: "◍",
  details: "ⓘ",
  checklist: "☑",
  heart: "♥",
  binary: "▤",
  project: "▢",
  standards: "▸",
  categories: "☰",
  plan: "☰",
  events: "↺",
  health: "♥",
  check: "☑",
  uncheck: "☐",
  night: "☾",
  day: "☀",
  clock: "◷",
  back: "←",
  update: "↻",
  ok: "✓",
  warn: "!",
  error: "✗",
  // semantic screen concepts (spec 0071)
  migrate: "⇄",
  api: "{}",
  key: "⚷",
  funnel: "▽",
  radar: "◎",
  settings: "⚙",
  volumes: "◫",
  images: "▣",
  containers: "◈",
  history: "∿",
  temp: "°",
  load: "≈",
  swap: "⇄",
  home: "⌂",
  found: "⌕",
  changes: "✎",
  safe: "◈",
  vm: "▤",
  iso: "◎",
  endpoint: "∞",
  palette: "◉",
  edition: "☰",
  // second pass: inventory, guides, legend, dashboard (spec 0071)
  legend: "?",
  guide: "≡",
  tips: "✦",
  nextStep: "→",
  install: "↓",
  remove: "×",
  filter: "▽",
  outdated: "↑",
  available: "+",
};

let enabled: boolean | undefined;
const ASCII: Record<string, string> = {
  back: "<",
  update: "^",
  check: "x",
  uncheck: "_",
  ok: "+",
  error: "x",
  migrate: "<>",
  api: "{}",
  key: "k",
  funnel: "v",
  radar: "@",
  settings: "*",
  volumes: "#",
  images: "[]",
  containers: "[]",
  history: "~",
  temp: "C",
  load: "=",
  swap: "<>",
  home: "~",
  found: "?",
  changes: "*",
  safe: "+",
  vm: "[]",
  iso: "o",
  endpoint: "@",
  palette: "*",
  edition: "#",
  legend: "?",
  guide: "=",
  tips: "*",
  nextStep: ">",
  install: "v",
  remove: "x",
  filter: "v",
  outdated: "^",
  available: "+",
};

/** True when Nerd Font icons are on (`tui.icons`, SETUPVIBE_ICONS). */
export function iconsEnabled(): boolean {
  if (enabled !== undefined) return enabled;
  if (process.env.SETUPVIBE_ICONS === "0") return (enabled = false);
  try {
    enabled = getPath(readSettings(), "tui.icons") !== false;
  } catch {
    enabled = true;
  }
  return enabled;
}

/** Forgets the cached choice (tests, settings changes). */
export function resetIcons(): void {
  enabled = undefined;
}

/** Icon for a module, category or state; empty when unknown. */
export function icon(name: string): string {
  if (iconsEnabled()) return NERD[name] ?? "";
  const plain = PLAIN[name] ?? "";
  if (process.env.TERM !== "dumb" || /^[\x20-\x7e]*$/.test(plain)) return plain;
  return ASCII[name] ?? name.charAt(0).toUpperCase();
}
