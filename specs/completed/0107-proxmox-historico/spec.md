# Especificação integrada: Proxmox VE: histórico de uso e gráficos

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0107 |
| Slug | 0107-proxmox-historico |
| Status | Complete |
| Effort | 7 |
| Effort updated at | 2026-12-27 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0106 com a leitura do histórico de uso: um módulo de lógica novo com resumo, tendência, maiores consumidores e previsão, cinco commands, cinco rotas de leitura, uma tool no MCP, um componente de gráfico novo usado em três telas da web com mockup e Storybook, uma tela na TUI e manuais de quatro edições em dois idiomas. Só leitura, sem tabela nova e sem escrita no Proxmox. |
| ClickUp Task | 17tr6jhmqx5 |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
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

### 6. Cenários BDD de aceite

#### AC-001 — Ler o histórico de um nó

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Histórico do nó

  Scenario: série do dia
    When o operador roda "proxmox metrics node pve1 --timeframe day --json"
    Then a saída traz os pontos com a hora e as métricas de processador, espera de disco, carga, memória, troca, disco raiz e rede de entrada e de saída

  Scenario: unidades
    Then cada métrica vem com a unidade (fração, bytes ou bytes por segundo) e o total quando existe, como a memória total

  Scenario: uma métrica só
    When o operador passa "--metric cpu"
    Then só a métrica pedida aparece

  Scenario: saída para pessoas
    When o operador roda sem "--json"
    Then a saída traz um gráfico de barras em texto e o resumo de cada métrica
```

#### AC-002 — Ler o histórico de uma máquina e de um armazenamento

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: Histórico de guest e de armazenamento

  Scenario: máquina virtual
    When o operador roda "proxmox metrics guest 100 --timeframe hour --json"
    Then a saída traz processador, memória, rede e leitura e escrita de disco da VM 100

  Scenario: contêiner
    When o operador roda "proxmox metrics guest 101"
    Then a leitura usa a rota do contêiner, sem o operador dizer o tipo

  Scenario: armazenamento
    When o operador roda "proxmox metrics storage local-lvm --node pve1 --timeframe week --json"
    Then a saída traz o espaço usado e o total ao longo do período

  Scenario: guest desligado
    Then a série vem com os trechos sem dado marcados, sem erro
```

#### AC-003 — Períodos, consolidação e quantidade de pontos

**Cobre**: US-001, FR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-002 @AC-003
Feature: Período e pontos

  Scenario Outline: período
    When o operador passa "--timeframe <período>"
    Then a requisição leva timeframe "<período>"

    Examples:
      | período |
      | hour    |
      | day     |
      | week    |
      | month   |
      | year    |

  Scenario: consolidação
    When o operador passa "--cf max"
    Then a requisição leva cf "MAX", e o padrão é "AVERAGE"

  Scenario: redução de pontos
    When o operador passa "--points 30"
    Then a série sai com no máximo 30 pontos, cada um a média (ou o máximo, com "--cf max") do trecho que representa

  Scenario: limite
    Then o padrão é 70 pontos e o máximo é 500
```

#### AC-004 — Leitura que falha

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-004
Feature: Erros de leitura

  Scenario Outline: leitura recusada
    When o operador roda "<command>"
    Then o command falha com <motivo>

    Examples:
      | command                                              | motivo                              |
      | proxmox metrics node nada                            | o nó não existe, com os que existem |
      | proxmox metrics guest 999                            | o guest não existe                  |
      | proxmox metrics storage nada --node pve1             | o armazenamento não existe          |
      | proxmox metrics node pve1 --timeframe decade         | o período é inválido                |
      | proxmox metrics node pve1 --metric nada              | a métrica não existe, com as que existem |
      | proxmox metrics node pve1 --points 0                 | a quantidade de pontos é inválida   |

  Scenario: token sem permissão
    Given o Proxmox responde 403
    Then o command falha como permissão negada e diz o privilégio que falta

  Scenario: nó offline
    Then o command diz que o nó não responde, sem travar
```

#### AC-005 — Resumo de cada série

**Cobre**: US-001, FR-002

```gherkin
@US-001 @FR-002 @AC-005
Feature: Resumo

  Scenario: números do período
    When o operador roda "proxmox metrics node pve1 --timeframe day --json"
    Then cada métrica traz o mínimo, a média, o máximo, o último valor e quando o máximo aconteceu

  Scenario: fração do total
    Then a memória e o disco trazem também a porcentagem do total

  Scenario: taxa
    Then a rede e o disco de um guest trazem a taxa média e o total transferido no período
```

#### AC-006 — Tendência

**Cobre**: US-001, FR-002

```gherkin
@US-001 @FR-002 @AC-006
Feature: Tendência

  Scenario: subindo
    Given uma série que cresce de forma constante
    Then a tendência é "rising", com a variação por dia

  Scenario: caindo
    Then a tendência é "falling"

  Scenario: estável
    Given uma série que oscila dentro de uma faixa pequena
    Then a tendência é "stable"

  Scenario: poucos pontos
    Given menos de quatro pontos com dado
    Then a tendência é "unknown"
```

#### AC-007 — Lacunas e série vazia

**Cobre**: US-001, FR-002, NFR-001

```gherkin
@US-001 @FR-002 @NFR-001 @AC-007
Feature: Lacunas

  Scenario: pontos sem dado
    Given uma série com trechos nulos
    Then o resumo ignora os nulos e informa a cobertura do período em porcentagem

  Scenario: série vazia
    Given nenhum ponto com dado
    Then o resumo vem nulo, com o motivo, e o command termina com sucesso

  Scenario: valores fora da faixa
    Given um valor negativo ou não numérico
    Then o ponto é tratado como sem dado
```

#### AC-008 — Maiores consumidores

**Cobre**: US-002, FR-003

```gherkin
@US-002 @FR-003 @AC-008
Feature: Maiores consumidores

  Scenario: por processador
    When o operador roda "proxmox metrics top --metric cpu --timeframe day --json"
    Then a saída traz os guests ordenados pela média de processador no período, com o VMID, o nome, o nó, a média e o máximo

  Scenario: por memória
    When o operador passa "--metric memory"
    Then a ordem segue a média de memória usada

  Scenario: limite
    When o operador passa "--limit 5"
    Then só os cinco primeiros aparecem, e o padrão é 10
```

#### AC-009 — Maiores consumidores: filtros e ordem

**Cobre**: US-002, FR-003

