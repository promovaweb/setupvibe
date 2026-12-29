/** Storybook stories for JobList (spec 0093). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxConnection, proxmoxJobs } from "../../../tests/modules/fixtures.ts";
import { Panel } from "../ui/misc.tsx";
import { jobDetailHref } from "../../modules/proxmox/routes.ts";
import { JobList } from "../../modules/proxmox/JobList.tsx";

const [on, off] = proxmoxJobs().jobs as [ReturnType<typeof proxmoxJobs>["jobs"][number], ReturnType<typeof proxmoxJobs>["jobs"][number]];

const meta: Meta<typeof JobList> = {
  title: "Proxmox/JobList",
  component: JobList,
  decorators: [
    (Story) => (
      <Panel className="h-auto">
        <Story />
      </Panel>
    ),
    withMockService({ edition: "server" }),
  ],
  args: { connection: "casa", jobs: [on, off], guests: proxmoxConnection().guests, href: (job) => jobDetailHref("casa", job.id), onSwitch: () => undefined, onRun: () => undefined, onEdit: () => undefined, onRemove: () => undefined, onCreate: () => undefined },
};

export default meta;
type Story = StoryObj<typeof JobList>;

/** One on and one off, which has no next run. */
export const Default: Story = {};

export const Empty: Story = { args: { jobs: [] } };

/** The first one is being turned off. */
export const Switching: Story = { args: { switching: { id: on.id, enabled: false } } };

/** A long selection, every rule of the retention and a schedule kept as Proxmox writes it. */
export const LongValues: Story = {
  args: {
    jobs: [
      {
        ...on, id: "copia-do-escritorio-central-toda-madrugada", schedule: "mon,wed,fri *-1..7 02:00/15", storage: "backups-do-escritorio-central", selection: { kind: "vmid", vmids: [100, 101, 102, 103, 200, 9000] },
        retention: { keepAll: false, keepLast: 3, keepHourly: 24, keepDaily: 7, keepWeekly: 4, keepMonthly: 12, keepYearly: 1 },
      },
      { ...off, enabled: true, selection: { kind: "pool", pool: "producao" }, retention: { keepAll: true, keepLast: null, keepHourly: null, keepDaily: null, keepWeekly: null, keepMonthly: null, keepYearly: null } },
    ],
  },
};
