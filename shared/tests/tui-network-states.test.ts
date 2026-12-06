/** Drives the Tailscale screen with the OpenTUI test renderer and synthetic local answers. */
import { expect, spyOn, test } from "bun:test";
import { createTestRenderer } from "@opentui/core/testing";
import "../../linux/src/edition.ts";
import "../../omarchy/src/edition.ts";
import "../../platforms/editions.ts";
import * as editionChoice from "../commands/edition.ts";
import * as pairing from "../commands/remote-tailscale.ts";
import { withEdition, type EditionId } from "../core/app/edition.ts";
import * as aboutModule from "../core/cli/commands/about.ts";
import { mountTui } from "../core/tui/index.ts";
import { themes } from "../core/tui/theme.ts";
import * as network from "../tailscale/status.ts";
import type { NetcheckResult, TailscalePeer, TailscaleSnapshot } from "../tailscale/status.ts";
import { resetTuiLanguage } from "../tui/i18n.ts";
import { resetIcons } from "../tui/icons.ts";
import { tailscaleScreen, tailscaleSummary } from "../tui/tailscale.ts";

function status(state: string, data: Partial<TailscaleSnapshot> = {}): TailscaleSnapshot {
  return { installed: true, state, version: "", health: [], peers: [], serve: [], ...data };
}

function peer(name: string, data: Partial<TailscalePeer> = {}): TailscalePeer {
  return {
    id: name, name, dnsName: name + ".lab.invalid", ips: [], os: "linux", online: true,
    active: false, relay: "", curAddr: "", rxBytes: 0, txBytes: 0, exitNode: false,
    exitNodeOption: false, tags: [], ...data,
  };
}

async function controls(initial: TailscaleSnapshot) {
  const ui = await createTestRenderer({ width: 160, height: 42 });
  const collectSpy = spyOn(network, "collect").mockResolvedValue(initial);
  const netcheckSpy = spyOn(network, "runNetcheck").mockResolvedValue(undefined);
  const login = spyOn(pairing, "loginWithQr").mockResolvedValue(0);
  const suspendSpy = spyOn(ui.renderer, "suspend").mockResolvedValue(undefined);
  const resumeSpy = spyOn(ui.renderer, "resume").mockResolvedValue(undefined);

  const closed = mountTui(ui.renderer, { initialTab: "tailscale" }, themes.night);
  const frame = async () => {
    // Lets the login and collect promises settle before the frame is captured.
    await new Promise<void>((resolve) => setImmediate(resolve));
    await ui.renderOnce();
    return ui.captureCharFrame();
  };
  const press = async (name: string) => {
    ui.mockInput.pressKey(name);
    return frame();
  };
  return {
    ui, frame, press, collectSpy, netcheckSpy, login, suspendSpy, resumeSpy,
    async close() {
      try {
        ui.renderer.destroy();
        await closed;
      } finally {
        for (const spy of [collectSpy, netcheckSpy, login, suspendSpy, resumeSpy]) spy.mockRestore();
      }
    },
  };
}

async function onScreen(edition: EditionId, initial: TailscaleSnapshot, check: (screen: Awaited<ReturnType<typeof controls>>) => Promise<void>) {
  using suggestion = spyOn(editionChoice, "suggestedEdition").mockReturnValue(edition);
  using summary = spyOn(aboutModule, "systemSummary").mockReturnValue("test host");
  const language = process.env.SETUPVIBE_LANG;
  const icons = process.env.SETUPVIBE_ICONS;
  process.env.SETUPVIBE_LANG = "pt-BR";
  process.env.SETUPVIBE_ICONS = "0";
  resetIcons();
  try {
    await withEdition(edition, async () => {
      const screen = await controls(initial);
      try {
        await screen.frame();
        await check(screen);
      } finally {
        await screen.close();
      }
    });
  } finally {
    if (language === undefined) delete process.env.SETUPVIBE_LANG;
    else process.env.SETUPVIBE_LANG = language;
    if (icons === undefined) delete process.env.SETUPVIBE_ICONS;
    else process.env.SETUPVIBE_ICONS = icons;
    resetTuiLanguage();
    resetIcons();
  }
}

function footer(frame: string): string {
  return frame.trimEnd().split("\n").at(-1)!;
}

