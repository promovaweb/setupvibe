/** Exercita o fluxo de criação e de sudo até a confirmação sem alterar o usuário do host. */
import "../../linux/src/edition.ts";
import { expect, spyOn, test } from "bun:test";
import { createTestRenderer } from "@opentui/core/testing";
import { themes } from "../core/tui/theme";
import { resetTuiLanguage } from "../tui/i18n";
import { accountPanel } from "../tui/accounts";
import { createUserDialog, type NewAccount } from "../tui/create-user-dialog";
import { mountTui } from "../core/tui/index";
import { parseAccounts } from "../users/accounts";
import * as linux from "../users/accounts";
import * as model from "../tui/model";
import { sudoCommand } from "../commands/user";
import * as execution from "../commands/execute";
import { readFrame } from "./tui-frame.ts";

// SPECSFY: SPEC-0018 AC-001 US-001 FR-001 NFR-001
test("a enumeração conserva root, serviços e contas externas sem expor campos de senha", () => {
  const users = parseAccounts("root:x:0:0::/root:/bin/bash\ndaemon:*:1:1::/usr/sbin:/usr/sbin/nologin\nana@example:x:53000:300::/home/ana:/bin/bash\n");
  expect(users.map(u => u.name)).toEqual(["root", "daemon", "ana@example"]);
  expect(users[1]).toEqual({ name: "daemon", uid: 1, gid: 1, gecos: "", home: "/usr/sbin", shell: "/usr/sbin/nologin" });
});

for (const [width, height] of [[80, 24], [100, 30], [130, 40], [200, 60]] as const) {
  // SPECSFY: SPEC-0018 AC-003 US-001 FR-001
  test.skipIf(process.platform !== "linux")(`as contas e os três modos cabem em ${width}×${height}`, async () => {
    const previous = process.env.SETUPVIBE_LANG;
    process.env.SETUPVIBE_LANG = "pt-BR";
    const ui = await createTestRenderer({ width, height });
    const users = parseAccounts("root:x:0:0::/root:/bin/sh\nana:x:1001:100::/home/ana:/bin/sh");
    const list = spyOn(linux, "listAccounts").mockResolvedValue(users);
    const detail = spyOn(linux, "readAccountDetails").mockResolvedValue({
      primary: "root", groups: ["root"], password: "L", rules: undefined, changed: undefined, expires: undefined,
      inactive: undefined, accountExpires: undefined, minDays: undefined, maxDays: undefined, warnDays: undefined,
    });
    const sudoProbe = spyOn(model, "sudoWithoutPassword").mockReturnValue(false);
    const closed = mountTui(ui.renderer, { initialTab: "user" });
    async function key(value: string) {
      ui.mockInput.pressKey(value);
      await ui.renderOnce();
    }
    try {
      for (let i = 0; i < 50 && !ui.captureCharFrame().includes("UID 0"); i++) {
        await Bun.sleep(10);
        await ui.renderOnce();
      }
      expect(ui.captureCharFrame()).toContain("UID 0");
      const rows = ui.captureCharFrame().split("\n");
      const y = rows.findIndex(line => line.includes("root  ·  UID 0"));
      expect(y).toBeGreaterThanOrEqual(0);
      await ui.mockMouse.doubleClick(rows[y]!.indexOf("root"), y);
      for (let i = 0; i < 100 && !ui.captureCharFrame().includes("Grupo principal"); i++) {
        await Bun.sleep(15);
        await ui.renderOnce();
      }
      expect(ui.captureCharFrame()).toContain("Grupo principal  root");
      ui.mockInput.pressEscape();
      await Bun.sleep(60);
      await ui.renderOnce();
      expect(ui.captureCharFrame()).toContain("▸ root");
      expect(ui.captureCharFrame()).not.toContain("Detalhes da conta");
      await key("n");
      await ui.mockInput.typeText("sv-qa");
      ui.mockInput.pressEnter();
      await ui.renderOnce();
      expect(ui.captureCharFrame()).toContain("sv-qa");
      expect(ui.captureCharFrame()).toContain("Sem sudo");
      expect(ui.captureCharFrame()).toContain("Sudo com senha");
      expect(ui.captureCharFrame()).toContain("Sudo sem senha");
      await key("0");
      ui.mockInput.pressEnter();
      await ui.mockInput.typeText("hidden-test");
      await ui.renderOnce();
      expect(ui.captureCharFrame()).toContain("•••");
      expect(ui.captureCharFrame()).not.toContain("hidden-test");
      ui.mockInput.pressEscape();
      await Bun.sleep(60);
      await ui.renderOnce();
      await key("j");
      await key("s");
      expect(ui.captureCharFrame()).toContain("Sudo com senha");
      expect(ui.captureCharFrame()).not.toContain("0  Sem sudo");
      await key("2");
      expect(ui.captureCharFrame()).toContain("Aplicar");
    } finally {
      ui.renderer.destroy();
      await closed;
      list.mockRestore();
      detail.mockRestore();
      sudoProbe.mockRestore();
      if (previous === undefined) delete process.env.SETUPVIBE_LANG;
      else process.env.SETUPVIBE_LANG = previous;
    }
  });
}

