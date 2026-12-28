# Especificação integrada: Ansible: projetos, máquinas e segredos

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0109 |
| Slug | 0109-ansible-projetos-segredos |
| Status | Complete |
| Effort | 9 |
| Effort updated at | 2026-12-28 |
| Effort rationale | Módulo novo com projetos, edição de inventário que preserva comentários, segredos do Ansible Vault e chaves por ambiente, em cinco superfícies e seis edições, com uma tabela nova e tratamento de segredo em todas as camadas. |
| ClickUp Task | 17tr6jhmr68 |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (módulo Ansible na web e aba Ansible na TUI) |
| Atualizada em | 2026-12-28 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O SetupVibe instala o Ansible e para aí. Quem o usa edita YAML à mão,
digita a senha do Vault a cada execução, abre e cifra o arquivo inteiro para
trocar uma senha e, às vezes, deixa a senha aberta no repositório. O Luiz
pediu em 27/12/2026 "suporte total do ansible no cli, mcp e api" e "facilitar
o uso do ansible gerir secrets, etc", e em 28/12/2026 restringiu o programa
a "apenas a implementação do ansible mesmo".

#### Resultado desejado

O operador cadastra um projeto do Ansible, vê e edita as máquinas, cria e
troca segredos um a um sem lidar com a senha do Vault e descobre senhas
abertas, pela CLI, pela API, pelo MCP, pela web e pela TUI. O projeto segue
no formato do Ansible e funciona sem o SetupVibe.

#### Métricas de sucesso

- Trocar uma senha de um ambiente leva uma ação, sem digitar a chave do
  Vault e sem abrir o arquivo.
- Um projeto que já existia é cadastrado sem nenhuma mudança nos arquivos.
- Nenhum valor de segredo sai pela API, pelo MCP ou por registro, conferido
  por teste e pelo ensaio com o Ansible real.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Ensaio em 28/12/2026 com o ansible-core 2.19.4 numa pasta temporária:
  um programa com nome terminado em `-client` recebe `--vault-id <ambiente>`
  e entrega a chave pela saída padrão; `ansible-vault encrypt` lê da entrada
  padrão e escreve na saída padrão, sem arquivo aberto no disco;
  `ansible-vault rekey` aceita dois clientes; `ANSIBLE_VAULT_IDENTITY_LIST`
  vale para `ansible` e `ansible-inventory`.
- No mesmo ensaio, `ansible-inventory --list` devolveu o valor aberto das
  variáveis cifradas, e sem a chave falhou com código 4. Por isso a leitura
  do inventário passa pela máscara (NFR-002).
- Leitura do SetupVibe em 27/12/2026: o Ansible é um item do inventário das
  edições linux e server, com guia, manual e aliases; não há command, rota,
  tool nem tela. O cofre `credentials.json` (AES-256-GCM) já guarda os
  tokens do Proxmox.

#### Fontes e contexto consultados

- `specs/inbox/` (captura do suporte ao Ansible) e a conversa de 27 e
  28/12/2026.
- `specs/completed/0090-*` (módulo novo com cadastro) e
  `0100-proxmox-armazenamento/` (senha por rota própria), com os relatórios.
- `shared/core/config/credentials.ts`, `shared/exec/runner.ts`,
  `migrations/service/`, `shared/service/api/`, `shared/mcp/tools.ts`,
  `shared/parity.ts`, `shared/tui/`, `web/src/modules/`.

#### Documentação consultada

- Manual do Ansible: `ansible-vault`, `--vault-id` e programas cliente,
  `ansible-inventory`, precedência de variáveis, estrutura recomendada com
  um inventário por ambiente e o par `vars.yml` e `vault.yml`.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: o ensaio está descrito acima.

#### Dúvidas respondidas

- Onde ficam os segredos: no projeto, cifrados com Ansible Vault, e só a
  chave no cofre do SetupVibe (resposta do Luiz em 27/12/2026).
- Quem usa: só o Luiz, com autor registrado em cada operação (27/12/2026).
- Escopo: só o Ansible, sem cadastro central de máquinas, Tailscale, Swarm
  à distância nem VPN (28/12/2026).
- Ordem: esta parte primeiro; execução de playbooks e complementos vêm nas
  specs seguintes (plano aprovado em 28/12/2026).

#### Dúvidas abertas

Nenhuma que impeça a entrega.

### 3. Escopo e atores

#### Incluído

- Cadastro, criação e leitura de projetos do Ansible.
- Leitura e edição de ambientes, máquinas, grupos e variáveis.
- Teste de conexão, dados das máquinas e diagnóstico do projeto.
- Segredos no Ansible Vault, procura e proteção de senhas abertas.
- Chave de cada ambiente no cofre do SetupVibe.
- CLI, API, MCP (stdio e HTTP), web com mockup e Storybook, TUI e manuais.

#### Fora de escopo

- Executar, simular e conferir playbooks, comando avulso e histórico de
  execuções (próxima spec).
- Galaxy, documentação de módulos, lint e modelos de playbook (spec
  seguinte).
- Windows nativo: o Ansible não roda ali como máquina de controle.
- Cadastro central de máquinas, Tailscale, Swarm à distância, VPN e
  ligação com o Proxmox.
- Editor visual de playbooks, vários usuários e permissões.
- Cofres externos, como 1Password, Bitwarden e HashiCorp Vault.

#### Atores

- Operador: Luiz, pela CLI, TUI e web (Tailscale).
- Agente: pelo MCP, sem acesso a valor de segredo nem a chave.
- Máquinas administradas, alcançadas por SSH pelo próprio Ansible.

### 4. Princípios e restrições do projeto

- PR-001: paridade TUI, web e MCP (regras de 06/12 e 22/12/2026). A exceção
  é o que mostra ou recebe valor de segredo e chave, e as remoções de
  segredo, projeto e chave, que o MCP não tem.
- PR-002: a web e o MCP chamam o command registrado.
- PR-003: ação que muda estado tem plano, confirmação, progresso e
  resultado.
- PR-004: segredo não passa por argumento, por corpo de operação nem pelo
  contexto de um agente.
- PR-005: os testes usam um executor falso; nenhum teste da suíte abre SSH
  nem depende do Ansible instalado.
- PR-006: código, mensagens da CLI e identificadores em inglês; textos da
  TUI e da web pelos arquivos de i18n existentes.
- PR-007: o projeto do Ansible pertence ao operador: nada muda sem plano, e
  ele funciona sem o SetupVibe.

### 5. Histórias de usuário

#### US-001 — Ver e organizar as máquinas (P1)

Como operador, quero cadastrar meu projeto e ver e editar as máquinas de
cada ambiente, para não mexer em YAML à mão.

**Por que P1**: tudo o mais depende do projeto e das máquinas.
**Teste independente**: cadastrar um projeto existente, acrescentar uma
máquina e ver os comentários do arquivo intactos.
**Requisitos**: FR-001, FR-002, FR-003, FR-004, NFR-001, NFR-002, NFR-003

#### US-002 — Cuidar dos segredos sem esforço (P1)

Como operador, quero criar e trocar uma senha por ambiente sem digitar a
chave do Vault, e descobrir o que está aberto, para parar de deixar senha no
repositório.

**Por que P1**: é o centro do pedido.
**Teste independente**: criar um segredo num ambiente com chave cadastrada e
ver o Ansible real usá-lo.
**Requisitos**: FR-002, FR-004, FR-005, FR-006, FR-007, FR-010, FR-011, NFR-001, NFR-002, NFR-003

#### US-003 — Ter tudo em todas as superfícies (P1)

Como operador, quero o Ansible na API, no MCP, na web e na TUI, para operar
de onde estiver e com ajuda de um agente que não vê as senhas.

**Por que P1**: é o pedido literal e a regra do projeto.
**Teste independente**: um agente pelo MCP gera um segredo que falta e
nenhuma resposta traz o valor.
**Requisitos**: FR-008, FR-009, FR-010, FR-011, NFR-001, NFR-002, NFR-003, NFR-004

### 6. Cenários BDD de aceite

#### AC-001 — Cadastrar e listar projetos

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Projetos

  Scenario: cadastrar uma pasta existente
    When o operador roda "ansible project add ~/infra --name infra"
    Then o projeto fica cadastrado com o caminho real, e nenhum arquivo da pasta muda

  Scenario: o que ele reconhece
    Then "ansible project show infra --json" traz o ansible.cfg, os ambientes, os playbooks, as roles e as collections pedidas

  Scenario: lista
    Then "ansible project list" traz cada projeto com o caminho, os ambientes e se a pasta ainda existe

  Scenario: tirar do cadastro
    When o operador roda "ansible project remove infra --yes"
    Then o cadastro some e a pasta fica intacta
