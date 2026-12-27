# Relatório do lote 4 da spec 0101: acesso do Proxmox na TUI

O lote está pronto: a aba Proxmox da TUI lista, detalha, cria, altera e remove
usuários, grupos, papéis, tokens e permissões. Cobre T021, T022, T023 e T032
(AC-021, AC-022 e AC-023). Não houve Git, ClickUp nem mudança em commands,
serviço, MCP, web, manuais ou na spec.

## Escolhas

- **Tecla `-`.** Estava livre na aba e em `shared/parity.ts`, sai sem Shift e fica
  ao lado do `=` dos armazenamentos.
- No painel: `←` e `→` trocam de lista, `n` cria, `i` altera, `d` remove ou tira e
  `/` filtra por texto. O filtro vale para a lista aberta e some na troca.
- Só a lista aberta é lida. O detalhe de um usuário ou papel é lido à parte, e as
  opções de um formulário são lidas quando ele abre.
- Alterar uma permissão muda só `Propagar`. Mudar caminho, papel ou quem recebe é
  tirar a permissão e dar outra.
- Papel, usuário do token e quem recebe começam em `Escolha`, para ninguém dar
  `Administrator` sem querer.
- Ao dar permissão, a lista de tokens traz só os de privilégios separados.
- A confirmação do próprio acesso pede o nome da **conexão**.
- As permissões efetivas entraram depois, na tecla `p` (seção Complemento).

## Arquivos

Criados:

- `shared/tui/proxmox-access.ts` (381 linhas): pedidos, textos, planos e recusas.
- `shared/tui/proxmox-access-forms.ts` (255 linhas): campos e regras.
- `shared/tests/tui-proxmox-access.test.ts`: 69 casos (14 do AC-021, 19 do AC-022
  e 36 do AC-023).
- Dezesseis quadros em `shared/tests/tui-frames/`: `proxmox-access-users`,
  `-permissions`, `-grant` e `-token-result`, em 80x24, 100x30, 120x40 e 200x60.

Alterados:

- `shared/tui/proxmox.ts`: painel, detalhe, plano, resultado, teclas e mouse.
- `shared/tui/proxmox-form.ts`: grupos nas listas e opção `ask`, que começa sem
  escolha. Um texto longo não passa mais da borda do diálogo, e um formulário de
  até três campos dá mais linhas à lista em terminal baixo.
- `shared/tui/proxmox-data.ts`: `readAccess`, `readAccessMore`,
  `readAccessChoices` e `fix` opcional nas falhas.
- `shared/tui/i18n.ts`: textos em pt-BR e inglês, só nas tabelas da TUI.
- `shared/parity.ts`: teclas dos commands de acesso.

Nada mudou em `shared/proxmox/`. Nenhum teste antigo e nenhum quadro antigo
precisou de ajuste.

## Senha, segredo e próprio acesso

- A senha vai por `password-stdin`, no plano e na execução. Se o realm mudar para
  um que não guarda senha, a que foi digitada não vai. No erro, o formulário volta
  preenchido, sem ela.
- O segredo do token vive só no resultado. Sair dele, por qualquer caminho, apaga
  o valor, inclusive trocar de aba. Trocar tema ou idioma com o resultado aberto
  também pode fechá-lo; não testei esse caso.
- O valor falso aparece nos quatro quadros `proxmox-access-token-result`, porque
  eles mostram o próprio resultado. Os casos o procuram fora dali.
- Com o segredo na tela, o caminho do registro não é mostrado.

## RED

Antes do código: **0 passam, 69 falham**, quase todos com `is not on the screen`.
Na primeira rodada com o código, 47 passaram e 22 falharam. Ajustes nos casos
depois do RED:

- `enable` e `propagate` não vão no pedido quando valem o padrão do Proxmox; os
  casos esperavam `1`, e o servidor falso passou a gravar `enable: 1`;
- o texto do filtro sem resultado passou a ser o que a aba já usa;
- o caso de sair da aba usava a tecla `0`, que não leva à Home; agora clica em
  `Voltar`;
- o caso de textos longos descia uma linha a mais;
- o texto da lista vazia passou a ser procurado no quadro inteiro.

O caso de textos longos achou um defeito real: um e-mail comprido passava da borda
do formulário. Corrigi em `proxmox-form.ts`.

## Verificações

Última execução de cada arquivo, depois da última mudança de código. Tudo com 0
falhas e `TMPDIR=$HOME/.cache/tmp`.

| Arquivo ou comando | Resultado |
| --- | --- |
| `tui-proxmox-access` | 69 passam |
| `tui-proxmox-storage` | 69 passam (34 e 35, em duas partes) |
| `tui-proxmox-network` | 76 passam |
| `tui-proxmox-console` | 47 passam |
| `tui-proxmox-cloudinit` | 67 passam |
| `tui-proxmox-media` | 55 passam |
| `tui-proxmox-hardware` | 94 passam |
| `tui-proxmox-create` | 74 passam |
| `tui-proxmox-jobs` | 71 passam |
| `tui-proxmox-backups` | 44 passam |
| `tui-proxmox-lifecycle` | 38 passam |
| `tui-proxmox` | 38 passam |
| `core/tui` | 3 passam |
| Os treze juntos, num processo só | 745 passam em 343 s |
| `parity` | 3 passam |
| `tui-virtual` | 37 passam |
| `tui-service` | 6 passam |
| `tui` | 13 passam |
| `proxmox-access-mcp` | 15 passam |
| `service-api-parity-ops` | 12 passam |
| `web/tests/pin-wording.test.tsx` | 3 passam |
| `web-build` | 4 passam |
| `bun run typecheck` | sem erro |

