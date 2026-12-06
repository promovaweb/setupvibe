# Especificação integrada: Módulos Tailscale e Máquina na TUI e no MCP

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0013 |
| Slug | 0013-tailscale-machine-modules |
| Status | Complete |
| Effort | 4 |
| Effort updated at | 2026-12-06T19:21:04.777Z |
| Effort rationale | Retroativo: telas Tailscale e Máquina da TUI, cartões da Home e tools do MCP; 9 cenários conferidos em testes existentes, com interface de TUI. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim. Telas `tailscale` e `machine` da TUI e os cartões da Home. |
| Spec retroativa | Sim. Converte `specs/0013-tailscale-machine-modules.md` (formato Termfy) em 2026-12-06. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Quem trabalha em várias máquinas pela tailnet precisava sair do SetupVibe para ver
se o Tailscale estava de pé, quais máquinas estavam diretas ou por relay e como a
máquina estava de CPU, memória e disco.

#### Resultado desejado

A TUI ganha as telas Tailscale e Máquina, lidas do cliente local e de `/proc`, e
os cartões da Home com atualização própria. As tools `tailscale` e `machine` do
MCP reutilizam as mesmas funções, com efeito `read`.

#### Métricas de sucesso

- Os testes de `shared/tests/tailscale-machine.test.ts` passam com 0 falhas.
- A matriz da TUI abre as duas telas em quatro tamanhos e três temas sem problema.
- O registro de tools do MCP lista `tailscale` e `machine`.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que a spec Termfy 0013 entregou → screens `tailscale` (`j` `k`, `n`, `u`) e `machine` (`u`), cartões da Home e tools `tailscale` e `machine`; entregue em `v2.0.0-dev.20`, `v2.0.0-dev.22` e `v2.0.0-dev.25` (`CHANGELOG.md`).
- **R-002**: o que mudou depois → a edição `remote` acrescentou o login por QR na tela tailscale (`l`, spec 0017) e a spec 0023 trouxe o cliente do Tailscale do macOS e as telas por edição; ficam fora desta spec.
- **R-003**: conferência dos quadros numa máquina com Tailscale real (16 máquinas, 8 serviços e netcheck, dev.20) → não foi repetida nesta conversão.

#### Fontes e contexto consultados

- `specs/0013-tailscale-machine-modules.md`, `CHANGELOG.md`, `TUI.md` e `V2.md`.
- Código: `shared/tailscale/status.ts`, `shared/system/info.ts`, `shared/system/live.ts`, `shared/tui/tailscale.ts`, `shared/tui/machine.ts`, `shared/tui/home.ts`, `shared/mcp/tools.ts`.
- Testes: os arquivos citados na seção 14.

#### Documentação consultada

- `.specsfy/Spec.md` do Specsfy 0.42.2, `TUI.md` e a documentação do OpenTUI 0.9.9 usada pelo núcleo em `shared/core/tui/`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A conversão usou somente fontes locais do projeto.

#### Dúvidas respondidas

- **Q**: a interface da spec é web ou TUI? → **A**: TUI; a seção 10 descreve as telas da TUI com o padrão de `TUI.md`, sem React.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Screen `tailscale` com esta máquina, serve e Funnel, saúde, netcheck, máquinas da tailnet e o detalhe da escolhida.
- Screen `machine` com leituras a cada segundo e histórico.
- Cartões Tailscale e Machine da Home com atualização própria (2 s e 15 s).
- Tools `tailscale` e `machine` do MCP, com efeito `read`.

#### Fora de escopo

- Login por QR e command `tailscale` da edição `remote` (spec 0017).
- Cliente do Tailscale do macOS e telas por edição (spec 0023).
- Estrutura geral da TUI, Home e demais telas (spec 0007).

#### Atores

- **Pessoa usuária**: abre a TUI para ver a tailnet e a máquina.
- **Agente**: chama as tools `tailscale` e `machine` do MCP.

### 4. Princípios e restrições do projeto

- **PR-001**: toda TUI segue `TUI.md`: cabeçalho, barra de teclas, painéis com título na borda e tema por tokens (`CLAUDE.md` do Hub).
- **PR-002**: a TUI e o MCP leem as mesmas funções, sem caminho paralelo (`AGENTS.md`).
- **PR-003**: as leituras não mudam a máquina: efeito `read` (`CLISPEC.md`).

### 5. Histórias de usuário

#### US-001 — Ver o Tailscale sem sair do SetupVibe (P1)

Como pessoa usuária, quero ver esta máquina, os serviços publicados, a saúde e as
máquinas da tailnet com o tipo de conexão, e rodar a checagem de rede, para saber
se a tailnet está de pé.

