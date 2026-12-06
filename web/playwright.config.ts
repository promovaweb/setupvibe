/**
 * Settings of the browser journeys of the web (specs 0033 and 0034).
 *
 * The journeys use the `playwright` library of the project, without the
 * `@playwright/test` runner: `bun run web/e2e/run.ts` builds the web, starts
 * the REAL service in the foreground (`service run`) on a free port, with
 * HOME and TMPDIR in an isolated folder, runs each `*.e2e.ts` file in order
 * and puts the empty web manifest back.
 *
 * Nothing is installed, removed or updated on the machine: a journey that
 * reaches a plan cancels it, and the only confirmed run is `doctor --fix`,
 * whose effects stay inside the isolated HOME.
 */
import { userInfo } from "node:os";
import { join } from "node:path";
export const config = {
  /** Port of the service; `SV_E2E_PORT` picks another free one. */
  port: Number(process.env.SV_E2E_PORT ?? 7481),
  host: "127.0.0.1",
  /** Edition the service runs as. */
  edition: "linux",
  /**
   * HOME and TMPDIR of the service and of the commands the journeys run: a
   * new folder per run, because the first-run journey needs a service
   * without an account. `SV_E2E_HOME` names another empty folder.
   */
  home: process.env.SV_E2E_HOME ?? `${process.env.SV_E2E_BASE ?? join(userInfo().homedir, ".cache", "sv-web")}/e2e-${Date.now()}`,
  /** Where the captures go. */
  captures: new URL("./e2e/captures/", import.meta.url).pathname,
  viewports: {
    desktop: { width: 1440, height: 900 },
    phone: { width: 390, height: 844 },
  },
  account: { username: "jornada", password: "uma-senha-longa-de-jornada-42" },
  /** Longest wait for one step, in milliseconds. */
  timeout: 15_000,
} as const;

export type Viewport = keyof typeof config.viewports;
