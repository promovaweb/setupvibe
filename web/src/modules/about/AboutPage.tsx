/**
 * About of the web (spec 0034, US-006): what the About screen of the TUI
 * says. The binary (name, version, edition, pending updates, host and
 * language), the project (author, license, site, repository), the credits
 * and the standards the binary follows. Project and credits come from
 * about.gen.json, written by scripts/build-web.ts from the manifest; the
 * texts follow the language chosen in the top bar.
 */
import { useState } from "react";
import { ArrowUpCircle, BookOpenCheck, Box, FolderGit2, HeartHandshake } from "lucide-react";
import { useApp } from "../../app/state.tsx";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import about from "../../i18n/about.gen.json";
import { conceptIcon } from "../../lib/icons.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";

const STANDARDS = [
  ["about.std.interface", "api", ["about.std.opencli", "about.std.mcp", "about.std.exit"]],
  ["about.std.data", "volumes", ["about.std.settings", "about.std.credentials", "about.std.key"]],
] as const;

const External = ({ href }: { href: string }) => (
  <a href={href} target="_blank" rel="noreferrer" className="break-all text-accent">
    {href.replace(/^https:\/\//, "")}
  </a>
);

export function AboutPage() {
  const { t, language } = useI18n();
  const { system, refresh } = useApp();
  const [ask, setAsk] = useState<OperationAsk>();
  // The count of outdated items is the one the Dashboard shows; without it the row says nothing.
  const overview = useResource(api.overview, []);
  const state = system?.update;
  const update = !state ? undefined : state.updateAvailable && state.latest ? `${t("home.updateAvailable", { version: state.latest })} (v${state.current} → v${state.latest})` : state.source === "offline" || state.source === "unknown" ? t("home.updateOffline") : t("home.updateCurrent");
  const outdated = Number(overview.data?.cards.flatMap((card) => card.summary).find((fact) => fact.label === "summary.outdated")?.value ?? 0);
  return (
    <>
      <PageHeader title={t("tab.about")} description={t("about.description")} />
      {/* Twelve columns, two cards per line with one height (spec 0045, FR-002): no CSS columns, which left each card with its own height. */}
      <div data-layout="fluid" className="grid gap-gutter xl:grid-cols-12">
        <Panel aria-labelledby="sv-about-binary" style={enter(1)} className="enter-rise xl:col-span-7">
          <PanelHeader id="sv-about-binary" title={t("about.binary")} icon={Box}>
            <div className="flex items-center gap-2">
              {state?.updateAvailable && state.latest ? (
                <Button
                  variant="primary"
                  size="md"
                  onClick={() =>
                    setAsk({
                      title: t("upd.upgradeTitle", { version: state.latest! }),
                      request: { command: ["upgrade"], args: [] },
                      done: t("upd.upgradeDone", { version: state.latest! }),
                    })
                  }
                >
                  <ArrowUpCircle size={15} aria-hidden="true" />
                  {t("upd.upgradeNow")}
                </Button>
              ) : null}
              {state ? <StatusBadge tone={state.updateAvailable ? "warn" : state.source === "offline" || state.source === "unknown" ? "off" : "ok"}>{t(state.updateAvailable ? "side.update" : state.source === "offline" || state.source === "unknown" ? "side.unchecked" : "side.current")}</StatusBadge> : null}
            </div>
          </PanelHeader>
          <div className="p-4">
            <Facts
              rows={[
                [t("about.executable"), <span className="font-mono break-all">{system?.binary?.executable ?? about.name}</span>],
                [t("about.c.version"), system ? <span className="num">{system.version}</span> : undefined],
                [t("about.c.edition"), system?.edition],
                [t("about.c.update"), [update, overview.data ? (outdated ? t("home.itemsOutdated", { n: outdated }) : t("about.c.current")) : undefined].filter(Boolean).join(", ") || undefined],
                [t("about.runtime"), system?.binary?.runtime],
                [t("about.platform"), system?.binary?.platform],
                [t("about.data"), system?.binary ? <span className="font-mono text-sm break-all">{system.binary.data_dir}</span> : undefined],
                [t("about.system"), system ? [system.os, system.hostname].filter(Boolean).join(", ") : undefined],
                [t("about.c.language"), language === "pt-BR" ? "português" : "English"],
              ]}
            />
          </div>
        </Panel>
        <Panel aria-labelledby="sv-about-project" style={enter(2)} className="enter-rise xl:col-span-5">
          <PanelHeader id="sv-about-project" title={t("about.project")} icon={FolderGit2} />
          <div className="p-4">
            <Facts
              stack
              short
              rows={[
                [t("about.author"), about.author],
                [t("about.license"), about.license],
                [t("about.site"), <External href={about.site} />],
                [t("about.repository"), <External href={about.repository} />],
              ]}
            />
          </div>
        </Panel>
        <Panel aria-labelledby="sv-about-credits" style={enter(3)} className="enter-rise xl:col-span-7">
          <PanelHeader id="sv-about-credits" title={t("about.credits")} icon={HeartHandshake} />
          <ul className="grid gap-x-8 gap-y-3 p-4 sm:grid-cols-2 3xl:grid-cols-3">
            {about.credits.map((credit) => (
              <li key={credit.name} className="flex min-w-0 flex-col">
                <a href={credit.url} target="_blank" rel="noreferrer" className="font-medium text-accent">
                  {credit.name}
                </a>
                <span className="text-sm text-ink-2">{credit.role}</span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel aria-labelledby="sv-about-standards" style={enter(4)} className="enter-rise xl:col-span-5">
          <PanelHeader id="sv-about-standards" title={t("about.standards")} icon={BookOpenCheck} />
          <div className="grid gap-4 p-4 sm:grid-cols-2">
            {STANDARDS.map(([title, concept, lines]) => {
              const Icon = conceptIcon(concept);
              return (
                <div key={title} className="flex flex-col gap-1">
                  <p className="flex items-center gap-1.5 text-sm font-medium text-ink-2">
                    <Icon size={14} aria-hidden="true" className="shrink-0 text-muted" />
                    {t(title)}
                  </p>
                  <ul className="flex flex-col gap-1">
                    {lines.map((line) => (
                      <li key={line}>{t(line)}</li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>
      {ask ? (
        <OperationDialog
          ask={ask}
          onClose={(changed) => {
            setAsk(undefined);
            if (changed) void refresh();
          }}
        />
      ) : null}
    </>
  );
}
