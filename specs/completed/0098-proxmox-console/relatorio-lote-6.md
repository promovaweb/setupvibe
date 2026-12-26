# Relatório do lote 6 da spec 0098: aviso de login do contêiner e modo shell

Data: 2026-12-26. Sem Git, sem ClickUp e sem edição da spec.

## Resultado

- **Login do contêiner.** CLI (antes da sessão e em `--link`), TUI (painel
  antes da sessão) e web (bloco Console) avisam que o console pede o login do
  contêiner e que, sem senha criada, a entrada é pelo nó, com
  `pct enter <vmid>`.
- **Saída no modo shell.** Numa conexão local, um contêiner com `cmode: shell`
  mostra `exit` no lugar de `Ctrl+A` e `q`, na CLI e na TUI, e não traz o aviso
  de login. Pela API, a saída continua `Ctrl+]` em todos os modos.
- **Campo `mode`.** Entrou no `console` do guest: `tty`, `console` ou `shell`,
  e `null` em VM. Vem da configuração que o detalhe já lia, sem requisição a
  mais.

Um ponto pede a sua decisão: o código de saída no modo shell, em "Dúvida".

## RED observado

Com os testes e a fixture prontos e sem código:

| Arquivo | Pass | Fail |
| --- | --- | --- |
| `proxmox-console` | 8 | 4 |
| `proxmox-console-attach` | 20 | 3 |
| `tui-proxmox-console` | 45 | 2 |
| `web/tests/modules/proxmox-console` | 17 | 1 |

O segundo caso novo da web, sobre a ausência do aviso, já passava antes do
código. No `proxmox-console`, uma das falhas é o caso antigo do AC-001, que
ganhou `mode`.

## Arquivos alterados

- Núcleo e CLI: `shared/proxmox/console.ts`, `shared/proxmox/resources.ts` e
  `shared/commands/proxmox.ts`.
- API e MCP: `shared/service/api/routes/proxmox.ts`,
  `shared/service/api/openapi.ts` e a descrição de `proxmox_console` em
  `shared/mcp/tools.ts`.
- TUI: `shared/tui/proxmox-console.ts`, `shared/tui/i18n.ts` e os quatro
  quadros `proxmox-console-*` (80x24, 100x30, 120x40 e 200x60). Os quadros
  `proxmox-console-no-serial-*` não mudaram.
- Web: `ConsoleAccess.tsx`, `console-messages.ts`,
  `ConsoleAccess.stories.tsx` (variante `ContainerShell`), `lib/types.ts`,
  `web/tests/redesign-routes.json` (hash e nota),
  `web/tests/modules/fixtures.ts` e `mockup/data/proxmox.ts` (amostra
  `container-shell`).
- Testes do console: os quatro arquivos do brief, com 10 casos novos: 3 de
  AC-002, 3 de AC-007, 2 de AC-016 e 2 de AC-019.
- Manuais, em português e inglês: `cli.md`, `mcp.md` e `tui.md` das quatro
  edições, `docs/conceitos/proxmox.md` e `docs/en/concepts/proxmox.md`.

`web/dev/preview.ts` não precisou mudar.

## Testes antigos ajustados

Só para incluir `mode` em comparações por inteiro:

- `proxmox-console.test.ts`: um caso de AC-001;
- `proxmox-console-api.test.ts`: quatro comparações, em AC-010 e nos casos que
  leem o console das máquinas;
- `proxmox-console-mcp.test.ts`: uma comparação.

## Verificações

Última execução de cada uma, sobre o código final:

| Verificação | Resultado |
| --- | --- |
| `proxmox-console` | 12 pass, 0 fail |
| `proxmox-console-attach` | 23 pass, 0 fail |
| `proxmox-console-api` | 10 pass, 0 fail |
| `proxmox-console-mcp` | 11 pass, 0 fail |
| `tui-proxmox-console` | 47 pass, 0 fail |
| `tui-proxmox` | 38 pass, 0 fail |
| `proxmox-resources` | 14 pass, 0 fail |
| `service-api-openapi` | 3 pass, 0 fail |
| `web/tests`, 64 arquivos | 733 pass, 0 fail |
| `web-build` | 4 pass, 0 fail |
| `remote-docs` | 17 pass, 0 fail |
| `docs-cli-reference` | 28 pass, 0 fail |
| `docs-mcp-reference` (extra) | 14 pass, 0 fail |
| `docs-coverage` (extra) | 20 pass, 0 fail |
| `proxmox-api` (extra) | 15 pass, 0 fail |
| `proxmox-mcp-parity` (extra) | 10 pass, 0 fail |
| `mcp-tools` (extra) | 20 pass, 0 fail |
| `bun run docs:coverage` | 100% em todas as edições e idiomas |
| `bun run typecheck` | sem erros |
| `markdownlint-cli2` nos 26 manuais | 0 problemas |