const offersLogin = () => tailscaleScreen.keys?.some(({ press }) => press === "l");

test("Remote goes from missing client to pending login, recovers from the failure and pairs once per attempt", async () => {
  await onScreen("remote", status("", { installed: false }), async (screen) => {
    expect(await screen.frame()).toContain("setupvibe install tailscale");
    expect(offersLogin()).toBe(false);
    expect(tailscaleSummary(status("", { installed: false }))).toEqual({ state: "", ok: false, online: 0, total: 0 });
    await screen.press("n");
    await screen.press("l");
    expect(screen.netcheckSpy).not.toHaveBeenCalled();
    expect(screen.login).not.toHaveBeenCalled();

    const url = "https://login.lab.invalid/autorizar";
    screen.collectSpy.mockResolvedValue(status("NeedsLogin", { authUrl: url }));
    const pending = await screen.press("u");
    expect(pending).toContain("precisa de login");
    expect(pending).toContain(url);
    expect(footer(pending)).toContain("Login QR");
    expect(offersLogin()).toBe(true);
    expect(await screen.press("?")).toContain("Login QR");
    await screen.press("?");

    const attempt = Promise.withResolvers<number>();
    screen.login.mockReturnValueOnce(attempt.promise);
    const collectsBeforeLogin = screen.collectSpy.mock.calls.length;
    try {
      const lines = pending.trimEnd().split("\n");
      await screen.ui.mockMouse.click(footer(pending).indexOf("Login QR"), lines.length - 1);
      await screen.frame();
      expect(screen.login).toHaveBeenCalledTimes(1);
      await screen.press("l");
      expect(screen.login).toHaveBeenCalledTimes(1);
      expect(screen.suspendSpy).toHaveBeenCalledTimes(1);
      expect(screen.resumeSpy).not.toHaveBeenCalled();
      expect(screen.collectSpy).toHaveBeenCalledTimes(collectsBeforeLogin);
    } finally {
      screen.collectSpy.mockResolvedValue(status("Stopped"));
      attempt.reject(new Error("pairing interrupted"));
      await screen.frame();
    }
    expect(screen.resumeSpy).toHaveBeenCalledTimes(1);
    expect(screen.collectSpy).toHaveBeenCalledTimes(collectsBeforeLogin + 1);
    expect(await screen.frame()).toContain("sudo tailscale up");
    expect(offersLogin()).toBe(true);

    screen.login.mockResolvedValueOnce(1);
    expect(await screen.press("l")).toContain("parado");
    expect(screen.collectSpy).toHaveBeenCalledTimes(collectsBeforeLogin + 2);
    expect(offersLogin()).toBe(true);
    screen.collectSpy.mockResolvedValue(status("Running"));
    const connected = await screen.press("l");
    expect(connected).toContain("● conectado");
    expect(footer(connected)).not.toContain("Login QR");
    expect(screen.collectSpy).toHaveBeenCalledTimes(collectsBeforeLogin + 3);
    expect(screen.resumeSpy).toHaveBeenCalledTimes(3);
    expect(offersLogin()).toBe(false);
    await screen.press("l");
    expect(screen.login).toHaveBeenCalledTimes(3);
  });
});

test("a stale answer does not undo the state or the keys of the latest collect", async () => {
  await onScreen("remote", status("NeedsLogin"), async (screen) => {
    const stale = Promise.withResolvers<TailscaleSnapshot>();
    screen.collectSpy.mockReturnValueOnce(stale.promise).mockResolvedValue(status("Running"));
    try {
      await screen.press("u");
      expect(await screen.press("u")).toContain("● conectado");
    } finally {
      stale.resolve(status("Stopped"));
    }
    const latest = await screen.frame();
    expect(latest).toContain("● conectado");
    expect(footer(latest)).not.toContain("Login QR");
    await screen.press("l");
    expect(screen.login).not.toHaveBeenCalled();
  });
});

