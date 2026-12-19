# Especificação integrada: Documentação completa no GitHub: edições, itens, kits, mise e commands

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0083 |
| Slug | 0083-docs-completas-github |
| Status | Complete |
| Effort | 8 |
| Effort updated at | 2026-12-19 |
| Effort rationale | Cerca de 250 páginas novas por idioma, gerador de fatos, cobertura nova e reorganização de docs/. |
| ClickUp Task | 17tr6jhkhm2 |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | In Progress |
| Evidence Contract | 1 |
| Interface para pessoas | Não (documentação em Markdown lida pelo GitHub) |
| Atualizada em | 2026-12-19 |


## Ato I — Definir

### 1. Problema e resultado

#### Problema

Pedido do Luiz em 19/12/2026: documentar cada item, cada parâmetro, cada módulo e cada command do SetupVibe, com 100% de cobertura, em pastas com `README.md` na raiz, para ler pelo GitHub. Ele pediu guias de instalação e configuração passo a passo para todas as edições, guias práticos das ferramentas, uma página para cada item instalado, tutoriais de instalação dos kits e a explicação de como o SetupVibe instala cada coisa, com o mise e os kits explicados.

Hoje `docs/` tem 47 arquivos soltos (`comandos.md`, `edicoes.md`, `guias/<edição>.md`, `tutoriais/`, `user/` e cópias em `en/`). A referência por edição (`<edição>/docs/cli.md` e os outros sete tópicos) cobre 100% dos commands, options, tools, telas, chaves e exit codes, medido por `bun run docs:coverage`. Faltam:

- uma página por item: são 99 itens distintos no catálogo das sete edições, e nenhum tem página própria. O que existe são as tabelas do `--skill inventory` e os guias em `shared/guides/<item>.json`, visíveis só na TUI e na web;
- um tutorial por kit (13 kits em `shared/bundles.json`);
- páginas de conceito: mise, kits, perfis, canais e versões, métodos de instalação, shell e `PATH`, configuração;
- guias de instalação e configuração passo a passo por edição, organizados em pasta;
- texto em dia: as docs ainda descrevem o `laravel-installer` como pacote global do Composer, embora a spec 0081 o tenha trocado pelo Laravel CLI. A cobertura mede presença, não exatidão.

#### Resultado desejado

`docs/` (pt-BR) e `docs/en/` (inglês) organizados em pastas, cada uma com `README.md`:

| Pasta pt-BR | Pasta en | Conteúdo |
| --- | --- | --- |
| `comecar/` | `getting-started/` | o que é o SetupVibe, escolha da edição, instalação rápida, primeiro uso |
| `conceitos/` | `concepts/` | mise, kits, perfis, inventário, canais e versões, métodos de instalação, shell e `PATH`, configuração, serviço web e MCP |
| `edicoes/<edição>/` | `editions/<edition>/` | instalação e configuração passo a passo de cada edição, uso diário e problemas |
| `itens/<categoria>/<item>.md` | `items/<category>/<item>.md` | uma página por item: o que é, edições, versão, como o SetupVibe instala em cada sistema, onde ficam os arquivos, guia prático, configuração, remoção e problemas |
| `kits/<kit>.md` | `kits/<kit>.md` | tutorial de instalação de cada kit, item a item |
| `comandos/` | `commands/` | mapa dos commands e índice das referências por edição |

Cada página de item e de kit tem um bloco de fatos gerado do código (`bun run docs:catalog`). A cobertura passa a exigir as páginas de item, de kit, de edição e de conceito, o bloco gerado em dia e os links relativos válidos.

#### Métricas de sucesso

- `bun run docs:coverage` em 100% nas sete edições e nos dois idiomas, com a nova linha das docs do GitHub também em 100%.
- 99 páginas de item, 13 de kit e 7 pastas de edição em cada idioma.
- Nenhum link relativo quebrado em `docs/`.

### 2. Research e esclarecimentos

#### Researchs executados

