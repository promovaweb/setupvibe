/**
 * Monochrome operating-system and distribution brand icons for the edition pill
 * in the breadcrumb (spec 0073).
 *
 * Uses `currentColor` exclusively so contrast follows the active theme tokens
 * across all 21 palettes in dark and light modes. Resolves the OS/distribution
 * from `edition` and optional detected `os` name, falling back to Linux (Tux).
 */

export type OsIconId =
  | "debian"
  | "ubuntu"
  | "zorin"
  | "mint"
  | "lmde"
  | "arch"
  | "linux"
  | "macos"
  | "windows"
  | "remote";

export interface ResolvedOsIcon {
  id: OsIconId;
  label: string;
}

/** Resolves the OS/distro icon id and human-readable OS label from edition and detected OS name. */
export function resolveOsIcon(edition: string, os?: string): ResolvedOsIcon {
  const ed = edition.toLowerCase();
  if (ed === "macos") return { id: "macos", label: "macOS" };
  if (ed === "windows") return { id: "windows", label: "Windows" };
  if (ed === "omarchy") return { id: "arch", label: "Omarchy" };
  if (ed === "remote") return { id: "remote", label: "Remote" };

  const detected = (os ?? "").toLowerCase();
  if (detected.includes("lmde")) return { id: "lmde", label: "LMDE" };
  if (detected.includes("mint")) return { id: "mint", label: "Linux Mint" };
  if (detected.includes("ubuntu")) return { id: "ubuntu", label: "Ubuntu" };
  if (detected.includes("zorin")) return { id: "zorin", label: "Zorin OS" };
  if (detected.includes("debian")) return { id: "debian", label: "Debian" };
  if (detected.includes("omarchy")) return { id: "arch", label: "Omarchy" };
  if (detected.includes("arch")) return { id: "arch", label: "Arch Linux" };
  return { id: "linux", label: "Linux" };
}

export interface OsIconProps {
  edition: string;
  os?: string;
  size?: number;
  className?: string;
}

