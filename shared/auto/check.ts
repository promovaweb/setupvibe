/**
 * Item check, used by `check` and at the end of `auto`.
 *
 * Runs each item's `verify.command` and compares the output with
 * `verify.expect` (substring, `^regex` or `>=version`).
 *
 * Items installed with `method: "compose"` talk to the Docker daemon socket.
 * Right after a fresh install, the user was added to the `docker` group in
 * `/etc/group`, but the current login session does not carry the new group yet.
 * When the unprivileged check hits a socket permission error, retry the same
 * verify command through `sudo` (the same path `docker compose up` uses).
 */
import type { Item } from "../inventory.ts";
import type { Runner } from "../exec/runner.ts";
import { verifyCmd, verifyOutputMatches } from "../install/methods.ts";

export interface ItemCheck {
  id: string;
  status: "ok" | "fail";
  output: string;
  expected?: string;
}

const DOCKER_PERMISSION_DENIED = /permission denied|EACCES/i;
const SUDO_PASSWORD_REQUIRED = /sudo:\s*a password is required/i;

/** True when any system installs this item with Docker Compose. */
export function isComposeItem(item: Item): boolean {
  return Object.values(item.install).some((entry) => entry.method === "compose");
}

/** Checks each item and returns one result per item. */
export async function checkItems(items: Item[], runner: Runner, home?: string): Promise<ItemCheck[]> {
  const results: ItemCheck[] = [];
  for (const item of items) {
    const cmd = verifyCmd(item, home);
    let r = await runner.exec(cmd);
    let combined = `${r.stdout}\n${r.stderr}`;
    let ok = r.code === 0 && verifyOutputMatches(item, combined);
    if (!ok && isComposeItem(item) && !cmd.sudo && DOCKER_PERMISSION_DENIED.test(combined)) {
      const elevated = await runner.exec({ ...cmd, sudo: true });
      const elevatedCombined = `${elevated.stdout}\n${elevated.stderr}`;
      const elevatedOk = elevated.code === 0 && verifyOutputMatches(item, elevatedCombined);
      if (elevatedOk || !SUDO_PASSWORD_REQUIRED.test(elevatedCombined)) {
        r = elevated;
        ok = elevatedOk;
      }
    }
    const output = `${r.stdout}${r.stderr}`.trim().split("\n").slice(0, 2).join(" ");
    results.push({ id: item.id, status: ok ? "ok" : "fail", output, ...(item.verify.expect ? { expected: item.verify.expect } : {}) });
  }
  return results;
}
