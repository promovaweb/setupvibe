/**
 * Add a managed SSH machine manually (`/machines/new`, spec 0118, T058, AC-036).
 */
import { useRef, useState } from "react";
import { ArrowLeft, Plus, Server } from "lucide-react";
import { Link, useLocation } from "wouter";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { isValidAddress, isValidMachineName, isValidPort, isValidUser, parseTags } from "./model.ts";
import "./messages.ts";

export function MachineNewPage() {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const keysRes = useResource(() => api.machineKeys(), []);
  const completeKeys = (keysRes.data?.keys ?? []).filter((k) => !k.publicOnly && k.privatePath);

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [user, setUser] = useState("");
  const [port, setPort] = useState("22");
  const [keyPath, setKeyPath] = useState("");
  const [tags, setTags] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [ask, setAsk] = useState<OperationAsk>();

  const nameRef = useRef<HTMLInputElement>(null);
  const addressRef = useRef<HTMLInputElement>(null);
  const userRef = useRef<HTMLInputElement>(null);
  const portRef = useRef<HTMLInputElement>(null);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!isValidMachineName(name)) nextErrors.name = t("mach.form.nameErr");
    if (!isValidAddress(address)) nextErrors.address = t("mach.form.addressErr");
    if (!isValidUser(user)) nextErrors.user = t("mach.form.userErr");
    if (!isValidPort(port)) nextErrors.port = t("mach.form.portErr");

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      if (nextErrors.name) nameRef.current?.focus();
      else if (nextErrors.address) addressRef.current?.focus();
      else if (nextErrors.user) userRef.current?.focus();
      else if (nextErrors.port) portRef.current?.focus();
      return;
    }

    const cleanName = name.trim();
    const parsedTags = parseTags(tags);
    const options: Record<string, string | true> = {
      address: address.trim(),
      user: user.trim(),
    };
    if (port.trim() && port.trim() !== "22") options.port = port.trim();
    if (keyPath) options.key = keyPath;
    if (parsedTags.length > 0) options.tag = parsedTags.join("\n");

    setAsk({
      title: `${t("mach.add")} ${cleanName}`,
      request: { command: ["machines", "add"], args: [cleanName], options },
      done: t("mach.form.addDone"),
    });
  };

  return (
    <>
      <PageHeader
        title={t("mach.form.newTitle")}
        description={t("mach.form.newSub")}
        icon={Server}
        actions={
          <Button variant="outline" asChild>
            <Link href="/machines">
              <ArrowLeft size={16} aria-hidden="true" />
              {t("mach.backList")}
            </Link>
          </Button>
        }
      />

      <div style={enter(1)} className="enter-rise max-w-xl">
        <Panel aria-labelledby="sv-mach-new-form">
          <PanelHeader id="sv-mach-new-form" title={t("mach.form.newTitle")} icon={Plus} />
          <form onSubmit={submit} noValidate className="flex flex-col gap-4 p-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label={t("mach.form.name")} help={t("mach.form.nameHelp")} error={errors.name}>
                {(props) => (
                  <Input
                    {...props}
                    ref={nameRef}
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="web-1"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (errors.name) setErrors((prev) => ({ ...prev, name: "" }));
                    }}
                  />
                )}
              </Field>

              <Field label={t("mach.form.address")} help={t("mach.form.addressHelp")} error={errors.address}>
                {(props) => (
                  <Input
                    {...props}
                    ref={addressRef}
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="203.0.113.10"
                    value={address}
                    onChange={(e) => {
                      setAddress(e.target.value);
                      if (errors.address) setErrors((prev) => ({ ...prev, address: "" }));
                    }}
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
                    placeholder="deploy"
                    value={user}
                    onChange={(e) => {
                      setUser(e.target.value);
                      if (errors.user) setErrors((prev) => ({ ...prev, user: "" }));
                    }}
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
                    onChange={(e) => {
                      setPort(e.target.value);
                      if (errors.port) setErrors((prev) => ({ ...prev, port: "" }));
                    }}
                  />
                )}
              </Field>
            </div>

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

            <Field label={t("mach.form.tags")} help={t("mach.form.tagsHelp")}>
              {(props) => (
                <Input
                  {...props}
                  type="text"
                  autoComplete="off"
                  placeholder="prod, staycloud"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                />
              )}
            </Field>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <Button type="submit" variant="primary">
                <Plus size={16} aria-hidden="true" />
                {t("mach.save")}
              </Button>
              <Button type="button" variant="ghost" asChild>
                <Link href="/machines">{t("mach.cancel")}</Link>
              </Button>
            </div>
          </form>
        </Panel>
      </div>

      {ask ? (
        <OperationDialog
          ask={ask}
          onClose={(changed, view) => {
            setAsk(undefined);
            if (changed && view?.status === "succeeded") {
              navigate(`/machines/${encodeURIComponent(name.trim())}`);
            }
          }}
        />
      ) : null}
    </>
  );
}
