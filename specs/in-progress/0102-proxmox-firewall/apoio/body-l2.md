## O pedido

O lote 1 da spec 0102 entregou o núcleo e a CLI do firewall do Proxmox:
`shared/proxmox/firewall.ts` e os 24 commands de `proxmox firewall`. Este
lote liga a API do serviço e o MCP. Web, TUI e manuais ficam para os lotes
seguintes.

## As duas proteções (leia duas vezes)

- **Não trancar a gerência**: as recusas do lote 1 valem iguais pela API.
  Nas operações, `allow-lockout` é aceito como opção (a web vai mandá-lo
  depois de uma confirmação a mais). No MCP não existe `allow_lockout`:
  toda mudança que o pede é recusada com a indicação da CLI, da TUI ou da
  web.
- **Não gravar sobre lista que mudou**: `rule set`, `move` e `remove` levam
  o digest; a operação aceita `expect`, e a tool do MCP tem o campo
  `expect`, devolvido no plano.
- No MCP, toda escrita tem `dry_run` verdadeiro por padrão e pede
  `confirm: true` para executar.

## Leia antes

1. `setupvibe/specs/in-progress/0102-proxmox-firewall/spec.md`, com atenção
   a AC-012 a AC-017, FR-004, FR-005, NFR-001 a NFR-004 e à seção 17 (com a
   DEC-008).
2. `setupvibe/specs/in-progress/0102-proxmox-firewall/relatorio-lote-1.md`
   inteiro, com o Complemento: o formato de cada leitura (`management`,
   `builtin`, `effective`, `coversManagement`, o digest), os commands e as
   opções, o que pede `--allow-lockout`, a tabela de privilégios e o que
   ficou para este lote.
3. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
4. `setupvibe/shared/proxmox/firewall.ts` e os commands do firewall em
   `shared/commands/proxmox.ts`.
5. `setupvibe/shared/service/api/operations/catalog.ts`,
   `shared/service/api/routes/proxmox.ts` (as rotas de acesso da spec 0101
   como modelo), `shared/service/api/openapi.ts`, `shared/mcp/tools.ts` (as
   tools `proxmox_access` e `proxmox_access_action` como modelo) e
   `shared/parity.ts`.
6. Os testes `setupvibe/shared/tests/proxmox-access-api.test.ts` e
   `proxmox-access-mcp.test.ts`, como modelo de montagem.

## Tarefas deste lote

T012 a T017, T027 e T028 da seção 14.

1. Testes RED primeiro, um caso por cenário com `// SPECSFY: AC-0NN` (pelo
   menos três casos por AC), em `shared/tests/proxmox-firewall-api.test.ts`
   (AC-012, AC-013, AC-014) e `shared/tests/proxmox-firewall-mcp.test.ts`
   (AC-015, AC-016, AC-017). Anote o RED no relatório antes do código.
2. T027, API:
   - leituras sob `/api/v1/proxmox/:connection/firewall/`: `summary`,
     `rules`, `groups`, `groups/:group`, `aliases`, `ipsets`,
     `ipsets/:name`, `macros` e `log` (com `lines`), com os parâmetros
     `node`, `guest` e `group` para o nível (dois juntos: 400
     `invalid_argument`);
   - erros no padrão das rotas vizinhas: 400 `invalid_argument`, 401
     `session_required`, 404 `connection_not_found` e `not_found`, 403 da
     permissão e 502 com o tipo da falha;
   - catálogo de operações: todos os commands de escrita do firewall, com
     as opções de cada um, inclusive `allow-lockout`, `force` e `expect`;
     as opções que aceitam valor vazio na CLI aceitam aqui;
   - uma operação recusada por plano termina como as outras deste projeto
     (201 com `status: "failed"` e o motivo em `result.error`);
   - OpenAPI: as rotas, os parâmetros e cada campo das leituras;
   - `shared/parity.ts`: os 24 commands. As leituras apontam para as rotas
     novas, as escritas para a rota de operações com `--yes`, sem `key` da
     TUI (o lote 4 preenche).
3. T028, MCP, em stdio e HTTP, só nas edições com a capacidade `proxmox`:
   - `proxmox_firewall` (`connection`, `resource` entre `summary`, `rules`,
     `groups`, `aliases`, `ipsets`, `macros` e `log`, `name` para o detalhe
     de grupo e de conjunto, `node`, `guest`, `group` e `lines`). É
     leitura.
   - `proxmox_firewall_action` (`connection`, `resource` entre `rule`,
     `group`, `alias`, `ipset`, `ipset_entry` e `options`, `action` entre
     `add`, `create`, `set`, `move`, `remove` e `delete`, conforme o
     recurso, o nível e os campos de cada um em `snake_case`), com
     `dry_run` verdadeiro por padrão e `confirm: true` para executar.
     Combinação que não existe é recusada. Campo que não vale para a ação é
     recusado, não ignorado. Esquema estrito.
   - As de escrita entram no modo `actions` do HTTP como as da spec 0101.
     Atualize a contagem de tools (de 89 para 91), os snapshots e os testes
     de paridade. Os testes antigos que contam as tools do Proxmox têm uma
     lista das tools que vieram depois (`AFTER` em
     `proxmox-create-mcp.test.ts`, e equivalentes em `-hardware-mcp`,
     `-media-mcp`, `-cloudinit-mcp`, `-console-mcp`, `-network-mcp`,
     `-storage-mcp` e `-access-mcp`): inclua as duas novas. A falha deixada
     pelo lote 1 em `proxmox-mcp-parity.test.ts` precisa sair.

Decisões já tomadas, para você não parar:

- Se a web ou a TUI precisarem de um dado que a leitura não traz, anote no
  relatório; não invente campo.
- Regra de execução: um comando por vez, sem grupos em segundo plano, sem
  laços e sem comandos encadeados: o orquestrador não aprova pedido de
  permissão, e um comando assim trava o lote. Não crie arquivos de teste
  temporários fora da lista do brief.

