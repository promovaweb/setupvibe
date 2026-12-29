/**
 * Plurals of the texts shared with the TUI (finish review of spec 0033): the
 * web resolves the optional ending the TUI writes as `(s)` or `(ns)`.
 */
import "./dom.ts";
import { expect, test } from "bun:test";
import { plural, translate } from "../src/lib/i18n.tsx";

// SPECSFY: SPEC-0033 AC-012 US-004 FR-009
test("AC-012: a count of one reads in the singular and the others in the plural", () => {
  expect(plural("{n} pendência(s)", { n: 1 })).toBe("{n} pendência");
  expect(plural("{n} pendência(s)", { n: 3 })).toBe("{n} pendências");
  expect(plural("{n} item(ns) desatualizado(s)", { n: 1 })).toBe("{n} item desatualizado");
  expect(plural("{n} item(ns) desatualizado(s)", { n: 2 })).toBe("{n} itens desatualizados");
  expect(plural("{fail} problema(s) · {warn} aviso(s) · {ok} em ordem", { fail: 1, warn: 4, ok: 2 })).toBe("{fail} problema · {warn} avisos · {ok} em ordem");
  // Without a number before it, the text is left as written.
  expect(plural("sem número (s)", {})).toBe("sem número (s)");
  expect(translate("pt-BR", "user.pending", { n: 1 })).toBe("1 pendência");
  expect(translate("en", "inv.steps", { n: 2 })).toBe("2 steps");
});
