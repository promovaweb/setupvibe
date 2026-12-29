# Especificação integrada: Ansible: executar playbooks com histórico

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0110 |
| Slug | 0110-ansible-execucao |
| Status | Complete |
| Effort | 9 |
| Effort updated at | 2026-12-28 |
| Effort rationale | Execução com andamento por máquina, cancelamento, máscara em fluxo, histórico em tabela nova e cinco superfícies em seis edições. |
| ClickUp Task | 17tr6jhn1e2 |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (abas Playbooks e Histórico na web e na TUI) |
| Atualizada em | 2026-12-29 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

A spec 0109 trouxe projetos, máquinas e segredos, mas para executar um
playbook o operador ainda sai do SetupVibe, monta o comando à mão e lê a
saída corrida do Ansible. Não há registro do que foi executado, por quem e
em quais máquinas, e uma máquina que falhou obriga a refazer o comando.

#### Resultado desejado

O operador escolhe o playbook, vê o plano, simula com as diferenças, executa
acompanhando cada máquina, cancela se precisar, repete só o que falhou e
consulta o histórico, pela CLI, pela API, pelo MCP, pela web e pela TUI.

#### Métricas de sucesso

- Executar um playbook num ambiente com segredos não pede a chave do Vault.
- Repetir só as máquinas que falharam leva uma ação.
- Nenhum valor de segredo sai em evento, diferença, registro ou histórico,
  conferido por teste e pelo ensaio com o Ansible real.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Levantamento do código em 28/12/2026: a execução atual lê a saída inteira
  só no fim e não aceita cancelamento; o registro de operações já recebe
  eventos por linha e os publica ao vivo; a web não tem chamada para
  cancelar uma operação; as operações expiram em 7 dias.
- `ansible` 2.19.4: o `ansible-core` traz só os callbacks `default`,
  `minimal`, `oneline`, `junit` e `tree`. O `ansible.posix.jsonl` emite uma
  linha por evento, mas vem de uma collection que pode não estar instalada.

#### Fontes e contexto consultados

- `specs/completed/0109-ansible-projetos-segredos/spec.md`.
- `shared/ansible/`, `shared/service/api/operations/`,
  `shared/service/mcp-http/runner.ts`, `shared/mcp/tools.ts`,
  `shared/parity.ts`, `shared/tui/ansible*.ts` e `web/src/modules/ansible/`.

#### Documentação consultada

- Manual do ansible-core 2.19: callback plugins, desenvolvimento de plugins,
  `ansible-playbook`, modo de checagem e diferenças.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: o levantamento está resumido acima.

#### Dúvidas respondidas

- Execução real: sempre com plano e confirmação (Luiz, 27/12/2026).
- MCP: simula por padrão e nunca vê valor de segredo (Luiz, 27/12/2026).
- Quem usa: só o Luiz, com o autor registrado (Luiz, 27/12/2026).
- Escopo: só o Ansible (Luiz, 28/12/2026).

#### Dúvidas abertas

Nenhuma que impeça a entrega.

### 3. Escopo e atores

#### Incluído

- Lista, detalhe e sintaxe dos playbooks do projeto.
- Plano, simulação com diferenças, execução, cancelamento e repetição.
- Comando avulso num padrão de máquinas.
- Histórico das execuções.
- CLI, API, MCP (stdio e HTTP), web com mockup e Storybook, TUI e manuais.

#### Fora de escopo

- Galaxy, documentação de módulos, lint e modelos de playbook (spec
  seguinte).
- Editar o texto de um playbook pelo SetupVibe.
- Agendar execuções, executar em várias pastas de uma vez e filas.
- Perguntas interativas do playbook (`vars_prompt`, `pause`): a execução
  recusa com a explicação, e o valor entra por `--var` ou por segredo.
- Windows nativo, que não é máquina de controle do Ansible.

#### Atores

- Operador: Luiz, pela CLI, TUI e web (Tailscale).
- Agente: pelo MCP, com plano por padrão e sem valor de segredo.
- Máquinas administradas, alcançadas por SSH pelo próprio Ansible.

### 4. Princípios e restrições do projeto

- PR-001: paridade TUI, web e MCP, sem exceção nesta spec.
- PR-002: a web e o MCP chamam o command registrado.
- PR-003: ação que muda estado tem plano, confirmação, progresso e
  resultado.
- PR-004: segredo não passa por argumento, por corpo de operação nem pelo
  contexto de um agente.
- PR-005: os testes usam um executor falso; nenhum teste da suíte abre SSH
  nem depende do Ansible instalado.
- PR-006: código, mensagens da CLI e identificadores em inglês; textos da
  TUI e da web pelos arquivos de i18n existentes.
- PR-007: o projeto do Ansible pertence ao operador: executar não grava nada
  na pasta dele.

### 5. Histórias de usuário

#### US-001 — Executar um playbook com segurança (P1)

Como operador, quero ver o que um playbook vai fazer, simular e só então executar, acompanhando cada máquina, para não descobrir um erro em produção.

**Por que P1**: é o uso principal do Ansible.
**Teste independente**: simular e executar um playbook num container descartável e ver o estado de cada máquina.
**Requisitos**: FR-001, FR-002, FR-003, FR-005, FR-006, NFR-001, NFR-002, NFR-003

#### US-002 — Corrigir e consultar sem refazer tudo (P1)

Como operador, quero repetir só o que falhou, rodar um comando rápido e consultar o que já foi executado, para resolver um problema sem começar de novo.

**Por que P1**: uma máquina fora do ar não pode obrigar a refazer as outras.
**Teste independente**: derrubar uma máquina, executar, religar e repetir só nela.
**Requisitos**: FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002, NFR-003

#### US-003 — Ter tudo em todas as superfícies (P1)

Como operador, quero executar pela CLI, pela API, pelo MCP, pela web e pela TUI, para operar de onde estiver e com ajuda de um agente.

**Por que P1**: é o pedido literal e a regra de paridade.
**Teste independente**: um agente pelo MCP recebe o plano, confirma e lê o resultado sem ver segredo.
**Requisitos**: FR-007, FR-008, FR-009, FR-010, NFR-001, NFR-002, NFR-003, NFR-004

### 6. Cenários BDD de aceite

#### AC-001 — Listar e ver playbooks

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Listar e ver playbooks

  Scenario: lista
    Then "ansible playbook list --project infra" traz cada playbook com o arquivo, os plays e o alvo de cada um, sem chamar o Ansible

  Scenario: detalhe
    Then "ansible playbook show site.yml --project infra --environment producao" traz as máquinas alcançadas, as tarefas em ordem e as tags