**Por que P1**: é o motivo do módulo.
**Teste independente**: `bun test shared/tests/tailscale-machine.test.ts shared/tests/tui-network-states.test.ts` passa.
**Requisitos**: FR-001

#### US-002 — Acompanhar a máquina ao vivo (P1)

Como pessoa usuária, quero ver CPU, núcleos, memória, rede, disco e processos a
cada segundo, com histórico, para entender a carga da máquina.

**Por que P1**: é o motivo do segundo módulo.
**Teste independente**: `bun test shared/tests/tailscale-machine.test.ts shared/tests/tui.test.ts` passa.
**Requisitos**: FR-002

#### US-003 — Resumo na Home e tools no MCP (P2)

Como pessoa usuária e como agente, quero o resumo dos dois módulos na Home e as
mesmas leituras pelo MCP, para ver o estado sem abrir a tela.

**Por que P2**: estende o acesso às mesmas leituras.
**Teste independente**: `bun test shared/tests/tailscale-machine.test.ts shared/tests/mcp-tools.test.ts shared/tests/tui-matrix.test.ts` passa.
**Requisitos**: FR-003

### 6. Cenários BDD de aceite

#### AC-001 — Snapshot do Tailscale e tipo de conexão

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Módulo Tailscale

  Scenario: status do cliente local
    Given a saída de tailscale status com esta máquina, a tailnet, a saúde e as máquinas
    When o SetupVibe lê o snapshot
    Then lê estado, tailnet, esta máquina, saúde e máquinas e classifica cada uma como direta, relay, ociosa ou desligada
```

#### AC-002 — Serve, netcheck, relays e saída inválida

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: Módulo Tailscale

  Scenario: leituras auxiliares
    Given as saídas de serve, netcheck e do mapa de relays, e uma saída inválida
    When o SetupVibe lê cada uma e monta o resumo
    Then lista os serviços, a latência por região e o resumo do cartão, e a saída inválida vira estado sem dados
```

#### AC-003 — Tela tailscale com detalhe e netcheck

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-003
Feature: Módulo Tailscale

  Scenario: tela aberta
    Given a tela tailscale com um snapshot e uma máquina escolhida
    When a pessoa navega com j e k e roda n
    Then a tela mostra a máquina, os serviços, os avisos e o detalhe da escolhida, e o netcheck mostra o progresso sem rodar duas vezes
```

#### AC-004 — Disco, memória, interfaces e CPU

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-004
Feature: Módulo Máquina

  Scenario: leituras do sistema
    Given saídas de df e de /proc/meminfo, as interfaces e duas amostras de CPU
    When o SetupVibe lê os dados
    Then monta discos, memória, interfaces agrupadas e o uso de CPU entre as amostras
```

#### AC-005 — Rede, disco e processos ao vivo

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-005
Feature: Módulo Máquina

  Scenario: amostrador
    Given /proc/net/dev, /proc/diskstats e a saída de ps
    When o amostrador roda um ciclo real
    Then calcula taxas, histórico em sparkline e os processos que mais usam CPU
```

#### AC-006 — Tela machine abre em todos os tamanhos

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-006
Feature: Módulo Máquina

  Scenario: tela aberta
    Given a TUI montada no renderizador de teste
    When a pessoa abre a tela machine e as demais em 80×24, 100×30, 130×40 e 200×60
    Then a tela desenha sem erro, com cabeçalho, barra de teclas e contraste mínimo, nos temas escuro e claro
```

#### AC-007 — Cartões da Home e navegação na grade

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-007
Feature: Home e MCP

  Scenario: grade de cartões
    Given a Home com um cartão por módulo
    When a pessoa usa as setas
    Then cada módulo tem um cartão, Tailscale e Machine entre eles, e as setas andam dentro da grade
```

#### AC-008 — Tools tailscale e machine registradas

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-008
Feature: Home e MCP

  Scenario: registro do MCP
    Given o registro de tools do MCP
    When um agente lista as tools
    Then tailscale e machine aparecem no registro e no catálogo
```

#### AC-009 — Timers param quando a TUI fecha

**Cobre**: US-003, FR-003, NFR-001

