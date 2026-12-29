/** Storybook stories for CredentialSummary (spec 0117, T040). */
import type { Meta, StoryObj } from "@storybook/react";
import { CredentialSummary } from "./CredentialSummary.tsx";

const meta: Meta<typeof CredentialSummary> = {
  title: "Tailscale/CredentialSummary",
  component: CredentialSummary,
};

export default meta;
type Story = StoryObj<typeof CredentialSummary>;

export const Default: Story = {
  args: {
    credential: {
      configured: true,
      kind: "oauth",
      tailnet: "exemplo.ts.net",
      scopes: [
        { name: "auth_keys", status: "granted", enables: "entrar com a credencial e gerar chave para servidor novo" },
        { name: "policy_file:read", status: "granted", enables: "ler e validar a política da rede" },
        { name: "policy_file", status: "granted", enables: "gravar a etiqueta tag:setupvibe na política" },
        { name: "devices:core:read", status: "granted", enables: "listar as máquinas da rede" },
        { name: "devices:core", status: "granted", enables: "aprovar, mudar vencimento da chave e remover máquinas" },
      ],
      savedAt: "2026-12-28T10:00:00.000Z",
      checkedAt: "2026-12-29T08:00:00.000Z",
    },
  },
};

export const ExpiringSoon: Story = {
  args: {
    credential: {
      configured: true,
      kind: "api-token",
      tailnet: "exemplo.ts.net",
      expiresAt: "2027-01-05",
      expiresSoon: true,
      scopes: [
        { name: "auth_keys", status: "granted", enables: "entrar com a credencial e gerar chave para servidor novo" },
        { name: "policy_file", status: "missing", enables: "gravar a etiqueta tag:setupvibe na política" },
        { name: "devices:core", status: "unchecked", enables: "aprovar, mudar vencimento da chave e remover máquinas" },
      ],
      savedAt: "2026-12-20T10:00:00.000Z",
      checkedAt: "2026-12-29T08:00:00.000Z",
    },
  },
};
