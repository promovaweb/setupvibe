# Especificação integrada: Proxmox VE: histórico de uso e gráficos

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0107 |
| Slug | 0107-proxmox-historico |
| Status | Implementing |
| Effort | 7 |
| Effort updated at | 2026-12-27 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0106 com a leitura do histórico de uso: um módulo de lógica novo com resumo, tendência, maiores consumidores e previsão, cinco commands, cinco rotas de leitura, uma tool no MCP, um componente de gráfico novo usado em três telas da web com mockup e Storybook, uma tela na TUI e manuais de quatro edições em dois idiomas. Só leitura, sem tabela nova e sem escrita no Proxmox. |
| ClickUp Task | 17tr6jhmqx5 |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | In Progress |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (gráficos na página do nó, no detalhe do guest e na seção de armazenamento da web, e a tela do histórico na aba Proxmox da TUI) |
| Atualizada em | 2026-12-27 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

As specs 0090 a 0106 mostram o Proxmox como ele está agora: o uso de
processador e de memória de cada nó e de cada máquina é o valor do
instante. Quem administra não sabe se aquela máquina sempre usa 90% de
processador ou só agora, qual máquina encheu a rede ontem à noite, nem em
quanto tempo o armazenamento dos backups enche. O Proxmox guarda esse
histórico, e o SetupVibe não o lê. O Luiz pediu em 23/12/2026 o "suport
total para manipulação do proxmox tanto por api quando local" e "tudo que
for possivel fazer", e em 26/12/2026 mandou seguir o programa até o fim.

#### Resultado desejado

O operador vê o uso de cada nó, máquina, contêiner e armazenamento ao longo
da última hora, dia, semana, mês ou ano, com o resumo e a tendência, acha
quem mais consome e sabe quando um armazenamento enche, pela CLI, pela API,
pelo MCP, pela web e pela TUI.

#### Métricas de sucesso

- A máquina que mais usou processador no dia é encontrada com um command ou
  uma tela.
- Um armazenamento que enche em menos de 30 dias aparece marcado, com
  símbolo, cor e palavra.
- Um agente pelo MCP recebe o resumo sem receber centenas de pontos.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura do módulo entregue pelas specs 0090 a 0106 em 27/12/2026:
  `shared/proxmox/resources.ts` lê o uso do instante de nós e guests;
  `storage.ts` lê o uso do instante de cada armazenamento; `node.ts` (spec
  0106) lê o estado do nó. Nenhum módulo lê o histórico.
- A web já tem os componentes `Sparkline`, `SeriesPoints` e `Bars` em
  `web/src/components/viz/`, usados noutros módulos; não há gráfico de
  série com eixo de tempo, lacunas e tabela equivalente.

#### Fontes e contexto consultados

- `specs/completed/0105-proxmox-discos/` e
  `specs/in-progress/0106-proxmox-no/`, com os relatórios.
- `shared/proxmox/`, `shared/commands/proxmox.ts`,
  `shared/service/api/routes/proxmox.ts`, `shared/mcp/tools.ts`,
  `shared/parity.ts`, `shared/tui/proxmox.ts`, `web/src/modules/proxmox/`,
  `web/src/components/viz/`.

#### Documentação consultada

- API do Proxmox VE (`/api2/json`): `GET /nodes/{node}/rrddata`,
  `GET /nodes/{node}/qemu/{vmid}/rrddata`,
  `GET /nodes/{node}/lxc/{vmid}/rrddata` e
  `GET /nodes/{node}/storage/{storage}/rrddata`, com `timeframe` (`hour`,
  `day`, `week`, `month`, `year`) e `cf` (`AVERAGE` ou `MAX`).

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: as fontes são o código do repositório e a
documentação pública, citadas acima.

#### Dúvidas respondidas

