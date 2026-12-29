/** Installation of `ansible` and `ansible-lint`: the Python of Ansible, and the command on Omarchy. */
import { describe, expect, test } from "bun:test";
import linux from "../../linux/inventory.json" with { type: "json" };
import omarchy from "../../omarchy/inventory.json" with { type: "json" };
import server from "../../server/inventory.json" with { type: "json" };
import { itemSteps, omarchyPathSteps } from "../install/methods.ts";
import type { Inventory, Item, System } from "../inventory.ts";

const HOME = "/home/ana";
const item = (inventory: unknown, id: string): Item => (inventory as Inventory).items.find((entry) => entry.id === id)!;

describe("Ansible items", () => {
  test.each([
    ["linux", linux, "debian"],
    ["server", server, "debian"],
    ["omarchy", omarchy, "omarchy"],
  ] as Array<[string, unknown, System]>)("%s installs ansible with Python 3.14, as ansible-core 2.21 does not start on 3.15", (_edition, inventory, system) => {
    const install = itemSteps(item(inventory, "ansible"), system, { home: HOME } as never)
      .flatMap((step) => step.commands)
      .find((command) => command.argv.includes("pipx:ansible@14.6.0"));
    expect(install?.env?.UV_PYTHON).toBe("3.14");
  });

  test("Omarchy links ansible-lint, so the command works in the terminal", () => {
    expect(omarchyPathSteps(item(omarchy, "ansible-lint"), "omarchy", { home: HOME }).map((step) => step.id)).toEqual(["ansible-lint:link"]);
  });
});
