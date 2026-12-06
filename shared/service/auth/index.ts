/**
 * Authentication of the SetupVibe service (spec 0030).
 *
 * `installAuth()` registers the setup, session and settings routes on the
 * router, installs the guard with `setAuthGuard`, hands
 * `dockerAccessEnabled` to the collector with `setDockerAccess`, generates
 * the setup code when there is no account and shows it once on the terminal
 * (the log only records `setup_pending`), and prunes expired sessions, old
 * attempts and old events on each collector cycle. `startService` calls it.
 *
 * Contract for specs 0031, 0032 and 0033:
 * - `apiEnabled()` and `dockerAccessEnabled()` read the permissions of the
 *   running service (false before the account exists);
 * - `currentPrincipal(request)` returns `{ kind: "session", username }` or
 *   `{ kind: "key" }` for a valid credential, or undefined;
 * - routes registered with auth `session-or-key` accept the API key, and get
 *   403 `api_disabled` while the API is off; the handler finds the
 *   principal in `ctx.principal`;
 * - the table `credentials` keeps `kind = 'mcp_url'` for spec 0032.
 */
import type { Database } from "bun:sqlite";
import { setDockerAccess, onCycle } from "../collector.ts";
import { insertEvents } from "../db.ts";
import type { ServiceLog } from "../log.ts";
import type { Router } from "../router.ts";
import { DEFAULT_DOCKER_SOCKET } from "../sources/docker.ts";
import { createAuthGuard, resolveKey, resolveSession, type AuthRuntime, type DockerProbeResult } from "./guard.ts";
import { PASSWORD_PARAMS, type PasswordParams } from "./passwords.ts";
import { registerSessionRoutes } from "./routes-session.ts";
import { probeDockerSocket, registerSettingsRoutes, socketAccess } from "./routes-settings.ts";
import { registerSetupRoutes } from "./routes-setup.ts";
import { accountExists, getPermissions, getSetting, pruneAuth, setSetting } from "./store.ts";
import { formatSetupCode, newSetupCode } from "./tokens.ts";
import type { Principal } from "./types.ts";

export type { Principal, SettingsView, SessionView, SessionState } from "./types.ts";
export { SESSION_COOKIE } from "./guard.ts";

export interface InstallAuthOptions {
  router: Router;
  db: Database;
  log?: ServiceLog;
  /** Clock in milliseconds; Date.now by default. */
  now?: () => number;
  /** argon2id cost; production values by default, smaller in tests. */
  passwordParams?: PasswordParams;
  /** Writes the setup code line on the terminal; stdout by default. */
  announce?: (line: string) => void;
  /** Docker socket checked when the access is turned on. */
  dockerSocket?: string;
  /** Replaces the socket check that connects (tests). */
  dockerProbe?: (socket: string) => Promise<DockerProbeResult>;
}

export interface AuthHandle {
  /** Setup code shown at this start, formatted, or undefined when the account exists. */
  setupCode?: string;
  /** Removes the guard, the Docker access function and the clean-up subscription. */
  dispose(): void;
}

let runtime: AuthRuntime | undefined;

/**
 * Installs authentication on the router of a service.
 *
 * Routes already registered on the router are kept, so a second start in
 * the same process (the process router) does not fail.
 */
export function installAuth(options: InstallAuthOptions): AuthHandle {
  const state: AuthRuntime = {
    db: options.db,
    now: options.now ?? Date.now,
    passwordParams: options.passwordParams ?? PASSWORD_PARAMS,
    log: options.log,
    dockerSocket: options.dockerSocket ?? DEFAULT_DOCKER_SOCKET,
    dockerProbe: options.dockerProbe ?? probeDockerSocket,
    dockerAccess: socketAccess,
  };
  runtime = state;
  const router = options.router;
  if (!router.has("GET", "/api/v1/setup")) registerSetupRoutes(router, routesRuntime);
  if (!router.has("POST", "/api/v1/auth/login")) registerSessionRoutes(router, routesRuntime);
  if (!router.has("GET", "/api/v1/settings")) registerSettingsRoutes(router, routesRuntime);
  router.setAuthGuard(createAuthGuard(routesRuntime));
  setDockerAccess(dockerAccessEnabled);

  let setupCode: string | undefined;
  if (!accountExists(state.db)) {
    let code = getSetting(state.db, "setup.code");
    if (!code) {
      code = newSetupCode();
      setSetting(state.db, "setup.code", code, new Date(state.now()));
    }
    setupCode = formatSetupCode(code);
    (options.announce ?? ((line: string) => process.stdout.write(`${line}\n`)))(
      `SetupVibe setup code: ${setupCode}  (open the web interface and type it to create the account)`,
    );
    state.log?.write({ event: "auth", source: "auth", name: "setup_pending", message: "No account yet: the setup code is shown on the terminal of the machine." });
  }

  const unsubscribe = onCycle(() => {
    try {
      pruneAuth(state.db, Math.floor(state.now() / 1000));
    } catch (error) {
      const message = `Authentication clean-up failed: ${error instanceof Error ? error.message : String(error)}`;
      try {
        insertEvents(state.db, [{ ts: Math.floor(state.now() / 1000), source: "database", status: "error", message }]);
      } catch {
        // The database itself is failing; the collector reports it.
      }
      state.log?.write({ event: "error", source: "database", message });
    }
  });

  return {
    ...(setupCode ? { setupCode } : {}),
    dispose() {
      unsubscribe();
      if (runtime === state) {
        runtime = undefined;
        setDockerAccess(() => false);
      }
      router.setAuthGuard(undefined);
    },
  };
}

/**
 * Routes registered once keep pointing here, so a restart in the same
 * process uses the database and clock of the current start.
 */
const routesRuntime: AuthRuntime = {
  get db() {
    return current().db;
  },
  now: () => current().now(),
  get passwordParams() {
    return current().passwordParams;
  },
  get log() {
    return runtime?.log;
  },
  get dockerSocket() {
    return current().dockerSocket;
  },
  dockerProbe: (socket) => current().dockerProbe(socket),
  dockerAccess: (socket) => current().dockerAccess(socket),
};

function current(): AuthRuntime {
  if (!runtime) throw new Error("Authentication is not installed on this service.");
  return runtime;
}

/** True when the API accepts the key: the account exists and the API is on. */
export function apiEnabled(): boolean {
  if (!runtime) return false;
  try {
    return getPermissions(runtime.db).apiEnabled;
  } catch {
    return false;
  }
}

/** True when the service may open the Docker socket: the account exists and the access is on. */
export function dockerAccessEnabled(): boolean {
  if (!runtime) return false;
  try {
    return getPermissions(runtime.db).dockerEnabled;
  } catch {
    return false;
  }
}

/**
 * Principal of a request, without renewing the session: a valid session or
 * a valid API key with the API on. Undefined otherwise.
 */
export function currentPrincipal(request: Request): { kind: "session"; username: string } | { kind: "key" } | undefined {
  if (!runtime || !accountExists(runtime.db)) return undefined;
  const authorization = request.headers.get("authorization");
  if (authorization !== null) return resolveKey(runtime, authorization) && getPermissions(runtime.db).apiEnabled ? { kind: "key" } : undefined;
  const session = resolveSession(runtime, request, false);
  return "principal" in session ? { kind: "session", username: (session.principal as Extract<Principal, { kind: "session" }>).username } : undefined;
}
