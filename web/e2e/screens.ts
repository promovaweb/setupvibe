/** Screens the accessibility and capture journeys walk through, by spec. */
export interface Screen {
  name: string;
  path: string;
  /** Text or role that proves the screen finished loading. */
  ready: { role: "heading" | "grid" | "region" | "navigation" | "tab"; name: string | RegExp };
}

/** Shell, Dashboard and Settings (spec 0033). */
export const SHELL: readonly Screen[] = [
  { name: "dashboard", path: "/", ready: { role: "region", name: "Módulos" } },
  { name: "settings", path: "/settings", ready: { role: "heading", name: "Acessos" } },
  // The views of Settings since spec 0046.
  { name: "settings-secrets", path: "/settings/secrets", ready: { role: "heading", name: "Segredos" } },
  { name: "settings-edition", path: "/settings/edition", ready: { role: "heading", name: "Edição" } },
];

/** The modules (spec 0034). */
export const MODULES: readonly Screen[] = [
  // Spec 0051 / Spec 0111: /inventory opens on the Bundles tab; the list of items is /inventory/list/all.
  { name: "inventory", path: "/inventory/list/all", ready: { role: "grid", name: "Itens" } },
  { name: "inventory-bundles", path: "/inventory", ready: { role: "tab", name: /^Pacotes/ } },
  // Users and Doctor use dedicated tab paths since spec 0111.
  { name: "users", path: "/users", ready: { role: "heading", name: "Usuários" } },
  { name: "users-check", path: "/users/check", ready: { role: "region", name: "Usuário de trabalho" } },
  { name: "doctor", path: "/doctor", ready: { role: "region", name: "Resultado da checagem" } },
  { name: "logs", path: "/logs", ready: { role: "heading", name: "Logs" } },
  { name: "tailscale", path: "/tailscale", ready: { role: "heading", name: "Tailscale" } },
  // The views of Tailscale and Machine since spec 0046.
  { name: "tailscale-peers", path: "/tailscale/peers", ready: { role: "heading", name: "Tailscale" } },
  { name: "tailscale-check", path: "/tailscale/check", ready: { role: "heading", name: "Tailscale" } },
  { name: "machine", path: "/machine", ready: { role: "region", name: "Sistema" } },
  { name: "machine-cpu", path: "/machine/cpu", ready: { role: "region", name: "Núcleos" } },
  { name: "machine-storage", path: "/machine/storage", ready: { role: "grid", name: "Armazenamento" } },
  { name: "about", path: "/about", ready: { role: "region", name: "Padrões" } },
  { name: "docker", path: "/docker", ready: { role: "heading", name: "Docker" } },
  { name: "docker-images", path: "/docker/images", ready: { role: "heading", name: "Docker" } },
];
