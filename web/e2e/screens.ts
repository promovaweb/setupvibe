/** Screens the accessibility and capture journeys walk through, by spec. */
export interface Screen {
  name: string;
  path: string;
  /** Text or role that proves the screen finished loading. */
  ready: { role: "heading" | "grid" | "region" | "navigation"; name: string | RegExp };
}

/** Shell, Dashboard and Settings (spec 0033). */
export const SHELL: readonly Screen[] = [
  { name: "dashboard", path: "/", ready: { role: "region", name: "Módulos" } },
  { name: "settings", path: "/settings", ready: { role: "heading", name: "Acessos" } },
];

/** The modules (spec 0034). */
export const MODULES: readonly Screen[] = [
  { name: "inventory", path: "/inventory", ready: { role: "grid", name: "Itens" } },
  { name: "users", path: "/users", ready: { role: "grid", name: "Contas" } },
  { name: "doctor", path: "/doctor", ready: { role: "heading", name: /^Em ordem/ } },
  { name: "logs", path: "/logs", ready: { role: "heading", name: "Logs" } },
  { name: "tailscale", path: "/tailscale", ready: { role: "heading", name: "Tailscale" } },
  { name: "machine", path: "/machine", ready: { role: "region", name: "Núcleos" } },
  { name: "about", path: "/about", ready: { role: "region", name: "Padrões" } },
  { name: "docker", path: "/docker", ready: { role: "heading", name: "Docker" } },
];
