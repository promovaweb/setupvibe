/**
 * The shared Dialog gives the focus back to the control that opened it
 * (spec 0095, NFR-002): the dialog is unmounted on close, so the browser
 * cannot do it.
 */
import { expect, test } from "bun:test";
import { useState } from "react";
import { fireEvent, render } from "./harness.tsx";
import { Dialog } from "../src/components/ui/dialog.tsx";

function Sample({ other }: { other?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>Open</button>
      <input aria-label="Elsewhere" />
      {open && (
        <Dialog title="Sample" onClose={() => setOpen(false)} secret>
          <button
            type="button"
            onClick={() => {
              if (other) (document.querySelector("input") as HTMLInputElement).focus();
              setOpen(false);
            }}
          >
            Done
          </button>
        </Dialog>
      )}
    </div>
  );
}

// SPECSFY: NFR-002
test("NFR-002: closing a dialog returns the focus to the control that opened it", () => {
  const view = render(<Sample />);
  const opener = view.getByText("Open");
  opener.focus();
  fireEvent.click(opener);
  const done = view.getByText("Done");
  done.focus();
  fireEvent.click(done);
  expect([view.queryByText("Done") === null, document.activeElement === opener]).toEqual([true, true]);
  view.unmount();
});

// SPECSFY: NFR-002
test("NFR-002: a dialog that moved the focus elsewhere on close keeps that choice", () => {
  const view = render(<Sample other />);
  const opener = view.getByText("Open");
  opener.focus();
  fireEvent.click(opener);
  fireEvent.click(view.getByText("Done"));
  expect(document.activeElement === view.getByLabelText("Elsewhere")).toBe(true);
  view.unmount();
});

// SPECSFY: NFR-002
test("NFR-002: an opener that left the page is not focused", () => {
  const view = render(<Sample />);
  const opener = view.getByText("Open");
  opener.focus();
  fireEvent.click(opener);
  view.unmount();
  expect(document.activeElement === opener).toBe(false);
});