```gherkin
@US-003 @FR-003 @NFR-001 @AC-009
Feature: Home e MCP

  Scenario: atualização própria
    Given os timers da Home e da tela machine
    When a TUI fecha
    Then todo intervalo iniciado pelas telas para
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O sistema deve oferecer a screen `tailscale`, lida do cliente local, com esta máquina (estado, nome, DNS, IPs, tailnet, MagicDNS, versão, expiração da chave, exit node, tags e rotas), serve e Funnel, avisos de saúde, máquinas da tailnet com conexão direta, relay, ociosa ou desligada e o detalhe da escolhida, com `j` `k`, `n` (netcheck) e `u`.
- **FR-002**: O sistema deve oferecer a screen `machine`, atualizada a cada segundo, com CPU total e histórico de 60 segundos, carga, temperatura quando há sensor, uma barra por núcleo, RAM e swap com histórico, rede por interface, leituras e escritas de disco e os processos que mais usam CPU, com `u`.
- **FR-003**: O sistema deve mostrar na Home os cartões Machine (a cada 2 segundos) e Tailscale (a cada 15 segundos) e oferecer as tools `tailscale` e `machine` do MCP, com efeito `read`, reutilizando as funções das telas.

#### Não funcionais

- **NFR-001**: As telas seguem `TUI.md` em todos os tamanhos de referência e temas, e nenhum timer continua depois que a TUI fecha. **Verificação**: `bun test shared/tests/tui-matrix.test.ts` e os casos de tela em `shared/tests/tui-network-states.test.ts` e `shared/tests/tui.test.ts`.

#### Erros e casos-limite

- Cliente do Tailscale ausente ou saída inválida → estado sem dados, sem quebrar a tela.
- Netcheck já em andamento → a segunda consulta não roda.
- Sem sensor de temperatura → o campo não aparece.
- Resposta antiga chegando depois da nova → descartada (caso de `shared/tests/tui-network-states.test.ts` da spec 0017).

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Nenhum especialista do catálogo cobre um binário Bun com o núcleo do Termfy; a conversão seguiu as skills `termfy-*` já usadas no projeto.

#### Contexto existente

- Bun 1.4.5, TypeScript, OpenTUI 0.9.9 e o SDK do MCP (`package.json`). Testes com `bun test` e o renderizador de teste do OpenTUI.

#### Arquitetura e módulos

- `shared/tailscale/status.ts`: `tailscale status`, serve, netcheck e mapa de relays.
- `shared/system/info.ts` e `shared/system/live.ts`: `/proc`, `df`, `ps` e o amostrador.
- `shared/tui/tailscale.ts`, `shared/tui/machine.ts` e `shared/tui/home.ts`: telas e cartões.
- `shared/mcp/tools.ts`: tools `tailscale` e `machine`.

#### Migrations

- Não aplicável: não há banco nem estado gravado.

#### Models

- Tipos `TailscaleSnapshot`, `TailscalePeer`, `NetcheckResult`, `MachineInfo`, `Disk`, `NetInterface` e `Proc`.

#### Controllers e casos de uso

- Screens `tailscaleScreen` e `machineScreen`, o cartão da Home e os handlers das tools `tailscale` e `machine`.

#### Views e experiência

- Painéis da TUI com medidores, sparklines e listas; JSON das tools.

#### Queries e repositórios

- Cliente local do Tailscale, `/proc/stat`, `/proc/meminfo`, `/proc/net/dev`, `/proc/diskstats`, `df` e `ps`.

#### Jobs e processamento assíncrono

- Timers de 1 s (machine), 2 s e 15 s (Home), parados ao fechar a TUI.

#### Estrutura de arquivos

```text
specs/completed/0013-tailscale-machine-modules/
  spec.md
shared/
  tailscale/status.ts  system/info.ts  system/live.ts
  tui/tailscale.ts  tui/machine.ts  tui/home.ts  mcp/tools.ts
  tests/tailscale-machine.test.ts  (e os demais da seção 14)
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Snapshot do Tailscale | uma leitura do cliente local | estado, tailnet, esta máquina, saúde, máquinas e serve | lido pela tela, pelo cartão e pela tool |
| Amostra da máquina | instante da leitura | contadores de CPU, rede e disco para a próxima taxa | guardada só em memória |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Netcheck | parado | tecla `n` | em andamento | uma consulta por vez |
| Tela machine | aberta | fechar a TUI | timer parado | nenhum intervalo vivo |

#### Migração e retenção

- Nada é gravado: as amostras ficam em memória enquanto a tela está aberta.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim. Duas telas da TUI, `tailscale` e `machine`, e os cartões Tailscale e Machine da Home.

#### Stack e convenções de interface

- TUI em OpenTUI 0.9.9 sobre o núcleo do Termfy (`shared/core/tui/`), com o padrão de `TUI.md`: cabeçalho em faixa, painéis com título na borda, barra de teclas com chips, tema por tokens (`terminal`, `night`, `day`) e textos em `shared/tui/i18n.ts`.