```

#### AC-002 — Conferir a sintaxe

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-002
Feature: Conferir a sintaxe

  Scenario: playbook certo
    Then "ansible playbook syntax site.yml" responde que está certo, sem conectar em nenhuma máquina

  Scenario: playbook com erro
    Then a resposta traz o arquivo, a linha e a causa, com código de saída diferente de zero
```

#### AC-003 — Playbooks: pedidos recusados

**Cobre**: US-001, FR-001, FR-002, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @AC-003
Feature: Playbooks: pedidos recusados

  Scenario: arquivo fora do projeto
    Then um caminho para fora da pasta real do projeto, inclusive por link, é recusado sem executar nada

  Scenario: opção inválida
    Then ambiente, tag, limite ou variável inválida é recusada com a causa e a forma certa

  Scenario: variável com segredo
    Then uma variável extra com nome ou valor de segredo é recusada, sem repetir o valor, com a indicação de usar ansible secret
```

#### AC-004 — Plano antes de executar

**Cobre**: US-001, FR-002, NFR-003

```gherkin
@US-001 @FR-002 @NFR-003 @AC-004
Feature: Plano antes de executar

  Scenario: plano
    Then "ansible playbook run site.yml --dry-run" mostra o ambiente, as máquinas alcançadas, as tarefas, as tags, as variáveis extras e os avisos, sem conectar em nenhuma

  Scenario: confirmação
    Then sem --yes e sem terminal, a execução é recusada com o plano na resposta

  Scenario: nenhuma máquina
    Then quando o limite não alcança máquina nenhuma, a execução é recusada
```

#### AC-005 — Simular com as diferenças

**Cobre**: US-001, FR-002, NFR-002

```gherkin
@US-001 @FR-002 @NFR-002 @AC-005
Feature: Simular com as diferenças

  Scenario: simulação
    Then "ansible playbook simulate site.yml" roda com --check e --diff e traz, por máquina, o que mudaria e a diferença de cada arquivo

  Scenario: tarefa que executa mesmo assim
    Then quando o playbook tem check_mode desligado em alguma tarefa, o plano avisa quais e a simulação pede confirmação

  Scenario: diferença com segredo
    Then um valor do cofre, uma chave privada ou um token na diferença aparece como (secret)
```

#### AC-006 — Executar com andamento por máquina

**Cobre**: US-001, FR-003

```gherkin
@US-001 @FR-003 @AC-006
Feature: Executar com andamento por máquina

  Scenario: andamento
    Then cada tarefa emite um evento por máquina com o estado ok, alterada, falhou, inalcançável ou pulada, antes de a execução terminar

  Scenario: resumo
    Then o resultado traz, por máquina, os totais e, nas que falharam, a tarefa e a causa legível

  Scenario: falha parcial
    Then com uma máquina que falhou, o código de saída é diferente de zero e as outras continuam relatadas
```

#### AC-007 — Cancelar

**Cobre**: US-001, FR-003, NFR-003

```gherkin
@US-001 @FR-003 @NFR-003 @AC-007
Feature: Cancelar

  Scenario: interromper
    Then ao cancelar, o Ansible recebe SIGINT, e SIGTERM se não sair no prazo, e a execução fica como cancelada com o que já foi feito

  Scenario: de outra superfície
    Then "ansible playbook cancel <execução>" cancela a execução em andamento desta máquina, conferindo que o processo é mesmo o dela

  Scenario: já terminou
    Then cancelar uma execução encerrada responde que ela já terminou, sem mexer em processo nenhum
```

#### AC-008 — Repetir só as máquinas que falharam

**Cobre**: US-002, FR-004

```gherkin
@US-002 @FR-004 @AC-008
Feature: Repetir só as máquinas que falharam

  Scenario: repetição
    Then "ansible playbook retry <execução>" roda o mesmo playbook, com as mesmas opções, só nas máquinas que falharam ou ficaram inalcançáveis

  Scenario: vínculo
    Then a execução nova guarda de qual ela veio
```

#### AC-009 — Comando avulso

**Cobre**: US-002, FR-005

```gherkin
@US-002 @FR-005 @AC-009
Feature: Comando avulso

  Scenario: executar
    Then "ansible adhoc web --args uptime --yes" roda o módulo command nas máquinas do grupo web e traz a saída de cada uma

  Scenario: outro módulo
    Then "--module service --args "name=nginx state=restarted"" usa o módulo pedido, com o mesmo andamento por máquina
```

#### AC-010 — Nenhum segredo sai da execução

**Cobre**: US-001, US-002, FR-003, FR-005, FR-006, NFR-002

```gherkin
@US-001 @US-002 @FR-003 @FR-005 @FR-006 @NFR-002 @AC-010
Feature: Nenhum segredo sai da execução

  Scenario: saída
    Then o valor de um segredo e a chave do ambiente não aparecem em evento, resultado, registro nem histórico, nem codificados

  Scenario: processo
    Then nenhum argumento nem variável de ambiente do processo do Ansible leva um segredo do projeto

  Scenario: ambiente
    Then os segredos do próprio SetupVibe no ambiente são mascarados se uma tarefa local os imprimir
```

#### AC-011 — Guardar o histórico

**Cobre**: US-002, FR-006

```gherkin
@US-002 @FR-006 @AC-011
Feature: Guardar o histórico

  Scenario: registro
    Then toda execução, simulação e comando avulso fica no histórico com projeto, ambiente, alvo, opções, autor, início, fim, estado e o resultado por máquina

  Scenario: consulta
    Then "ansible history list" traz as mais novas primeiro, com filtro por projeto e estado, e "ansible history show" traz os eventos de uma
```

#### AC-012 — Histórico: limite e interrupção

**Cobre**: US-002, FR-004, FR-006, NFR-001

```gherkin
@US-002 @FR-004 @FR-006 @NFR-001 @AC-012
Feature: Histórico: limite e interrupção

  Scenario: limite
    Then cada projeto guarda as 200 execuções mais novas, e os eventos de cada uma têm teto, com o aviso de que foram cortados

  Scenario: queda
    Then uma execução cujo processo morreu aparece como interrompida na consulta seguinte, e pode ser repetida

  Scenario: projeto removido
    Then tirar o projeto do cadastro apaga o histórico dele, e o plano diz quantas execuções
```

#### AC-013 — Funcionar só com o ansible-core

**Cobre**: US-001, FR-003

```gherkin
@US-001 @FR-003 @AC-013
Feature: Funcionar só com o ansible-core

  Scenario: sem collection extra
    Then o andamento funciona sem a collection ansible.posix, por um callback que o SetupVibe grava na própria pasta de dados

  Scenario: configuração do projeto
    Then o callback e as opções do ansible.cfg do projeto não mudam o formato lido, e nenhum arquivo do projeto é alterado

  Scenario: tempo
    Then --timeout encerra a execução no limite pedido, com o estado de tempo esgotado