- Contagem pelo binário dev.96: commands por edição (remote 115, macos 62, windows 51, wsl 41, omarchy 137, linux 114, server 116) e argumentos e options (217, 124, 94, 49, 249, 202, 204), por `--opencli`.
- Itens por edição pelo `--skill inventory`: remote 88, macos 86, windows 17, wsl 1, omarchy 56, linux 85, server 45; 99 ids distintos.
- 13 kits em `shared/bundles.json`; 84 guias em `shared/guides/`.
- `bun run docs:coverage`: 100% nas 14 linhas (sete edições, dois idiomas).
- Código que cita caminhos de `docs/`: `shared/docs/folders.ts` e os testes `bento-stats-docs`, `docs-bundles`, `docs-item-info`, `migration`, `service-openapi-cli` e `tailscale-service` leem `docs/comandos.md` e `docs/en/commands.md`.

#### Fontes e contexto consultados

Skill `setupvibe-docs` e suas referências (`architecture.md`, `coverage.md`, `topics.md`, `style.md`, `command-section.md`), `MARKDOWN.md`, `V2.md`, `CONTRIBUTING.md`, specs 0051 (kits), 0067 (texto dos kits), 0080 e 0081.

#### Documentação consultada

`docs/`, `<edição>/docs/`, `shared/docs/coverage.ts`, `scripts/docs-coverage.ts`, `scripts/ebook*`, `docs/user/reading-order.txt`.

#### Artefatos de pesquisa armazenados

- `research/resumo.md`: contagens e decisões da seção 2.

#### Dúvidas respondidas

- Repetir as tabelas de options fora da referência por edição: não. A regra "cada fato em um lugar" da skill continua. `comandos/` aponta para a seção de cada command em `<edição>/docs/cli.md`, que o GitHub também mostra. A cobertura dessa referência já é 100% e segue exigida.
- Idiomas: pt-BR e inglês com a mesma estrutura, como manda a skill.
- `docs/comandos.md` e `docs/en/commands.md` ficam no lugar, porque código e testes leem esses caminhos; `comandos/README.md` aponta para eles.
- `docs/user/` (capítulos do ebook) fica no lugar e passa a apontar para as páginas novas.

#### Dúvidas abertas

Nenhuma.

### 3. Escopo e atores

#### Incluído

- Gerador `scripts/docs-catalog.ts` (`bun run docs:catalog`, `--check`) com o bloco de fatos de cada item e kit, lido do mesmo catálogo que o binário usa.
- Extensão de `shared/docs/coverage.ts` e `scripts/docs-coverage.ts` com a linha das docs do GitHub.
- Páginas novas em pt-BR e inglês: `comecar`, `conceitos`, `edicoes`, `itens`, `kits`, `comandos`, com `README.md` em cada pasta.
- `docs/guias/` e `docs/en/guides/` viram `edicoes/<edição>/` e `editions/<edition>/`; os links do repositório são atualizados.
- Correção do texto velho (Laravel CLI) nas docs e nos manuais por edição.
- `README.md` da raiz e `CONTRIBUTING.md` apontam para a nova entrada.
- Skill `setupvibe-docs` atualizada com as camadas novas.

#### Fora de escopo

- Site `/docs/setupvibe/`: vem depois, em trabalho próprio do website.
- Mudança de comportamento do binário.

#### Atores

Pessoa que instala e usa o SetupVibe; pessoa que contribui com o repositório; agentes que leem as docs.

### 4. Princípios e restrições do projeto

O código é a fonte; nada de fato inventado; pt-BR e inglês com a mesma estrutura; Markdown no `.markdownlint.json`; sem travessão como pontuação; cada fato em um lugar.

### 5. Histórias de usuário

#### US-001 — Uma página por item (P1)

Como pessoa que usa o SetupVibe, quero abrir no GitHub a página de qualquer item instalado e ver o que ele é, como o SetupVibe o instala na minha edição, como usar no dia a dia e como remover.

#### US-002 — Guias por edição e tutoriais de kit (P1)

Como pessoa que vai preparar uma máquina, quero o passo a passo de instalação e configuração da minha edição e o tutorial de cada kit.

#### US-003 — Conceitos e mapa (P2)

Como pessoa nova no SetupVibe, quero entender o mise, os kits, os perfis, os canais e a forma de instalar, e achar a referência de cada command.

#### US-004 — Cobertura que não regride (P1)

