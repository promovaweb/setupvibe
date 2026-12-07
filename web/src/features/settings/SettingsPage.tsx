/**
 * Settings (`/settings`): the 6-digit PIN (spec 0039), the two access
 * switches, the two secrets and the default edition, each in its own section
 * with an anchor (`#pin`, `#acessos`, `#segredos`, `#edicao`). The page reads
 * `GET /settings` once and every section updates it in place.
 */
import { useEffect, useId, type ReactNode } from "react";
import { useApp } from "../../app/state.tsx";
import { PageHeader } from "../../components/shell/PageHeader.tsx";
import { ErrorNote, Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { SettingsView } from "../../lib/types.ts";
import { useResource } from "../dashboard/useResource.ts";
import { AccessToggles } from "./AccessToggles.tsx";
import { EditionCard } from "./EditionCard.tsx";
import { PinForm } from "./PinForm.tsx";
import { pinText } from "./pin-messages.ts";
import { SecretCard } from "./SecretCard.tsx";

function Section({ anchor, title, children }: { anchor: string; title: string; children: ReactNode }) {
  const id = useId();
  return (
    <Panel id={anchor} aria-labelledby={id} className="scroll-mt-20">
      <PanelHeader id={id} title={title} />
      <div className="p-4">{children}</div>
    </Panel>
  );
}

export function SettingsPage() {
  const { t, language } = useI18n();
  const { system, setAccess } = useApp();
  const settings = useResource<SettingsView>(api.settings, []);
  const data = settings.data;

  const update = (next: SettingsView) => {
    settings.set(next);
    setAccess({ apiEnabled: next.apiEnabled, dockerEnabled: next.dockerEnabled });
  };

  // Scroll to the section of the anchor once the sections exist.
  const ready = Boolean(data);
  useEffect(() => {
    if (ready && location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView?.();
  }, [ready]);

  return (
    <>
      <PageHeader title={t("nav.settings")} description={t("settings.sub")} />
      {!data ? (
        settings.failed ? (
          <ErrorNote message={t("settings.loadError")} retryLabel={t("app.retry")} onRetry={settings.reload} />
        ) : (
          <div aria-busy="true" className="flex flex-col gap-6">
            {Array.from({ length: 3 }, (_, index) => (
              <Skeleton key={index} className="h-40" />
            ))}
          </div>
        )
      ) : (
        <div className="flex max-w-3xl flex-col gap-6">
          <Section anchor="pin" title={pinText(language, "title")}>
            <PinForm />
          </Section>
          <Section anchor="acessos" title={t("settings.access")}>
            <AccessToggles settings={data} onChange={update} />
          </Section>
          <Section anchor="segredos" title={t("settings.secrets")}>
            <div className="flex flex-col divide-y divide-rule">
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
          <Section anchor="edicao" title={t("edition.title")}>
            {system ? <EditionCard serviceEdition={system.edition} defaultEdition={system.default_edition} /> : <Skeleton className="h-24" />}
          </Section>
        </div>
      )}
    </>
  );
}
