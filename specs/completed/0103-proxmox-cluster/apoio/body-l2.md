## O pedido

O lote 1 da spec 0103 entregou o núcleo e a CLI do cluster e da alta
disponibilidade do Proxmox: `shared/proxmox/cluster.ts` e os 20 commands de
`proxmox cluster` e `proxmox ha`. Este lote liga a API do serviço e o MCP.
Web, TUI e manuais ficam para os lotes seguintes.

## As proteções (leia duas vezes)

- **Não há segredo nesta spec** (DEC-008): nenhuma rota, operação ou tool
  tem campo de senha, e não existe rota própria de entrada num cluster. Um
  campo `password` enviado é recusado sem repetir o valor.
- **Entrar num cluster nunca é enviado**: a operação `proxmox cluster join`
  com `dry_run` devolve o plano, os avisos e o `pvecm add`; sem `dry_run`
  termina recusada, com o motivo, e nada vai ao Proxmox.
- **Criar cluster e remover nó**: as recusas do lote 1 valem iguais pela
  API (por token de API, o comando do `pvecm`; nó online, nó da conexão,
  quórum, nome digitado). Nas operações, `confirm-name` e `confirm-node`
  são opções aceitas (a web manda depois de a pessoa digitar o nome).
- **No MCP**, criar cluster, entrar e remover nó não existem como ação: a
  tool recusa e indica o `pvecm` no nó. Toda escrita que existe (opções,
  recurso e grupo de alta disponibilidade, migrar e realocar) tem `dry_run`
  verdadeiro por padrão e pede `confirm: true` para executar.

## Leia antes

1. `setupvibe/specs/in-progress/0103-proxmox-cluster/spec.md`, com atenção
   a AC-012 a AC-017, FR-004, FR-005, NFR-001 a NFR-004 e à seção 17 (com a
   DEC-008).
2. `setupvibe/specs/in-progress/0103-proxmox-cluster/relatorio-lote-1.md`
   inteiro, com o Complemento: o formato de cada leitura, os commands e as
   opções, as recusas, a tabela de privilégios (`Sys.Console` na alta
   disponibilidade) e o que ficou para este lote (`requireClusterCreate`,
   `requireClusterJoin`, `requireNodeRemoval`, `requireTypedName`).
3. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
4. `setupvibe/shared/proxmox/cluster.ts` e os commands de cluster e de alta
   disponibilidade em `shared/commands/proxmox.ts`.
5. `setupvibe/shared/service/api/operations/catalog.ts`,
   `shared/service/api/routes/proxmox.ts` (as rotas do firewall da spec
   0102 como modelo), `shared/service/api/openapi.ts`, `shared/mcp/tools.ts`
   (as tools `proxmox_firewall` e `proxmox_firewall_action` como modelo) e
   `shared/parity.ts`.
6. Os testes `setupvibe/shared/tests/proxmox-firewall-api.test.ts` e
   `proxmox-firewall-mcp.test.ts`, como modelo de montagem.

## Tarefas deste lote

T012 a T017, T027 e T028 da seção 14.

1. Testes RED primeiro, um caso por cenário com `// SPECSFY: AC-0NN` (pelo
   menos três casos por AC), em `shared/tests/proxmox-cluster-api.test.ts`
   (AC-012, AC-013, AC-014) e `shared/tests/proxmox-cluster-mcp.test.ts`
   (AC-015, AC-016, AC-017). Anote o RED no relatório antes do código.
2. T027, API:
   - leituras sob `/api/v1/proxmox/:connection/`: `cluster/status`,
     `cluster/options`, `cluster/join-info`, `ha/status`, `ha/resources`,
     `ha/resources/:vmid`, `ha/groups` e `ha/groups/:group`;
   - erros no padrão das rotas vizinhas: 400 `invalid_argument`, 401
     `session_required`, 404 `connection_not_found` e `not_found`, 403 da
     permissão e 502 com o tipo da falha;
   - catálogo de operações: todos os commands de escrita de cluster e de
     alta disponibilidade, com as opções de cada um, inclusive
     `confirm-name` e `confirm-node`; as opções que aceitam valor vazio na
     CLI aceitam aqui; `proxmox cluster join` entra para o plano;
   - uma operação recusada por plano termina como as outras deste projeto
     (201 com `status: "failed"` e o motivo em `result.error`);
   - OpenAPI: as rotas, os parâmetros e cada campo das leituras;
   - `shared/parity.ts`: os 20 commands. As leituras apontam para as rotas
     novas, as escritas para a rota de operações com `--yes`, sem `key` da
     TUI (o lote 4 preenche).
3. T028, MCP, em stdio e HTTP, só nas edições com a capacidade `proxmox`:
   - `proxmox_cluster` (`connection`, `resource` entre `status`, `options`,
     `join_info`, `ha_status`, `ha_resources` e `ha_groups`, e `name` para o
     detalhe de recurso, pelo id da máquina, e de grupo). É leitura.
   - `proxmox_cluster_action` (`connection`, `resource` entre `options`,
     `ha_resource` e `ha_group`, `action` entre `set`, `add`, `create`,
     `remove`, `migrate` e `relocate`, conforme o recurso, e os campos de
     cada um em `snake_case`), com `dry_run` verdadeiro por padrão e
     `confirm: true` para executar. Combinação que não existe é recusada.
     Campo que não vale para a ação é recusado, não ignorado. Esquema
     estrito, sem campo de senha. Os recursos `cluster`, `join` e `node`
     são recusados com a indicação do `pvecm create`, `pvecm add` e
     `pvecm delnode` no nó.
   - As de escrita entram no modo `actions` do HTTP como as da spec 0102.
     Atualize a contagem de tools (de 91 para 93), os snapshots e os testes
     de paridade. Os testes antigos que contam as tools do Proxmox têm uma
     lista das tools que vieram depois (`AFTER` em
     `proxmox-create-mcp.test.ts`, e equivalentes em `-hardware-mcp`,
     `-media-mcp`, `-cloudinit-mcp`, `-console-mcp`, `-network-mcp`,
     `-storage-mcp`, `-access-mcp` e `-firewall-mcp`): inclua as duas novas.
     A falha deixada pelo lote 1 em `proxmox-mcp-parity.test.ts` precisa
     sair: os commands que o MCP recusa (`cluster create`, `cluster join`,
     `cluster node remove`) ficam atrás da tool de ação, que os recusa, ou
     numa lista de exceções com o motivo, como o projeto já fizer para
     casos iguais.

Decisões já tomadas, para você não parar:

- Se a web ou a TUI precisarem de um dado que a leitura não traz, anote no
  relatório; não invente campo.
- Regra de execução: um comando por vez, de verdade: sem grupos em segundo
  plano, sem laços, sem comandos encadeados com `;` ou `&&` e sem várias
  chamadas de ferramenta na mesma resposta. O orquestrador não aprova
  pedido de permissão, e um comando assim trava o lote. Não crie arquivos
  de teste temporários fora da lista do brief.

