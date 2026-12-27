# Relatório do lote 2: discos e pools do Proxmox na API e no MCP

> O lote recebeu um complemento no mesmo dia. A seção Complemento, no fim,
> atualiza este texto: os pontos 1 e 2 e as duas dúvidas estão resolvidos,
> `disks.ts` e `commands/proxmox.ts` mudaram e as contagens dos testes são as de lá.

Data: 27/12/2026. Tarefas T012 a T017, T027 e T028.

**Resultado:** quatro rotas de leitura, quatro operações e duas tools prontas.
Os 29 casos do lote passam, o typecheck sai limpo e a falha deixada pelo lote 1
em `proxmox-mcp-parity.test.ts` saiu. `disks.ts` e `commands/proxmox.ts` não
mudaram.

## Pontos que pedem leitura do orquestrador

1. **A comparação do disco vale dentro da execução, não desde o plano que a
   pessoa viu.** Como o brief pede, a operação e a tool planejam no mesmo
   pedido e comparam antes de escrever. Se o disco mudar entre o `dry_run` e a
   chamada de execução, que são dois pedidos, nada compara os dois planos. O
   plano mostra modelo, série e tamanho, e disco em uso continua recusado. Para
   fechar esse intervalo seria preciso um campo como o `expect` da rede.
2. **Pool LVM-thin com o mesmo nome em dois grupos não abre no detalhe.** O
   brief não prevê `volume_group` na leitura. A rota responde 400 com os grupos
   e indica `disk-pools`; a tool responde com uma nota que indica `pools`.
   Recomendo aceitar `volume_group` nas duas leituras: o command já tem a opção.
3. **As opções das operações usam hífen** (`confirm-name`, `no-storage`,
   `volume-group`), como todas as outras da rota. O brief as cita com
   sublinhado, que a API recusa. No MCP os campos são em `snake_case`.

## Arquivos

| Arquivo | Mudança |
| --- | --- |
| `shared/service/api/routes/proxmox.ts` | rotas `disks`, `disks/detail`, `disk-pools` e `disk-pools/detail`, com os esquemas de cada campo |
| `shared/service/api/operations/catalog.ts` | `device` aceita um texto ou uma lista; comentário das confirmações |
| `shared/service/api/openapi.ts` | resumo e descrição das rotas, com as operações, as opções e os privilégios |
| `shared/mcp/tools.ts` | `proxmox_disks` e `proxmox_disks_action` |
| `shared/parity.ts` | os oito commands, sem `key`, e o texto dos dados da tela |
| `shared/tests/proxmox-disks-api.test.ts` | novo: AC-012 a AC-014, 16 casos |
| `shared/tests/proxmox-disks-mcp.test.ts` | novo: AC-015 a AC-017, 13 casos |

As operações entram no catálogo pela tabela de paridade, com `--yes` fixo. O
`--yes` não substitui a confirmação: `disk wipe` sem `confirm` e
`disk pool remove` sem `confirm-name` terminam em `failed`, com o motivo.

## RED observado

| Arquivo | Resultado | Motivo |
| --- | --- | --- |
| `proxmox-disks-api.test.ts` | 0 pass, 15 fail | rota inexistente (404) e `command_not_allowed` |
| `proxmox-disks-mcp.test.ts` | 0 pass, 13 fail | `Tool proxmox_disks not found` e contagem de tools |

Depois do RED mudei os testes em três pontos:

- `confirm: true` numa limpeza é recusado pelo parser, com outra mensagem. O
  caso ganhou verificação própria.
- Entrou um caso na API para o pool LVM-thin repetido em dois grupos. Ele foi
  escrito depois do código, sem RED.
- O mesmo caso entrou como verificação extra num teste do MCP, também sem RED.

## Verificações

Última execução de cada arquivo:

