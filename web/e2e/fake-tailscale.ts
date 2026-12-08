/**
 * Fake `tailscale` of the browser journeys (spec 0049, T033): the client of
 * shared/tests/fake-tailscale.ts, with the example tailnet of the unit
 * tests, at the front of the PATH the service inherits. Nothing reaches the
 * real Tailscale of the machine: the fake records and applies every write
 * to its own state file, the operator is the user who runs the journeys (so
 * no write asks for sudo) and a `sudo` beside it refuses everything, so a
 * path that would elevate cannot fall through to the real client.
 */
import { chmodSync, writeFileSync } from "node:fs";
import { userInfo } from "node:os";
import { join } from "node:path";
import { installFakeTailscale, prefsFixture, serveFixture, type FakeTailscale } from "../../shared/tests/fake-tailscale.ts";

/** Installs the fake before the service starts; `restore` puts PATH back. */
export function installE2eTailscale(): FakeTailscale {
  const fake = installFakeTailscale({ serve: serveFixture(), prefs: prefsFixture({ OperatorUser: userInfo().username }) });
  writeFileSync(join(fake.dir, "sudo"), "#!/bin/sh\necho 'sudo is blocked in the browser journeys' >&2\nexit 1\n");
  chmodSync(join(fake.dir, "sudo"), 0o755);
  return fake;
}