```gherkin
@US-002 @FR-003 @AC-009
Feature: Filtros dos consumidores

  Scenario: um nó
    When o operador passa "--node pve1"
    Then só os guests desse nó entram

  Scenario: pelo máximo
    When o operador passa "--by max"
    Then a ordem segue o máximo do período

  Scenario: rede e disco
    When o operador passa "--metric network" ou "--metric disk-io"
    Then a ordem segue a soma de entrada e saída, ou de leitura e escrita

  Scenario: guest sem dado
    Then um guest sem dado no período fica fora da lista e conta num aviso

  Scenario: leituras em quantidade limitada
    Then as leituras por guest têm um teto de simultâneas e um teto de guests, com aviso quando o teto corta
```

#### AC-010 — Previsão de quando um armazenamento enche

**Cobre**: US-002, FR-004

```gherkin
@US-002 @FR-004 @AC-010
Feature: Previsão

  Scenario: armazenamento que cresce
    When o operador roda "proxmox metrics forecast --json"
    Then cada armazenamento traz o uso atual, o crescimento por dia e a estimativa de dias até encher

  Scenario: estável ou caindo
    Then a estimativa vem nula, com o estado "stable" ou "shrinking"

  Scenario: pouco histórico
    Given menos de uma semana de dados
    Then a estimativa vem nula, com o estado "insufficient"

  Scenario: ordem
    Then a lista vem do que enche antes para o que enche depois

  Scenario: limiar
    When o operador passa "--threshold 90"
    Then a estimativa é de dias até 90%, e o padrão é 100%
```

#### AC-011 — Valores recusados e nenhuma escrita

**Cobre**: US-002, FR-003, FR-004, NFR-001, NFR-003

```gherkin
@US-002 @FR-003 @FR-004 @NFR-001 @NFR-003 @AC-011
Feature: Validação

  Scenario Outline: pedido recusado
    When o operador roda "proxmox metrics <opções>"
    Then o command falha com <motivo>

    Examples:
      | opções                              | motivo                          |
      | top --metric nada                   | a métrica não existe            |
      | top --limit 0                       | o limite é inválido             |
      | top --by mediana                    | a ordem não existe              |
      | forecast --threshold 0              | o limiar é inválido             |
      | forecast --threshold 101            | o limiar é inválido             |
      | forecast --storage nada             | o armazenamento não existe      |

  Scenario: só leitura
    Then nenhum command de "proxmox metrics" envia requisição de escrita, e nenhum tem "--yes" nem "--dry-run"

  Scenario: a previsão é estimativa
    Then a saída diz que a estimativa vem de uma linha reta sobre o histórico e pode errar
```

#### AC-012 — Histórico pela API do serviço

**Cobre**: US-003, FR-005

```gherkin
@US-003 @FR-005 @AC-012
Feature: Leituras pela API

  Scenario Outline: leitura
    When o cliente lê GET /api/v1/proxmox/casa/metrics/<rota>
    Then a resposta traz a mesma leitura do command

    Examples:
      | rota     |
      | node     |
      | guest    |
      | storage  |
      | top      |
      | forecast |

  Scenario: parâmetros
    Then "node", "vmid", "storage", "timeframe", "cf", "metric", "points", "by", "limit" e "threshold" valem na consulta como nas opções dos commands

  Scenario: OpenAPI
    Then as rotas e os campos estão em GET /api/v1/openapi.json
```

#### AC-013 — API: só leitura

**Cobre**: US-003, FR-005, NFR-003

```gherkin
@US-003 @FR-005 @NFR-003 @AC-013
Feature: Só leitura na API

  Scenario: sem operação
    Then nenhum command de "proxmox metrics" existe no catálogo de operações

  Scenario: método
    When o cliente envia POST a uma rota de métricas
    Then a resposta é 405 ou 404, como as outras rotas de leitura do projeto

  Scenario: nenhuma escrita no Proxmox
    Then as leituras só fazem requisições GET ao Proxmox
```

#### AC-014 — API: erros e limites

**Cobre**: US-003, FR-005, NFR-001, NFR-002

```gherkin
@US-003 @FR-005 @NFR-001 @NFR-002 @AC-014
Feature: Erros pela API

  Scenario Outline: pedido recusado
    When o cliente faz <pedido>
    Then a resposta é <status> com o código <código>

    Examples:
      | pedido                                   | status | código                |
      | a leitura sem sessão                     | 401    | session_required      |
      | a leitura de uma conexão inexistente     | 404    | connection_not_found  |
      | a leitura de um nó inexistente           | 404    | not_found             |
      | um período inválido                      | 400    | invalid_argument      |
      | pontos acima do limite                   | 400    | invalid_argument      |
      | a leitura de guest sem o vmid            | 400    | invalid_argument      |

  Scenario: tamanho
    Then a resposta nunca passa de 500 pontos por métrica

  Scenario: servidor que não responde
    Then a leitura responde 502 com o tipo da falha
```

#### AC-015 — Tool do histórico no MCP

**Cobre**: US-003, FR-006, NFR-004

```gherkin
@US-003 @FR-006 @NFR-004 @AC-015
Feature: Histórico pelo MCP

  Scenario: tool registrada
    When o cliente lista as tools numa edição com Proxmox
    Then "proxmox_metrics" aparece e o total é 100

  Scenario: leitura
    When o cliente chama "proxmox_metrics" com o recurso "node"
    Then o resultado traz o resumo de cada métrica como o command

  Scenario: os outros recursos
    Then "guest", "storage", "top" e "forecast" respondem como os commands

  Scenario: stdio e HTTP
    Then a tool responde igual por stdio e por HTTP
```

#### AC-016 — MCP: resumo primeiro e pontos limitados

**Cobre**: US-003, FR-006, NFR-002, NFR-003

```gherkin
@US-003 @FR-006 @NFR-002 @NFR-003 @AC-016
Feature: Volume no MCP

  Scenario: resumo por padrão
    When o cliente chama sem pedir os pontos
    Then o resultado traz só o resumo e a tendência de cada métrica

  Scenario: pontos sob pedido
    When o cliente passa "points" com um número
    Then a série vem com no máximo esse número de pontos, e nunca mais de 120

  Scenario: é leitura
    Then a tool é marcada como leitura e não tem "dry_run" nem "confirm"
```

#### AC-017 — MCP: limites, edições e paridade

**Cobre**: US-003, FR-006, NFR-001, NFR-003, NFR-004

