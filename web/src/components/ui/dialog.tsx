/**
 * Dialog, AlertDialog and Sheet, in the shape of the shadcn/ui primitives, on
 * the native `<dialog>` opened with `showModal()`: the browser traps the
 * focus and makes the page behind inert. The dialog is unmounted when it
 * closes, so the browser has nothing to return the focus from: the component
 * remembers the control that opened it and gives the focus back. Nothing is injected into the page, which the
 * `style-src 'self'` policy of the service would refuse.
 *
 * A dialog is mounted only while open. `Esc` closes the top one: the native
 * `cancel` event and the shell shortcut both end in `closeTopDialog()`.
 */
import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "../../lib/cn.ts";
import { leaveGhost } from "../../lib/motion.ts";
import { Button } from "./button.tsx";

const stack: Array<() => void> = [];

/** Closes the dialog opened last; false when none is open. */
export function closeTopDialog(): boolean {
  const close = stack.at(-1);
  if (!close) return false;
  close();
  return true;
}

interface DialogProps {
  title: string;
  onClose(): void;
  children: ReactNode;
  /** `alertdialog` for a confirmation the person must answer. */
  role?: "dialog" | "alertdialog";
  /** `sheet` docks the dialog to the left edge (the menu of small screens), `side` to the right (a detail or a form) and `wide` is a centred dialog for a plan. */
  variant?: "center" | "sheet" | "side" | "wide";
  /** Text of the close button; without it the dialog closes by its own actions. */
  closeLabel?: string;
  footer?: ReactNode;
  /** Draws only the children, with no title row and no padding: the content brings its own heading and the title names the dialog. */
  bare?: boolean;
  /** The dialog shows a value that exists once (a key, a URL with a token): it closes at once, with no copy left fading on the page. */
  secret?: boolean;
  /** A data attribute that names the dialog for styles and tests, such as `data-item-drawer` (spec 0052). */
  marker?: `data-${string}`;
}

export function Dialog({
  title,
  onClose,
  children,
  role = "dialog",
  variant = "center",
  closeLabel,
  footer,
  bare,
  secret,
  marker,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const close = useRef(onClose);
  close.current = onClose;

  // A dialog is unmounted when it closes: before it goes, it leaves a copy that fades out (spec 0045, FR-010).
  useLayoutEffect(() => {
    const dialog = ref.current;
    return () => {
      if (dialog && !secret) leaveGhost(dialog);
    };
  }, []);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const entry = () => close.current();
    stack.push(entry);
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!dialog.open) dialog.showModal();
    return () => {
      stack.splice(stack.indexOf(entry), 1);
      if (dialog.open) dialog.close();
      // Only when the focus was left nowhere: an action that moved it elsewhere keeps its choice.
      const lost = !document.activeElement || document.activeElement === document.body || !document.activeElement.isConnected;
      if (opener?.isConnected && lost) opener.focus();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      role={role}
      {...(marker ? { [marker]: "" } : {})}
      aria-labelledby={bare ? undefined : titleId}
      aria-label={bare ? title : undefined}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (role === "dialog" && event.target === ref.current) onClose();
      }}
      className={cn(
        // The side dialog slides in from the right edge it docks to (spec 0052); the others rise in place.
        variant === "side" ? "drawer-in" : "dialog-in",
        "fixed border border-rule bg-raised p-0 text-ink shadow-overlay",
        variant === "center" &&
          "inset-0 m-auto h-fit max-h-[min(80dvh,40rem)] w-[min(32rem,calc(100vw-2rem))] rounded-lg",
        variant === "wide" &&
          "inset-0 m-auto h-fit max-h-[min(86dvh,46rem)] w-[min(42rem,calc(100vw-2rem))] rounded-lg",
        variant === "sheet" &&
          "inset-y-0 left-0 m-0 h-dvh max-h-none w-[min(18rem,calc(100vw-3rem))] border-y-0 border-l-0",
        // max-w-none drops the browser default (100% - 2em - 6px), so on a phone the drawer takes the whole width (spec 0052).
        variant === "side" &&
          "inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-[min(30rem,100vw)] max-w-none border-y-0 border-r-0",
      )}
    >
      {bare ? (
        children
      ) : (
        // The side dialog fills the screen height: the header and the footer stay in place and only the body scrolls (spec 0052).
        <div className={cn("flex max-h-[inherit] flex-col", variant === "side" && "h-full")}>
          <div className="flex items-center justify-between gap-4 border-b border-rule px-4 py-3">
            <h2 id={titleId} className="font-display text-lg font-bold">
              {title}
            </h2>
            {closeLabel ? (
              <Button
                variant="ghost"
                size="icon"
                aria-label={closeLabel}
                onClick={onClose}
              >
                <X size={18} aria-hidden="true" />
              </Button>
            ) : null}
          </div>
          <div className={cn("min-h-0 overflow-y-auto p-4", variant === "side" && "flex-1")}>{children}</div>
          {footer ? (
            <div className="flex flex-wrap justify-end gap-2 border-t border-rule px-4 py-3">
              {footer}
            </div>
          ) : null}
        </div>
      )}
    </dialog>
  );
}

interface ConfirmProps {
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  busy?: boolean;
  /** True when confirming revokes or turns something off. */
  destructive?: boolean;
  onConfirm(): void;
  onCancel(): void;
}

/** Confirmation of an action that changes what the installation exposes. */
export function AlertDialog({
  title,
  body,
  confirmLabel,
  cancelLabel,
  busy,
  destructive,
  onConfirm,
  onCancel,
}: ConfirmProps) {
  return (
    <Dialog
      role="alertdialog"
      title={title}
      onClose={onCancel}
      footer={
        <>
          <Button onClick={onCancel}>{cancelLabel}</Button>
          <Button
            variant={destructive ? "danger" : "primary"}
            busy={busy}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-ink-2">{body}</p>
    </Dialog>
  );
}
