/**
 * Services view of the Tailscale module (spec 0049, US-001): what Serve
 * publishes on this machine, one row per address, with the detail of the
 * selected one and the action that stops publishing it. "Publicar serviço"
 * opens the form; both writes go through the operation dialog, which shows
 * the plan of `tailscale serve add|remove --dry-run` before anything runs.
 */
import { useMemo, useState } from "react";
import { Globe, Plus, Trash2 } from "lucide-react";
import { DataGrid, type GridColumn } from "../../components/data/DataGrid.tsx";
import { DetailPanel, Facts } from "../../components/data/DetailPanel.tsx";
import { SummaryStrip } from "../../components/data/SummaryStrip.tsx";
import type { OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { TailscaleData, TailscaleService } from "../../lib/types.ts";
import { useUrlState } from "../../lib/url.ts";

/** Stable id of a published address: protocol, port and path. */
export const serviceId = (s: TailscaleService) => `${s.scheme}:${s.port}${s.scheme === "tcp" ? "" : s.service ? `/svc:${s.service}` : s.path}`;

/** Options of `tailscale serve remove` for one address: the default port of the protocol needs no `--listen`. */
export function removeOptions(s: TailscaleService): Record<string, string | true> {
  if (s.scheme === "tcp") return { tcp: true, listen: String(s.port) };
  const standard = (s.scheme === "https" && s.port === 443) || (s.scheme === "http" && s.port === 80);
  return { path: s.path || "/", ...(s.scheme === "http" ? { http: true as const } : {}), ...(standard ? {} : { listen: String(s.port) }) };
}

/** The publish form: local port, path, protocol and port in the tailnet, each with its help. */
function PublishDialog({ onClose, onSubmit }: { onClose(): void; onSubmit(options: Record<string, string | true>, port: string): void }) {
  const { t } = useI18n();
  const [port, setPort] = useState("");
  const [path, setPath] = useState("");
  const [protocol, setProtocol] = useState<"https" | "http" | "tcp">("https");
  const [listen, setListen] = useState("");
  const [error, setError] = useState<{ port?: string; listen?: string }>({});
  const valid = (value: string) => /^\d{1,5}$/.test(value) && Number(value) >= 1 && Number(value) <= 65535;
  const submit = () => {
    const next = { port: valid(port) ? undefined : t("tsw.pub.portError"), listen: listen && !valid(listen) ? t("tsw.pub.portError") : protocol === "tcp" && !listen ? t("tsw.pub.tcpListen") : undefined };
    setError(next);
    if (next.port || next.listen) return;
    onSubmit(
      {
        port,
        ...(protocol !== "tcp" && path ? { path } : {}),
        ...(protocol === "http" ? { http: true as const } : protocol === "tcp" ? { tcp: true as const } : {}),
        ...(listen ? { listen } : {}),
      },
      port,
    );
  };
  return (
    <Dialog
      title={t("tsw.pub.title")}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>{t("op.cancel")}</Button>
          <Button variant="primary" onClick={submit}>
            <Plus size={16} aria-hidden="true" />
            {t("tsw.pub.submit")}
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Field label={t("tsw.pub.port")} help={t("tsw.pub.portHelp")} error={error.port}>
          {(props) => <Input {...props} inputMode="numeric" autoFocus value={port} onChange={(event) => setPort(event.target.value.trim())} />}
        </Field>
        <Field label={t("tsw.pub.path")} help={t("tsw.pub.pathHelp")}>
          {(props) => <Input {...props} placeholder="/" disabled={protocol === "tcp"} value={path} onChange={(event) => setPath(event.target.value.trim())} />}
        </Field>
        <Field label={t("tsw.pub.protocol")} help={t("tsw.pub.protocolHelp")}>
          {(props) => (
            <Select {...props} value={protocol} onChange={(event) => setProtocol(event.target.value as typeof protocol)}>
              <option value="https">HTTPS</option>
              <option value="http">HTTP</option>
              <option value="tcp">TCP</option>
            </Select>
          )}
        </Field>
        <Field label={t("tsw.pub.listen")} help={t("tsw.pub.listenHelp")} error={error.listen}>
          {(props) => <Input {...props} inputMode="numeric" value={listen} onChange={(event) => setListen(event.target.value.trim())} />}
        </Field>
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}

export function ServicesView({ status, onAsk }: { status: TailscaleData; onAsk(ask: OperationAsk): void }) {
  const { t } = useI18n();
  const url = useUrlState();
  const [publishing, setPublishing] = useState(false);
  const services = status.services ?? [];
  const open = services.find((s) => serviceId(s) === url.get("service"));
  const exposure = (s: TailscaleService) => (s.funnel ? t("tsw.svc.public") : t("tsw.svc.private"));
  const columns = useMemo<GridColumn<TailscaleService>[]>(
    () => [
      { id: "id", header: "ID", accessorFn: (s) => serviceId(s), cell: (cell) => <span className="font-mono text-sm">{serviceId(cell.row.original)}</span>, nowrap: true },
      { id: "url", header: t("tsw.svc.address"), accessorKey: "url", grow: true },
      { id: "target", header: t("ts.svc.target"), accessorKey: "target", wide: true, cell: (cell) => <span className="font-mono text-sm">{cell.row.original.target}</span> },
      { id: "scheme", header: t("ts.svc.protocol"), accessorFn: (s) => s.scheme.toUpperCase(), wide: true },
      { id: "funnel", header: "Funnel", accessorFn: (s) => exposure(s), cell: (cell) => <StatusBadge tone={cell.row.original.funnel ? "warn" : "off"}>{exposure(cell.row.original)}</StatusBadge> },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t],
  );
  const publish = () => setPublishing(true);
  const remove = (s: TailscaleService) =>
    onAsk({
      title: t("tsw.svc.removeTitle", { url: s.url }),
      destructive: true,
      ...(s.funnel ? { warning: t("tsw.fn.offWarning", { url: s.url }) } : {}),
      request: { command: ["tailscale", "serve", "remove"], args: [], options: removeOptions(s) },
      done: t("tsw.svc.removed"),
    });
  return (
    <>
      <SummaryStrip
        label={t("strip.label", { name: t("view.tailscale.services") })}
        style={enter(1)}
        className="enter-rise"
        figures={[
          { label: t("tsw.svc.published"), value: services.length, tone: services.length ? "ok" : undefined },
          { label: t("tsw.svc.onInternet"), value: services.filter((s) => s.funnel).length, tone: services.some((s) => s.funnel) ? "warn" : undefined },
          { label: "Funnel", value: status.funnel?.available ? t("tsw.fn.on") : t("tsw.fn.off") },
        ]}
      />
      <div className="flex justify-end" style={enter(2)}>
        <Button variant="primary" onClick={publish}>
          <Plus size={16} aria-hidden="true" />
          {t("tsw.pub.title")}
        </Button>
      </div>
      <div style={enter(2)} className="enter-rise flex flex-col gap-gutter lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1">
          {services.length ? (
            <DataGrid label={t("view.tailscale.services")} columns={columns} rows={services} rowId={serviceId} activeId={open ? serviceId(open) : undefined} href={(s) => url.href({ service: serviceId(s) })} link="url" />
          ) : (
            <EmptyNote
              icon={Globe}
              title={t("tsw.svc.empty")}
              body={t("tsw.svc.emptyBody")}
              action={
                <Button variant="primary" onClick={publish}>
                  <Plus size={16} aria-hidden="true" />
                  {t("tsw.pub.title")}
                </Button>
              }
            />
          )}
        </div>
        {open ? (
          <DetailPanel
            title={open.url}
            closeHref={url.href({ service: null })}
            closeLabel={t("detail.close")}
            footer={
              open.service ? undefined : (
                <Button variant="danger" onClick={() => remove(open)}>
                  <Trash2 size={16} aria-hidden="true" />
                  {t("tsw.svc.remove")}
                </Button>
              )
            }
          >
            <Facts
              rows={[
                [t("ts.svc.target"), <span className="font-mono text-sm break-all">{open.target}</span>],
                [t("ts.svc.protocol"), open.scheme.toUpperCase()],
                [t("ts.svc.port"), String(open.port)],
                [t("ts.svc.path"), open.scheme === "tcp" ? undefined : open.path],
                [t("ts.svc.service"), open.service],
                ["Funnel", exposure(open)],
              ]}
            />
          </DetailPanel>
        ) : null}
      </div>
      {publishing ? (
        <PublishDialog
          onClose={() => setPublishing(false)}
          onSubmit={(options, port) => {
            setPublishing(false);
            onAsk({ title: t("tsw.pub.askTitle", { port }), request: { command: ["tailscale", "serve", "add"], args: [], options }, done: t("tsw.pub.done") });
          }}
        />
      ) : null}
    </>
  );
}