Como mantenedor, quero que um item, kit ou edição novo sem página derrube o `docs:coverage`.

### 6. Cenários BDD de aceite

#### AC-001 — Página de cada item

**Cobre**: US-001, US-004, FR-001, FR-002, FR-006, FR-007, NFR-001, NFR-002

```gherkin
@US-001 @US-004 @FR-001 @FR-002 @FR-006 @FR-007 @NFR-001 @NFR-002 @AC-001
Feature: Página por item

  Scenario: Todo item do catálogo tem página nos dois idiomas
    Given o catálogo das sete edições
    When rodo bun run docs:coverage
    Then cada item tem docs/itens/<categoria>/<item>.md e docs/en/items/<categoria>/<item>.md
    And cada página tem o bloco de fatos igual ao que bun run docs:catalog gera
```

#### AC-002 — Tutorial de cada kit

**Cobre**: US-002, US-004, FR-002, FR-003, FR-006, NFR-001, NFR-002

```gherkin
@US-002 @US-004 @FR-002 @FR-003 @FR-006 @NFR-001 @NFR-002 @AC-002
Feature: Tutorial por kit

  Scenario: Todo kit tem tutorial nos dois idiomas
    Given os kits de shared/bundles.json
    When rodo bun run docs:coverage
    Then cada kit tem docs/kits/<kit>.md e docs/en/kits/<kit>.md com o bloco de fatos em dia
```

#### AC-003 — Guias por edição

**Cobre**: US-002, US-003, FR-004, FR-005, FR-006, NFR-002

```gherkin
@US-002 @US-003 @FR-004 @FR-005 @FR-006 @NFR-002 @AC-003
Feature: Guias por edição

  Scenario: Cada edição tem pasta com instalação e configuração
    Given as sete edições
    When abro docs/edicoes/<edição>/ e docs/en/editions/<edição>/
    Then há README.md, instalacao.md e configuracao.md com os passos em ordem e os links para a referência
```

#### AC-004 — Pastas e links

**Cobre**: US-001, US-002, US-003, FR-001, FR-003, FR-004, FR-005, FR-006, NFR-002

```gherkin
@US-001 @US-002 @US-003 @FR-001 @FR-003 @FR-004 @FR-005 @FR-006 @NFR-002 @AC-004
Feature: Navegação pelo GitHub

  Scenario: Toda pasta tem README e todo link resolve
    Given a árvore de docs/
    When rodo bun run docs:coverage
    Then toda pasta tem README.md
    And todo link relativo aponta para um arquivo ou âncora existente
```

#### AC-005 — Conceitos

**Cobre**: US-003, FR-005, FR-007, NFR-001

```gherkin
@US-003 @FR-005 @FR-007 @NFR-001 @AC-005
Feature: Conceitos

  Scenario: Os conceitos têm página
    Given a pasta docs/conceitos/
    Then há páginas de mise, kits, perfis e inventário, canais e versões, métodos de instalação, shell e PATH, configuração e serviço web e MCP, nos dois idiomas
```

#### AC-006 — Item novo sem página

**Cobre**: US-001, US-002, US-004, FR-001, FR-002, FR-003, FR-004, NFR-001

```gherkin
@US-001 @US-002 @US-004 @FR-001 @FR-002 @FR-003 @FR-004 @NFR-001 @AC-006
Feature: Cobertura que não regride

  Scenario: Item sem página
    Given um item a mais no catálogo e nenhuma página para ele
    When rodo bun run docs:coverage
    Then a linha das docs do GitHub fica abaixo de 100% e o comando sai com 1
```

#### AC-007 — Texto em dia com o código

**Cobre**: US-001, US-003, US-004, FR-001, FR-007, NFR-001

```gherkin
@US-001 @US-003 @US-004 @FR-001 @FR-007 @NFR-001 @AC-007
Feature: Texto em dia

  Scenario: Laravel CLI
    Given a spec 0081
    When leio a página do laravel-installer e os manuais
    Then o item é descrito como Laravel CLI instalado pelo mise, sem pacote global do Composer
```

### 7. Requisitos

#### Funcionais

