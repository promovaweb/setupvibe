# Relatório do lote 2 da spec 0095

Tarefas T019 a T024, T036 e T037: rota do catálogo, sete operações na API,
quatro tools no MCP e os pedidos extras do orquestrador (`--node` em
`image remove` e os campos novos na leitura do guest). Sem Git, sem ClickUp
e sem edição da spec.

## Arquivos

Criados:

- `shared/tests/proxmox-hardware-api.test.ts` (AC-019 a AC-021, 14 casos)
- `shared/tests/proxmox-hardware-mcp.test.ts` (AC-022 a AC-024, 15 casos)

Alterados na API, na paridade e no MCP:

- `shared/service/api/routes/proxmox.ts`: rota
  `GET /api/v1/proxmox/:connection/image-catalog` e os esquemas do catálogo e
  do guest.
- `shared/service/api/openapi.ts`: nome e descrição da rota, e as operações
  novas nas descrições das rotas vizinhas.
- `shared/service/api/operations/catalog.ts`: confirmação digitada de
  `image remove` e de `guest disk remove` que apaga o volume, e `firewall`
  falso como valor em `nic add` e `nic set`.
- `shared/parity.ts`: a leitura e as sete operações, sem `key` (lote 4).
- `shared/mcp/tools.ts`: `proxmox_image_catalog`, `proxmox_image_manage`,
  `proxmox_guest_disk` e `proxmox_guest_nic`.

Ajustes no núcleo e no command:

- `shared/proxmox/images.ts` e `shared/commands/proxmox.ts`: `--node` em
  `proxmox image remove`. Sem ele, com a imagem em mais de um nó, o erro cita
  `--node` e os nós.
- `shared/proxmox/resources.ts`: `firewall` e `gateway` em cada placa
  (`vlan` já existia), `unusedDisks` no detalhe do guest (`id` e `volume`) e a
  função exportada `unusedDisksOf`.
- `shared/proxmox/guest-hardware.ts`: usa `unusedDisksOf` no lugar da cópia
  local.

## RED observado

Com os testes prontos e antes do código:

| Arquivo | Resultado |
| --- | --- |
| `proxmox-hardware-api.test.ts` | 1 pass, 13 fail |
| `proxmox-hardware-mcp.test.ts` | 0 pass, 15 fail |
| `proxmox-images.test.ts` | 37 pass, 4 fail |

O caso que já passava é o 404 da rota na edição `macos`: sem a rota, a
resposta é a mesma. As quatro falhas de `proxmox-images` são os três casos
novos de `--node` e o texto do erro da imagem em dois nós.

## Verificações

Última execução de cada arquivo, um por vez, no formato do brief.

| Arquivo ou comando | Resultado |
| --- | --- |
| `proxmox-hardware-api` | 14 pass, 0 fail |
| `proxmox-hardware-mcp` | 15 pass, 0 fail |
| `proxmox-images` | 41 pass, 0 fail |
| `bun run typecheck` | saída 0 |
| `proxmox-guest-hardware` | 45 pass, 0 fail |
| `proxmox-api` | 15 pass, 0 fail |
| `proxmox-mcp-parity` | 10 pass, 0 fail |
| `proxmox-create-api` | 14 pass, 0 fail |
| `proxmox-create-mcp` | 15 pass, 0 fail |
| `proxmox-jobs-api` | 13 pass, 0 fail |
| `proxmox-jobs-mcp` | 14 pass, 0 fail |
| `mcp-stdio-parity` | 6 pass, 0 fail |
| `mcp-editions` | 17 pass, 0 fail |
| `mcp-tools` | 20 pass, 0 fail |
| `service-mcp-http` | 5 pass, 0 fail |
| `service-mcp-tools` | 8 pass, 0 fail |
| `service-api-parity-ops` | 12 pass, 0 fail |
| `service-api-openapi` | 3 pass, 0 fail |
| `parity` | 3 pass, 0 fail |
| `web/tests/modules/proxmox.test.tsx` | 19 pass, 0 fail |

Extras, fora da lista do brief:

