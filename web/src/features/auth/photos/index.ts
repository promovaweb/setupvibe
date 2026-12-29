/**
 * Photographs behind the sign-in and first-run screens (specs 0037 and
 * 0112). Six Unsplash photographs of the place SetupVibe works in: three of
 * servers (racks, fibre, switches and network cables) and three of terminals
 * (a prompt, an install log and a process monitor), optimised to WebP of up
 * to 1600px and embedded in the executable by the web build: nothing is
 * loaded from outside at run time, so the `img-src 'self' data:` policy of
 * the service stays as it is. Only the address of each file is in the
 * scripts; the browser fetches the one it draws. The screen credits it as
 * text ("Foto: <autor> no Unsplash"), without a link: the bundle carries no
 * outside address (shared/tests/web-build.test.ts). Profile, page and
 * licence of each photograph are in CREDITS.md, next to the files, and in
 * INTERFACE.md.
 *
 * The photograph is drawn once per page load, when this module is
 * evaluated, so moving between /login and /setup keeps the same one.
 */
import fiber from "./fiber-kirill-sh.webp";
import network from "./network-albert-stoynov.webp";
import serverRoom from "./server-room-taylor-vick.webp";
import prompt from "./terminal-gabriel-heinzer.webp";
import installLog from "./terminal-jake-walker.webp";
import processes from "./terminal-lukas.webp";

export interface EntryPhoto {
  src: string;
  /** Name of the photographer, as Unsplash shows it. */
  author: string;
  /** File name, the key of its line in CREDITS.md (profile, page and licence). */
  file: string;
  /** What the photograph shows. */
  subject: "servers" | "terminal";
  /** Which part of the photograph stays in view when the window crops it. */
  position: string;
}

export const PHOTOS: readonly EntryPhoto[] = [
  { src: serverRoom, author: "Taylor Vick", file: "server-room-taylor-vick.webp", subject: "servers", position: "50% 50%" },
  { src: fiber, author: "Kirill Sh", file: "fiber-kirill-sh.webp", subject: "servers", position: "50% 40%" },
  { src: network, author: "Albert Stoynov", file: "network-albert-stoynov.webp", subject: "servers", position: "60% 50%" },
  { src: prompt, author: "Gabriel Heinzer", file: "terminal-gabriel-heinzer.webp", subject: "terminal", position: "8% 0%" },
  { src: installLog, author: "Jake Walker", file: "terminal-jake-walker.webp", subject: "terminal", position: "35% 0%" },
  { src: processes, author: "Lukas", file: "terminal-lukas.webp", subject: "terminal", position: "30% 20%" },
];

/** One photograph, drawn with the given number in [0, 1): `Math.random()` by default. */
export function pickPhoto(draw: number = Math.random()): EntryPhoto {
  const index = Math.min(PHOTOS.length - 1, Math.max(0, Math.floor(draw * PHOTOS.length)));
  return PHOTOS[index]!;
}

/** The photograph of this page load. */
export const pagePhoto: EntryPhoto = pickPhoto();
