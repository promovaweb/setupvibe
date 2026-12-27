# Relatório do lote 4 da spec 0100: armazenamentos do Proxmox na TUI

O lote está pronto: a aba Proxmox da TUI lista, detalha, cria, altera e remove
os armazenamentos definidos no servidor. Cobre T021, T022, T023 e T032 (AC-021,
AC-022 e AC-023). Não houve Git, ClickUp nem mudança em commands, serviço, MCP,
web, manuais ou na spec.

## Escolhas

- **Tecla `=`.** Nenhuma letra estava livre. `=` sai sem Shift nos teclados US e
  ABNT2, como `,`, `.` e `;`. `u` continua com o uso por nó.
- No painel: `n` cria, `i` altera, `d` remove e `f` filtra por tipo, como na rede.
- Desligar um armazenamento com máquinas ligadas pede o nome dele digitado, que
  liga `force`. O mesmo vale quando o plano traz `needsForce` por outro motivo:
  tirar o nó de uma máquina ligada ou não conseguir ler a configuração de uma.
- `Nenhum` nos conteúdos fica sozinho: marcá-lo limpa os outros, e marcar outro
  o limpa.
- Numa conexão local, que não aceita senha, o Proxmox Backup Server é recusado
  já na escolha do tipo, e o CIFS só abre com acesso de visitante.
- Quando a leitura falha, o painel ocupa a largura toda, como na rede.

## Arquivos

Criados:

- `shared/tui/proxmox-storage.ts`: pedidos, textos, campos e regras.
- `shared/tests/tui-proxmox-storage.test.ts`: 69 casos (11 do AC-021, 23 do
  AC-022 e 35 do AC-023).
- Doze quadros em `shared/tests/tui-frames/`: `proxmox-storage`,
  `proxmox-storage-create` e `proxmox-storage-remove`, em 80x24, 100x30, 120x40
  e 200x60.

Alterados:

- `shared/tui/proxmox.ts`: painel, detalhe, plano, resultado, teclas e mouse.
- `shared/tui/proxmox-form.ts`: campo `secret`, que mostra pontos e entrega o
  valor separado dos outros, e opção `alone` das listas.
- `shared/tui/proxmox-data.ts`: `readStorages` e `readStorage`.
- `shared/tui/i18n.ts`: textos em pt-BR e inglês, só nas tabelas da TUI.
- `shared/parity.ts`: teclas dos cinco commands.
- `shared/proxmox/storage.ts`: exporta `TypeRules` e `takesPassword`; ganha
  `storageRules`, `validStorageField` e `validStorageName`, que expõem as regras
  que já existiam. O comportamento do command não muda.
- `shared/tests/tui-proxmox-media.test.ts`: um caso media a barra inteira em 340
  colunas. A tecla nova ocupa parte dela, e o terminal do caso passou a 380.

Nenhum quadro antigo mudou.

## Senha

- Vai ao command por `password-stdin`, no plano e na execução. O pedido leva só a
  opção, sem o valor.
- A tela a esquece ao enviar, ao cancelar, quando o plano falha e ao sair. No
  erro, o formulário volta preenchido, sem ela, e pede que seja digitada de novo.
- Um caso, nos quatro tamanhos, digita e cola uma senha, confirma, recebe um erro
  do Proxmox com a senha dentro e repete. O valor não aparece em nenhum quadro
  capturado, argumento, URL nem arquivo da pasta de dados, com banco e registros.

## RED

Rodei os 69 casos antes do código. Pelo menos 66 falharam, quase todos com
`"▌ local " is not on the screen`. O filtro que usei na saída cortou o fim da
lista e o total, então não tenho a contagem exata. Dois ajustes nos casos vieram
depois: a ordem dos conteúdos e o nome do armazenamento Ceph de exemplo.

## Verificações

Última execução de cada arquivo, depois da última mudança. Tudo saiu com 0
falhas. Os comandos usaram `TMPDIR=$HOME/.cache/tmp`.

| Comando | Resultado |
| --- | --- |
| `bun test` de `tui-proxmox-storage` | 69 passam |
| `tui-proxmox-network` e `tui-proxmox-console` | 123 passam |
| `tui-proxmox-cloudinit` e `tui-proxmox-media` | 122 passam |
| `tui-proxmox-hardware` e `tui-proxmox-create` | 168 passam |
| `tui-proxmox-jobs`, `-backups`, `-lifecycle`, `tui-proxmox` e `core/tui` | 194 passam |
| `tui-virtual`, `tui-service`, `parity`, `proxmox-storage-mcp` e `service-api-parity-ops` | 71 passam |
| `tui` | 13 passam |
| `web-build` | 4 passam |
| `proxmox-storage`, `-write` e `-api` | 67 passam |
| `web/tests/pin-wording.test.tsx` | 3 passam |
| `bun run typecheck` | sem erro |

**Diferença em relação ao brief:** os doze arquivos da TUI não rodaram juntos num
processo só. Rodaram em cinco grupos paralelos, para nenhum comando demorar. A
interferência entre arquivos de grupos diferentes ficou sem teste.

## Revisão visual

- **Método:** leitura dos quadros de texto e um caso automático que confere a
  borda direita de cada linha, textos sem tradução e texto da cor do fundo.
- **Tamanhos e temas do caso automático:** 80x24, 100x30, 120x40 e 200x60, com
  `night` e `terminal` em português e `day` em inglês, com nomes e campos longos.
- **Estados do caso automático:** lista, quatro detalhes, rolagem, escolha do
  tipo, formulário, formulário com erro, remoção, falha, confirmação com o nome e
  resultado. Carregando, sem leitura e sem permissão têm casos próprios.
- **Ajustes:** a lista não rolava até o armazenamento recém-criado em 80x24; o
  título com filtro era cortado, e o nome do servidor sai enquanto há filtro;
  `Conteúdo` virou `Guardado`, para não se confundir com `Conteúdos`.
- **Conferência do `TUI.md`:** atendida no que cabe ao painel, com duas ressalvas.
  A lista não tem grupos, porque o tipo está em cada linha e o filtro separa. O
  `docs/tui.md` fica para o lote 5.

## Não conferido

- Cores num terminal real: olhei os quadros em texto, sem captura colorida.
- Um servidor Proxmox real.
- `bun run validate`, que é do orquestrador, e os testes dos manuais (`docs-*`).
  Os relatórios anteriores já esperavam falha em `docs-cli-reference` e
  `docs-mcp-reference` até o lote 5.

## Dúvidas

- Um servidor sem nenhum armazenamento aparece como falta de permissão, porque o
  núcleo trata a lista vazia assim. Por isso o convite para criar o primeiro, que
  a web tem, não existe na TUI.
- No terminal estreito, a barra de teclas corta `=` quando o foco está nas
  máquinas. A tecla funciona e aparece na ajuda (`?`).