**Desvio do brief:** ele pede um comando por vez, sem laços nem grupos
simultâneos. Rodei os testes por arquivo com até três processos juntos e
`web/tests` em quatro partes simultâneas (236, 121, 228 e 148 casos), porque a
sessão recebeu uma instrução de sistema para encurtar os comandos lentos. Usei
também laços e scripts de shell. As partes cobrem os 64 arquivos.

## Revisão visual

- **Web**: `web/dev/preview.ts` com Playwright, em 1440, 1024 e 390 px, nos
  temas `night` e `day`, com o contêiner em `tty` e em `shell`. Medido nas 12
  combinações: nenhuma rolagem horizontal, nenhum erro de JavaScript, aviso
  presente em `tty` e ausente em `shell`. Olhei duas capturas: `night` em
  1440 px e `day` em 390 px, ambas em `tty`. O modo `shell` foi simulado na
  resposta da API.
- **TUI**: li o quadro de 80x24 e parte do de 120x40. Em 80x24 o aviso ocupa
  três linhas, e a tecla de saída e o botão seguem visíveis; o endereço do
  navegador passou a pedir rolagem.

As capturas e os scripts estão em `~/.cache/tmp/sv98-l6/`. Os servidores que
abri na porta 7498 foram encerrados pelo PID.

## Conferido nos fontes do Proxmox

Nas cópias públicas que o lote 5 deixou em `~/.cache/tmp/pve98/`:

| `cmode` | O que o Proxmox roda | Escape em `pct console` |
| --- | --- | --- |
| `tty` (padrão) | `lxc-console -n <vmid>` | `Ctrl+A` e `q` |
| `console` | `lxc-console -n <vmid> -t 0`, em `/dev/console` | `Ctrl+A` e `q` |
| `shell` | `lxc-attach --clear-env -n <vmid>`, sem login | nenhum |

- `get_console_command` (`PVE/LXC.pm`) escolhe o programa e só repassa a tecla
  de escape ao `lxc-console`. `pct console` (`pct.pm`) usa `^a` por padrão.
- `termproxy` (`PVE/API2/LXC.pm`) usa a mesma função com escape `-1`, que
  desliga a tecla. Por isso, pela API, `cmode` só muda o login.
- `PVE/LXC/Create.pm` grava `cmode: console` num contêiner criado de imagem OCI
  com programa de início próprio.

## Escolhas

- O aviso só aparece quando o console abre agora: some na máquina desligada e
  no modelo.
- Um `cmode` desconhecido é tratado como `tty`.
- Na web, o texto diz "criado sem login por console", por causa de
  `pin-wording.test.tsx`.
- `troubleshooting.md` não mudou: já ensina `pct enter` e `passwd`.

## Não conferido

- Nenhum Proxmox real, nem `pct console` ou `lxc-attach` reais.
- No modo `console`, o aviso supõe um login em `/dev/console`. Num contêiner de
  imagem OCI, ali pode aparecer só a saída do programa.
- Mockup e Storybook no navegador, o tema `terminal` da web e a interface em
  inglês.
- `bun run validate`. O comentário de `resources/js/pages/proxmox-guest.tsx`
  não cita a amostra `container-shell`, por estar fora da lista de arquivos.

## Dúvida

No modo shell, `exit` costuma devolver o código do último comando digitado. Se
ele falhou, a CLI e a TUI devem mostrar a sessão como encerrada com erro, mesmo
com a pessoa tendo saído do jeito indicado. É dedução a partir do
`lxc-attach`, sem teste real. Mantive a regra de AC-007, em que o command sai
com o código do programa. Se quiser, o modo shell pode tratar qualquer código
como sessão encerrada.
