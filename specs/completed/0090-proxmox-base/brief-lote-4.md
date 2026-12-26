# Brief do lote 4 da spec 0090: aba Proxmox na TUI

Você é um subagente. O orquestrador (terminal `t5rh`) revisa, valida e cuida
de Git, release e ClickUp. Você não faz `git add`, commit, push, tag nem
nada no ClickUp, e não edita a spec.

## Regras de trabalho

- Pasta de trabalho: `/home/luizeof/hub`, a raiz do Hub. Não troque o
  diretório da sessão. Rode os comandos do SetupVibe em subshell:
  `(cd setupvibe && <comando>)`.
- Só Bun e Node. Nada de Python.
- `/tmp` é memória nesta máquina: use `TMPDIR=$HOME/.cache/tmp` nos testes.
- Nunca rode a suíte inteira com `bun test` puro. Rode por arquivo:
  `(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test <arquivo> < /dev/null)`.
- O `bun run validate` fica com o orquestrador. Você pode rodar
  `(cd setupvibe && timeout 900 bun run typecheck < /dev/null)`.
- Nunca encerre processos por nome (`pkill`, `killall`).
- Código e nomes em inglês. Textos da TUI por `shared/tui/i18n.ts`, em
  português e inglês.
- Nenhum teste usa rede, Proxmox real, `pvesh`, o `service.db` real nem o
  cofre real: use o transporte falso e o banco temporário dos lotes 1 e 2.

## O que já existe

Os lotes 1 a 3 entregaram o núcleo (`shared/proxmox/`), os commands
(`shared/commands/proxmox.ts`), a API, o MCP e a página da web. Leia os
relatórios dos lotes anteriores na pasta da spec.

## Avisos dos lotes anteriores

- Em `shared/parity.ts`, a linha `proxmox` tem `owner: "SPEC-0090"` para o
  teste de paridade não cobrar a tela. Tire o `owner` quando a tela existir.
- A web põe o item Proxmox no menu pela edição enquanto a TUI não registra a
  tela (`web/src/app/modules.ts`, `PROXMOX_EDITIONS`). Registre a tela da TUI
  logo depois da de QEMU e antes do Docker, a mesma posição do menu da web.
  Se um teste da web (`web/tests/shell.test.tsx`, `views.test.tsx`) mudar de
  resultado por causa da ordem ou das teclas, não edite a web: anote no
  relatório.
- Rode um comando simples por vez, sem laços nem arrays do shell.

## Leia antes

1. `setupvibe/specs/in-progress/0090-proxmox-base/spec.md`: AC-020, AC-028,
   AC-029, FR-015 e a seção 10.
2. `/home/luizeof/hub/TUI.md` inteiro: é o padrão obrigatório das TUIs
   (cabeçalho em faixa, painéis com título na borda, resumo com medidores e
   barras, estado com símbolo, cor e palavra, listas com seleção de três
   sinais, grupos, filtro e seleção múltipla, ação com plano, confirmação,
   progresso vivo e resultado, tema por tokens, ícones com reserva, mouse
   espelhando o teclado, testes em todos os tamanhos de referência e quadros
   versionados). Rode a conferência do fim do arquivo antes de entregar.
3. As telas do Docker e da virtualização, que são o modelo:
   `setupvibe/shared/tui/docker*.ts`, `setupvibe/shared/tui/virtual*.ts` e os
   testes `shared/tests/tui-docker*.test.ts` e os de quadros.
4. Registro das telas: `shared/core/tui/screens/index.ts`,
   `shared/core/tui/screens/ids.ts`, `shared/core/config/settings.ts`, a Home
   da TUI (cartões numerados com resumo vivo) e o teste de paridade TUI × web
   (`shared/parity.ts` e `shared/tests/parity.test.ts`).

## Tarefas deste lote

T020, T042, T043 e T032 da seção 14.

1. Testes RED primeiro em `shared/tests/tui-proxmox.test.ts`, um caso por
   cenário com `// SPECSFY: AC-020`, `AC-028` e `AC-029`.
2. T032: a aba Proxmox em `shared/tui/proxmox.ts` (e auxiliares
   `shared/tui/proxmox-*.ts` se o arquivo crescer), registrada só nas
   edições com a capacidade `proxmox`:
   - painel de resumo com um medidor de CPU e um de memória por nó, total de
     VMs e contêineres ligados sobre o total e barras de uso do
     armazenamento;
   - painel de conexões com estado (símbolo, cor e palavra), aviso de TLS
     sem verificação, e as teclas de adicionar, testar e remover; adicionar
     abre os campos (nome, modo, URL, identificador do token, segredo em
     campo oculto, TLS) e remover pede o nome;
   - lista de VMs e contêineres agrupada por nó, com seleção, filtro por
     texto (nome, vmid, tags), filtro por tipo e estado, e o detalhe do item
     selecionado;
   - ações de energia pela mesma função dos commands: plano, confirmação
     (`stop` pede o vmid), progresso vivo enquanto a tarefa do Proxmox roda
     e resultado com UPID e estado novo;
   - estados: carregando, sem conexão (com a tecla de adicionar), conexão
     com erro, nó offline;
   - cartão Proxmox na Home com o resumo vivo, barra de teclas com chips e
     `?` e `q`, mouse espelhando o teclado.
3. Quadros de referência versionados da aba nos tamanhos de referência e a
   entrada de paridade TUI × web para os dados e ações do Proxmox.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/tui/proxmox.ts` e `setupvibe/shared/tui/proxmox-*.ts`
  (novos), `setupvibe/shared/tui/i18n.ts`
- `setupvibe/shared/core/tui/screens/index.ts`,
  `setupvibe/shared/core/tui/screens/ids.ts`,
  `setupvibe/shared/core/config/settings.ts` e o arquivo da Home da TUI
- `setupvibe/shared/parity.ts`, só para a paridade TUI × web
- `setupvibe/shared/tests/tui-proxmox.test.ts` (novo) e os quadros de
  referência
- pequenos ajustes em `setupvibe/shared/proxmox/*.ts` quando a tela precisar
  de uma função exportada; liste cada um no relatório
- testes existentes que quebrarem (lista de telas, Home, paridade, quadros):
  ajuste e liste cada um no relatório

Não toque em `shared/commands/`, `shared/service/`, `shared/mcp/`, web,
`migrations/`, docs, inventários nem na spec. Se precisar de outro arquivo,
pare e explique no relatório.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/parity.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez, os testes `tui-*`, os dos quadros da TUI e
`service-api-parity*`, e registre o resultado de cada um.

## Revisão visual

Confira bordas, espaçamentos, margens, padding e tipografia nos tamanhos de
referência de `TUI.md` e nos temas `terminal`, `night` e `day`, em todos os
estados. Registre no relatório o método, os estados e os ajustes.

## Relatório e aviso final

Escreva `setupvibe/specs/in-progress/0090-proxmox-base/relatorio-lote-4.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, a conferência de `TUI.md`, a revisão visual, testes antigos
ajustados e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5rh 'Lote 4 da 0090 (Proxmox TUI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0090-proxmox-base/relatorio-lote-4.md'
```
