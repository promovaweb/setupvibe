/**
 * Spec 0043, FR-003: the credential of the service is a 6-digit PIN (spec
 * 0039). No text of the web calls it a password; the sudo password and the
 * password of a Linux account stay passwords. The Settings page says PIN in
 * its subtitle, and the troubleshooting manuals point at the PIN section.
 */
import { afterEach, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { mount, reset, world } from "./harness.tsx";
import { webMessages } from "../src/i18n/web-messages.ts";

afterEach(reset);

/** Keys whose password is a real password: sudo, Linux accounts, SSH, the cloud-init of a VM and the help of the Machines (spec 0122). */
const REAL_PASSWORD = /^(op\.sudo\.|users\.|secret\.|pve\.ci\.|pve\.sg\.|pve\.ac\.|mach\.help\.)/;

// SPECSFY: SPEC-0043 AC-007 US-002 FR-003 NFR-001
test("AC-007: the subtitle of Settings says PIN, in Portuguese and in English", async () => {
  expect(webMessages["pt-BR"]["settings.sub"]).toBe("PIN, acessos, chave da API, URL do MCP e edição padrão");
  expect(webMessages.en["settings.sub"]).toBe("PIN, access, API key, MCP URL and default edition");
  const ui = mount("/settings", world());
  await ui.findByRole("heading", { name: "Configurações", level: 1 });
  expect(document.body.textContent).toContain("PIN, acessos, chave da API");
  expect(document.body.textContent).not.toContain("Senha, acessos");
});

// SPECSFY: SPEC-0043 AC-008 US-002 FR-003
test("AC-008: no message of the web calls the PIN a password; sudo and account passwords stay", () => {
  const wrong: string[] = [];
  for (const [language, messages] of Object.entries(webMessages)) {
    for (const [key, value] of Object.entries(messages)) {
      if (/senha|password/i.test(String(value)) && !REAL_PASSWORD.test(key)) wrong.push(`${language} ${key}: ${value}`);
    }
  }
  expect(wrong).toEqual([]);
  expect(webMessages["pt-BR"]["op.sudo.label"]).toBe("Senha do sudo");
  expect(webMessages.en["op.sudo.label"]).toBe("Sudo password");
  // The password form of spec 0030 is gone with its keys and component.
  expect(existsSync(new URL("../src/features/auth/PasswordInput.tsx", import.meta.url))).toBe(false);
});

// SPECSFY: SPEC-0043 AC-009 US-002 FR-003 NFR-001
test("AC-009: the troubleshooting manuals send the PIN symptom to the PIN section", () => {
  const files = ["linux", "server", "omarchy"].flatMap((edition) => [`../../${edition}/docs/troubleshooting.md`, `../../${edition}/docs/en/troubleshooting.md`]);
  for (const file of files) {
    const text = readFileSync(new URL(file, import.meta.url), "utf8");
    expect([file, /Senha do serviço|service password|Wrong username or password/i.test(text)]).toEqual([file, false]);
    const anchor = /\]\(#(pin-do-serviço-esquecido-ou-entrada-travada|forgotten-service-pin-or-locked-entry)\)/.exec(text);
    expect([file, Boolean(anchor)]).toEqual([file, true]);
  }
});
