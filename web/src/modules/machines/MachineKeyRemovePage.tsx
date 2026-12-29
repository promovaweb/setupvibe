/**
 * Dedicated page to remove an SSH key from a machine (`/machines/:name/keys/remove`,
 * spec 0118, T059, AC-037).
 *
 * Requires typing the exact machine name and explains the live last-key guard
 * that refuses removing the only key that grants access.
 */
import { useEffect, useState } from "react";
import { ArrowLeft, KeyRound, Server, ShieldAlert, Trash2, TriangleAlert } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { decodeSegment } from "../../lib/url.ts";
import { useMachineDetail } from "./model.ts";
import "./messages.ts";

export function MachineKeyRemovePage() {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const { name: rawName } = useParams<{ name: string }>();
  const name = decodeSegment(rawName);

  const detail = useMachineDetail(name);
  const keysRes = useResource(() => api.machineKeys(), []);
  const keys = keysRes.data?.keys ?? [];
  const machine = detail.machine;
  const errKind = detail.errorKind;

  const [selectedKey, setSelectedKey] = useState("");
  const [typed, setTyped] = useState("");
  const [ask, setAsk] = useState<OperationAsk>();

  useEffect(() => {
    if (!selectedKey && keys[0]) setSelectedKey(keys[0].publicPath);
  }, [selectedKey, keys]);

  const matches = Boolean(machine && selectedKey && typed.trim() === machine.name);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!machine || !matches) return;
    setAsk({
      title: t("mach.keys.removeTitle", { name: machine.name }),
      destructive: true,
      request: {
        command: ["machines", "keys", "remove"],
        args: [machine.name],
        options: { key: selectedKey, "confirm-name": machine.name },
      },
      done: t("mach.keys.removeDone"),
    });
  };

  return (
    <>
      <PageHeader
        title={t("mach.keys.removeTitle", { name })}
        description={t("mach.keys.removeSub")}
        icon={KeyRound}
        actions={
          <Button variant="outline" asChild>
            <Link href={`/machines/${encodeURIComponent(name)}`}>
              <ArrowLeft size={16} aria-hidden="true" />
              {t("mach.back")}
            </Link>
          </Button>
        }
      />

      {detail.loading || keysRes.loading ? (
        <Skeleton className="h-44 max-w-xl" />
      ) : errKind === "forbidden" ? (
        <EmptyNote className="max-w-none" icon={ShieldAlert} title={t("mach.forbiddenTitle")} body={t("mach.forbiddenBody")} />
      ) : errKind === "unavailable" ? (
        <EmptyNote className="max-w-none" icon={TriangleAlert} title={t("mach.unavailableTitle")} body={t("mach.unavailableBody")} />
      ) : !machine ? (
        <EmptyNote className="max-w-none" icon={Server} title={t("mach.notFoundTitle")} body={t("mach.notFoundBody", { name })} />
      ) : (
        <div style={enter(1)} className="enter-rise flex max-w-xl flex-col gap-4">
          <Alert variant="warning" role="status">
            <AlertDescription>{t("mach.keys.removeGuard")}</AlertDescription>
          </Alert>

          <Panel aria-labelledby="sv-mach-key-remove">
            <PanelHeader id="sv-mach-key-remove" title={machine.name} icon={Trash2} />
            <form onSubmit={submit} className="flex flex-col gap-4 p-4">
              <Field label={t("mach.keys.removeChoose")}>
                {(props) => (
                  <Select {...props} value={selectedKey} onChange={(e) => setSelectedKey(e.target.value)}>
                    {keys.map((k) => (
                      <option key={k.name} value={k.publicPath}>
                        {k.name} ({k.type}) — {k.fingerprint}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>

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
                  {t("mach.removeKey")}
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
            if (changed && view?.status === "succeeded") navigate(`/machines/${encodeURIComponent(name)}`);
          }}
        />
      ) : null}
    </>
  );
}