```

#### AC-002 — Criar um projeto novo

**Cobre**: US-001, FR-001, NFR-003

```gherkin
@US-001 @FR-001 @NFR-003 @AC-002
Feature: Projeto novo

  Scenario: plano
    When o operador roda "ansible project init ~/infra --env producao --env teste --dry-run"
    Then o plano lista cada pasta e arquivo que será criado, e nada é escrito

  Scenario: criação
    When o operador confirma com "--yes"
    Then nascem o ansible.cfg, um inventário por ambiente com hosts.yml e group_vars/all/vars.yml, a pasta playbooks e o .gitignore

  Scenario: pasta com conteúdo
    Then um arquivo que já existe nunca é sobrescrito, e o command recusa dizendo qual
```

#### AC-003 — Projetos: pedidos recusados

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-003
Feature: Erros de projeto

  Scenario Outline: recusa
    When o operador roda "ansible <opções>"
    Then o command falha com <motivo> e nada é gravado

    Examples:
      | opções                             | motivo                                     |
      | project add /nao/existe            | a pasta não existe                         |
      | project add ~/vazia                | a pasta não parece um projeto do Ansible   |
      | project add ~/infra --name infra   | o nome já está em uso                      |
      | project show nada                  | o projeto não existe, com os que existem   |

  Scenario: Ansible ausente
    Given o Ansible não está instalado
    Then os commands que precisam dele dizem isso e o command de instalação da edição
```

#### AC-004 — Ver máquinas, grupos e variáveis

**Cobre**: US-001, FR-002

```gherkin
@US-001 @FR-002 @AC-004
Feature: Leitura do inventário

  Scenario: ambientes
    When o operador roda "ansible inventory show infra --env producao --json"
    Then a saída traz os grupos em árvore e cada máquina com os grupos, o endereço, o usuário e a porta

  Scenario: máquina
    When o operador roda "ansible host show web-01 --project infra --env producao"
    Then a saída traz as variáveis efetivas, cada uma com o arquivo de onde veio

  Scenario: inventário dinâmico
    Given o inventário é um script ou um plugin
    Then as máquinas aparecem, marcadas como só leitura
```

#### AC-005 — O inventário nunca mostra um segredo

**Cobre**: US-001, US-002, FR-002, NFR-002

```gherkin
@US-001 @US-002 @FR-002 @NFR-002 @AC-005
Feature: Máscara

  Scenario: variável do cofre
    Given "vault_db_password" está num arquivo cifrado
    Then toda leitura do inventário mostra o nome dela e a palavra que indica segredo, nunca o valor

  Scenario: valor repetido
    Given outra variável em texto aberto tem o mesmo valor do segredo
    Then esse valor também sai mascarado

  Scenario: valor cifrado dentro da linha
    Given uma variável usa "!vault" no meio de um arquivo aberto
    Then ela é tratada como segredo

  Scenario: sem a chave
    Given a chave do ambiente não está cadastrada
    Then a leitura mostra as máquinas e os nomes dos segredos, e diz que falta a chave
```

#### AC-006 — Editar máquinas, grupos e variáveis

**Cobre**: US-001, FR-003, NFR-003

```gherkin
@US-001 @FR-003 @NFR-003 @AC-006
Feature: Escrita no inventário

  Scenario: acrescentar uma máquina
    When o operador roda "ansible host add web-02 --address 10.0.0.12 --group web --project infra --env producao --yes"
    Then hosts.yml ganha a máquina no grupo, e os comentários e a ordem do arquivo continuam iguais

  Scenario: variável
    When o operador roda "ansible var set http_port 8080 --group web ... --yes"
    Then o valor entra em group_vars do grupo

  Scenario: plano
    Then "--dry-run" mostra a diferença do arquivo, linha por linha, e nada muda

  Scenario: arquivo no formato INI
    Then um inventário INI é lido e editado sem virar YAML
```

#### AC-007 — Inventário: pedidos recusados

**Cobre**: US-001, FR-003, NFR-001, NFR-003

```gherkin
@US-001 @FR-003 @NFR-001 @NFR-003 @AC-007
Feature: Erros de inventário

  Scenario Outline: recusa
    When o operador roda "ansible <opções> --yes"
    Then o command falha com <motivo> e o arquivo fica igual

    Examples:
      | opções                              | motivo                                         |
      | host add web-01 --address 10.0.0.1  | a máquina já existe                            |
      | host add "web 01"                   | o nome é inválido                              |
      | host remove nada                    | a máquina não existe                           |
      | group remove web                    | o grupo tem máquinas, com a lista delas        |
      | var set db_password abc             | o nome parece segredo: usar "ansible secret set" |

  Scenario: arquivo mudou no meio
    Given o arquivo foi alterado por fora depois do plano
    Then a escrita é recusada e nada se perde

  Scenario: resultado inválido
    Given o arquivo editado não passa no ansible-inventory
    Then o arquivo anterior volta e o erro do Ansible aparece
```

#### AC-008 — Testar a conexão

**Cobre**: US-001, FR-004

```gherkin
@US-001 @FR-004 @AC-008
Feature: Ping

  Scenario: resultado por máquina
    When o operador roda "ansible ping --project infra --env producao --json"
    Then a saída traz cada máquina com alcançada, recusada ou fora do ar, o tempo e o motivo

  Scenario: seleção
    Then "--limit web" age só no grupo ou nas máquinas pedidas

  Scenario: falha parcial
    Then uma máquina fora do ar não esconde o resultado das outras, e o command termina com erro
```

#### AC-009 — Dados das máquinas e diagnóstico

**Cobre**: US-001, FR-004, NFR-001

```gherkin
@US-001 @FR-004 @NFR-001 @AC-009
Feature: Fatos e doctor

  Scenario: fatos
    When o operador roda "ansible facts web-01 --project infra --env producao --json"
    Then a saída traz sistema, versão, processador, memória, discos, endereços e a versão do Python

  Scenario: diagnóstico
    When o operador roda "ansible doctor infra"
    Then a saída confere a versão do Ansible, o ansible.cfg, os ambientes, as chaves que faltam e as collections que faltam, cada item com a solução

  Scenario: identidade do servidor
    Given a identidade SSH da máquina mudou
    Then o command recusa, explica e não a aceita sozinho
```

#### AC-010 — Execução do Ansible sem vazamento

**Cobre**: US-001, US-002, FR-004, NFR-002

```gherkin
@US-001 @US-002 @FR-004 @NFR-002 @AC-010
Feature: Processo do Ansible

  Scenario: chave
    When o SetupVibe chama o Ansible num ambiente com chave cadastrada
    Then a chave é entregue por um programa cliente, e não aparece na linha de comando, no ambiente do processo nem em arquivo

  Scenario: saída
    Then a saída do Ansible passa pela máscara antes de ir para a tela, para o registro ou para a API

  Scenario: configuração do projeto
    Then o Ansible roda na pasta do projeto, com o ansible.cfg dela
```

#### AC-011 — Criar, trocar e gerar segredos

**Cobre**: US-002, FR-005, NFR-002

```gherkin
@US-002 @FR-005 @NFR-002 @AC-011
Feature: Segredos

  Scenario: valor por entrada padrão
    When o operador roda "ansible secret set db_password --project infra --env producao --value-stdin --yes"
    Then o valor entra cifrado em group_vars/all/vault.yml como "vault_db_password", e vars.yml ganha a referência a ele

  Scenario: gerar
    When o operador roda "ansible secret generate db_password --length 32 ... --yes"
    Then um valor aleatório é gravado, e a saída diz que foi gravado sem mostrar o valor

  Scenario: trocar um só
    Then os outros segredos do mesmo arquivo continuam com o mesmo valor

  Scenario: por grupo ou máquina
    Then "--group web" e "--host web-01" gravam no cofre do grupo ou da máquina
```

#### AC-012 — Listar, ver e remover segredos

**Cobre**: US-002, FR-005, NFR-002

```gherkin
@US-002 @FR-005 @NFR-002 @AC-012
Feature: Leitura dos segredos

  Scenario: lista
    When o operador roda "ansible secret list --project infra --env producao --json"
    Then a saída traz o nome, o escopo, o arquivo, os lugares que o usam e se falta em algum ambiente, sem valor

  Scenario: ver
    When o operador roda "ansible secret show db_password ... --reveal" num terminal
    Then o valor aparece só no terminal, e nunca no registro

  Scenario: remover um segredo em uso
    Then o command recusa com os lugares que o usam, salvo com "--allow-in-use"

  Scenario: acesso às máquinas
    Then "--as become" e "--as ssh" gravam a senha de sudo ou de SSH do escopo com o nome que o Ansible espera
```

#### AC-013 — Achar e cifrar senhas abertas

**Cobre**: US-002, FR-006

```gherkin
@US-002 @FR-006 @AC-013
Feature: Procura

  Scenario: procura
    When o operador roda "ansible secret scan infra --json"
    Then a saída traz cada valor aberto suspeito com o arquivo, a linha, o nome e o motivo, com o valor mascarado

  Scenario: proteger
    When o operador roda "ansible secret protect db_password --file group_vars/all/vars.yml ... --yes"
    Then o valor vai para o cofre e o arquivo passa a citar a referência

  Scenario: já está no Git
    Then o resultado avisa quando o valor aberto já entrou no histórico do Git, e recomenda trocar a senha

  Scenario: sem falso alarme
    Then referência, valor já cifrado e exemplo vazio não aparecem
```

