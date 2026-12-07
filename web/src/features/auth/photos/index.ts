/**
 * Photographs of the brand panel of the sign-in and first-run screens
 * (spec 0037, FR-007). Four Unsplash photographs of the place SetupVibe
 * works in (server rooms, racks, switches and network cables), optimised to
 * WebP of up to 1600px and embedded in the executable by the web build:
 * nothing is loaded from outside at run time, so the `img-src 'self' data:`
 * policy of the service stays as it is. The screen credits each one as text
 * ("Foto: <autor> no Unsplash"), without a link: the bundle carries no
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
import desktopSwitch from "./switch-user-pascal.webp";

export interface PanelPhoto {
  src: string;
  /** Name of the photographer, as Unsplash shows it. */
  author: string;
  /** File name, the key of its line in CREDITS.md (profile, page and licence). */
  file: string;
  /** Which part of the photograph stays in view when the frame crops it. */
  position: string;
}

export const PHOTOS: readonly PanelPhoto[] = [
  { src: serverRoom, author: "Taylor Vick", file: "server-room-taylor-vick.webp", position: "50% 50%" },
  { src: fiber, author: "Kirill Sh", file: "fiber-kirill-sh.webp", position: "50% 40%" },
  { src: network, author: "Albert Stoynov", file: "network-albert-stoynov.webp", position: "60% 50%" },
  { src: desktopSwitch, author: "User_Pascal", file: "switch-user-pascal.webp", position: "50% 55%" },
];

/** One photograph, drawn with the given number in [0, 1): `Math.random()` by default. */
export function pickPhoto(draw: number = Math.random()): PanelPhoto {
  const index = Math.min(PHOTOS.length - 1, Math.max(0, Math.floor(draw * PHOTOS.length)));
  return PHOTOS[index]!;
}

/** The photograph of this page load. */
export const pagePhoto: PanelPhoto = pickPhoto();
