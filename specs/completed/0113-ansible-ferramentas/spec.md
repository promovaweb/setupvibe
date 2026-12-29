# Especificação integrada: Ansible: Galaxy, documentação dos módulos, conferência e modelos

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0113 |
| Slug | 0113-ansible-ferramentas |
| Status | Complete |
| Effort | 9 |
| Effort updated at | 2026-12-28 |
| Effort rationale | Quatro ferramentas do Ansible em cinco superfícies e seis edições, um item novo no inventário e um modelo que mexe no acesso a servidores. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (Galaxy, Módulos, Conferência e Modelos na web e na TUI) |
| Atualizada em | 2026-12-29 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

As specs 0109 e 0110 trouxeram projetos, segredos e execução. Para escrever
um playbook, o operador ainda sai do SetupVibe: instala coleções à mão,
procura a documentação no navegador, não sabe se o arquivo segue as boas
práticas e começa cada servidor do zero.

#### Resultado desejado

O operador instala o que o projeto pede, lê a documentação de um módulo,
confere e corrige os playbooks e parte de um modelo pronto, começando por
preparar uma VPS nova sem perder o acesso a ela.

#### Métricas de sucesso

- Preparar uma VPS nova leva um modelo, uma simulação e uma execução.
- Com a chave errada, o modelo para antes de fechar a entrada antiga,
  provado numa máquina virtual.
- A busca de módulo responde sem esperar a lista completa.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Levantamento de 28/12/2026 no código, na documentação oficial e no
  `ansible-core` 2.19.4 desta máquina.
- Ensaio num container Debian 13 com `ansible` 14.6.0 (`ansible-core` 2.21.7)
  e `ansible-lint` 26.11.1 (com `ansible-core` 2.22.1 próprio), instalados
  pelo uv: os dois convivem. Sem ajuda, o lint acusa módulo desconhecido para
  `community.general.ufw`; com a pasta das coleções do Ansible em
  `ANSIBLE_COLLECTIONS_PATH`, só nesse processo, o erro some e as regras
  valem. Com `--offline`, nada foi gravado no projeto.
- `ansible-galaxy role list` sem pasta de roles sai com 5 na 2.19 e com 0 na
  2.21: os dois são lista vazia.
- Na 2.21.7, com o pacote `ansible` completo, `ansible-doc --list --json` sai
  com 250 e nada na saída ('_AnsibleTaggedDict' object has no attribute
  'strip'): uma coleção com defeito derruba a lista inteira. A mesma leitura
  por coleção funciona e leva 0,3 a 0,4 s (`ansible.builtin` e
  `community.general`).
- O `--fix` do lint não tem simulação e reformata o YAML mesmo sem regra
  escolhida; o `-f json` devolve uma lista, que a leitura atual não entende.
- A máscara por nome de chave apagaria a documentação da opção `password`.

#### Fontes e contexto consultados

- `specs/completed/0109-ansible-projetos-segredos/spec.md` e a spec 0110.
- `shared/ansible/`, `shared/commands/ansible.ts`,
  `shared/service/api/`, `shared/mcp/tools.ts`, `shared/parity.ts`,
  `shared/tui/ansible*.ts` e `web/src/modules/ansible/`.

#### Documentação consultada

- Ansible: instalação de coleções, guia do Galaxy e `ansible-doc`.
- ansible-lint: uso, perfis, correção automática, instalação e configuração.
- OpenSSH `sshd_config` e o guia de OpenSSH do Ubuntu Server.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: o levantamento está resumido acima.

#### Dúvidas respondidas

- Escopo: só o Ansible (Luiz, 28/12/2026).
- Modelos prontos, com "preparar uma VPS nova" (Luiz, 27/12/2026).
- As demais escolhas seguem o caminho recomendado, por ordem do Luiz de
  28/12/2026 de não perguntar.

#### Dúvidas abertas

Nenhuma que impeça a entrega.

### 3. Escopo e atores

#### Incluído

- Galaxy, documentação dos módulos, conferência, correção e sete modelos.
- O item `ansible-lint` no inventário.
- CLI, API, MCP (stdio e HTTP), web com stories, TUI e manuais.

#### Fora de escopo

- Token de servidor privado do Galaxy no cofre: vale o que a pessoa já
  configurou no Ansible.
- Publicar role ou coleção, e conferir assinatura GPG.
- Editar o texto de um playbook pelo SetupVibe.
- Trocar a porta do SSH pelo modelo da VPS.
- Cadastro central de máquinas, Tailscale, Swarm à distância, VPN, receitas,
  alertas e Proxmox.

#### Atores

- Operador: Luiz, pela CLI, TUI e web (Tailscale).
- Agente: pelo MCP, com plano por padrão e sem valor de segredo.
- Galaxy público e as origens do `requirements.yml`.

### 4. Princípios e restrições do projeto

- PR-001: paridade TUI, web e MCP, sem exceção nesta spec.
- PR-002: a web e o MCP chamam o command registrado.
- PR-003: ação que muda estado tem plano, confirmação, progresso e resultado.
- PR-004: segredo não passa por argumento, por corpo de operação nem pelo
  contexto de um agente.
- PR-005: os testes usam um executor falso; nenhum abre rede nem depende do
  Ansible instalado.
- PR-006: código, mensagens da CLI e identificadores em inglês; textos da TUI
  e da web pelos arquivos de i18n existentes.
- PR-007: o projeto do Ansible pertence ao operador: só muda com plano e
  confirmação.

### 5. Histórias de usuário

#### US-001 — Usar o que já existe (P1)

Como operador, quero instalar roles e coleções e ler a documentação de um módulo, para não escrever à mão o que já está pronto.

**Por que P1**: quase todo playbook usa uma coleção.
**Teste independente**: instalar do requirements.yml num container e abrir a documentação de um módulo da coleção.
**Requisitos**: FR-001, FR-002, NFR-001, NFR-002, NFR-003

#### US-002 — Escrever certo e partir de um modelo (P1)

Como operador, quero conferir meus playbooks e começar de um modelo pronto, para não errar no que dá mais trabalho consertar.

**Por que P1**: um erro ao preparar uma VPS pode trancar a pessoa para fora.
**Teste independente**: aplicar o modelo da VPS numa máquina virtual, com a chave certa e com a errada.
**Requisitos**: FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002, NFR-003