#### Telas e responsabilidades

- **tailscale** (`shared/tui/tailscale.ts`): mostrar esta máquina (estado, nome, DNS, IPs, tailnet, MagicDNS, versão, expiração da chave, exit node, tags e rotas), os serviços de serve e Funnel, os avisos de saúde, as máquinas da tailnet com conexão direta, por relay, ociosa ou desligada e o detalhe da escolhida; rodar a checagem de rede.
- **machine** (`shared/tui/machine.ts`): mostrar, a cada segundo, CPU total com histórico de 60 segundos, carga, temperatura quando há sensor, uma barra por núcleo, RAM e swap com histórico, rede por interface, leituras e escritas de disco e os processos que mais usam CPU.
- **home** (`shared/tui/home.ts`): os cartões Tailscale e Machine com o resumo vivo de cada módulo.

#### Fluxo de informação e navegação

- Os dados vêm só do cliente local: `tailscale status`, serve, netcheck e o mapa de relays, e `/proc`, `df` e `ps` pelo amostrador que guarda os contadores anteriores. A Home atualiza o cartão Machine a cada 2 segundos e o Tailscale a cada 15; a tela machine relê a cada segundo; a tela tailscale relê com `u` e roda o netcheck com `n`.

#### Menus e navegação principal

- Menu da Home, a grade de cartões numerados: item `Tailscale` com destino: a tela tailscale; item `Machine` com destino: a tela machine. As setas movem dentro da grade e Enter abre o cartão; o número do módulo abre a tela de qualquer lugar; Esc volta à Home.

#### Formulários e ações

- Não há formulário. Ações por tecla: `j` e `k` escolhem a máquina da tailnet, `n` roda o netcheck, `u` relê os dados, `l` abre o login por QR só na edição `remote` (spec 0017).

#### Composição e disposição

- tailscale: painel desta máquina e dos serviços em cima, lista das máquinas da tailnet com o detalhe da escolhida ao lado e os avisos de saúde; machine: CPU e núcleos, memória, rede, disco e processos em painéis com medidores e linhas de histórico. Nos tamanhos menores os painéis empilham e as colunas encolhem com corte por `fit`.

#### Blocos React e componentes selecionados

- Não aplicável: a TUI usa OpenTUI, sem React. Os componentes vêm de `shared/core/tui/` (painéis, listas, medidores e linhas de histórico).

#### Estados e acessibilidade

- Cliente do Tailscale ausente ou saída inválida: estado pendente com a orientação; carregando: o netcheck mostra o progresso e não roda duas vezes; sem sensor: a temperatura some. Tudo operado por teclado, com o mouse espelhando o teclado; o contraste mínimo de 2:1 é conferido pela matriz da TUI nos três temas.

#### Contrato CRUD

- Não aplicável: as telas só leem dados; não há PageHeader, DataGrid nem coluna ID, e nada se pode editar ou apagar.

#### Revisão visual durante o desenvolvimento

- Método: matriz da TUI (`shared/tests/tui-matrix.test.ts`) em 80×24, 100×30, 130×40 e 200×60, em português com o tema escuro, em inglês com o claro e no tema do terminal; os prints de `docs/images/` das telas tailscale e machine.
- Conferido: cabeçalho, barra de teclas, textos sem chave crua nem `undefined` e contraste. Bordas, espaçamentos, margens, padding e tipografia foram conferidos na época pelos quadros numa máquina com Tailscale real (dev.20) e não foram medidos à parte nesta conversão retroativa.

#### APIs expostas

- Screens `tailscale` (`j` `k`, `n`, `u`) e `machine` (`u`).
- Tools `tailscale` e `machine` do MCP, efeito `read`.

#### APIs externas utilizadas

- Cliente local do Tailscale (`tailscale status --json`, `serve status`, `netcheck`, `debug derp-map`).

#### Documentação das APIs consultadas

- `shared/tailscale/status.ts`, `shared/system/info.ts` e a ajuda do cliente do Tailscale.

#### Eventos e outros contratos

- Nenhum evento além dos timers das telas.

### 11. Estratégia TDD

- **Unidade**: parsers do Tailscale e da máquina, amostrador e grade da Home.
- **Integração/contrato**: telas no renderizador de teste do OpenTUI, matriz de tamanhos e temas e registro do MCP.
- **E2E**: os quadros numa máquina com Tailscale real (dev.20) não foram repetidos nesta conversão.
- **Verificação manual**: nenhuma nesta conversão.
- **BDD/aceite**: os cenários AC-001 a AC-009 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.

