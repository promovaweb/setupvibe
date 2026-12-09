/**
 * Web update banner and About page "Upgrade now" flow (spec 0068, AC-010).
 */
import { afterEach, expect, test } from "bun:test";
import { fireEvent, mount, reset, waitFor, world } from "./harness.tsx";

afterEach(reset);

const INSTALL = "curl --proto '=https' --tlsv1.2 -fsSL https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh | sh";
const CHANGELOG = "https://github.com/promovaweb/setupvibe/blob/v2/CHANGELOG.md";

// SPECSFY: SPEC-0068 AC-010 US-003 FR-004 FR-005 NFR-003
test("AC-010: UpdateBanner and AboutPage show current and SEMVER versions and open OperationDialog for upgrade", async () => {
  const w = world({
    system: {
      version: "2.0.0-dev.80",
      update: {
        current: "2.0.0-dev.80",
        latest: "2.0.0-dev.90",
        updateAvailable: true,
        source: "network",
        changelog: CHANGELOG,
        installCommand: INSTALL,
        installed: null,
      },
    },
  });
  const ui = mount("/about", w);
  const banner = await ui.findByText("Nova versão 2.0.0-dev.90 disponível").then((node) => node.closest('[role="status"]') as HTMLElement);
  expect(banner.textContent).toContain("2.0.0-dev.80");
  expect(banner.textContent).toContain("2.0.0-dev.90");

  const upgradeBtn = [...banner.querySelectorAll("button")].find((b) => /Atualizar agora|Upgrade now/.test(b.textContent ?? ""));
  expect(upgradeBtn).toBeDefined();
  fireEvent.click(upgradeBtn!);

  await waitFor(() => {
    expect(w.calls.some((c) => c.path === "/api/v1/operations" && c.method === "POST")).toBe(true);
  });
  const opCall = w.calls.find((c) => c.path === "/api/v1/operations" && c.method === "POST");
  expect((opCall?.body as { command?: string[] })?.command).toEqual(["upgrade"]);
});
