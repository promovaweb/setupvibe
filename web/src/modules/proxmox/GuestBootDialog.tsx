/**
 * Boot order of a VM (spec 0096, T032): its devices in one list, the ones in
 * the order first, each with the toggle that puts it in and the buttons that
 * move it. A device that enters goes to the end of the order and one that
 * leaves goes under it, so the list always reads as the order. The focus
 * follows the row that moved, and its new place is announced.
 */
import { useId, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, ListChecks, TriangleAlert } from "lucide-react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Switch } from "../../components/ui/switch.tsx";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxGuestDetail } from "../../lib/types.ts";
import { bootLabel, bootRequest, taskLines } from "./model.ts";
import { usePlannedForm } from "./usePlannedForm.ts";

interface GuestBootDialogProps {
  connection: string;
  guest: Pick<ProxmoxGuestDetail, "vmid" | "name" | "status" | "bootOrder" | "bootDevices">;
  onClose(changed: boolean): void;
}

type Control = "toggle" | "up" | "down";

export function GuestBootDialog({ connection, guest, onClose }: GuestBootDialogProps) {
  const { t } = useI18n();
  const formId = useId();
  const { vmid, name, bootDevices: devices = [] } = guest;
  const present = guest.bootOrder ?? [];
  // A device of the order that the VM no longer has stays out: the command refuses it.
  const [order, setOrder] = useState(() => present.filter((id) => devices.some((device) => device.id === id)));
  const [said, setSaid] = useState("");
  const { planned, setPlanned, leave, settle } = usePlannedForm<string[]>(onClose);
  const list = useRef<HTMLUListElement>(null);
  const moved = useRef<{ id: string; control: Control }>(undefined);
  const on = guest.status !== "stopped";
  const title = t("pve.bo.of", { name });

  // The row moves in the page, which drops its focus: it goes back to the same control or, at an end of the order, to the other one.
  useLayoutEffect(() => {
    const target = moved.current;
    moved.current = undefined;
    if (!target) return;
    const row = [...(list.current?.children ?? [])].find((entry) => (entry as HTMLElement).dataset.bootDevice === target.id);
    const controls = [target.control, ...(target.control === "up" ? ["down"] : target.control === "down" ? ["up"] : []), "toggle"];
    for (const control of controls) {
      const found = row?.querySelector<HTMLButtonElement>(`[data-boot-control="${control}"]`);
      if (found && !found.disabled) return found.focus();
    }
  }, [order]);

  const change = (id: string, control: Control, next: string[]) => {
    moved.current = { id, control };
    setOrder(next);
    setSaid(next.includes(id) ? t("pve.bo.at", { id, n: next.indexOf(id) + 1, m: next.length }) : t("pve.bo.out", { id }));
  };
  const swap = (id: string, control: "up" | "down") => {
    const at = order.indexOf(id);
    const to = control === "up" ? at - 1 : at + 1;
    const next = [...order];
    [next[at], next[to]] = [next[to]!, next[at]!];
    change(id, control, next);
  };

  const ask = useMemo<OperationAsk | undefined>(
    () =>
      planned && {
        title,
        request: bootRequest(connection, vmid, planned),
        warning: [...(on ? [t("pve.bo.nextStart")] : []), ...(planned.some((id) => devices.some((device) => device.id === id && device.kind === "disk")) ? [] : [t("pve.bo.noDisk")])].join(" ") || undefined,
        done: t("pve.bo.done"),
        summary: (view) => taskLines(view, t),
      },
    [planned, title, connection, vmid, on, devices, t],
  );
  if (ask) {
    return (
      <div className="contents wrap-anywhere">
        <OperationDialog ask={ask} onClose={settle} />
      </div>
    );
  }

  const same = order.join() === present.join();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!same && order.length) setPlanned(order);
  };
  const rows = [...order.map((id) => devices.find((device) => device.id === id)!), ...devices.filter((device) => !order.includes(device.id))];
  const noDisk = order.length > 0 && !rows.some((device) => device.kind === "disk" && order.includes(device.id));
  const warnings = [...(noDisk ? [t("pve.bo.noDisk")] : []), ...(on && devices.length ? [t("pve.bo.nextStart")] : [])];
  return (
    <Dialog
      title={title}
      onClose={leave}
      footer={
        <>
          <Button onClick={leave}>{t("op.cancel")}</Button>
          <Button type="submit" form={formId} variant="primary" disabled={same || !order.length}>
            <ListChecks size={16} aria-hidden="true" />
            {t("pve.update")}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-3">
        <p className="text-sm text-ink-2">{t(!devices.length ? "pve.bo.noDevices" : order.length ? "pve.bo.help" : present.length ? "pve.bo.pickOne" : "pve.bo.defaultNote")}</p>
        {devices.length ? (
          <ul ref={list} aria-label={t("pve.bo.devices")} className="flex flex-col rounded-md border border-rule">
            {rows.map((device) => {
              const at = order.indexOf(device.id);
              const included = at >= 0;
              return (
                <li key={device.id} data-boot-device={device.id} className="flex items-center gap-3 border-b border-rule px-3 py-2.5 last:border-b-0">
                  <span aria-hidden="true" className={cn("num flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold", included ? "bg-accent-soft text-ink" : "bg-well text-ink-2")}>
                    {included ? at + 1 : "—"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-mono text-sm font-medium">{device.id}</span>
                      <span className="text-sm text-ink-2">{t(`pve.bo.kind.${device.kind}`)}</span>
                    </p>
                    <p className="text-sm wrap-anywhere text-ink-2">{bootLabel(device, t)}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {(["up", "down"] as const).map((control) => {
                      const Icon = control === "up" ? ArrowUp : ArrowDown;
                      return (
                        <Button
                          key={control}
                          variant="ghost"
                          size="icon"
                          className="pointer-coarse:size-11"
                          data-boot-control={control}
                          title={t(`pve.bo.${control}Short`)}
                          aria-label={t(`pve.bo.${control}`, { id: device.id })}
                          disabled={!included || at === (control === "up" ? 0 : order.length - 1)}
                          onClick={() => swap(device.id, control)}
                        >
                          <Icon size={16} aria-hidden="true" />
                        </Button>
                      );
                    })}
                    <Switch
                      className="ml-2"
                      data-boot-control="toggle"
                      aria-label={t("pve.bo.include", { id: device.id })}
                      checked={included}
                      onCheckedChange={(next) => change(device.id, "toggle", next ? [...order, device.id] : order.filter((id) => id !== device.id))}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}
        <p role="status" className="sr-only">
          {said}
        </p>
        {warnings.map((warning) => (
          <Alert key={warning} variant="warning" role="note">
            <TriangleAlert aria-hidden="true" />
            <AlertDescription>{warning}</AlertDescription>
          </Alert>
        ))}
      </form>
    </Dialog>
  );
}