#### AC-014 — Segredos: pedidos recusados

**Cobre**: US-002, FR-005, FR-006, NFR-001, NFR-002

```gherkin
@US-002 @FR-005 @FR-006 @NFR-001 @NFR-002 @AC-014
Feature: Erros de segredo

  Scenario Outline: recusa
    When o operador roda "ansible secret <opções> --yes"
    Then o command falha com <motivo> e nenhum arquivo muda

    Examples:
      | opções                         | motivo                                                |
      | set "nome ruim" --value-stdin  | o nome é inválido                                     |
      | set db_password                | falta a origem do valor, com as que existem           |
      | set db_password abc123         | valor por argumento não é aceito                      |
      | generate db_password           | o segredo já existe: pede "--replace"                 |
      | remove nada                    | o segredo não existe                                  |

  Scenario: sem a chave
    Then criar um segredo num ambiente sem chave diz como cadastrar ou gerar uma

  Scenario: chave errada
    Then o command diz que a chave não abre o arquivo, sem mostrar a chave
```

#### AC-015 — Cadastrar, gerar e remover a chave

**Cobre**: US-002, FR-007, NFR-002

```gherkin
@US-002 @FR-007 @NFR-002 @AC-015
Feature: Chave do ambiente

  Scenario: gerar
    When o operador roda "ansible key generate --project infra --env producao --yes"
    Then uma chave aleatória entra no cofre do SetupVibe, e a saída pede uma cópia de segurança

  Scenario: cadastrar a que já existe
    When o operador roda "ansible key set ... --key-stdin"
    Then a chave só é aceita quando abre os arquivos cifrados do ambiente

  Scenario: estado
    Then "ansible key list" diz por ambiente se há chave, se ela abre os arquivos e se já foi exportada, sem mostrá-la

  Scenario: remover
    Then tirar a chave de um ambiente com arquivos cifrados pede o nome do ambiente digitado
```

#### AC-016 — Trocar a chave

**Cobre**: US-002, FR-007, NFR-003

```gherkin
@US-002 @FR-007 @NFR-003 @AC-016
Feature: Troca da chave

  Scenario: troca
    When o operador roda "ansible key rotate --project infra --env producao --confirm-name producao"
    Then todos os arquivos cifrados do ambiente passam para a chave nova, e a antiga deixa de abri-los

  Scenario: cópia antes
    Then os arquivos cifrados com a chave antiga ficam numa cópia, e a saída diz onde

  Scenario: falha no meio
    Given um arquivo falha ao ser recifrado
    Then todos os arquivos e a chave voltam ao estado anterior

  Scenario: variável cifrada na linha
    Then valores com "!vault" no ambiente também são recifrados
```

#### AC-017 — Exportar e importar a chave

**Cobre**: US-002, FR-007, NFR-001, NFR-002

```gherkin
@US-002 @FR-007 @NFR-001 @NFR-002 @AC-017
Feature: Cópia da chave

  Scenario: exportar
    When o operador roda "ansible key export --project infra --env producao --out chave.svkey --passphrase-stdin"
    Then o arquivo sai cifrado pela frase, com permissão só do dono

  Scenario: importar
    When o operador importa o arquivo com a frase certa em outra máquina
    Then o ambiente passa a abrir os segredos

  Scenario: frase errada
    Then a importação é recusada e nada muda

  Scenario: dentro do projeto
    Then exportar para dentro de um repositório Git é recusado sem "--allow-in-repo"
```

#### AC-018 — Leituras pela API

**Cobre**: US-003, FR-008, NFR-002

```gherkin
@US-003 @FR-008 @NFR-002 @AC-018
Feature: Leituras

  Scenario Outline: rota
    When o cliente lê GET /api/v1/ansible/<rota>
    Then a resposta traz a mesma leitura do command, sem nenhum valor de segredo

    Examples:
      | rota                          |
      | projects                      |
      | projects/infra                |
      | projects/infra/inventory      |
      | projects/infra/host           |
      | projects/infra/secrets        |
      | projects/infra/secrets/scan   |
      | projects/infra/keys           |
      | projects/infra/doctor         |

  Scenario: OpenAPI
    Then as rotas e os campos estão em GET /api/v1/openapi.json
```

#### AC-019 — Escritas pela API

**Cobre**: US-003, FR-008, NFR-002, NFR-003

```gherkin
@US-003 @FR-008 @NFR-002 @NFR-003 @AC-019
Feature: Escritas

  Scenario: operações
    When o cliente envia as operações de projeto, máquina, grupo, variável, gerar e remover segredo, ping e fatos
    Then elas entram na fila com plano, andamento e resultado

  Scenario: valor de segredo
    When o cliente envia PUT .../secrets/:name com o valor no corpo e a sessão
    Then o valor vai só para o arquivo cifrado, e nenhuma resposta, registro ou operação o carrega

  Scenario: chave
    Then cadastrar a chave tem rota própria com sessão, e nenhuma rota devolve a chave nem o valor de um segredo
```

#### AC-020 — API: erros

**Cobre**: US-003, FR-008, NFR-001

```gherkin
@US-003 @FR-008 @NFR-001 @AC-020
Feature: Erros

  Scenario Outline: pedido recusado
    When o cliente faz <pedido>
    Then a resposta é <status> com o código <código>

    Examples:
      | pedido                                  | status | código           |
      | uma leitura sem sessão                  | 401    | session_required |
      | um projeto inexistente                  | 404    | not_found        |
      | uma operação com o valor de um segredo  | 400    | invalid_argument |
      | um caminho fora do projeto              | 400    | invalid_argument |

  Scenario: Ansible ausente
    Then a leitura que precisa dele responde com o motivo e o command de instalação
```

#### AC-021 — Leituras no MCP

**Cobre**: US-003, FR-009, NFR-002, NFR-004

```gherkin
@US-003 @FR-009 @NFR-002 @NFR-004 @AC-021
Feature: Ansible pelo MCP

  Scenario: tools
    When o cliente lista as tools numa edição com Ansible
    Then "ansible_projects" e "ansible_action" aparecem, por stdio e por HTTP, com a mesma resposta

  Scenario: recursos
    Then "projects", "project", "inventory", "host", "secrets", "secret_scan", "keys" e "doctor" respondem como os commands

  Scenario: nenhum valor
    Then nenhuma resposta do MCP traz o valor de um segredo nem uma chave, mesmo quando o Ansible os devolve
```

#### AC-022 — MCP: ações com plano por padrão

**Cobre**: US-003, FR-009, NFR-003

```gherkin
@US-003 @FR-009 @NFR-003 @AC-022
Feature: Ações

  Scenario: plano por padrão
    When o cliente chama "ansible_action" para acrescentar uma máquina
    Then o resultado é o plano, e nada muda

  Scenario: execução
    When o cliente chama com dry_run falso e confirm verdadeiro
    Then a máquina entra no inventário

  Scenario: gerar segredo
    When o agente pede para gerar um segredo que falta
    Then o segredo é gravado e a resposta não traz o valor
```

#### AC-023 — MCP: o que não existe e paridade

**Cobre**: US-003, FR-009, NFR-001, NFR-002, NFR-004

```gherkin
@US-003 @FR-009 @NFR-001 @NFR-002 @NFR-004 @AC-023
Feature: Limites

  Scenario: fora do MCP
    Then definir ou mostrar um valor, cadastrar, trocar, exportar, importar ou remover chave, e remover segredo ou projeto são recusados com a indicação da CLI, da TUI ou da web

  Scenario: edição sem Ansible
    Then na edição windows as tools não aparecem

  Scenario: paridade
    Then o teste de paridade tem os commands de "ansible" nas seis edições e nas quatro superfícies
```

#### AC-024 — Web: projetos e máquinas

**Cobre**: US-003, FR-002, FR-003, FR-010, NFR-003

```gherkin
@US-003 @FR-002 @FR-003 @FR-010 @NFR-003 @AC-024
Feature: Projetos na web

  Scenario: lista
    When o operador abre /ansible
    Then os projetos aparecem numa tabela com a coluna ID (o nome), o caminho, os ambientes e o estado das chaves

  Scenario: projeto
    When o operador abre um projeto
    Then as abas Máquinas, Segredos, Chaves e Diagnóstico aparecem, com o ambiente e a aba na URL

  Scenario: editar
    Then acrescentar e editar uma máquina mostram a diferença do arquivo antes de confirmar

  Scenario: testar conexão
    Then Testar conexão mostra o andamento e o resultado por máquina
```

#### AC-025 — Web: segredos

**Cobre**: US-002, US-003, FR-006, FR-010, NFR-002

```gherkin
@US-002 @US-003 @FR-006 @FR-010 @NFR-002 @AC-025
Feature: Segredos na web

  Scenario: lista
    Then cada segredo mostra o escopo, onde é usado e em que ambiente falta, sem valor

  Scenario: criar
    When o operador abre Novo segredo
    Then ele digita num campo escondido ou escolhe gerar, e o valor vai pela rota própria

  Scenario: senhas abertas
    Then a procura mostra os achados com o arquivo e a linha, e Proteger abre o plano

  Scenario: chave ausente
    Then o ambiente sem chave oferece gerar ou cadastrar
```