Spec retroativa: os testes já existiam e passavam antes desta conversão. O RED
não foi observado e não é registrado como observado. A coluna GREEN traz o
command rodado em 2026-12-06.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, AC-001 | AC-001 | `shared/tests/tailscale-machine.test.ts` | Não observado (retroativo) | `bun test shared/tests/tailscale-machine.test.ts -t "the snapshot reads state, tailnet, this machine, health and peers\|connection: direct, relay, idle and offline"`: 2 pass, 0 fail | T013 |
| US-001, FR-001, AC-002 | AC-002 | `shared/tests/tailscale-machine.test.ts` | Não observado (retroativo) | `bun test shared/tests/tailscale-machine.test.ts -t "serve, netcheck and the relay map\|summary for the Home card and a bad output\|bytes, time since and days until"`: 3 pass, 0 fail | T013 |
| US-001, FR-001, NFR-001, AC-003 | AC-003 | `shared/tests/tui-network-states.test.ts` | Não observado (retroativo) | `bun test shared/tests/tui-network-states.test.ts -t "Status and Serve show the machine, targets, warnings and details of the selected peer\|Netcheck shows progress, avoids a duplicate query"`: 2 pass, 0 fail | T013 |
| US-002, FR-002, AC-004 | AC-004 | `shared/tests/tailscale-machine.test.ts` | Não observado (retroativo) | `bun test shared/tests/tailscale-machine.test.ts -t "df, meminfo and interfaces\|cpu usage between samples and durations"`: 2 pass, 0 fail | T013 |
| US-002, FR-002, AC-005 | AC-005 | `shared/tests/tailscale-machine.test.ts` | Não observado (retroativo) | `bun test shared/tests/tailscale-machine.test.ts -t "network, disk and process parsers\|sparkline, rates and a real tick"`: 2 pass, 0 fail | T013 |
| US-002, FR-002, NFR-001, AC-006 | AC-006 | `shared/tests/tui.test.ts` e `shared/tests/tui-matrix.test.ts` | Não observado (retroativo) | `bun test shared/tests/tui.test.ts shared/tests/tui-matrix.test.ts -t "user, doctor, logs and machine render\|Portuguese, dark palette: every screen at every size\|English, light palette: every screen at every size"`: 3 pass, 0 fail | T013 |
| US-003, FR-003, AC-007 | AC-007 | `shared/tests/tailscale-machine.test.ts` | Não observado (retroativo) | `bun test shared/tests/tailscale-machine.test.ts -t "every module has a card and the arrows move inside the grid"`: 1 pass, 0 fail | T013 |
| US-003, FR-003, AC-008 | AC-008 | `shared/tests/mcp-tools.test.ts` | Não observado (retroativo) | `bun test shared/tests/mcp-tools.test.ts -t "every tool is registered and listed in the catalog"`: 1 pass, 0 fail | T013 |
| US-003, FR-003, NFR-001, AC-009 | AC-009 | `shared/tests/tui-matrix.test.ts` | Não observado (retroativo) | `bun test shared/tests/tui-matrix.test.ts -t "every interval started by the screens stops when the TUI closes"`: 1 pass, 0 fail | T013 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Unidade | `shared/tests/tailscale-machine.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-001 | AC-002 | Unidade | `shared/tests/tailscale-machine.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-001, NFR-001 | AC-003 | Integração | `shared/tests/tui-network-states.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002 | AC-004 | Unidade | `shared/tests/tailscale-machine.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002 | AC-005 | Unidade | `shared/tests/tailscale-machine.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002, NFR-001 | AC-006 | Integração | `shared/tests/tui.test.ts`, `shared/tests/tui-matrix.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-003 | AC-007 | Unidade | `shared/tests/tailscale-machine.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-003 | AC-008 | Unidade | `shared/tests/mcp-tools.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-003, NFR-001 | AC-009 | Integração | `shared/tests/tui-matrix.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0013` (antes com `--allow-draft`) e `specsfy gate findings 0013`
- **Achados**: nenhum erro; US 3, FR 3, NFR 1, AC 9, DEC 2; cada US, FR e NFR com três AC ou mais; 0 findings.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0013` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 13 tarefas, 9 TDD, 3 CODE, 1 regressão; 16 de 16 IDs cobertos. As 9 tarefas TDD fecharam com GREEN rodado em 2026-12-06 e RED não observado, por ser spec retroativa. `specsfy gate interface 0013`: aprovado depois de agrupar as três tarefas de tela na subseção `Fase de interface`; antes, reprovou por falta dessa subseção.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0013`, `specsfy gate acceptance 0013`, `specsfy gate evidence 0013 --delivery` e `specsfy verify --spec 0013`
- **Achados**:
  - `gate trace`: aprovado, 16 de 16 IDs cobertos em 5 arquivos de teste, com 17 linhas de marcador `// SPECSFY: SPEC-0013 <IDs>` acima dos casos, sem mudança de asserção.
  - `gate acceptance`: aprovado, 9 de 9 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T010 a T012 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - Regressão (T013): `bun test shared/tests/mcp-tools.test.ts shared/tests/tailscale-machine.test.ts shared/tests/tui-matrix.test.ts shared/tests/tui-network-states.test.ts shared/tests/tui.test.ts`: 56 pass, 1 skip, 0 fail (2026-12-06).
  - `bun run typecheck`: exit 0 (2026-12-06).
  - `specsfy verify --spec 0013`: aprovado; os avisos de especialista não declarado vêm de títulos do modelo e de termos do texto.
  - `specsfy context monitor --check`: `pending` (exit 10) em 2026-12-06 por `package.json` alterado no worktree, fora desta spec; o `.specsfy/PACKAGES.md` fica para a `specsfy-documentator` do orquestrador.
  - Exceção do projeto: a documentação técnica é o manual por edição, com cobertura medida por `bun run docs:coverage`; `specsfy docs build` não se aplica.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Spec retroativa: as tarefas `[TEST] [TDD]` registram o teste que já existia e
