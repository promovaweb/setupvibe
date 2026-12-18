/** Storybook stories for RowDetail (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import type { GridColumn } from "./DataGrid.tsx";
import { RowDetail } from "./RowDetail.tsx";

interface ServiceRow {
  id: string;
  name: string;
  status: string;
  image: string;
  ports: string;
}

const ROW: ServiceRow = {
  id: "api-1",
  name: "setupvibe-api",
  status: "running",
  image: "promovaweb/setupvibe:2.0",
  ports: "127.0.0.1:7373->7373/tcp",
};

const COLUMNS: GridColumn<ServiceRow>[] = [
  { id: "name", accessorKey: "name", header: "Nome" },
  { id: "status", accessorKey: "status", header: "Estado" },
  { id: "image", accessorKey: "image", header: "Imagem", wide: true },
  { id: "ports", accessorKey: "ports", header: "Portas", detail: true },
];

const meta: Meta<typeof RowDetail<ServiceRow>> = {
  title: "Data/RowDetail",
  component: RowDetail,
};

export default meta;
type Story = StoryObj<typeof RowDetail<ServiceRow>>;

export const Default: Story = {
  render: () => (
    <RowDetail
      title="setupvibe-api"
      row={ROW}
      columns={COLUMNS}
      closeHref="/docker"
      closeLabel="Fechar detalhes da linha"
    />
  ),
};
