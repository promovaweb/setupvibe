/** Storybook stories for TimeSeries (spec 0107). */
import type { Meta, StoryObj } from "@storybook/react";
import { TimeSeries, type SeriesLine, type SeriesTexts } from "./TimeSeries.tsx";

const GIB = 1024 ** 3;
const COUNT = 96;
const START = Date.UTC(2026, 11, 26, 14, 0) / 1000;
const epochs = Array.from({ length: COUNT }, (_, index) => START + index * 900);
const texts: SeriesTexts = {
  last: "último valor", min: "mínimo", average: "média", max: "máximo", noData: "sem dado", time: "Horário",
  total: (value) => `Total de ${value}`,
  gaps: (count) => (count === 1 ? "1 trecho sem dado" : `${count} trechos sem dado`),
  points: (name) => `Pontos de ${name}`,
  values: (name) => `Valores de ${name}`,
  table: "Valores em tabela",
  tableOf: (name) => `Valores em tabela: ${name}`,
};
function line(id: string, label: string, at: (index: number) => number | null): SeriesLine {
  const values = epochs.map((_, index) => at(index));
  const known = values.filter((value): value is number => value !== null);
  return { id, label, values, summary: known.length ? { min: Math.min(...known), average: known.reduce((sum, value) => sum + value, 0) / known.length, max: Math.max(...known), last: known.at(-1)! } : null };
}
const use = (index: number) => 0.2 + 0.45 * Math.exp(-(((index - 48) / 10) ** 2)) + 0.03 * Math.sin(index * 1.7);
const wait = (index: number) => 0.02 + 0.1 * Math.exp(-(((index - 50) / 8) ** 2));

const meta: Meta<typeof TimeSeries> = {
  title: "Viz/TimeSeries",
  component: TimeSeries,
  decorators: [
    (Story) => (
      <div className="max-w-2xl rounded-lg border border-rule bg-raised p-4">
        <Story />
      </div>
    ),
  ],
  args: { name: "Processador", texts, epochs, range: "day", unit: "ratio", lines: [line("cpu", "Uso", use)] },
};

export default meta;
type Story = StoryObj<typeof TimeSeries>;

/** One series, with its area. */
export const Default: Story = {};

/** The second line is dashed: the two differ without their colours. */
export const TwoSeries: Story = { args: { lines: [line("cpu", "Uso", use), line("iowait", "Espera de disco", wait)] } };

/** Two stretches without data, and a point alone between them. */
export const Gap: Story = { args: { lines: [line("cpu", "Uso", (index) => ((index > 20 && index < 28) || (index > 28 && index < 40) ? null : use(index)))] } };

export const Total: Story = { args: { name: "Memória", unit: "bytes", total: 64 * GIB, lines: [line("memory", "Uso", (index) => (38 + index / 40 + Math.sin(index / 6)) * GIB)] } };

export const Compact: Story = { args: { name: "local-lvm", compact: true, unit: "bytes", total: 500 * GIB, range: "month", lines: [line("usage", "Uso", (index) => (320 + index * 0.95) * GIB)] } };

export const Empty: Story = { args: { lines: [line("cpu", "Uso", () => null)], empty: { title: "Sem dado neste período", reason: "O Proxmox não guardou leituras deste intervalo." } } };

export const Error: Story = { args: { error: { message: "O nó pve1 não respondeu", hint: "Ele pode estar desligado ou fora do alcance do servidor.", onRetry: () => undefined } } };

export const Loading: Story = { args: { loading: true } };

/** Another period is on its way: what is on the screen stays, quieter. */
export const Busy: Story = { args: { busy: true } };