#### AC-026 — Web: estados e proteções

**Cobre**: US-003, FR-010, NFR-001, NFR-002, NFR-003

```gherkin
@US-003 @FR-010 @NFR-001 @NFR-002 @NFR-003 @AC-026
Feature: Estados

  Scenario: estados
    Then as telas tratam carregando, vazio, erro com tentar de novo, Ansible ausente, pasta que sumiu, chave ausente, chave errada, plano, plano recusado, executando, falha parcial e resultado

  Scenario: chave
    Then trocar e remover a chave pedem o nome do ambiente digitado, e gerar uma chave pede para guardar a cópia

  Scenario: arquivo mudou
    Then a recusa por arquivo alterado por fora oferece ler de novo
```

#### AC-027 — TUI: projetos e máquinas

**Cobre**: US-003, FR-011

```gherkin
@US-003 @FR-011 @AC-027
Feature: Aba Ansible da TUI

  Scenario: aba
    When o operador abre Ansible no menu
    Then a tela mostra os projetos e, no selecionado, os ambientes, os grupos e as máquinas

  Scenario: editar
    Then acrescentar, editar e remover máquina, grupo e variável seguem plano, confirmação e resultado

  Scenario: conexão
    Then testar conexão mostra o andamento e o estado de cada máquina
```

#### AC-028 — TUI: segredos e chaves

**Cobre**: US-002, US-003, FR-011, NFR-002

```gherkin
@US-002 @US-003 @FR-011 @NFR-002 @AC-028
Feature: Segredos na TUI

  Scenario: lista
    Then os segredos aparecem com o escopo, o uso e o que falta, sem valor

  Scenario: valor escondido
    Then criar um segredo usa um campo escondido, e o valor não aparece no quadro nem no registro

  Scenario: chaves
    Then gerar, cadastrar, trocar, exportar e importar a chave têm formulário, e trocar pede o nome digitado
```

#### AC-029 — TUI: teclas, estados e paridade

**Cobre**: US-003, FR-011, NFR-001, NFR-003, NFR-004

