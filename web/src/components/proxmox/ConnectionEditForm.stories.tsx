/** Storybook stories for ConnectionEditForm (spec 0120). The component lives in web/src/modules/proxmox/ConnectionForm.tsx. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { ApiError } from "../../lib/api.ts";
import { ConnectionEditForm } from "../../modules/proxmox/ConnectionForm.tsx";
import { proxmoxConnection } from "../../../tests/modules/fixtures.ts";

const meta: Meta<typeof ConnectionEditForm> = {
  title: "Proxmox/ConnectionEditForm",
  component: ConnectionEditForm,
  decorators: [withMockService({ edition: "server" })],
};

export default meta;
type Story = StoryObj<typeof ConnectionEditForm>;

const noop = () => undefined;
// The address of the server comes from the fixture, so the stories carry no address of their own.
const casa = { ...proxmoxConnection(), name: "casa" };

/** Filled in with the server; the secret is empty and keeps the one in the vault. */
export const Default: Story = {
  args: { connection: casa, onSaved: noop, onCancel: noop, save: async () => undefined },
};

/** The certificate check is off: the warning shows. */
export const Unverified: Story = {
  args: { connection: { ...casa, tlsVerify: false }, onSaved: noop, onCancel: noop, save: async () => undefined },
};

/** Every test of the new data fails with an expired certificate: change a field and save to see "Save anyway". */
export const TestFails: Story = {
  args: {
    connection: casa,
    onSaved: noop,
    onCancel: noop,
    save: async (_name, body) => {
      if (body.test === false) return undefined;
      throw new ApiError(502, "network_or_api", "The certificate expired. Nothing was saved.", undefined, undefined, { kind: "tls", reason: "expired", saved: false });
    },
  },
};

/** The API key was used for a change only a signed-in session makes. */
export const SessionRequired: Story = {
  args: {
    connection: casa,
    onSaved: noop,
    save: async () => {
      throw new ApiError(403, "session_required", "session_required");
    },
  },
};