for (const [width, height] of [[80, 24], [130, 40]] as const) {
  // SPECSFY: SPEC-0018 AC-003 US-001 FR-001
  test(`quadro de referência do painel de contas em ${width}×${height}`, async () => {
    const ui = await createTestRenderer({ width, height });
    const previous = process.env.SETUPVIBE_LANG;
    process.env.SETUPVIBE_LANG = "pt-BR";
    resetTuiLanguage();
    const accounts = parseAccounts("root:x:0:0::/root:/bin/bash\nana:x:1001:1001::/home/ana:/bin/bash\nworker:x:900:900::/srv/worker:/usr/sbin/nologin");
    const view = accountPanel(ui.renderer, themes.night, async () => accounts);
    try {
      ui.renderer.root.add(view.box);
      await view.enter();
      await ui.renderOnce();
      // Os quadros guardam as linhas do painel e dispensam a margem vazia do terminal.
      const frame = () => ui.captureCharFrame().split("\n").map(line => line.trimEnd()).filter(Boolean).join("\n");
      expect(frame()).toMatchSnapshot();
      view.onKey("/");
      await ui.mockInput.typeText("1001");
      ui.mockInput.pressEnter();
      await ui.renderOnce();
      expect(frame()).toContain("ana");
      expect(frame()).not.toContain("worker");
      view.onKey("s");
      view.onKey("return");
      await ui.renderOnce();
      expect(frame()).toContain("ana");
      expect(frame()).toMatch(/Aplicar|Apply/);
    } finally {
      view.leave();
      ui.renderer.destroy();
      if (previous === undefined) delete process.env.SETUPVIBE_LANG;
      else process.env.SETUPVIBE_LANG = previous;
      resetTuiLanguage();
    }
  });
}

for (const [width, height] of [[80, 24], [130, 40]] as const) {
  // SPECSFY: SPEC-0018 AC-010 US-004 FR-004
  test(`modal de criação em ${width}×${height}`, async () => {
    const ui = await createTestRenderer({ width, height });
    const previous = process.env.SETUPVIBE_LANG;
    process.env.SETUPVIBE_LANG = "pt-BR";
    resetTuiLanguage();
    const dialog = createUserDialog(ui.renderer, themes.night, () => false, () => {});
    try {
      await ui.mockInput.typeText("ana");
      ui.mockInput.pressEnter();
      await ui.renderOnce();
      expect(ui.captureCharFrame().split("\n").filter(line => line.trim()).map(line => line.trimEnd()).join("\n")).toMatchSnapshot();
    } finally {
      dialog.close();
      ui.renderer.destroy();
      if (previous === undefined) delete process.env.SETUPVIBE_LANG;
      else process.env.SETUPVIBE_LANG = previous;
      resetTuiLanguage();
    }
  });
}

