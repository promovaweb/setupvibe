import { describe, expect, test } from "bun:test";
import development from "../../linux/inventory.json";
import type { Inventory } from "../inventory.ts";
import { planInstall, renderUnit, servicePath } from "../service/systemd.ts";
import { setupvibeFindings } from "../ops/maintenance.ts";
import { reconcileSelectionStatus, type SelectedItem } from "../ops/inventory-ops.ts";

describe("SPEC-0064 systemd PATH, service Doctor message and selection.json sync (#74, #75)", () => {
  // SPECSFY: SPEC-0064 AC-001 US-001 FR-001 NFR-001
  test("servicePath returns deduplicated PATH with ~/.local/bin and mise shims before system directories", () => {
    const path = servicePath("/home/sandro");
    const parts = path.split(":");
    expect(parts[0]).toBe("/home/sandro/.local/bin");
    expect(parts[1]).toBe("/home/sandro/.local/share/mise/shims");
    expect(parts).toContain("/usr/local/bin");
    expect(parts).toContain("/usr/bin");
    expect(new Set(parts).size).toBe(parts.length);
  });

  // SPECSFY: SPEC-0064 AC-002 US-001 FR-001 NFR-001
  test("renderUnit and planInstall include Environment=PATH for both regular user and server root", () => {
    const userPath = servicePath("/home/sandro");
    const unit = renderUnit({ user: "sandro", home: "/home/sandro", execStart: "/home/sandro/.local/bin/setupvibe remote service run" });
    expect(unit).toContain(`Environment=PATH=${userPath}`);

    const rootPlan = planInstall({
      edition: "server",
      user: "root",
      home: "/root",
      execStart: "/usr/local/bin/setupvibe server service run",
    });
    expect(rootPlan.unit.content).toContain("Environment=PATH=/root/.local/bin:/root/.local/share/mise/shims:");
  });

  // SPECSFY: SPEC-0064 AC-003 US-001 FR-001 NFR-001
  test("renderUnit writes only Environment=PATH and never leaks process.env or secrets into systemd unit", () => {
    const unit = renderUnit({ user: "sandro", home: "/home/sandro", execStart: "/home/sandro/.local/bin/setupvibe remote service run" });
    const envLines = unit.split("\n").filter((l) => l.startsWith("Environment="));
    expect(envLines).toHaveLength(1);
    expect(envLines[0]).toStartWith("Environment=PATH=");
    expect(unit).not.toMatch(/TOKEN|SECRET|PASSWORD|API_KEY/i);
  });

  // SPECSFY: SPEC-0064 AC-004 US-001 FR-002 NFR-001
  test("Doctor emits service-specific PATH warning and service install fix when inService is true", () => {
    const finding = setupvibeFindings({
      inventory: development as Inventory,
      supported: undefined,
      init: { done: true, at: "2026-12-09", version: "2.0.0-dev.77", system: "debian", prerequisites: [] },
      selection: [],
      rcHasBlock: true,
      home: "/home/sandro",
      path: "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin",
      exists: () => true,
      inService: true,
    }).find((f) => f.id === "path");

    expect(finding?.text).toContain("service");
    expect(finding?.fix).toBe("setupvibe service install --yes");
    expect(finding?.fix).not.toContain("exec $SHELL -l");
  });

  // SPECSFY: SPEC-0064 AC-005 US-001 FR-002 NFR-001
  test("Doctor preserves interactive shell PATH warning when inService is false or omitted", () => {
    const finding = setupvibeFindings({
      inventory: development as Inventory,
      supported: undefined,
      init: { done: true, at: "2026-12-09", version: "2.0.0-dev.77", system: "debian", prerequisites: [] },
      selection: [],
      rcHasBlock: true,
      home: "/home/sandro",
      path: "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin",
      exists: () => true,
      inService: false,
    }).find((f) => f.id === "path");

    expect(finding?.text).toContain("this shell");
    expect(finding?.fix).toContain("exec $SHELL -l");
  });

  // SPECSFY: SPEC-0064 AC-006 US-001 FR-002 NFR-001
  test("Doctor omits PATH warning when ~/.local/bin is present in PATH inside service", () => {
    const finding = setupvibeFindings({
      inventory: development as Inventory,
      supported: undefined,
      init: { done: true, at: "2026-12-09", version: "2.0.0-dev.77", system: "debian", prerequisites: [] },
      selection: [],
      rcHasBlock: true,
      home: "/home/sandro",
      path: servicePath("/home/sandro"),
      exists: () => true,
      inService: true,
    }).find((f) => f.id === "path");

    expect(finding).toBeUndefined();
  });

  // SPECSFY: SPEC-0064 AC-007 US-002 FR-003 NFR-001
  test("reconcileSelectionStatus updates fail to ok while preserving version, adopted and timestamp", () => {
    const current: SelectedItem[] = [
      { id: "ansible", version: "14.6.0", status: "fail", at: "2026-12-07T10:00:00Z" },
      { id: "rustscan", version: "2.4.1", status: "fail", adopted: true, at: "2026-12-07T10:00:00Z" },
      { id: "node", version: "24.13.0", status: "ok", at: "2026-12-07T10:00:00Z" },
    ];

    const res = reconcileSelectionStatus(current, [
      { id: "rustscan", status: "ok" },
      { id: "node", status: "ok" },
    ]);
    expect(res.changed).toBe(true);
    expect(res.items.find((i) => i.id === "rustscan")).toEqual({
      id: "rustscan",
      version: "2.4.1",
      status: "ok",
      adopted: true,
      at: "2026-12-07T10:00:00Z",
    });
    expect(res.items.find((i) => i.id === "ansible")?.status).toBe("fail");
  });

  // SPECSFY: SPEC-0064 AC-008 US-002 FR-003 NFR-001
  test("reconcileSelectionStatus also records ok to fail and is idempotent when status matches", () => {
    const current: SelectedItem[] = [
      { id: "rustscan", version: "2.4.1", status: "ok", at: "2026-12-07T10:00:00Z" },
    ];
    const same = reconcileSelectionStatus(current, [{ id: "rustscan", status: "ok" }]);
    expect(same.changed).toBe(false);

    const regressed = reconcileSelectionStatus(current, [{ id: "rustscan", status: "fail" }]);
    expect(regressed.changed).toBe(true);
    expect(regressed.items[0]?.status).toBe("fail");
  });

  // SPECSFY: SPEC-0064 AC-009 US-002 FR-003 NFR-001
  test("Doctor stops listing reconciled items as failing or suggesting --force", () => {
    const before: SelectedItem[] = [
      { id: "rustscan", version: "2.4.1", status: "fail", at: "2026-12-07T10:00:00Z" },
    ];
    const after = reconcileSelectionStatus(before, [{ id: "rustscan", status: "ok" }]).items;

    const finding = setupvibeFindings({
      inventory: development as Inventory,
      supported: undefined,
      init: { done: true, at: "2026-12-09", version: "2.0.0-dev.77", system: "debian", prerequisites: [] },
      selection: after,
      rcHasBlock: true,
      home: "/home/sandro",
      path: servicePath("/home/sandro"),
      exists: () => true,
      inService: true,
    }).find((f) => f.id === "items");

    expect(finding?.level).toBe("ok");
    expect(finding?.fix).toBeUndefined();
  });
});