```

#### AC-014 — Comando avulso: plano e recusas

**Cobre**: US-002, FR-005, NFR-001, NFR-003

```gherkin
@US-002 @FR-005 @NFR-001 @NFR-003 @AC-014
Feature: Comando avulso: plano e recusas

  Scenario: plano
    Then --dry-run mostra o módulo, os argumentos e as máquinas alcançadas, sem conectar

  Scenario: segredo no argumento
    Then um argumento com segredo é recusado sem repetir o valor

  Scenario: alvo inválido
    Then padrão que lê arquivo ou não alcança máquina é recusado
```

#### AC-015 — Repetição: pedidos recusados

**Cobre**: US-002, FR-004, NFR-001

```gherkin
@US-002 @FR-004 @NFR-001 @AC-015
Feature: Repetição: pedidos recusados

  Scenario: sem falha
    Then repetir uma execução sem falhas responde que não há o que repetir

  Scenario: playbook mudou
    Then quando o arquivo do playbook mudou depois da execução, o plano avisa

  Scenario: máquina removida
    Then a máquina que saiu do inventário é deixada de fora, com o aviso
```

#### AC-016 — API: leituras

**Cobre**: US-003, FR-007, NFR-002

```gherkin
@US-003 @FR-007 @NFR-002 @AC-016
Feature: API: leituras

  Scenario: leituras
    Then GET devolve os playbooks, o detalhe de um, o histórico e uma execução com os eventos, sem nenhum segredo

  Scenario: OpenAPI
    Then cada rota e operação nova está descrita, com exemplo
```

#### AC-017 — API: executar e cancelar

**Cobre**: US-003, FR-007, NFR-003

```gherkin
@US-003 @FR-007 @NFR-003 @AC-017
Feature: API: executar e cancelar

  Scenario: plano e execução
    Then a execução passa por plano e confirmação em POST /api/v1/operations, e os eventos chegam no canal ao vivo

  Scenario: cancelar
    Then DELETE na operação cancela o Ansible, e o histórico fica como cancelado
```

#### AC-018 — API: pedidos recusados

**Cobre**: US-003, FR-007, NFR-001, NFR-002

```gherkin
@US-003 @FR-007 @NFR-001 @NFR-002 @AC-018
Feature: API: pedidos recusados

  Scenario: segredo no pedido
    Then variável extra ou argumento com segredo responde 400 antes de gravar a operação, sem repetir o valor

  Scenario: não existe
    Then playbook ou execução que não existe responde 404 com a causa
```

#### AC-019 — MCP: leituras

**Cobre**: US-003, FR-008, NFR-002

```gherkin
@US-003 @FR-008 @NFR-002 @AC-019
Feature: MCP: leituras

  Scenario: leituras
    Then ansible_projects traz playbooks, playbook, runs e run, com os eventos mais novos e filtro por tempo, sem nenhum segredo
```

#### AC-020 — MCP: executar com plano por padrão

**Cobre**: US-003, FR-008, NFR-003, NFR-004

```gherkin
@US-003 @FR-008 @NFR-003 @NFR-004 @AC-020
Feature: MCP: executar com plano por padrão

  Scenario: padrão
    Then ansible_action com playbook run, simulate ou retry e com adhoc devolve só o plano, sem conectar

  Scenario: confirmado
    Then com dry_run falso e confirm, executa e devolve o resumo por máquina e o identificador da execução

  Scenario: cancelar
    Then playbook cancel cancela uma execução em andamento
```

#### AC-021 — Paridade

**Cobre**: US-003, FR-008, NFR-004

```gherkin
@US-003 @FR-008 @NFR-004 @AC-021
Feature: Paridade

  Scenario: tabela
    Then cada command novo tem linha na tabela de paridade, com rota ou operação na web, tool no MCP e tecla na TUI, nas seis edições
```

#### AC-022 — Web: playbooks e plano

**Cobre**: US-003, FR-009

```gherkin
@US-003 @FR-009 @AC-022
Feature: Web: playbooks e plano

  Scenario: aba Playbooks
    Then a página do projeto lista os playbooks com os alvos e abre o detalhe com as tarefas e as máquinas

  Scenario: formulário
    Then Simular e Executar pedem ambiente, limite, tags e variáveis e mostram o plano antes de confirmar
```

#### AC-023 — Web: execução ao vivo

**Cobre**: US-003, FR-009, NFR-003

```gherkin
@US-003 @FR-009 @NFR-003 @AC-023
Feature: Web: execução ao vivo

  Scenario: andamento
    Then a tela mostra a tarefa atual e o estado de cada máquina enquanto roda, e continua de onde estava ao recarregar

  Scenario: cancelar e repetir
    Then Cancelar pede confirmação e mostra o que já foi feito; com falhas, Repetir nas que falharam abre o plano
```

#### AC-024 — Web: histórico e estados

**Cobre**: US-003, FR-009, NFR-001

```gherkin
@US-003 @FR-009 @NFR-001 @AC-024
Feature: Web: histórico e estados

  Scenario: histórico
    Then a aba Histórico lista as execuções com estado, autor e duração, e abre os eventos e as diferenças de cada uma

  Scenario: estados
    Then carregando, vazio, erro, Ansible ausente e falha parcial têm texto e ação, em 390, 1024 e 1440 px
```

#### AC-025 — TUI: playbooks e histórico

**Cobre**: US-003, FR-010

```gherkin
@US-003 @FR-010 @AC-025
Feature: TUI: playbooks e histórico

  Scenario: partes
    Then a aba Ansible ganha as partes Playbooks e Histórico, com os mesmos dados da web

  Scenario: formulário
    Then simular, executar e comando avulso abrem o formulário e mostram o plano
```

#### AC-026 — TUI: execução ao vivo

**Cobre**: US-003, FR-010, NFR-003

```gherkin
@US-003 @FR-010 @NFR-003 @AC-026
Feature: TUI: execução ao vivo

  Scenario: andamento
    Then o painel mostra a tarefa atual, a barra de progresso e o estado por máquina durante a execução

  Scenario: cancelar
    Then a tecla de cancelar pede confirmação e a execução fica como cancelada
