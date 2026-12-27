# Relatório do lote 5: manuais do acesso do Proxmox

Os manuais do acesso estão escritos em pt-BR e en nas edições `remote`, `omarchy`, `linux` e `server`. A cobertura está em 100% e todas as verificações do brief passaram. Nenhum código, spec, commit ou tarefa do ClickUp foi alterado. São 44 arquivos `.md`, todos já existentes, e este relatório.

## Arquivos alterados

| Arquivo | O que entrou |
| --- | --- |
| `cli.md` das quatro edições, pt-BR e en | seções dos 22 commands e dos 6 grupos de `proxmox access`, entre `proxmox storage remove` e `about` |
| `mcp.md` das quatro edições, pt-BR e en | `proxmox_access` e `proxmox_access_action`; contagem de 93 para 95 (Linux e Server) e de 96 para 98 (Omarchy) |
| `tui.md` das quatro edições, pt-BR e en | tecla `-`, painel **Acesso** e "doze painéis" |
| `troubleshooting.md` das quatro edições, pt-BR e en | 11 problemas novos e os privilégios do acesso em "Servidor Proxmox recusado"; na Remote, dentro das linhas existentes (257 linhas) |
| `docs/comandos.md` e `docs/en/commands.md` | linhas da tabela e entrada de cada command e grupo |
| `docs/comandos/README.md` e `docs/en/commands/README.md` | gerados por `bun run docs:catalog` |
| `docs/conceitos/proxmox.md` e `docs/en/concepts/proxmox.md` | seção Acesso, dois passos a passo, segredos, proteções, privilégios por operação e "O que fica para depois" |
| `docs/conceitos/README.md` e `docs/en/concepts/README.md` | resumo do módulo |
| `docs/user/04`, `08`, `11` e `12` | tela da TUI, tools, problemas, glossário, seção da web, 11 rotas, operações e contagens (75, 69 e quarenta) |

## Verificações

| Comando | Resultado |
| --- | --- |
| `bun run docs:catalog --check` | OK, 114 itens e 16 kits |
| `bun run docs:coverage` | 100% em todas as edições e idiomas |
| `bun test shared/tests/docs-coverage.test.ts` | 20 passaram, 0 falharam |
| `bun test shared/tests/docs-cli-reference.test.ts` | 28 passaram, 0 falharam |
| `bun test shared/tests/docs-mcp-reference.test.ts` | 14 passaram, 0 falharam |
| `bun test shared/tests/remote-docs.test.ts` | 17 passaram, 0 falharam |
| `bun test shared/tests/service-docs-chapter.test.ts` | 12 passaram, 0 falharam |
| `npx markdownlint-cli2`, em `docs/` e nos `docs/` das quatro edições | 0 problemas em 473 arquivos |

As contagens vieram do binário: 95 tools na Linux por stdio e 101 por HTTP com o Docker ligado, 40 delas do Proxmox.

## Achados no código

Nada foi corrigido, porque o lote é só de documentação.

1. **A dica do token novo pode não bastar.** `shared/proxmox/access.ts:1062` manda dar um papel só ao token. No Proxmox, um token com privilégios separados só pode o que o usuário dele também pode (`RPCEnvironment.pm`, "intersect user and token permissions"), exceto quando o usuário é o `root@pam`. Com `ana@pve` sem permissão, seguir a dica deixa o token sem poder nada. O mesmo vale para `px.ac.noPower` (`shared/tui/i18n.ts:2455` e `5000`) e `pve.ac.noPower` (`web/src/modules/proxmox/access-messages.ts:199` e `419`). Sugestão: citar também o usuário. Os manuais já mandam dar o papel aos dois.
2. **Exemplos errados na ajuda.** O token dos exemplos chama-se `setupvibe`, e a ajuda acrescenta a edição depois da palavra. `token create --help` mostra `ana@pve setupvibe linux --comment ...`, que não é um command válido. Origem em `shared/commands/proxmox.ts:3031`; as linhas `3094` e `3118` usam o mesmo nome, mas não rodei a ajuda delas. Sugestão: outro nome, como `painel`, usado nos manuais.
3. **Rótulo diferente em inglês.** A TUI diz `Keep as connection` (`shared/tui/i18n.ts:5024`), e a web, `Keep as a connection` (`access-messages.ts:361`).

## Privilégios conferidos na fonte

Fonte: ramo `master` de `proxmox/pve-access-control`. Os privilégios citados pelo código batem com ela. Três diferenças, sem erro nos manuais:

- `User.Modify` e `Sys.Audit` também valem em `/access/groups/<grupo>`, para os usuários daquele grupo. Os manuais citam só `/access/groups`, que cobre todos.
- Sem `Permissions.Modify`, quem tem `VM.Allocate` na máquina, por exemplo, ainda pode dar papéis com privilégios que ele próprio tem. Os manuais citam só `Permissions.Modify`.
- As exigências extras do token sem privilégios separados são as da `master`. Não conferi em qual versão publicada do Proxmox elas entraram.

## Não conferido

- Nada rodou contra um Proxmox real. As saídas vêm do código e da ajuda, e os commands `pveum` não foram executados.
- A TUI e a web não foram abertas: teclas e rótulos vêm do código e dos arquivos de textos.
- `bun run validate`, `screenshots` e `screenshots-fresh` não foram rodados.

## Desvios do brief

- Na leitura inicial, um `cd` deixou a sessão em `setupvibe/`; voltei à raiz. Depois, vários blocos entraram em `setupvibe/` e voltaram no próprio comando, em vez de usar subshell.
- Encadeei comandos, usei laços do shell em leituras e `sed` em alguns ajustes, contra a regra de um comando simples por vez.
- As verificações rodaram uma por vez na primeira passada. A repetição final, depois dos últimos ajustes, rodou até quatro ao mesmo tempo, por instrução recebida na sessão. Os resultados da tabela são dessa repetição.
- Os textos saíram de geradores em Node, em `~/.cache/tmp/l5/`, fora do repositório. A pasta também tem os fontes baixados do Proxmox e pode ser apagada.
