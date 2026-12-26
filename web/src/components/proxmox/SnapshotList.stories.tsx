/** Storybook stories for SnapshotList and SnapshotDetail (spec 0091). The components live in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxSnapshots } from "../../../tests/modules/fixtures.ts";
import { SnapshotDetail, SnapshotList } from "../../modules/proxmox/SnapshotList.tsx";

const meta: Meta<typeof SnapshotList> = {
  title: "Proxmox/SnapshotList",
  component: SnapshotList,
  decorators: [withMockService({ edition: "server" })],
};

export default meta;
type Story = StoryObj<typeof SnapshotList>;

const noop = () => undefined;
const { snapshots } = proxmoxSnapshots();
const list = { guest: "web", snapshots, href: ({ name }: { name: string }) => `/proxmox/casa/guests/100?snapshot=${name}`, onRollback: noop, onRemove: noop, onCreate: noop };

export const Default: Story = { args: list };

export const Empty: Story = { args: { ...list, snapshots: [] } };

/** A template takes no snapshot: the section says so and offers nothing. */
export const Template: Story = { args: { ...list, snapshots: [], onCreate: undefined, template: true } };

export const LongContent: Story = {
  args: {
    ...list,
    snapshots: [
      { name: "antes_da_migracao_do_banco_para_o_no_dois", description: "Antes de mover o banco de dados para o nó dois, com o Nginx parado e a fila vazia, para voltar se o disco novo não montar na inicialização", createdAt: "2026-12-22T09:05:00.000Z", parent: "antes-upgrade", vmstate: true },
      ...snapshots,
    ],
  },
};

/** What the page shows beside the list. */
export const Detail: Story = {
  args: { ...list, activeId: "antes-upgrade" },
  render: () => <SnapshotDetail snapshot={snapshots[0]!} closeHref="/proxmox/casa/guests/100" onRollback={noop} onRemove={noop} />,
};
