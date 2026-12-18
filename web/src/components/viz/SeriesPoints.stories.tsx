/** Storybook stories for SeriesPoints (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { SeriesPoints, type ChartDataPoint } from "./SeriesPoints.tsx";

const POINTS: ChartDataPoint[] = [
  { x: 0, y: 70, valueText: "30%", timeText: "10:00", seriesLabel: "CPU %", kind: "history" },
  { x: 25, y: 58, valueText: "42%", timeText: "11:00", seriesLabel: "CPU %", kind: "history" },
  { x: 50, y: 63, valueText: "37%", timeText: "12:00", seriesLabel: "CPU %", kind: "history" },
  { x: 75, y: 52, valueText: "48%", rangeText: "44%–52%", timeText: "13:00", seriesLabel: "CPU %", kind: "forecast" },
  { x: 100, y: 46, valueText: "54%", rangeText: "48%–60%", timeText: "14:00", seriesLabel: "CPU %", kind: "forecast" },
];

const meta: Meta<typeof SeriesPoints> = {
  title: "Viz/SeriesPoints",
  component: SeriesPoints,
};

export default meta;
type Story = StoryObj<typeof SeriesPoints>;

export const Default: Story = {
  render: () => (
    <div className="max-w-lg rounded-lg border border-rule bg-raised p-4">
      <SeriesPoints
        points={POINTS}
        ariaLabel="Histórico e previsão de CPU"
        historyLabel="Histórico"
        forecastLabel="Previsão"
        className="h-32 w-full"
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="size-full">
          <path d="M0 70 L25 58 L50 63" fill="none" stroke="var(--color-chart-1)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          <path d="M50 63 L75 52 L100 46" fill="none" stroke="var(--color-chart-2)" strokeWidth="2" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
        </svg>
      </SeriesPoints>
    </div>
  ),
};

export const Empty: Story = {
  render: () => (
    <div className="max-w-lg rounded-lg border border-rule bg-raised p-4">
      <SeriesPoints
        points={[]}
        ariaLabel="Série vazia"
        historyLabel="Histórico"
        forecastLabel="Previsão"
        className="flex h-32 w-full items-center justify-center text-sm text-ink-2"
      >
        <span>Sem leituras registradas ainda.</span>
      </SeriesPoints>
    </div>
  ),
};
