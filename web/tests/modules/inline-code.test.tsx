/**
 * Spec 0043, FR-004: a description of the inventory with a command between
 * backticks (the sshpass item says `setupvibe ssh copy-id`) shows the command
 * in `<code>`, without the backticks, through the reusable InlineCode of
 * INTERFACE.md. Since spec 0052 both paths (the old address of the item and
 * the row of the list) open the drawer, whose long description keeps it.
 */
import "../dom.ts";
import { afterEach, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { fireEvent, mount, reset, waitFor, within, world } from "../harness.tsx";
import { inventory } from "./fixtures.ts";
import { InlineCode } from "../../src/components/ui/inline-code.tsx";

afterEach(reset);

const PT = "Responde a senha do SSH para o `setupvibe ssh copy-id` com `--password-stdin`.";

/** The inventory with sshpass in the DevOps category. */
function withSshpass() {
  const data = inventory();
  data.categories[0]!.items.push({
    id: "sshpass",
    name: "sshpass",
    description: { en: "Answers the SSH password for `setupvibe ssh copy-id` with `--password-stdin`.", "pt-BR": PT },
    version: "1.10",
    status: "available",
    method: "native",
  } as never);
  return data;
}

/** The text and the code spans of an element. */
const codes = (element: Element) => [...element.querySelectorAll("code")].map((code) => code.textContent);

/** The long description on the dedicated tool page (spec 0072), once the sheet is read. */
async function details(ui: ReturnType<typeof mount>) {
  await ui.findByRole("heading", { level: 1, name: "sshpass" });
  return waitFor(() => {
    const found = document.querySelector("[data-item-details]");
    expect(found).toBeTruthy();
    return found as HTMLElement;
  });
}

// SPECSFY: SPEC-0043 AC-010 US-002 FR-004 NFR-001
test("AC-010: the item screen shows the command of the description in <code>, without backticks", async () => {
  const ui = mount("/inventory/sshpass", world({ inventory: withSshpass() }));
  const description = await details(ui);
  expect(description.textContent?.startsWith("Responde a senha do SSH para o setupvibe ssh copy-id com --password-stdin.")).toBe(true);
  expect(codes(description)).toEqual(["setupvibe ssh copy-id", "--password-stdin"]);
  expect(description.textContent).not.toContain("`");
});

// SPECSFY: SPEC-0043 AC-011 US-002 FR-004
test("AC-011: the side detail of the list renders the same code spans", async () => {
  const ui = mount("/inventory/category/devops", world({ inventory: withSshpass() }));
  const grid = within(await ui.findByRole("grid", { name: "Itens" }));
  const row = grid.getAllByRole("row").find((r) => r.getAttribute("data-row") === "sshpass")!;
  fireEvent.keyDown(row, { key: "Enter" });
  const description = await details(ui);
  expect(codes(description)).toEqual(["setupvibe ssh copy-id", "--password-stdin"]);
  expect(description.textContent).not.toContain("`");
});

// SPECSFY: SPEC-0043 AC-012 US-002 FR-004 NFR-001
test("AC-012: InlineCode leaves text without backticks alone and an unpaired backtick as text", () => {
  expect(renderToStaticMarkup(<InlineCode text="Sem comando aqui." />)).toBe("Sem comando aqui.");
  expect(renderToStaticMarkup(<InlineCode text="Use `a` e `b`." />)).toBe('Use <code class="font-mono text-code text-ink">a</code> e <code class="font-mono text-code text-ink">b</code>.');
  expect(renderToStaticMarkup(<InlineCode text="Um ` solto." />)).toBe("Um ` solto.");
});
