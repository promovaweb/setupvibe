/**
 * Removal with its own confirmation (spec 0034, FR-017): the button that
 * removes one thing (an item of the inventory, a container, an image, a
 * volume, a network, a virtual machine). It opens the plan with the warning
 * of the consequence, and nothing is removed before "Confirmar remoção".
 *
 * `removal()` builds the same request for a menu of actions, where the
 * trigger is a menu item instead of this button.
 */
import { Trash2 } from "lucide-react";
import { useState } from "react";
import type { OperationRequest } from "../../lib/types.ts";
import { Button } from "../ui/button.tsx";
import { OperationDialog, type OperationAsk } from "./OperationDialog.tsx";

/** The request of a removal: red confirmation, the alert role and the warning. */
export function removal(title: string, request: OperationRequest, warning: string, done?: string): OperationAsk {
  return { title, request, warning, destructive: true, done };
}

interface RemoveActionProps {
  label: string;
  ask: OperationAsk;
  disabled?: boolean;
  /** Called after a run was started and the dialog closed. */
  onDone(): void;
}

export function RemoveAction({ label, ask, disabled, onDone }: RemoveActionProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="danger" disabled={disabled} onClick={() => setOpen(true)}>
        <Trash2 size={16} aria-hidden="true" />
        {label}
      </Button>
      {open ? (
        <OperationDialog
          ask={{ ...ask, destructive: true }}
          onClose={(changed) => {
            setOpen(false);
            if (changed) onDone();
          }}
        />
      ) : null}
    </>
  );
}
