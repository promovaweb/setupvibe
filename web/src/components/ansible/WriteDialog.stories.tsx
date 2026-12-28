/** Storybook stories for WriteDialog (spec 0109, T040). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { ansibleFacts, ansiblePing, ANSIBLE_INSTALL } from "../../../tests/modules/fixtures.ts";
import type { AnsibleFileChange, OperationRequest } from "../../lib/types.ts";
import { CheckList, HostFacts } from "../../modules/ansible/ConnectionDialog.tsx";
import { WriteDialog } from "../../modules/ansible/WriteDialog.tsx";
import { inAnsible } from "../../../../.storybook/ansible-service.tsx";

const request: OperationRequest = { command: ["ansible", "host", "add"], args: ["web-03"], options: { project: "infra", env: "producao", address: "10.0.0.13", group: "web" } };
const files: AnsibleFileChange[] = [{ path: "inventory/producao/hosts.yml", action: "update", diff: "@@ -4,3 +4,5 @@\n       hosts:\n         web-01:\n-        web-02:\n+        web-02:\n+        web-03:\n+          ansible_host: 10.0.0.13\n" }];
const secret: AnsibleFileChange[] = [{ path: "inventory/producao/group_vars/web/vault.yml", action: "create", encrypted: true, diff: "+vault_db_password: (secret)\n" }, { path: "inventory/producao/group_vars/web/vars.yml", action: "update", diff: "@@ -1,1 +1,2 @@\n app_dir: /srv/app\n+db_password: \"{{ vault_db_password }}\"\n" }];
const nothing = () => undefined;

const meta: Meta<typeof WriteDialog> = {
  title: "Ansible/WriteDialog",
  component: WriteDialog,
  decorators: inAnsible(),
  args: { title: "Nova máquina", phase: "plan", files, request, done: "A máquina web-03 está no inventário.", onConfirm: nothing, onRetry: nothing, onAgain: nothing, onBack: nothing, onClose: nothing },
};

export default meta;
type Story = StoryObj<typeof WriteDialog>;

/** The difference of the file before the confirmation. */
export const Default: Story = {};

export const Planning: Story = { args: { phase: "planning" } };

/** A secret: the encrypted file comes with its name only. */
export const EncryptedFile: Story = { args: { title: "Novo segredo", files: secret, request: undefined, notes: ["The file inventory/producao/group_vars/web/vault.yml is new: add it to Git."] } };

export const NothingToChange: Story = { args: { phase: "nothing" } };

export const Refused: Story = { args: { phase: "refused", refusal: { code: 2, message: "The group web already exists in producao." } } };

export const ChangedOutside: Story = { args: { phase: "stale" } };

export const Busy: Story = { args: { phase: "busy" } };

export const CallFailed: Story = { args: { phase: "error" } };

export const Running: Story = { args: { phase: "working", title: "Testar conexão em producao", seconds: 12, request: { command: ["ansible", "ping"], options: { project: "infra", env: "producao" } } } };

export const Done: Story = { args: { phase: "done" } };

/** The result of each machine, two of them with what to do. */
export const PartialFailure: Story = { args: { phase: "partial", title: "Testar conexão em producao", done: "2 de 4 máquinas responderam", result: <CheckList data={ansiblePing()} /> } };

export const Facts: Story = { args: { phase: "done", title: "Dados de web-01", done: "Dados lidos.", result: <HostFacts facts={ansibleFacts()} /> } };

export const Failed: Story = { args: { phase: "failed", refusal: { code: 9, details: { reason: "wrong-key" } } } };

export const WithoutAnsible: Story = { args: { phase: "failed", refusal: { code: 3, details: { install: ANSIBLE_INSTALL } } } };
