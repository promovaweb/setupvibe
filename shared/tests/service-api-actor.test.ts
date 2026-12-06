/**
 * Actor of an API request (spec 0031, FR-010): the public prefix of a key is
 * in the base64url alphabet of the key, so `-` and `_` stay in the actor.
 */
import { expect, test } from "bun:test";
import { actorOf } from "../service/api/actor.ts";

// SPECSFY: SPEC-0031 AC-017 FR-010
test("AC-017: a key prefix with - or _ is recorded as key:<prefix>", () => {
  expect(actorOf({ kind: "key" }, () => "svk_d-U4")).toBe("key:svk_d-U4");
  expect(actorOf({ kind: "key", prefix: "svk_a_b9" })).toBe("key:svk_a_b9");
});

// SPECSFY: SPEC-0031 AC-017 FR-010
test("AC-017: a prefix outside the key alphabet or a failing lookup leaves only key", () => {
  expect(actorOf({ kind: "key" }, () => "svk_<script>")).toBe("key");
  expect(actorOf({ kind: "key" }, () => { throw new Error("db closed"); })).toBe("key");
  expect(actorOf({ kind: "mcp" })).toBe("mcp");
  expect(actorOf({ kind: "session" })).toBe("session");
});
