/**
 * Mockup Inertia page for the API Explorer screen (spec 0082, T008).
 */
import { usePage } from "@inertiajs/react";
import { useEffect } from "react";
import { ApiPage } from "../../../web/src/features/api/ApiPage.tsx";
import type { ApiEndpointPreview, MockupWorldData } from "../../../mockup/lib/world.ts";
import { MockupScreen } from "../lib/mockup-shell.tsx";

function installMockSwagger(endpoints: ApiEndpointPreview[] | undefined, isError: boolean): void {
  if (typeof window === "undefined") return;
  const win = window as unknown as { SwaggerUIBundle?: (options: { domNode?: HTMLElement }) => void };

  // Remove any previously injected swagger script so error/ready transitions replay cleanly.
  document.querySelectorAll("script[data-swagger-ui]").forEach((node) => node.remove());

  if (isError) {
    delete win.SwaggerUIBundle;
    if (!document.querySelector("link[data-swagger-ui]")) {
      const sheet = document.createElement("link");
      sheet.dataset.swaggerUi = "";
      document.head.append(sheet);
    }
    const script = document.createElement("script");
    script.dataset.swaggerUi = "";
    document.head.append(script);
    return;
  }

  if (!document.querySelector("link[data-swagger-ui]")) {
    const sheet = document.createElement("link");
    sheet.dataset.swaggerUi = "";
    document.head.append(sheet);
  }
  const placeholder = document.createElement("script");
  placeholder.dataset.swaggerUi = "";
  document.head.append(placeholder);

  const list = endpoints ?? [];
  win.SwaggerUIBundle = (options: { domNode?: HTMLElement }) => {
    const host = options.domNode;
    if (!host) return;
    const wrapper = document.createElement("div");
    wrapper.className = "swagger-ui rounded-lg border border-rule bg-raised p-4";
    if (!list.length) {
      const empty = document.createElement("p");
      empty.className = "text-sm text-ink-2";
      empty.textContent = "Nenhum endpoint publicado neste catálogo OpenAPI.";
      wrapper.append(empty);
    } else {
      const rows = document.createElement("div");
      rows.className = "flex flex-col gap-2";
      for (const ep of list) {
        const row = document.createElement("div");
        row.className = "flex flex-wrap items-center gap-3 rounded-md border border-rule bg-well px-3 py-2 text-sm";
        const badge = document.createElement("span");
        badge.className = "rounded bg-accent-soft px-2 py-0.5 font-mono text-xs font-semibold text-accent";
        badge.textContent = ep.method;
        const path = document.createElement("code");
        path.className = "font-mono text-ink";
        path.textContent = ep.path;
        const summary = document.createElement("span");
        summary.className = "text-ink-2";
        summary.textContent = ep.summary;
        row.append(badge, path, summary);
        rows.append(row);
      }
      wrapper.append(rows);
    }
    host.replaceChildren(wrapper);
  };
}

export default function MockupApiPage() {
  const { props } = usePage<{ world?: MockupWorldData }>();
  const world = props.world;
  const isError = world?.variant === "error";

  installMockSwagger(world?.apiEndpoints, isError);

  useEffect(() => {
    if (!isError || typeof document === "undefined") return;
    const script = document.querySelector<HTMLScriptElement>("script[data-swagger-ui]");
    if (script) {
      queueMicrotask(() => script.dispatchEvent(new Event("error")));
    }
  }, [isError]);

  return (
    <MockupScreen>
      <ApiPage key={world?.variant ?? "default"} />
    </MockupScreen>
  );
}
