/** Storybook stories for DataGrid (spec 0082, T007). */
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { StatusBadge } from "../state/StatusBadge.tsx";
import { DataGrid, GridSkeleton, type GridColumn } from "./DataGrid.tsx";

interface PackageRow {
  id: string;
  name: string;
  version: string;
  installed?: string;
  status: "installed" | "outdated" | "failed" | "available";
  method: string;
}

const ROWS: PackageRow[] = [
  { id: "docker", name: "Docker", version: "27.1.0", installed: "27.0.0", status: "failed", method: "native" },
  { id: "btop", name: "btop", version: "1.4.0", installed: "1.4.0", status: "installed", method: "native" },
  { id: "kubectl", name: "kubectl", version: "1.31.0", installed: "1.31.0", status: "installed", method: "native" },
  { id: "node", name: "Node.js", version: "24.1.0", installed: "22.9.0", status: "outdated", method: "mise node" },
  { id: "jq", name: "jq", version: "1.7.1", status: "available", method: "native" },
];

const STATUS_LABELS: Record<PackageRow["status"], string> = {
  installed: "Instalado",
  outdated: "Desatualizado",
  failed: "Falhou",
  available: "Disponível",
};

const COLUMNS: GridColumn<PackageRow>[] = [
  { id: "name", accessorKey: "name", header: "Ferramenta", grow: true },
  {
    id: "status",
    accessorKey: "status",
    header: "Estado",
    cell: ({ row }) => {
      const s = row.original.status;
      const tone = s === "installed" ? "ok" : s === "outdated" ? "warn" : s === "failed" ? "error" : "off";
      return <StatusBadge tone={tone}>{STATUS_LABELS[s]}</StatusBadge>;
    },
  },
  { id: "version", accessorKey: "version", header: "Versão", numeric: true, nowrap: true },
  { id: "method", accessorKey: "method", header: "Método", wide: true, nowrap: true },
];

function SelectableGrid() {
  const [selected, setSelected] = useState<Set<string>>(() => new Set(["btop"]));
  return (
    <DataGrid
      label="Inventário de ferramentas"
      columns={COLUMNS}
      rows={ROWS}
      rowId={(row) => row.id}
      link="name"
      href={(row) => `/inventory/${row.id}`}
      selection={{
        selected,
        onChange: setSelected,
        rowLabel: (id) => `Selecionar ${id}`,
        allLabel: "Selecionar tudo",
      }}
    />
  );
}

const meta: Meta<typeof DataGrid<PackageRow>> = {
  title: "Data/DataGrid",
  component: DataGrid,
};

export default meta;
type Story = StoryObj<typeof DataGrid<PackageRow>>;

export const Default: Story = {
  render: () => <SelectableGrid />,
};

export const Empty: Story = {
  render: () => (
    <DataGrid
      label="Inventário vazio"
      columns={COLUMNS}
      rows={[]}
      rowId={(row) => row.id}
    />
  ),
};

export const Loading: Story = {
  render: () => <GridSkeleton columns={4} rows={5} />,
};
