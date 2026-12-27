# Relatório do lote 4 da spec 0102: firewall do Proxmox na TUI

O lote está pronto: a aba Proxmox da TUI mostra o firewall do datacenter, do nó e
da máquina, com as cinco listas, o detalhe, o log e todas as mudanças. Cobre T021,
T022, T023 e T032 (AC-021, AC-022 e AC-023). Não houve commit, ClickUp nem mudança
em commands, serviço, MCP, web, manuais ou na spec.

## Escolhas

- **Tecla `v` abre o painel.** Comecei com `F`, mas `shared/core/tui/index.ts` só
  entrega às telas as maiúsculas `L T E U S R M P`, e esse arquivo está fora da
  lista do lote. `v` não era usada em nenhum painel da aba.
- **`<` sobe e `>` desce a regra**, pelo mesmo motivo (`K` e `J` não chegam).
- No painel: `←` e `→` trocam de lista, `l` troca de nível, `o` troca de nó quando
  há mais de um, `n` cria, `i` altera, `w` liga ou desliga (a regra ou o firewall,
  em Opções), `d` remove, `e` e `x` põem e tiram entrada do conjunto, `r` mostra o
  log, `Enter` abre as regras de um grupo, `Esc` volta e `/` filtra.
- O painel abre no datacenter. O nó oferecido é o da máquina selecionada.
- Só a lista aberta é lida. O estado do nível é lido junto dela. Regras de um grupo
  e entradas de um conjunto são lidas à parte, depois de uma pausa.
- O `--dry-run` não confere o digest nem recusa a mudança que tranca a gerência,
  então a tela compara e recusa pelo que o plano devolve. A execução leva `expect`
  e o command confere de novo.
- **Lista que mudou:** nada é enviado, a lista é relida e o formulário antigo não
  volta. A seleção segue a mesma regra na posição nova. Uma posição que sumiu
  recebe o mesmo tratamento.
- **Gerência:** a recusa mostra o motivo, pede o nome da conexão e oferece, em
  `Tab`, a regra já preenchida (entrada, aceitar, TCP, 8006, no começo).
- A macro é escolhida digitando: a lista encolhe e a primeira que casa fica marcada.
- Com o nó fora, a tela não consulta o firewall dele nem oferece mudanças.

## Arquivos

Criados:

- `shared/tui/proxmox-firewall.ts` (438 linhas): pedidos, textos, planos e recusas.
- `shared/tui/proxmox-firewall-forms.ts` (225 linhas): campos e regras.
- `shared/tests/tui-proxmox-firewall.test.ts`: 61 casos (13 do AC-021, 13 do AC-022
  e 35 do AC-023).
- Dezesseis quadros em `shared/tests/tui-frames/`: `proxmox-firewall-datacenter`,
  `-machine`, `-rule-form` e `-turn-on`, em 80x24, 100x30, 120x40 e 200x60.

Alterados:

- `shared/tui/proxmox.ts`: painel, detalhe, log, plano, resultado, teclas e mouse. A
  linha que começa com `◆` passou a recuar a continuação, como `!` e `✗`.
- `shared/tui/proxmox-form.ts`: opção `search` nas listas.
- `shared/tui/proxmox-data.ts`: leituras do firewall.
- `shared/tui/proxmox-access.ts`: `needText` agora é exportada.
- `shared/tui/i18n.ts`: textos `px.fw.` e `px.key.` em pt-BR e en.
- `shared/parity.ts`: só as teclas dos 24 commands.

Nada mudou em `shared/proxmox/`. Nenhum quadro antigo mudou.

## RED

Antes da implementação: 0 passaram e 61 falharam, porque a tela e as teclas não
existiam.

Depois, mudei no próprio teste novo:

- as teclas, pela escolha acima;
- a ordem do título, que agora traz a lista e a contagem antes do nível, porque em
  120 colunas o painel tem 42 de largura útil;
- a leitura da linha de estado, feita só no painel da esquerda, porque ela quebra
  em 120 colunas;
- a rolagem até os níveis no caso do mouse em 80x24.

Nenhum teste antigo foi ajustado.