#### US-003 — Ter tudo em todas as superfícies (P1)

Como operador, quero as quatro ferramentas pela CLI, API, MCP, web e TUI, para operar de onde estiver e com ajuda de um agente.

**Por que P1**: é o pedido literal e a regra de paridade.
**Teste independente**: um agente pelo MCP procura um módulo, vê um modelo e recebe o plano dele.
**Requisitos**: FR-007, FR-008, FR-009, FR-010, NFR-001, NFR-002, NFR-003, NFR-004

### 6. Cenários BDD de aceite

#### AC-001 — Listar roles e coleções

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Listar roles e coleções

  Scenario: lista
    Then "ansible galaxy list --project infra" traz cada role e coleção com a versão, a pasta e a origem, e marca as pedidas no requirements.yml que faltam

  Scenario: repetida
    Then a mesma coleção em duas pastas aparece nas duas, com a que o Ansible usa marcada

  Scenario: vazia
    Then quando nenhuma pasta de roles existe, a lista fica vazia, sem erro
```

#### AC-002 — Instalar e atualizar do requirements.yml

**Cobre**: US-001, FR-001, NFR-003

```gherkin
@US-001 @FR-001 @NFR-003 @AC-002
Feature: Instalar e atualizar do requirements.yml

  Scenario: plano
    Then "ansible galaxy install --dry-run" mostra o que entra, a versão, a origem e a pasta, sem baixar nada

  Scenario: instalação
    Then com confirmação, instala roles e coleções do arquivo e relê a lista para mostrar o que entrou

  Scenario: atualização
    Then "ansible galaxy upgrade" atualiza só o que o arquivo pede, dentro da faixa de versão
```

#### AC-003 — Remover com proteção

**Cobre**: US-001, FR-001, NFR-001, NFR-003

```gherkin
@US-001 @FR-001 @NFR-001 @NFR-003 @AC-003
Feature: Remover com proteção

  Scenario: remoção
    Then com plano e confirmação, apaga só a pasta da role ou da coleção pedida

  Scenario: fora do alcance
    Then pasta do sistema, link para fora e role sem a marca do Galaxy são recusados com a causa

  Scenario: no site
    Then nenhum command apaga nada no site do Galaxy
```

#### AC-004 — Galaxy: sem rede e origem com credencial

**Cobre**: US-001, FR-001, NFR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-001 @NFR-002 @AC-004
Feature: Galaxy: sem rede e origem com credencial

  Scenario: sem rede
    Then a falha traz a causa e o que chegou a ser instalado, sem perguntar nada

  Scenario: credencial na origem
    Then usuário ou token no endereço de uma origem aparece como (secret) na lista, no plano e no erro

  Scenario: prazo
    Then uma rede que não responde encerra no limite, com a causa
```

#### AC-005 — Procurar um módulo

**Cobre**: US-001, FR-002

```gherkin
@US-001 @FR-002 @AC-005
Feature: Procurar um módulo

  Scenario: busca
    Then "ansible module list --search ufw" traz os módulos com nome e resumo, 50 por página e no máximo 200

  Scenario: uma leitura
    Then duas buscas ao mesmo tempo esperam a mesma leitura do Ansible

  Scenario: renovação
    Then instalar, atualizar ou remover uma coleção renova a lista
```

#### AC-006 — Ler a documentação de um módulo

**Cobre**: US-001, FR-002

```gherkin
@US-001 @FR-002 @AC-006
Feature: Ler a documentação de um módulo

  Scenario: detalhe
    Then "ansible module show community.general.ufw" traz o resumo, as opções com tipo, padrão e obrigatoriedade, o retorno e os exemplos

  Scenario: marcas
    Then C(), M(), L() e as outras marcas viram texto e link, sem HTML

  Scenario: uso
    Then o exemplo pode ser copiado
```

#### AC-007 — Documentação: não encontrado e máscara

**Cobre**: US-001, FR-002, NFR-001, NFR-002

```gherkin
@US-001 @FR-002 @NFR-001 @NFR-002 @AC-007
Feature: Documentação: não encontrado e máscara

  Scenario: não existe
    Then módulo que não existe responde não encontrado, com sugestão da coleção que falta

  Scenario: opção chamada password
    Then a documentação da opção password aparece inteira

  Scenario: valor de segredo
    Then um valor do cofre que esteja num exemplo de coleção local aparece como (secret)
```

#### AC-008 — Conferir com o ansible-lint

**Cobre**: US-002, FR-003

```gherkin
@US-002 @FR-003 @AC-008
Feature: Conferir com o ansible-lint

  Scenario: achados
    Then "ansible lint run" traz cada achado com arquivo, linha, regra, gravidade e texto, agrupados por arquivo

  Scenario: limpo
    Then sem achados, responde que está certo, com código zero

  Scenario: com achados
    Then achado é resultado, com o código de saída de quem encontrou problema
```

#### AC-009 — Lint sem rede e ao lado do Ansible

**Cobre**: US-002, FR-003

```gherkin
@US-002 @FR-003 @AC-009
Feature: Lint sem rede e ao lado do Ansible

  Scenario: sem rede
    Then roda sempre com --offline e não instala nada nem grava na pasta do projeto

  Scenario: coleções
    Then as coleções do Ansible instalado chegam ao lint, e um módulo delas não vira erro

  Scenario: coleção que falta
    Then módulo de coleção ausente aponta para a tela do Galaxy
```

#### AC-010 — Lint: instalação e configuração

**Cobre**: US-002, FR-003, NFR-001

```gherkin
@US-002 @FR-003 @NFR-001 @AC-010
Feature: Lint: instalação e configuração

  Scenario: ausente
    Then sem o programa, a resposta indica "setupvibe install ansible-lint"

  Scenario: perfil
    Then sem configuração no projeto usa o perfil basic e diz isso; com configuração, respeita a do projeto

  Scenario: configuração inválida
    Then o erro traz o arquivo e a causa
```

#### AC-011 — Plano da correção automática

**Cobre**: US-002, FR-004, NFR-003

```gherkin
@US-002 @FR-004 @NFR-003 @AC-011
Feature: Plano da correção automática

  Scenario: plano
    Then "ansible lint fix --dry-run" corrige uma cópia e mostra a diferença de cada arquivo, sem tocar no projeto

  Scenario: regras
    Then aceita a lista de regras a corrigir

  Scenario: nada a corrigir
    Then responde que não há o que corrigir
```

