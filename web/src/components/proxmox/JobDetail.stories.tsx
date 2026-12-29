/** Storybook stories for JobDetailPage (spec 0093, spec 0111). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { inProxmox } from "../../../../.storybook/proxmox-service.tsx";
import { proxmoxJobs } from "../../../tests/modules/fixtures.ts";
import { jobDetailHref } from "../../modules/proxmox/routes.ts";
import { JobDetailPage } from "../../modules/proxmox/JobDetailPage.tsx";

const meta: Meta<typeof JobDetailPage> = {
  title: "Proxmox/JobDetail",
  component: JobDetailPage,
  decorators: inProxmox({ route: "/proxmox/:connection/jobs/:job", at: jobDetailHref("casa", proxmoxJobs().jobs[0]!.id) }),
};

export default meta;
type Story = StoryObj<typeof JobDetailPage>;

export const Default: Story = {};

/** The item is gone: the page says so and leads to the list. */
export const Missing: Story = { decorators: inProxmox({ route: "/proxmox/:connection/jobs/:job", at: jobDetailHref("casa", "backup-antigo") }) };
