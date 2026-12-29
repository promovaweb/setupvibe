/**
 * Confirmation of shutting down the VM where SetupVibe runs (spec 0121): it
 * says the panel goes down and, once off, the machine only comes back from
 * the Proxmox panel, and it only lets the button act when the name is typed
 * in full. Alone, on the web, CLI and TUI; in a batch and over MCP the same
 * action is refused (the rule of the service, not of this dialog).
 */
import { useState } from "react";
import { Power } from "lucide-react";
import { Button } from "../../../components/ui/button.tsx";
import { Dialog } from "../../../components/ui/dialog.tsx";
import { Field } from "../../../components/ui/field.tsx";
import { Input } from "../../../components/ui/input.tsx";
import { useSimpleText } from "./messages.ts";
import type { SimpleGuest } from "./model.ts";

interface ShutdownThisMachineProps {
  guest: SimpleGuest;
  serverUrl: string;
  onCancel(): void;
  onConfirm(): void;
  busy?: boolean;
}

export function ShutdownThisMachine({ guest, serverUrl, onCancel, onConfirm, busy }: ShutdownThisMachineProps) {
  const { s } = useSimpleText();
  const [typed, setTyped] = useState("");
  const matches = typed.trim() === guest.name;
  return (
    <Dialog
      role="alertdialog"
      title={s("tm.confirmTitle", { name: guest.name })}
      onClose={onCancel}
      footer={
        <>
          <Button onClick={onCancel}>{s("cancel")}</Button>
          <Button variant="danger" disabled={!matches} busy={busy} onClick={onConfirm}>
            <Power size={16} aria-hidden="true" />
            {s("confirmShutdown")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-ink-2">{s("tm.confirmBody", { url: serverUrl })}</p>
        <Field label={s("tm.type", { name: guest.name })}>
          {(props) => <Input {...props} autoComplete="off" spellCheck={false} value={typed} onChange={(event) => setTyped(event.target.value)} className="font-mono" />}
        </Field>
      </div>
    </Dialog>
  );
}
