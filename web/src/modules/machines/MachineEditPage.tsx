/**
 * Edit an existing managed SSH machine (`/machines/:name/edit`, spec 0118,
 * T058; spec 0122, FR-005, AC-008).
 *
 * The same `MachineForm` as the sign-up, with the name read only. Saving runs
 * `machines edit` with only the fields that changed tags, through the plan
 * and the confirmation; when it ends well the screen goes back to the machine.
 */
import { useState } from "react";
import { ArrowLeft, Pencil, Server, ShieldAlert, TriangleAlert } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { PageHeader } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { decodeSegment } from "../../lib/url.ts";
import { MachineForm, type MachineFormValues } from "./MachineForm.tsx";
import { parseTags, useMachineDetail } from "./model.ts";
import "./messages.ts";

export function MachineEditPage() {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const { name: rawName } = useParams<{ name: string }>();
  const name = decodeSegment(rawName);
  const data = useMachineDetail(name);
  const keysRes = useResource(() => api.machineKeys(), []);
  const listRes = useResource(() => api.machines(), []);
  const machine = data.machine;
  const errKind = data.errorKind;
  const [ask, setAsk] = useState<OperationAsk>();

  const submit = (values: MachineFormValues) => {
    if (!machine) return;
    const options: Record<string, string | true> = { address: values.address.trim(), user: values.user.trim(), port: values.port.trim() };
    if (values.keyPath && values.keyPath !== (machine.keyPath ?? "")) options.key = values.keyPath;
    const nextTags = parseTags(values.tags);
    const added = nextTags.filter((tag) => !machine.tags.includes(tag));
    const removed = machine.tags.filter((tag) => !nextTags.includes(tag));
    if (added.length > 0) options.tag = added.join("\n");
    if (removed.length > 0) options.untag = removed.join("\n");
    setAsk({ title: t("mach.form.editTitle", { name: machine.name }), request: { command: ["machines", "edit"], args: [machine.name], options }, done: t("mach.form.editDone") });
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

      {data.loading && !machine ? (
        <div aria-hidden="true" className="grid grid-cols-1 gap-gutter lg:grid-cols-[minmax(0,1fr)_minmax(18rem,26rem)]">
          <Skeleton className="h-96 w-full" />
          <Skeleton className="hidden h-96 w-full lg:block" />
        </div>
      ) : errKind === "forbidden" ? (
        <EmptyNote className="max-w-none" icon={ShieldAlert} title={t("mach.forbiddenTitle")} body={t("mach.forbiddenBody")} />
      ) : errKind === "unavailable" ? (
        <EmptyNote className="max-w-none" icon={TriangleAlert} title={t("mach.unavailableTitle")} body={t("mach.unavailableBody")} />
      ) : !machine ? (
        <EmptyNote className="max-w-none" icon={Server} title={t("mach.notFoundTitle")} body={t("mach.notFoundBody", { name })} />
      ) : (
        <MachineForm
          key={machine.name}
          mode="edit"
          initial={{ name: machine.name, address: machine.address, user: machine.user, port: String(machine.port), keyPath: machine.keyPath ?? "", tags: machine.tags.join(", ") }}
          machines={listRes.data?.machines ?? []}
          keys={keysRes.data?.keys}
          cancelHref={`/machines/${encodeURIComponent(machine.name)}`}
          onSubmit={submit}
        />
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
