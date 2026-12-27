/**
 * Log of the system of a node (spec 0106, T029). The lines come masked by the
 * service, live only in this component and are gone with the tab. Nothing reads
 * them by itself: the person asks, and who scrolled up to read stays there.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CircleAlert, RefreshCw } from "lucide-react";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { useUrlState } from "../../lib/url.ts";
import { NodeRegion, useNodeResource, type NodePart } from "./NodeRegion.tsx";

const COUNTS = ["100", "500", "1000", "5000"];
const PERIODS = ["15m", "1h", "6h", "1d", "7d"];
const SERVICE = /^[\w@.-]{1,128}$/;
/** How long the name of the service rests before it is read. */
const TYPING_MS = 500;

export function NodeLog({ connection, node, load }: NodePart) {
  const { t } = useI18n();
  const url = useUrlState();
  const lines = COUNTS.find((count) => count === url.get("lines")) ?? "100";
  const since = PERIODS.find((period) => period === url.get("since")) ?? "";
  const asked = url.get("service") ?? "";
  const service = SERVICE.test(asked) ? asked : "";
  const [typed, setTyped] = useState(asked);
  const wrong = typed.trim() !== "" && !SERVICE.test(typed.trim());
  const resource = useNodeResource(() => load(connection, node, "log", { lines, ...(since ? { since } : {}), ...(service ? { service } : {}) }), [connection, node, lines, since, service]);

  const latest = useRef(url.set);
  latest.current = url.set;
  useEffect(() => {
    if (wrong || typed.trim() === service) return;
    const timer = setTimeout(() => latest.current({ service: typed.trim() || null }, { replace: true }), TYPING_MS);
    return () => clearTimeout(timer);
  }, [typed, wrong, service]);

  const box = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const log = resource.data?.log;
  // The newest line is the last one: a new reading shows it, unless the person is reading above.
  useLayoutEffect(() => {
    if (box.current && atEnd.current) box.current.scrollTop = box.current.scrollHeight;
  }, [log]);
  const partial = log?.note?.match(/^Only the last (\d+) lines of the node were searched for (\S+)\./);

  return (
    <Panel aria-labelledby="sv-nd-log" className="h-auto min-w-0">
      <PanelHeader id="sv-nd-log" title={t("pve.nd.tab.log")} icon={conceptIcon("logs")}>
        <Button busy={resource.loading && log !== undefined} onClick={resource.reload}>
          {resource.loading && log ? null : <RefreshCw size={16} aria-hidden="true" />}
          {t("pve.nd.refreshLog")}
        </Button>
      </PanelHeader>
      <div className="flex flex-col gap-3 p-4">
        <div className="grid gap-x-4 gap-y-3 sm:grid-cols-3 xl:max-w-4xl">
          <Field label={t("pve.nd.service")} help={t("pve.nd.serviceHelp")} error={wrong ? t("pve.nd.e.service") : undefined} className="min-w-0">
            {(tie) => <Input {...tie} autoComplete="off" autoCapitalize="none" spellCheck={false} className="font-mono" value={typed} onChange={(event) => setTyped(event.target.value)} />}
          </Field>
          <Field label={t("pve.nd.since")} className="min-w-0">
            {(tie) => (
              <Select {...tie} value={since} onChange={(event) => url.set({ since: event.target.value || null }, { replace: true })}>
                <option value="">{t("pve.nd.since.all")}</option>
                {PERIODS.map((period) => (
                  <option key={period} value={period}>
                    {t(`pve.nd.since.${period}`)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={t("pve.nd.lines")} className="min-w-0">
            {(tie) => (
              <Select {...tie} value={lines} onChange={(event) => url.set({ lines: event.target.value === "100" ? null : event.target.value }, { replace: true })}>
                {COUNTS.map((count) => (
                  <option key={count} value={count}>
                    {count}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <NodeRegion node={node} resource={resource} need="Sys.Syslog" rows={10}>
          {({ log: { lines: shown, truncated } }) => (
            <div className="flex flex-col gap-3">
              {partial || truncated ? (
                <p className="flex items-start gap-2 text-sm text-ink-2">
                  <CircleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                  {partial ? t("pve.nd.logPartial", { n: partial[1]!, name: partial[2]! }) : t("pve.nd.truncated")}
                </p>
              ) : null}
              {shown.length ? (
                <div
                  ref={box}
                  role="log"
                  aria-live="off"
                  aria-label={t("pve.nd.logOf", { name: node })}
                  tabIndex={0}
                  onScroll={({ currentTarget: el }) => {
                    atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
                  }}
                  className="max-h-[60vh] min-h-48 overflow-auto rounded-md border border-rule bg-well p-3 font-mono text-xs leading-5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
                >
                  {shown.map((line, index) => (
                    <div key={index} className="whitespace-pre-wrap wrap-anywhere">
                      {line}
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyNote framed={false} icon={conceptIcon("logs")} title={t("pve.nd.logEmpty")} body={t("pve.nd.logEmptyBody")} />
              )}
            </div>
          )}
        </NodeRegion>
      </div>
    </Panel>
  );
}