#### AC-012 — Aplicar a correção

**Cobre**: US-002, FR-004, NFR-003

```gherkin
@US-002 @FR-004 @NFR-003 @AC-012
Feature: Aplicar a correção

  Scenario: gravação
    Then com confirmação, grava só o que o plano mostrou

  Scenario: mudou no meio
    Then se um arquivo mudou depois do plano, a gravação é recusada

  Scenario: falha
    Then uma falha no meio devolve todos os arquivos ao que eram
```

#### AC-013 — Correção sem expor segredo

**Cobre**: US-002, FR-004, NFR-002

```gherkin
@US-002 @FR-004 @NFR-002 @AC-013
Feature: Correção sem expor segredo

  Scenario: cópia
    Then a cópia não leva chaves, .git nem arquivo cifrado, tem acesso só do dono e some no fim, com erro ou sem

  Scenario: cifrado
    Then arquivo do Vault nunca é reformatado

  Scenario: diferença
    Then valor de segredo numa linha de contexto aparece como (secret)
```

#### AC-014 — Ver os modelos

**Cobre**: US-002, FR-005

```gherkin
@US-002 @FR-005 @AC-014
Feature: Ver os modelos

  Scenario: lista
    Then "ansible template list" traz os sete modelos com o que fazem, as coleções e se têm efeito no acesso

  Scenario: detalhe
    Then "ansible template show vps-setup" traz as variáveis, os segredos, as tarefas em ordem e os avisos

  Scenario: conteúdo
    Then todo modelo passa na sintaxe e no lint do perfil basic
```

#### AC-015 — Aplicar um modelo

**Cobre**: US-002, FR-005, NFR-003

```gherkin
@US-002 @FR-005 @NFR-003 @AC-015
Feature: Aplicar um modelo

  Scenario: plano
    Then "ansible template apply server-check --project infra --dry-run" mostra os arquivos e o grupo de máquinas

  Scenario: criação
    Then com confirmação, cria o playbook no projeto, pronto para simular

  Scenario: coleções
    Then as que faltam entram no plano, com o command que instala
```

#### AC-016 — Modelos: recusas

**Cobre**: US-002, FR-005, NFR-001, NFR-002

```gherkin
@US-002 @FR-005 @NFR-001 @NFR-002 @AC-016
Feature: Modelos: recusas

  Scenario: já existe
    Then arquivo que já existe nunca é sobrescrito

  Scenario: segredo na variável
    Then valor de segredo ou chave privada é recusado, sem repetir o valor

  Scenario: segredo na tarefa
    Then toda tarefa que usa vault_ tem no_log, e o valor entra só por ansible secret
```

#### AC-017 — VPS nova: não perder o acesso

**Cobre**: US-002, FR-006

```gherkin
@US-002 @FR-006 @AC-017
Feature: VPS nova: não perder o acesso

  Scenario: prova antes de fechar
    Then a senha e o root só são desligados depois de entrar com o usuário novo, só pela chave, e virar root

  Scenario: chave errada
    Then com a chave errada a execução para antes de fechar, e a entrada antiga continua valendo

  Scenario: porta
    Then a porta em uso é liberada antes de o firewall ligar
```

#### AC-018 — VPS nova: SSH conferido

**Cobre**: US-002, FR-006

```gherkin
@US-002 @FR-006 @AC-018
Feature: VPS nova: SSH conferido

  Scenario: arquivo próprio
    Then a mudança vai em um arquivo que é lido primeiro, e o valor final é conferido no próprio sshd

  Scenario: inválida
    Then configuração inválida é desfeita antes de recarregar

  Scenario: bloqueio próprio
    Then o endereço de quem conecta fica fora do fail2ban
```

#### AC-019 — VPS nova: simulação e sistemas

**Cobre**: US-002, FR-006, NFR-001

```gherkin
@US-002 @FR-006 @NFR-001 @AC-019
Feature: VPS nova: simulação e sistemas

  Scenario: simulação
    Then simular numa VPS nova termina sem erro e avisa que não prova o acesso

  Scenario: sistema
    Then fora de Debian e Ubuntu, para no início com a causa

  Scenario: de novo
    Then executar outra vez não muda nada
```

#### AC-020 — API: leituras

**Cobre**: US-003, FR-007, NFR-002

```gherkin
@US-003 @FR-007 @NFR-002 @AC-020
Feature: API: leituras

  Scenario: leituras
    Then GET devolve Galaxy, módulos paginados, um módulo, modelos e um modelo, sem nenhum segredo

  Scenario: OpenAPI
    Then cada rota e operação nova está descrita, com exemplo
```

#### AC-021 — API: ações

**Cobre**: US-003, FR-007, NFR-003

```gherkin
@US-003 @FR-007 @NFR-003 @AC-021
Feature: API: ações

  Scenario: plano e execução
    Then instalar, atualizar, remover, conferir, corrigir e aplicar passam por POST /api/v1/operations com plano e confirmação

  Scenario: conteúdo
    Then a operação guarda o nome do arquivo de pedidos, nunca o conteúdo
```

#### AC-022 — API: pedidos recusados

**Cobre**: US-003, FR-007, NFR-001

```gherkin
@US-003 @FR-007 @NFR-001 @AC-022
Feature: API: pedidos recusados

  Scenario: não existe
    Then projeto, módulo ou modelo que não existe responde 404 com a causa

  Scenario: limite
    Then página acima de 200 responde 400
```

#### AC-023 — MCP: leituras

**Cobre**: US-003, FR-008

```gherkin
@US-003 @FR-008 @AC-023
Feature: MCP: leituras

  Scenario: leituras
    Then ansible_projects traz galaxy, modules, module, templates e template, com busca e página

  Scenario: tamanho
    Then nenhuma resposta passa de 200 módulos
```

#### AC-024 — MCP: ações com plano

**Cobre**: US-003, FR-008, NFR-003, NFR-004

```gherkin
@US-003 @FR-008 @NFR-003 @NFR-004 @AC-024
Feature: MCP: ações com plano

  Scenario: padrão
    Then as ações devolvem só o plano

  Scenario: Galaxy
    Then o agente instala só o que está no requirements.yml, com dry_run falso e confirm

  Scenario: origem
    Then nome ou endereço fora do arquivo é recusado
```

