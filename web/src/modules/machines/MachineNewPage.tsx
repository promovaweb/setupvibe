/**
 * Add a managed SSH machine (`/machines/new`, spec 0118, T058; spec 0122,
 * FR-005 to FR-008, AC-006 to AC-008).
 *
 * The page reads the list (for the repeated name and address) and the local
 * keys, and hands both to `MachineForm`. Saving runs `machines add` through
 * the plan and the confirmation of `OperationDialog`; when it ends well the
 * screen goes on to confirm the identity of the new machine.
 */
import { useState } from "react";
import { ArrowLeft, Server } from "lucide-react";
import { Link, useLocation } from "wouter";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { PageHeader } from "../../components/shell/PageHeader.tsx";
import { Button } from "../../components/ui/button.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { MachineForm, type MachineFormValues } from "./MachineForm.tsx";
import { parseTags } from "./model.ts";
import "./messages.ts";

export function MachineNewPage() {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const keysRes = useResource(() => api.machineKeys(), []);
  const listRes = useResource(() => api.machines(), []);
  const [ask, setAsk] = useState<OperationAsk>();
  const [saved, setSaved] = useState("");

  const submit = (values: MachineFormValues) => {
    const name = values.name.trim();
    const tags = parseTags(values.tags);
    const options: Record<string, string | true> = { address: values.address.trim(), user: values.user.trim() };
    if (values.port.trim() && values.port.trim() !== "22") options.port = values.port.trim();
    if (values.keyPath) options.key = values.keyPath;
    if (tags.length > 0) options.tag = tags.join("\n");
    setSaved(name);
    setAsk({ title: `${t("mach.add")} ${name}`, request: { command: ["machines", "add"], args: [name], options }, done: t("mach.form.addDone") });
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

      <MachineForm mode="new" machines={listRes.data?.machines ?? []} keys={keysRes.data?.keys} cancelHref="/machines" onSubmit={submit} />

      {ask ? (
        <OperationDialog
          ask={ask}
          onClose={(changed, view) => {
            setAsk(undefined);
            // The next step of a machine just added is to confirm who it is (FR-008).
            if (changed && view?.status === "succeeded") navigate(`/machines/${encodeURIComponent(saved)}/trust`);
          }}
        />
      ) : null}
    </>
  );
}