| Comando | Resultado |
| --- | --- |
| `bun test shared/tests/proxmox-disks-api.test.ts` | 16 pass, 0 fail, 2079 expects |
| `bun test shared/tests/proxmox-disks-mcp.test.ts` | 13 pass, 0 fail, 508 expects |
| `bun run typecheck` | saída 0 |
| `proxmox-disks.test.ts` | 25 pass, 0 fail |
| `proxmox-disks-write.test.ts` | 57 pass, 0 fail |
| `mcp-tools.test.ts` | 20 pass, 0 fail |
| `mcp-stdio-parity.test.ts` | 6 pass, 0 fail |
| `proxmox-mcp-parity.test.ts` | 10 pass, 0 fail |
| `parity.test.ts` | 3 pass, 0 fail |
| `service-api-openapi.test.ts` | 3 pass, 0 fail |
| `service-api-parity-ops.test.ts` | 12 pass, 0 fail |
| `proxmox-create-mcp.test.ts` | 15 pass, 0 fail |
| `proxmox-hardware-mcp.test.ts` | 15 pass, 0 fail |
| `proxmox-media-mcp.test.ts` | 14 pass, 0 fail |
| `proxmox-cloudinit-mcp.test.ts` | 14 pass, 0 fail |
| `proxmox-console-mcp.test.ts` | 11 pass, 0 fail |
| `proxmox-api.test.ts` | 15 pass, 0 fail |
| `proxmox-network-mcp.test.ts` | 17 pass, 0 fail |
| `proxmox-storage-mcp.test.ts` | 13 pass, 0 fail |
| `proxmox-access-mcp.test.ts` | 15 pass, 0 fail |
| `proxmox-firewall-mcp.test.ts` | 13 pass, 0 fail |
| `proxmox-cluster-mcp.test.ts` | 14 pass, 0 fail |
| `proxmox-files-mcp.test.ts` | 14 pass, 0 fail |

## Testes antigos ajustados

- Lista `AFTER` com as duas tools novas: `proxmox-create-mcp`, `-hardware-mcp`,
  `-media-mcp`, `-cloudinit-mcp`, `-console-mcp`, `-network-mcp`,
  `-storage-mcp`, `-access-mcp` e `-firewall-mcp`.
- `proxmox-cluster-mcp` e `proxmox-files-mcp`, que não têm `AFTER`: de 95 para
  97 tools no total e de 46 para 48 do Proxmox.
- `mcp-tools.test.ts`: as duas tools na lista e o total em 97.
- `proxmox-mcp-parity.test.ts`: as duas tools, as chamadas de cada uma, e
  `disk wipe` e `disk pool remove` na lista do que fica para uma pessoa.
- `mcp-stdio-parity.test.ts.snap`: 8 linhas, só as duas tools.

## Proteções no MCP

- `wipe` e `remove`, e os campos `confirm_name`, `cleanup_disks`,
  `cleanup_config`, `volume_group` e `force`, são recusados antes de qualquer
  command, com a indicação da CLI, da TUI ou da web, também com valor `false`.
- `confirm` com texto, como o caminho do disco, é recusado do mesmo jeito.
- Campo da outra ação é recusado. Campo de outro tipo de pool, como `raid` num
  `lvm`, é recusado pelo command, sem pedido ao servidor.

## Desvios do brief na execução

- Em cinco momentos mandei duas chamadas de ferramenta na mesma resposta:
  quatro de leitura ou edição e uma que emendou uma edição com um teste. Nada
  travou, e nunca rodaram dois testes ao mesmo tempo.
- Os testes rodaram com a saída filtrada por `tail`, `grep` ou `cut`, e o último
  typecheck com um `echo` do código de saída.
- As edições de código saíram de um script Node no scratchpad da sessão, fora do
  repositório.

## O que não foi conferido

- Nada rodou contra um servidor Proxmox real.
- `bun run validate`, `docs:coverage`, `docs-cli-reference` e
  `docs-mcp-reference` não foram rodados. Eles devem acusar os commands e as
  tools novos, que ficam para o lote 5.
- Os outros testes `proxmox-*-api` e os da TUI e da web não foram rodados.
- O tipo do serviço para a web não foi tocado.

## Para os próximos lotes

- Web: `disk` e `name` vão na consulta, não no caminho, porque o caminho do
  disco tem barras. `unused` recebe `true` ou `false` em texto.
- Web: por token, o plano de `disk wipe` traz `refusal` preenchido. A tela pode
  mostrar o motivo sem tentar executar.
- TUI: preencher as `key` dos oito commands em `shared/parity.ts`.
- O OpenAPI descreve a árvore do ZFS em quatro níveis escritos por extenso,
  porque uma referência recursiva apontaria para fora do documento. A resposta
  traz a árvore inteira.

## Dúvidas

1. `volume_group` deve entrar nas duas leituras de um pool?
2. O intervalo entre o `dry_run` e a execução deve ganhar um campo de
   conferência?

## Complemento