test("back from About, the key bar and the status follow the new entry into the screen", async () => {
  await onScreen("remote", status("Running"), async (screen) => {
    const pending = Promise.withResolvers<TailscaleSnapshot>();
    screen.collectSpy.mockReturnValueOnce(pending.promise).mockResolvedValue(status("NeedsLogin"));
    try {
      await screen.press("u");
      const aboutFrame = await screen.press("7");
      expect(aboutFrame).toContain("Sobre");
      expect(footer(aboutFrame)).not.toContain("Login QR");
      const back = await screen.press("5");
      expect(back).toContain("precisa de login");
      expect(footer(back)).toContain("Login QR");
    } finally {
      pending.resolve(status("Running"));
    }
    const current = await screen.frame();
    expect(current).toContain("precisa de login");
    expect(footer(current)).toContain("Login QR");
  });
});

test("the end of the QR resumes the terminal and collects once even with another screen open", async () => {
  await onScreen("remote", status("NeedsLogin"), async (screen) => {
    const qr = Promise.withResolvers<number>();
    screen.login.mockReturnValueOnce(qr.promise);
    const before = screen.collectSpy.mock.calls.length;
    try {
      await screen.press("l");
      await screen.press("7");
      expect(screen.resumeSpy).not.toHaveBeenCalled();
      screen.collectSpy.mockResolvedValue(status("Running"));
    } finally {
      qr.resolve(0);
    }
    const aboutFrame = await screen.frame();
    expect(screen.resumeSpy).toHaveBeenCalledTimes(1);
    expect(screen.collectSpy).toHaveBeenCalledTimes(before + 1);
    expect(aboutFrame).toContain("Sobre");
    expect(footer(aboutFrame)).not.toContain("Login QR");
    const next = Promise.withResolvers<TailscaleSnapshot>();
    screen.collectSpy.mockReturnValueOnce(next.promise);
    try {
      expect(await screen.press("5")).toContain("● conectado");
    } finally {
      next.resolve(status("Stopped"));
    }
    expect(footer(await screen.frame())).toContain("Login QR");
  });
});

test("closing the session during the QR prevents resuming a terminal already closed", async () => {
  await onScreen("remote", status("NeedsLogin"), async (screen) => {
    const qr = Promise.withResolvers<number>();
    screen.login.mockReturnValueOnce(qr.promise);
    const before = screen.collectSpy.mock.calls.length;
    try {
      await screen.press("l");
      expect(screen.suspendSpy).toHaveBeenCalledTimes(1);
      screen.ui.renderer.destroy();
    } finally {
      qr.resolve(0);
      await new Promise<void>((resolve) => setImmediate(resolve));
    }
    expect(screen.resumeSpy).not.toHaveBeenCalled();
    expect(screen.collectSpy).toHaveBeenCalledTimes(before);
  });
});

for (const edition of ["macos", "windows"] as const) {
  test(`the ${edition} edition shows the pending state and keeps the QR login exclusive to Remote`, async () => {
    await onScreen(edition, status("NeedsLogin"), async (screen) => {
      expect(await screen.frame()).toContain("precisa de login");
      expect(offersLogin()).toBe(false);
      await screen.press("l");
      expect(screen.suspendSpy).not.toHaveBeenCalled();
      expect(screen.login).not.toHaveBeenCalled();
    });
  });
}

