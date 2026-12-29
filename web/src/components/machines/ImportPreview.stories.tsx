/** Storybook stories for ImportPreview (spec 0118, T059). */
import type { Meta, StoryObj } from "@storybook/react";
import { ImportPreview } from "./ImportPreview.tsx";

const meta: Meta<typeof ImportPreview> = {
  title: "Machines/ImportPreview",
  component: ImportPreview,
};

export default meta;
type Story = StoryObj<typeof ImportPreview>;

export const Default: Story = {
  args: {
    title: "Ansible",
    candidates: [
      {
        name: "app-1",
        originalName: "app-1",
        address: "203.0.113.30",
        user: "deploy",
        port: 22,
        keyPath: null,
        sshAlias: null,
        originKind: "ansible",
        originRef: "infra/prod/app-1",
        warnings: [],
        status: "new",
      },
      {
        name: "worker-1",
        originalName: "worker-1",
        address: null,
        user: "deploy",
        port: 22,
        keyPath: null,
        sshAlias: null,
        originKind: "ansible",
        originRef: "infra/prod/worker-1",
        warnings: [],
        status: "no-address",
      },
    ],
    selected: new Set(["app-1"]),
    onSelectChange: () => {},
    addresses: {},
    onAddressChange: () => {},
  },
};
