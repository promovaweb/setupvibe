/**
 * State shared by the screens: the session, the machine and its modules.
 *
 * The session comes from `GET /api/v1/auth/session`, which also says whether
 * the first run is still due. The machine (`/system`) and the modules
 * (`/modules`) load once the session exists. A lost session, from a 401 or
 * from the WebSocket close 4401, drops everything kept in memory, closes the
 * live connection and marks the session as expired for the login screen.
 *
 * Spec 0038: the version of the first `/system` of the session is the
 * version of this page (`loadedVersion`). The machine is read again when
 * the live connection comes back after a drop and every 120 s, so the
 * update banner notices a newer binary on disk and a restarted service.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, onUnauthorized } from "../lib/api.ts";
import { useI18n } from "../lib/i18n.tsx";
import { live } from "../lib/live.ts";
import { transition } from "../lib/motion.ts";
import { applyPalette, applyTheme, DEFAULT_PALETTE, initialPalette, initialTheme, isPaletteId, PALETTE_KEY, readStored, THEME_KEY, writeStored, type PaletteId, type Theme } from "../lib/theme.ts";
import { SYSTEM_REFRESH_MS } from "../lib/update.ts";
import type { ModuleEntry, SessionState, SystemInfo } from "../lib/types.ts";

/** Topics every screen needs; a screen holds its own (stats, docker) while it is open. */
export const LIVE_TOPICS = ["overview", "operations"] as const;

type Boot = "loading" | "error" | "ready";

interface AppState {
  boot: Boot;
  session?: SessionState;
  system?: SystemInfo;
  /** Version of the first `/system` of the session: the version of the interface of this page. */
  loadedVersion?: string;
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
  /** Active machine color theme (`data-palette`, independent of `theme`, spec 0055). */
  palette: PaletteId;
  setPalette(palette: PaletteId): void;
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
  const [loadedVersion, setLoadedVersion] = useState<string>();
  const [modules, setModules] = useState<ModuleEntry[]>([]);
  const [expired, setExpired] = useState(false);
  const [lostAt, setLostAt] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [theme, setThemeState] = useState<Theme>(() => initialTheme());
  const [palette, setPaletteState] = useState<PaletteId>(() => initialPalette());
  const authenticated = useRef(false);

  const forget = useCallback(() => {
    live.disconnect();
    authenticated.current = false;
    setSystem(undefined);
    setLoadedVersion(undefined);
    setModules([]);
  }, []);

  // The last answer about the session: a sign-in is the change from "no" to "yes", not the first reading of a signed-in browser.
  const signedIn = useRef<boolean | undefined>(undefined);

  const refresh = useCallback(async () => {
    try {
      const next = await api.session();
      const apply = () => {
        setSession(next);
        setBoot("ready");
        if (next.authenticated) {
          setExpired(false);
          setLostAt(undefined);
          setNotice(undefined);
        } else forget();
      };
      // From the entry screen to the Dashboard in one view transition, with the still version where motion is reduced (spec 0045, FR-012).
      if (signedIn.current === false && next.authenticated) transition(apply, "enter");
      else apply();
      signedIn.current = next.authenticated;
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

  useEffect(() => {
    applyPalette(palette);
  }, [palette]);

  const syncPalette = useCallback((next: PaletteId) => {
    applyPalette(next);
    if (next !== DEFAULT_PALETTE || readStored(PALETTE_KEY) !== undefined) {
      writeStored(PALETTE_KEY, next);
    }
    setPaletteState(next);
  }, []);

  const setPalette = useCallback((next: PaletteId) => {
    applyPalette(next);
    writeStored(PALETTE_KEY, next);
    setPaletteState(next);
  }, []);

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
        setLoadedVersion((current) => current ?? info.version);
        setModules(list);
        setMachineDefault(info.tui?.language);
        setThemeState(initialTheme(info.tui?.theme));
        if (isPaletteId(info.tui?.palette)) {
          syncPalette(info.tui.palette);
        }
      })
      .catch(() => undefined);
    return () => {
      stale = true;
    };
  }, [session?.authenticated, setMachineDefault, syncPalette]);

  // Spec 0038: read the machine again after a reconnection and every 120 s.
  useEffect(() => {
    if (!session?.authenticated) return;
    let stale = false;
    const reread = () => {
      void api
        .system()
        .then((info) => {
          if (stale) return;
          setSystem(info);
          if (isPaletteId(info.tui?.palette)) {
            syncPalette(info.tui.palette);
          }
        })
        .catch(() => undefined);
    };
    let last = live.getSnapshot().status;
    let seen = last === "connected";
    const unsubscribe = live.subscribe(() => {
      const status = live.getSnapshot().status;
      if (status === last) return;
      if (status === "connected") {
        if (seen) reread();
        seen = true;
      }
      last = status;
    });
    const timer = setInterval(reread, SYSTEM_REFRESH_MS);
    return () => {
      stale = true;
      unsubscribe();
      clearInterval(timer);
    };
  }, [session?.authenticated, syncPalette]);

  useEffect(
    () =>
      onUnauthorized(() => {
        if (!authenticated.current) return;
        setLostAt(`${location.pathname}${location.search}`);
        forget();
        setExpired(true);
        setSession((current) => (current ? { ...current, authenticated: false } : current));
      }),
    [forget],
  );

  const value = useMemo<AppState>(
    () => ({
      boot,
      session,
      system,
      loadedVersion,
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
      palette,
      setPalette,
      refresh,
      signOut: async () => {
        await api.logout().catch(() => undefined);
        forget();
        setExpired(false);
        setLostAt(undefined);
        setSession((current) => (current ? { ...current, authenticated: false } : current));
      },
      setAccess: (access) => setSession((current) => (current ? { ...current, ...access } : current)),
    }),
    [boot, session, system, loadedVersion, modules, expired, lostAt, notice, theme, palette, setPalette, refresh, forget],
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useApp(): AppState {
  const value = useContext(Context);
  if (!value) throw new Error("useApp needs the AppProvider.");
  return value;
}
