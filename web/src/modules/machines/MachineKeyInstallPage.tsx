/**
 * Dedicated page to install a local SSH public key on a machine
 * (`/machines/:name/keys/install`, spec 0118, T059, AC-037).
 */
import { useEffect, useState } from "react";
import { ArrowLeft, KeyRound, Server, ShieldAlert, TriangleAlert } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { useApp } from "../../app/state.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { CliCommandCard } from "../../components/tailscale/CliCommandCard.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Field, Select } from "../../components/ui/field.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { decodeSegment } from "../../lib/url.ts";
import { useMachineDetail } from "./model.ts";
import "./messages.ts";

export function MachineKeyInstallPage() {
  const { t } = useI18n();
  const { system } = useApp();
  const [, navigate] = useLocation();
  const { name: rawName } = useParams<{ name: string }>();
  const name = decodeSegment(rawName);
  const edition = system?.edition || "server";

  const detail = useMachineDetail(name);
  const keysRes = useResource(() => api.machineKeys(), []);
  const completeKeys = (keysRes.data?.keys ?? []).filter((k) => !k.publicOnly);
  const machine = detail.machine;
  const errKind = detail.errorKind;

  const [selectedKey, setSelectedKey] = useState("");
  const [ask, setAsk] = useState<OperationAsk>();

  useEffect(() => {
    if (!selectedKey && completeKeys[0]) setSelectedKey(completeKeys[0].publicPath);
  }, [selectedKey, completeKeys]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!machine || !selectedKey) return;
    setAsk({
      title: t("mach.keys.installTitle", { name: machine.name }),
      request: {
        command: ["machines", "keys", "install"],
        args: [machine.name],
        options: { key: selectedKey, yes: true },
      },
      done: t("mach.keys.installDone"),
    });
  };

  return (
    <>
      <PageHeader
        title={t("mach.keys.installTitle", { name })}
        description={t("mach.keys.installSub")}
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
          {completeKeys.length === 0 ? (
            <EmptyNote
              className="max-w-none"
              icon={KeyRound}
              title={t("mach.keys.installNoPairs")}
              body={t("mach.keys.emptyBody")}
              action={
                <Button variant="primary" asChild>
                  <Link href="/machines/keys/new">{t("mach.newKey")}</Link>
                </Button>
              }
            />
          ) : (
            <Panel aria-labelledby="sv-mach-key-install">
              <PanelHeader id="sv-mach-key-install" title={machine.name} icon={KeyRound} />
              <form onSubmit={submit} className="flex flex-col gap-4 p-4">
                <Field label={t("mach.keys.installChoose")}>
                  {(props) => (
                    <Select {...props} value={selectedKey} onChange={(e) => setSelectedKey(e.target.value)}>
                      {completeKeys.map((k) => (
                        <option key={k.name} value={k.publicPath}>
                          {k.name} ({k.type}) — {k.fingerprint}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>

                <div className="flex flex-wrap items-center gap-2">
                  <Button type="submit" variant="primary" disabled={!selectedKey}>
                    <KeyRound size={16} aria-hidden="true" />
                    {t("mach.installKey")}
                  </Button>
                  <Button type="button" variant="ghost" asChild>
                    <Link href={`/machines/${encodeURIComponent(machine.name)}`}>{t("mach.cancel")}</Link>
                  </Button>
                </div>
              </form>
            </Panel>
          )}

          <CliCommandCard
            title={t("mach.keys.installTerminalTitle")}
            description={t("mach.keys.installTerminalDesc")}
            command={`setupvibe ${edition} machines keys install ${machine.name} --key ${selectedKey || "~/.ssh/id_ed25519.pub"}`}
          />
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
