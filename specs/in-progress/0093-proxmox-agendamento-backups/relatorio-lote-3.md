# Relatório do lote 3 da spec 0093

## RED observado

Com tipos, fixture e rotas do harness prontos e nenhum componente novo,
`web/tests/modules/proxmox-jobs.test.tsx` deu **0 passam, 20 falham**: 7 casos
em AC-023, 5 em AC-024, 5 em AC-025 e 3 em AC-026.

## Fechamento pelo orquestrador

O subagente parou antes do fim: a guarda de `rm` barrou um
`rm -f $D/*themeday*` (variável possivelmente vazia), o orquestrador recusou
o comando pelo `hc keys` e o subagente não aceitou retomar sem a pessoa
digitar no terminal dele. O orquestrador (`t5zj`) fechou a aba e terminou o
lote. Tudo abaixo foi rodado pelo orquestrador em 26/12/2026.

### Arquivos

Criados: `web/src/modules/proxmox/JobList.tsx` (com `JobDetail`),
`JobForm.tsx`, `JobRemoveDialog.tsx`, `JobSection.tsx`,
`BackupEditDialog.tsx`; as stories `JobList`, `JobDetail`, `JobForm`,
`JobRemoveDialog`, `JobSection` e `BackupEditDialog` em
`web/src/components/proxmox/`; e `web/tests/modules/proxmox-jobs.test.tsx`.

Alterados: `web/src/modules/proxmox/model.ts`, `ProxmoxPage.tsx`,
`BackupSection.tsx`, `BackupList.tsx`, `web/src/lib/api.ts`, `types.ts`,
`web/src/i18n/web-messages.ts`, `mockup/data/proxmox.ts`,
`resources/js/lib/mockup-shell.tsx`, `resources/js/pages/proxmox.tsx`,
`web/dev/preview.ts`, `web/tests/harness.tsx`, `web/tests/modules/fixtures.ts`,
`web/tests/redesign-routes.json`, `INTERFACE.md` e as stories
`BackupDetail` e `ProxmoxPage`.

### Comandos

| Comando | Resultado |
| --- | --- |
| `bun test web/tests/modules/proxmox-jobs.test.tsx`, cinco vezes seguidas | 20 passam, 0 falham, nas cinco |
| `bun test web/tests/modules` | 167 passam, 0 falham |
| `bun test web/tests` | 615 passam, 0 falham |
| `bun run typecheck` | sem erros |

`web/tests/modules` e o typecheck rodaram de novo depois do ajuste do botão
do aviso, com o mesmo resultado.

### Decisões do subagente, registradas por ele na parada

- `protected` vai como texto (`"true"` ou `"false"`), que o catálogo aceita
  e que aciona a confirmação digitada com `"false"`.
- O toggle da linha abre o plano da operação antes de aplicar a mudança; o
  estado novo fica na linha só depois do sucesso.
- O pool é campo de texto livre, porque a API não lista pools.
- A retenção tem três opções: guardar todos, quantidades e a do
  armazenamento.
- A asserção do texto de backup protegido mudou em
  `web/tests/modules/proxmox-backups.test.tsx`.

### Ajuste do orquestrador

O botão do aviso das máquinas sem backup tinha o mesmo texto visível do
botão do cabeçalho (Novo agendamento) e só o nome acessível diferente.
Passou a mostrar `Agendar estas máquinas` (`Schedule these machines`), sem
`aria-label`, em `JobSection.tsx`, no i18n e no teste de AC-025.

### Revisão visual

Método: Storybook na porta 6106, capturas com o Playwright e medição de
estouro horizontal em cada captura (largura do documento e elementos com
rolagem). Nenhuma captura acusou estouro.

- Tema `day`: `JobList` (padrão, vazio, toggle em andamento, valores
  longos), `JobSection` (padrão, com aviso, vazio, erro), `JobForm`
  (criação e edição), `JobRemoveDialog`, `BackupEditDialog` (desproteger) e
  `JobDetail`, em 1440 px, e os principais em 1024 e 390 px.
- Tema `night`: `JobList` (padrão e toggle em andamento) e `JobSection`
  (com aviso e vazio), em 1440, 1024 e 390 px.
- Tema escuro padrão: revisão do subagente em 1440, 1024 e 390 px, com a
  correção da rolagem lateral da tabela.

Conferido nas capturas lidas: bordas e raios dos painéis, espaçamento do
cabeçalho da seção, quebra do ID longo na coluna e no cartão de 390 px,
estado com símbolo e palavra ao lado do toggle, foco visível no primeiro
campo do diálogo e o aviso em cor de alerta com texto legível.

### Não conferido

- O toggle com operação que falhou e o cancelado só pelos testes de
  AC-025, sem captura.
- O tema `terminal` da web e o mockup em `/proxmox` depois dos últimos
  ajustes; o `bun run screenshots` do fechamento cobre a rota.
- O plano da operação aparece em inglês dentro do diálogo em português,
  como nas specs 0091 e 0092.

### Limpeza

Storybook (PID 136291) e preview (PID 160774) encerrados pelo PID; os
scripts temporários `.l3-*.mjs` de `node_modules/` apagados por caminho
literal.
