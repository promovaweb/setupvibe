/** Storybook stories for InventoryDiff (spec 0119, T045). */
import type { Meta, StoryObj } from "@storybook/react";
import { InventoryDiff } from "./InventoryDiff.tsx";

const meta: Meta<typeof InventoryDiff> = {
  title: "Machines/InventoryDiff",
  component: InventoryDiff,
};

export default meta;
type Story = StoryObj<typeof InventoryDiff>;

export const Default: Story = {
  args: {
    plan: {
      project: "infra",
      environment: "prod",
      group: "web",
      groupMissing: false,
      createGroup: false,
      updateExisting: false,
      withKeyPath: false,
      entries: [
        {
          machine: "web-1",
          address: "203.0.113.10",
          user: "deploy",
          port: 22,
          keyPath: "/home/ops/.ssh/id_ed25519",
          status: "add",
          linkedHost: "web-1",
          message: "Adicionar web-1 ao grupo web.",
        },
        {
          machine: "db-1",
          address: "198.51.100.20",
          user: "ops",
          port: 2222,
          keyPath: null,
          status: "conflict",
          linkedHost: "db-1",
          message: "db-1 já existe com outro endereço; marque Atualizar host existente para trocar.",
        },
      ],
      changes: [],
      diff: [
        "--- inventories/prod/hosts.ini",
        "+++ inventories/prod/hosts.ini",
        " [web]",
        "+web-1 ansible_host=203.0.113.10 ansible_user=deploy ansible_port=22",
      ].join("\n"),
      warnings: ["db-1 mantido sem alteração porque já existe com outro endereço."],
    },
  },
};
