# Relatório do lote 4: snapshots, clone e remoção na TUI

Spec 0091, tarefas T024, T025, T026 e T039 (AC-024, AC-025, AC-026).
Código pronto e testes do lote verdes. Nada foi testado contra um Proxmox real.

## O que a tela faz

- **Snapshots (`p`)**: painel com nome, data em UTC, descrição e "com memória".
  Em terminal alto fica abaixo do detalhe; em terminal baixo (80x24 e 100x30)
  ocupa o lugar do detalhe, e `Esc` volta para as máquinas.
- **Criar (`n`)**: formulário, plano e confirmação com a mesma tecla.
- **Voltar (`b`) e apagar (`d`)**: pedem o nome do snapshot digitado.
- **Clonar (`l`)**: formulário com o próximo ID livre preenchido por um
  `--dry-run`. O ID mostrado no plano é o usado na execução. Depois do clone, a
  máquina nova fica selecionada.
- **Remover (`d`, com o foco nas máquinas)**: pede o ID digitado, lista os
  discos e tem a opção `--purge` em `Tab` ou clique.
- Plano recusado ou cancelado preserva o que foi escrito no formulário.

## Arquivos

Criados:

- `shared/tui/proxmox-lifecycle.ts`: teclas, pedidos, regras e campos.
- `shared/tui/proxmox-form.ts`: formulário de criar e clonar.
- `shared/tests/tui-proxmox-lifecycle.test.ts`: 37 testes.
- `shared/tests/tui-frames/proxmox-snapshots-{80x24,100x30,130x40,200x60}.txt`.

Alterados:

- `shared/tui/proxmox.ts`: painel, ações, teclas, plano, progresso e resultado.
- `shared/tui/proxmox-data.ts`: `readSnapshots`; erro 5xx e tarefa que passou do
  tempo com mensagem própria; valores com espaço entre aspas na linha de comando.
- `shared/tui/i18n.ts`: textos `px.*` em pt-BR e inglês.
- `shared/parity.ts`: só as teclas `p`, `n`, `b`, `d`, `l` e `d`.

Nenhum arquivo de `shared/proxmox/` precisou de ajuste.

## RED observado

`tui-proxmox-lifecycle.test.ts` antes do código: **0 passaram, 37 falharam**. Na
primeira execução, 9 falhas vinham da fixture (texto que quebra em 80 colunas);
corrigida a espera, as 37 passaram a falhar por interface ausente. O recuo do
texto quebrado teve um RED próprio, no teste de apagar snapshot.

Ajustes nos testes novos depois do RED, sem retirar requisito:

- a tecla da fixture era `RIGHT` e o nome certo é `ARROW_RIGHT`, e um passo
  repetido no formulário de clone saiu;
- texto que quebra em painel estreito é lido sem as quebras (`flat`);
- o clique e a ausência do snapshot `limpo` usam a descrição, porque o nome
  também aparece em "Criado a partir de limpo";
- o teste de remoção com `--purge` roda em 200x60, onde a opção cabe na linha;
- maiúscula inicial de "só existe a partir de um modelo";
- a cor de `✗` e a de `com erro` são conferidas em separado, por serem dois
  trechos.

## Comandos e resultados

Rodados em `setupvibe/`, com `TMPDIR=$HOME/.cache/tmp`.

| Comando | Resultado |
| --- | --- |
| `bun run typecheck` | exit 0 |
| `bun test` `tui-proxmox-lifecycle` | 37 passaram |
| `bun test` `tui-proxmox` | 38 passaram |
| os dois acima com `core/tui.test.ts` | 78 passaram |
| `parity`, `proxmox-mcp-parity`, `proxmox-lifecycle-mcp`, `service-api-parity-ops` | 39 passaram |
| `tui-virtual`, `tui-service` | 43 passaram |
| `tui.test.ts` | 13 passaram |
| `tui-states`, `tui-mouse`, `tui-semantic-icons`, `tui-inline-code` | 27 passaram |

## Revisão visual

- **Método**: teste temporário, já apagado, com 18 estados em 80x24, 100x30,
  130x40 e 200x60, nos temas `terminal`, `night` (pt-BR) e `day` (inglês): 216
  quadros. Em todos, conferência automática da borda direita; em `night` e
  `day`, também de texto com a mesma cor do fundo. Li uma amostra dos quadros
  nos quatro tamanhos, com os 18 estados em 80x24.
- **Estados**: detalhe, painel, vazio, erro 500, sem permissão, 30 snapshots com
  nome longo, modelo, formulário com erro, plano, em andamento, criado, voltar,
  clone completo e ligado, clonado, remover, remoção recusada e tarefa com falha.
  "Lendo" aparece nos quadros de 130x40 e 200x60.
- **Ajustes**: altura dos dois painéis da direita dada de forma explícita (o
  detalhe cobria os snapshots); duas linhas a mais para a descrição inteira do
  item selecionado; texto quebrado com recuo alinhado ao texto, como pede o
  `TUI.md`.
- **Resultado**: bordas, espaços, margens e quebras sem corte nem sobreposição.
  Depois do ajuste de recuo, só os 54 quadros de 80x24 foram capturados de novo.
  Família e tamanho de fonte são do terminal.
- **`TUI.md`**: itens aplicáveis à aba atendidos, exceto `docs/tui.md`, que é do
  lote 5.

## Testes antigos ajustados

- `shared/tests/tui-proxmox.test.ts`: o cluster falso responde a rota
  `/snapshot` com lista vazia.
- `shared/tests/tui-frames/proxmox-{80x24,100x30,130x40,200x60}.txt`: regravados
  com os botões e o painel novos.

## O que não foi conferido

- Proxmox real.
- Cores vistas em imagem ou num terminal real; a conferência foi por texto e
  pelos valores de cor.
- `bun run validate`, `bun run screenshots` e a suíte completa, que são do
  orquestrador.

## Dúvidas e observações

- A ajuda de permissão na leitura (`px.err.forbidden`) e na conexão
  (`px.help.3`) cita só `PVEAuditor` e `PVEVMUser`. Confirme no lote 5 se esses
  papéis bastam para snapshot, clone e remoção.
- O motivo devolvido pelo Proxmox aparece em inglês, abaixo da causa traduzida.
- Em 80x24 o plano de remoção não cabe inteiro: os discos ficam abaixo da
  opção de limpeza e pedem rolagem (`PgDn`).

## Revisão do orquestrador

Lote aceito em 25/12/2026, com uma correção minha. O caso "AC-025 in a short
terminal the disks are reached with PgDn while the ID is typed" falhava em
toda execução (37 passando, 1 falha): com o campo de confirmação em foco, as
teclas PgUp e PgDn não chegavam à tela. O campo passou a tratá-las e a rolar
o plano (`shared/tui/proxmox.ts`). O relatório acima conta 37 testes; o
arquivo tem 38.

Depois da correção rodei `bun run typecheck` (sem erros) e nove arquivos de
TUI e paridade juntos: 164 passando, 0 falhas.

No lote 5, as dicas de permissão das telas (`PVEAuditor`, `PVEVMUser`) ficam
como estão; os manuais explicam os privilégios a mais.