- **FR-001**: uma página por item em `docs/itens/<categoria>/<item>.md` e `docs/en/items/<categoria>/<item>.md`, com as seções: o que é, edições e versões, como o SetupVibe instala, onde ficam os arquivos, guia prático, configuração, remoção, problemas comuns e links oficiais.
- **FR-002**: `bun run docs:catalog` grava entre `<!-- setupvibe:catalog:start -->` e `<!-- setupvibe:catalog:end -->` os fatos de cada item e kit (edições, versão, política, método e origem por sistema, dependências, verify, kits e perfis); `--check` sai com 1 quando algum bloco está velho; a cobertura exige página e bloco em dia.
- **FR-003**: um tutorial por kit em `docs/kits/<kit>.md` e `docs/en/kits/<kit>.md`, com edições, itens, ordem, comandos de `bundle show`, `bundle install --dry-run` e `bundle install`, conferência e remoção.
- **FR-004**: uma pasta por edição em `docs/edicoes/<edição>/` e `docs/en/editions/<edição>/` com `README.md`, `instalacao.md` e `configuracao.md` (en: `installation.md`, `configuration.md`), passo a passo, com links para a referência da edição.
- **FR-005**: `comecar/`, `conceitos/` e `comandos/` com `README.md`; `docs/README.md` como entrada única.
- **FR-006**: toda pasta de `docs/` tem `README.md`; todo link relativo resolve.
- **FR-007**: o texto das docs e dos manuais bate com o código da dev.96, a começar pelo Laravel CLI.

#### Não funcionais

- **NFR-001**: a cobertura das docs do GitHub entra no `bun run docs:coverage` e no teste `shared/tests/docs-github.test.ts`. **Verificação**: `bun run docs:coverage && bun test shared/tests/docs-github.test.ts`.
- **NFR-002**: Markdown sem erro no `.markdownlint.json` e `bun run validate` verde. **Verificação**: `npx --yes markdownlint-cli2 'docs/**/*.md' && bun run validate`.

#### Erros e casos-limite

- Item que existe só numa edição: a página diz isso e a tabela de edições mostra só ela.
- Item sem guia em `shared/guides/`: a página escreve o guia prático a partir da documentação oficial do item, sem inventar comportamento do SetupVibe.
- Item com método diferente por sistema: a tabela de instalação tem uma linha por sistema.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| N/A | N/A | Trabalho de documentação e de script Bun, sem especialista instalado | N/A |

#### Contexto existente

- `shared/docs/coverage.ts` mede a referência por edição a partir dos registros do binário; `scripts/docs-coverage.ts` imprime a tabela.
- O catálogo de cada edição é lido pelo binário (`--skill inventory`), a partir de `linux/inventory.json`, `omarchy/inventory.json`, `server/inventory.json` e dos catálogos de macOS, Windows e WSL.
- `shared/guides/<item>.json` guarda os guias práticos mostrados na TUI e na web.
- `shared/bundles.json` guarda os 13 kits com textos pt e en.

#### Arquitetura e módulos

- `scripts/docs-catalog.ts` e `shared/docs/catalog-pages.ts`: leem o catálogo de cada edição pelo mesmo código do binário, juntam por id e geram o bloco de fatos de item e de kit nos dois idiomas. Página inexistente é criada com as seções vazias do FR-001.
- `shared/docs/coverage.ts`: nova medição `github` (páginas de item, kit, edição e conceito, bloco em dia, `README.md` por pasta, links relativos).
- Docs em Markdown nas pastas da seção 1.

#### Migrations

Não há banco.

#### Models

Não há.

#### Controllers e casos de uso

`bun run docs:catalog`, `bun run docs:coverage`.

#### Views e experiência

Leitura pelo GitHub; sem tela nova.

#### Queries e repositórios

Não há.

#### Jobs e processamento assíncrono

Não há.

#### Estrutura de arquivos

