# Relatório do lote 4 da spec 0097: cloud-init do Proxmox na TUI

Tarefas T025, T026, T027 e T036. Sem Git, ClickUp nem edição da spec.

## Resultado

A VM selecionada no módulo Proxmox abre a tela de cloud-init com a tecla `,`
ou pelo botão `[,] Cloud-init` do detalhe. A tela mostra unidade, usuário,
senha (definida ou não), chaves SSH, rede de cada placa, DNS, domínio,
atualização de pacotes, pendências e avisos. As ações da lista mudam com o
estado: editar, adicionar unidade, regenerar imagem, ver configuração e
remover unidade. As que alteram a VM passam por plano, confirmação, progresso
e resultado, pelos comandos registrados (`runProxmox`).

## Arquivos

Criados:

- `shared/tui/proxmox-cloudinit.ts`: textos, campos, conferências, planos,
  resultados e recusas do cloud-init.
- `shared/tests/tui-proxmox-cloudinit.test.ts`: 67 testes.
- `shared/tests/tui-frames/proxmox-cloudinit-*.txt`,
  `proxmox-cloudinit-form-*.txt` e `proxmox-cloudinit-dump-*.txt`: 12 quadros,
  em 80×24, 100×30, 120×40 e 200×60.

Alterados:

- `shared/tui/proxmox.ts`: painel, foco, teclas, mouse, formulários e a linha
  "Cloud-init" no detalhe.
- `shared/tui/proxmox-form.ts`: opção `long`, que rola formulários com lista de
  marcação e desconta a margem interna do diálogo em terminais altos.
- `shared/tui/i18n.ts`: tabela com os textos que só a TUI usa.
- `shared/parity.ts`: tecla `,` nas cinco linhas do cloud-init e o comentário.
- 28 quadros já existentes, porque o detalhe da VM ganhou um botão: `proxmox`,
  `-backups`, `-boot`, `-create-ct`, `-create-vm`, `-disk-add`, `-disk-move`,
  `-disk-remove`, `-media`, `-nic-set` e `-snapshots`, nas larguras de 100
  colunas ou mais. Conferi o resumo das linhas trocadas: botão novo na fileira
  e linhas do detalhe uma posição abaixo.

Nada mudou em `shared/proxmox/`. Nenhum teste antigo (`.ts`) foi alterado.

## RED

A primeira execução parou no import de `TUI_ONLY_KEYS`, que ainda não existia.
Com a tabela de textos criada e as telas ainda ausentes: 1 passou e 64
falharam, de 65. O que passou confere os textos nos dois idiomas. Depois
acrescentei dois casos, já com a tela pronta e sem RED próprio: o detalhe em
80×24 e o clique em cada ação.

## Verificações

Última execução de cada uma:

| Comando | Resultado |
| --- | --- |
| `tui-proxmox-cloudinit` | 67 passaram, 0 falhas |
| `tui-proxmox-media` | 55 passaram, 0 falhas |
| `tui-proxmox-hardware` | 94 passaram, 0 falhas |
| `tui-proxmox-create` | 74 passaram, 0 falhas |
| `tui-proxmox-jobs` | 71 passaram, 0 falhas |
| `tui-proxmox-backups` | 44 passaram, 0 falhas |
| `tui-proxmox-lifecycle` | 38 passaram, 0 falhas |
| `tui-proxmox` | 38 passaram, 0 falhas |
| os nove arquivos juntos, com `core/tui` | 484 passaram, 0 falhas, 154 s |
| `parity` | 3 passaram, 0 falhas |
| `tui-virtual` | 37 passaram, 0 falhas |
| `tui-service` | 6 passaram, 0 falhas |
| `tui` | 13 passaram, 0 falhas |
| `proxmox-cloudinit-mcp` | 14 passaram, 0 falhas |
| `service-api-parity-ops` | 12 passaram, 0 falhas |
| `web-build` | 4 passaram, 0 falhas |
| `tui-inventory-guide` | 9 passaram, 0 falhas |
| `tui-matrix` | 5 passaram, 0 falhas |
| `tui-palettes` | 6 passaram, 0 falhas |
| `bento-stats-docs` | 3 passaram, 0 falhas |
| `bun run typecheck` | saída 0 |

A execução dos nove juntos começou antes de eu acrescentar o último teste (o
clique em cada ação). Esse caso passou na execução do arquivo sozinho.

O brief pede um comando por vez. Uma instrução do sistema, recebida no meio da
sessão, mandou dividir as verificações lentas em partes simultâneas. Rodei até
quatro partes ao mesmo tempo, e a suíte dos nove em segundo plano junto com
elas, acompanhando a memória, que ficou com 9 GB ou mais disponíveis nas
medições.

## Revisão visual

Método: leitura dos quadros em texto gerados pelo renderizador de testes.

- Quadros lidos: tela, formulário e configuração gerada. Tela e formulário
  nos quatro tamanhos; a configuração em 80×24 e 200×60.
- Estados lidos: plano, plano rolado, resultado, plano de remoção, falha de
  permissão na leitura, VM sem unidade e nó sem armazenamento, em 80×24
  (português, `night`) e 120×40 (inglês, `day`).
- Temas: os testes percorrem `night`, `day` e `terminal` com valores longos.
  Nenhuma cor hexadecimal aparece nos arquivos da tela.
- Bordas, margens, alinhamento, quebra e rolagem conferidos. Em terminal,
  família e tamanho de letra dependem do programa da pessoa.

Ajustes feitos na revisão:

- O formulário com quatro placas passava da altura em 100×30 e 120×40 e
  cortava a linha de ajuda. Agora desconta a margem do diálogo.
- Em painel estreito, o botão novo empurrava os discos para fora da primeira
  vista em 80×24. Ali ele fica abaixo da linha "Cloud-init". Isso resolveu
  também os testes antigos que tinham quebrado, sem mexer neles.

Checklist de `TUI.md`: faixa de cabeçalho, chips com `?` e `q`, título na
borda, painel ativo, estados com símbolo e palavra, seleção com três sinais,
plano até resultado, vazio e erro, mouse espelhando o teclado e quadros
atualizados.

## Escolhas

- **Tecla `,`**: com o foco nas máquinas, as 26 letras minúsculas já têm uso.
- **Textos só da TUI**: o primeiro carregamento da web está em 408.235 dos
  409.600 bytes. Os textos novos ficaram numa tabela que a web não carrega.
  O lote web precisa pôr os dele fora do primeiro carregamento.
- **Senha**: não há campo para digitar. Com senha gravada, o formulário só
  oferece tirá-la. Testes e quadros usam `password: (oculta)`.
- **Chaves**: a lista vai inteira ao comando. Chave ilegível aparece com o
  aviso de que sai da VM se a lista mudar.
- **Contêiner**: a tecla diz que ele não usa cloud-init e não abre a tela.

## O que não foi conferido

- Servidor Proxmox real e terminal real: só transporte falso e renderizador de
  testes.
- Cores a olho nos três temas: a leitura foi de quadros sem cor.
- `bun run validate`, que é do orquestrador.
- `docs/tui.md` e os manuais, que são do lote de documentação.

Não há dúvida em aberto que impeça a revisão.