```gherkin
@US-003 @FR-011 @NFR-001 @NFR-003 @NFR-004 @AC-029
Feature: Teclas

  Scenario: barra e ajuda
    Then as teclas aparecem na barra de chips e na ajuda, e o mouse espelha o teclado

  Scenario: paridade
    Then os commands têm a tecla da TUI em "shared/parity.ts"

  Scenario: estados
    Then a aba trata Ansible ausente, sem projeto, chave ausente, erro e falha parcial

  Scenario: quadros
    Then projetos, máquinas, segredos e chaves têm quadros em 80x24, 100x30, 120x40 e 200x60
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `ansible project add`, `init`, `list`, `show` e `remove` devem cadastrar uma pasta existente sem mudá-la, criar um projeto novo com ambientes separados, reconhecer o que há em cada um e tirar do cadastro sem apagar arquivos.
- **FR-002**: `ansible inventory show` e `ansible host show` devem ler os ambientes, os grupos, as máquinas e as variáveis efetivas com o arquivo de origem, em inventários YAML, INI e dinâmicos.
- **FR-003**: `ansible host add`, `set` e `remove`, `ansible group add` e `remove` e `ansible var set` e `remove` devem editar os arquivos do projeto, preservando comentários, ordem e formato.
- **FR-004**: `ansible ping`, `ansible facts` e `ansible doctor` devem testar a conexão por máquina, ler os dados das máquinas e diagnosticar o projeto, chamando o Ansible instalado na pasta do projeto.
- **FR-005**: `ansible secret list`, `show`, `set`, `generate` e `remove` devem cuidar de cada segredo por ambiente, grupo ou máquina em arquivos do Ansible Vault, inclusive as senhas de sudo e de SSH.
- **FR-006**: `ansible secret scan` e `protect` devem achar senhas em texto aberto nos arquivos do projeto e movê-las para o cofre do ambiente.
- **FR-007**: `ansible key list`, `set`, `generate`, `rotate`, `export`, `import` e `remove` devem cuidar da chave de cada ambiente no cofre do SetupVibe e entregá-la ao Ansible por um programa cliente.
- **FR-008**: A API do serviço deve ler os projetos, o inventário, os segredos sem valor, a procura, as chaves sem valor e o diagnóstico, aceitar as escritas como operações, receber valor de segredo e chave só em rotas próprias com sessão, e descrever tudo no OpenAPI.
- **FR-009**: O MCP deve registrar `ansible_projects` (leitura) e `ansible_action` (projeto, máquina, grupo, variável, gerar e proteger segredo, ping e fatos, com plano por padrão e confirmação), por stdio e HTTP.
- **FR-010**: A web deve ter o módulo Ansible, com a lista de projetos e a página do projeto com máquinas, segredos, chaves e diagnóstico.
- **FR-011**: A TUI deve ter a aba Ansible com os mesmos dados e ações, cada ação com plano, confirmação, progresso e resultado.

#### Não funcionais

- **NFR-001**: erro com causa legível e a solução, e nenhum arquivo alterado, quando o projeto, o ambiente, a máquina, o segredo ou um valor não existe ou é inválido, falta a chave ou falta o Ansible.
- **NFR-002**: o valor de um segredo e a chave de um ambiente nunca aparecem em argumento, em variável de ambiente do processo, em corpo de operação, em registro, em resposta da API nem no MCP; a saída do Ansible passa pela máscara; só a CLI, com `--reveal` e num terminal, mostra um valor.
- **NFR-003**: toda escrita tem plano com a diferença, é atômica, confere se o arquivo mudou por fora e volta ao estado anterior se falhar; trocar e remover chave pedem o nome digitado.
- **NFR-004**: paridade: o teste de paridade cobre os commands de `ansible` nas edições remote, macos, wsl, omarchy, linux e server e nas quatro superfícies.

#### Erros e casos-limite

- Ambiente: cada pasta ou arquivo sob `inventory/` (ou `inventories/`) é um
  ambiente; um projeto com um inventário só tem o ambiente `default`; o
  `inventory` do `ansible.cfg` vale quando existe.
- Pasta do projeto que sumiu: o cadastro continua, com o aviso, e pode ser
  apontado para outro lugar.
- Caminhos: tudo que é lido ou escrito fica dentro da pasta real do projeto;
  um link para fora é recusado.
- Edição: preserva comentários, ordem, aspas e formato; o arquivo só é
  gravado depois de uma conferência com o `ansible-inventory`; escrita
  atômica, com as permissões do arquivo.
- Segredo com valor de várias linhas, como uma chave privada: aceito pela
  entrada padrão, sem perder a quebra final.
- Projeto com um arquivo cifrado inteiro em vez de `vault.yml`, ou com
  `!vault` na linha: lido e trocado onde está, sem mudar a organização.
- Projeto cifrado sem nome de ambiente (formato 1.1): a chave do ambiente é
  tentada; a escrita mantém o formato até a troca da chave.
- Nome que o Ansible espera (`ansible_become_password`, `ansible_password`):
  gravado como referência ao segredo, no escopo certo.
- Troca da chave interrompida: cópia antes, e volta completa na falha.
- Perda da chave: sem ela os segredos não abrem; gerar e trocar pedem uma
  cópia, e o diagnóstico lembra enquanto não houver exportação.
- Programa cliente da chave: um arquivo só do dono, na pasta de dados do
  SetupVibe, que chama o próprio binário; ele não entrega a chave a um
  terminal nem a um ambiente que não está cadastrado.
- Servidor SSH que mudou de identidade: nunca aceito sozinho.
- Serviço rodando como outro usuário: as ações usam o dono da pasta; se não
  der, o erro explica.
- Ansible antigo ou novo demais: o diagnóstico diz a faixa testada.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Não se aplica: um subagente de código por lote, com revisão do orquestrador.

#### Contexto existente

O cadastro de conexões do Proxmox (spec 0090) é o modelo do cadastro de
projetos; o cofre `credentials.json` guarda a chave de cada ambiente; as
rotas de senha da spec 0100 são o modelo das rotas de segredo; o registro de
operações dá fila, andamento e auditoria.

#### Arquitetura e módulos

- `shared/ansible/projects.ts`: cadastro, reconhecimento e criação.
- `shared/ansible/files.ts`: leitura e escrita segura dentro do projeto, com
  diferença, conferência de mudança por fora e cópia.
- `shared/ansible/inventory.ts`: leitura com máscara e edição em YAML e INI.
- `shared/ansible/run.ts`: o processo do Ansible, o cliente da chave e a
  máscara da saída. `connect.ts`: conexão, fatos e diagnóstico.
- `shared/ansible/secrets.ts` e `scan.ts`: segredos e procura.
- `shared/ansible/keys.ts`: chaves por ambiente.
- `shared/commands/ansible.ts`: os commands.

#### Migrations

`migrations/service/0008_ansible_projects.ts`, aditiva, registrada em
`SERVICE_MIGRATIONS`.

#### Models

Sem ORM: funções de acesso em `projects.ts`.

#### Controllers e casos de uso

Leituras em `GET /api/v1/ansible/...`; escritas sem segredo como operações
em `POST /api/v1/operations`; valor de segredo e chave em rotas próprias com
sessão, que não gravam o corpo.

#### Views e experiência

Web: `web/src/modules/ansible/`, com a lista de projetos e a página do
projeto em abas. TUI: `shared/tui/ansible.ts`.

#### Queries e repositórios

Nenhuma consulta nova ao `service.db`.

#### Jobs e processamento assíncrono

Teste de conexão, fatos e troca de chave rodam como operações, com andamento
por máquina ou por arquivo.

#### Estrutura de arquivos

```text
migrations/service/0008_ansible_projects.ts
shared/ansible/{projects,files,inventory,run,connect,secrets,scan,keys}.ts
shared/commands/ansible.ts
shared/service/api/routes/ansible.ts
shared/service/api/{operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/ansible.ts
shared/tests/ansible-*.test.ts, shared/tests/tui-ansible.test.ts
web/src/modules/ansible/
web/tests/modules/ansible.test.tsx
```

### 9. Modelo de dados

#### Entidades

`ansible_projects`: nome (chave), caminho real, data do cadastro e data da
última leitura. As máquinas, as variáveis e os segredos vivem nos arquivos
do projeto. A chave de cada ambiente vive no cofre, com um nome derivado do
projeto e do ambiente; a tabela não guarda segredo. A data da última
exportação de cada chave fica junto do projeto.

#### Estados e transições

Um ambiente está sem chave, com chave que abre os arquivos ou com chave que
não abre. Uma escrita passa por plano, confirmação, conferência e resultado.

#### Migração e retenção

Migração aditiva. Tirar um projeto do cadastro remove a linha e pergunta
sobre as chaves dele, que não são apagadas sem pedido.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: o módulo Ansible na web e a aba Ansible na TUI.

#### Stack e convenções de interface

As da web atual (React 19, Tailwind 4, componentes de `web/src/components`)
e da TUI (`TUI.md`, tokens de tema).

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/ansible` | lista de projetos, cadastrar e criar |
| `/ansible/:project` | página do projeto, com o ambiente e as abas Máquinas, Segredos, Chaves e Diagnóstico |
| Aba Ansible (TUI) | os mesmos dados e ações |

#### Fluxo de informação e navegação

`/ansible` → projeto → ambiente → Máquinas → Nova máquina → diferença do
arquivo → confirmação → a lista mostra a máquina. Projeto → Segredos → Novo
segredo → digitar ou gerar → resultado sem valor. Segredos → Procurar senhas
abertas → achado → Proteger → plano → confirmação. Projeto → Chaves → Gerar
→ guardar a cópia. Na TUI: menu → Ansible → projeto → parte → ação → plano →
confirmação → resultado.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Ansible — **Destino**:
  `/ansible`, nas edições remote, macos, wsl, omarchy, linux e server.
- **Menu**: abas da página do projeto — **Rótulo**: Máquinas, Segredos,
  Chaves e Diagnóstico — **Destino**: a aba, com o ambiente na URL.
- **Menu**: Home e abas da TUI — **Rótulo**: Ansible — **Destino**: aba
  Ansible.

#### Formulários e ações

- Projeto: a pasta e o nome; ou criar, com a pasta e os ambientes.
- Máquina: nome, endereço, usuário, porta e grupos. Grupo: nome e grupo pai.
  Variável: nome, valor e escopo; nome que parece segredo leva ao formulário
  de segredo.
- Segredo: nome, escopo (ambiente, grupo ou máquina), uso (geral, sudo ou
  SSH) e a origem: digitar num campo escondido ou gerar com o tamanho.
- Chave: gerar, cadastrar a existente, exportar com frase, importar, trocar
  e remover, as duas últimas com o nome do ambiente digitado.
- Toda escrita mostra a diferença do arquivo antes de confirmar; no cofre, a
  diferença mostra só os nomes.

#### Composição e disposição

A página do projeto tem o `PageHeader` com o caminho e o seletor de
ambiente, e as abas. Máquinas: os grupos em árvore à esquerda e a tabela das
máquinas em largura total. Segredos: um resumo (quantos, quantos faltam,
senhas abertas achadas) e a tabela. Chaves: um cartão por ambiente com o
estado e as ações. Diagnóstico: a lista de conferências com a solução. Em
390 px, a árvore vira um seletor e as tabelas viram cartões.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (`DataGrid`, diálogo, aviso,
`RegionState`, campos) e os padrões do módulo Proxmox (`usePlannedForm`, o
campo de nome digitado, `Meta`). Componente novo ganha story.

#### Estados e acessibilidade

Carregando, vazio (sem projeto, sem máquina, sem segredo), erro com tentar
de novo, Ansible ausente com o command de instalação, pasta que sumiu, chave
ausente, chave errada, plano, plano recusado, arquivo mudado por fora,
executando com andamento por máquina, falha parcial e resultado. Estado com
símbolo, cor e palavra. Campo de valor é do tipo escondido, sem
preenchimento automático e com rótulo próprio. A árvore, as abas e as
tabelas funcionam por teclado, e o resultado de uma ação é anunciado.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar, apagar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID na página `/ansible` — Tarefa: T039
- **consultar**: a linha inteira do projeto é link por mouse e teclado para a página dele — Tarefa: T039
- **criar**: ação de criação que abre o formulário de projeto ou de máquina — Tarefa: T040
- **editar**: ação de edição que abre o formulário com o valor atual e a diferença do arquivo — Tarefa: T040
- **apagar**: ação independente de apagar, com a consequência dita e a confirmação — Tarefa: T040

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre em cada tarefa de interface e no Delivery Gate:
  bordas, espaçamentos, margens, padding e tipografia nos temas `terminal`,
  `night` e `day`, nas larguras 1440, 1024 e 390 da web (Storybook e
  mockup) e nos tamanhos de referência da TUI, com os quadros versionados.
- Registre método, viewport, estados, achados e ajustes na tarefa.

#### APIs expostas

Seção 7, FR-008 e FR-009.

#### APIs externas utilizadas

Nenhuma API de rede: os programas do Ansible instalado na máquina.

#### Documentação das APIs consultadas

Documentação pública do Ansible, citada na seção 2.

#### Eventos e outros contratos

Nenhum evento novo. As operações usam o registro de operações existente.

### 11. Estratégia TDD

Um teste RED por cenário, com o marcador `SPECSFY: AC-NNN`, antes do
código. O processo do Ansible é injetado: os testes usam um executor falso
que registra os argumentos, a entrada e o ambiente e devolve saídas
gravadas do Ansible real. Um ensaio fora da suíte usa o Ansible instalado e
uma máquina descartável.

#### Evidência RED-GREEN-REFACTOR

Cada lote registra no relatório o RED observado e o GREEN de cada cenário.

Ensaio do orquestrador em 28/12/2026, com ansible-core 2.19.4 e um contêiner Debian 13 por SSH: projeto, grupo, máquina, `ping`, `facts`, chave, senha do sudo, segredo gerado, `ansible-playbook` com `become` pelo cliente da chave e troca da chave, seguida de novo `ping` e playbook. O valor da senha não apareceu em nenhuma saída nem arquivo. O MCP simulou por padrão e recusou conectar sem `confirm`.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003 | Unidade | `shared/tests/ansible-projects.test.ts` | Passed: `bun test shared/tests/ansible-projects.test.ts` com 17 casos e 0 falhas; suíte completa com 5412 passando e 0 falhas em 28/12/2026 |
| FR-002 | AC-004, AC-005, AC-024 | Unidade | `shared/tests/ansible-inventory.test.ts` | Passed: `bun test shared/tests/ansible-inventory.test.ts` com 24 casos e 0 falhas; suíte completa com 5412 passando e 0 falhas em 28/12/2026 |
| FR-003 | AC-006, AC-007, AC-024 | Unidade | `shared/tests/ansible-inventory.test.ts` | Passed: `bun test shared/tests/ansible-inventory.test.ts` com 24 casos e 0 falhas; suíte completa com 5412 passando e 0 falhas em 28/12/2026 |
| FR-004 | AC-008, AC-009, AC-010 | Unidade | `shared/tests/ansible-connect.test.ts` | Passed: `bun test shared/tests/ansible-connect.test.ts` com 18 casos e 0 falhas; suíte completa com 5412 passando e 0 falhas em 28/12/2026 |
| FR-005 | AC-011, AC-012, AC-014 | Unidade | `shared/tests/ansible-secrets.test.ts` | Passed: `bun test shared/tests/ansible-secrets.test.ts` com 21 casos e 0 falhas; suíte completa com 5412 passando e 0 falhas em 28/12/2026 |
| FR-006 | AC-013, AC-014, AC-025 | Unidade | `shared/tests/ansible-secrets.test.ts` | Passed: `bun test shared/tests/ansible-secrets.test.ts` com 21 casos e 0 falhas; suíte completa com 5412 passando e 0 falhas em 28/12/2026 |
| FR-007 | AC-015, AC-016, AC-017 | Unidade | `shared/tests/ansible-keys.test.ts` | Passed: `bun test shared/tests/ansible-keys.test.ts` com 16 casos e 0 falhas; suíte completa com 5412 passando e 0 falhas em 28/12/2026 |
| FR-008 | AC-018, AC-019, AC-020 | Integração | `shared/tests/ansible-api.test.ts` | Passed: `bun test shared/tests/ansible-api.test.ts` com 13 casos e 0 falhas; suíte completa com 5412 passando e 0 falhas em 28/12/2026 |
| FR-009 | AC-021, AC-022, AC-023 | Integração | `shared/tests/ansible-mcp.test.ts` | Passed: `bun test shared/tests/ansible-mcp.test.ts` com 14 casos e 0 falhas; suíte completa com 5412 passando e 0 falhas em 28/12/2026 |
| FR-010 | AC-024, AC-025, AC-026 | Componente | `web/tests/modules/ansible.test.tsx` | Passed: `bun test web/tests/modules/ansible.test.tsx` com 26 casos e 0 falhas; suíte completa com 5412 passando e 0 falhas em 28/12/2026 |
| FR-011 | AC-027, AC-028, AC-029 | Componente | `shared/tests/tui-ansible.test.ts` | Passed: `bun test shared/tests/tui-ansible.test.ts` com 50 casos e 0 falhas; suíte completa com 5412 passando e 0 falhas em 28/12/2026 |
| NFR-001 | AC-003, AC-007, AC-009, AC-014, AC-017, AC-020, AC-023, AC-026, AC-029 | Unidade | `shared/tests/ansible-projects.test.ts` | Passed: `bun test shared/tests/ansible-projects.test.ts` com 17 casos e 0 falhas; suíte completa com 5412 passando e 0 falhas em 28/12/2026 |
| NFR-002 | AC-005, AC-010, AC-011, AC-012, AC-014, AC-015, AC-017, AC-018, AC-019, AC-021, AC-023, AC-025, AC-026, AC-028 | Unidade | `shared/tests/ansible-inventory.test.ts` | Passed: `bun test shared/tests/ansible-inventory.test.ts` com 24 casos e 0 falhas; suíte completa com 5412 passando e 0 falhas em 28/12/2026 |
| NFR-003 | AC-002, AC-006, AC-007, AC-016, AC-019, AC-022, AC-024, AC-026, AC-029 | Unidade | `shared/tests/ansible-projects.test.ts` | Passed: `bun test shared/tests/ansible-projects.test.ts` com 17 casos e 0 falhas; suíte completa com 5412 passando e 0 falhas em 28/12/2026 |
| NFR-004 | AC-021, AC-023, AC-029 | Integração | `shared/tests/ansible-mcp.test.ts` | Passed: `bun test shared/tests/ansible-mcp.test.ts` com 14 casos e 0 falhas; suíte completa com 5412 passando e 0 falhas em 28/12/2026 |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/ansible-projects.test.ts shared/tests/ansible-inventory.test.ts shared/tests/ansible-connect.test.ts shared/tests/ansible-secrets.test.ts shared/tests/ansible-keys.test.ts shared/tests/ansible-api.test.ts shared/tests/ansible-mcp.test.ts web/tests/modules/ansible.test.tsx shared/tests/tui-ansible.test.ts < /dev/null)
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

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (cadastrar e listar projetos) em `shared/tests/ansible-projects.test.ts`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-projects.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (criar um projeto novo) em `shared/tests/ansible-projects.test.ts`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-projects.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (projetos: pedidos recusados) em `shared/tests/ansible-projects.test.ts`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-projects.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-001] Escrever o teste RED de AC-004 (ver máquinas, grupos e variáveis) em `shared/tests/ansible-inventory.test.ts`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-001, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-inventory.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-001] Escrever o teste RED de AC-005 (o inventário nunca mostra um segredo) em `shared/tests/ansible-inventory.test.ts`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-001, US-002, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-inventory.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-001] Escrever o teste RED de AC-006 (editar máquinas, grupos e variáveis) em `shared/tests/ansible-inventory.test.ts`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-001, FR-003, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-inventory.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-001] Escrever o teste RED de AC-007 (inventário: pedidos recusados) em `shared/tests/ansible-inventory.test.ts`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-001, FR-003, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-inventory.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-001] Escrever o teste RED de AC-008 (testar a conexão) em `shared/tests/ansible-connect.test.ts`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-001, FR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-connect.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-001] Escrever o teste RED de AC-009 (dados das máquinas e diagnóstico) em `shared/tests/ansible-connect.test.ts`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-001, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-connect.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-001] Escrever o teste RED de AC-010 (execução do ansible sem vazamento) em `shared/tests/ansible-connect.test.ts`, com o marcador `SPECSFY: AC-010` — Refs: AC-010, US-001, US-002, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-connect.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-002] Escrever o teste RED de AC-011 (criar, trocar e gerar segredos) em `shared/tests/ansible-secrets.test.ts`, com o marcador `SPECSFY: AC-011` — Refs: AC-011, US-002, FR-005, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-secrets.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-002] Escrever o teste RED de AC-012 (listar, ver e remover segredos) em `shared/tests/ansible-secrets.test.ts`, com o marcador `SPECSFY: AC-012` — Refs: AC-012, US-002, FR-005, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-secrets.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-002] Escrever o teste RED de AC-013 (achar e cifrar senhas abertas) em `shared/tests/ansible-secrets.test.ts`, com o marcador `SPECSFY: AC-013` — Refs: AC-013, US-002, FR-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-secrets.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-002] Escrever o teste RED de AC-014 (segredos: pedidos recusados) em `shared/tests/ansible-secrets.test.ts`, com o marcador `SPECSFY: AC-014` — Refs: AC-014, US-002, FR-005, FR-006, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-secrets.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T015 [TEST] [TDD] [US-002] Escrever o teste RED de AC-015 (cadastrar, gerar e remover a chave) em `shared/tests/ansible-keys.test.ts`, com o marcador `SPECSFY: AC-015` — Refs: AC-015, US-002, FR-007, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-keys.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [TEST] [TDD] [US-002] Escrever o teste RED de AC-016 (trocar a chave) em `shared/tests/ansible-keys.test.ts`, com o marcador `SPECSFY: AC-016` — Refs: AC-016, US-002, FR-007, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-keys.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T017 [TEST] [TDD] [US-002] Escrever o teste RED de AC-017 (exportar e importar a chave) em `shared/tests/ansible-keys.test.ts`, com o marcador `SPECSFY: AC-017` — Refs: AC-017, US-002, FR-007, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-keys.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [TEST] [TDD] [US-003] Escrever o teste RED de AC-018 (leituras pela api) em `shared/tests/ansible-api.test.ts`, com o marcador `SPECSFY: AC-018` — Refs: AC-018, US-003, FR-008, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [TEST] [TDD] [US-003] Escrever o teste RED de AC-019 (escritas pela api) em `shared/tests/ansible-api.test.ts`, com o marcador `SPECSFY: AC-019` — Refs: AC-019, US-003, FR-008, NFR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T020 [TEST] [TDD] [US-003] Escrever o teste RED de AC-020 (api: erros) em `shared/tests/ansible-api.test.ts`, com o marcador `SPECSFY: AC-020` — Refs: AC-020, US-003, FR-008, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T021 [TEST] [TDD] [US-003] Escrever o teste RED de AC-021 (leituras no mcp) em `shared/tests/ansible-mcp.test.ts`, com o marcador `SPECSFY: AC-021` — Refs: AC-021, US-003, FR-009, NFR-002, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T022 [TEST] [TDD] [US-003] Escrever o teste RED de AC-022 (mcp: ações com plano por padrão) em `shared/tests/ansible-mcp.test.ts`, com o marcador `SPECSFY: AC-022` — Refs: AC-022, US-003, FR-009, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T023 [TEST] [TDD] [US-003] Escrever o teste RED de AC-023 (mcp: o que não existe e paridade) em `shared/tests/ansible-mcp.test.ts`, com o marcador `SPECSFY: AC-023` — Refs: AC-023, US-003, FR-009, NFR-001, NFR-002, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T024 [TEST] [TDD] [US-003] Escrever o teste RED de AC-024 (web: projetos e máquinas) em `web/tests/modules/ansible.test.tsx`, com o marcador `SPECSFY: AC-024` — Refs: AC-024, US-003, FR-002, FR-003, FR-010, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/ansible.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T025 [TEST] [TDD] [US-002] Escrever o teste RED de AC-025 (web: segredos) em `web/tests/modules/ansible.test.tsx`, com o marcador `SPECSFY: AC-025` — Refs: AC-025, US-002, US-003, FR-006, FR-010, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/ansible.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T026 [TEST] [TDD] [US-003] Escrever o teste RED de AC-026 (web: estados e proteções) em `web/tests/modules/ansible.test.tsx`, com o marcador `SPECSFY: AC-026` — Refs: AC-026, US-003, FR-010, NFR-001, NFR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/ansible.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T027 [TEST] [TDD] [US-003] Escrever o teste RED de AC-027 (tui: projetos e máquinas) em `shared/tests/tui-ansible.test.ts`, com o marcador `SPECSFY: AC-027` — Refs: AC-027, US-003, FR-011 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-ansible.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T028 [TEST] [TDD] [US-002] Escrever o teste RED de AC-028 (tui: segredos e chaves) em `shared/tests/tui-ansible.test.ts`, com o marcador `SPECSFY: AC-028` — Refs: AC-028, US-002, US-003, FR-011, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-ansible.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T029 [TEST] [TDD] [US-003] Escrever o teste RED de AC-029 (tui: teclas, estados e paridade) em `shared/tests/tui-ansible.test.ts`, com o marcador `SPECSFY: AC-029` — Refs: AC-029, US-003, FR-011, NFR-001, NFR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-ansible.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código, por história

