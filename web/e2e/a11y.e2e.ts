/**
 * Accessibility of the shell, the Dashboard and Settings against the real
 * service (spec 0033, US-003): structure, names, labels, keyboard and focus
 * at the two reference widths.
 */
// SPECSFY: SPEC-0033 AC-007 AC-008 AC-009 US-003 FR-005 FR-006 NFR-003 NFR-004
import type { Journey } from "./harness.ts";
import { SHELL } from "./screens.ts";
import { accessibility } from "./walk.ts";

export default (journey: Journey) => accessibility(journey, SHELL);
