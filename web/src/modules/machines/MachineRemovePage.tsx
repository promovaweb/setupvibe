/**
 * Dedicated page to remove a managed SSH machine (`/machines/:name/remove`,
 * spec 0118, T058, AC-036).
 *
 * Requires typing the exact machine name and clearly explains that removing
 * from the list does not change the remote host or `known_hosts`.
 */
import { useState } from "react";
import { ArrowLeft, Server, ShieldAlert, Trash2, TriangleAlert } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Field, Input } from "../../components/ui/field.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { decodeSegment } from "../../lib/url.ts";
import { useMachineDetail } from "./model.ts";
import "./messages.ts";

export function MachineRemovePage() {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const { name: rawName } = useParams<{ name: string }>();
  const name = decodeSegment(rawName);
  const data = useMachineDetail(name);
  const [typed, setTyped] = useState("");
  const [ask, setAsk] = useState<OperationAsk>();

  const machine = data.machine;
  const errKind = data.errorKind;
  const matches = Boolean(machine && typed.trim() === machine.name);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!machine || !matches) return;
    setAsk({
      title: t("mach.remove.title", { name: machine.name }),
      destructive: true,
      request: {
        command: ["machines", "remove"],
        args: [machine.name],
        options: { "confirm-name": machine.name },
      },
      done: t("mach.remove.done"),
    });
  };

  return (
    <>
      <PageHeader
        title={t("mach.remove.title", { name })}
        description={t("mach.remove.sub")}
        icon={Trash2}
        actions={
          <Button variant="outline" asChild>
            <Link href={`/machines/${encodeURIComponent(name)}`}>
              <ArrowLeft size={16} aria-hidden="true" />
              {t("mach.back")}
            </Link>
          </Button>
        }
      />

      {data.loading ? (
        <Skeleton className="h-44 max-w-xl" />
      ) : errKind === "forbidden" ? (
        <EmptyNote className="max-w-none" icon={ShieldAlert} title={t("mach.forbiddenTitle")} body={t("mach.forbiddenBody")} />
      ) : errKind === "unavailable" ? (
        <EmptyNote className="max-w-none" icon={TriangleAlert} title={t("mach.unavailableTitle")} body={t("mach.unavailableBody")} />
      ) : !machine ? (
        <EmptyNote className="max-w-none" icon={Server} title={t("mach.notFoundTitle")} body={t("mach.notFoundBody", { name })} />
      ) : (
        <div style={enter(1)} className="enter-rise flex max-w-xl flex-col gap-4">
          <Alert variant="default" role="status">
            <AlertDescription>{t("mach.remove.notice")}</AlertDescription>
          </Alert>

          <Panel aria-labelledby="sv-mach-remove-panel">
            <PanelHeader id="sv-mach-remove-panel" title={machine.name} icon={Trash2} />
            <form onSubmit={submit} className="flex flex-col gap-4 p-4">
              <Field
                label={t("mach.remove.confirmLabel", { name: machine.name })}
                help={t("mach.remove.confirmHelp")}
              >
                {(props) => (
                  <Input
                    {...props}
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                  />
                )}
              </Field>

              <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" variant="danger" disabled={!matches}>
                  <Trash2 size={16} aria-hidden="true" />
                  {t("mach.remove")}
                </Button>
                <Button type="button" variant="ghost" asChild>
                  <Link href={`/machines/${encodeURIComponent(machine.name)}`}>{t("mach.cancel")}</Link>
                </Button>
              </div>
            </form>
          </Panel>
        </div>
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