- [x] T030 [CODE] [US-001] [MIGRATION] Criar a migração `migrations/service/0008_ansible_projects.ts` e registrá-la em `migrations/service/index.ts`, aplicando no banco de teste com a consulta de estado — Refs: AC-001, AC-002, AC-003, US-001, FR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-projects.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T030","refs":["AC-001","AC-002","AC-003","US-001","FR-001"],"files":["migrations/service/0008_ansible_projects.ts","migrations/service/index.ts"],"commands":[{"run":"bun test shared/tests/ansible-projects.test.ts shared/tests/ansible-inventory.test.ts shared/tests/ansible-connect.test.ts","exit":0},{"run":"bun test shared/tests/service-db.test.ts","exit":0},{"run":"SETUPVIBE_HOME=~/.cache/tmp/sv109-migr/dados dist/setupvibe linux service status --json","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T031 [CODE] [US-001] Implementar o cadastro, o reconhecimento e a criação de projetos em `shared/ansible/projects.ts` — Refs: AC-001, AC-002, AC-003, AC-006, AC-007, AC-009, AC-014, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, AC-024, AC-026, AC-029, US-001, FR-001, NFR-001, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-projects.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T031","refs":["AC-001","AC-002","AC-003","AC-006","AC-007","AC-009","AC-014","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","AC-024","AC-026","AC-029","US-001","FR-001","NFR-001","NFR-003"],"files":["shared/ansible/projects.ts"],"commands":[{"run":"bun test shared/tests/ansible-projects.test.ts shared/tests/ansible-inventory.test.ts shared/tests/ansible-connect.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T032 [CODE] [US-001] Implementar a leitura com a máscara e a edição do inventário, com comentários preservados, em `shared/ansible/inventory.ts` e `shared/ansible/files.ts` — Refs: AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-009, AC-010, AC-011, AC-012, AC-014, AC-015, AC-016, AC-017, AC-018, AC-019, AC-020, AC-021, AC-022, AC-023, AC-024, AC-025, AC-026, AC-028, AC-029, US-001, FR-002, FR-003, NFR-001, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-inventory.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T032","refs":["AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-009","AC-010","AC-011","AC-012","AC-014","AC-015","AC-016","AC-017","AC-018","AC-019","AC-020","AC-021","AC-022","AC-023","AC-024","AC-025","AC-026","AC-028","AC-029","US-001","FR-002","FR-003","NFR-001","NFR-002","NFR-003"],"files":["shared/ansible/inventory.ts","shared/ansible/files.ts"],"commands":[{"run":"bun test shared/tests/ansible-projects.test.ts shared/tests/ansible-inventory.test.ts shared/tests/ansible-connect.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T033 [CODE] [US-001] Implementar a chamada do Ansible com o cliente da chave, a máscara da saída, o teste de conexão, os fatos e o diagnóstico em `shared/ansible/run.ts` e `shared/ansible/connect.ts` — Refs: AC-003, AC-005, AC-007, AC-008, AC-009, AC-010, AC-011, AC-012, AC-014, AC-015, AC-017, AC-018, AC-019, AC-020, AC-021, AC-023, AC-025, AC-026, AC-028, AC-029, US-001, FR-004, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-connect.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T033","refs":["AC-003","AC-005","AC-007","AC-008","AC-009","AC-010","AC-011","AC-012","AC-014","AC-015","AC-017","AC-018","AC-019","AC-020","AC-021","AC-023","AC-025","AC-026","AC-028","AC-029","US-001","FR-004","NFR-001","NFR-002"],"files":["shared/ansible/run.ts","shared/ansible/connect.ts"],"commands":[{"run":"bun test shared/tests/ansible-projects.test.ts shared/tests/ansible-inventory.test.ts shared/tests/ansible-connect.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T034 [CODE] [US-002] Implementar os segredos, a procura e a proteção de senhas abertas em `shared/ansible/secrets.ts` e `shared/ansible/scan.ts` — Refs: AC-003, AC-005, AC-007, AC-009, AC-010, AC-011, AC-012, AC-013, AC-014, AC-015, AC-017, AC-018, AC-019, AC-020, AC-021, AC-023, AC-025, AC-026, AC-028, AC-029, US-002, FR-005, FR-006, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-secrets.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T034","refs":["AC-003","AC-005","AC-007","AC-009","AC-010","AC-011","AC-012","AC-013","AC-014","AC-015","AC-017","AC-018","AC-019","AC-020","AC-021","AC-023","AC-025","AC-026","AC-028","AC-029","US-002","FR-005","FR-006","NFR-001","NFR-002"],"files":["shared/ansible/secrets.ts","shared/ansible/scan.ts"],"commands":[{"run":"bun test shared/tests/ansible-secrets.test.ts shared/tests/ansible-keys.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T035 [CODE] [US-002] Implementar a chave de cada ambiente, com troca, cópia, exportação e importação, em `shared/ansible/keys.ts` — Refs: AC-002, AC-003, AC-005, AC-006, AC-007, AC-009, AC-010, AC-011, AC-012, AC-014, AC-015, AC-016, AC-017, AC-018, AC-019, AC-020, AC-021, AC-022, AC-023, AC-024, AC-025, AC-026, AC-028, AC-029, US-002, FR-007, NFR-001, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-keys.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T035","refs":["AC-002","AC-003","AC-005","AC-006","AC-007","AC-009","AC-010","AC-011","AC-012","AC-014","AC-015","AC-016","AC-017","AC-018","AC-019","AC-020","AC-021","AC-022","AC-023","AC-024","AC-025","AC-026","AC-028","AC-029","US-002","FR-007","NFR-001","NFR-002","NFR-003"],"files":["shared/ansible/keys.ts"],"commands":[{"run":"bun test shared/tests/ansible-secrets.test.ts shared/tests/ansible-keys.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T036 [CODE] [US-002] Registrar os commands de `ansible` em `shared/commands/ansible.ts` e a capacidade nas seis edições em `shared/core/app/edition.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-012, AC-013, AC-014, AC-015, AC-016, AC-017, AC-024, AC-025, US-002, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-secrets.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T036","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-012","AC-013","AC-014","AC-015","AC-016","AC-017","AC-024","AC-025","US-002","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007"],"files":["shared/commands/ansible.ts","shared/core/app/edition.ts"],"commands":[{"run":"bun test shared/tests/ansible-secrets.test.ts shared/tests/ansible-keys.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T037 [CODE] [US-003] Expor as rotas em `shared/service/api/routes/ansible.ts`, as operações em `shared/service/api/operations/catalog.ts` e a descrição em `shared/service/api/openapi.ts` — Refs: AC-002, AC-003, AC-005, AC-006, AC-007, AC-009, AC-010, AC-011, AC-012, AC-014, AC-015, AC-016, AC-017, AC-018, AC-019, AC-020, AC-021, AC-022, AC-023, AC-024, AC-025, AC-026, AC-028, AC-029, US-003, FR-008, NFR-001, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T037","refs":["AC-002","AC-003","AC-005","AC-006","AC-007","AC-009","AC-010","AC-011","AC-012","AC-014","AC-015","AC-016","AC-017","AC-018","AC-019","AC-020","AC-021","AC-022","AC-023","AC-024","AC-025","AC-026","AC-028","AC-029","US-003","FR-008","NFR-001","NFR-002","NFR-003"],"files":["shared/service/api/routes/ansible.ts","shared/service/api/operations/catalog.ts","shared/service/api/openapi.ts"],"commands":[{"run":"bun test shared/tests/ansible-api.test.ts shared/tests/ansible-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T038 [CODE] [US-003] Registrar as tools `ansible_projects` e `ansible_action` em `shared/mcp/tools.ts` e os commands em `shared/parity.ts` — Refs: AC-002, AC-005, AC-006, AC-007, AC-010, AC-011, AC-012, AC-014, AC-015, AC-016, AC-017, AC-018, AC-019, AC-021, AC-022, AC-023, AC-024, AC-025, AC-026, AC-028, AC-029, US-003, FR-009, NFR-002, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T038","refs":["AC-002","AC-005","AC-006","AC-007","AC-010","AC-011","AC-012","AC-014","AC-015","AC-016","AC-017","AC-018","AC-019","AC-021","AC-022","AC-023","AC-024","AC-025","AC-026","AC-028","AC-029","US-003","FR-009","NFR-002","NFR-003","NFR-004"],"files":["shared/mcp/tools.ts","shared/parity.ts"],"commands":[{"run":"bun test shared/tests/ansible-api.test.ts shared/tests/ansible-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T039 [CODE] [US-003] Implementar a página de projetos em `web/src/modules/ansible/AnsiblePage.tsx`, com a listagem em `DataGrid` em largura total com a coluna ID e a linha inteira como link que abre a tela de detalhe do projeto em `web/src/modules/ansible/ProjectPage.tsx`, com story e os dados em `mockup/data/ansible.ts` — Refs: AC-003, AC-007, AC-009, AC-014, AC-017, AC-020, AC-023, AC-024, AC-025, AC-026, AC-029, US-003, FR-010, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/ansible.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T039","refs":["AC-003","AC-007","AC-009","AC-014","AC-017","AC-020","AC-023","AC-024","AC-025","AC-026","AC-029","US-003","FR-010","NFR-001"],"files":["web/src/modules/ansible/AnsiblePage.tsx","web/src/modules/ansible/ProjectPage.tsx","mockup/data/ansible.ts"],"commands":[{"run":"bun test web/tests/modules/ansible.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T040 [CODE] [US-003] Implementar os formulários de criar e de editar projeto, máquina, grupo e variável, com a diferença do arquivo, em `web/src/modules/ansible/ProjectDialog.tsx`, `HostDialog.tsx` e `VarDialog.tsx`, e a ação independente de apagar em `RemoveDialog.tsx`, com story — Refs: AC-002, AC-003, AC-006, AC-007, AC-009, AC-014, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, AC-024, AC-025, AC-026, AC-029, US-003, FR-010, NFR-001, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/ansible.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T040","refs":["AC-002","AC-003","AC-006","AC-007","AC-009","AC-014","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","AC-024","AC-025","AC-026","AC-029","US-003","FR-010","NFR-001","NFR-003"],"files":["web/src/modules/ansible/ProjectDialog.tsx"],"commands":[{"run":"bun test web/tests/modules/ansible.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T041 [CODE] [US-002] Implementar as abas de segredos, chaves e diagnóstico em `web/src/modules/ansible/SecretsTab.tsx`, `SecretDialog.tsx`, `KeysTab.tsx` e `DoctorTab.tsx`, com story, a leitura em `web/src/lib/api.ts` e os textos em `web/src/modules/ansible/messages.ts` — Refs: AC-002, AC-003, AC-005, AC-006, AC-007, AC-009, AC-010, AC-011, AC-012, AC-014, AC-015, AC-016, AC-017, AC-018, AC-019, AC-020, AC-021, AC-022, AC-023, AC-024, AC-025, AC-026, AC-028, AC-029, US-002, FR-010, NFR-001, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/ansible.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T041","refs":["AC-002","AC-003","AC-005","AC-006","AC-007","AC-009","AC-010","AC-011","AC-012","AC-014","AC-015","AC-016","AC-017","AC-018","AC-019","AC-020","AC-021","AC-022","AC-023","AC-024","AC-025","AC-026","AC-028","AC-029","US-002","FR-010","NFR-001","NFR-002","NFR-003"],"files":["web/src/modules/ansible/SecretsTab.tsx","web/src/lib/api.ts","web/src/modules/ansible/messages.ts"],"commands":[{"run":"bun test web/tests/modules/ansible.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T042 [CODE] [US-003] Implementar a aba Ansible da TUI em `shared/tui/ansible.ts`, com os formulários, os textos em `shared/tui/i18n.ts` e os quadros de referência — Refs: AC-002, AC-003, AC-005, AC-006, AC-007, AC-009, AC-010, AC-011, AC-012, AC-014, AC-015, AC-016, AC-017, AC-018, AC-019, AC-020, AC-021, AC-022, AC-023, AC-024, AC-025, AC-026, AC-027, AC-028, AC-029, US-003, FR-011, NFR-001, NFR-002, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-ansible.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T042","refs":["AC-002","AC-003","AC-005","AC-006","AC-007","AC-009","AC-010","AC-011","AC-012","AC-014","AC-015","AC-016","AC-017","AC-018","AC-019","AC-020","AC-021","AC-022","AC-023","AC-024","AC-025","AC-026","AC-027","AC-028","AC-029","US-003","FR-011","NFR-001","NFR-002","NFR-003","NFR-004"],"files":["shared/tui/ansible.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test shared/tests/tui-ansible.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

#### Fase 3 — Documentação e regressão

- [x] T043 [DOC] [US-003] Documentar os commands, as tools, as telas e o cuidado com a chave nos manuais das seis edições em português e inglês, a partir de `linux/docs/cli.md`, com `docs/comandos.md` e a página nova `docs/conceitos/ansible.md` — Refs: AC-018, AC-019, AC-020, AC-021, AC-022, AC-023, US-003, FR-008, FR-009 — Depends: T030, T031, T032, T033, T034, T035, T036, T037, T038, T039, T040, T041, T042
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T043","refs":["AC-018","AC-019","AC-020","AC-021","AC-022","AC-023","US-003","FR-008","FR-009"],"files":["linux/docs/cli.md","docs/comandos.md","docs/conceitos/ansible.md"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T044 [TEST] [US-003] Rodar `bun run validate`, `bun run coverage`, `bun run docs:coverage` e o ensaio com o Ansible real contra uma máquina descartável pelo orquestrador, com a regressão de paridade em `shared/tests/ansible-mcp.test.ts`, e registrar a evidência na seção 12 — Refs: AC-021, AC-023, AC-029, US-003, NFR-004 — Depends: T043
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run validate`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