- Recorte: leitura do histórico, resumo, tendência, maiores consumidores e
  previsão de armazenamento. Servidores de métricas externos (InfluxDB,
  Graphite), alertas, notificações e guardar histórico próprio ficam fora
  (DEC-001).
- Volume: a série sai reduzida, e o MCP devolve o resumo por padrão
  (DEC-004).
- Previsão: linha reta sobre o histórico, dita como estimativa (DEC-005).

#### Dúvidas abertas

Nenhuma que impeça a entrega. O Luiz mandou seguir sem perguntas em
25/12/2026 e sem parar em 26/12/2026; as escolhas estão na seção 17.

### 3. Escopo e atores

#### Incluído

- O histórico de uso de nó, máquina, contêiner e armazenamento, nos cinco
  períodos, com média ou máximo.
- O resumo, a cobertura e a tendência de cada série.
- Os maiores consumidores por processador, memória, rede e disco.
- A previsão de quando cada armazenamento chega ao limiar.
- CLI, API, MCP (stdio e HTTP), web com mockup e Storybook, e TUI.
- Manuais das quatro edições em português e inglês.

#### Fora de escopo

- Configurar servidores de métricas externos do Proxmox.
- Alertas, limites configuráveis e notificações.
- Guardar histórico no SetupVibe além do que o Proxmox guarda.
- Histórico de pools Ceph e de discos físicos (SMART ao longo do tempo).
- Exportar em CSV ou imagem.
- Comparar dois períodos no mesmo gráfico.

#### Atores

- Operador: Luiz e quem administra servidores com o SetupVibe pela TUI,
  pela web (Tailscale) ou por um agente no MCP.
- Servidores Proxmox VE 8 ou superior, alcançados pela rede ou no próprio
  nó.

### 4. Princípios e restrições do projeto

- PR-001: paridade TUI, web e MCP (regras de 06/12 e 22/12/2026): cada dado
  desta spec existe nas três superfícies e na CLI. No MCP a série aparece
  como resumo e, sob pedido, como pontos em quantidade limitada.
- PR-002: a web e o MCP chamam o command registrado; não há caminho de
  shell paralelo.
- PR-003: esta spec só lê. Não há plano, confirmação nem operação.
- PR-004: segredo não passa por argumento, por corpo de operação nem pelo
  contexto de um agente. O histórico não traz segredo.
- PR-005: os testes usam transporte falso; nenhum teste chama um servidor
  Proxmox real nem roda `pvesh`.
- PR-006: código, mensagens da CLI e identificadores em inglês; textos da
  TUI e da web pelos arquivos de i18n existentes.

### 5. Histórias de usuário

#### US-001 — Ver o uso ao longo do tempo (P1)

Como operador, quero ver o uso de um nó, de uma máquina e de um
armazenamento ao longo do tempo, com o resumo e a tendência, para saber se
o que vejo agora é o normal.

**Por que P1**: é a leitura que a spec entrega.
**Teste independente**: `metrics node pve1 --timeframe day --json` devolver
a série com o resumo de cada métrica.
**Requisitos**: FR-001, FR-002, NFR-001, NFR-002

#### US-002 — Achar quem consome e saber quando enche (P1)

Como operador, quero a lista de quem mais consumiu no período e a previsão
de quando cada armazenamento enche, para agir antes de faltar recurso.

**Por que P1**: é o que transforma o histórico em ação.
**Teste independente**: `metrics top --metric cpu` ordenar os guests, e
`metrics forecast` estimar os dias de um armazenamento que cresce.
**Requisitos**: FR-003, FR-004, NFR-001, NFR-003

#### US-003 — Ter tudo em todas as superfícies (P1)

Como operador, quero o histórico na API, no MCP, na web e na TUI, para ver
de onde estiver.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: a tool `proxmox_metrics` aparece no MCP, os
gráficos na web e a tela na TUI.
**Requisitos**: FR-005, FR-006, FR-007, FR-008, NFR-001, NFR-002, NFR-003, NFR-004