// SPECSFY: SPEC-0013 AC-003 US-001 FR-001 NFR-001
test("Status and Serve show the machine, targets, warnings and details of the selected peer", async () => {
  using now = spyOn(Date, "now").mockReturnValue(Date.UTC(2030, 0, 1));
  const direct = peer("direct", {
    ips: ["192.0.2.1", "2001:db8::1"], user: "ana@lab.invalid", curAddr: "192.0.2.9:42",
    rxBytes: 1536, txBytes: 10, exitNode: true, keyExpiry: "2030-01-05T00:00:00Z",
  });
  const relay = peer("relayed", { active: true, relay: "lab", tags: ["tag:team"], exitNodeOption: true, lastSeen: "2029-12-31T23:50:00Z" });
  const data = status("Running", {
    version: "1.2.3", tailnet: { name: "lab", magicDNSEnabled: true, magicDNSSuffix: "lab.invalid" },
    self: { ...peer("station", { ips: ["192.0.2.10"], tags: ["tag:test"], keyExpiry: "2030-01-07T00:00:00Z" }), routes: ["192.0.2.0/24"], capabilities: ["ssh"], certDomains: ["lab.invalid"] },
    peers: [direct, relay, peer("idle"), peer("sleeper", { online: false })], exitNodeInUse: "direct",
    serve: ["https://web.lab.invalid/app → http://127.0.0.1:8080 (Funnel)", "service catalog"],
    health: ["test DNS unavailable"],
  });
  await onScreen("remote", data, async (screen) => {
    const frame = await screen.frame();
    for (const snippet of ["station", "MagicDNS on", "2030-01-07 (6 dias)", "3/4 online", "Serve e Funnel (2)",
      "https://web.lab.invalid/app", "→ http://127.0.0.1:8080 (Funnel)", "service catalog", "! test DNS unavailable",
      "ana@lab.invalid", "192.0.2.9:42", "1.5 KB", "2030-01-05 (4 dias)"]) expect(frame).toContain(snippet);
    expect(await screen.press("j")).toContain("tag:team");
    expect(await screen.frame()).toContain("relay lab");
    expect(await screen.frame()).toContain("10 min");
    expect(await screen.press("ARROW_DOWN")).toContain("idle.lab.invalid");
    expect(await screen.press("ARROW_UP")).toContain("relayed.lab.invalid");
    expect(await screen.press("k")).toContain("direct.lab.invalid");

    const lines = (await screen.frame()).split("\n");
    const y = lines.findIndex((line) => line.includes("sleeper"));
    expect(y).toBeGreaterThanOrEqual(0);
    await screen.ui.mockMouse.click(lines[y]!.indexOf("sleeper"), y);
    expect(await screen.frame()).toContain("sleeper.lab.invalid");
    screen.collectSpy.mockResolvedValue({
      ...data, peers: [direct], serve: [], health: [],
      self: { ...data.self!, keyExpiry: "2030-02-01T00:00:00Z" },
      tailnet: { ...data.tailnet!, magicDNSEnabled: false },
    });
    const updated = await screen.press("u");
    expect(updated).toContain("direct.lab.invalid");
    expect(updated).toContain("MagicDNS off");
    expect(updated).toContain("2030-02-01 (31 dias)");
    expect(updated).toContain("Serve e Funnel (0)");
    expect(updated).not.toContain("web.lab.invalid");
    expect(updated).toContain("sem avisos");
    screen.collectSpy.mockResolvedValue(status("Running"));
    expect(await screen.press("u")).toContain("Nenhuma outra máquina");
  });
});

// SPECSFY: SPEC-0013 AC-003 US-001 FR-001 NFR-001
test("Netcheck shows progress, avoids a duplicate query and allows repeating the check", async () => {
  await onScreen("remote", status("Running"), async (screen) => {
    const request = Promise.withResolvers<NetcheckResult | undefined>();
    screen.netcheckSpy.mockReturnValueOnce(request.promise);
    try {
      expect(await screen.press("n")).toContain("testando…");
      await screen.press("n");
      expect(screen.netcheckSpy).toHaveBeenCalledTimes(1);
    } finally {
      request.resolve({ udp: true, ipv4: true, ipv6: false, upnp: false, pmp: true, pcp: false,
        hardNat: true, captivePortal: false, preferred: "Lisboa", latencies: [{ region: "Lisboa", ms: 17 }] });
      await screen.frame();
    }
    expect(await screen.frame()).toMatch(/UDP sim\s+IPv4 sim\s+IPv6 não/);
    // The services panel has a fixed height. Scroll over it down to the latencies.
    const lines = (await screen.frame()).split("\n");
    const y = lines.findIndex((line) => line.includes("UDP sim"));
    for (let step = 0; step < 6 && !(await screen.frame()).includes("17 ms"); step++) {
      await screen.ui.mockMouse.scroll(lines[y]!.indexOf("UDP sim"), y, "down");
    }
    expect(await screen.frame()).toContain("17 ms  Lisboa");
    screen.netcheckSpy.mockResolvedValueOnce({ udp: false, ipv4: false, ipv6: true, upnp: true, pmp: false, pcp: true,
      hardNat: false, captivePortal: true, latencies: [] });
    const repeated = await screen.press("n");
    expect(repeated).toMatch(/NAT difícil: não\s+portal cativo: sim/);
    expect(repeated).toContain("relay mais próximo: -");
    expect(repeated).not.toContain("Lisboa");
    expect(await screen.press("n")).toContain("tecle n para testar a rede");
    expect(screen.netcheckSpy).toHaveBeenCalledTimes(3);
  });
});