```gherkin
@US-003 @FR-006 @NFR-001 @NFR-003 @NFR-004 @AC-017
Feature: Limites no MCP

  Scenario: edições sem Proxmox
    When o cliente lista as tools nas edições macos, windows e wsl
    Then a tool não aparece

  Scenario: paridade
    Then o teste de paridade tem os commands de "proxmox metrics" nas quatro edições e nas quatro superfícies

  Scenario Outline: chamada recusada
    When o cliente chama "proxmox_metrics" com <argumentos>
    Then a tool recusa com <motivo>

    Examples:
      | argumentos                      | motivo                    |
      | um recurso que não existe       | o recurso não existe      |
      | "guest" sem o vmid              | falta o vmid              |
      | "points" acima de 120           | o limite de pontos        |
      | um campo que não vale no recurso | o campo não vale          |
```

#### AC-018 — Web: gráficos na página do nó

**Cobre**: US-003, FR-007

```gherkin
@US-003 @FR-007 @AC-018
Feature: Histórico do nó na web

  Scenario: aba
    When o operador abre a aba Histórico da página do nó
    Then os gráficos de processador, memória, rede e carga aparecem, cada um com o mínimo, a média, o máximo e o último valor

  Scenario: período
    When o operador troca o período
    Then os gráficos leem de novo com o período escolhido, e a escolha fica na URL

  Scenario: maiores consumidores
    Then a aba mostra a tabela dos maiores consumidores do nó, com a coluna ID (o VMID) e a linha como link para o detalhe do guest

  Scenario: valor no ponto
    Then cada gráfico tem uma tabela equivalente dos valores, alcançável por teclado e por leitor de tela
```

#### AC-019 — Web: guest, armazenamento e previsão

**Cobre**: US-003, FR-004, FR-007

```gherkin
@US-003 @FR-004 @FR-007 @AC-019
Feature: Histórico de guest e de armazenamento na web

  Scenario: guest
    When o operador abre o detalhe de uma máquina
    Then o histórico de processador, memória, rede e disco aparece com o seletor de período

  Scenario: armazenamento
    Then a seção de armazenamento mostra o uso ao longo do tempo de cada armazenamento

  Scenario: previsão
    Then cada armazenamento que cresce mostra os dias estimados até encher, com símbolo, cor e palavra, e o aviso de que é estimativa

  Scenario: sem previsão
    Then um armazenamento estável ou com pouco histórico diz isso, sem número
```

#### AC-020 — Web: estados e acessibilidade

**Cobre**: US-003, FR-007, NFR-001, NFR-002

```gherkin
@US-003 @FR-007 @NFR-001 @NFR-002 @AC-020
Feature: Estados

  Scenario: sem dado
    Then um gráfico sem dado no período mostra o estado vazio com o motivo, e os trechos sem dado aparecem como lacuna, sem linha inventada

  Scenario: leitura que falha
    Then cada gráfico tem o próprio erro com tentar de novo, sem derrubar a página

  Scenario: pontos
    Then a web pede no máximo os pontos que a largura mostra

  Scenario: estados
    Then as telas tratam carregando, vazio, erro de leitura, permissão negada, nó offline e guest desligado

  Scenario: movimento
    Then os gráficos respeitam "prefers-reduced-motion"
```

#### AC-021 — TUI: tela do histórico

**Cobre**: US-003, FR-008

```gherkin
@US-003 @FR-008 @AC-021
Feature: Histórico na aba Proxmox da TUI

  Scenario: tela
    When o operador aperta a tecla do histórico
    Then a tela mostra o gráfico de barras de cada métrica do alvo selecionado (nó, guest ou armazenamento), com o mínimo, a média, o máximo e o último valor

  Scenario: período
    Then uma tecla troca o período entre hora, dia, semana, mês e ano

  Scenario: tendência
    Then cada métrica traz a tendência com símbolo, cor e palavra
```

#### AC-022 — TUI: consumidores e previsão

**Cobre**: US-003, FR-004, FR-008

```gherkin
@US-003 @FR-004 @FR-008 @AC-022
Feature: Consumidores e previsão na TUI

  Scenario: maiores consumidores
    Then a tela lista os maiores consumidores com barras e deixa trocar a métrica

  Scenario: previsão
    Then a tela lista os armazenamentos com os dias estimados até encher, do que enche antes para o que enche depois

  Scenario: sem previsão
    Then um armazenamento estável ou com pouco histórico diz isso, sem número

  Scenario: erro
    Given a leitura falha
    Then a TUI mostra a causa e deixa tentar de novo
```

#### AC-023 — TUI: teclas, estados e paridade

**Cobre**: US-003, FR-008, NFR-001, NFR-002, NFR-004

