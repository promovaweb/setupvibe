/**
 * A form whose send opens the plan of an operation (spec 0096): the plan takes
 * the place of the form, and the form comes back with its values when the plan
 * is cancelled or refused and when the run fails. A run that failed may have
 * changed something, so leaving the form then reads the data again.
 */
import { useRef, useState } from "react";
import type { OperationView } from "../../lib/types.ts";

export function usePlannedForm<T>(onClose: (changed: boolean) => void) {
  const [planned, setPlanned] = useState<T>();
  const ran = useRef(false);
  return {
    planned,
    setPlanned,
    /** Closes the form itself. */
    leave: () => onClose(ran.current),
    /** The end of the operation dialog. */
    settle: (changed: boolean, view?: OperationView) => {
      if (changed && view?.status === "succeeded") return onClose(true);
      ran.current ||= changed;
      setPlanned(undefined);
    },
  };
}