#### AC-025 — Paridade

**Cobre**: US-003, FR-008, NFR-004

```gherkin
@US-003 @FR-008 @NFR-004 @AC-025
Feature: Paridade

  Scenario: tabela
    Then cada command novo tem linha na tabela de paridade, com web, MCP e TUI, nas seis edições
```

#### AC-026 — Web: Galaxy e módulos

**Cobre**: US-003, FR-009

```gherkin
@US-003 @FR-009 @AC-026
Feature: Web: Galaxy e módulos

  Scenario: Galaxy
    Then a aba lista o que há e o que falta e abre instalar, atualizar e remover

  Scenario: módulos
    Then a busca responde enquanto a lista completa carrega, e cada módulo tem página própria, sem query string
```

#### AC-027 — Web: conferência e modelos

**Cobre**: US-003, FR-009

```gherkin
@US-003 @FR-009 @AC-027
Feature: Web: conferência e modelos

  Scenario: conferência
    Then os achados aparecem por arquivo, e Corrigir mostra a diferença antes de confirmar

  Scenario: modelos
    Then cada modelo tem página própria, com o formulário e os avisos de acesso antes do botão
```

#### AC-028 — Web: estados

**Cobre**: US-003, FR-009, NFR-001

```gherkin
@US-003 @FR-009 @NFR-001 @AC-028
Feature: Web: estados

  Scenario: estados
    Then carregando, vazio, sem rede, lint ausente e erro têm texto e ação, em 390, 1024 e 1440 px
```

#### AC-029 — TUI: Galaxy e módulos

**Cobre**: US-003, FR-010

```gherkin
@US-003 @FR-010 @AC-029
Feature: TUI: Galaxy e módulos

  Scenario: partes
    Then a aba Ansible ganha as partes Galaxy e Módulos, com os dados da web
```

#### AC-030 — TUI: conferência e modelos

**Cobre**: US-003, FR-010

```gherkin
@US-003 @FR-010 @AC-030
Feature: TUI: conferência e modelos

  Scenario: partes
    Then Conferência e Modelos têm plano, confirmação e resultado
```

#### AC-031 — TUI: teclas, estados e paridade

**Cobre**: US-003, FR-010, NFR-001, NFR-004