```gherkin
@US-003 @FR-008 @NFR-001 @NFR-002 @NFR-004 @AC-023
Feature: Teclas na TUI

  Scenario: barra e ajuda
    Then as teclas novas aparecem na barra de teclas e na ajuda, e nenhuma tecla antiga da aba deixa de funcionar

  Scenario: paridade
    Then os commands novos têm a tecla da TUI em "shared/parity.ts"

  Scenario: pontos
    Then a TUI pede os pontos que cabem na largura do painel

  Scenario: quadros de referência
    Then o histórico do nó, o de um guest, os consumidores e a previsão têm quadros em 80x24, 100x30, 120x40 e 200x60
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `proxmox metrics node`, `guest` e `storage` devem ler o histórico de uso que o Proxmox guarda, nos períodos de hora, dia, semana, mês e ano, com a consolidação por média ou por máximo, a escolha de métricas e a redução da série a uma quantidade de pontos.
- **FR-002**: Cada série deve vir com o resumo (mínimo, média, máximo, último valor, quando o máximo aconteceu, a porcentagem do total ou a taxa), a cobertura do período e a tendência (subindo, caindo, estável ou desconhecida).
- **FR-003**: `proxmox metrics top` deve listar os guests que mais consumiram processador, memória, rede ou disco no período, pela média ou pelo máximo, por conexão ou por nó, com limite.
- **FR-004**: `proxmox metrics forecast` deve estimar, pela tendência do histórico, em quantos dias cada armazenamento chega ao limiar, e dizer quando não há como estimar.
- **FR-005**: A API do serviço deve ler em `GET /api/v1/proxmox/:connection/metrics/{node,guest,storage,top,forecast}` e descrever tudo no OpenAPI, sem operação de escrita.
- **FR-006**: O MCP deve registrar a tool de leitura `proxmox_metrics`, com o resumo por padrão e os pontos sob pedido, por stdio e HTTP, nas quatro edições com Proxmox.
- **FR-007**: A web deve mostrar o histórico em gráficos na página do nó, no detalhe do guest e na seção de armazenamento, com o seletor de período, os maiores consumidores e a previsão.
- **FR-008**: A aba Proxmox da TUI deve ter a tela do histórico, com gráficos de barras, o seletor de período, os maiores consumidores e a previsão.

#### Não funcionais

- **NFR-001**: erro com causa legível quando o alvo, o período, a métrica ou um valor não existe ou é inválido, ou falta a permissão; série sem dado não é erro, e um gráfico que falha não derruba a tela.
- **NFR-002**: volume sob controle: a série sai reduzida a no máximo 500 pontos por métrica (120 no MCP, com o resumo por padrão), e a web e a TUI pedem só os pontos que mostram.
- **NFR-003**: só leitura: nenhum command, rota ou tool desta spec envia requisição de escrita ao Proxmox nem existe no catálogo de operações.
- **NFR-004**: paridade: o teste de paridade cobre os commands de `proxmox metrics` nas quatro edições e nas quatro superfícies.

#### Erros e casos-limite

- Ponto sem dado (nó desligado, guest parado, Proxmox reiniciado): vira
  lacuna. O resumo ignora e informa a cobertura do período.
- Série inteira sem dado: resumo nulo com o motivo, sem erro.
- Valor negativo ou não numérico: tratado como sem dado.
- Guest que mudou de nó: o histórico vem do nó onde ele está agora; o
  Proxmox guarda o histórico por guest, e a leitura segue o nó atual.
- Guest ou armazenamento criado há pouco: poucos pontos; tendência
  `unknown` e previsão `insufficient`.
- Métricas que mudam com a versão do Proxmox (nomes de campos, pressão de
  recursos nas versões novas): o lote 1 confere nos fontes e entrega nomes
  estáveis; campo que a versão não devolve fica ausente, sem erro.
- Armazenamento compartilhado: aparece uma vez na previsão, lido por um nó
  que o alcança.
- Armazenamento desligado ou que não informa uso: fora da previsão, com
  aviso.
- Maiores consumidores numa conexão grande: teto de guests lidos e de
  leituras simultâneas, com aviso quando o teto corta a lista.
- Previsão: regressão linear sobre o uso do período (padrão `month`);
  crescimento nulo ou negativo não tem estimativa; estimativa acima de dez
  anos vira "mais de dez anos"; a saída diz que é estimativa.
- Redução de pontos: cada ponto de saída é a média dos pontos do trecho
  (ou o máximo, com `cf` máximo); um trecho só com lacunas continua lacuna.
- Privilégio: o lote 1 confere nos fontes o privilégio de cada rota
  (`Sys.Audit`, `VM.Audit`, `Datastore.Audit`) e registra.
- Histórico que ainda não tem arquivo no Proxmox: série sem dado, não
  erro (DEC-009).
- Nó offline: a leitura falha com a causa, sem travar; `top` e `forecast`
  seguem com os outros nós e avisam.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Não se aplica: um subagente de código por lote, com revisão do orquestrador.

#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 a 0106 é a base: transporte,
conexões, a leitura dos nós, dos guests e dos armazenamentos, e a página do
nó da spec 0106, que ganha a aba Histórico.

#### Arquitetura e módulos

- `shared/proxmox/metrics.ts`: a leitura do histórico, a normalização das
  métricas e das unidades, a redução de pontos, o resumo, a cobertura, a
  tendência, os maiores consumidores e a previsão. Só leitura.
- `shared/commands/proxmox.ts`: os commands novos, sob `proxmox metrics`.

#### Migrations

Nenhuma: a spec não cria nem altera tabela.

#### Models

Sem ORM e sem tabela nova.

#### Controllers e casos de uso

Rotas de leitura sob `/api/v1/proxmox/:connection/metrics/`: `node`,
`guest`, `storage`, `top` e `forecast`. Não há operação em
`POST /api/v1/operations` nem rota de escrita: a spec só lê.

#### Views e experiência

Web: o componente `TimeSeries` em `web/src/components/viz/`, e
`NodeHistory`, `GuestHistory` e `StorageHistory` em
`web/src/modules/proxmox/`. TUI: `shared/tui/proxmox-metrics.ts`, ligado em
`shared/tui/proxmox.ts`.

#### Queries e repositórios

Nenhuma consulta nova ao `service.db`.

#### Jobs e processamento assíncrono

Não há tarefa do Proxmox nem trabalho em segundo plano. `top` e `forecast`
fazem várias leituras com um teto de simultâneas.

#### Estrutura de arquivos

```text
shared/proxmox/metrics.ts
shared/commands/proxmox.ts
shared/service/api/{routes/proxmox,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-metrics}.ts
shared/tests/proxmox-{metrics,metrics-analysis,metrics-api,metrics-mcp}.test.ts
shared/tests/tui-proxmox-metrics.test.ts
web/src/components/viz/TimeSeries.tsx
web/src/modules/proxmox/{NodeHistory,GuestHistory,StorageHistory}.tsx
web/src/modules/proxmox/metrics-messages.ts
web/tests/modules/proxmox-metrics.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. O histórico vive no Proxmox e não é copiado.

#### Estados e transições

Uma tendência é subindo, caindo, estável ou desconhecida. Uma previsão tem
estimativa, ou é estável, encolhendo ou sem histórico suficiente.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db`. Os pontos não são guardados.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: os gráficos na página do nó, no detalhe do guest e na seção de
armazenamento da web, e a tela do histórico na aba Proxmox da TUI.

#### Stack e convenções de interface

As da web atual (React 19, Tailwind 4, componentes de `web/src/components`)
e da TUI (`TUI.md`, tokens de tema).

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox/:connection/node/:node` | a aba Histórico: gráficos do nó e os maiores consumidores do nó |
| `/proxmox/:connection/guests/:vmid` | o histórico da máquina ou do contêiner |
| `/proxmox` | na seção de armazenamento, o uso ao longo do tempo e a previsão de cada armazenamento |
| Aba Proxmox (TUI) | os mesmos dados na tela do histórico |

#### Fluxo de informação e navegação

Página do nó → aba Histórico → período → gráficos → linha de um consumidor
→ detalhe do guest → histórico do guest. `/proxmox` → armazenamento →
uso ao longo do tempo e previsão. Na TUI: alvo selecionado (nó, guest ou
armazenamento) → tecla → tela do histórico → tecla do período → parte dos
consumidores ou da previsão.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: abas da página do nó — **Rótulo**: Histórico — **Destino**: a
  aba nova, ao lado das abas da spec 0106.