Pedido do orquestrador em 27/12/2026: `volume_group` na leitura de um pool e
conferência do disco entre o plano e a execução. As duas partes estão prontas.

### O que mudou

- **`volume_group` na leitura.** `disk-pools/detail` e `proxmox_disks`, no
  recurso `pool`, aceitam o campo. Sem ele, um nome repetido em dois grupos
  responde com os grupos (na API, 400 no campo `volume_group`). Na
  `proxmox_disks_action` ele continua recusado.
- **`--expect-serial`** em `disk init`, `disk wipe` e `disk pool create`. A
  opção é `expect-serial` nas operações e `expect_serial` na tool, em texto ou
  lista. No pool, vai um número por disco, na ordem de `device`.
- **O plano devolve `expectSerial`** no formato de reenvio: texto em `init` e
  `wipe`, lista em `pool create`. Vem `null` quando algum disco não informa o
  número de série.
- **A recusa diz o esperado e o encontrado.** A conferência roda no plano e outra
  vez na leitura feita logo antes da escrita, dentro da trava da conexão.
- **Disco sem número de série** é recusado quando a opção vem, com a explicação.
  Sem a opção, tudo segue como antes.

Arquivos: `shared/proxmox/disks.ts`, `shared/commands/proxmox.ts`,
`shared/service/api/operations/catalog.ts`, `shared/service/api/openapi.ts`,
`shared/service/api/routes/proxmox.ts`, `shared/mcp/tools.ts` e os testes
`proxmox-disks-write`, `proxmox-disks-api` e `proxmox-disks-mcp`.

### Pontos de atenção

1. **Na API, `expect-serial` precisa ir já no plano.** A execução com `plan_id`
   só aceita as mesmas opções do plano, regra que já existia. A web pode usar o
   número que mostra na lista de discos e mandar a opção no `dry_run` e na
   execução. Quem só descobre o número pelo plano precisa planejar de novo.
   Está escrito na descrição do OpenAPI.
2. **`null`, `false` e texto vazio são recusados.** A API ignora opções com
   `null` ou `false`. Aqui isso desligaria a conferência em silêncio, quando o
   `expectSerial: null` do plano fosse reenviado. A resposta é 400.
3. **Dois discos com o mesmo número de série não se distinguem** por esta opção,
   como em algumas pontes USB.
4. **`disk pool remove` ficou sem a opção**, como no pedido. A remoção com
   `cleanup-disks` também apaga discos e só compara dentro da execução.

### RED do complemento

| Arquivo | Resultado antes do código |
| --- | --- |
| `proxmox-disks-write.test.ts` | 57 pass, 4 fail |
| `proxmox-disks-api.test.ts` | 14 pass, 5 fail |
| `proxmox-disks-mcp.test.ts` | 10 pass, 6 fail |

São dez casos novos, quatro no command, três na API e três no MCP, que cobrem
número que bate, número que não bate e disco sem número. As outras falhas são de
casos existentes, ajustados para os campos novos.

### Verificações do complemento

| Comando | Resultado |
| --- | --- |
| `proxmox-disks-write.test.ts` | 61 pass, 0 fail |
| `proxmox-disks-api.test.ts` | 19 pass, 0 fail |
| `proxmox-disks-mcp.test.ts` | 16 pass, 0 fail |
| `bun run typecheck` | sem erros |
| `proxmox-disks.test.ts` | 25 pass, 0 fail |
| `service-api-parity-ops.test.ts` | 12 pass, 0 fail |
| `service-api-openapi.test.ts` | 3 pass, 0 fail |
| `proxmox-mcp-parity.test.ts` | 10 pass, 0 fail |
| `mcp-stdio-parity.test.ts` | 6 pass, 0 fail |
| `mcp-tools.test.ts` | 20 pass, 0 fail |
| `proxmox-api.test.ts` | 15 pass, 0 fail |
| `proxmox-cloudinit-api.test.ts` | 17 pass, 0 fail |

Os demais testes `proxmox-*-mcp` não rodaram de novo depois do complemento, que
não mudou o número nem o nome das tools. Nada rodou contra um Proxmox real.

### Desvio na execução

Em dois momentos mandei leituras juntas na mesma resposta, três na primeira vez e
duas na segunda. Eram só leituras e nada travou.

### Para o lote 5

A opção `--expect-serial` entra nos manuais dos três commands, e
`volume_group` e `expect_serial` nos das duas tools.