passava; nenhuma delas observou RED. As tarefas `[CODE]` registram o código
entregue em `v2.0.0-dev.20`, `v2.0.0-dev.22` e `v2.0.0-dev.25`, conferido em 2026-12-06.

#### Fase 1 — Testes informados pelo BDD (retroativo)

- [x] T001 [TEST] [TDD] [US-001] Registrar os casos de AC-001 em shared/tests/tailscale-machine.test.ts — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "the snapshot reads state, tailnet, this machine, health and peers", "connection: direct, relay, idle and offline".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-001 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T002 [TEST] [TDD] [US-001] Registrar os casos de AC-002 em shared/tests/tailscale-machine.test.ts — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "serve, netcheck and the relay map", "summary for the Home card and a bad output", "bytes, time since and days until".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-002 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T003 [TEST] [TDD] [US-001] Registrar os casos de AC-003 em shared/tests/tui-network-states.test.ts — Refs: AC-003, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "Status and Serve show the machine, targets, warnings and details of the selected peer", "Netcheck shows progress, avoids a duplicate query".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-003 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T004 [TEST] [TDD] [US-002] Registrar os casos de AC-004 em shared/tests/tailscale-machine.test.ts — Refs: AC-004, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "df, meminfo and interfaces", "cpu usage between samples and durations".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-004 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T005 [TEST] [TDD] [US-002] Registrar os casos de AC-005 em shared/tests/tailscale-machine.test.ts — Refs: AC-005, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "network, disk and process parsers", "sparkline, rates and a real tick".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-005 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T006 [TEST] [TDD] [US-002] Registrar os casos de AC-006 em shared/tests/tui.test.ts e shared/tests/tui-matrix.test.ts — Refs: AC-006, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "user, doctor, logs and machine render", "Portuguese, dark palette: every screen at every size", "English, light palette: every screen at every size".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-006 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T007 [TEST] [TDD] [US-003] Registrar o caso de AC-007 em shared/tests/tailscale-machine.test.ts — Refs: AC-007, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente: "every module has a card and the arrows move inside the grid".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-007 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T008 [TEST] [TDD] [US-003] Registrar o caso de AC-008 em shared/tests/mcp-tools.test.ts — Refs: AC-008, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente: "every tool is registered and listed in the catalog".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-008 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T009 [TEST] [TDD] [US-003] Registrar o caso de AC-009 em shared/tests/tui-matrix.test.ts — Refs: AC-009, US-003, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente: "every interval started by the screens stops when the TUI closes".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-009 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

#### Fase de interface

As três tarefas `[CODE]` desta fase entregam as três telas da seção 10: `tailscale` (US-001), `machine` (US-002) e os cartões da Home com as tools do MCP (US-003). A atualização de `INTERFACE.md` não se aplica: o arquivo do projeto registra telas React, e as telas da TUI seguem o `TUI.md` do Hub; esta conversão retroativa não altera `INTERFACE.md`.

**US-001 Ver o Tailscale (P1)**. **Objetivo**: leitura do Tailscale e screen `tailscale`.
**Teste independente**: `bun test shared/tests/tailscale-machine.test.ts -t "tailscale status"`.

