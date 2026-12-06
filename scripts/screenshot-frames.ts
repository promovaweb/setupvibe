/**
 * Frames of the documentation screenshots, without a browser.
 *
 * `captureFrames` runs `screenshot-capture.ts` once per edition and language,
 * each in its own Bun process (the probes it replaces last for the whole
 * process), and returns every frame with the SHA-256 of its SVG. Both
 * `scripts/screenshots.ts` (which renders the PNGs) and
 * `shared/tests/screenshots-fresh.test.ts` (which compares the hashes with
 * the manifests) use it, so the test checks exactly what the generator draws.
 */
import { readFile } from "node:fs/promises";
import { mkdir } from "node:fs/promises";
import { availableParallelism } from "node:os";
import { join, resolve } from "node:path";
import { EDITIONS, type EditionId } from "../shared/core/app/edition.ts";

/** Reference size of the manual screenshots (see the setupvibe-docs skill). */
export const REFERENCE = { cols: 100, rows: 30 } as const;

/** Languages of the screenshots: Portuguese at the top of the folder, English under `en/`. */
export const SCREENSHOT_LANGUAGES = ["pt-BR", "en"] as const;

/** Repository folders of the images and of their manifests. */
export const IMAGE_DIRS = {
  tui: resolve(import.meta.dir, "../docs/images/tui"),
  cli: resolve(import.meta.dir, "../docs/images/cli"),
} as const;

/** One image of a manifest. */
export interface FrameEntry {
  /** Path under docs/images/tui/ or docs/images/cli/, such as `desktop-inicio.png` or `en/desktop-inicio.png`. */
  file: string;
  edition: EditionId;
  /** Screen id (`overview`, `picker`, `inventory`, `user`, `wsl`, `qemu`, ...) or `cli`. */
  screen: string;
  /** State shown: `main`, `help`, `filter`, `marked`, `plan`, `confirm`, `progress`, `result`, `empty`, `error`, ... */
  state: string;
  lang: "pt-BR" | "en";
  /** Terminal size of the frame; 0 for CLI outputs, whose size follows the text. */
  cols: number;
  rows: number;
  /** SHA-256 of the SVG the PNG was rendered from. */
  hash: string;
}

/** A frame of this run, with the SVG written by the capture process. */
export interface CapturedFrame extends FrameEntry {
  kind: "tui" | "cli";
  svg: string;
}

/** SVG name inside the capture folder of one edition and language. */
export function svgName(kind: "tui" | "cli", file: string): string {
  return (kind === "cli" ? "cli__" : "") + file.replace("/", "__").replace(/\.png$/, ".svg");
}

/**
 * Captures every edition in both languages into `folder` and returns the
 * frames in a stable order. Throws with the output of the first failed process.
 */
export async function captureFrames(folder: string, editions: readonly EditionId[] = EDITIONS): Promise<CapturedFrame[]> {
  const script = join(import.meta.dir, "screenshot-capture.ts");
  const jobs = editions.flatMap(edition => SCREENSHOT_LANGUAGES.map(lang => ({ edition, lang, dir: join(folder, `${edition}-${lang}`) })));
  const results: CapturedFrame[][] = new Array(jobs.length);
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const index = next++;
      const job = jobs[index]!;
      await mkdir(job.dir, { recursive: true });
      const child = Bun.spawn([process.execPath, script, job.edition, job.dir, job.lang], {
        stdout: "pipe", stderr: "pipe", env: { ...process.env, NO_COLOR: "1" },
      });
      const [out, err, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited]);
      if (code !== 0) throw new Error(`Capture of ${job.edition} (${job.lang}) failed with exit ${code}:\n${(out + err).slice(-4000)}`);
      const frames: { tui: FrameEntry[]; cli: FrameEntry[] } = JSON.parse(await readFile(join(job.dir, "frames.json"), "utf8"));
      results[index] = [
        ...frames.tui.map(entry => ({ ...entry, kind: "tui" as const, svg: join(job.dir, svgName("tui", entry.file)) })),
        ...frames.cli.map(entry => ({ ...entry, kind: "cli" as const, svg: join(job.dir, svgName("cli", entry.file)) })),
      ];
    }
  };
  const width = Math.max(1, Math.min(jobs.length, availableParallelism()));
  await Promise.all(Array.from({ length: width }, worker));
  return results.flat();
}

/** Manifest entry of a captured frame, without the fields of this run. */
export function manifestEntry({ file, edition, screen, state, lang, cols, rows, hash }: FrameEntry): FrameEntry {
  return { file, edition, screen, state, lang, cols, rows, hash };
}

/** Reads a manifest, or an empty list when it does not exist yet. */
export async function readManifest(kind: "tui" | "cli"): Promise<FrameEntry[]> {
  try {
    return JSON.parse(await readFile(join(IMAGE_DIRS[kind], "manifest.json"), "utf8"));
  } catch {
    return [];
  }
}
