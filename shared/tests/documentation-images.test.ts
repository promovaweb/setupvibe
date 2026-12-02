/** Confere as imagens locais dos guias e o catálogo de quadros da TUI. */
import { expect, test } from "bun:test";
import { readdir, readFile, stat } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

const root = resolve(import.meta.dir, "../..");
const images = join(root, "docs/images/tui");

test("as imagens locais dos Markdown existem, inclusive nos guias em inglês", async () => {
  const files = ["README.md", ...new Bun.Glob("docs/**/*.md").scanSync({ cwd: root })];
  const missing: string[] = [];
  for (const file of files) {
    const body = await readFile(join(root, file), "utf8");
    // O renderizador Markdown do Bun resolve também imagens com referência.
    const html = Bun.markdown.html(body);
    for (const match of html.matchAll(/<(?:img\b[^>]*?\bsrc|a\b[^>]*?\bhref)=["']([^"']+)["']/gi)) {
      const url = match[1]!;
      if (/^(?:[a-z][\w+.-]*:|\/\/)/i.test(url)) continue;
      const path = decodeURIComponent(url.split(/[?#]/)[0]!);
      if (match[0].startsWith("<a ") && !/\.(?:png|svg|jpe?g|webp|gif)$/i.test(path)) continue;
      const target = resolve(root, dirname(file), path);
      if (!(await stat(target).catch(() => null))?.isFile()) missing.push(file + " → " + url);
    }
  }
  expect(missing).toEqual([]);
});

test("o manifesto corresponde exatamente aos PNGs da TUI", async () => {
  const entries: { file: string }[] = JSON.parse(await readFile(join(images, "manifest.json"), "utf8"));
  const pngs = (await readdir(images)).filter(file => file.endsWith(".png")).sort();
  expect(pngs.length).toBeGreaterThan(0);
  expect(entries.map(entry => entry.file).sort()).toEqual(pngs);
});

test("as capturas usam PNG indexado e os arquivos de docs/images cabem em 6 MiB", async () => {
  const dir = join(root, "docs/images");
  let bytes = 0;
  for (const name of new Bun.Glob("**/*").scanSync({ cwd: dir, onlyFiles: true })) {
    const data = await readFile(join(dir, name));
    bytes += data.byteLength;
    // O byte 25 do IHDR indica o tipo de cor. O valor 3 usa uma paleta.
    if (name.endsWith(".png")) expect(data[25], name).toBe(3);
  }
  expect(bytes).toBeLessThanOrEqual(6 * 1024 ** 2);
});