- **Menu**: detalhe do guest — **Rótulo**: Histórico — **Destino**: a
  parte nova da página do guest.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

Não há formulário de escrita. Os controles são de leitura:

- o seletor de período (hora, dia, semana, mês, ano), como grupo de
  opções, com a escolha na URL;
- a escolha entre média e máximo;
- a métrica dos maiores consumidores;
- Atualizar, e tentar de novo em cada gráfico que falhou.

#### Composição e disposição

Os gráficos ficam em grade de duas colunas em telas largas e em uma coluna
em 390 px. Cada gráfico é um cartão com o título, o último valor em
destaque, a linha do tempo com o eixo de hora ou de data, as lacunas
visíveis, o mínimo, a média e o máximo em `Meta`, e a tabela equivalente
recolhida. Memória e disco mostram a linha do total. Rede e disco de guest
mostram as duas séries (entrada e saída, leitura e escrita) com legenda e
estilos que não dependem só de cor. Os maiores consumidores ficam num
`DataGrid` em largura total com a coluna ID. A previsão aparece no cartão
de cada armazenamento, com o estado em símbolo, cor e palavra.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (`DataGrid`, aviso, `RegionState`,
abas, e `Sparkline`, `SeriesPoints` e `Bars` de `viz/` como base) e os do
módulo Proxmox das specs 0091 a 0106 (`Meta`, as abas da página do nó). O
componente novo `TimeSeries` ganha story e entra em `INTERFACE.md`.

#### Estados e acessibilidade

Carregando, vazio (sem dado no período, com o motivo), lacunas, erro de
leitura por gráfico com tentar de novo, permissão negada, nó offline e
guest desligado. Cada gráfico tem nome acessível, um resumo em texto e uma
tabela equivalente dos valores alcançável por teclado. As séries se
distinguem por traço e rótulo, não só por cor. O seletor de período segue o
padrão de teclado de grupo de opções. A linha da tabela de consumidores é
link por mouse e teclado. O movimento respeita `prefers-reduced-motion`.

#### Contrato CRUD

- **Operações**: listar, consultar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID na tabela dos maiores consumidores da aba Histórico da página do nó — Tarefa: T029
- **consultar**: a linha do consumidor é link por mouse e teclado e abre o detalhe do guest, com o histórico dele — Tarefa: T029

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre em cada tarefa de interface e no Delivery Gate:
  bordas, espaçamentos, margens, padding e tipografia nos temas `terminal`,
  `night` e `day`, nas larguras 1440, 1024 e 390 da web (Storybook e
  mockup) e nos tamanhos de referência da TUI, com os quadros versionados.
- Registre método, viewport, estados, achados e ajustes na tarefa.

#### APIs expostas

Seção 7, FR-005 e FR-006.

#### APIs externas utilizadas

API REST do Proxmox VE (`/api2/json`), pelos caminhos da seção 2.

#### Documentação das APIs consultadas

Documentação pública da API do Proxmox VE, citada na seção 2.

#### Eventos e outros contratos

Nenhum evento novo. As operações usam o registro de operações existente.

### 11. Estratégia TDD

Um teste RED por cenário, com o marcador `SPECSFY: AC-NNN`, antes do
código. O transporte é injetado, como nas specs 0090 a 0106: os testes usam
um transporte falso que registra as requisições e devolve respostas
gravadas.

#### Evidência RED-GREEN-REFACTOR