Novos: `scripts/docs-catalog.ts`, `shared/docs/catalog-pages.ts`, `shared/tests/docs-github.test.ts`, as pastas de `docs/` da seção 1. Alterados: `shared/docs/coverage.ts`, `scripts/docs-coverage.ts`, `package.json` (script `docs:catalog`), `docs/README.md`, `docs/en/README.md`, `README.md`, `CONTRIBUTING.md`, `.agents/skills/setupvibe-docs/`. Movidos: `docs/guias/` e `docs/en/guides/`.

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Página de item | `docs/itens/<categoria>/<item>.md` | bloco gerado em dia, seções do FR-001 | item do catálogo, kits |
| Página de kit | `docs/kits/<kit>.md` | bloco gerado em dia | kit de `shared/bundles.json` |
| Pasta de edição | `docs/edicoes/<edição>/` | `README.md`, instalação, configuração | referência `<edição>/docs/` |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Bloco de fatos | em dia | catálogo muda | velho | `docs:catalog --check` sai com 1 até regenerar |

#### Migração e retenção

`docs/guias/` e `docs/en/guides/` saem; o conteúdo vai para as pastas de edição.

### 10. Interfaces e contratos

#### Interface para pessoas

Não se aplica: documentação em Markdown lida pelo GitHub, sem tela nova.

#### Stack e convenções de interface

Markdown do GitHub, `.markdownlint.json`.

#### Telas e responsabilidades

Não se aplica.

#### Contratos

- `bun run docs:catalog [--check]`: 0 em dia ou gravado; 1 com bloco velho no `--check`.
- `bun run docs:coverage`: linha `github` por idioma, 1 abaixo de 100%.

### 11. Estratégia TDD

Testes em `shared/tests/docs-github.test.ts`, sem rede: geração do bloco de um item e de um kit a partir de dados fixos, detecção de página ausente, de bloco velho, de pasta sem `README.md` e de link quebrado. RED antes do gerador e da medição.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Integração | `bun run docs:coverage` | Passed: bun run validate 1968 pass, 0 fail; docs:coverage 100% (2026-12-19) |
| FR-002 | AC-001 | Unidade | `shared/tests/docs-github.test.ts` | Passed: bun run validate 1968 pass, 0 fail; docs:coverage 100% (2026-12-19) |
| FR-003 | AC-002 | Integração | `bun run docs:coverage` | Passed: bun run validate 1968 pass, 0 fail; docs:coverage 100% (2026-12-19) |
| FR-004 | AC-003 | Integração | `bun run docs:coverage` | Passed: bun run validate 1968 pass, 0 fail; docs:coverage 100% (2026-12-19) |
| FR-005 | AC-005 | Integração | `bun run docs:coverage` | Passed: bun run validate 1968 pass, 0 fail; docs:coverage 100% (2026-12-19) |
| FR-006 | AC-004 | Unidade | `shared/tests/docs-github.test.ts` | Passed: bun run validate 1968 pass, 0 fail; docs:coverage 100% (2026-12-19) |
| FR-002 | AC-006 | Unidade | `shared/tests/docs-github.test.ts` | Passed: bun run validate 1968 pass, 0 fail; docs:coverage 100% (2026-12-19) |
| FR-007 | AC-007 | Revisão | `grep` do texto antigo em `docs/` e `<edição>/docs/` | Passed: bun run validate 1968 pass, 0 fail; docs:coverage 100% (2026-12-19) |
| NFR-001 | AC-006 | Regressão | `bun run docs:coverage` | Passed: bun run validate 1968 pass, 0 fail; docs:coverage 100% (2026-12-19) |
| NFR-002 | AC-004 | Regressão | `bun run validate` e markdownlint | Passed: bun run validate 1968 pass, 0 fail; docs:coverage 100% (2026-12-19) |

### 13. Validações

```bash
(cd setupvibe && bun test shared/tests/docs-github.test.ts)
(cd setupvibe && bun run docs:catalog --check)
(cd setupvibe && bun run docs:coverage)
(cd setupvibe && npx --yes markdownlint-cli2 'docs/**/*.md')
(cd setupvibe && bun run validate)
```

#### Gate do Ato I — Definição

Passed: escopo, histórias, cenários e requisitos revisados em 19/12/2026.

#### Gate do Ato II — Plano

Passed: plano técnico, testes e tarefas revisados em 19/12/2026.

#### Gate do Ato III — Entrega