**Diferenças em relação ao brief:**

- Rodei até cinco comandos ao mesmo tempo, em primeiro plano, e não um por vez,
  para reduzir a espera. O grupo dos treze também rodou junto com os leves.
- Cinco dos arquivos leves rodaram num laço do shell, que o brief pede para evitar.
- Numa rodada com cinco comandos juntos, dois casos de 200x60 de
  `tui-proxmox-storage` passaram do limite de 5 s. Repetidos sozinhos, passaram, e
  passaram de novo nas duas execuções da tabela. Numa máquina carregada, podem
  voltar a estourar.

## Revisão visual

- **Método:** leitura dos quadros de texto e um caso automático que confere a
  borda direita das linhas, textos sem tradução e texto da cor do fundo. Usei um
  teste temporário para capturar os estados abaixo e o apaguei depois.
- **Lidos em 80x24, 100x30 e 120x40** (temas `night`, `terminal` e `day`, um por
  tamanho): formulários de usuário, papel e token, planos de usuário, grupo, papel
  e token, papéis, falha, erro de leitura e lista vazia e incompleta. Em 200x60, li
  o começo dos quatro quadros de referência.
- **Caso automático:** os quatro tamanhos, com `night` e `terminal` em português e
  `day` em inglês, com nomes e campos longos.
- **Ajustes:** um valor não se separa mais do rótulo na lista; o comando do plano
  não quebra mais entre `--` e o nome da opção; a lista de privilégios em 80x24
  passou de três para oito linhas; as mensagens de falha quebram na margem.
- **Conferência do `TUI.md`:** atendida no que cabe ao painel, com duas ressalvas.
  As listas não têm grupos nem seleção múltipla, que existem só nos formulários. O
  `docs/tui.md` não estava na lista de arquivos deste lote.

## Não conferido

- Cores num terminal real: olhei os quadros em texto, sem captura colorida.
- Um servidor Proxmox real.
- `bun run validate`, que é do orquestrador, e os testes dos manuais (`docs-*`).

## Dúvidas

- Em 80 colunas a barra corta teclas: `/` não aparece na lista e `-` pode não
  aparecer nas máquinas. As teclas funcionam e estão na ajuda (`?`).
- As permissões efetivas agora existem na TUI, e não achei uso da rota delas em
  `web/src`. A paridade pede a mesma leitura na web, que está fora deste lote.

## Complemento: permissões efetivas

Pedido do orquestrador depois da entrega. As contagens desta seção substituem as
da tabela acima nos arquivos que se repetem.

- **Tela:** no usuário e no token, `p` ou o botão `[p] Permissões efetivas` abre
  um painel só de leitura, na largura toda, com os privilégios por caminho e por
  área. `Alcance` diz o que vale só naquele caminho.
- **Caminho:** `/` pede um caminho, com exemplos do servidor. A pergunta vai ao
  Proxmox, e não filtra a lista na tela, para que um caminho que só herda também
  tenha resposta. `Esc` limpa o caminho e, na segunda vez, volta à lista.
- **Estados:** carregando, vazio, vazio no caminho, erro e permissão negada, com a
  dica `Sys.Audit em /access`.
- **Onde não aparece:** grupo, papel e permissão.
- **Teclas:** `p` está na barra, na ajuda e em `shared/parity.ts`. Em terminal
  estreito a barra pode cortá-la; o botão continua no painel.

Arquivos: os mesmos módulos do lote (`proxmox.ts`, `proxmox-access.ts`,
`proxmox-access-forms.ts`, `proxmox-data.ts`, `i18n.ts` e `parity.ts`), os testes
e o quadro novo `proxmox-access-effective-100x30.txt`. Nada mudou em
`shared/proxmox/`. O botão novo mudou quadros deste lote, que regravei; nenhum
quadro anterior ao lote mudou.

**RED:** 0 passam, 8 falham. O caso da paridade falhava também por procurar o
command no campo errado, o que corrigi. O caso antigo que esperava só `-` nas
leituras passou a aceitar `p` nesta.

**Defeito encontrado:** um título de formulário mais largo que o diálogo não era
desenhado. Acontecia com nomes longos na tela nova e podia acontecer em
`Alterar`. O nome agora é cortado com sinal nos dois.

| Arquivo ou comando | Resultado |
| --- | --- |
| `tui-proxmox-access` | 77 passam (22 do AC-021, 19 do AC-022 e 36 do AC-023) |
| Os treze juntos, num processo só | 753 passam em 336 s |
| `parity` | 3 passam |
| `web-build` | 4 passam |
| `bun run typecheck` | sem erro |

**Diferença em relação ao pedido:** os comandos rodaram ao mesmo tempo, cada um na
sua chamada e em primeiro plano, e não um por vez. A orientação da sessão era
dividir e rodar juntas as verificações demoradas. Nenhum caso passou do limite de
tempo.

**Revisão visual:** li o quadro de 100x30. O caso de textos longos agora inclui o
painel e o pedido de caminho, nos quatro tamanhos e nos três temas.

**Não refeito:** `pin-wording`, `tui-virtual`, `tui-service`, `tui`,
`proxmox-access-mcp` e `service-api-parity-ops`, que não estavam no pedido.