Cada lote registra no relatório o RED observado e o GREEN de cada cenário.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003, AC-004 | Unidade | `shared/tests/proxmox-metrics.test.ts` | Passed: `bun test shared/tests/proxmox-metrics.test.ts` com 31 casos e 0 falhas; `bun run validate` com 5188 passando e 0 falhas em 27/12/2026 |
| FR-002 | AC-005, AC-006, AC-007 | Unidade | `shared/tests/proxmox-metrics-analysis.test.ts` | Passed: `bun test shared/tests/proxmox-metrics-analysis.test.ts` com 41 casos e 0 falhas; `bun run validate` com 5188 passando e 0 falhas em 27/12/2026 |
| FR-003 | AC-008, AC-009, AC-011 | Unidade | `shared/tests/proxmox-metrics-analysis.test.ts` | Passed: `bun test shared/tests/proxmox-metrics-analysis.test.ts` com 41 casos e 0 falhas; `bun run validate` com 5188 passando e 0 falhas em 27/12/2026 |
| FR-004 | AC-010, AC-011, AC-019, AC-022 | Unidade | `shared/tests/proxmox-metrics-analysis.test.ts` | Passed: `bun test shared/tests/proxmox-metrics-analysis.test.ts` com 41 casos e 0 falhas; `bun run validate` com 5188 passando e 0 falhas em 27/12/2026 |
| FR-005 | AC-012, AC-013, AC-014 | Integração | `shared/tests/proxmox-metrics-api.test.ts` | Passed: `bun test shared/tests/proxmox-metrics-api.test.ts` com 13 casos e 0 falhas; `bun run validate` com 5188 passando e 0 falhas em 27/12/2026 |
| FR-006 | AC-015, AC-016, AC-017 | Integração | `shared/tests/proxmox-metrics-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-metrics-mcp.test.ts` com 12 casos e 0 falhas; `bun run validate` com 5188 passando e 0 falhas em 27/12/2026 |
| FR-007 | AC-018, AC-019, AC-020 | Componente | `web/tests/modules/proxmox-metrics.test.tsx` | Passed: `bun test web/tests/modules/proxmox-metrics.test.tsx` com 17 casos e 0 falhas; `bun run validate` com 5188 passando e 0 falhas em 27/12/2026 |
| FR-008 | AC-021, AC-022, AC-023 | Componente | `shared/tests/tui-proxmox-metrics.test.ts` | Passed: `bun test shared/tests/tui-proxmox-metrics.test.ts` com 38 casos e 0 falhas; `bun run validate` com 5188 passando e 0 falhas em 27/12/2026 |
| NFR-001 | AC-004, AC-007, AC-011, AC-014, AC-017, AC-020, AC-023 | Unidade | `shared/tests/proxmox-metrics.test.ts` | Passed: `bun test shared/tests/proxmox-metrics.test.ts` com 31 casos e 0 falhas; `bun run validate` com 5188 passando e 0 falhas em 27/12/2026 |
| NFR-002 | AC-003, AC-014, AC-016, AC-020, AC-023 | Unidade | `shared/tests/proxmox-metrics.test.ts` | Passed: `bun test shared/tests/proxmox-metrics.test.ts` com 31 casos e 0 falhas; `bun run validate` com 5188 passando e 0 falhas em 27/12/2026 |
| NFR-003 | AC-011, AC-013, AC-016, AC-017 | Unidade | `shared/tests/proxmox-metrics-analysis.test.ts` | Passed: `bun test shared/tests/proxmox-metrics-analysis.test.ts` com 41 casos e 0 falhas; `bun run validate` com 5188 passando e 0 falhas em 27/12/2026 |
| NFR-004 | AC-015, AC-017, AC-023 | Integração | `shared/tests/proxmox-metrics-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-metrics-mcp.test.ts` com 12 casos e 0 falhas; `bun run validate` com 5188 passando e 0 falhas em 27/12/2026 |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-metrics.test.ts shared/tests/proxmox-metrics-analysis.test.ts shared/tests/proxmox-metrics-api.test.ts shared/tests/proxmox-metrics-mcp.test.ts web/tests/modules/proxmox-metrics.test.tsx shared/tests/tui-proxmox-metrics.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 900 bun run validate < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp bun run coverage)
(cd setupvibe && bun run docs:coverage)
```

#### Gate do Ato I — Definição

Pending.

#### Gate do Ato II — Plano

Pending.

#### Gate do Ato III — Entrega

Pending.

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (ler o histórico de um nó) em `shared/tests/proxmox-metrics.test.ts`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-metrics.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (ler o histórico de uma máquina e de um armazenamento) em `shared/tests/proxmox-metrics.test.ts`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-metrics.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (períodos, consolidação e quantidade de pontos) em `shared/tests/proxmox-metrics.test.ts`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, FR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-metrics.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-001] Escrever o teste RED de AC-004 (leitura que falha) em `shared/tests/proxmox-metrics.test.ts`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-metrics.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-001] Escrever o teste RED de AC-005 (resumo de cada série) em `shared/tests/proxmox-metrics-analysis.test.ts`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-001, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-metrics-analysis.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-001] Escrever o teste RED de AC-006 (tendência) em `shared/tests/proxmox-metrics-analysis.test.ts`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-001, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-metrics-analysis.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-001] Escrever o teste RED de AC-007 (lacunas e série vazia) em `shared/tests/proxmox-metrics-analysis.test.ts`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-metrics-analysis.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-002] Escrever o teste RED de AC-008 (maiores consumidores) em `shared/tests/proxmox-metrics-analysis.test.ts`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-metrics-analysis.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-002] Escrever o teste RED de AC-009 (maiores consumidores: filtros e ordem) em `shared/tests/proxmox-metrics-analysis.test.ts`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-metrics-analysis.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-002] Escrever o teste RED de AC-010 (previsão de quando um armazenamento enche) em `shared/tests/proxmox-metrics-analysis.test.ts`, com o marcador `SPECSFY: AC-010` — Refs: AC-010, US-002, FR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-metrics-analysis.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-002] Escrever o teste RED de AC-011 (valores recusados e nenhuma escrita) em `shared/tests/proxmox-metrics-analysis.test.ts`, com o marcador `SPECSFY: AC-011` — Refs: AC-011, US-002, FR-003, FR-004, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-metrics-analysis.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-003] Escrever o teste RED de AC-012 (histórico pela api do serviço) em `shared/tests/proxmox-metrics-api.test.ts`, com o marcador `SPECSFY: AC-012` — Refs: AC-012, US-003, FR-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-metrics-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-003] Escrever o teste RED de AC-013 (api: só leitura) em `shared/tests/proxmox-metrics-api.test.ts`, com o marcador `SPECSFY: AC-013` — Refs: AC-013, US-003, FR-005, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-metrics-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-003] Escrever o teste RED de AC-014 (api: erros e limites) em `shared/tests/proxmox-metrics-api.test.ts`, com o marcador `SPECSFY: AC-014` — Refs: AC-014, US-003, FR-005, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-metrics-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T015 [TEST] [TDD] [US-003] Escrever o teste RED de AC-015 (tool do histórico no mcp) em `shared/tests/proxmox-metrics-mcp.test.ts`, com o marcador `SPECSFY: AC-015` — Refs: AC-015, US-003, FR-006, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-metrics-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [TEST] [TDD] [US-003] Escrever o teste RED de AC-016 (mcp: resumo primeiro e pontos limitados) em `shared/tests/proxmox-metrics-mcp.test.ts`, com o marcador `SPECSFY: AC-016` — Refs: AC-016, US-003, FR-006, NFR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-metrics-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T017 [TEST] [TDD] [US-003] Escrever o teste RED de AC-017 (mcp: limites, edições e paridade) em `shared/tests/proxmox-metrics-mcp.test.ts`, com o marcador `SPECSFY: AC-017` — Refs: AC-017, US-003, FR-006, NFR-001, NFR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-metrics-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [TEST] [TDD] [US-003] Escrever o teste RED de AC-018 (web: gráficos na página do nó) em `web/tests/modules/proxmox-metrics.test.tsx`, com o marcador `SPECSFY: AC-018` — Refs: AC-018, US-003, FR-007 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-metrics.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [TEST] [TDD] [US-003] Escrever o teste RED de AC-019 (web: guest, armazenamento e previsão) em `web/tests/modules/proxmox-metrics.test.tsx`, com o marcador `SPECSFY: AC-019` — Refs: AC-019, US-003, FR-004, FR-007 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-metrics.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T020 [TEST] [TDD] [US-003] Escrever o teste RED de AC-020 (web: estados e acessibilidade) em `web/tests/modules/proxmox-metrics.test.tsx`, com o marcador `SPECSFY: AC-020` — Refs: AC-020, US-003, FR-007, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-metrics.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T021 [TEST] [TDD] [US-003] Escrever o teste RED de AC-021 (tui: tela do histórico) em `shared/tests/tui-proxmox-metrics.test.ts`, com o marcador `SPECSFY: AC-021` — Refs: AC-021, US-003, FR-008 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-metrics.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T022 [TEST] [TDD] [US-003] Escrever o teste RED de AC-022 (tui: consumidores e previsão) em `shared/tests/tui-proxmox-metrics.test.ts`, com o marcador `SPECSFY: AC-022` — Refs: AC-022, US-003, FR-004, FR-008 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-metrics.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T023 [TEST] [TDD] [US-003] Escrever o teste RED de AC-023 (tui: teclas, estados e paridade) em `shared/tests/tui-proxmox-metrics.test.ts`, com o marcador `SPECSFY: AC-023` — Refs: AC-023, US-003, FR-008, NFR-001, NFR-002, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-metrics.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código, por história

- [x] T024 [CODE] [US-001] Implementar a leitura do histórico do nó, do guest e do armazenamento, com os períodos, a consolidação, a escolha de métricas, as unidades e a redução de pontos, em `shared/proxmox/metrics.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-007, AC-011, AC-014, AC-016, AC-017, AC-020, AC-023, US-001, FR-001, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-metrics.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T024","refs":["AC-001","AC-002","AC-003","AC-004","AC-007","AC-011","AC-014","AC-016","AC-017","AC-020","AC-023","US-001","FR-001","NFR-001","NFR-002"],"files":["shared/proxmox/metrics.ts"],"commands":[{"run":"bun test shared/tests/proxmox-metrics.test.ts shared/tests/proxmox-metrics-analysis.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T025 [CODE] [US-002] Implementar o resumo, a cobertura, a tendência, os maiores consumidores com teto de leituras e a previsão de armazenamento em `shared/proxmox/metrics.ts` — Refs: AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-013, AC-014, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, US-002, FR-002, FR-003, FR-004, NFR-001, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-metrics-analysis.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T025","refs":["AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-013","AC-014","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","US-002","FR-002","FR-003","FR-004","NFR-001","NFR-003"],"files":["shared/proxmox/metrics.ts"],"commands":[{"run":"bun test shared/tests/proxmox-metrics.test.ts shared/tests/proxmox-metrics-analysis.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T026 [CODE] [US-002] Registrar os commands `proxmox metrics node`, `guest`, `storage`, `top` e `forecast` em `shared/commands/proxmox.ts`, com o gráfico de barras em texto na saída para pessoas — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-019, AC-022, US-002, FR-001, FR-002, FR-003, FR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-metrics-analysis.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T026","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-019","AC-022","US-002","FR-001","FR-002","FR-003","FR-004"],"files":["shared/commands/proxmox.ts"],"commands":[{"run":"bun test shared/tests/proxmox-metrics.test.ts shared/tests/proxmox-metrics-analysis.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T027 [CODE] [US-003] Expor as rotas de leitura do histórico em `shared/service/api/routes/proxmox.ts` e descrever tudo em `shared/service/api/openapi.ts`, sem operação no catálogo — Refs: AC-003, AC-004, AC-007, AC-011, AC-012, AC-013, AC-014, AC-016, AC-017, AC-020, AC-023, US-003, FR-005, NFR-001, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-metrics-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T027","refs":["AC-003","AC-004","AC-007","AC-011","AC-012","AC-013","AC-014","AC-016","AC-017","AC-020","AC-023","US-003","FR-005","NFR-001","NFR-002","NFR-003"],"files":["shared/service/api/routes/proxmox.ts","shared/service/api/openapi.ts"],"commands":[{"run":"bun test shared/tests/proxmox-metrics-api.test.ts shared/tests/proxmox-metrics-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T028 [CODE] [US-003] Registrar a tool `proxmox_metrics` em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts` — Refs: AC-003, AC-011, AC-013, AC-014, AC-015, AC-016, AC-017, AC-020, AC-023, US-003, FR-006, NFR-002, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-metrics-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T028","refs":["AC-003","AC-011","AC-013","AC-014","AC-015","AC-016","AC-017","AC-020","AC-023","US-003","FR-006","NFR-002","NFR-003","NFR-004"],"files":["shared/mcp/tools.ts","shared/parity.ts"],"commands":[{"run":"bun test shared/tests/proxmox-metrics-api.test.ts shared/tests/proxmox-metrics-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T029 [CODE] [US-003] Implementar o componente de gráfico de série `web/src/components/viz/TimeSeries.tsx`, com a tabela equivalente dos valores, e a aba Histórico da página do nó em `web/src/modules/proxmox/NodeHistory.tsx`, com a listagem dos maiores consumidores em `DataGrid` em largura total com a coluna ID e a linha como link que abre o detalhe do guest, com story e os dados em `mockup/data/proxmox.ts` — Refs: AC-003, AC-004, AC-007, AC-011, AC-014, AC-016, AC-017, AC-018, AC-019, AC-020, AC-023, US-003, FR-007, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-metrics.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T029","refs":["AC-003","AC-004","AC-007","AC-011","AC-014","AC-016","AC-017","AC-018","AC-019","AC-020","AC-023","US-003","FR-007","NFR-001","NFR-002"],"files":["web/src/components/viz/TimeSeries.tsx","web/src/modules/proxmox/NodeHistory.tsx","mockup/data/proxmox.ts"],"commands":[{"run":"bun test web/tests/modules/proxmox-metrics.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T030 [CODE] [US-003] Implementar o histórico no detalhe do guest em `web/src/modules/proxmox/GuestHistory.tsx`, com o seletor de período e os estados, com story — Refs: AC-003, AC-004, AC-007, AC-011, AC-014, AC-016, AC-017, AC-018, AC-019, AC-020, AC-023, US-003, FR-007, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-metrics.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T030","refs":["AC-003","AC-004","AC-007","AC-011","AC-014","AC-016","AC-017","AC-018","AC-019","AC-020","AC-023","US-003","FR-007","NFR-001","NFR-002"],"files":["web/src/modules/proxmox/GuestHistory.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-metrics.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T031 [CODE] [US-003] Implementar o uso ao longo do tempo e a previsão na seção de armazenamento em `web/src/modules/proxmox/StorageHistory.tsx`, com story, a leitura em `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts` e os textos em `web/src/modules/proxmox/metrics-messages.ts` — Refs: AC-004, AC-007, AC-010, AC-011, AC-014, AC-017, AC-018, AC-019, AC-020, AC-022, AC-023, US-003, FR-004, FR-007, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-metrics.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T031","refs":["AC-004","AC-007","AC-010","AC-011","AC-014","AC-017","AC-018","AC-019","AC-020","AC-022","AC-023","US-003","FR-004","FR-007","NFR-001"],"files":["web/src/modules/proxmox/StorageHistory.tsx","web/src/lib/api.ts","web/src/lib/types.ts","web/src/modules/proxmox/metrics-messages.ts"],"commands":[{"run":"bun test web/tests/modules/proxmox-metrics.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T032 [CODE] [US-003] Implementar a tela do histórico na TUI em `shared/tui/proxmox-metrics.ts`, com os gráficos de barras, o seletor de período, os consumidores e a previsão, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência — Refs: AC-003, AC-004, AC-007, AC-010, AC-011, AC-014, AC-015, AC-016, AC-017, AC-019, AC-020, AC-021, AC-022, AC-023, US-003, FR-008, FR-004, NFR-001, NFR-002, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-metrics.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T032","refs":["AC-003","AC-004","AC-007","AC-010","AC-011","AC-014","AC-015","AC-016","AC-017","AC-019","AC-020","AC-021","AC-022","AC-023","US-003","FR-008","FR-004","NFR-001","NFR-002","NFR-004"],"files":["shared/tui/proxmox-metrics.ts","shared/tui/proxmox.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test shared/tests/tui-proxmox-metrics.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

#### Fase 3 — Documentação e regressão

- [x] T033 [DOC] [US-003] Documentar os commands, as tools, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de `linux/docs/cli.md`, com `docs/comandos.md` e a página `docs/conceitos/proxmox.md` — Refs: AC-012, AC-013, AC-014, AC-015, AC-016, AC-017, US-003, FR-005, FR-006 — Depends: T024, T025, T026, T027, T028, T029, T030, T031, T032
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T033","refs":["AC-012","AC-013","AC-014","AC-015","AC-016","AC-017","US-003","FR-005","FR-006"],"files":["linux/docs/cli.md","docs/comandos.md","docs/conceitos/proxmox.md"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T034 [TEST] [US-003] Rodar `bun run validate`, `bun run coverage` e `bun run docs:coverage` pelo orquestrador, com a regressão de paridade em `shared/tests/proxmox-metrics-mcp.test.ts`, e registrar a evidência na seção 12 — Refs: AC-015, AC-017, AC-023, US-003, NFR-004 — Depends: T033
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run validate`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