Passed: tarefas fechadas com evidência, validate 1968 pass e 0 fail, docs:coverage 100% com a linha github, teste em contêiner Debian 13 com systemd verde (19/12/2026).

### 14. Tarefas

- [x] T001 [TEST] [TDD] [US-004] Escrever testes do bloco gerado de item e kit em `shared/tests/docs-github.test.ts` — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, NFR-001, NFR-002, AC-001, AC-002 — Depends: none
  - [x] **PREP**: Ler as fontes da tarefa no código e na spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docs-github.test.ts` e `bun run docs:coverage`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: RED no lote 1 antes do gerador; GREEN com 13 casos (commit 6827789).
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

  <!-- specsfy:evidence {"task":"T001","refs":["US-001","US-002","US-003","US-004","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","NFR-001","NFR-002","AC-001","AC-002"],"files":["shared/tests/docs-github.test.ts"],"commands":[{"run":"bun test shared/tests/docs-github.test.ts","exit":0}]} -->

- [x] T002 [TEST] [TDD] [US-004] Escrever testes de página ausente e bloco velho em `shared/tests/docs-github.test.ts` — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, NFR-001, NFR-002, AC-006 — Depends: none
  - [x] **PREP**: Ler as fontes da tarefa no código e na spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docs-github.test.ts` e `bun run docs:coverage`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Página ausente e bloco velho recusados; GREEN no lote 1 (6827789).
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

  <!-- specsfy:evidence {"task":"T002","refs":["US-001","US-002","US-003","US-004","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","NFR-001","NFR-002","AC-006"],"files":["shared/tests/docs-github.test.ts"],"commands":[{"run":"bun test shared/tests/docs-github.test.ts","exit":0}]} -->

- [x] T003 [TEST] [TDD] [US-003] Escrever testes de pasta sem README e link quebrado em `shared/tests/docs-github.test.ts` — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, NFR-001, NFR-002, AC-004 — Depends: none
  - [x] **PREP**: Ler as fontes da tarefa no código e na spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docs-github.test.ts` e `bun run docs:coverage`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Pasta sem README e link quebrado recusados; GREEN no lote 1 (6827789).
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

  <!-- specsfy:evidence {"task":"T003","refs":["US-001","US-002","US-003","US-004","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","NFR-001","NFR-002","AC-004"],"files":["shared/tests/docs-github.test.ts"],"commands":[{"run":"bun test shared/tests/docs-github.test.ts","exit":0}]} -->

- [x] T012 [TEST] [TDD] [US-002] Escrever testes das pastas de edição e das páginas de conceito em `shared/tests/docs-github.test.ts` — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, NFR-001, NFR-002, AC-003, AC-005 — Depends: none
  - [x] **PREP**: Ler as fontes da tarefa no código e na spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docs-github.test.ts` e `bun run docs:coverage`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Pastas das sete edições e conceitos cobertos; GREEN após o lote 3 (debb110).
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

  <!-- specsfy:evidence {"task":"T012","refs":["US-001","US-002","US-003","US-004","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","NFR-001","NFR-002","AC-003","AC-005"],"files":["shared/tests/docs-github.test.ts"],"commands":[{"run":"bun test shared/tests/docs-github.test.ts","exit":0}]} -->

