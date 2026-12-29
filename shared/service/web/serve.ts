/**
 * Delivery of the embedded web (spec 0033, FR-014 and FR-015).
 *
 * `serveWeb(request)` answers every path outside `/api/` and `/mcp/`: a file
 * of the manifest, the `index.html` for a route of the single-page
 * application, or 404. The manifest (`assets.gen.ts`, written by
 * scripts/build-web.ts) imports each file with `with { type: "file" }`, so in
 * the compiled binary the bytes come from the executable and the service
 * never opens a file of the machine: a path is only a key of the manifest,
 * never a name on disk. The HTML and the bundle carry no data of the machine,
 * so they need no authentication. Nothing of the request is logged here.
 */
import * as embedded from "./assets.gen.ts";
import { CACHE_IMMUTABLE, CACHE_NEVER, webHeaders } from "./headers.ts";

export interface WebAsset {
  /** Path of the embedded file, as the `file` import returns it. */
  file: string;
  /** Content-Type of the answer. */
  type: string;
  /** True for names with a content hash, cached forever. */
  immutable: boolean;
}

export interface WebManifest {
  /** Files by request path, such as `/assets/app-3f2a9c.js`. */
  assets: Record<string, WebAsset>;
  /** The page of the application, served for every route of it. */
  indexHtml: string;
}

const TEXT = "text/plain; charset=utf-8";
const HTML = "text/html; charset=utf-8";

const plain = (status: number, message: string, extra: Record<string, string> = {}) => {
  const headers = webHeaders(CACHE_NEVER, TEXT);
  for (const [name, value] of Object.entries(extra)) headers.set(name, value);
  return new Response(message, { status, headers });
};

/** True for a path the router owns: the API and the MCP endpoint. */
export function isServicePath(pathname: string): boolean {
  return /^\/(api|mcp)(\/|$)/.test(pathname);
}

/**
 * True for a route of the application. The first segment is the name of a
 * page, in lower case. The ones after it may name an item (spec 0111): a log
 * file, a machine such as `web.example.com`, a service with `/` and `:`
 * encoded. A file name at the root, a missing asset and a dot segment are not
 * routes. The answer is always the same page, so a name here opens nothing.
 */
export function isAppRoute(pathname: string): boolean {
  if (pathname === "/") return true;
  const [page, ...rest] = pathname.replace(/\/$/, "").slice(1).split("/");
  if (!/^[a-z0-9][a-z0-9-]*$/.test(page!) || page === "assets") return false;
  return rest.every((segment) => segment !== "" && !/^(?:\.|%2e){1,2}$/i.test(segment));
}

/**
 * Answers a request for the web.
 *
 * @returns undefined for `/api/` and `/mcp/`, which the router answers
 */
export function serveWeb(request: Request, manifest: WebManifest = embedded): Response | undefined {
  const { pathname } = new URL(request.url);
  if (isServicePath(pathname)) return undefined;
  if (request.method !== "GET" && request.method !== "HEAD") return plain(405, "Method not allowed.", { Allow: "GET, HEAD" });
  if (!manifest.indexHtml) return plain(404, "The web interface is not in this build. Run `bun run build` (or `bun run build:web` to serve it from the sources).");
  const body = request.method === "GET";
  const asset = Object.hasOwn(manifest.assets, pathname) ? manifest.assets[pathname] : undefined;
  if (asset) return new Response(body ? Bun.file(asset.file) : null, { status: 200, headers: webHeaders(asset.immutable ? CACHE_IMMUTABLE : CACHE_NEVER, asset.type) });
  if (isAppRoute(pathname)) return new Response(body ? manifest.indexHtml : null, { status: 200, headers: webHeaders(CACHE_NEVER, HTML) });
  return plain(404, "Not found.");
}
