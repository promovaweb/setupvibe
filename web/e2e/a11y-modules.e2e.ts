/**
 * Accessibility of the modules against the real service (spec 0034):
 * structure, names, labels, keyboard and focus at the two reference widths.
 */
// SPECSFY: SPEC-0034 AC-001 AC-004 AC-019 AC-022 US-001 US-002 US-007 US-008 FR-001 FR-002 FR-003 FR-004 FR-010 FR-011 FR-012 FR-013 NFR-002 NFR-003 NFR-004
import type { Journey } from "./harness.ts";
import { MODULES } from "./screens.ts";
import { accessibility } from "./walk.ts";

export default (journey: Journey) => accessibility(journey, MODULES);