- [x] T010 [CODE] [US-001] Implementar o módulo Tailscale em shared/tailscale/status.ts e shared/tui/tailscale.ts — Refs: US-001, FR-001, NFR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar os casos de T001, T002 e T003 e o código entregue em `v2.0.0-dev.20` e `v2.0.0-dev.22`.
  - [x] **EXECUTE**: Código existente: `parseStatus`, `parseServe`, `parseNetcheck`, `parseDerpMap`, `collect`, `runNetcheck`, `connection`, `tailscaleSummary` e `tailscaleScreen`.
  - [x] **VERIFY**: Commands da linha AC-001 da seção 11: 2 pass, 0 fail; linha AC-002 da seção 11: 3 pass, 0 fail; linha AC-003 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Revisão retroativa: a matriz da TUI conferiu cabeçalho, barra de teclas, texto sem chave crua e contraste de 2:1 em 80×24, 100×30, 130×40 e 200×60; bordas, espaçamentos, margens, padding e tipografia não foram medidos à parte nesta conversão, e a conferência visual da época foi a dos quadros numa máquina com Tailscale real (dev.20).
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T010","refs":["US-001","FR-001","NFR-001","AC-001","AC-002","AC-003"],"files":["shared/tailscale/status.ts","shared/tui/tailscale.ts"],"commands":[{"run":"bun test shared/tests/tailscale-machine.test.ts -t \"the snapshot reads state, tailnet, this machine, health and peers|connection: direct, relay, idle and offline\"","exit":0},{"run":"bun test shared/tests/tailscale-machine.test.ts -t \"serve, netcheck and the relay map|summary for the Home card and a bad output|bytes, time since and days until\"","exit":0},{"run":"bun test shared/tests/tui-network-states.test.ts -t \"Status and Serve show the machine, targets, warnings and details of the selected peer|Netcheck shows progress, avoids a duplicate query\"","exit":0}]} -->

**Checkpoint**: a tela tailscale mostra o detalhe da máquina escolhida.

**US-002 Acompanhar a máquina ao vivo (P1)**. **Objetivo**: leituras da máquina e screen `machine`.
**Teste independente**: `bun test shared/tests/tailscale-machine.test.ts -t "machine"`.

- [x] T011 [CODE] [US-002] Implementar o módulo Máquina em shared/system/info.ts, shared/system/live.ts e shared/tui/machine.ts — Refs: US-002, FR-002, NFR-001, AC-004, AC-005, AC-006 — Depends: T004, T005, T006
  - [x] **PREP**: Confirmar os casos de T004, T005 e T006 e o código entregue em `v2.0.0-dev.20` e `v2.0.0-dev.25`.
  - [x] **EXECUTE**: Código existente: `parseDf`, `parseMeminfo`, `groupInterfaces`, `cpuSample`, `cpuUsage`, `machineInfo`, `parseNetDev`, `parseDiskstats`, `parsePs`, `sparkline`, `rate` e `machineScreen`.
  - [x] **VERIFY**: Commands da linha AC-004 da seção 11: 2 pass, 0 fail; linha AC-005 da seção 11: 2 pass, 0 fail; linha AC-006 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Revisão retroativa: a matriz da TUI conferiu cabeçalho, barra de teclas, texto sem chave crua e contraste de 2:1 em 80×24, 100×30, 130×40 e 200×60; bordas, espaçamentos, margens, padding e tipografia não foram medidos à parte nesta conversão, e a conferência visual da época foi a dos quadros numa máquina com Tailscale real (dev.20).
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T011","refs":["US-002","FR-002","NFR-001","AC-004","AC-005","AC-006"],"files":["shared/system/info.ts","shared/system/live.ts","shared/tui/machine.ts"],"commands":[{"run":"bun test shared/tests/tailscale-machine.test.ts -t \"df, meminfo and interfaces|cpu usage between samples and durations\"","exit":0},{"run":"bun test shared/tests/tailscale-machine.test.ts -t \"network, disk and process parsers|sparkline, rates and a real tick\"","exit":0},{"run":"bun test shared/tests/tui.test.ts shared/tests/tui-matrix.test.ts -t \"user, doctor, logs and machine render|Portuguese, dark palette: every screen at every size|English, light palette: every screen at every size\"","exit":0}]} -->

**Checkpoint**: a tela machine relê os dados a cada segundo.

**US-003 Resumo na Home e tools no MCP (P2)**. **Objetivo**: cartões da Home e tools do MCP.
**Teste independente**: `bun test shared/tests/tailscale-machine.test.ts -t "home bento"`.