```

#### AC-027 — TUI: teclas, estados e paridade

**Cobre**: US-003, FR-010, NFR-001, NFR-004

```gherkin
@US-003 @FR-010 @NFR-001 @NFR-004 @AC-027
Feature: TUI: teclas, estados e paridade

  Scenario: teclas
    Then cada ação da tabela de paridade tem tecla na parte certa, listada na ajuda

  Scenario: tamanhos
    Then os quadros de referência existem em todos os tamanhos e nos três temas, sem corte
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `ansible playbook list`, `show` e `syntax` devem listar os playbooks do projeto, mostrar plays, tarefas, tags e máquinas alcançadas e conferir a sintaxe.
- **FR-002**: `ansible playbook run --dry-run` e `ansible playbook simulate` devem mostrar o plano sem conectar e simular com as diferenças, com `--environment`, `--limit`, `--tag`, `--skip-tag`, `--var`, `--start-at` e `--timeout`.
- **FR-003**: `ansible playbook run` e `cancel` devem executar com um evento por máquina e tarefa, resumo por máquina e cancelamento, só com o `ansible-core`.
- **FR-004**: `ansible playbook retry` deve repetir uma execução só nas máquinas que falharam ou ficaram inalcançáveis.
- **FR-005**: `ansible adhoc` deve executar um módulo num padrão de máquinas, com plano, confirmação, andamento e resultado por máquina.
- **FR-006**: `ansible history list` e `show` devem guardar e consultar cada execução, com autor, opções, resultado por máquina e eventos.
- **FR-007**: A API deve ler playbooks e histórico, aceitar execução, simulação, repetição e comando avulso como operações, cancelar e descrever tudo no OpenAPI.
- **FR-008**: O MCP deve oferecer as leituras em `ansible_projects` e as ações em `ansible_action`, com plano por padrão e confirmação, por stdio e HTTP.
- **FR-009**: A web deve ter as abas Playbooks e Histórico no projeto, com o formulário, o plano, a execução ao vivo, o cancelamento e a repetição.
- **FR-010**: A TUI deve ter as partes Playbooks e Histórico na aba Ansible, com as mesmas ações.

#### Não funcionais

- **NFR-001**: erro com causa legível e a solução, sem executar nada, quando o playbook, a execução, o ambiente, o alvo ou uma opção não existe ou é inválida, ou falta o Ansible.
- **NFR-002**: valor de segredo e chave nunca aparecem em argumento, variável de ambiente do processo, corpo de operação, evento, diferença, registro, histórico, resposta da API nem no MCP; cada linha passa pela máscara antes de ser emitida.
- **NFR-003**: nenhuma máquina muda sem plano e confirmação; o cancelamento encerra o Ansible e registra o que já foi feito.
- **NFR-004**: paridade: o teste de paridade cobre os commands novos nas edições remote, macos, wsl, omarchy, linux e server e nas quatro superfícies.

#### Erros e casos-limite

- Playbook: arquivo YAML do projeto com uma lista de plays (`hosts` ou
  `import_playbook`), na raiz ou em `playbooks/`. Arquivo de tarefas de uma
  role não é playbook. Arquivo com YAML inválido aparece com o erro.
- Projeto com um ambiente só: `--environment` é opcional. Com mais de um, é
  obrigatório e nunca tem um padrão.
- Várias execuções ao mesmo tempo: valem as regras de exclusividade que os
  commands de `ansible` já seguem.
- Tarefa em laço (`loop`): um evento por tarefa e máquina, com o total de
  itens, e não um por item.
- Tarefa com `no_log`: o resultado aparece só como oculto pelo playbook.
- Saída muito grande: cada texto e o total de eventos têm teto, com o aviso
  de corte.
- Servidor SSH que mudou de identidade: a máquina fica inalcançável com a
  causa, e nunca é aceita sozinha.
- Queda do serviço durante a execução: a execução fica como interrompida.
- Processo que já não é o da execução: cancelar não envia sinal nenhum.
- Variável extra com valor de várias palavras ou com aspas: chega inteira ao
  Ansible, em JSON, e nunca é lida como arquivo (`@arquivo`).

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Não se aplica: um subagente de código por lote, com revisão do orquestrador.

#### Contexto existente

`runAnsible` monta o ambiente, entrega a chave pelo programa cliente e
mascara a saída; `EnvironmentFiles` conhece os segredos do ambiente;
`validateLimit` confere o limite; o registro de operações dá fila,
andamento, auditoria e cancelamento por sinal.

#### Arquitetura e módulos

- `shared/ansible/callback.ts`: o texto do callback e a gravação dele em
  `~/.setupvibe/ansible/callbacks/`, só do dono, com troca atômica.
- `shared/ansible/run.ts`: `streamAnsible`, que lê linha a linha, mascara
  antes de emitir e aceita `AbortSignal`.
- `shared/ansible/playbooks.ts`: lista, detalhe, sintaxe, plano, simulação,
  execução e repetição. `adhoc.ts`: o comando avulso.
- `shared/ansible/history.ts`: gravação e consulta das execuções.
- `shared/commands/ansible.ts`: os commands.

#### Migrations

`migrations/service/0009_ansible_runs.ts`, aditiva, registrada em
`SERVICE_MIGRATIONS`.

#### Models

Sem ORM: funções de acesso em `history.ts`.

#### Controllers e casos de uso

Leituras em `GET /api/v1/ansible/...`; execução, simulação, repetição e
comando avulso em `POST /api/v1/operations`; cancelamento em
`DELETE /api/v1/operations/:id`, que já existe.

#### Views e experiência

Web: abas novas em `web/src/modules/ansible/`. TUI: partes novas em
`shared/tui/ansible.ts`.

#### Queries e repositórios

Consulta das execuções por projeto e estado, das mais novas para as mais
antigas, com índice por projeto e início.

#### Jobs e processamento assíncrono

A execução roda como operação, com um evento por máquina e tarefa.

#### Estrutura de arquivos

```text
migrations/service/0009_ansible_runs.ts
shared/ansible/{callback,playbooks,adhoc,history}.ts
shared/ansible/run.ts, shared/commands/ansible.ts
shared/service/api/routes/ansible.ts
shared/service/api/{operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/ansible.ts
web/src/modules/ansible/{PlaybooksTab,HistoryTab,RunDialog,AdhocDialog,RunView}.tsx
```

### 9. Modelo de dados

#### Entidades

`ansible_runs`: identificador, projeto, ambiente, tipo (execução, simulação
ou comando avulso), alvo (playbook ou módulo), resumo do conteúdo do
playbook para saber se mudou, opções já conferidas, autor, processo e a hora
em que ele começou, estado, início, fim, código de saída, resultado por
máquina, eventos mascarados e a execução de origem quando é repetição.

#### Estados e transições

Em andamento, depois concluída, com falhas, cancelada, tempo esgotado ou
interrompida. Só a que está em andamento muda de estado.

#### Migração e retenção

Migração aditiva. Cada projeto guarda as 200 execuções mais novas. Tirar o
projeto do cadastro apaga o histórico dele.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: as abas Playbooks e Histórico na página do projeto da web e as partes
de mesmo nome na aba Ansible da TUI.

#### Stack e convenções de interface