### 15. Ordem de execução

Um lote por vez, com o Claude Opus 5.6 em esforço médio:

1. Lote 1 (projetos, inventário e conexão na CLI): T001 a T010 e T030 a T033.
2. Lote 2 (segredos e chaves na CLI): T011 a T017 e T034 a T036.
3. Lote 3 (API e MCP): T018 a T023, T037 e T038.
4. Lote 4 (web, mockup e Storybook): T024 a T026 e T039 a T041.
5. Lote 5 (TUI): T027 a T029 e T042.
6. Lote 6 (manuais): T043.

T044 fica com o orquestrador, com o ensaio no Ansible real, o commit e a
release.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- O Ansible instalado na máquina para o uso real; as edições omarchy, macos,
  wsl e remote ganham o item de instalação quando ainda não o têm.
- O cofre do SetupVibe e o registro de operações.

#### Riscos

- Vazar segredo pela leitura do inventário ou pela saída do Ansible → máscara
  por nome e por valor numa única função por onde toda saída passa, com
  teste em cada superfície e no ensaio real.
- Estragar um arquivo do operador → edição que preserva o texto, diferença
  no plano, conferência com o Ansible, escrita atômica e volta na falha.
- Perder a chave → cópia pedida ao gerar, exportação cifrada e lembrete no
  diagnóstico.
