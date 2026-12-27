# Relatório do lote 5: manuais das redes do nó

Cobertura em 100% em todas as edições e nos dois idiomas. Nenhum código, CSS, migration ou spec foi alterado, e não houve Git nem ClickUp.

## Arquivos alterados

Foram 44 arquivos `.md` alterados e este relatório criado.

- `remote`, `omarchy`, `linux` e `server`, em `docs/` e `docs/en/`:
  - `cli.md`: grupo `proxmox network` e os sete commands, entre `bridges` e `storage`. Os textos vizinhos que mandavam criar bridge no Proxmox agora apontam para `proxmox network`.
  - `mcp.md`: `proxmox_network` e `proxmox_network_action`, e a contagem de tools (91 na Linux e na Server, 94 na Omarchy; a Remote não cita número).
  - `tui.md`: tecla `;`, o painel **Rede** e "dez painéis".
  - `troubleshooting.md`: nove problemas novos e `Sys.Modify` na lista de privilégios. Na Remote, tudo entrou em linhas existentes, por causa do limite de 260 linhas.
- `docs/comandos.md` e `docs/en/commands.md`: tabela e oito entradas.
- `docs/comandos/README.md` e `docs/en/commands/README.md`: gerados por `docs:catalog`.
- `docs/conceitos/proxmox.md` e `docs/en/concepts/proxmox.md`: seção **Rede do nó**, privilégios, papel próprio `SetupVibeRede` e "O que fica para depois".
- `docs/conceitos/README.md` e `docs/en/concepts/README.md`: resumo do módulo.
- `docs/user/` 04, 08, 11 e 12. Não existe `docs/en/user/`, então não há espelho.

`configuration.md` e `exit-codes.md` ficaram como estavam: não há chave nem código novo.

## Comandos rodados

| Comando | Resultado |
| --- | --- |
| `bun run docs:catalog` | 2 arquivos atualizados |
| `bun run docs:catalog --check` | OK |
| `bun run docs:coverage` | 100% em todas as linhas |
| `docs-coverage.test.ts` | 20 passaram |
| `docs-cli-reference.test.ts` | 28 passaram |
| `docs-mcp-reference.test.ts` | 14 passaram |
| `remote-docs.test.ts` | 1 falha na primeira vez, pela palavra `laboratorio` num exemplo; trocada, 17 passaram |
| `service-docs-chapter.test.ts` | 12 passaram |
| `markdownlint-cli2` em `docs/` e nas quatro edições | 473 arquivos, 0 problemas |
| links e âncoras dos arquivos alterados (script próprio) | nenhum quebrado |
| `mcp --list` na Linux e na Server | 91 tools, 36 do Proxmox |
| `mcp --list --http` na Linux | 97 tools: 71 e as 26 de Docker |
| `proxmox network list` sem conexão, com pasta de dados isolada | sai com 6 |
| `proxmox network apply --expect abc --dry-run` | sai com 2 |

Os testes e as verificações finais rodaram ao mesmo tempo, e não um por vez como o brief pede, por instrução recebida na sessão para encurtar comandos lentos. Depois da troca de `laboratorio` e de dois ajustes de texto, que só tocaram os `cli.md`, repeti catálogo, cobertura, `docs-cli-reference`, `remote-docs` e lint. Os outros três testes não foram repetidos.

## Privilégios conferidos nos fontes do Proxmox

Fontes: `PVE/API2/Network.pm` (atual e da versão 8), baixado no lote 1, e `PVE/AccessControl.pm`, do ramo `master`.

- Listar interfaces: qualquer usuário autenticado. Ler uma interface pela rota dela pede `Sys.Audit`.
- Criar, alterar, remover, aplicar e descartar: `Sys.Modify` em `/nodes/<nó>`.
- Bridges: somem da lista sem `SDN.Audit` ou `SDN.Use` na zona `localnetwork`, sem erro. Só `root@pam` escapa da regra.
- `Sys.Modify` só está em `Administrator`. `PVEAuditor` tem `Sys.Audit` e `SDN.Audit`, e `PVESDNUser` tem `SDN.Use` e `SDN.Audit`.
- `ifupdown2` ausente faz a API recusar antes de abrir a tarefa.

Nada divergiu do que a spec e os lotes anteriores registram. O `AccessControl.pm` da versão 8 não foi conferido: o endereço que tentei não existe.

## Achados no código

1. `shared/tui/i18n.ts:1576` e `:3728` (`px.cr.noBridge`): a criação de máquina ainda manda criar a bridge no Proxmox, em System e Network. Agora dá para criar pela tecla `;`.
2. `web/src/modules/proxmox/network-messages.ts:37` e `:174` (`pve.nw.forbidden.fix`): a dica cita criar, editar, remover e aplicar, mas não cita **Descartar**, que pede o mesmo `Sys.Modify`.
3. As dicas da web (mesmas linhas) e da TUI (`shared/tui/i18n.ts:2156` e `:4304`) pedem um papel com `Sys.Modify` no nó sem dizer que ele também precisa de `Sys.Audit`. Um papel dado em `/nodes/<nó>` substitui o de `/`, e a leitura do nó pode parar. Os manuais explicam isso.

## O que não foi conferido

- Nada rodou contra um Proxmox real. As saídas descritas vêm do código e dos testes.
- Os comandos `pveum` e `apt install ifupdown2` não foram executados.
- `bun run screenshots`, `screenshots-fresh` e `bun run validate` ficaram com o orquestrador.