export function OsIcon({ edition, os, size = 14, className }: OsIconProps) {
  const { id } = resolveOsIcon(edition, os);
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      data-os-icon={id}
      className={className}
    >
      {id === "macos" ? (
        <path
          fill="currentColor"
          d="M16.37 12.56c-.02-2.09 1.71-3.1 1.79-3.15-.98-1.43-2.5-1.62-3.04-1.64-1.29-.13-2.53.76-3.18.76-.66 0-1.67-.74-2.75-.72-1.42.02-2.72.83-3.45 2.1-1.48 2.57-.38 6.37 1.06 8.45.7 1.02 1.54 2.16 2.64 2.12 1.06-.04 1.46-.68 2.74-.68 1.28 0 1.64.68 2.76.66 1.14-.02 1.86-1.03 2.56-2.06.81-1.18 1.14-2.32 1.16-2.38-.03-.01-2.27-.87-2.29-3.46ZM14.32 6.23c.59-.71.98-1.7.87-2.69-.84.03-1.87.56-2.47 1.27-.54.62-1.01 1.63-.88 2.59.94.07 1.9-.47 2.48-1.17Z"
        />
      ) : id === "windows" ? (
        <path
          fill="currentColor"
          d="M3 5.55 10.8 4.5v7.05H3V5.55Zm8.7-1.18L21 3v8.55h-9.3V4.37ZM3 12.45h7.8v7.05L3 18.45v-6Zm8.7 0H21V21l-9.3-1.37v-7.18Z"
        />
      ) : id === "arch" ? (
        <path
          fill="currentColor"
          d="M12 2.5c-.85 2.1-1.38 3.47-2.34 5.52.59.62 1.31 1.35 2.48 2.17-1.26-.52-2.12-1.04-2.76-1.58C8.16 11.16 6.24 14.8 2.8 20.9c2.71-1.56 4.82-2.53 6.78-2.9-.08-.36-.13-.76-.12-1.17l.01-.09c.04-1.66.91-2.94 1.93-2.85 1.03.09 1.82 1.51 1.78 3.17-.01.31-.04.61-.11.89 1.94.38 4.02 1.35 6.73 2.95-.53-.98-1.01-1.86-1.46-2.7-.72-.55-1.46-1.27-2.99-2.05 1.05.27 1.8.59 2.38.94C13.66 9.52 13.3 8.44 12 2.5Z"
        />
      ) : id === "debian" ? (
        <path
          fill="currentColor"
          d="M13.5 14.9c-.4.25-.95.22-1.3-.1-.4-.36-.45-.97-.15-1.42.32-.48.95-.64 1.5-.48.72.2 1.15.96 1.03 1.7-.15.95-1.04 1.6-2 1.54-1.27-.08-2.2-1.22-2.12-2.48.1-1.58 1.5-2.74 3.08-2.66 1.88.1 3.28 1.75 3.18 3.63-.06 1.25-.68 2.4-1.65 3.15 1.57-.83 2.66-2.46 2.75-4.36.13-2.76-2.03-5.1-4.8-5.22-3.04-.14-5.6 2.25-5.74 5.29-.12 2.6 1.4 4.92 3.74 5.83-3.17-.68-5.48-3.57-5.32-6.95C5.9 7.82 9.48 4.7 13.6 4.9c3.82.18 6.82 3.4 6.64 7.22-.16 3.36-2.7 6.13-6.02 6.57-.26.03-.48-.18-.44-.44.03-.18.17-.32.35-.35 2.77-.42 4.9-2.77 5.03-5.62.15-3.22-2.36-5.94-5.58-6.1-3.48-.16-6.44 2.54-6.6 6.02-.14 2.9 1.65 5.45 4.35 6.26-1.92-1.08-3.18-3.18-3.07-5.55.12-2.55 2.28-4.53 4.84-4.4 2.3.1 4.08 2.04 3.97 4.34-.08 1.65-1.15 3.04-2.65 3.55-.37.13-.77.2-1.17.2-.15 0-.25-.16-.17-.29.1-.15.27-.24.42-.31Z"
        />
      ) : id === "ubuntu" ? (
        <g fill="currentColor">
          <circle cx="5.2" cy="12" r="2.1" />
          <circle cx="15.4" cy="6.1" r="2.1" />
          <circle cx="15.4" cy="17.9" r="2.1" />
          <path d="M12 6.2a5.8 5.8 0 0 1 1.44.18l-.68 1.88a3.85 3.85 0 0 0-4.4 2.46l-1.9-.62A5.8 5.8 0 0 1 12 6.2Zm4.66 2.78a5.8 5.8 0 0 1 0 6.04l-1.66-1.1a3.85 3.85 0 0 0 0-3.84l1.66-1.1Zm-8.3 4.3a3.85 3.85 0 0 0 4.4 2.46l.68 1.88a5.8 5.8 0 0 1-6.98-3.72l1.9-.62Z" />
        </g>
      ) : id === "zorin" ? (
        <path
          fill="currentColor"
          d="M6.4 5h11.2l1.9 3.2H4.5L6.4 5Zm-2.9 5h17L12 19.6 3.5 10Zm3 9 2.1-2.2h6.8l2.1 2.2H6.5Z"
        />
      ) : id === "mint" || id === "lmde" ? (
        <path
          fill="currentColor"
          d="M5 4h8a7 7 0 0 1 7 7v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V4h1Zm2 2v9a3 3 0 0 0 3 3h5a3 3 0 0 0 3-3v-4a5 5 0 0 0-5-5H7Zm2 2.5h1.8v6.2h1.4v-4.2a1.8 1.8 0 0 1 3.6 0v4.2h1.4v-4.2a3.2 3.2 0 0 0-5.4-2.3V8.5H9Z"
        />
      ) : id === "remote" ? (
        <path
          fill="currentColor"
          d="M6.5 18a4.5 4.5 0 0 1-.82-8.92A6 6 0 0 1 17.5 10a4 4 0 0 1 .5 7.97V18H6.5Zm3-5.5a1 1 0 1 0 0 2h5a1 1 0 1 0 0-2h-5Z"
        />
      ) : (
        /* Linux (Tux) fallback */
        <path
          fill="currentColor"
          d="M12 2.75c-2.35 0-3.85 1.85-3.85 4.4 0 1.2-.22 2.18-.85 3.1-.84 1.23-1.8 2.65-1.8 4.45 0 1.56.66 2.86 1.72 3.64-.58.36-.97.83-.97 1.36 0 .85 1.18 1.3 2.55 1.3 1.04 0 1.84-.27 2.2-.73.32.06.66.1 1 .1s.68-.04 1-.1c.36.46 1.16.73 2.2.73 1.37 0 2.55-.45 2.55-1.3 0-.53-.39-1-.97-1.36 1.06-.78 1.72-2.08 1.72-3.64 0-1.8-.96-3.22-1.8-4.45-.63-.92-.85-1.9-.85-3.1 0-2.55-1.5-4.4-3.85-4.4Zm-1.35 3.85a.75.75 0 1 1 0 1.5.75.75 0 0 1 0-1.5Zm2.7 0a.75.75 0 1 1 0 1.5.75.75 0 0 1 0-1.5ZM12 8.75c.75 0 1.4.4 1.4.85 0 .48-.65.9-1.4.9s-1.4-.42-1.4-.9c0-.45.65-.85 1.4-.85Zm0 2.65c1.75 0 3.1 1.62 3.1 3.7 0 1.72-.96 3.05-3.1 3.05s-3.1-1.33-3.1-3.05c0-2.08 1.35-3.7 3.1-3.7Z"
        />
      )}
    </svg>
  );
}
