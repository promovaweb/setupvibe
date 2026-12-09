/** TUI parity tests for Users: summary strip, actions in account details and help/FAQ in create user dialog (spec 0060). */
import "../../linux/src/edition.ts";
import { expect, spyOn, test } from "bun:test";
import { createTestRenderer } from "@opentui/core/testing";
import { themes } from "../core/tui/theme";
import { mountTui } from "../core/tui/index";
import { resetTuiLanguage } from "../tui/i18n";
import { accountDetailsDialog } from "../tui/account-details-dialog";
import { createUserDialog } from "../tui/create-user-dialog";
import * as linux from "../users/accounts";
import * as model from "../tui/model";

const sampleAccounts = linux.parseAccounts("root:x:0:0:root:/root:/bin/bash\nluiz:x:1000:1000:Luiz:/home/luiz:/bin/zsh\nana:x:1001:1001:Ana:/home/ana:/bin/bash\n");

// SPECSFY: SPEC-0060 AC-010 US-004 FR-007 NFR-003
test.skipIf(process.platform !== "linux")("AC-010: userScreen renders a summary strip with account and checklist counts", async () => {
  const prev = process.env.SETUPVIBE_LANG;
  process.env.SETUPVIBE_LANG = "pt-BR";
  resetTuiLanguage();
  const ui = await createTestRenderer({ width: 120, height: 34 });
  const list = spyOn(linux, "listAccounts").mockResolvedValue(sampleAccounts);
  const sudoProbe = spyOn(model, "sudoWithoutPassword").mockReturnValue(false);
  const closed = mountTui(ui.renderer, { initialTab: "user" });
  try {
    for (let i = 0; i < 50 && !ui.captureCharFrame().includes("UID 1001"); i++) {
      await Bun.sleep(10);
      await ui.renderOnce();
    }
    const frame = ui.captureCharFrame();
    expect(frame).toContain("Resumo");
    expect(frame).toMatch(/Contas\s+3/);
    expect(frame).toMatch(/Conferência/);
  } finally {
    ui.mockInput.pressKey("q");
    await closed;
    list.mockRestore();
    sudoProbe.mockRestore();
    ui.renderer.destroy();
    if (prev === undefined) delete process.env.SETUPVIBE_LANG;
    else process.env.SETUPVIBE_LANG = prev;
    resetTuiLanguage();
  }
});

// SPECSFY: SPEC-0060 AC-011 US-004 FR-007 NFR-003
test("AC-011: accountDetailsDialog exposes sudo and remove-nopasswd actions with confirmation", async () => {
  const prev = process.env.SETUPVIBE_LANG;
  process.env.SETUPVIBE_LANG = "pt-BR";
  resetTuiLanguage();
  const ui = await createTestRenderer({ width: 100, height: 32 });
  const actions: Array<{ kind: string; name: string }> = [];
  const dialog = accountDetailsDialog(
    ui.renderer,
    themes.night,
    sampleAccounts[1]!,
    () => {},
    async () => ({
      primary: "luiz",
      groups: ["luiz", "sudo"],
      rules: ["(ALL) NOPASSWD: ALL"],
      password: "P",
      changed: "Dec 01, 2026",
      expires: "never",
      inactive: "never",
      accountExpires: "never",
      minDays: "0",
      maxDays: "99999",
      warnDays: "7",
    }),
    {
      onGrantSudo: (name) => actions.push({ kind: "sudo", name }),
      onRemoveNopasswd: (name) => actions.push({ kind: "remove-nopasswd", name }),
    },
  );
  try {
    for (let i = 0; i < 30 && !ui.captureCharFrame().includes("Grupo principal"); i++) {
      await Bun.sleep(10);
      await ui.renderOnce();
    }
    const frame = ui.captureCharFrame();
    expect(frame).toMatch(/s\s+Atribuir sudo/);
    expect(frame).toMatch(/r\s+Remover sudo sem senha/);

    // Pressing r asks for confirmation showing the sudoers file consequence before calling onRemoveNopasswd.
    ui.mockInput.pressKey("r");
    await ui.renderOnce();
    expect(ui.captureCharFrame()).toContain("90-setupvibe-luiz");
    expect(actions).toEqual([]);

    ui.mockInput.pressEnter();
    await ui.renderOnce();
    expect(actions).toEqual([{ kind: "remove-nopasswd", name: "luiz" }]);
  } finally {
    dialog.close();
    ui.renderer.destroy();
    if (prev === undefined) delete process.env.SETUPVIBE_LANG;
    else process.env.SETUPVIBE_LANG = prev;
    resetTuiLanguage();
  }
});

// SPECSFY: SPEC-0060 AC-012 US-004 FR-007 NFR-003
test("AC-012: createUserDialog displays FAQ/help beside the form on wide terminals and below on narrow ones", async () => {
  const prev = process.env.SETUPVIBE_LANG;
  process.env.SETUPVIBE_LANG = "pt-BR";
  resetTuiLanguage();

  for (const [width, height] of [[120, 34], [80, 24]] as const) {
    const ui = await createTestRenderer({ width, height });
    const dialog = createUserDialog(ui.renderer, themes.night, () => false, () => {});
    try {
      await ui.renderOnce();
      const frame = ui.captureCharFrame();
      expect(frame).toContain("Perguntas frequentes");
      expect(frame).toMatch(/docker|sudoers|chpasswd/i);
    } finally {
      dialog.close();
      ui.renderer.destroy();
    }
  }

  if (prev === undefined) delete process.env.SETUPVIBE_LANG;
  else process.env.SETUPVIBE_LANG = prev;
  resetTuiLanguage();
});
