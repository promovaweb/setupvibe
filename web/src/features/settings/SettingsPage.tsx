/**
 * Settings: four views, children of Settings in the sidebar (specs 0046 and
 * 0055). `/settings` is Access, the 6-digit PIN (spec 0039) and the two
 * access switches, with the anchors `#pin` and `#acessos`; `/settings/secrets`
 * holds the API key and the MCP address; `/settings/edition` the default
 * edition; `/settings/appearance` the machine color theme among eleven
 * palettes. Legacy anchors (`#segredos`, `#edicao`, `#aparencia`) redirect
 * with replace to their view. The page reads `GET /settings` once and every
 * section updates it in place.
 */
import { useEffect, useId, useLayoutEffect, type ReactNode } from "react";
import { useLocation } from "wouter";
import { viewIdOf } from "../../app/modules.ts";
import { KeyRound, KeySquare, Layers, Palette, ShieldCheck, type LucideIcon } from "lucide-react";
import { useApp } from "../../app/state.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { ErrorNote, HeaderIcon, Panel, PANEL_TITLE, Skeleton } from "../../components/ui/misc.tsx";
import { cn } from "../../lib/cn.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { decodeSegment } from "../../lib/url.ts";
import { isPaletteId } from "../../lib/theme.ts";
import type { SettingsView } from "../../lib/types.ts";
import { useResource } from "../dashboard/useResource.ts";
import { AccessToggles } from "./AccessToggles.tsx";
import { EditionCard } from "./EditionCard.tsx";
import { PalettePicker } from "./PalettePicker.tsx";
import { PinForm } from "./PinForm.tsx";
import { pinText } from "./pin-messages.ts";
import { SecretCard } from "./SecretCard.tsx";

/**
 * One setting of the page, as a row (spec 0045, FR-002): what it is on the
 * left, in a title and one line, and the control on the right, in a column
 * that does not stretch with the window. The row is the card, so a wide
 * screen has four rows of one shape instead of cards with an empty half.
 */
function Section({ anchor, title, about, icon, step, className, children }: { anchor: string; title: string; about: string; icon: LucideIcon; step: number; className?: string; children: ReactNode }) {
  const id = useId();
  return (
    <Panel data-setting="" id={anchor} aria-labelledby={id} style={enter(step)} className={cn("enter-rise grid scroll-mt-20 content-start gap-x-10 gap-y-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]", className)}>
      <div data-setting-aside="" className="flex min-w-0 flex-col gap-1">
        <div className="flex items-center gap-2">
          <HeaderIcon icon={icon} />
          <h2 id={id} data-panel-title="" className={PANEL_TITLE}>
            {title}
          </h2>
        </div>
        <p className="measure text-sm text-ink-2">{about}</p>
      </div>
      <div data-setting-body="" className="min-w-0">
        {children}
      </div>
    </Panel>
  );
}

export function SettingsPage() {
  const { t, language } = useI18n();
  const { system, setAccess, setPalette } = useApp();
  const settings = useResource<SettingsView>(api.settings, []);
  const data = settings.data;

  const update = (next: SettingsView) => {
    settings.set(next);
    setAccess({ apiEnabled: next.apiEnabled, dockerEnabled: next.dockerEnabled });
    if (isPaletteId(next.palette)) setPalette(next.palette);
  };

  const [path, navigate] = useLocation();
  const view = viewIdOf(path, "/settings");
  // Legacy anchors are dedicated views: replace the history entry with the view address.
  useLayoutEffect(() => {
    const anchor = location.hash.slice(1);
    if (path !== "/settings") return;
    if (anchor === "segredos") navigate("/settings/secrets", { replace: true });
    else if (anchor === "edicao") navigate("/settings/edition", { replace: true });
    else if (anchor === "aparencia") navigate("/settings/appearance", { replace: true });
  }, [path, navigate]);
  // Scroll to the section of the anchor once the sections exist.
  const ready = Boolean(data);
  useEffect(() => {
    if (ready && location.hash) document.getElementById(decodeSegment(location.hash.slice(1)))?.scrollIntoView?.();
  }, [ready]);

  return (
    <>
      <PageHeader title={t("nav.settings")} description={t("settings.sub")} />
      {!data ? (
        settings.failed ? (
          <ErrorNote message={t("settings.loadError")} retryLabel={t("app.retry")} onRetry={settings.reload} />
        ) : (
          // The shape of the page: four rows, each with its title on the left and its control on the right.
          <div aria-busy="true" className="skeleton-wait grid gap-gutter">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} data-skeleton-cell="" className="grid gap-x-10 gap-y-4 rounded-lg border border-rule bg-raised p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                <div className="flex flex-col gap-2">
                  <Skeleton className="h-5 w-32" />
                  <Skeleton className="h-4 w-48 max-w-full" />
                </div>
                <Skeleton className="h-20 w-full max-w-[26.25rem]" />
              </div>
            ))}
          </div>
        )
      ) : (
        // One view at a time (spec 0046): each setting a row, its title on the left and its control on the right.
        <div data-layout="fluid" className="grid gap-gutter">
          {view === "secrets" ? (
            <Section anchor="segredos" title={t("settings.secrets")} about={t("settings.about.secrets")} icon={KeySquare} step={1} className="lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]">
              <div className="grid gap-x-10 gap-y-8 2xl:grid-cols-2">
                <SecretCard
                  kind="key"
                  info={data.apiKey}
                  blocked={data.apiEnabled ? undefined : t("secret.apiOff")}
                  generate={async () => {
                    const created = await api.createApiKey();
                    return { value: created.key, info: { exists: true, prefix: created.prefix, createdAt: created.createdAt } };
                  }}
                  revoke={api.revokeApiKey}
                  onChange={(apiKey) => settings.set({ ...data, apiKey })}
                />
                <SecretCard
                  kind="url"
                  info={data.mcpUrl ?? { exists: false }}
                  generate={async () => {
                    const created = await api.createMcpUrl();
                    return { value: created.url, info: { exists: true, prefix: created.prefix, createdAt: created.createdAt } };
                  }}
                  revoke={api.revokeMcpUrl}
                  onChange={(mcpUrl) => settings.set({ ...data, mcpUrl })}
                />
              </div>
            </Section>
          ) : view === "edition" ? (
            <Section anchor="edicao" title={t("edition.title")} about={t("settings.about.edition")} icon={Layers} step={1}>
              {system ? <EditionCard serviceEdition={system.edition} defaultEdition={system.default_edition} /> : <Skeleton className="h-24" />}
            </Section>
          ) : view === "appearance" ? (
            <Section anchor="aparencia" title={t("settings.appearance")} about={t("settings.about.appearance")} icon={Palette} step={1} className="lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]">
              <PalettePicker settings={data} onChange={update} />
            </Section>
          ) : (
            <>
              <Section anchor="pin" title={pinText(language, "title")} about={t("settings.about.pin")} icon={KeyRound} step={1}>
                <PinForm />
              </Section>
              <Section anchor="acessos" title={t("settings.access")} about={t("settings.about.access")} icon={ShieldCheck} step={2}>
                <div className="max-w-[42rem]">
                  <AccessToggles settings={data} onChange={update} />
                </div>
              </Section>
            </>
          )}
        </div>
      )}
    </>
  );
}
