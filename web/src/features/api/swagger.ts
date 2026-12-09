/**
 * Swagger UI of the API screen (spec 0050, FR-001, FR-003 and FR-004).
 *
 * The official bundle of `swagger-ui-dist` ships inside the binary: the web
 * build copies `swagger-ui-bundle.js` and `swagger-ui.css` to `assets/` under
 * hashed names and hands their paths to this module through
 * `__SWAGGER_UI__`. `loadSwaggerUi()` inserts the two files only when the API
 * screen opens, so no other screen pays for them, and both come from this
 * service: the CSP keeps `script-src 'self'` with no exception.
 *
 * `swaggerOptions()` points the explorer at the local document, turns the
 * outside validator off (`validatorUrl: null`), keeps the API key out of the
 * browser storage (`persistAuthorization: false`) and sends every call with
 * the session of this browser (`credentials: "same-origin"`), so the guard of
 * the service checks Origin as for any other screen. A call to another host
 * is refused before it leaves, and `writeGuard()` asks before any POST,
 * PATCH or DELETE, because those change this machine for real. The PIN, the
 * plan confirmation and the sudo password stay with the service.
 */

declare const __SWAGGER_UI__: { js: string; css: string } | undefined;

/** A request as the Swagger UI hands it to `requestInterceptor`. */
export interface SwaggerRequest {
  url: string;
  method?: string;
  headers: Record<string, string>;
  body?: unknown;
  credentials?: RequestCredentials;
}

/** Address of the OpenAPI document of this service. */
export const OPENAPI_URL = "/api/v1/openapi.json";

/**
 * Pairs of text and ground tokens the theme uses (swagger-theme.css), each
 * checked at AA (4.5:1) in the dark and the light theme by the tests.
 */
export const SWAGGER_CONTRAST_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ["ink", "paper"],
  ["ink", "raised"],
  ["ink-2", "raised"],
  ["ink", "well"],
  ["accent", "accent-soft"],
  ["ok", "ok-soft"],
  ["warn", "warn-soft"],
  ["error", "error-soft"],
  ["accent-ink", "accent-fill"],
];

/** Request paths of the Swagger UI files in this build. */
export function swaggerAssets(): { js: string; css: string } {
  return typeof __SWAGGER_UI__ !== "undefined" && __SWAGGER_UI__ ? __SWAGGER_UI__ : { js: "/assets/swagger-ui-bundle.js", css: "/assets/swagger-ui.css" };
}

type Bundle = (options: Record<string, unknown>) => unknown;
const bundle = (): Bundle | undefined => (window as unknown as { SwaggerUIBundle?: Bundle }).SwaggerUIBundle;

/** Inserts the Swagger UI files once and resolves when the bundle is ready. */
export function loadSwaggerUi(): Promise<Bundle> {
  const assets = swaggerAssets();
  if (!document.querySelector("link[data-swagger-ui]")) {
    const sheet = document.createElement("link");
    sheet.rel = "stylesheet";
    sheet.href = assets.css;
    sheet.dataset.swaggerUi = "";
    document.head.append(sheet);
  }
  let script = document.querySelector<HTMLScriptElement>("script[data-swagger-ui]");
  if (!script) {
    script = document.createElement("script");
    script.src = assets.js;
    script.async = true;
    script.dataset.swaggerUi = "";
    document.head.append(script);
  }
  return new Promise((resolve, reject) => {
    const ready = bundle();
    if (ready) return resolve(ready);
    script!.addEventListener("load", () => (bundle() ? resolve(bundle()!) : reject(new Error("Swagger UI did not load."))), { once: true });
    script!.addEventListener("error", () => reject(new Error("Swagger UI did not load.")), { once: true });
  });
}

/** Text of the confirmation before a call that writes. */
export function writeQuestion(method: string, path: string): string {
  return `${method} ${path}\n\nEsta chamada altera esta máquina de verdade. Confirmação, PIN e senha do sudo continuam valendo. Enviar agora?`;
}

/** Asks before a POST, PATCH, PUT or DELETE; a refusal stops the call before it leaves. */
export function writeGuard(ask: (message: string) => boolean): (request: SwaggerRequest) => Promise<SwaggerRequest> {
  return async (request) => {
    // The fetch of the document itself comes without a method: it is a GET.
    const method = (request.method ?? "GET").toUpperCase();
    if (method === "GET" || method === "HEAD" || method === "OPTIONS") return request;
    const path = new URL(request.url, location.origin).pathname;
    if (!ask(writeQuestion(method, path))) throw new Error("Chamada cancelada: nada foi enviado.");
    return request;
  };
}

/** Options of `SwaggerUIBundle` for the API screen. */
export function swaggerOptions(domNode: HTMLElement, ask: (message: string) => boolean = (message) => window.confirm(message)): Record<string, any> {
  const guard = writeGuard(ask);
  return {
    domNode,
    url: OPENAPI_URL,
    layout: "BaseLayout",
    validatorUrl: null,
    persistAuthorization: false,
    withCredentials: false,
    deepLinking: false,
    docExpansion: "list",
    defaultModelsExpandDepth: 0,
    displayRequestDuration: true,
    tryItOutEnabled: false,
    // The theme colors the code through the tokens; the highlighter would bring its own palette.
    syntaxHighlight: { activated: false },
    requestInterceptor: async (request: SwaggerRequest) => {
      const target = new URL(request.url, location.origin);
      if (target.origin !== location.origin) throw new Error(`Chamada recusada: ${target.origin} não é este serviço.`);
      request.url = `${target.pathname}${target.search}`;
      request.credentials = "same-origin";
      return guard(request);
    },
  };
}
