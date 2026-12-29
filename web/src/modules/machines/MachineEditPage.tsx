/**
 * Edit an existing managed SSH machine (`/machines/:name/edit`, spec 0118, T058, AC-036).
 */
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Pencil, Server, ShieldAlert, TriangleAlert } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { decodeSegment } from "../../lib/url.ts";
import { isValidAddress, isValidPort, isValidUser, parseTags, useMachineDetail } from "./model.ts";
import "./messages.ts";

export function MachineEditPage() {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const { name: rawName } = useParams<{ name: string }>();
  const name = decodeSegment(rawName);
  const data = useMachineDetail(name);
  const keysRes = useResource(() => api.machineKeys(), []);
  const completeKeys = (keysRes.data?.keys ?? []).filter((k) => !k.publicOnly && k.privatePath);
  const machine = data.machine;
  const errKind = data.errorKind;

  const [address, setAddress] = useState("");
  const [user, setUser] = useState("");
  const [port, setPort] = useState("22");
  const [keyPath, setKeyPath] = useState("");
  const [tags, setTags] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [ask, setAsk] = useState<OperationAsk>();

  const addressRef = useRef<HTMLInputElement>(null);
  const userRef = useRef<HTMLInputElement>(null);
  const portRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!machine) return;
    setAddress(machine.address);
    setUser(machine.user);
    setPort(String(machine.port));
    setKeyPath(machine.keyPath ?? "");
    setTags(machine.tags.join(", "));
  }, [machine]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!machine) return;
    const nextErrors: Record<string, string> = {};
    if (!isValidAddress(address)) nextErrors.address = t("mach.form.addressErr");
    if (!isValidUser(user)) nextErrors.user = t("mach.form.userErr");
    if (!isValidPort(port)) nextErrors.port = t("mach.form.portErr");
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      if (nextErrors.address) addressRef.current?.focus();
      else if (nextErrors.user) userRef.current?.focus();
      else if (nextErrors.port) portRef.current?.focus();
      return;
    }

    const options: Record<string, string | true> = {
      address: address.trim(),
      user: user.trim(),
      port: port.trim(),
    };
    if (keyPath && keyPath !== (machine.keyPath ?? "")) options.key = keyPath;
    const nextTags = parseTags(tags);
    const added = nextTags.filter((tag) => !machine.tags.includes(tag));
    const removed = machine.tags.filter((tag) => !nextTags.includes(tag));
    if (added.length > 0) options.tag = added.join("\n");
    if (removed.length > 0) options.untag = removed.join("\n");

    setAsk({
      title: t("mach.form.editTitle", { name: machine.name }),
      request: { command: ["machines", "edit"], args: [machine.name], options },
      done: t("mach.form.editDone"),
    });
  };

  return (
    <>
      <PageHeader
        title={t("mach.form.editTitle", { name })}
        description={t("mach.form.editSub")}
        icon={Pencil}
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
        <Skeleton className="h-56 max-w-xl" />
      ) : errKind === "forbidden" ? (
        <EmptyNote className="max-w-none" icon={ShieldAlert} title={t("mach.forbiddenTitle")} body={t("mach.forbiddenBody")} />
      ) : errKind === "unavailable" ? (
        <EmptyNote className="max-w-none" icon={TriangleAlert} title={t("mach.unavailableTitle")} body={t("mach.unavailableBody")} />
      ) : !machine ? (
        <EmptyNote className="max-w-none" icon={Server} title={t("mach.notFoundTitle")} body={t("mach.notFoundBody", { name })} />
      ) : (
        <div style={enter(1)} className="enter-rise max-w-xl">
          <Panel aria-labelledby="sv-mach-edit-form">
            <PanelHeader id="sv-mach-edit-form" title={machine.name} icon={Pencil} />
            <form onSubmit={submit} noValidate className="flex flex-col gap-4 p-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label={t("mach.form.address")} help={t("mach.form.addressHelp")} error={errors.address}>
                  {(props) => (
                    <Input
                      {...props}
                      ref={addressRef}
                      type="text"
                      autoComplete="off"
                      spellCheck={false}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                    />
                  )}
                </Field>

                <Field label={t("mach.form.user")} help={t("mach.form.userHelp")} error={errors.user}>
                  {(props) => (
                    <Input
                      {...props}
                      ref={userRef}
                      type="text"
                      autoComplete="off"
                      spellCheck={false}
                      value={user}
                      onChange={(e) => setUser(e.target.value)}
                    />
                  )}
                </Field>

                <Field label={t("mach.form.port")} help={t("mach.form.portHelp")} error={errors.port}>
                  {(props) => (
                    <Input
                      {...props}
                      ref={portRef}
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      value={port}
                      onChange={(e) => setPort(e.target.value)}
                    />
                  )}
                </Field>

                <Field label={t("mach.form.key")} help={t("mach.form.keyHelp")}>
                  {(props) => (
                    <Select {...props} value={keyPath} onChange={(e) => setKeyPath(e.target.value)}>
                      <option value="">{t("mach.form.keyNone")}</option>
                      {completeKeys.map((k) => (
                        <option key={k.name} value={k.privatePath!}>
                          {k.name} ({k.type})
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
              </div>

              <Field label={t("mach.form.tags")} help={t("mach.form.tagsHelp")}>
                {(props) => (
                  <Input
                    {...props}
                    type="text"
                    autoComplete="off"
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                  />
                )}
              </Field>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <Button type="submit" variant="primary">
                  <Pencil size={16} aria-hidden="true" />
                  {t("mach.save")}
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
