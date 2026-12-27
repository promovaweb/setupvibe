/** Storybook stories for AccessRemoveDialog (spec 0101). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxAccess, proxmoxAccessAnswer } from "../../../tests/modules/fixtures.ts";
import { removeRequest, type AccessItem, type AccessPlan } from "../../modules/proxmox/access.ts";
import { ACCESS_WORDS, AccessNotices } from "../../modules/proxmox/AccessOperation.tsx";
import { AccessRefusal, AccessRemovalBody, AccessRemoveDialog } from "../../modules/proxmox/AccessRemoveDialog.tsx";
import { StorageOperationView } from "../../modules/proxmox/StorageOperation.tsx";

const sample = proxmoxAccess();
const close = () => undefined;
const user: AccessItem = { kind: "user", row: sample.users.find((row) => row.userid === "ana@pve")! };
const own: AccessItem = { kind: "permission", row: sample.acl.find((row) => row.self)! };
const role: AccessItem = { kind: "role", row: sample.roles.find((row) => row.roleid === "SetupVibe")! };
const answer = (item: AccessItem) => {
  const { command, args, options } = removeRequest("casa", item);
  return proxmoxAccessAnswer(sample, command, args, options);
};

function Plan({ title, item }: { title: string; item: AccessItem }) {
  const plan = answer(item).plan as AccessPlan;
  return (
    <StorageOperationView title={title} phase="plan" destructive words={ACCESS_WORDS} command={removeRequest("casa", item)} force={plan.needsAllowSelf ? { on: false, onChange: close } : undefined} onClose={close}>
      <AccessNotices {...plan} />
      <AccessRemovalBody item={item} plan={plan} />
    </StorageOperationView>
  );
}

const meta: Meta<typeof AccessRemoveDialog> = {
  title: "Proxmox/AccessRemoveDialog",
  component: AccessRemoveDialog,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", item: user, onClose: close },
};

export default meta;
type Story = StoryObj<typeof AccessRemoveDialog>;

/** The token and the permissions that go with the user. */
export const Default: Story = { render: () => <Plan title="Remover ana@pve" item={user} /> };

/** A permission of this connection: refused without one more confirmation. */
export const OwnAccess: Story = { render: () => <Plan title="Tirar permissão de root@pam!setupvibe" item={own} /> };

/** A role in use, with the permissions to take first. */
export const RoleInUse: Story = {
  render: () => (
    <StorageOperationView title="Remover SetupVibe" phase="refused" destructive command={removeRequest("casa", role)} onClose={close}>
      <AccessRefusal name="SetupVibe" message={answer(role).refused!} />
    </StorageOperationView>
  ),
};