### 15. Ordem de execução

Um lote por vez, com o Claude Opus 5.6 em esforço médio:

1. Lote 1 (núcleo e CLI): T001 a T011 e T024 a T026.
2. Lote 2 (API e MCP): T012 a T017, T027 e T028.
3. Lote 3 (web, mockup e Storybook): T018 a T020 e T029 a T031.
4. Lote 4 (TUI): T021 a T023 e T032.
5. Lote 5 (manuais): T033.

T034 fica com o orquestrador, junto do commit e da release.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Specs 0090 a 0106 (módulo `shared/proxmox/` e a página do nó),
  publicadas até a `v2.0.0-dev.120`.
- Proxmox VE 8 ou superior para o uso real.

#### Riscos

- Nomes e unidades das métricas diferentes entre versões do Proxmox → o
  lote 1 confere nos fontes (`pve-manager` e `pve-cluster`), normaliza os
  nomes e trata campo ausente sem erro.
- Centenas de pontos indo para um agente ou para o navegador → redução de
  pontos no núcleo, teto por superfície e resumo por padrão no MCP.
- Maiores consumidores com centenas de leituras numa conexão grande →
  teto de guests e de leituras simultâneas, com aviso.
- Previsão lida como promessa → dita como estimativa em toda superfície,
  sem número quando o histórico não sustenta.
