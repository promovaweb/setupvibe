/**
 * Captures of the shell, the Dashboard and Settings against the real service
 * (spec 0033, US-003): 1440 and 390 wide, light and dark.
 */
// SPECSFY: SPEC-0033 AC-007 AC-008 AC-009 US-003 FR-005 FR-006 NFR-003 NFR-004
import type { Journey } from "./harness.ts";
import { SHELL } from "./screens.ts";
import { captures } from "./walk.ts";

export default (journey: Journey) => captures(journey, SHELL);
