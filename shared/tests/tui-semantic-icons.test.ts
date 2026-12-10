/** Semantic screen icons in the TUI with Nerd/Plain/ASCII fallbacks (spec 0071). */
import "../../linux/src/edition.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { icon, resetIcons } from "../tui/icons.ts";
import { readFileSync } from "node:fs";

const NEW_CONCEPTS = [
  "migrate",
  "api",
  "key",
  "funnel",
  "radar",
  "settings",
  "volumes",
  "images",
  "containers",
  "history",
  "temp",
  "load",
  "swap",
  "home",
  "found",
  "changes",
  "safe",
  "vm",
  "iso",
  "endpoint",
  "palette",
  "edition",
] as const;

describe("TUI semantic icons (spec 0071)", () => {
  const origTerm = process.env.TERM;
  afterEach(() => {
    delete process.env.SETUPVIBE_ICONS;
    if (origTerm === undefined) delete process.env.TERM;
    else process.env.TERM = origTerm;
    resetIcons();
  });

  // SPECSFY: SPEC-0071 US-001 US-003 FR-003 FR-004 NFR-001 AC-004
  test("AC-004: every semantic concept has Nerd, Plain and TERM=dumb ASCII icons", () => {
    for (const key of NEW_CONCEPTS) {
      delete process.env.SETUPVIBE_ICONS;
      process.env.TERM = "xterm-256color";
      resetIcons();
      const nerd = icon(key);
      expect(nerd.length).toBeGreaterThan(0);

      process.env.SETUPVIBE_ICONS = "0";
      resetIcons();
      const plain = icon(key);
      expect(plain.length).toBeGreaterThan(0);
      expect(plain).not.toBe(nerd);

      process.env.TERM = "dumb";
      resetIcons();
      const ascii = icon(key);
      expect(ascii.length).toBeGreaterThan(0);
      expect(/^[\x20-\x7e]+$/.test(ascii)).toBe(true);
    }
  });

  // SPECSFY: SPEC-0071 US-003 FR-003 FR-004 NFR-003 AC-005
  test("AC-005: TUI screens in scope use semantic icons on their panels", () => {
    const read = (rel: string) => readFileSync(new URL(`../tui/${rel}`, import.meta.url), "utf8");
    expect(read("migrate.ts")).toContain('icon("found")');
    expect(read("migrate.ts")).toContain('icon("changes")');
    expect(read("migrate.ts")).toContain('icon("plan")');
    expect(read("migrate.ts")).toContain('icon("migrate")');
    expect(read("accounts.ts")).toContain('icon("user")');
    expect(read("virtual.ts")).toContain("icon(");
    expect(read("docker.ts")).toContain('"volumes"');
    expect(read("docker.ts")).toContain('"images"');
    expect(read("tailscale.ts")).toContain('icon("funnel")');
    expect(read("tailscale.ts")).toContain('icon("settings")');
    expect(read("machine.ts")).toContain('"history"');
  });

  // SPECSFY: SPEC-0071 US-001 US-003 FR-003 FR-004 NFR-001 NFR-003 AC-006
  test("AC-006: unknown TUI icon returns empty string safely in all modes", () => {
    resetIcons();
    expect(icon("unknown_concept_xyz")).toBe("");
    process.env.SETUPVIBE_ICONS = "0";
    process.env.TERM = "dumb";
    resetIcons();
    expect(icon("unknown_concept_xyz")).toBe("");
  });

  // SPECSFY: SPEC-0071 US-003 FR-005 FR-006 NFR-003 AC-008
  test("AC-008: TUI module header bar renders a bottom divider with theme.border", () => {
    const coreTui = readFileSync(new URL("../core/tui/index.ts", import.meta.url), "utf8");
    expect(coreTui).toMatch(/moduleBar\s*=\s*new BoxRenderable\([\s\S]*?border:\s*\["bottom"\][\s\S]*?borderColor:\s*theme\.border/);
  });

  // SPECSFY: SPEC-0071 US-003 FR-003 FR-004 FR-005 FR-006 NFR-003 AC-009
  test("AC-009: TUI tabs in Docker, Tailscale and Machine render chips with semantic icons", () => {
    const read = (rel: string) => readFileSync(new URL(`../tui/${rel}`, import.meta.url), "utf8");
    expect(read("docker.ts")).toMatch(/DOCKER_COLLECTIONS\.map/);
    expect(read("docker.ts")).toContain("icon(colKey(");
    expect(read("tailscale.ts")).toMatch(/list\.map/);
    expect(read("tailscale.ts")).toContain("viewIcon(");
    expect(read("machine.ts")).toMatch(/MACHINE_SECTIONS\.map/);
    expect(read("machine.ts")).toContain("secIcon(");
  });

  // SPECSFY: SPEC-0071 US-001 US-002 US-003 FR-001 FR-007 FR-008 NFR-001 NFR-002 NFR-003 AC-010
  test("AC-010: TUI Inventory legend, item sheet guide and kit guide use semantic icons", () => {
    const read = (rel: string) => readFileSync(new URL(`../tui/${rel}`, import.meta.url), "utf8");
    const screens = read("screens.ts");
    const bundles = read("bundles.ts");
    expect(screens).toContain('icon("legend")');
    expect(screens).toContain('h("guide"');
    expect(screens).toContain('h("tips"');
    expect(bundles).toContain("detailIcon(");
  });

  // SPECSFY: SPEC-0071 US-001 US-002 US-003 FR-001 FR-007 FR-008 NFR-001 NFR-002 NFR-003 AC-011
  test("AC-011: TUI Home uses semantic icons for cards and next step banner", () => {
    const read = (rel: string) => readFileSync(new URL(`../tui/${rel}`, import.meta.url), "utf8");
    const home = read("home.ts");
    expect(home).toContain("cardTitle(icon(cell.id)");
    expect(home).toContain('icon("nextStep")');
  });

  // SPECSFY: SPEC-0071 US-001 US-002 US-003 FR-004 FR-007 FR-008 NFR-001 NFR-003 AC-012
  test("AC-012: second-pass TUI concepts have Nerd, Plain and TERM=dumb ASCII icons", () => {
    const SECOND_PASS = ["legend", "guide", "tips", "nextStep", "install", "remove", "filter", "outdated", "available"] as const;
    for (const key of SECOND_PASS) {
      delete process.env.SETUPVIBE_ICONS;
      process.env.TERM = "xterm-256color";
      resetIcons();
      const nerd = icon(key);
      expect(nerd.length).toBeGreaterThan(0);

      process.env.SETUPVIBE_ICONS = "0";
      resetIcons();
      const plain = icon(key);
      expect(plain.length).toBeGreaterThan(0);
      expect(plain).not.toBe(nerd);

      process.env.TERM = "dumb";
      resetIcons();
      const ascii = icon(key);
      expect(ascii.length).toBeGreaterThan(0);
      expect(/^[\x20-\x7e]+$/.test(ascii)).toBe(true);
    }
  });

  // SPECSFY: SPEC-0071 US-002 US-003 FR-005 FR-009 NFR-002 NFR-003 AC-015
  test("AC-015: TUI active tab chips use accent background while inactive chips stay without background", () => {
    const read = (rel: string) => readFileSync(new URL(`../tui/${rel}`, import.meta.url), "utf8");
    expect(read("docker.ts")).toContain("bg(theme.keyBackground)");
    expect(read("tailscale.ts")).toContain("bg(theme.keyBackground)");
    expect(read("machine.ts")).toContain("bg(theme.keyBackground)");
  });
});