```gherkin
@US-003 @FR-010 @NFR-001 @NFR-004 @AC-031
Feature: TUI: teclas, estados e paridade

  Scenario: teclas
    Then cada ação da tabela tem tecla na parte certa, listada na ajuda

  Scenario: tamanhos
    Then os quadros de referência existem em todos os tamanhos e nos três temas, sem corte
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `ansible galaxy list`, `install`, `upgrade` e `remove` devem gerir as roles e as coleções do projeto a partir do `requirements.yml`, com plano e origem à vista.
- **FR-002**: `ansible module list` e `show` devem procurar e mostrar a documentação dos módulos instalados, em páginas.
- **FR-003**: `ansible lint run` deve conferir o projeto com o `ansible-lint`, sem rede e sem gravar nada nele, e o programa deve ser um item do inventário nas edições linux, server, omarchy, remote e macos.
- **FR-004**: `ansible lint fix` deve mostrar a correção automática como diferença e gravá-la só com confirmação, com volta atrás na falha.
- **FR-005**: `ansible template list`, `show` e `apply` devem oferecer sete modelos: `vps-setup`, `docker-host`, `compose-app`, `backup-offsite`, `system-update`, `team-access` e `server-check`.
- **FR-006**: O modelo `vps-setup` deve atualizar o sistema, criar o usuário, ligar firewall, fail2ban, atualizações automáticas, fuso e swap, e só então fechar a senha e o root, depois de provar o acesso novo.
- **FR-007**: A API deve ler Galaxy, módulos e modelos, receber as ações como operações e descrever tudo no OpenAPI.
- **FR-008**: O MCP deve oferecer as leituras em `ansible_projects` e as ações em `ansible_action`, com plano por padrão e confirmação, por stdio e HTTP.
- **FR-009**: A web deve ter Galaxy, Módulos, Conferência e Modelos no projeto, em endereços próprios e sem query string.
- **FR-010**: A TUI deve ter as partes Galaxy, Módulos, Conferência e Modelos na aba Ansible, com as mesmas ações.

#### Não funcionais

- **NFR-001**: erro com causa legível e a solução quando o projeto, o módulo, o modelo ou o programa não existe, ou quando não há rede.
- **NFR-002**: valor de segredo, credencial de origem e chave nunca aparecem em lista, plano, diferença, registro, resposta da API nem no MCP.
- **NFR-003**: nada é baixado, apagado ou gravado sem plano e confirmação; nada fora das pastas do Ansible da pessoa e do projeto é apagado.
- **NFR-004**: paridade: o teste de paridade cobre os commands novos nas seis edições que têm Ansible e nas quatro superfícies.

#### Erros e casos-limite

- Coleção em pasta do sistema aparece na lista, mas não se remove nem se
  confere por adulteração: o pacote do sistema altera os arquivos.
- `ansible._protomatter` é interna e não aparece.
- Role sem a marca do Galaxy é código da pessoa: nunca é apagada nem
  sobrescrita por instalação.
- Falha no meio da instalação: a lista é relida, e o resultado diz o que
  entrou e o que faltou.
- Origem Git que pediria senha: falha com a causa, sem esperar resposta.
- Módulo inexistente: o `ansible-doc` sai com zero e um objeto vazio.
- Coleção cuja documentação quebra o `ansible-doc`: as outras aparecem, e a
  tela diz qual ficou de fora.
- Lint: 2 é resultado; 3 é configuração; 5 é nenhum arquivo; 8 é tudo
  corrigido.
- Projeto grande: a cópia da correção leva só os arquivos conferidos.
- Conta retirada pelo modelo da equipe é bloqueada, sem apagar a pasta, e o
  usuário da própria conexão nunca é retirado.
- Modelo com Docker avisa que porta publicada passa por fora do firewall.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Não se aplica: um subagente de código por lote, com revisão do orquestrador.

#### Contexto existente

`runAnsible` monta o ambiente e mascara; `planFileChanges` e
`applyFileChanges` mostram diferença, conferem o conteúdo e desfazem na
falha; `planNewProject` cria sem sobrescrever; `readCollections` lê só as
coleções pedidas.

#### Arquitetura e módulos

- `shared/ansible/run.ts`: uma leitura em JSON que mascara só por valor, para
  a documentação e a conferência.
- `shared/ansible/galaxy.ts`, `modules.ts`, `lint.ts` e `templates.ts`.
- `shared/ansible/templates/<id>/`: os arquivos de cada modelo.
- `shared/commands/ansible.ts`: `galaxy`, `module`, `lint` e `template`.

#### Migrations

Nenhuma: a spec não cria nem muda tabela.

#### Models

Nenhum.

#### Controllers e casos de uso

Leituras em `GET /api/v1/ansible/...`; ações em `POST /api/v1/operations`.

#### Views e experiência

Web: páginas novas em `web/src/modules/ansible/`. TUI: partes novas em
`shared/tui/ansible-tools.ts`.

#### Queries e repositórios

Nenhuma consulta ao banco. A lista de módulos fica em memória, por projeto.

#### Jobs e processamento assíncrono

Instalar, conferir e corrigir rodam como operação, com andamento por item.

#### Estrutura de arquivos

```text
shared/ansible/{galaxy,modules,lint,templates}.ts
shared/ansible/templates/<id>/
shared/ansible/{run,projects,connect}.ts, shared/commands/ansible.ts
{linux,server,omarchy}/inventory.json, shared/guides/ansible-lint.json
shared/service/api/routes/ansible.ts
shared/service/api/{operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/ansible-tools.ts
web/src/modules/ansible/
```

### 9. Modelo de dados

#### Entidades

Nenhuma nova. As ações ficam no registro de operações que já existe.

#### Estados e transições

Não se aplica.

#### Migração e retenção

Não se aplica.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: quatro abas no projeto da web e quatro partes na aba Ansible da TUI.

#### Stack e convenções de interface

As da web atual (React 19, Tailwind 4, componentes de `web/src/components`)
e da TUI (`TUI.md`, tokens de tema).

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/ansible/:project/:environment/galaxy` | o que há, o que falta, instalar, atualizar e remover |
| `/ansible/:project/:environment/modules` e `/modules/:module` | procurar e ler a documentação |
| `/ansible/:project/:environment/lint` | conferir, ver os achados e corrigir |
| `/ansible/:project/:environment/templates` e `/templates/:template` | escolher um modelo, preencher e criar |
| Aba Ansible (TUI), partes Galaxy, Módulos, Conferência e Modelos | os mesmos dados e ações |

#### Fluxo de informação e navegação

Projeto → Modelos → um modelo → formulário → plano → criação → Playbooks,
com o arquivo novo pronto para simular. Conferência → achado → Corrigir →
diferença → confirmação. Módulo de coleção ausente leva ao Galaxy. Galaxy →
Instalar → plano com a origem → confirmação → lista relida.

#### Menus e navegação principal

- **Menu**: abas da página do projeto — **Rótulo**: Galaxy, Módulos,
  Conferência e Modelos — **Destino**: o endereço de cada uma.
- **Menu**: partes da aba Ansible da TUI — **Rótulo**: os mesmos —
  **Destino**: a parte.

#### Formulários e ações

- Modelo: grupo de máquinas, sem `all` por padrão, e as variáveis dele, com o
  valor padrão e a explicação. Segredo aparece como pendente, com o botão que
  leva a Segredos.
- Correção: a lista das regras que podem ser corrigidas.
- O modelo da VPS mostra antes do botão o que muda no acesso e o que o
  protege.

#### Composição e disposição

Galaxy: o que falta em cima, com Instalar; a lista em largura total abaixo.
Módulos: o campo de busca e a lista; o detalhe com as opções em tabela.
Conferência: os totais por gravidade e os achados por arquivo. Modelos:
cartões com o que cada um faz. Em 390 px as tabelas viram cartões.

#### Blocos React e componentes selecionados

Os já existentes: `PageHeader`, `DataGrid`, `SummaryStrip`, diálogo,
`RegionState`, `AnsibleOperation` e `usePlannedForm`. Componente novo ganha
story.

#### Estados e acessibilidade

Carregando, vazio, sem rede, programa ausente com o command de instalação,
plano, executando, concluída, falha parcial e erro com tentar de novo. Estado
com símbolo, cor e palavra. Tudo funciona por teclado.

#### Contrato CRUD

- **Operações**: listar, consultar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID em Galaxy e Módulos — Tarefa: T038
- **consultar**: a linha inteira é link por mouse e teclado para o módulo ou o modelo — Tarefa: T038

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre em cada tarefa de interface e no Delivery Gate:
  bordas, espaçamentos, margens, padding e tipografia nos temas `terminal`,
  `night` e `day`, nas larguras 1440, 1024 e 390 da web (Storybook e
  mockup) e nos tamanhos de referência da TUI, com os quadros versionados.
- Registre método, viewport, estados, achados e ajustes na tarefa.

#### APIs expostas

Seção 7, FR-007 e FR-008.

#### APIs externas utilizadas

O Galaxy e as origens do `requirements.yml`, sempre pelo `ansible-galaxy`.

#### Documentação das APIs consultadas

Documentação pública do Ansible e do ansible-lint, citada na seção 2.

#### Eventos e outros contratos

Os do registro de operações. A conferência é lida em SARIF.

### 11. Estratégia TDD

Um teste RED por cenário, com o marcador `SPECSFY: AC-NNN`, antes do
código. O processo do Ansible é injetado, com saídas reais gravadas. O ensaio
fora da suíte usa containers e uma máquina virtual descartável.

#### Evidência RED-GREEN-REFACTOR

Cada lote registra no relatório o RED observado e o GREEN de cada cenário.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003, AC-004 | Unidade | `shared/tests/ansible-galaxy.test.ts` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |
| FR-002 | AC-005, AC-006, AC-007 | Unidade | `shared/tests/ansible-modules.test.ts` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |
| FR-003 | AC-008, AC-009, AC-010 | Unidade | `shared/tests/ansible-lint.test.ts` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |
| FR-004 | AC-011, AC-012, AC-013 | Unidade | `shared/tests/ansible-lint.test.ts` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |
| FR-005 | AC-014, AC-015, AC-016 | Unidade | `shared/tests/ansible-templates.test.ts` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |
| FR-006 | AC-017, AC-018, AC-019 | Unidade | `shared/tests/ansible-templates.test.ts` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |
| FR-007 | AC-020, AC-021, AC-022 | Integração | `shared/tests/ansible-tools-api.test.ts` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |
| FR-008 | AC-023, AC-024, AC-025 | Integração | `shared/tests/ansible-tools-mcp.test.ts` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |
| FR-009 | AC-026, AC-027, AC-028 | Componente | `web/tests/modules/ansible-tools.test.tsx` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |
| FR-010 | AC-029, AC-030, AC-031 | Componente | `shared/tests/tui-ansible-tools.test.ts` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |
| NFR-001 | AC-003, AC-004, AC-007, AC-010, AC-016, AC-019, AC-022, AC-028, AC-031 | Unidade | `shared/tests/ansible-galaxy.test.ts` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |
| NFR-002 | AC-004, AC-007, AC-013, AC-016, AC-020 | Unidade | `shared/tests/ansible-galaxy.test.ts` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |
| NFR-003 | AC-002, AC-003, AC-011, AC-012, AC-015, AC-021, AC-024 | Unidade | `shared/tests/ansible-galaxy.test.ts` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |
| NFR-004 | AC-024, AC-025, AC-031 | Integração | `shared/tests/ansible-tools-mcp.test.ts` | Passed em 2026-12-29: validação completa da dev.125, 5721 testes sem falha |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test --parallel=2 shared/tests/ansible-galaxy.test.ts shared/tests/ansible-modules.test.ts shared/tests/ansible-lint.test.ts shared/tests/ansible-templates.test.ts shared/tests/ansible-tools-api.test.ts shared/tests/ansible-tools-mcp.test.ts web/tests/modules/ansible-tools.test.tsx shared/tests/tui-ansible-tools.test.ts < /dev/null)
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

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (listar roles e coleções) em `shared/tests/ansible-galaxy.test.ts`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-galaxy.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (instalar e atualizar do requirements.yml) em `shared/tests/ansible-galaxy.test.ts`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-galaxy.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (remover com proteção) em `shared/tests/ansible-galaxy.test.ts`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, FR-001, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-galaxy.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-001] Escrever o teste RED de AC-004 (galaxy: sem rede e origem com credencial) em `shared/tests/ansible-galaxy.test.ts`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-001, FR-001, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-galaxy.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-001] Escrever o teste RED de AC-005 (procurar um módulo) em `shared/tests/ansible-modules.test.ts`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-001, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-modules.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-001] Escrever o teste RED de AC-006 (ler a documentação de um módulo) em `shared/tests/ansible-modules.test.ts`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-001, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-modules.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-001] Escrever o teste RED de AC-007 (documentação: não encontrado e máscara) em `shared/tests/ansible-modules.test.ts`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-001, FR-002, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-modules.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-002] Escrever o teste RED de AC-008 (conferir com o ansible-lint) em `shared/tests/ansible-lint.test.ts`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-lint.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-002] Escrever o teste RED de AC-009 (lint sem rede e ao lado do ansible) em `shared/tests/ansible-lint.test.ts`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-lint.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-002] Escrever o teste RED de AC-010 (lint: instalação e configuração) em `shared/tests/ansible-lint.test.ts`, com o marcador `SPECSFY: AC-010` — Refs: AC-010, US-002, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-lint.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-002] Escrever o teste RED de AC-011 (plano da correção automática) em `shared/tests/ansible-lint.test.ts`, com o marcador `SPECSFY: AC-011` — Refs: AC-011, US-002, FR-004, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-lint.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-002] Escrever o teste RED de AC-012 (aplicar a correção) em `shared/tests/ansible-lint.test.ts`, com o marcador `SPECSFY: AC-012` — Refs: AC-012, US-002, FR-004, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-lint.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-002] Escrever o teste RED de AC-013 (correção sem expor segredo) em `shared/tests/ansible-lint.test.ts`, com o marcador `SPECSFY: AC-013` — Refs: AC-013, US-002, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-lint.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-002] Escrever o teste RED de AC-014 (ver os modelos) em `shared/tests/ansible-templates.test.ts`, com o marcador `SPECSFY: AC-014` — Refs: AC-014, US-002, FR-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-templates.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T015 [TEST] [TDD] [US-002] Escrever o teste RED de AC-015 (aplicar um modelo) em `shared/tests/ansible-templates.test.ts`, com o marcador `SPECSFY: AC-015` — Refs: AC-015, US-002, FR-005, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-templates.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [TEST] [TDD] [US-002] Escrever o teste RED de AC-016 (modelos: recusas) em `shared/tests/ansible-templates.test.ts`, com o marcador `SPECSFY: AC-016` — Refs: AC-016, US-002, FR-005, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-templates.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T017 [TEST] [TDD] [US-002] Escrever o teste RED de AC-017 (vps nova: não perder o acesso) em `shared/tests/ansible-templates.test.ts`, com o marcador `SPECSFY: AC-017` — Refs: AC-017, US-002, FR-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-templates.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [TEST] [TDD] [US-002] Escrever o teste RED de AC-018 (vps nova: ssh conferido) em `shared/tests/ansible-templates.test.ts`, com o marcador `SPECSFY: AC-018` — Refs: AC-018, US-002, FR-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-templates.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [TEST] [TDD] [US-002] Escrever o teste RED de AC-019 (vps nova: simulação e sistemas) em `shared/tests/ansible-templates.test.ts`, com o marcador `SPECSFY: AC-019` — Refs: AC-019, US-002, FR-006, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-templates.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T020 [TEST] [TDD] [US-003] Escrever o teste RED de AC-020 (api: leituras) em `shared/tests/ansible-tools-api.test.ts`, com o marcador `SPECSFY: AC-020` — Refs: AC-020, US-003, FR-007, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-tools-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T021 [TEST] [TDD] [US-003] Escrever o teste RED de AC-021 (api: ações) em `shared/tests/ansible-tools-api.test.ts`, com o marcador `SPECSFY: AC-021` — Refs: AC-021, US-003, FR-007, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-tools-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T022 [TEST] [TDD] [US-003] Escrever o teste RED de AC-022 (api: pedidos recusados) em `shared/tests/ansible-tools-api.test.ts`, com o marcador `SPECSFY: AC-022` — Refs: AC-022, US-003, FR-007, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-tools-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T023 [TEST] [TDD] [US-003] Escrever o teste RED de AC-023 (mcp: leituras) em `shared/tests/ansible-tools-mcp.test.ts`, com o marcador `SPECSFY: AC-023` — Refs: AC-023, US-003, FR-008 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-tools-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T024 [TEST] [TDD] [US-003] Escrever o teste RED de AC-024 (mcp: ações com plano) em `shared/tests/ansible-tools-mcp.test.ts`, com o marcador `SPECSFY: AC-024` — Refs: AC-024, US-003, FR-008, NFR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-tools-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T025 [TEST] [TDD] [US-003] Escrever o teste RED de AC-025 (paridade) em `shared/tests/ansible-tools-mcp.test.ts`, com o marcador `SPECSFY: AC-025` — Refs: AC-025, US-003, FR-008, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-tools-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T026 [TEST] [TDD] [US-003] Escrever o teste RED de AC-026 (web: galaxy e módulos) em `web/tests/modules/ansible-tools.test.tsx`, com o marcador `SPECSFY: AC-026` — Refs: AC-026, US-003, FR-009 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/ansible-tools.test.tsx`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T027 [TEST] [TDD] [US-003] Escrever o teste RED de AC-027 (web: conferência e modelos) em `web/tests/modules/ansible-tools.test.tsx`, com o marcador `SPECSFY: AC-027` — Refs: AC-027, US-003, FR-009 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/ansible-tools.test.tsx`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T028 [TEST] [TDD] [US-003] Escrever o teste RED de AC-028 (web: estados) em `web/tests/modules/ansible-tools.test.tsx`, com o marcador `SPECSFY: AC-028` — Refs: AC-028, US-003, FR-009, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/ansible-tools.test.tsx`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T029 [TEST] [TDD] [US-003] Escrever o teste RED de AC-029 (tui: galaxy e módulos) em `shared/tests/tui-ansible-tools.test.ts`, com o marcador `SPECSFY: AC-029` — Refs: AC-029, US-003, FR-010 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-ansible-tools.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T030 [TEST] [TDD] [US-003] Escrever o teste RED de AC-030 (tui: conferência e modelos) em `shared/tests/tui-ansible-tools.test.ts`, com o marcador `SPECSFY: AC-030` — Refs: AC-030, US-003, FR-010 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-ansible-tools.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T031 [TEST] [TDD] [US-003] Escrever o teste RED de AC-031 (tui: teclas, estados e paridade) em `shared/tests/tui-ansible-tools.test.ts`, com o marcador `SPECSFY: AC-031` — Refs: AC-031, US-003, FR-010, NFR-001, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-ansible-tools.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código

- [x] T032 [CODE] [US-001] Criar o Galaxy em `shared/ansible/galaxy.ts`, com a leitura que mascara só por valor em `shared/ansible/run.ts` e as roles pedidas em `shared/ansible/projects.ts` — Refs: AC-001, AC-002, AC-003, AC-004, US-001, FR-001, NFR-003, NFR-001, NFR-002 — Depends: T001, T002, T003, T004
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-galaxy.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T032","refs":["AC-001","AC-002","AC-003","AC-004","US-001","FR-001","NFR-003","NFR-001","NFR-002"],"files":["shared/ansible/galaxy.ts","shared/ansible/run.ts","shared/ansible/projects.ts"],"commands":[{"run":"bun test shared/tests/ansible-galaxy.test.ts shared/tests/ansible-modules.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T033 [CODE] [US-001] Criar a leitura da documentação em `shared/ansible/modules.ts`, com a lista em memória e a busca em páginas — Refs: AC-005, AC-006, AC-007, US-001, FR-002, NFR-001, NFR-002 — Depends: T005, T006, T007, T032
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-modules.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T033","refs":["AC-005","AC-006","AC-007","US-001","FR-002","NFR-001","NFR-002"],"files":["shared/ansible/modules.ts"],"commands":[{"run":"bun test shared/tests/ansible-galaxy.test.ts shared/tests/ansible-modules.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T034 [CODE] [US-002] Criar a conferência e a correção em `shared/ansible/lint.ts` e o item `ansible-lint` nos três `inventory.json`, com o guia e o manual — Refs: AC-008, AC-009, AC-010, AC-011, AC-012, AC-013, US-002, FR-003, NFR-001, FR-004, NFR-003, NFR-002 — Depends: T008, T009, T010, T011, T012, T013, T033
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-lint.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T034","refs":["AC-008","AC-009","AC-010","AC-011","AC-012","AC-013","US-002","FR-003","NFR-001","FR-004","NFR-003","NFR-002"],"files":["shared/ansible/lint.ts"],"commands":[{"run":"bun test shared/tests/ansible-lint.test.ts shared/tests/ansible-items.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T035 [CODE] [US-002] Criar os modelos em `shared/ansible/templates.ts` e `shared/ansible/templates/` — Refs: AC-014, AC-015, AC-016, AC-017, AC-018, AC-019, US-002, FR-005, NFR-003, NFR-001, NFR-002, FR-006 — Depends: T014, T015, T016, T017, T018, T019, T034
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-templates.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T035","refs":["AC-014","AC-015","AC-016","AC-017","AC-018","AC-019","US-002","FR-005","NFR-003","NFR-001","NFR-002","FR-006"],"files":["shared/ansible/templates.ts"],"commands":[{"run":"bun test shared/tests/ansible-templates.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T036 [CODE] [US-003] Ligar os commands em `shared/commands/ansible.ts`, as rotas em `shared/service/api/routes/ansible.ts`, as operações em `shared/service/api/operations/catalog.ts` e a descrição em `shared/service/api/openapi.ts` — Refs: AC-020, AC-021, AC-022, US-003, FR-007, NFR-002, NFR-003, NFR-001 — Depends: T020, T021, T022, T035
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-tools-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T036","refs":["AC-020","AC-021","AC-022","US-003","FR-007","NFR-002","NFR-003","NFR-001"],"files":["shared/commands/ansible.ts","shared/service/api/routes/ansible.ts","shared/service/api/operations/catalog.ts","shared/service/api/openapi.ts"],"commands":[{"run":"bun test shared/tests/ansible-tools-api.test.ts shared/tests/ansible-tools-mcp.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T037 [CODE] [US-003] Ligar as tools em `shared/mcp/tools.ts` e a tabela em `shared/parity.ts` — Refs: AC-023, AC-024, AC-025, US-003, FR-008, NFR-003, NFR-004 — Depends: T023, T024, T025, T036
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/ansible-tools-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T037","refs":["AC-023","AC-024","AC-025","US-003","FR-008","NFR-003","NFR-004"],"files":["shared/mcp/tools.ts","shared/parity.ts"],"commands":[{"run":"bun test shared/tests/ansible-tools-api.test.ts shared/tests/ansible-tools-mcp.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T038 [CODE] [US-003] Criar as páginas Galaxy, Módulos, Conferência e Modelos em `web/src/modules/ansible/`, com `DataGrid` e coluna ID nas listas, link da linha inteira para a tela de detalhe e as stories — Refs: AC-026, AC-027, AC-028, US-003, FR-009, NFR-001 — Depends: T026, T027, T028, T037
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/ansible-tools.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos temas e tamanhos de referência.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T038","refs":["AC-026","AC-027","AC-028","US-003","FR-009","NFR-001"],"files":["web/src/modules/ansible/AdhocDialog.tsx","web/src/modules/ansible/AnsibleOperation.tsx","web/src/modules/ansible/AnsiblePage.tsx"],"commands":[{"run":"bun test ./web/tests/modules/ansible-tools.test.tsx","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0},{"run":"bun run web/e2e/run.ts ansible-tools","exit":0}]} -->

- [x] T039 [CODE] [US-003] Criar as partes Galaxy, Módulos, Conferência e Modelos em `shared/tui/ansible-tools.ts`, com os quadros de referência — Refs: AC-029, AC-030, AC-031, US-003, FR-010, NFR-001, NFR-004 — Depends: T029, T030, T031, T038
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-ansible-tools.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos temas e tamanhos de referência.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T039","refs":["AC-029","AC-030","AC-031","US-003","FR-010","NFR-001","NFR-004"],"files":["shared/tui/ansible-tools.ts"],"commands":[{"run":"bun test shared/tests/tui-ansible-tools.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

#### Fase 3 — Manuais e ensaio

- [x] T040 [DOC] [US-003] Escrever os manuais das edições, `docs/conceitos/ansible.md`, o capítulo 12 e o ebook — Refs: AC-020, AC-021, AC-022, AC-023, AC-024, AC-025, AC-026, AC-027, AC-028, AC-029, AC-030, AC-031, US-003, FR-007, FR-008 — Depends: T039
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T040","refs":["AC-020","AC-021","AC-022","AC-023","AC-024","AC-025","AC-026","AC-027","AC-028","AC-029","AC-030","AC-031","US-003","FR-007","FR-008"],"files":["docs/conceitos/ansible.md"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun test ./shared/tests/docs-web-pages.test.ts","exit":0}]} -->

- [x] T041 [TEST] [US-002] Ensaiar numa máquina virtual descartável o modelo `shared/ansible/templates/vps-setup/` inteiro, também com a chave errada de propósito, e em containers o Galaxy, a conferência e os outros modelos — Refs: AC-008, AC-009, AC-010, AC-011, AC-012, AC-013, AC-014, AC-015, AC-016, AC-017, AC-018, AC-019, US-002, FR-003, FR-005, FR-006 — Depends: T040
  - [x] **PREP**: Ler o código citado, a spec, o levantamento e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `o roteiro do ensaio, com a saída no relatório`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T041","refs":["AC-008","AC-009","AC-010","AC-011","AC-012","AC-013","AC-014","AC-015","AC-016","AC-017","AC-018","AC-019","US-002","FR-003","FR-005","FR-006"],"files":[],"commands":[{"run":"bun test --parallel=4 --timeout 60000","exit":0},{"run":"bun run docs:coverage","exit":0},{"run":"bun run build","exit":0}]} -->

### 15. Ordem de execução

Depois de fechadas as specs 0110 e 0111, um lote por vez:

1. Galaxy: AC-001 a AC-004.
2. Módulos: AC-005 a AC-007.
3. Conferência, correção e item do inventário: AC-008 a AC-013.
4. Modelos: AC-014 a AC-019, com o ensaio da VPS antes do aceite.
5. Commands, API e MCP: AC-020 a AC-025.
6. TUI: AC-029 a AC-031.
7. Web: AC-026 a AC-028.
8. Manuais e ensaio final.

O orquestrador revisa cada lote, faz o ensaio, o commit e a release.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- As specs 0109 e 0110.
- O `ansible-lint` instalado para conferir e corrigir; o resto funciona sem.
- `ansible.posix`, `community.general` e `community.docker` em alguns
  modelos, que vêm no pacote `ansible`.

#### Riscos

- Trancar a pessoa para fora da VPS → prova do acesso novo antes de fechar o
  antigo, porta liberada antes do firewall, configuração conferida antes de
  recarregar e ensaio com a chave errada.
- Código de terceiros ler um segredo → plano com origem e versão, versão fixa
  nos modelos, e o agente instala só o que está no arquivo.
- Mudança de comportamento entre versões do Ansible → saídas gravadas da 2.19
  e da 2.21 nos testes.
- A correção estragar um arquivo → cópia, diferença, conferência do conteúdo
  e volta atrás.

#### Suposições

- A VPS nova aceita a primeira conexão como root, por chave ou senha.

### 17. Decisões

- **DEC-001**: coleções vão para a pasta da pessoa, como o Ansible faz. Quem
  define `collections_path` no projeto é respeitado.
- **DEC-002**: a lista de módulos é lida coleção por coleção. A que falhar fica
  de fora com aviso, e `ansible.builtin` aparece primeiro.
- **DEC-003**: o lint é um item próprio, isolado do Ansible, e recebe a pasta
  das coleções só no processo dele.
- **DEC-004**: sem configuração no projeto, o perfil é `basic`.
- **DEC-005**: a correção roda numa cópia, e o que vai ao projeto é a diferença
  confirmada.
- **DEC-006**: o modelo da VPS não troca a porta do SSH.
- **DEC-007**: pelo MCP, instalar do Galaxy se limita ao `requirements.yml`,
  com plano e confirmação.
- **DEC-008**: os exemplos de provedor usam `staycloud`.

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
| 2026-12-28 | 9 | Estimativa inicial: quatro ferramentas em cinco superfícies e seis edições, um item novo no inventário e um modelo que mexe no acesso a servidores. |