As da web atual (React 19, Tailwind 4, componentes de `web/src/components`)
e da TUI (`TUI.md`, tokens de tema).

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/ansible/:project`, aba Playbooks | listar, ver o detalhe, conferir a sintaxe, simular e executar; comando avulso |
| `/ansible/:project`, aba Histórico | listar execuções e abrir uma, com eventos e diferenças |
| Execução ao vivo | tarefa atual, estado por máquina, cancelar e repetir |
| Aba Ansible (TUI), partes Playbooks e Histórico | os mesmos dados e ações |

#### Fluxo de informação e navegação

Projeto → Playbooks → um playbook → Simular → plano → confirmação → execução
ao vivo → resultado com as diferenças → Executar → plano → confirmação →
execução ao vivo → resultado. Com falhas, Repetir nas que falharam abre o
plano já preenchido. Histórico → uma execução → eventos → repetir. Na TUI:
Ansible → projeto → Playbooks → ação → plano → confirmação → andamento.

#### Menus e navegação principal

- **Menu**: abas da página do projeto — **Rótulo**: Playbooks e Histórico —
  **Destino**: a aba, com o ambiente na URL.
- **Menu**: partes da aba Ansible da TUI — **Rótulo**: Playbooks e
  Histórico — **Destino**: a parte.

#### Formulários e ações

- Execução e simulação: ambiente, limite de máquinas, tags, tags puladas,
  variáveis extras e tarefa inicial. Só o ambiente aparece aberto; o resto
  fica em Mais opções. Variável com cara de segredo leva ao formulário de
  segredo.
- Comando avulso: alvo, módulo (o padrão é command) e argumentos.
- Cancelar pede confirmação e diz que o que já mudou não volta atrás.
- O botão da simulação vem antes do de executar, e o plano mostra quantas
  máquinas serão alcançadas.

#### Composição e disposição

Playbooks: a lista em largura total, com o alvo e a última execução de cada
um; o detalhe mostra as tarefas em ordem e as máquinas. Execução ao vivo: em
cima a tarefa atual e o total por estado, abaixo a tabela das máquinas com
as que falharam primeiro. Histórico: a lista em largura total. Em 390 px as
tabelas viram cartões.

#### Blocos React e componentes selecionados

Os já existentes: `DataGrid`, `SummaryStrip`, diálogo, `RegionState`,
`AnsibleOperation` e `usePlannedForm`. A diferença usa o componente que já
mostra a diferença de arquivo. Componente novo ganha story.

#### Estados e acessibilidade

Carregando, vazio (sem playbook, sem execução), erro com tentar de novo,
Ansible ausente com o command de instalação, plano, plano recusado,
executando, cancelando, cancelada, falha parcial, tempo esgotado,
interrompida e concluída. Estado com símbolo, cor e palavra. O andamento é
anunciado por tarefa, sem repetir cada máquina. Tudo funciona por teclado.

#### Contrato CRUD

- **Operações**: listar, consultar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID nas abas Playbooks e Histórico — Tarefa: T036
- **consultar**: a linha inteira é link por mouse e teclado para o playbook ou a execução — Tarefa: T036

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre em cada tarefa de interface e no Delivery Gate:
  bordas, espaçamentos, margens, padding e tipografia nos temas `terminal`,
  `night` e `day`, nas larguras 1440, 1024 e 390 da web (Storybook e
  mockup) e nos tamanhos de referência da TUI, com os quadros versionados.
- Registre método, viewport, estados, achados e ajustes na tarefa.

#### APIs expostas

Seção 7, FR-007 e FR-008.

#### APIs externas utilizadas

Nenhuma API de rede: os programas do Ansible instalado na máquina.

#### Documentação das APIs consultadas

Documentação pública do ansible-core, citada na seção 2.

#### Eventos e outros contratos

Um evento por linha, em JSON: início do play, início da tarefa, resultado
por máquina e resumo. Cada evento passa pela máscara antes de sair.

### 11. Estratégia TDD

Um teste RED por cenário, com o marcador `SPECSFY: AC-NNN`, antes do
código. O processo do Ansible é injetado: os testes usam um executor falso
que entrega linhas gravadas do callback real. Um ensaio fora da suíte usa o
Ansible instalado e containers descartáveis.

#### Evidência RED-GREEN-REFACTOR

Cada lote registra no relatório o RED observado e o GREEN de cada cenário.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003 | Unidade | `shared/tests/ansible-playbooks.test.ts` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |
| FR-002 | AC-003, AC-004, AC-005 | Unidade | `shared/tests/ansible-run.test.ts` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |
| FR-003 | AC-006, AC-007, AC-010, AC-013 | Unidade | `shared/tests/ansible-run.test.ts` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |
| FR-004 | AC-008, AC-012, AC-015 | Unidade | `shared/tests/ansible-history.test.ts` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |
| FR-005 | AC-009, AC-010, AC-014 | Unidade | `shared/tests/ansible-run.test.ts` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |
| FR-006 | AC-010, AC-011, AC-012 | Unidade | `shared/tests/ansible-history.test.ts` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |
| FR-007 | AC-016, AC-017, AC-018 | Integração | `shared/tests/ansible-run-api.test.ts` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |
| FR-008 | AC-019, AC-020, AC-021 | Integração | `shared/tests/ansible-run-mcp.test.ts` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |
| FR-009 | AC-022, AC-023, AC-024 | Componente | `web/tests/modules/ansible-run.test.tsx` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |
| FR-010 | AC-025, AC-026, AC-027 | Componente | `shared/tests/tui-ansible-run.test.ts` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |
| NFR-001 | AC-002, AC-003, AC-012, AC-014, AC-015, AC-018, AC-024, AC-027 | Unidade | `shared/tests/ansible-playbooks.test.ts` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |
| NFR-002 | AC-005, AC-010, AC-016, AC-018, AC-019 | Unidade | `shared/tests/ansible-run.test.ts` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |
| NFR-003 | AC-004, AC-007, AC-014, AC-017, AC-020, AC-023, AC-026 | Unidade | `shared/tests/ansible-run.test.ts` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |
| NFR-004 | AC-020, AC-021, AC-027 | Integração | `shared/tests/ansible-run-mcp.test.ts` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test --parallel=2 shared/tests/ansible-playbooks.test.ts shared/tests/ansible-run.test.ts shared/tests/ansible-history.test.ts shared/tests/ansible-run-api.test.ts shared/tests/ansible-run-mcp.test.ts web/tests/modules/ansible-run.test.tsx shared/tests/tui-ansible-run.test.ts < /dev/null)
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

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (listar e ver playbooks) em `shared/tests/ansible-playbooks.test.ts`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-playbooks.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (conferir a sintaxe) em `shared/tests/ansible-playbooks.test.ts`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-playbooks.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (playbooks: pedidos recusados) em `shared/tests/ansible-playbooks.test.ts`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, FR-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-playbooks.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-001] Escrever o teste RED de AC-004 (plano antes de executar) em `shared/tests/ansible-run.test.ts`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-001, FR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-run.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-001] Escrever o teste RED de AC-005 (simular com as diferenças) em `shared/tests/ansible-run.test.ts`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-001, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-run.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-001] Escrever o teste RED de AC-006 (executar com andamento por máquina) em `shared/tests/ansible-run.test.ts`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-001, FR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-run.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-001] Escrever o teste RED de AC-007 (cancelar) em `shared/tests/ansible-run.test.ts`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-001, FR-003, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-run.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-002] Escrever o teste RED de AC-008 (repetir só as máquinas que falharam) em `shared/tests/ansible-history.test.ts`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-002, FR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-history.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-002] Escrever o teste RED de AC-009 (comando avulso) em `shared/tests/ansible-run.test.ts`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-002, FR-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-run.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-001] Escrever o teste RED de AC-010 (nenhum segredo sai da execução) em `shared/tests/ansible-run.test.ts`, com o marcador `SPECSFY: AC-010` — Refs: AC-010, US-001, US-002, FR-003, FR-005, FR-006, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-run.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-002] Escrever o teste RED de AC-011 (guardar o histórico) em `shared/tests/ansible-history.test.ts`, com o marcador `SPECSFY: AC-011` — Refs: AC-011, US-002, FR-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-history.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-002] Escrever o teste RED de AC-012 (histórico: limite e interrupção) em `shared/tests/ansible-history.test.ts`, com o marcador `SPECSFY: AC-012` — Refs: AC-012, US-002, FR-004, FR-006, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-history.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-001] Escrever o teste RED de AC-013 (funcionar só com o ansible-core) em `shared/tests/ansible-run.test.ts`, com o marcador `SPECSFY: AC-013` — Refs: AC-013, US-001, FR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-run.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-002] Escrever o teste RED de AC-014 (comando avulso: plano e recusas) em `shared/tests/ansible-run.test.ts`, com o marcador `SPECSFY: AC-014` — Refs: AC-014, US-002, FR-005, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-run.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T015 [TEST] [TDD] [US-002] Escrever o teste RED de AC-015 (repetição: pedidos recusados) em `shared/tests/ansible-history.test.ts`, com o marcador `SPECSFY: AC-015` — Refs: AC-015, US-002, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-history.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [TEST] [TDD] [US-003] Escrever o teste RED de AC-016 (api: leituras) em `shared/tests/ansible-run-api.test.ts`, com o marcador `SPECSFY: AC-016` — Refs: AC-016, US-003, FR-007, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-run-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T017 [TEST] [TDD] [US-003] Escrever o teste RED de AC-017 (api: executar e cancelar) em `shared/tests/ansible-run-api.test.ts`, com o marcador `SPECSFY: AC-017` — Refs: AC-017, US-003, FR-007, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-run-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [TEST] [TDD] [US-003] Escrever o teste RED de AC-018 (api: pedidos recusados) em `shared/tests/ansible-run-api.test.ts`, com o marcador `SPECSFY: AC-018` — Refs: AC-018, US-003, FR-007, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-run-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [TEST] [TDD] [US-003] Escrever o teste RED de AC-019 (mcp: leituras) em `shared/tests/ansible-run-mcp.test.ts`, com o marcador `SPECSFY: AC-019` — Refs: AC-019, US-003, FR-008, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-run-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T020 [TEST] [TDD] [US-003] Escrever o teste RED de AC-020 (mcp: executar com plano por padrão) em `shared/tests/ansible-run-mcp.test.ts`, com o marcador `SPECSFY: AC-020` — Refs: AC-020, US-003, FR-008, NFR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-run-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T021 [TEST] [TDD] [US-003] Escrever o teste RED de AC-021 (paridade) em `shared/tests/ansible-run-mcp.test.ts`, com o marcador `SPECSFY: AC-021` — Refs: AC-021, US-003, FR-008, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-run-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T022 [TEST] [TDD] [US-003] Escrever o teste RED de AC-022 (web: playbooks e plano) em `web/tests/modules/ansible-run.test.tsx`, com o marcador `SPECSFY: AC-022` — Refs: AC-022, US-003, FR-009 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/ansible-run.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos e temas da seção 10.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T023 [TEST] [TDD] [US-003] Escrever o teste RED de AC-023 (web: execução ao vivo) em `web/tests/modules/ansible-run.test.tsx`, com o marcador `SPECSFY: AC-023` — Refs: AC-023, US-003, FR-009, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/ansible-run.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos e temas da seção 10.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T024 [TEST] [TDD] [US-003] Escrever o teste RED de AC-024 (web: histórico e estados) em `web/tests/modules/ansible-run.test.tsx`, com o marcador `SPECSFY: AC-024` — Refs: AC-024, US-003, FR-009, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/ansible-run.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos e temas da seção 10.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T025 [TEST] [TDD] [US-003] Escrever o teste RED de AC-025 (tui: playbooks e histórico) em `shared/tests/tui-ansible-run.test.ts`, com o marcador `SPECSFY: AC-025` — Refs: AC-025, US-003, FR-010 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-ansible-run.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos e temas da seção 10.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T026 [TEST] [TDD] [US-003] Escrever o teste RED de AC-026 (tui: execução ao vivo) em `shared/tests/tui-ansible-run.test.ts`, com o marcador `SPECSFY: AC-026` — Refs: AC-026, US-003, FR-010, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-ansible-run.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos e temas da seção 10.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T027 [TEST] [TDD] [US-003] Escrever o teste RED de AC-027 (tui: teclas, estados e paridade) em `shared/tests/tui-ansible-run.test.ts`, com o marcador `SPECSFY: AC-027` — Refs: AC-027, US-003, FR-010, NFR-001, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-ansible-run.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos e temas da seção 10.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código, por história

- [x] T028 [CODE] [US-002] [MIGRATION] Criar a migração `migrations/service/0009_ansible_runs.ts` e registrá-la em `migrations/service/index.ts`, aplicando no banco de teste com a consulta de estado, e o acesso em `shared/ansible/history.ts` — Refs: AC-008, AC-010, AC-011, AC-012, AC-015, US-002, FR-004, FR-006 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-history.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T028","refs":["AC-008","AC-010","AC-011","AC-012","AC-015","US-002","FR-004","FR-006"],"files":["migrations/service/0009_ansible_runs.ts","migrations/service/index.ts","shared/ansible/history.ts"],"commands":[{"run":"bun test shared/tests/service-db.test.ts","exit":0},{"run":"SETUPVIBE_HOME=~/.cache/tmp/mig9 setupvibe linux service status --json","exit":0},{"run":"bun test shared/tests/ansible-run.test.ts shared/tests/ansible-playbooks.test.ts shared/tests/ansible-history.test.ts shared/tests/ansible-run-api.test.ts shared/tests/ansible-run-mcp.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T029 [CODE] [US-001] Implementar o callback do andamento em `shared/ansible/callback.ts` e a execução por linhas, com máscara e cancelamento, em `shared/ansible/run.ts` — Refs: AC-004, AC-005, AC-006, AC-007, AC-010, AC-013, AC-014, AC-016, AC-017, AC-018, AC-019, AC-020, AC-023, AC-026, US-001, FR-003, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-run.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T029","refs":["AC-004","AC-005","AC-006","AC-007","AC-010","AC-013","AC-014","AC-016","AC-017","AC-018","AC-019","AC-020","AC-023","AC-026","US-001","FR-003","NFR-002","NFR-003"],"files":["shared/ansible/callback.ts","shared/ansible/run.ts"],"commands":[{"run":"bun test shared/tests/ansible-run.test.ts shared/tests/ansible-playbooks.test.ts shared/tests/ansible-history.test.ts shared/tests/ansible-run-api.test.ts shared/tests/ansible-run-mcp.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T030 [CODE] [US-001] Implementar a lista, o detalhe, a sintaxe, o plano, a simulação, a execução e a repetição em `shared/ansible/playbooks.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-010, AC-012, AC-013, AC-014, AC-015, AC-018, AC-024, AC-027, US-001, FR-001, FR-002, FR-003, FR-004, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-playbooks.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T030","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-010","AC-012","AC-013","AC-014","AC-015","AC-018","AC-024","AC-027","US-001","FR-001","FR-002","FR-003","FR-004","NFR-001"],"files":["shared/ansible/playbooks.ts"],"commands":[{"run":"bun test shared/tests/ansible-run.test.ts shared/tests/ansible-playbooks.test.ts shared/tests/ansible-history.test.ts shared/tests/ansible-run-api.test.ts shared/tests/ansible-run-mcp.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T031 [CODE] [US-002] Implementar o comando avulso em `shared/ansible/adhoc.ts` — Refs: AC-002, AC-003, AC-005, AC-009, AC-010, AC-012, AC-014, AC-015, AC-016, AC-018, AC-019, AC-024, AC-027, US-002, FR-005, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T030
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-run.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T031","refs":["AC-002","AC-003","AC-005","AC-009","AC-010","AC-012","AC-014","AC-015","AC-016","AC-018","AC-019","AC-024","AC-027","US-002","FR-005","NFR-001","NFR-002"],"files":["shared/ansible/adhoc.ts"],"commands":[{"run":"bun test shared/tests/ansible-run.test.ts shared/tests/ansible-playbooks.test.ts shared/tests/ansible-history.test.ts shared/tests/ansible-run-api.test.ts shared/tests/ansible-run-mcp.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T032 [CODE] [US-002] Registrar os commands `playbook`, `adhoc` e `history` em `shared/commands/ansible.ts` e as linhas em `shared/parity.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-012, AC-013, AC-014, AC-015, US-002, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T031
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-run.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T032","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-012","AC-013","AC-014","AC-015","US-002","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006"],"files":["shared/commands/ansible.ts","shared/parity.ts"],"commands":[{"run":"bun test shared/tests/ansible-run.test.ts shared/tests/ansible-playbooks.test.ts shared/tests/ansible-history.test.ts shared/tests/ansible-run-api.test.ts shared/tests/ansible-run-mcp.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T033 [CODE] [US-003] Expor as rotas em `shared/service/api/routes/ansible.ts`, as operações em `shared/service/api/operations/catalog.ts` e a descrição em `shared/service/api/openapi.ts` — Refs: AC-002, AC-003, AC-004, AC-005, AC-007, AC-010, AC-012, AC-014, AC-015, AC-016, AC-017, AC-018, AC-019, AC-020, AC-023, AC-024, AC-026, AC-027, US-003, FR-007, NFR-001, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T032
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-run-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T033","refs":["AC-002","AC-003","AC-004","AC-005","AC-007","AC-010","AC-012","AC-014","AC-015","AC-016","AC-017","AC-018","AC-019","AC-020","AC-023","AC-024","AC-026","AC-027","US-003","FR-007","NFR-001","NFR-002","NFR-003"],"files":["shared/service/api/routes/ansible.ts","shared/service/api/operations/catalog.ts","shared/service/api/openapi.ts"],"commands":[{"run":"bun test shared/tests/ansible-run.test.ts shared/tests/ansible-playbooks.test.ts shared/tests/ansible-history.test.ts shared/tests/ansible-run-api.test.ts shared/tests/ansible-run-mcp.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T034 [CODE] [US-003] Ampliar as tools `ansible_projects` e `ansible_action` em `shared/mcp/tools.ts` — Refs: AC-004, AC-005, AC-007, AC-010, AC-014, AC-016, AC-017, AC-018, AC-019, AC-020, AC-021, AC-023, AC-026, AC-027, US-003, FR-008, NFR-002, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T033
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-run-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T034","refs":["AC-004","AC-005","AC-007","AC-010","AC-014","AC-016","AC-017","AC-018","AC-019","AC-020","AC-021","AC-023","AC-026","AC-027","US-003","FR-008","NFR-002","NFR-003","NFR-004"],"files":["shared/mcp/tools.ts"],"commands":[{"run":"bun test shared/tests/ansible-run.test.ts shared/tests/ansible-playbooks.test.ts shared/tests/ansible-history.test.ts shared/tests/ansible-run-api.test.ts shared/tests/ansible-run-mcp.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T035 [CODE] [US-003] Acrescentar o cancelamento e os eventos por máquina ao cliente de operações em `web/src/lib/api.ts`, `web/src/lib/operations.ts` e `web/src/components/operation/useOperation.ts` — Refs: AC-004, AC-007, AC-014, AC-017, AC-020, AC-022, AC-023, AC-024, AC-026, US-003, FR-009, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T034
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/ansible-run.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos e temas da seção 10.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T035","refs":["AC-004","AC-007","AC-014","AC-017","AC-020","AC-022","AC-023","AC-024","AC-026","US-003","FR-009","NFR-003"],"files":["web/src/lib/api.ts","web/src/lib/operations.ts","web/src/components/operation/useOperation.ts"],"commands":[{"run":"bun test ./web/tests/modules/ansible-run.test.tsx","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0},{"run":"bun run web/e2e/run.ts ansible-run","exit":0}]} -->

- [x] T036 [CODE] [US-003] Implementar as abas em `web/src/modules/ansible/PlaybooksTab.tsx` e `HistoryTab.tsx`, com o formulário em `RunDialog.tsx`, o comando avulso em `AdhocDialog.tsx`, a execução ao vivo em `RunView.tsx`, story e dados em `mockup/data/ansible.ts`. As duas listagens usam `DataGrid` em largura total com a coluna ID, e a linha inteira é o link que abre a tela de detalhe — Refs: AC-002, AC-003, AC-004, AC-007, AC-012, AC-014, AC-015, AC-017, AC-018, AC-020, AC-022, AC-023, AC-024, AC-026, AC-027, US-003, FR-009, NFR-001, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T035
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/ansible-run.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos e temas da seção 10.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T036","refs":["AC-002","AC-003","AC-004","AC-007","AC-012","AC-014","AC-015","AC-017","AC-018","AC-020","AC-022","AC-023","AC-024","AC-026","AC-027","US-003","FR-009","NFR-001","NFR-003"],"files":["web/src/modules/ansible/PlaybooksTab.tsx","web/src/modules/ansible/HistoryTab.tsx","web/src/modules/ansible/RunDialog.tsx","web/src/modules/ansible/AdhocDialog.tsx","web/src/modules/ansible/RunView.tsx","mockup/data/ansible.ts"],"commands":[{"run":"bun test ./web/tests/modules/ansible-run.test.tsx","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0},{"run":"bun run web/e2e/run.ts ansible-run","exit":0}]} -->

- [x] T037 [CODE] [US-003] Implementar as partes Playbooks e Histórico, com o andamento e o cancelamento, em `shared/tui/ansible.ts`, com os textos em `shared/tui/i18n.ts` e os quadros de referência — Refs: AC-002, AC-003, AC-004, AC-007, AC-012, AC-014, AC-015, AC-017, AC-018, AC-020, AC-021, AC-023, AC-024, AC-025, AC-026, AC-027, US-003, FR-010, NFR-001, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T036
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-ansible-run.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos e temas da seção 10.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T037","refs":["AC-002","AC-003","AC-004","AC-007","AC-012","AC-014","AC-015","AC-017","AC-018","AC-020","AC-021","AC-023","AC-024","AC-025","AC-026","AC-027","US-003","FR-010","NFR-001","NFR-003","NFR-004"],"files":["shared/tui/ansible.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test shared/tests/ansible-run.test.ts shared/tests/ansible-playbooks.test.ts shared/tests/ansible-history.test.ts shared/tests/ansible-run-api.test.ts shared/tests/ansible-run-mcp.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

#### Fase 3 — Documentação e regressão

- [x] T038 [DOC] [US-003] Documentar os commands, as rotas, as tools e as telas nos manuais das seis edições em português e inglês, a partir de `linux/docs/cli.md`, com `docs/comandos.md` e `docs/conceitos/ansible.md` — Refs: AC-016, AC-017, AC-018, AC-019, AC-020, AC-021, US-003, FR-007, FR-008 — Depends: T028, T029, T030, T031, T032, T033, T034, T035, T036, T037
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T038","refs":["AC-016","AC-017","AC-018","AC-019","AC-020","AC-021","US-003","FR-007","FR-008"],"files":["linux/docs/cli.md","docs/comandos.md","docs/conceitos/ansible.md"],"commands":[{"run":"bun test --parallel=4 --timeout 60000","exit":0},{"run":"bun run docs:coverage","exit":0},{"run":"bun run build","exit":0}]} -->

- [x] T039 [TEST] [US-003] Rodar `bun run validate`, `bun run coverage`, `bun run docs:coverage` e o ensaio com o Ansible real contra containers descartáveis pelo orquestrador, com a regressão de paridade em `shared/tests/ansible-run-mcp.test.ts`, e registrar a evidência na seção 12 — Refs: AC-020, AC-021, AC-027, US-003, NFR-004 — Depends: T038
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run validate`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T039","refs":["AC-020","AC-021","AC-027","US-003","NFR-004"],"files":["shared/tests/ansible-run-mcp.test.ts"],"commands":[{"run":"bun test --parallel=4 --timeout 60000","exit":0},{"run":"bun run docs:coverage","exit":0},{"run":"bun run build","exit":0}]} -->

