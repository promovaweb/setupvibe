## O pedido

O lote 1 da spec 0107 entregou o núcleo e a CLI do histórico de uso do
Proxmox: `shared/proxmox/metrics.ts` e cinco commands (`proxmox metrics
node`, `guest`, `storage`, `top` e `forecast`). Este lote liga a API do
serviço e o MCP. Web, TUI e manuais ficam para os lotes seguintes.

## As regras deste lote (leia duas vezes)

- **Só leitura** (DEC-003): não existe operação de `proxmox metrics` no
  catálogo de operações, e nenhuma rota nova aceita escrita. Um teste prova
  que o catálogo não tem esses commands e que as leituras só fazem
  requisições GET ao Proxmox.
- **Volume no MCP** (DEC-004): a tool devolve o resumo e a tendência de
  cada métrica por padrão, sem os pontos. Os pontos só vêm quando `points`
  é passado, com teto de 120 (acima disso a chamada é recusada, não
  cortada em silêncio). Na API o teto é o do núcleo, 500.
- **Uma tool de leitura**: `proxmox_metrics` é marcada como leitura, sem
  `dry_run` nem `confirm`, e não entra no modo `actions` do HTTP. Esquema
  estrito: campo que não vale para o recurso é recusado.

## Leia antes

1. `setupvibe/specs/in-progress/0107-proxmox-historico/spec.md`, com
   atenção a AC-012 a AC-017, FR-005, FR-006, NFR-001 a NFR-004 e à seção
   17 (com a DEC-009).
2. `setupvibe/specs/in-progress/0107-proxmox-historico/relatorio-lote-1.md`
   inteiro: o formato de cada leitura, os commands e as opções, as
   recusas, a tabela de privilégios e as seções "Formato para os próximos
   lotes" e "Para os próximos lotes".
3. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
4. `setupvibe/shared/proxmox/metrics.ts` e os commands novos em
   `shared/commands/proxmox.ts`.
5. `setupvibe/shared/service/api/routes/proxmox.ts` (as rotas do nó da
   spec 0106 e as de discos da 0105 como modelo de leitura),
   `shared/service/api/openapi.ts`, `shared/mcp/tools.ts` (as tools
   `proxmox_node` e `proxmox_disks` como modelo de leitura) e
   `shared/parity.ts`.
6. Os testes `setupvibe/shared/tests/proxmox-node-api.test.ts` e
   `proxmox-node-mcp.test.ts`, como modelo de montagem.

## Tarefas deste lote

T012 a T017, T027 e T028 da seção 14.

1. Testes RED primeiro, um caso por cenário com `// SPECSFY: AC-0NN` (pelo
   menos três casos por AC), em `shared/tests/proxmox-metrics-api.test.ts`
   (AC-012, AC-013, AC-014) e `shared/tests/proxmox-metrics-mcp.test.ts`
   (AC-015, AC-016, AC-017). Anote o RED no relatório antes do código.
2. T027, API:
   - leituras sob `/api/v1/proxmox/:connection/metrics/`: `node` (com
     `node`), `guest` (com `vmid`), `storage` (com `storage` e `node`),
     `top` (com `metric`, `by`, `node` e `limit`) e `forecast` (com
     `storage`, `node` e `threshold`); todas com `timeframe`; as três
     primeiras com `cf`, `metric` (repetível ou separado por vírgula, como
     as rotas vizinhas fazem) e `points`;
   - erros no padrão das rotas vizinhas: 400 `invalid_argument`, 401
     `session_required`, 404 `connection_not_found` e `not_found`, 403 da
     permissão com o privilégio que falta e 502 com o tipo da falha;
   - OpenAPI: as rotas, os parâmetros e cada campo das leituras;
   - `shared/parity.ts`: os cinco commands, apontando para as rotas novas,
     sem `key` da TUI (o lote 4 preenche).
3. T028, MCP, em stdio e HTTP, só nas edições com a capacidade `proxmox`:
   - `proxmox_metrics` (`connection`, `resource` entre `node`, `guest`,
     `storage`, `top` e `forecast`, e os campos de cada um em
     `snake_case`: `node`, `vmid`, `storage`, `timeframe`, `cf`, `metrics`,
     `points`, `metric`, `by`, `limit`, `threshold`). É leitura.
   - Atualize a contagem de tools (de 99 para 100), os snapshots e os
     testes de paridade. Os testes antigos que contam as tools do Proxmox
     têm uma lista das tools que vieram depois (`AFTER` em
     `proxmox-create-mcp.test.ts`, e equivalentes em `-hardware-mcp`,
     `-media-mcp`, `-cloudinit-mcp`, `-console-mcp`, `-network-mcp`,
     `-storage-mcp`, `-access-mcp`, `-firewall-mcp`, `-cluster-mcp`,
     `-files-mcp`, `-disks-mcp` e `-node-mcp`): inclua a nova. A falha
     deixada pelo lote 1 em `proxmox-mcp-parity.test.ts` precisa sair.

Decisões já tomadas, para você não parar:

- Se a web ou a TUI precisarem de um dado que a leitura não traz, anote no
  relatório; não invente campo.
- `top` e `forecast` podem demorar numa conexão grande: siga os tetos e os
  avisos que o núcleo já tem, e o limite de tempo das rotas vizinhas.
- Regra de execução: um comando por vez, de verdade: sem grupos em segundo
  plano, sem laços, sem comandos encadeados com `;` ou `&&`, sem várias
  chamadas de ferramenta na mesma resposta e sem script que rode testes em
  paralelo. O orquestrador não aprova pedido de permissão, e um comando
  assim trava o lote. Não crie arquivos de teste temporários fora da lista
  do brief.