- [x] T012 [CODE] [US-003] Implementar os cartões da Home e as tools em shared/tui/home.ts e shared/mcp/tools.ts — Refs: US-003, FR-003, NFR-001, AC-007, AC-008, AC-009 — Depends: T007, T008, T009
  - [x] **PREP**: Confirmar os casos de T007, T008 e T009 e o código entregue em `v2.0.0-dev.20` e `v2.0.0-dev.25`.
  - [x] **EXECUTE**: Código existente: `BENTO`, `moveInBento`, os timers `fast` e `slow` da Home e os handlers `tailscale` e `machine`.
  - [x] **VERIFY**: Commands da linha AC-007 da seção 11: 1 pass, 0 fail; linha AC-008 da seção 11: 1 pass, 0 fail; linha AC-009 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Revisão retroativa: a matriz da TUI conferiu cabeçalho, barra de teclas, texto sem chave crua e contraste de 2:1 em 80×24, 100×30, 130×40 e 200×60; bordas, espaçamentos, margens, padding e tipografia não foram medidos à parte nesta conversão, e a conferência visual da época foi a dos quadros numa máquina com Tailscale real (dev.20).
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T012","refs":["US-003","FR-003","NFR-001","AC-007","AC-008","AC-009"],"files":["shared/tui/home.ts","shared/mcp/tools.ts"],"commands":[{"run":"bun test shared/tests/tailscale-machine.test.ts -t \"every module has a card and the arrows move inside the grid\"","exit":0},{"run":"bun test shared/tests/mcp-tools.test.ts -t \"every tool is registered and listed in the catalog\"","exit":0},{"run":"bun test shared/tests/tui-matrix.test.ts -t \"every interval started by the screens stops when the TUI closes\"","exit":0}]} -->

**Checkpoint**: fechar a TUI para todos os timers.

#### Fase final — Qualidade

- [x] T013 [TEST] Executar a regressão de shared/tests/tailscale-machine.test.ts, shared/tests/tui-network-states.test.ts, shared/tests/tui.test.ts, shared/tests/tui-matrix.test.ts e shared/tests/mcp-tools.test.ts — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, NFR-001 — Depends: T010, T011, T012
  - [x] **PREP**: Identificar as suítes da spec e os gates do Ato III.
  - [x] **EXECUTE**: `bun test shared/tests/tailscale-machine.test.ts shared/tests/tui-network-states.test.ts shared/tests/tui.test.ts shared/tests/tui-matrix.test.ts shared/tests/mcp-tools.test.ts` e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes; resultado dos gates registrado na seção 13.
  - [x] **VISUAL**: Não aplicável: a regressão roda testes, sem tela.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva da conversão retroativa na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T009 → T010–T012 → T013.
- Tarefas paralelas: T001 a T009 são independentes; T010 a T012 tocam arquivos diferentes.
- Estratégia de MVP: US-001 e US-002, as duas telas.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Bun 1.4.5 ou superior e o renderizador de teste do OpenTUI 0.9.9.

#### Riscos

- Os marcadores `// SPECSFY: SPEC-0013 <IDs>` foram aplicados aos casos de teste em 2026-12-06, sem mudar asserções → renomear, mover ou apagar um caso sem levar o marcador reprova o `gate trace` desta spec.
- A matriz da TUI e o registro do MCP são compartilhados com as specs 0007, 0008 e 0023 → os marcadores dessas linhas precisam do prefixo da spec.
- Os casos de tela de `shared/tests/tui-network-states.test.ts` vieram da spec 0017 e também cobrem a edição `remote` → uma mudança no login por QR pode reabrir esta spec.
- Bordas, espaçamentos, margens, padding e tipografia não têm teste automatizado → a revisão visual depende dos prints e da conferência manual.

#### Suposições

- O comportamento atual do código é o comportamento aceito da spec.

### 17. Decisões

- **DEC-001**: converter a spec retroativamente com o comportamento atual do código e dos testes, sem RED inventado; a alternativa de copiar o texto antigo deixaria a spec falsa onde o código mudou.
- **DEC-002**: declarar `Interface para pessoas: Sim` e descrever as telas da TUI pelo contrato de `TUI.md`, sem React e sem os blocos web do modelo; a revisão visual retroativa registra o que a matriz da TUI confere e o que ficou sem medida.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T19:21:04.777Z: 1 → 4. Retroativo: telas Tailscale e Máquina da TUI, cartões da Home e tools do MCP; 9 cenários conferidos em testes existentes, com interface de TUI.