- [x] T013 [TEST] [TDD] [US-001] Escrever teste que recusa o texto do instalador do Laravel pelo Composer em `shared/tests/docs-github.test.ts` — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, NFR-001, NFR-002, AC-007 — Depends: none
  - [x] **PREP**: Ler as fontes da tarefa no código e na spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docs-github.test.ts` e `bun run docs:coverage`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: findLegacyLaravelInstaller recusa o texto do Composer; zerado no lote 9 (52fc65c).
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

  <!-- specsfy:evidence {"task":"T013","refs":["US-001","US-002","US-003","US-004","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","NFR-001","NFR-002","AC-007"],"files":["shared/tests/docs-github.test.ts"],"commands":[{"run":"bun test shared/tests/docs-github.test.ts","exit":0}]} -->

- [x] T004 [CODE] [US-004] Implementar `scripts/docs-catalog.ts`, `shared/docs/catalog-pages.ts` e a medição `github` em `shared/docs/coverage.ts` — Refs: US-001, US-004, FR-002, FR-006, NFR-001, AC-001, AC-002, AC-004, AC-006 — Depends: T001, T002, T003, T012, T013
  - [x] **PREP**: Ler as fontes da tarefa no código e na spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docs-github.test.ts` e `bun run docs:coverage`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Gerador e medição github (6827789); linha github obrigatória desde 62a3cc7.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

  <!-- specsfy:evidence {"task":"T004","refs":["US-001","US-004","FR-002","FR-006","NFR-001","AC-001","AC-002","AC-004","AC-006"],"files":["scripts/docs-catalog.ts","shared/docs/catalog-pages.ts","shared/docs/coverage.ts","scripts/docs-coverage.ts"],"commands":[{"run":"bun run docs:catalog --check","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T005 [DOC] [US-003] Escrever `docs/README.md`, `comecar/`, `conceitos/` e `comandos/` em pt-BR e inglês — Refs: US-003, FR-005, FR-006, AC-004, AC-005 — Depends: T001, T002, T003, T012, T013, T004
  - [x] **PREP**: Ler as fontes da tarefa no código e na spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docs-github.test.ts` e `bun run docs:coverage`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Entrada, começar, conceitos e comandos em pt-BR e en (41f08b2).
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

  <!-- specsfy:evidence {"task":"T005","refs":["US-003","FR-005","FR-006","AC-004","AC-005"],"files":["docs/README.md","docs/comecar/README.md","docs/conceitos/README.md","docs/comandos/README.md"],"commands":[{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T006 [DOC] [US-002] Escrever as pastas das sete edições em `docs/edicoes/<edição>/instalacao.md` e `docs/en/editions/<edição>/installation.md`, com configuração passo a passo — Refs: US-002, FR-004, FR-006, NFR-002, AC-003 — Depends: T001, T002, T003, T012, T013, T004
  - [x] **PREP**: Ler as fontes da tarefa no código e na spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docs-github.test.ts` e `bun run docs:coverage`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Sete edições com instalação, configuração e uso diário (debb110).
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

  <!-- specsfy:evidence {"task":"T006","refs":["US-002","FR-004","FR-006","NFR-002","AC-003"],"files":["docs/edicoes/linux/instalacao.md","docs/en/editions/linux/installation.md"],"commands":[{"run":"bun test shared/tests/docs-github.test.ts shared/tests/remote-docs.test.ts","exit":0}]} -->

- [x] T007 [DOC] [US-001] Escrever as páginas de item das categorias system, languages, terminal e shell em `docs/itens/<categoria>/<item>.md` e `docs/en/items/<categoria>/<item>.md` — Refs: US-001, FR-001, FR-007, AC-001, AC-007 — Depends: T001, T002, T003, T012, T013, T004
  - [x] **PREP**: Ler as fontes da tarefa no código e na spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docs-github.test.ts` e `bun run docs:coverage`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Páginas de system, languages, terminal e shell (98df0e0, a831abd).
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

  <!-- specsfy:evidence {"task":"T007","refs":["US-001","FR-001","FR-007","AC-001","AC-007"],"files":["docs/itens/system/README.md","docs/itens/languages/README.md","docs/itens/terminal/README.md","docs/itens/shell/README.md"],"commands":[{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T008 [DOC] [US-001] Escrever as páginas de item das demais categorias em `docs/itens/<categoria>/<item>.md` e `docs/en/items/<categoria>/<item>.md` — Refs: US-001, FR-001, FR-007, AC-001, AC-007 — Depends: T001, T002, T003, T012, T013, T004
  - [x] **PREP**: Ler as fontes da tarefa no código e na spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docs-github.test.ts` e `bun run docs:coverage`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Demais categorias (929e301), Docker e Portainer refeitos pela spec 0084 (625cac7).
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

  <!-- specsfy:evidence {"task":"T008","refs":["US-001","FR-001","FR-007","AC-001","AC-007"],"files":["docs/itens/devops/README.md","docs/itens/network/README.md","docs/itens/ai/README.md","docs/itens/remote/README.md","docs/itens/promovaweb/README.md","docs/itens/security/README.md"],"commands":[{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T009 [DOC] [US-002] Escrever os 13 tutoriais de kit em `docs/kits/<kit>.md` e `docs/en/kits/<kit>.md` — Refs: US-002, FR-003, AC-002 — Depends: T001, T002, T003, T012, T013, T004
  - [x] **PREP**: Ler as fontes da tarefa no código e na spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docs-github.test.ts` e `bun run docs:coverage`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: 13 tutoriais de kit em pt-BR e en (68fee6a).
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

  <!-- specsfy:evidence {"task":"T009","refs":["US-002","FR-003","AC-002"],"files":["docs/kits/README.md","docs/en/kits/README.md"],"commands":[{"run":"bun run docs:catalog --check","exit":0}]} -->

- [x] T010 [DOC] [US-001] Corrigir o texto velho dos manuais por edição e de `docs/user/`, atualizar a skill `setupvibe-docs`, `README.md` e `CONTRIBUTING.md` — Refs: US-001, US-003, FR-006, FR-007, AC-004, AC-007 — Depends: T001, T002, T003, T012, T013, T005, T006, T007, T008, T009
  - [x] **PREP**: Ler as fontes da tarefa no código e na spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docs-github.test.ts` e `bun run docs:coverage`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Edição por sistema, Laravel CLI, README, CONTRIBUTING e skill (52fc65c, 62a3cc7).
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

  <!-- specsfy:evidence {"task":"T010","refs":["US-001","US-003","FR-006","FR-007","AC-004","AC-007"],"files":["docs/user/03-itens-e-versoes.md","README.md","CONTRIBUTING.md",".agents/skills/setupvibe-docs/SKILL.md"],"commands":[{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T011 [TEST] [US-004] Rodar `docs:catalog --check`, `docs:coverage`, markdownlint e `bun run validate` e gerar o ebook em `ebook/` — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, NFR-001, NFR-002, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007 — Depends: T010
  - [x] **PREP**: Ler as fontes da tarefa no código e na spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docs-github.test.ts` e `bun run docs:coverage`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Catálogo, cobertura 100% com a linha github obrigatória, markdownlint, validate e ebook v2.0.0-dev.97 gerado.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

  <!-- specsfy:evidence {"task":"T011","refs":["US-001","US-002","US-003","US-004","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","NFR-001","NFR-002","AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007"],"files":["ebook/SetupVibe-Guia-v2.0.0-dev.97.pdf","ebook/SetupVibe-Guia-v2.0.0-dev.97.epub","scripts/docs-coverage.ts"],"commands":[{"run":"bun run docs:catalog --check","exit":0},{"run":"bun run docs:coverage","exit":0},{"run":"bun run ebook","exit":0},{"run":"bun run validate","exit":0}]} -->


### 15. Ordem de execução

Lote 1: T001, T002, T003, T012, T013 e T004. Lote 2: T005. Lote 3: T006. Lote 4: T007. Lote 5: T008. Lote 6: T009. Lote 7: T010. Fechamento: T011 pelo orquestrador. Um lote por vez, com o agy `gemini-4-neon-medium`.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

Binário dev.96 compilado em `dist/setupvibe`.

#### Riscos

- Volume: cerca de 250 páginas novas por idioma. Mitigação: o bloco de fatos sai do gerador e os lotes são revisados por amostra e pelos testes.
- Texto inventado sobre ferramentas de terceiros. Mitigação: guia prático a partir de `shared/guides/` e da documentação oficial citada na página.

#### Suposições

O catálogo do binário dev.96 é a fonte dos itens; o que só máquina real confirma é dito como limite.

### 17. Decisões

- Pastas em pt-BR na raiz de `docs/` e em inglês em `docs/en/`, com nomes de pasta no idioma.
- A referência de commands continua por edição; `comandos/` é índice.
- `docs/comandos.md`, `docs/en/commands.md` e `docs/user/` ficam no lugar.

### 18. Definition of Done

- T001 a T011 marcadas, `docs:coverage` com a linha `github` em 100%, `docs:catalog --check` limpo, markdownlint e `validate` verdes.
- Delivery Gate com a evidência registrada nesta spec.
