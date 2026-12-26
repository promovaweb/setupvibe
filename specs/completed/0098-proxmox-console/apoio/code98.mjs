const CODE = [
  [22, "US-001", "Implementar o endereço do console, o tipo de console de cada máquina e `console` no detalhe do guest e nos nós em `shared/proxmox/console.ts` e `shared/proxmox/resources.ts`", ["FR-001", "NFR-001", "NFR-002"], FILES.con, 0],
  [23, "US-002", "Implementar a sessão de texto pela API (pedido em `termproxy`, WebSocket, autenticação, protocolo, tecla de saída e modo do terminal) e a execução local de `qm terminal` e `pct console` em `shared/proxmox/console.ts`", ["FR-002", "FR-003", "NFR-001", "NFR-002"], FILES.att, 0],
  [24, "US-002", "Registrar os commands `proxmox guest console` e `proxmox node console` em `shared/commands/proxmox.ts`, com `--connection`, `--link` e `--json` só com `--link`", ["FR-001", "FR-002", "FR-003"], FILES.att, 0],
  [25, "US-003", "Expor `console` no esquema do guest e dos nós em `shared/service/api/routes/proxmox.ts`, marcar os dois commands como de terminal em `shared/service/api/operations/catalog.ts` e descrever tudo em `shared/service/api/openapi.ts`", ["FR-004", "NFR-001", "NFR-002"], FILES.api, 0],
  [26, "US-003", "Registrar a tool `proxmox_console` em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts`", ["FR-005", "NFR-002", "NFR-003"], FILES.mcp, 0],
  [27, "US-003", "Implementar a consulta do console, com o link e o command de terminal, em `web/src/modules/proxmox/ConsoleAccess.tsx`, com story e os dados em `mockup/data/proxmox.ts`", ["FR-006", "NFR-002"], FILES.web, 1],
  [28, "US-003", "Ligar o console em `web/src/modules/proxmox/GuestDetailPage.tsx` e o shell do nó em `web/src/modules/proxmox/ProxmoxPage.tsx`, os tipos em `web/src/lib/types.ts` e os textos em `web/src/modules/proxmox/console-messages.ts`", ["FR-006", "NFR-001"], FILES.web, 1],
  [29, "US-003", "Implementar o console na TUI em `shared/tui/proxmox-console.ts`, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência", ["FR-007", "NFR-001", "NFR-003"], FILES.tui, 1],
];
const code = CODE.map(([n, us, text, ids, verify, vis]) => `- [ ] T${pad(n)} [CODE] [${us}] ${text} — Refs: ${acsOf(...ids)}, ${us}, ${ids.join(", ")} — Depends: ${allTdd}\n${sub("bun test " + verify, vis)}`).join("\n");
const allCode = CODE.map(([n]) => `T${pad(n)}`).join(", ");
const tail = `- [ ] T030 [DOC] [US-003] Documentar os commands, a tool, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de \`linux/docs/cli.md\`, com \`docs/comandos.md\` e a página \`docs/conceitos/proxmox.md\` — Refs: ${acsOf("FR-004", "FR-005")}, US-003, FR-004, FR-005 — Depends: ${allCode}
${sub("bun run docs:coverage", 1)}
- [ ] T031 [TEST] [US-003] Rodar \`bun run validate\`, \`bun run coverage\` e \`bun run docs:coverage\` pelo orquestrador, com a regressão de paridade em \`${FILES.mcp}\`, e registrar a evidência na seção 12 — Refs: ${acsOf("NFR-003")}, US-003, NFR-003 — Depends: T030
${sub("bun run validate", 0)}`;
