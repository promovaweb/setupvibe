const CODE = [
  [28, "US-001", "Implementar a leitura do cloud-init, a validação e o plano da alteração e a gravação com a regeneração em `shared/proxmox/cloudinit.ts`, e `cloudInit` no detalhe do guest em `shared/proxmox/resources.ts`", ["FR-001", "FR-002", "NFR-001", "NFR-002"], FILES.ci, 0],
  [29, "US-002", "Implementar a criação e a remoção da unidade, a regeneração da imagem e a leitura da configuração gerada com a senha mascarada em `shared/proxmox/cloudinit.ts`", ["FR-003", "FR-004", "NFR-001", "NFR-002"], FILES.drv, 0],
  [30, "US-001", "Registrar os commands `proxmox guest cloudinit`, `cloudinit set`, `cloudinit drive`, `cloudinit regenerate` e `cloudinit dump` em `shared/commands/proxmox.ts`, com `--connection`, `--json`, `--dry-run` e `--yes`", ["FR-001", "FR-002", "FR-003", "FR-004"], FILES.ci, 0],
  [31, "US-003", "Aceitar os três commands de escrita em `shared/service/api/operations/catalog.ts`, expor `cloudInit` no esquema do guest e a rota `cloudinit-dump` em `shared/service/api/routes/proxmox.ts` e descrever tudo em `shared/service/api/openapi.ts`", ["FR-005", "NFR-001", "NFR-002"], FILES.api, 0],
  [32, "US-003", "Registrar as tools `proxmox_guest_cloudinit` e `proxmox_guest_cloudinit_action` em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts`, com `dry_run` verdadeiro por padrão", ["FR-006", "NFR-002", "NFR-003"], FILES.mcp, 0],
  [33, "US-003", "Implementar a ação de edição do cloud-init, que abre com os valores atuais, em `web/src/modules/proxmox/GuestCloudInitDialog.tsx`, com story e os dados em `mockup/data/proxmox.ts`", ["FR-007", "FR-002"], FILES.web, 1],
  [34, "US-003", "Implementar a seção em `web/src/modules/proxmox/GuestCloudInitSection.tsx`, a unidade em `web/src/modules/proxmox/CloudInitDriveDialog.tsx` e a configuração gerada em `web/src/modules/proxmox/CloudInitDumpDialog.tsx`, com stories", ["FR-007", "FR-003", "FR-004"], FILES.web, 1],
  [35, "US-003", "Ligar a seção em `web/src/modules/proxmox/GuestDetailPage.tsx`, a leitura em `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts` e os textos em `web/src/i18n/web-messages.ts`", ["FR-007", "NFR-001", "NFR-002"], FILES.web, 1],
  [36, "US-003", "Implementar as telas do cloud-init em `shared/tui/proxmox-cloudinit.ts`, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência", ["FR-008", "NFR-001", "NFR-003"], FILES.tui, 1],
];
const code = CODE.map(([n, us, text, ids, verify, vis]) => `- [ ] T${pad(n)} [CODE] [${us}] ${text} — Refs: ${acsOf(...ids)}, ${us}, ${ids.join(", ")} — Depends: ${allTdd}\n${sub("bun test " + verify, vis)}`).join("\n");
const allCode = CODE.map(([n]) => `T${pad(n)}`).join(", ");
const tail = `- [ ] T037 [DOC] [US-003] Documentar os commands, as tools, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de \`linux/docs/cli.md\`, com \`docs/comandos.md\` e a página \`docs/conceitos/proxmox.md\` — Refs: ${acsOf("FR-005", "FR-006")}, US-003, FR-005, FR-006 — Depends: ${allCode}
${sub("bun run docs:coverage", 1)}
- [ ] T038 [TEST] [US-003] Rodar \`bun run validate\`, \`bun run coverage\` e \`bun run docs:coverage\` pelo orquestrador, com a regressão de paridade em \`${FILES.mcp}\`, e registrar a evidência na seção 12 — Refs: ${acsOf("NFR-003")}, US-003, NFR-003 — Depends: T037
${sub("bun run validate", 0)}`;