- Gráfico que só funciona com cor ou com mouse → traço e rótulo por
  série, resumo em texto e tabela equivalente.
- Peso do componente de gráfico no primeiro carregamento da web → SVG
  próprio, sem biblioteca nova, atrás da carga sob demanda do Proxmox.
- Não há Proxmox nos testes → transporte injetado; a conferência real fica
  devida.

#### Suposições

- O token da conexão tem `Sys.Audit` para o nó, `VM.Audit` para o guest e
  `Datastore.Audit` para o armazenamento. A lista vem da documentação; os
  lotes 1 e 5 conferem nos fontes públicos.

### 17. Decisões

- **DEC-001**: esta spec cobre a leitura do histórico, o resumo, a
  tendência, os maiores consumidores e a previsão de armazenamento.
  Servidores de métricas externos, alertas, notificações e histórico
  próprio ficam fora.
- **DEC-002**: sem tabela nova; nada do histórico é copiado.
- **DEC-003**: só leitura. Nenhum command desta spec tem `--yes` nem
  `--dry-run`, e nenhum entra no catálogo de operações.
- **DEC-004**: o núcleo reduz a série a no máximo 500 pontos por métrica
  (padrão 70). No MCP a tool devolve o resumo por padrão e os pontos só
  quando `points` vem, com teto de 120.
- **DEC-005**: a previsão é uma regressão linear sobre o uso do período
  (padrão `month`), com limiar padrão de 100%, e sai como estimativa. Sem
  crescimento ou com menos de uma semana de dados não há número.
- **DEC-006**: os commands ficam sob `proxmox metrics`: `node <nó>`,
  `guest <vmid>`, `storage <armazenamento>`, `top` e `forecast`. No MCP há
  uma tool de leitura, `proxmox_metrics`, com `resource`.
- **DEC-007**: a tendência compara a inclinação da regressão com a média da
  série: variação menor que 5% da média no período é estável.
- **DEC-008**: o gráfico da web é SVG próprio (`TimeSeries`), sem
  biblioteca nova, com tabela equivalente; na TUI são barras em texto.
- **DEC-009** (27/12/2026, achados do lote 1 nos fontes do `pve-cluster`,
  do `pve-manager` e do `pve-storage`): o Proxmox 9 guarda o histórico
  com mais pontos que o 8, e depois da atualização a mesma resposta pode
  juntar passos diferentes; por isso a média, a cobertura, o total
  transferido e a tendência têm peso por tempo. Um histórico que ainda não
  tem arquivo vem como erro do Proxmox e é tratado como série sem dado. O
  nó não tem leitura e escrita de disco, só os guests. As métricas de
  pressão, que só existem na versão 9, ficam fora. O contêiner ganha a
  métrica `rootfs`. Na previsão há crescimento quando a mudança no
  período passa de 0,5% do tamanho ou quando faltam 90 dias ou menos;
  abaixo disso o estado é estável. `top --by max` ordena pelo maior ponto
  da série de médias. Os privilégios: `Sys.Audit` em `/nodes/{node}`,
  `VM.Audit` em `/vms/{vmid}` e `Datastore.Audit` ou
  `Datastore.AllocateSpace` em `/storage/{storage}`.
### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.
## Effort history

| Data | Effort | Motivo |
| --- | --- | --- |
| 2026-12-27 | 7 | Estimativa inicial: leitura do histórico do Proxmox com resumo, tendência, maiores consumidores e previsão, um componente de gráfico novo na web em três telas e uma tela na TUI; só leitura, sem tabela nova e sem escrita no Proxmox. |
