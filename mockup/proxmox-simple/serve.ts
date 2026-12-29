/**
 * Server of the mockup of the simple Proxmox screens (spec 0121, lote PE2a).
 *
 * Builds ./index.html with Bun and the Tailwind plugin into a folder under
 * `$TMPDIR`, again whenever a file of the simple screens changes, and serves it on 0.0.0.0: the built files, the brand fonts under
 * `/assets` and the page for every other path, so each scenario has its own
 * address with no query string (`/proxmox/estados/sem-permissao`). `/` goes
 * to `/proxmox`. Run it from the root of the repository, so Tailwind reads
 * the sources of the web:
 *
 *   bun run mockup/proxmox-simple/serve.ts [--port 7420]
 */
import { mkdtempSync, watch } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import tailwind from "bun-plugin-tailwind";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const index = process.argv.indexOf("--port");
const port = Number(index < 0 ? 7420 : process.argv[index + 1]);
const outDir = mkdtempSync(join(tmpdir(), "sv-pve-mockup-"));

async function build(): Promise<boolean> {
  const built = await Bun.build({
    entrypoints: [join(HERE, "index.html")],
    outdir: outDir,
    target: "browser",
    minify: false,
    publicPath: "/",
    plugins: [tailwind],
    define: { "process.env.NODE_ENV": '"development"', __SWAGGER_UI__: JSON.stringify({ js: "", css: "" }) },
    naming: { entry: "[name].[ext]", chunk: "chunks/[name]-[hash].[ext]", asset: "files/[name]-[hash].[ext]" },
  });
  if (!built.success) console.error(built.logs.map(String).join("\n"));
  else console.log(`Mockup compilado às ${new Date().toLocaleTimeString("pt-BR")}`);
  return built.success;
}
if (!(await build())) process.exit(1);
// Rebuilds when a file of the screens changes, so a reload of the page shows it.
let timer: ReturnType<typeof setTimeout> | undefined;
// The screens live in the web; this folder holds only the entry of the mockup.
watch(join(ROOT, "web/src/modules/proxmox/simple"), { recursive: true }, () => {
  clearTimeout(timer);
  timer = setTimeout(() => void build(), 300);
});

const page = Bun.file(join(outDir, "index.html"));
Bun.serve({
  hostname: "0.0.0.0",
  port,
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname === "/") return Response.redirect("/proxmox", 302);
    if (pathname === "/fonts.css") return new Response(Bun.file(join(ROOT, "web/src/styles/fonts.css")), { headers: { "content-type": "text/css; charset=utf-8" } });
    if (pathname.startsWith("/assets/")) {
      const font = Bun.file(join(ROOT, "brand/fonts", pathname.slice("/assets/".length).replace(/[^\w.-]/g, "")));
      if (await font.exists()) return new Response(font);
    }
    if (pathname.includes(".") && !pathname.includes("..")) {
      const file = Bun.file(join(outDir, pathname));
      if (await file.exists()) return new Response(file);
    }
    return new Response(page, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
  },
});
console.log(`Mockup do Proxmox em http://0.0.0.0:${port}/proxmox (arquivos em ${outDir})`);
