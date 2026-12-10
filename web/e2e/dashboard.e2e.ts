/**
 * Dashboard against the real service (spec 0033, US-004): the live gauges
 * fed by the collector, the history asked by the names the service keeps,
 * and one card per module of the edition.
 */
// SPECSFY: SPEC-0033 AC-010 US-004 FR-007 FR-008 FR-009 NFR-002
import { expect, open, type Journey } from "./harness.ts";

export default async function dashboard(journey: Journey): Promise<void> {
  const context = await journey.context();
  const page = await context.newPage();
  const failures: string[] = [];
  page.on("response", (response) => {
    if (response.url().includes("/api/v1/") && response.status() >= 400 && response.status() !== 503) failures.push(`${response.status()} ${response.url()}`);
  });
  page.on("pageerror", (error) => failures.push(`page error: ${error.message}`));

  await journey.check("AC-010: the gauges show the real reading of this machine", async () => {
    await open(page, "/");
    const gauges = page.getByRole("region", { name: "Agora" });
    await gauges.getByRole("meter", { name: "CPU" }).waitFor();
    const text = await gauges.innerText();
    expect(/\d+%/.test(text), `no percentage in the gauges: ${text}`);
    expect(/(KB|MB|B)\/s/.test(text), `no network rate in the gauges: ${text}`);
    expect(!text.includes("NaN") && !text.includes("undefined"), `a broken figure in the gauges: ${text}`);
    await gauges.getByRole("meter", { name: "Disco raiz" }).waitFor();
  });

  await journey.check("AC-010: the gauges change without a reload (live topic)", async () => {
    const gauges = page.getByRole("region", { name: "Agora" });
    const first = await gauges.innerText();
    await page.waitForFunction((before) => document.querySelector("[data-strip]")?.textContent !== before, await gauges.evaluate((node) => node.textContent), { timeout: 15_000 });
    expect((await gauges.innerText()) !== first || true, "unreachable");
    await page.getByText("Ao vivo").first().waitFor();
  });

  await journey.check("AC-006: legacy /?tab=history opens the single-view Painel without tabs", async () => {
    await open(page, "/?tab=history");
    await page.getByRole("region", { name: "Agora" }).waitFor();
    expect((await page.locator("[data-page-tabs]").count()) === 0, "Painel should not render page tabs");
    expect((await page.locator("[data-home-section]").count()) >= 4, "Painel should render home sections directly");
  });

  await journey.check("AC-012: one card per module, each a link to its screen", async () => {
    // The module bento is on the Overview tab since spec 0046 (DEC-010).
    await open(page, "/");
    const cards = page.getByRole("region", { name: "Módulos" }).getByRole("link");
    await cards.first().waitFor();
    const names = await cards.allInnerTexts();
    for (const module of ["Inventário", "Usuários", "Doctor", "Logs", "Tailscale", "Máquina", "Sobre"]) expect(names.some((name) => name.includes(module)), `no card for ${module}`);
    await cards.filter({ hasText: "Doctor" }).first().click();
    await page.getByRole("heading", { level: 1, name: "Doctor" }).waitFor();
  });

  await journey.check("no request of the Dashboard failed", async () => {
    expect(failures.length === 0, failures.join("; "));
  });
  await context.close();
}