### 15. Ordem de execução

Um lote por vez, com o Antigravity e o Gemini 4 Neon em esforço médio:

1. Lote 1 (banco, callback e execução por linhas): AC-006, AC-007, AC-010 e
   AC-013 no motor, com T028 e T029.
2. Lote 2 (playbooks, comando avulso, histórico e CLI): AC-001 a AC-015, com
   T030 a T032.
3. Lote 3 (API e MCP): AC-016 a AC-021, com T033 e T034.
4. Lote 4 (web, mockup e Storybook): AC-022 a AC-024, com T035 e T036.
5. Lote 5 (TUI): AC-025 a AC-027, com T037.
6. Lote 6 (manuais): T038.

A última tarefa fica com o orquestrador, com o ensaio no Ansible real, o
commit e a release.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- A spec 0109, publicada na `v2.0.0-dev.123`.
- O Ansible instalado na máquina para o uso real.

#### Riscos

- Vazar segredo pela diferença ou pela saída de uma tarefa → máscara por
  nome, por valor e por formato em cada linha, antes de emitir, com teste em
  cada superfície e no ensaio real.
- Deixar um processo do Ansible vivo depois de cancelar → sinal ao grupo do
  processo, prazo e segundo sinal, com teste.
- Uma simulação mudar algo por `check_mode` desligado → aviso no plano e
  confirmação.
