/**
 * Passive import preview and selection page (`/machines/import/:source`,
 * spec 0118, T059, AC-037). With more than one Ansible project, environment
 * or Proxmox connection the page lists them, and each one opens in its own
 * path (`/machines/import/ansible/:project/:environment`).
 */
import { useState } from "react";
import { ArrowLeft, ChevronRight, Download, ListChecks, TriangleAlert } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { ImportPreview } from "../../components/machines/ImportPreview.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { decodeSegment } from "../../lib/url.ts";
import { isImportSource, useImportPreview } from "./model.ts";
import "./messages.ts";

export function MachinesImportSourcePage() {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const { source: rawSource, scope: rawScope, environment: rawEnvironment } = useParams<{ source: string; scope?: string; environment?: string }>();
  const source = decodeSegment(rawSource);
  const validSource = isImportSource(source) ? source : null;

  const scope = decodeSegment(rawScope) || undefined;
  const environment = decodeSegment(rawEnvironment) || undefined;

  const data = useImportPreview(validSource, scope, environment);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [addresses, setAddresses] = useState<Record<string, string>>({});
  const [ask, setAsk] = useState<OperationAsk>();

  const preview = data.preview;
  const candidates = preview?.candidates ?? [];
  const sourceLabel = validSource ? t(`mach.import.src.${validSource}`) : source;

  const applyImport = () => {
    if (!validSource || selected.size === 0) return;
    const picked = [...selected];
    const addrPairs = picked
      .filter((name) => addresses[name]?.trim())
      .map((name) => `${name}=${addresses[name]!.trim()}`);
    const options: Record<string, string | true> = {
      pick: picked.join(","),
      yes: true,
      ...(validSource === "ansible" && scope ? { project: scope } : {}),
      ...(validSource === "ansible" && environment ? { environment } : {}),
      ...(validSource === "proxmox" && scope ? { connection: scope } : {}),
    };
    if (addrPairs.length > 0) options.address = addrPairs.join("\n");

    setAsk({
      title: t("mach.import.sourceTitle", { source: sourceLabel }),
      request: { command: ["machines", "import"], args: [validSource], options },
      done: t("mach.import.done"),
    });
  };

  return (
    <>
      <PageHeader
        title={t("mach.import.sourceTitle", { source: sourceLabel })}
        description={t("mach.import.sourceSub")}
        icon={Download}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {preview?.available && candidates.length > 0 ? (
              <Button type="button" variant="primary" disabled={selected.size === 0} onClick={applyImport}>
                <Download size={16} aria-hidden="true" />
                {t("mach.import.apply")}
                {selected.size > 0 ? ` (${selected.size})` : ""}
              </Button>
            ) : null}
            <Button variant="outline" asChild>
              <Link href={scope ? `/machines/import/${encodeURIComponent(source)}` : "/machines/import"}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("mach.back")}
              </Link>
            </Button>
          </div>
        }
      />

      {!validSource ? (
        <EmptyNote
          className="max-w-none"
          icon={TriangleAlert}
          title={t("mach.import.unavailableTitle")}
          body={t("mach.import.error")}
        />
      ) : data.message ? (
        <EmptyNote className="max-w-none" icon={TriangleAlert} title={t("mach.import.unavailableTitle")} body={data.message} />
      ) : data.choices ? (
        <Panel aria-labelledby="sv-mach-import-choice" style={enter(1)} className="enter-rise">
          <PanelHeader id="sv-mach-import-choice" title={t(`mach.import.choose.${data.choices.kind}`)} icon={ListChecks} />
          <ul className="flex flex-col divide-y divide-rule">
            {data.choices.items.map((item) => (
              <li key={item.name} className="relative flex items-center justify-between gap-3 px-4 py-3 hover:bg-well">
                <Link href={item.href} className="font-mono text-sm font-medium text-ink after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-focus">
                  {item.name}
                </Link>
                <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-ink-2" />
              </li>
            ))}
          </ul>
        </Panel>
      ) : (
        <RegionState
          loading={data.loading}
          failed={data.failed}
          ready={Boolean(preview)}
          skeleton={<Skeleton className="h-48 w-full" />}
          error={t("mach.import.error")}
          onRetry={data.reload}
        >
          {preview && !preview.available ? (
            <EmptyNote
              className="max-w-none"
              icon={TriangleAlert}
              title={t("mach.import.unavailableTitle")}
              body={preview.reason ?? t("mach.import.error")}
            />
          ) : candidates.length === 0 ? (
            <EmptyNote
              className="max-w-none"
              icon={Download}
              title={t("mach.import.emptyTitle")}
              body={t("mach.import.emptyBody")}
            />
          ) : (
            <div style={enter(1)} className="enter-rise flex flex-col gap-4">
              {preview?.warnings && preview.warnings.length > 0 ? (
                <Alert variant="warning" role="status">
                  <AlertDescription className="flex flex-col gap-1">
                    {preview.warnings.map((w) => (
                      <span key={w}>{w}</span>
                    ))}
                  </AlertDescription>
                </Alert>
              ) : null}

              <ImportPreview
                title={sourceLabel}
                candidates={candidates}
                selected={selected}
                onSelectChange={setSelected}
                addresses={addresses}
                onAddressChange={(name, value) => setAddresses((prev) => ({ ...prev, [name]: value }))}
              />
            </div>
          )}
        </RegionState>
      )}

      {ask ? (
        <OperationDialog
          ask={ask}
          onClose={(changed, view) => {
            setAsk(undefined);
            if (changed && view?.status === "succeeded") navigate("/machines");
          }}
        />
      ) : null}
    </>
  );
}