| Arquivo | Resultado |
| --- | --- |
| `proxmox-resources` | 14 pass, 0 fail |
| `proxmox-snapshots` | 27 pass, 0 fail |
| `proxmox-backup-update` | 14 pass, 0 fail |
| `proxmox-backups-api`, `proxmox-backups-mcp` | 13 e 15 pass, 0 fail |
| `proxmox-lifecycle-api`, `proxmox-lifecycle-mcp` | 10 e 14 pass, 0 fail |
| `tui-proxmox`, `tui-proxmox-create` | 38 e 74 pass, 0 fail |
| `web/tests/modules/proxmox-create.test.tsx` | 20 pass, 0 fail |
| `service-api-parity`, `docker-mcp-parity` | 4 e 5 pass, 0 fail |
| `cli-contracts`, `help-examples-edition`, `commands` | 4, 3 e 31 pass, 0 fail |
| `remote-docs`, `bento-stats-docs` | 17 e 3 pass, 0 fail |
| `docs-mcp-reference` | 6 pass, **8 fail** |
| `docs-cli-reference` | 20 pass, **8 fail** |
| `service-docs-chapter` | 10 pass, **2 fail** |

As 18 falhas são de cobertura dos manuais, que ficam para o lote 5:

- `docs-mcp-reference`: `mcp.md` das quatro edições, em pt-BR e en, sem as
  tools novas.
- `docs-cli-reference`: `cli.md` das quatro edições, em pt-BR e en, sem os
  commands novos. Já falhava no lote 1.
- `service-docs-chapter`: o capítulo 12 (`docs/user/`) não cita a rota do
  catálogo.

## Testes antigos ajustados

- `proxmox-resources.test.ts`: `firewall` e `gateway` nas duas placas
  esperadas.
- `proxmox-images.test.ts`: o erro da imagem em dois nós agora cita `--node`,
  mais três casos novos de AC-009.
- `mcp-tools.test.ts`: lista e contagem de tools, de 74 para 78.
- `proxmox-mcp-parity.test.ts`: lista das tools, das leituras e a chamada dos
  oito commands. A falha deixada pelo lote 1 saiu.
- `proxmox-create-mcp.test.ts`: a contagem da spec 0094 deixa de fora as
  quatro tools da 0095.
- `__snapshots__/mcp-stdio-parity.test.ts.snap`: só as quatro tools a mais.

Os testes do OpenAPI não precisaram de ajuste.

## Escolhas pelo padrão dos vizinhos

- **Confirmação no MCP.** O brief e AC-023 citam `confirm` com o volume. As
  25 tools anteriores usam `confirm: true` para executar e `confirm_name`
  para o texto digitado, e as novas seguem isso. Execução com `dry_run` falso
  pede `confirm: true`; apagar imagem ou volume pede também `confirm_name`.
- **Conexão que não existe.** A resposta é 404 `connection_not_found`, como
  nas rotas vizinhas; a tabela de AC-021 diz `not_found`. Nó que não existe é
  404 `not_found`.
- **Confirmação que falta na API.** A execução de `image remove` sem o texto
  é recusada com 400 `invalid_argument`, antes de iniciar o command, como nas
  outras remoções. O mesmo vale para `guest disk remove` com `destroy` ou num
  disco `unusedN`.
- **`node` em `proxmox_image_manage`** vale para as duas ações.
- **`vlan` em `proxmox_guest_nic`** é número de 1 a 4094 ou `none`; `none` só
  em `set`.
- **`TypedConfirmation`** trocou `when` e `is` por uma lista `any`, porque a
  remoção de disco tem dois motivos para pedir o texto. A regra de
  `backup update` foi reescrita nesse formato, com o mesmo efeito.
- O texto de `guest show` não mudou: `firewall`, `gateway` e `unusedDisks`
  aparecem só no `--json`, na API e no MCP.

## O que não foi conferido

- Nada rodou num Proxmox real nem com o `pvesh`.
- `bun run validate`, `bun run docs:coverage` e a suíte inteira ficaram com
  o orquestrador.
- A execução pelo binário compilado não foi testada: os testes usam o parser
  e os commands reais no mesmo processo, com transporte falso.

## Próximos lotes

- Lote 3: os tipos de `web/src/lib/types.ts` ainda não têm `firewall`,
  `gateway` e `unusedDisks`, nem o catálogo.
- Lote 4: as oito linhas novas de `shared/parity.ts` esperam a `key`.
- Lote 5: manuais, com `--node` de `image remove`, a rota no capítulo 12 e as
  quatro tools.

## Dúvida

- Vale ajustar na spec o texto de AC-021 (`connection_not_found`) e de AC-023
  (`confirm: true` e `confirm_name`) para o que a API e o MCP já usam?