- Um projeto redirecionar o callback pelo `ansible.cfg` → o ambiente do
  processo define o callback e vale mais que o arquivo.

#### Suposições

- O operador já testou a conexão com as máquinas pela parte 1.

### 17. Decisões

- **DEC-001**: callback próprio, gravado pelo SetupVibe na pasta de dados
  dele. É o único caminho com andamento por máquina sem collection extra. O
  arquivo é um plugin do Ansible, em Python porque o Ansible exige, e o
  SetupVibe nunca chama o Python.
- **DEC-002**: tabela `ansible_runs` separada das operações, porque estas
  expiram em 7 dias e não cobrem a CLI nem a TUI.
- **DEC-003**: os commands são `playbook` (`list`, `show`, `syntax`,
  `simulate`, `run`, `retry` e `cancel`), `adhoc` e `history` (`list` e
  `show`), sob `ansible`. No MCP, as duas tools da parte 1 crescem.
- **DEC-004**: simular é um command próprio, porque conecta nas máquinas;
  `--dry-run` continua sendo só o plano, sem conexão.
- **DEC-005**: com mais de um ambiente, a execução nunca escolhe um sozinha.
- **DEC-006**: o limite padrão de tempo é de 60 minutos, com `--timeout` de
  até 24 horas.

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
| 2026-12-28 | 9 | Estimativa inicial: execução com andamento por máquina, cancelamento, máscara em fluxo, histórico em tabela nova e cinco superfícies em seis edições. |