// SPECSFY: SPEC-0018 AC-005 US-002 FR-002 NFR-001
test("o modal exige senha e confirmação em cada modalidade e preserva caracteres digitados", async () => {
  const ui = await createTestRenderer({ width: 80, height: 24 });
  try {
    for (const [i, mode] of ["none", "sudo", "nopasswd"].entries()) {
      let account: NewAccount | undefined;
      const dialog = createUserDialog(ui.renderer, themes.night, () => false, value => { account = value; });
      try {
        await ui.mockInput.typeText("ana");
        ui.mockInput.pressEnter();
        ui.mockInput.pressKey(String(i));
        ui.mockInput.pressEnter();
        ui.mockInput.pressEnter(); // senha vazia
        ui.mockInput.pressEnter();
        ui.mockInput.pressEnter(); // chave opcional
        ui.mockInput.pressEnter();
        await ui.renderOnce();
        expect(account).toBeUndefined();
        expect(ui.captureCharFrame()).toMatch(/Informe uma senha|Enter a password/);
        const password = "T! est:42";
        await ui.mockInput.typeText(password);
        ui.mockInput.pressEnter();
        await ui.mockInput.typeText("wrong");
        ui.mockInput.pressEnter();
        ui.mockInput.pressEnter();
        ui.mockInput.pressEnter();
        await ui.renderOnce();
        expect(ui.captureCharFrame()).toMatch(/senhas diferem|Passwords differ/);
        expect(ui.captureCharFrame()).not.toContain(password);
        expect(account).toBeUndefined();
        await ui.mockInput.typeText(password);
        ui.mockInput.pressEnter();
        await ui.mockInput.typeText("ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIBERERERERERERERERERERERERERERERERERERERERER teste");
        ui.mockInput.pressEnter();
        ui.mockInput.pressEnter();
        expect(account?.name).toBe("ana");
        expect(account?.mode).toBe(mode as NewAccount["mode"]);
        expect(account?.password === password).toBe(true);
        expect(account?.sshKey).toBe("ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIBERERERERERERERERERERERERERERERERERERERERER teste");
      } finally { if (!account) dialog.close(); }
    }
  } finally { ui.renderer.destroy(); }
});

// SPECSFY: SPEC-0018 AC-002 US-001 FR-001
test("política sudo distingue negação de consulta indisponível e omite Defaults", async () => {
  const { sudoRules } = await import("../users/accounts");
  expect(sudoRules("ana", "User ana is not allowed to run sudo on host.")).toEqual([]);
  expect(sudoRules("ana", "sudo: a password is required")).toBeUndefined();
  expect(sudoRules("ana", "Matching Defaults entries for ana:\n    env_keep+=EXAMPLE\nUser ana may run the following commands on host:\n    (ALL) ALL\n    (root) NOPASSWD: /bin/id"))
    .toEqual(["(ALL) ALL", "(root) NOPASSWD: /bin/id"]);
});

// SPECSFY: SPEC-0018 AC-011 US-004 FR-004
test("a concessão pela TUI aguarda confirmação, mostra progresso e permite repetir após falha", async () => {
  const ui = await createTestRenderer({ width: 80, height: 24 });
  const users = parseAccounts("ana:x:1001:100::/home/ana:/bin/sh");
  let reads = 0;
  const view = accountPanel(ui.renderer, themes.night, async () => { reads++; return users; });
  const ready = Promise.withResolvers<void>();
  const probe = spyOn(execution, "ensureSudo").mockReturnValue(undefined);
  const grant = spyOn(sudoCommand, "run").mockImplementation(async (ctx: execution.PlanContext) => {
    expect(ctx.args).toEqual(["ana"]);
    ctx.onStep?.(1, 2);
    await ready.promise;
    return ctx.options.nopasswd
      ? { code: 10, data: { results: [{ status: "fail", message: "group unavailable" }] }, text: "failed" }
      : { code: 0, data: {}, text: "ok" };
  });
  try {
    ui.renderer.root.add(view.box);
    await view.enter();
    view.onKey("s"); view.onKey("2"); view.onKey("escape");
    expect(grant).not.toHaveBeenCalled();
    view.onKey("s"); view.onKey("2"); view.onKey("return");
    await ui.renderOnce();
    expect(ui.captureCharFrame()).toContain("1/2");
    ready.resolve();
    await Bun.sleep(0);
    await ui.renderOnce();
    expect(ui.captureCharFrame()).toContain("✗ group unavailable");
    view.onKey("s"); view.onKey("1"); view.onKey("return");
    await Bun.sleep(0);
    await ui.renderOnce();
    expect(ui.captureCharFrame()).toMatch(/✓ (Permissão|Access)/);
    expect(reads).toBe(3);
    expect(grant).toHaveBeenCalledTimes(2);
  } finally {
    ready.resolve();
    grant.mockRestore();
    probe.mockRestore();
    view.leave();
    ui.renderer.destroy();
  }
});