- Outro programa do mesmo usuário chamar o cliente da chave → é o mesmo
  alcance de um arquivo de senha do Vault; o manual diz isso.
- Diferença entre versões do Ansible → faixa testada no diagnóstico e saídas
  gravadas de uma versão real.

#### Suposições

- O operador já tem acesso SSH às máquinas, por chave ou por senha guardada
  como segredo.

### 17. Decisões

- **DEC-001**: segredos no projeto, com Ansible Vault; só a chave no cofre
  do SetupVibe (Luiz, 27/12/2026).
- **DEC-002**: uma chave por ambiente, com o nome do ambiente como
  identificador do Vault.
- **DEC-003**: tabela `ansible_projects` só com o cadastro; nada do conteúdo
  do projeto é copiado.
- **DEC-004**: o segredo fica em `vault.yml` com o prefixo `vault_`, e
  `vars.yml` cita a referência, como o manual do Ansible recomenda. Projeto
  que já usa outra organização mantém a dele.
- **DEC-005**: a chave chega ao Ansible por um programa cliente que chama o
  próprio binário.
- **DEC-006**: os commands ficam sob `ansible`: `project`, `inventory`,
  `host`, `group`, `var`, `ping`, `facts`, `doctor`, `secret` e `key`. No
  MCP há duas tools, `ansible_projects` e `ansible_action`.
- **DEC-007**: o MCP gera e protege segredos, e nunca define nem mostra um
  valor, não remove segredo nem projeto e não mexe em chave.
- **DEC-008**: a execução de playbooks e os complementos ficam para duas
  specs seguintes.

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
| 2026-12-28 | 9 | Estimativa inicial: módulo novo com projetos, edição de inventário que preserva comentários, segredos do Ansible Vault e chaves por ambiente, em cinco superfícies e seis edições, com uma tabela nova e tratamento de segredo em todas as camadas. |
