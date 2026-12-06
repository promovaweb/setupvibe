/**
 * State shared by the screens: the session, the machine and its modules.
 *
 * The session comes from `GET /api/v1/auth/session`, which also says whether
 * the first run is still due. The machine (`/system`) and the modules
 * (`/modules`) load once the session exists. A lost session, from a 401 or
 * from the WebSocket close 4401, drops everything kept in memory, closes the
 * live connection and marks the session as expired for the login screen.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, onUnauthorized } from "../lib/api.ts";
import { useI18n } from "../lib/i18n.tsx";
import { live } from "../lib/live.ts";
import { applyTheme, initialTheme, THEME_KEY, writeStored, type Theme } from "../lib/theme.ts";
import type { ModuleEntry, SessionState, SystemInfo } from "../lib/types.ts";

/** Topics every screen needs; a screen holds its own (stats, docker) while it is open. */
export const LIVE_TOPICS = ["overview", "operations"] as const;

type Boot = "loading" | "error" | "ready";

interface AppState {
  boot: Boot;
  session?: SessionState;
  system?: SystemInfo;
  modules: ModuleEntry[];
  /** True after a session ended by itself, until the next sign-in. */
  expired: boolean;
  /** Path the person was on when the session ended. */
  lostAt?: string;
  /** Message key the login screen shows once, such as the account created in another tab. */
  notice?: string;
  setNotice(key: string | undefined): void;
  theme: Theme;
  setTheme(theme: Theme): void;
  /** Reads the session again: after the first run, a sign-in or a retry. */
  refresh(): Promise<void>;
  /** Ends the session on the service and in the page. */
  signOut(): Promise<void>;
  /** Mirrors a change of the access switches without a reload. */
  setAccess(access: { apiEnabled: boolean; dockerEnabled: boolean }): void;
}

const Context = createContext<AppState | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const { setMachineDefault } = useI18n();
  const [boot, setBoot] = useState<Boot>("loading");
  const [session, setSession] = useState<SessionState>();
  const [system, setSystem] = useState<SystemInfo>();
  const [modules, setModules] = useState<ModuleEntry[]>([]);
  const [expired, setExpired] = useState(false);
  const [lostAt, setLostAt] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [theme, setThemeState] = useState<Theme>(() => initialTheme());
  const authenticated = useRef(false);

  const forget = useCallback(() => {
    live.disconnect();
    authenticated.current = false;
    setSystem(undefined);
    setModules([]);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const next = await api.session();
      setSession(next);
      setBoot("ready");
      if (next.authenticated) {
        setExpired(false);
        setLostAt(undefined);
        setNotice(undefined);
      } else forget();
    } catch {
      setBoot("error");
    }
  }, [forget]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  // The machine and its modules, once per session.
  useEffect(() => {
    if (!session?.authenticated || authenticated.current) return;
    authenticated.current = true;
    let stale = false;
    live.connect(LIVE_TOPICS);
    void Promise.all([api.system(), api.modules()])
      .then(([info, list]) => {
        if (stale) return;
        setSystem(info);
        setModules(list);
        setMachineDefault(info.tui?.language);
        setThemeState(initialTheme(info.tui?.theme));
      })
      .catch(() => undefined);
    return () => {
      stale = true;
    };
  }, [session?.authenticated, setMachineDefault]);

  useEffect(
    () =>
      onUnauthorized(() => {
        if (!authenticated.current) return;
        setLostAt(`${location.pathname}${location.search}`);
        forget();
        setExpired(true);
        setSession((current) => (current ? { ...current, authenticated: false, username: undefined } : current));
      }),
    [forget],
  );

  const value = useMemo<AppState>(
    () => ({
      boot,
      session,
      system,
      modules,
      expired,
      lostAt,
      notice,
      setNotice,
      theme,
      setTheme: (next) => {
        writeStored(THEME_KEY, next);
        setThemeState(next);
      },
      refresh,
      signOut: async () => {
        await api.logout().catch(() => undefined);
        forget();
        setExpired(false);
        setLostAt(undefined);
        setSession((current) => (current ? { ...current, authenticated: false, username: undefined } : current));
      },
      setAccess: (access) => setSession((current) => (current ? { ...current, ...access } : current)),
    }),
    [boot, session, system, modules, expired, lostAt, notice, theme, refresh, forget],
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useApp(): AppState {
  const value = useContext(Context);
  if (!value) throw new Error("useApp needs the AppProvider.");
  return value;
}