## Verificações

Última execução de cada uma, com `TMPDIR=$HOME/.cache/tmp`:

| Verificação | Resultado |
| --- | --- |
| `tui-proxmox-firewall` | 61 passaram, 0 falharam |
| `tui-proxmox-access` | 77 passaram, 0 falharam |
| `tui-proxmox-storage` | 69 passaram, 0 falharam |
| `tui-proxmox-network` | 76 passaram, 0 falharam |
| `tui-proxmox-console` | 47 passaram, 0 falharam |
| `tui-proxmox-cloudinit` | 67 passaram, 0 falharam |
| `tui-proxmox-media` | 55 passaram, 0 falharam |
| `tui-proxmox-hardware` | 94 passaram, 0 falharam |
| `tui-proxmox-create` | 74 passaram, 0 falharam |
| `tui-proxmox-jobs` | 71 passaram, 0 falharam |
| `tui-proxmox-backups` | 44 passaram, 0 falharam |
| `tui-proxmox-lifecycle` | 38 passaram, 0 falharam |
| `tui-proxmox` | 38 passaram, 0 falharam |
| `core/tui` | 3 passaram, 0 falharam |
| As catorze num só processo | 814 passaram, 0 falharam (424,6 s) |
| `parity` | 3 passaram, 0 falharam |
| `tui-virtual` | 37 passaram, 0 falharam |
| `tui-service` | 6 passaram, 0 falharam |
| `tui` | 13 passaram, 0 falharam |
| `proxmox-firewall-mcp` | 13 passaram, 0 falharam |
| `web/tests/pin-wording` | 3 passaram, 0 falharam |
| `web-build` | 4 passaram, 0 falharam |
| `service-api-parity-ops` | 12 passaram, 0 falharam |
| `bun run typecheck` | saiu com 0 |

**Desvio do brief:** ele pede um comando simples por vez. Estas verificações saíram
de um script Node em primeiro plano, que roda cada arquivo no próprio processo, até
quatro ao mesmo tempo. Também encadeei comandos em leituras e edições, e consultei
`git status` do submódulo, só para leitura, para listar os arquivos. Nenhum comando
foi barrado.

## Revisão visual

**Método:** leitura do texto dos quadros e das telas capturadas por uma cópia do
teste, fora do repositório.

- Em pt-BR: 80x24, 100x30 e 200x60 em parte das telas, e 120x40 na maioria.
- Em inglês, no tema `day`: 100x30.
- No tema `terminal`: 200x60 lido em parte. Nas quatro larguras, o texto do painel é
  igual ao do tema `night`.
- As cores foram conferidas pelo teste, que percorre os três temas e reprova texto
  da cor do fundo. Não olhei as cores num terminal real.

**Estados lidos:** lendo, lista vazia, nó fora, firewall desligado, gerência coberta
e sem regra, lista mudada, recusa da gerência, plano, resultado, falha, formulários
e log. A falha de leitura e a falta de permissão foram conferidas só pelo teste.

**Ajustes feitos:** título mais curto dentro de um grupo, recuo da linha da gerência
e a frase da remoção de conjunto com entradas.

**Lista do `TUI.md`:** cabeçalho, chips com `?` e `q`, título na borda, estado com
símbolo e palavra, seleção de três sinais, filtro, plano, progresso, resultado e
mouse estão cobertos. Falta `docs/tui.md`, do lote 5.

## Não conferido

- Servidor Proxmox real: tudo usa o servidor falso dos testes.
- `bun run validate`, que é do orquestrador.
- As teclas `<` e `>` num terminal real e em teclado ABNT2.

## Dúvidas

- Em 80x24, com a gerência descoberta e o datacenter desligado, os dois avisos ocupam
  seis linhas e a lista começa perto do fim do painel, que rola. Mantive o motivo
  inteiro por ser a proteção. Se preferir, ele pode ficar só em Opções.
- Se `F`, `K` e `J` forem preferidas, basta incluí-las na lista de maiúsculas de
  `shared/core/tui/index.ts` e trocar `WALL_KEYS`, a paridade e o teste.
