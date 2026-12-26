const CODE = [
  [24, "US-001", "Implementar a leitura das interfaces, das mudanças pendentes, da interface de gerência e de quem usa cada bridge em `shared/proxmox/network.ts`", ["FR-001", "NFR-001", "NFR-002"], FILES.net, 0],
  [25, "US-002", "Implementar os planos e a execução de criar, alterar, remover, aplicar e descartar, com a validação e a proteção da interface de gerência, em `shared/proxmox/network.ts`", ["FR-002", "FR-003", "NFR-001", "NFR-002"], FILES.wr, 0],
  [26, "US-002", "Registrar os commands `proxmox network list`, `show`, `create`, `set`, `remove`, `apply` e `revert` em `shared/commands/proxmox.ts`", ["FR-001", "FR-002", "FR-003"], FILES.wr, 0],
  [27, "US-003", "Expor as rotas de leitura da rede em `shared/service/api/routes/proxmox.ts`, aceitar os cinco commands de escrita em `shared/service/api/operations/catalog.ts` e descrever tudo em `shared/service/api/openapi.ts`", ["FR-004", "NFR-001", "NFR-002"], FILES.api, 0],
  [28, "US-003", "Registrar as tools `proxmox_network` e `proxmox_network_action` em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts`", ["FR-005", "NFR-002", "NFR-003"], FILES.mcp, 0],
  [29, "US-003", "Implementar a listagem das interfaces de cada nó em `DataGrid` em largura total com a coluna ID, e a linha como link que abre o painel de detalhe da interface, em `web/src/modules/proxmox/NetworkSection.tsx`, com story e os dados em `mockup/data/proxmox.ts`", ["FR-006", "NFR-001"], FILES.web, 1],
  [30, "US-003", "Implementar os formulários de criar e editar interface em `web/src/modules/proxmox/NetworkDialog.tsx`, com story", ["FR-006", "NFR-001"], FILES.web, 1],
  [31, "US-003", "Implementar a ação de apagar interface e a faixa de mudanças pendentes com Aplicar e Descartar em `web/src/modules/proxmox/NetworkPending.tsx`, com story, a leitura em `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts`, os textos em `web/src/modules/proxmox/network-messages.ts` e a ligação em `web/src/modules/proxmox/ProxmoxPage.tsx`", ["FR-006", "NFR-002"], FILES.web, 1],
  [32, "US-003", "Implementar a tela da rede na TUI em `shared/tui/proxmox-network.ts`, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência", ["FR-007", "NFR-001", "NFR-002", "NFR-003"], FILES.tui, 1],
];
const code = CODE.map(([n, us, text, ids, verify, vis]) => `- [ ] T${pad(n)} [CODE] [${us}] ${text} — Refs: ${acsOf(...ids)}, ${us}, ${ids.join(", ")} — Depends: ${allTdd}\n${sub("bun test " + verify, vis)}`).join("\n");
const allCode = CODE.map(([n]) => `T${pad(n)}`).join(", ");
const tail = `- [ ] T033 [DOC] [US-003] Documentar os commands, as tools, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de \`linux/docs/cli.md\`, com \`docs/comandos.md\` e a página \`docs/conceitos/proxmox.md\` — Refs: ${acsOf("FR-004", "FR-005")}, US-003, FR-004, FR-005 — Depends: ${allCode}
${sub("bun run docs:coverage", 1)}
- [ ] T034 [TEST] [US-003] Rodar \`bun run validate\`, \`bun run coverage\` e \`bun run docs:coverage\` pelo orquestrador, com a regressão de paridade em \`${FILES.mcp}\`, e registrar a evidência na seção 12 — Refs: ${acsOf("NFR-003")}, US-003, NFR-003 — Depends: T033
${sub("bun run validate", 0)}`;
