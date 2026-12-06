import "../../main.ts";
import { expect, test } from "bun:test";
import { edition } from "../core/app/edition.ts";
import type { Inventory } from "../inventory.ts";
import { editionRefusal } from "../commands/edition.ts";
import { rootRefusal } from "../startup.ts";
import type { DetectedSystem } from "../system/detect.ts";
import { otherManagerPath } from "../ops/other-manager.ts";
import { remoteBaseFindings, remoteNetworkFinding } from "../ops/remote-doctor.ts";
import { serveTarget } from "../commands/remote-tailscale.ts";

const inventory = edition("remote").inventory as Inventory;
const debian: DetectedSystem = { id: "debian", system: "debian", name: "Debian", version: "13", arch: "x64", headless: true, publicIp: false, wsl: false, variant: "remote-headless" };

// SPECSFY: SPEC-0001 AC-004 US-002 FR-002 NFR-001
test("Remote admite Debian e Ubuntu, inclusive como convidados WSL", () => {
  expect(inventory.systems).toEqual(["debian", "ubuntu", "wsl"]);
  expect(editionRefusal("remote", debian, "linux")).toBeUndefined();
  expect(editionRefusal("remote", { ...debian, system: "wsl", wsl: true }, "linux")).toBeUndefined();
  expect(editionRefusal("remote", { ...debian, id: "arch" }, "linux")).toBeTruthy();
  expect(editionRefusal("remote", debian, "darwin")).toBeTruthy();
  expect(rootRefusal(["init"], true, "linux", "remote")).toBeUndefined();
  expect(rootRefusal(["install", "php"], true, "linux", "remote")).toBeTruthy();
});

// SPECSFY: SPEC-0017 AC-012 US-004 FR-004
test("doctor reconhece o gerenciador que o inventário escolheu para o SO", () => {
  const item = (id: string) => inventory.items.find(i => i.id === id)!;
  const native = (cmd: string) => "/usr/bin/" + cmd;
  expect(otherManagerPath(item("unzip"), "debian", native)).toBeUndefined();
  expect(otherManagerPath(item("tailscale"), "ubuntu", native)).toBeUndefined();
  expect(otherManagerPath(item("node"), "debian", native)).toBe("/usr/bin/node");
  expect(remoteBaseFindings(name => name === "mise" ? null : native(name))[0]?.level).toBe("fail");
  expect(remoteBaseFindings(native)[0]?.level).toBe("ok");
});

// SPECSFY: SPEC-0017 AC-009 US-003 FR-003
test("doctor distingue falta do daemon, autorização pendente e conexão", () => {
  expect(remoteNetworkFinding("", true).level).toBe("fail");
  expect(remoteNetworkFinding("", false).level).toBe("warn");
  expect(remoteNetworkFinding("NeedsLogin", true).fix).toContain("login");
  expect(remoteNetworkFinding("NeedsMachineAuth", true).text).toContain("aprovação");
  expect(remoteNetworkFinding("Running", true).level).toBe("ok");
});

// SPECSFY: SPEC-0017 AC-010 US-004 FR-004
test("o destino de Serve é um serviço HTTP local e a rota é validada", () => {
  expect(serveTarget("/app", "3000")).toEqual({ path: "/app", proxy: "http://127.0.0.1:3000" });
  expect(serveTarget("/app")).toEqual({ path: "/app" });
  expect(() => serveTarget("/../", 3000)).toThrow();
  for (const invalid of ["", "0", "65536", "http://example.org", "3e2"]) expect(() => serveTarget("/", invalid)).toThrow();
});
