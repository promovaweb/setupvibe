/**
 * Runner of the browser journeys: `bun run web/e2e/run.ts [name ...]`.
 *
 * Builds the web, starts the real service on the port of
 * web/playwright.config.ts (refusing a busy port), runs the journeys in
 * order and puts the empty web manifest back. With names, runs only those
 * journeys; `first-run` and `settings` always run, because the others need
 * the account and the accesses they create. Exit code 1 when a check fails.
 */
import { existsSync } from "node:fs";
import { buildWeb, restoreManifest } from "../../scripts/build-web.ts";
import { config } from "../playwright.config.ts";
import { journey, openBrowser, startService, type Check, type Journey } from "./harness.ts";
import { installE2eTailscale } from "./fake-tailscale.ts";

// "migration" plants a SetupVibe 1 in the isolated HOME and migrates it, so it runs last (spec 0048).
// "tailscale" (spec 0049) runs the writes of the Tailscale module against the fake client of fake-tailscale.ts.
// "api" (spec 0050) opens the API screen, runs GET /api/v1/system with "Try it out" and watches every request of the browser.
// "bundles" (specs 0051, 0058) plants sample data in the isolated HOME and checks the Kits tab and kit detail page of the Inventory; its confirmed run is answered in the browser.
// "item-drawer" (spec 0052) plants sample data and checks the drawer of an item in three states, sizes and themes; the install is planned and cancelled.
// "ansible-run" (spec 0110) runs playbooks on localhost in the isolated HOME, follows one through a reload, cancels another and reads the history; without Ansible its checks are pending.
// "ansible-tools" (spec 0113) installs a role, checks and corrects a project and creates a playbook in the isolated HOME; it needs the network for the role.
// "guide" takes the captures of the user guide that no feature journey takes (dashboard, configuracoes, inventario); run it after "bundles" for the sample data.
const ORDER = ["first-run", "dashboard", "settings", "modules", "a11y", "a11y-modules", "visual", "visual-modules", "layout", "tailscale", "api", "bundles", "item-drawer", "ansible-run", "ansible-tools", "guide", "migration"] as const;
const REQUIRED = ["first-run", "settings"];

const wanted = process.argv.slice(2);
const names = ORDER.filter((name) => wanted.length === 0 || wanted.includes(name) || REQUIRED.includes(name));

if (existsSync(`${config.home}/.setupvibe`)) {
  console.error(`The folder ${config.home} already holds a SetupVibe state. Point SV_E2E_HOME at an empty folder: the first-run journey needs a service without an account.`);
  process.exit(2);
}
try {
  await fetch(`http://${config.host}:${config.port}/`);
  console.error(`Port ${config.port} is busy. Pick a free one with SV_E2E_PORT.`);
  process.exit(2);
} catch {
  // free
}

const checks: Check[] = [];
const state: Journey["state"] = {};
await buildWeb();
let service: Awaited<ReturnType<typeof startService>> | undefined;
let browser: Awaited<ReturnType<typeof openBrowser>> | undefined;
// Spec 0049: with the tailscale journey, the service and its commands find the fake client first in PATH.
const fakeTailscale = names.includes("tailscale") ? installE2eTailscale() : undefined;
try {
  service = await startService();
  browser = await openBrowser();
  for (const name of names) {
    console.log(`\n${name}`);
    const run = (await import(`./${name}.e2e.ts`)).default as (journey: Journey) => Promise<void>;
    await run(journey(browser, checks, name, state));
  }
} finally {
  await browser?.close();
  await service?.stop();
  await restoreManifest();
  fakeTailscale?.restore();
}

const failed = checks.filter((check) => !check.ok);
const pending = checks.filter((check) => check.pending);
console.log(`\n${checks.length - failed.length - pending.length} pass, ${pending.length} pending, ${failed.length} fail`);
process.exit(failed.length ? 1 : 0);