for (const [width, height] of [[80, 24], [100, 30], [130, 40], [200, 60]] as const) {
  // SPECSFY: SPEC-0018 AC-003 US-001 FR-001
  test(`duplo clique abre a conta apontada e Esc preserva filtro e seleção em ${width}×${height}`, async () => {
    const previous = process.env.SETUPVIBE_LANG;
    process.env.SETUPVIBE_LANG = "pt-BR";
    resetTuiLanguage();
    const ui = await createTestRenderer({ width, height });
    const users = parseAccounts("root:x:0:0::/root:/bin/bash\nana:oculto:1001:100:Ana Souza:/home/ana:/bin/bash\nandre:x:1002:100:André Silva:/srv/andre:/bin/zsh");
    const queries: string[] = [];
    const view = accountPanel(ui.renderer, themes.night, async () => users, async (name, signal) => {
      queries.push(name);
      expect(signal.aborted).toBe(false);
      return { primary: "equipe", groups: ["equipe", "wheel"], rules: ["(ALL) NOPASSWD: ALL"], password: "P",
        changed: "2026-11-27", expires: "never", inactive: "never", accountExpires: "never", minDays: "0", maxDays: "90", warnDays: "7" };
    });
    const frame = () => readFrame(ui);
    try {
      ui.renderer.root.add(view.box);
      await view.enter();
      view.onKey("/");
      await ui.mockInput.typeText("an");
      ui.mockInput.pressEnter();
      await ui.renderOnce();
      const point = (name: string) => {
        const lines = frame().split("\n");
        const y = lines.findIndex(line => line.includes(name + "  ·"));
        expect(y).toBeGreaterThan(-1);
        return [lines[y]!.indexOf(name), y] as const;
      };
      await ui.mockMouse.click(...point("ana"));
      await ui.mockMouse.click(...point("andre"));
      await ui.renderOnce();
      expect(queries).toEqual([]);
      expect(frame()).toContain("▸ andre");
      await ui.mockMouse.doubleClick(...point("ana"));
      await ui.renderOnce();
      expect(queries).toEqual(["ana"]);
      for (const value of ["Detalhes da conta", "Ana Souza", "/home/ana", "/bin/bash", "equipe, wheel", "NOPASSWD: ALL", "Definida", "Esc Fechar"]) expect(frame()).toContain(value);
      expect(frame()).not.toContain("oculto");
      ui.mockInput.pressKey("n");
      await ui.renderOnce();
      expect(frame()).toContain("Detalhes da conta");
      ui.mockInput.pressEscape();
      await Bun.sleep(60);
      await ui.renderOnce();
      expect(frame()).not.toContain("Detalhes da conta");
      expect(frame()).toContain("▸ ana");
      expect(frame()).toContain("2/3");
      view.onKey("down");
      view.onKey("return");
      await ui.renderOnce();
      await ui.renderOnce();
      expect(frame()).toContain("Grupo principal  equipe");
      expect(frame()).toContain("André Silva");
      expect(queries).toEqual(["ana", "andre"]);
      if (width === 80) expect(frame().split("\n").map(line => line.trimEnd()).join("\n").trimEnd()).toMatchSnapshot();
    } finally {
      view.leave();
      ui.renderer.destroy();
      if (previous === undefined) delete process.env.SETUPVIBE_LANG;
      else process.env.SETUPVIBE_LANG = previous;
      resetTuiLanguage();
    }
  });
}

// SPECSFY: SPEC-0018 AC-012 US-004 FR-004
test("fechar durante a consulta cancela a leitura sem sobrescrever outra ficha", async () => {
  const ui = await createTestRenderer({ width: 80, height: 24 });
  const users = parseAccounts("one:x:1:1::/home/one:/bin/sh\ntwo:x:2:2::/home/two:/bin/sh");
  const queries: AbortSignal[] = [];
  const first = Promise.withResolvers<void>();
  const view = accountPanel(ui.renderer, themes.night, async () => users, async (name, signal) => {
    queries.push(signal);
    if (name === "one") await first.promise;
    return { primary: name + "grp", groups: undefined, rules: undefined, password: undefined, changed: undefined,
      expires: undefined, inactive: undefined, accountExpires: undefined, minDays: undefined, maxDays: undefined, warnDays: undefined };
  });
  try {
    ui.renderer.root.add(view.box);
    await view.enter();
    view.onKey("return");
    ui.mockInput.pressEscape();
    await Bun.sleep(60);
    expect(queries[0]?.aborted).toBe(true);
    view.onKey("down");
    view.onKey("return");
    first.resolve();
    await Bun.sleep(0);
    await ui.renderOnce();
    const text = ui.captureCharFrame();
    expect(text).toContain("twogrp");
    expect(text).not.toContain("onegrp");
    expect(text).toMatch(/indisponível|unavailable/);
  } finally { first.resolve(); view.leave(); ui.renderer.destroy(); }
});
