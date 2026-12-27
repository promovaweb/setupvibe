const CODE = [
  [24, "US-001", "Implementar a leitura dos armazenamentos definidos, dos campos de cada tipo, do uso por nó e de quem usa cada um, sem valor de segredo, em `shared/proxmox/storage.ts`", ["FR-001", "NFR-001", "NFR-002"], FILES.st, 0],
  [25, "US-002", "Implementar os planos e a execução de criar, alterar e remover, com a validação por tipo, a leitura da senha e as proteções, em `shared/proxmox/storage.ts`", ["FR-002", "NFR-001", "NFR-002", "NFR-003"], FILES.wr, 0],
  [26, "US-002", "Registrar os commands `proxmox storage list`, `show`, `create`, `set` e `remove` em `shared/commands/proxmox.ts`, mantendo `proxmox storage` sem subcommand como hoje", ["FR-001", "FR-002"], FILES.wr, 0],
  [27, "US-003", "Expor as rotas de leitura, a de criação com senha e a de troca de senha em `shared/service/api/routes/proxmox.ts`, aceitar os três commands de escrita em `shared/service/api/operations/catalog.ts` e descrever tudo em `shared/service/api/openapi.ts`", ["FR-003", "NFR-001", "NFR-002"], FILES.api, 0],
  [28, "US-003", "Registrar as tools `proxmox_storage_config` e `proxmox_storage_action` em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts`", ["FR-004", "NFR-002", "NFR-004"], FILES.mcp, 0],
  [29, "US-003", "Implementar a listagem dos armazenamentos em `DataGrid` em largura total com a coluna ID, e a linha como link que abre o painel de detalhe do armazenamento, em `web/src/modules/proxmox/StorageSection.tsx`, com story e os dados em `mockup/data/proxmox.ts`", ["FR-005", "NFR-001"], FILES.web, 1],
  [30, "US-003", "Implementar os formulários de criar e editar armazenamento, com os campos por tipo e o campo de senha, em `web/src/modules/proxmox/StorageDialog.tsx`, com story", ["FR-005", "NFR-001", "NFR-002"], FILES.web, 1],
  [31, "US-003", "Implementar a ação de apagar armazenamento em `web/src/modules/proxmox/StorageRemoveDialog.tsx`, com story, a leitura e o envio com senha em `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts`, os textos em `web/src/modules/proxmox/storage-messages.ts` e a ligação em `web/src/modules/proxmox/ProxmoxPage.tsx`", ["FR-005", "NFR-003"], FILES.web, 1],
  [32, "US-003", "Implementar a tela dos armazenamentos na TUI em `shared/tui/proxmox-storage.ts`, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência", ["FR-006", "NFR-001", "NFR-002", "NFR-003", "NFR-004"], FILES.tui, 1],
];
const code = CODE.map(([n, us, text, ids, verify, vis]) => `- [ ] T${pad(n)} [CODE] [${us}] ${text} — Refs: ${acsOf(...ids)}, ${us}, ${ids.join(", ")} — Depends: ${allTdd}\n${sub("bun test " + verify, vis)}`).join("\n");
const allCode = CODE.map(([n]) => `T${pad(n)}`).join(", ");
const tail = `- [ ] T033 [DOC] [US-003] Documentar os commands, as tools, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de \`linux/docs/cli.md\`, com \`docs/comandos.md\` e a página \`docs/conceitos/proxmox.md\` — Refs: ${acsOf("FR-003", "FR-004")}, US-003, FR-003, FR-004 — Depends: ${allCode}
${sub("bun run docs:coverage", 1)}
- [ ] T034 [TEST] [US-003] Rodar \`bun run validate\`, \`bun run coverage\` e \`bun run docs:coverage\` pelo orquestrador, com a regressão de paridade em \`${FILES.mcp}\`, e registrar a evidência na seção 12 — Refs: ${acsOf("NFR-004")}, US-003, NFR-004 — Depends: T033
${sub("bun run validate", 0)}`;
