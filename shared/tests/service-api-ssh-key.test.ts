/**
 * `--ssh-key` of `user create` takes a key or a file on the CLI. Through the
 * API only the key text is accepted: a path would make the service read a
 * file of the server chosen by the caller (spec 0031, AC-012).
 */
import { afterEach, describe, expect, test } from "bun:test";
import { startApiFixture, type ApiFixture } from "./fixtures/service-api";

let fx: ApiFixture | undefined;
afterEach(async () => {
  await fx?.stop();
  fx = undefined;
});

/** Asks for the plan of `user create` with the given `--ssh-key` value. */
async function plan(value: unknown) {
  fx ??= await startApiFixture({ edition: "server" });
  return fx.call("POST", "/api/v1/operations", { auth: "session", body: { command: ["user", "create"], args: ["ana"], options: { "ssh-key": value }, dry_run: true } });
}

describe("service API: --ssh-key takes the key text only", () => {
  // SPECSFY: SPEC-0031 AC-012 FR-006 NFR-001
  test("a path on the server is refused without running anything", async () => {
    for (const value of ["/root/.ssh/id_ed25519", "~/.ssh/id_ed25519.pub", true]) {
      const refused = await plan(value);
      expect([refused.status, refused.json.error.code]).toEqual([400, "invalid_argument"]);
    }
    expect(fx!.exec.realRuns()).toHaveLength(0);
  });

  // SPECSFY: SPEC-0031 AC-012 FR-006 NFR-001
  test("an OpenSSH public key is accepted", async () => {
    const accepted = await plan(`ssh-ed25519 ${"A".repeat(68)} deploy@host`);
    expect(accepted.status).toBe(201);
  });
});
