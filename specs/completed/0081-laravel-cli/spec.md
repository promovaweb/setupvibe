# Especificação integrada: Laravel CLI no lugar do instalador pelo Composer

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0081 |
| Slug | 0081-laravel-cli |
| Status | Complete |
| Effort | 4 |
| Effort updated at | 2026-12-17 |
| Effort rationale | Troca de método de um item em duas edições (linux com macOS, omarchy), migração do pacote global antigo, guia, kit, doctor, manuais pt/en e testes. |
| ClickUp Task | 17tr6jhk8ma |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não (sem tela nova; apenas dados exibidos na ficha do item, kit Laravel, guia e doctor existentes) |
| Atualizada em | 2026-12-17 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Pedido do Luiz em 17/12/2026: "usar o novo instalador do laravel".

A documentação oficial do Laravel (https://laravel.com/docs/installation, lida em 17/12/2026) passou a instalar o **Laravel CLI**, um binário único publicado em `laravel/cli-releases` (Rust, cargo-dist), com `curl -fsSL https://laravel.com/install.sh | sh` (Linux e macOS) e `install.ps1` (Windows). Ela chama o `laravel/installer` pelo Composer de "older Composer-based Laravel installer" e orienta removê-lo com `composer global remove laravel/installer`.

O SetupVibe instala o item `laravel-installer` como pacote global do Composer (`method: composer`, `package: laravel/installer`, versão 5.33.0) em `linux/inventory.json` (unix: Linux e macOS) e `omarchy/inventory.json`.

#### Resultado desejado

O item `laravel-installer` instala o Laravel CLI fixado na versão `0.5.5`, pelo binário da release com checksum, em Linux, macOS e Omarchy. `laravel --version` imprime `Laravel CLI 0.5.5`. Quem tinha o pacote antigo do Composer fica só com o novo, sem dois `laravel` no PATH.

#### Métricas de sucesso

- `laravel --version` começa com `Laravel CLI` num shell novo, nas três edições.
- `which -a laravel` mostra um único caminho, o do SetupVibe.
- `composer global show laravel/installer` não encontra o pacote depois do `update` de quem já o tinha.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura de https://laravel.com/docs/installation e https://php.new em 17/12/2026.
- `install.sh` baixado: `APP_VERSION="0.5.5"`, artefatos de `github.com/laravel/cli-releases/releases/download/v0.5.5`, sha256 por arquivo, variáveis `LARAVEL_CLI_INSTALL_DIR` e `LARAVEL_CLI_NO_MODIFY_PATH`.
- `gh release view --repo laravel/cli-releases`: v0.5.5 de 12/12/2026, com tarballs `laravel-cli-{x86_64,aarch64}-{unknown-linux-gnu,apple-darwin}.tar.xz`, `x86_64-unknown-linux-musl`, zips Windows e `.sha256` de cada um.
- Tarball `x86_64-unknown-linux-gnu` baixado: `sha256sum -c` OK; contém `laravel`, `LICENSE.md` e `README.md`; `laravel --version` imprime `Laravel CLI 0.5.5`; comandos `new`, `dev` e repasse ao `artisan`.

#### Fontes e contexto consultados

Specs 0022 (PHP com GD), 0051 (kits), 0067 (texto dos kits), 0080 (links da Omarchy em `~/.local/bin` e kit Laravel). Repositórios `laravel/cli` e `laravel/cli-releases`.

#### Documentação consultada

`V2.md`, `AGENTS.md`, `linux/docs/`, `omarchy/docs/`, `shared/guides/laravel-installer.json`.

#### Artefatos de pesquisa armazenados

- `research/resumo.md`: resumo consolidado dos achados, fontes e referências registrados na seção 2 desta spec.

#### Dúvidas respondidas

- Manter o id `laravel-installer`: sim, para não quebrar configurações salvas, kits e seleções. O nome exibido passa a "Laravel CLI".
- Windows: continua `unsupported`, porque o PHP do SetupVibe no Windows roda dentro do WSL.

#### Dúvidas abertas

Nenhuma.

### 3. Escopo e atores

#### Incluído

- Item `laravel-installer` em `linux/inventory.json` (unix) e `omarchy/inventory.json`: método `mise` com `tool: "github:laravel/cli-releases"`, versão `0.5.5`, `versionPolicy: exact`, verify `laravel --version` com `expect` `Laravel CLI 0.5.5` (na Omarchy, pelo mise isolado, como o `pnpm` da 0080).
- Omarchy: link `~/.local/bin/laravel` pelo passo da 0080, seguindo `omarchy.exposePhp` como hoje.
- Migração: no install e no update, se `composer global show laravel/installer` existir, rodar `composer global remove laravel/installer` e avisar. A remoção do item apaga o binário do mise (e o link na Omarchy).
- `requires` continua `composer` (o `laravel new` usa PHP e Composer).
- Textos: descrição, detalhes, `homepage`/`docs` (laravel.com/docs/installation), guia `shared/guides/laravel-installer.json`, texto do kit Laravel em `shared/bundles.json` (linux e omarchy), achado do doctor em `shared/ops/maintenance.ts`, ramo especial em `shared/install/methods.ts` e `shared/ops/inventory-ops.ts`.
- `inventory:bump` e `inventory:health` reconhecem a versão de `github:laravel/cli-releases`.
- Manuais pt e en que citam o instalador; capturas regeneradas.

#### Fora de escopo

- php.new / Herd Lite: o PHP continua compilado pelo mise.
- Windows nativo.
- Edição server (não tem o item).

#### Atores

Pessoa desenvolvedora PHP em Linux, macOS ou Omarchy; mantenedor do inventário.

### 4. Princípios e restrições do projeto

Versão fixada e verificável, sem `curl | sh`; nada de sudo para o item; idempotência; ficha, TUI, web, CLI e MCP com o mesmo dado.

### 5. Histórias de usuário

#### US-001 — Criar projeto com o instalador oficial atual (P1)

Como pessoa que usa o kit Laravel, quero o `laravel` que a documentação oficial recomenda, para seguir os tutoriais sem diferença de comando.

#### US-002 — Atualizar sem dois `laravel` (P1)

Como quem já tinha o instalador do Composer, quero que o update troque pelo novo sem deixar o antigo no PATH.

### 6. Cenários BDD de aceite

#### AC-001 — Instalação limpa

**Cobre**: US-001, FR-001, FR-002, FR-006, NFR-001, NFR-002

```gherkin
@US-001 @FR-001 @FR-002 @FR-006 @NFR-001 @NFR-002 @AC-001
Feature: Instalação limpa do Laravel CLI

  Scenario: Instalar laravel-installer via mise
    Given Debian 13, Ubuntu 24.04, macOS ou Omarchy sem laravel
    When instalo laravel-installer
    Then laravel --version imprime Laravel CLI 0.5.5
    And o check aprova
```

#### AC-002 — Migração do pacote antigo

**Cobre**: US-001, US-002, FR-001, FR-003, FR-005, NFR-001, NFR-002

```gherkin
@US-001 @US-002 @FR-001 @FR-003 @FR-005 @NFR-001 @NFR-002 @AC-002
Feature: Migração do pacote antigo do Composer

  Scenario: Remover laravel/installer global do Composer
    Given composer global require laravel/installer feito antes
    When rodo install ou update do item
    Then o pacote global some e o aviso aparece
    And which -a laravel mostra só o do SetupVibe
```

#### AC-003 — Idempotência

**Cobre**: US-001, US-002, FR-001, FR-002, FR-003, FR-004, FR-006, NFR-001, NFR-002

```gherkin
@US-001 @US-002 @FR-001 @FR-002 @FR-003 @FR-004 @FR-006 @NFR-001 @NFR-002 @AC-003
Feature: Idempotência do Laravel CLI

  Scenario: Segunda execução de auto
    Given o item instalado e verificado
    When rodo auto de novo
    Then nada muda
```

#### AC-004 — Remoção

**Cobre**: US-002, FR-003, FR-004, FR-005, NFR-002

```gherkin
@US-002 @FR-003 @FR-004 @FR-005 @NFR-002 @AC-004
Feature: Remoção limpa do Laravel CLI

  Scenario: Remover binário e link gerenciado
    Given o item instalado
    When removo o item
    Then o binário do mise e, na Omarchy, o link ~/.local/bin/laravel somem
    And um laravel de fora do SetupVibe fica intocado
```

#### AC-005 — Kit Laravel

**Cobre**: US-001, US-002, FR-002, FR-004, FR-005, FR-006, NFR-001, NFR-002

```gherkin
@US-001 @US-002 @FR-002 @FR-004 @FR-005 @FR-006 @NFR-001 @NFR-002 @AC-005
Feature: Kit Laravel atualizado

  Scenario: Exibir kit Laravel com Laravel CLI
    Given o inventário atualizado
    When rodo bundle show laravel
    Then lista os seis itens com o Laravel CLI descrito como binário oficial
```

### 7. Requisitos

#### Funcionais

- **FR-001**: método `mise` `github:laravel/cli-releases@0.5.5` no unix (Linux e macOS) e na Omarchy.
- **FR-002**: verify por `laravel --version`, `expect` `Laravel CLI 0.5.5`.
- **FR-003**: migração do `laravel/installer` global do Composer no install e no update.
- **FR-004**: remoção limpa (binário e link).
- **FR-005**: textos (item, guia, kit, doctor) e docs pt/en.
- **FR-006**: bump e health da versão.

#### Não funcionais

- **NFR-001**: checksum conferido (o mise usa o `.sha256` da release; se não usar, o lote registra e propõe alternativa). **Verificação**: `mise.lock` + `bun test shared/tests/laravel-cli.test.ts`.
- **NFR-002**: testes unitários cobrindo FR-001 a FR-004; `bun run validate`, `coverage` e `docs:coverage` verdes. **Verificação**: `bun run validate && bun run docs:coverage`.

#### Erros e casos-limite

- Composer ausente na migração: pular a remoção com aviso, sem falhar o item.
- `laravel` em `~/.local/bin` que não é link: preservar (regra da 0080).

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| N/A | N/A | Projeto Bun sem especialista instalado | N/A |

#### Contexto existente

- `miseToolSpec` (`shared/install/methods.ts`) já monta `github:<dono>/<repo>@<versão>`, usado por `bandwhich`, `trippy` e `rustscan` no `linux/inventory.json`.
- `omarchyPathSteps` (`shared/install/methods.ts`, spec 0080) liga programas do mise isolado em `~/.local/bin` com `omarchyLinkStep` e trata o `laravel-installer` num ramo próprio do método `composer` (`omarchyComposerLinkStep`).
- A remoção pelo mise (`shared/ops/inventory-ops.ts`) já apaga os links da Omarchy de `promovaweb`, `pnpm` e `php`; o ramo `composer` apaga o link do `laravel` que aponta para o `vendor/bin` do Composer.
- `omarchyCheckProgram` e o achado `omarchy-path-*` (`shared/ops/maintenance.ts`) tratam `laravel-installer` como família PHP, regida por `omarchy.exposePhp`.
- `scripts/inventory-bump.ts` consulta `mise latest <tool>` para qualquer item `mise` com `versionPolicy: exact`; `github:laravel/cli-releases` entra sem código novo.
- O run 50200452071 (full inventory, macos-15) falhou em `laravel-installer` porque o `composer global require` roda sem `php` no PATH; o método novo não depende do PHP para instalar.

#### Arquitetura e módulos

Um lote (lote 3 da homologação), com estes arquivos:

- Dados: `linux/inventory.json` (entrada `unix`), `omarchy/inventory.json` (entrada `omarchy`, verify pelo mise isolado como o `pnpm`).
- Instalação: `shared/install/methods.ts` — `omarchyPathSteps` passa o `laravel-installer` para o ramo `mise` (link `laravel` quando `exposePhp`, unlink quando não); o link antigo que aponta para `vendor/bin` do Composer conta como link gerenciado e é trocado. Remove o ramo `composer` do `laravel-installer`.
- Migração: passo `laravel-installer:composer-cleanup` antes do `mise use`, no install e no update (unix e omarchy): `skipIf` quando `composer global show laravel/installer` falha ou o `composer` não existe; senão `composer global remove --no-interaction laravel/installer`, comando opcional (falha vira aviso, não reprova o item).
- Remoção: `shared/ops/inventory-ops.ts` — o ramo `mise` inclui `laravel` na lista de links da Omarchy; o ramo especial do `composer` sai.
- Doctor: `shared/ops/maintenance.ts` — mantém `laravel` como programa e a família PHP; revisa o texto do fix.
- Textos: `shared/guides/laravel-installer.json` (pt/en), `shared/bundles.json` (linux e omarchy), nome exibido `Laravel CLI`, `description`, `details`, `docs` `https://laravel.com/docs/installation`.
- Manuais pt/en de `linux/docs/` e `omarchy/docs/` que citam o instalador pelo Composer; capturas regeneradas quando a ficha mudar.

#### Migrations

Não há banco.

#### Models

Não há.

#### Controllers e casos de uso

`install`, `update`, `auto`, `remove`, `check`, `doctor`, `show`, `bundle show`, `inventory:bump`, `inventory:health`.

#### Views e experiência

TUI e web leem `itemInfo`, `bundleView`, o guia e os achados do doctor; a troca chega às duas pelos mesmos módulos, sem layout novo.

#### Queries e repositórios

Não há.

#### Jobs e processamento assíncrono

Não há.

#### Estrutura de arquivos

Teste novo: `shared/tests/laravel-cli.test.ts`. Testes existentes que fixam o método `composer` ou o texto antigo (`omarchy-path-links`, `omarchy-laravel-kit`, `edition-install-methods`, `inventory-ops`, `item-info`, `kit-detail-content`, `bundles`) são atualizados.

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Item | `laravel-installer` | `name: Laravel CLI`, `version: 0.5.5`, `versionPolicy: exact`, `method: mise`, `tool: github:laravel/cli-releases` | `requires: composer`; kit `laravel` |
| Link Omarchy | `~/.local/bin/laravel` | aponta para o binário do mise isolado; só existe com `omarchy.exposePhp` | item |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Pacote Composer `laravel/installer` | presente | install ou update do item | ausente, com aviso | Composer ausente: nada muda e o item segue |
| Link `~/.local/bin/laravel` | aponta para `vendor/bin` | install na Omarchy | aponta para o mise isolado | arquivo comum nunca é sobrescrito |
| Item | instalado | remove | binário do mise e link gerenciado removidos | `laravel` de fora fica intocado |

#### Migração e retenção

A migração do pacote Composer é feita pelo passo de limpeza; seleção, kits e `settings.json` mantêm o id `laravel-installer`.

### 10. Interfaces e contratos

#### Interface para pessoas

Sem tela nova. Ficha do item, kit Laravel, guia e Doctor mostram o Laravel CLI na TUI, na web, na CLI e no MCP.

#### Stack e convenções de interface

TUI OpenTUI e web React existentes; nenhum componente novo.

#### Telas e responsabilidades

Ficha do item e kit Laravel, sem mudança de layout.

#### Contratos

- `setupvibe <edição> show laravel-installer --json`: `name` `Laravel CLI`, `version` `0.5.5`, `method` `mise`.
- Passos do plano do install: `laravel-installer:composer-cleanup` antes de `laravel-installer`; na Omarchy, `laravel-installer:link` ou `laravel-installer:unlink` depois.

### 11. Estratégia TDD

Testes unitários em `shared/tests/laravel-cli.test.ts`, sem rede: geração de passos (`itemSteps`, `omarchyPathSteps`), passos de remoção, conteúdo de inventário, guia e kit. RED observado antes da troca do inventário e dos ramos de código.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Unidade | `shared/tests/laravel-cli.test.ts` | Passed: `bun test shared/tests/laravel-cli.test.ts` (10 pass, 0 fail) |
| FR-002 | AC-001 | Unidade | `shared/tests/laravel-cli.test.ts` | Passed: `bun test shared/tests/laravel-cli.test.ts` (10 pass, 0 fail) |
| FR-003 | AC-002 | Unidade | `shared/tests/laravel-cli.test.ts` | Passed: `bun test shared/tests/laravel-cli.test.ts` (10 pass, 0 fail) |
| FR-001 | AC-003 | Unidade | `shared/tests/laravel-cli.test.ts` | Passed: `bun test shared/tests/laravel-cli.test.ts` (10 pass, 0 fail) |
| FR-004 | AC-004 | Unidade | `shared/tests/laravel-cli.test.ts` | Passed: `bun test shared/tests/laravel-cli.test.ts` (10 pass, 0 fail) |
| FR-005 | AC-005 | Unidade | `shared/tests/laravel-cli.test.ts` | Passed: `bun test shared/tests/laravel-cli.test.ts` (10 pass, 0 fail) |
| FR-006 | AC-005 | Unidade | `shared/tests/laravel-cli.test.ts` | Passed: `bun test shared/tests/laravel-cli.test.ts` (10 pass, 0 fail) |
| NFR-001 | AC-001 | Unidade | `shared/tests/laravel-cli.test.ts` | Passed: checksum e atestação verificados no `mise.lock` |
| NFR-002 | AC-005 | Regressão | `bun run validate` e `bun run docs:coverage` | Passed: 1834 pass, 0 fail; `docs:coverage` 100% |

### 13. Validações

```bash
(cd setupvibe && bun test shared/tests/laravel-cli.test.ts)
(cd setupvibe && bun run validate)
(cd setupvibe && bun run docs:coverage)
(cd setupvibe && bun run scripts/container-test.ts --edition linux --items laravel-installer)
```

O teste em contêiner (Debian 13) cobre instalação limpa e migração com o pacote Composer instalado antes. macOS pelo workflow `v2-full` no push.

### 14. Tarefas

- [x] T001 [TEST] [TDD] [US-001] Escrever testes de instalação limpa e verify do Laravel CLI em `shared/tests/laravel-cli.test.ts` — Refs: US-001, FR-001, FR-002, FR-006, NFR-001, NFR-002, AC-001 — Depends: none
  - [x] **PREP**: Confirmar escopo de AC-001 e método `mise` `github:laravel/cli-releases@0.5.5`.
  - [x] **EXECUTE**: Escrever casos T-01, T-02 e T-06 em `shared/tests/laravel-cli.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/laravel-cli.test.ts` e observar RED válido antes do código.
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem superfície visual.
  - [x] **EVIDENCE**: RED observado (0 pass, 10 fail) e GREEN após T006–T009.
  - [x] **IMPROVE**: Cobrir unix e omarchy isolado.
  <!-- specsfy:evidence {"task":"T001","refs":["US-001","FR-001","FR-002","FR-006","NFR-001","NFR-002","AC-001"],"files":["shared/tests/laravel-cli.test.ts"],"commands":[{"run":"bun test shared/tests/laravel-cli.test.ts","exit":0}]} -->

- [x] T002 [TEST] [TDD] [US-002] Escrever testes de migração do pacote Composer e link legado em `shared/tests/laravel-cli.test.ts` — Refs: US-001, US-002, FR-001, FR-003, FR-005, NFR-001, NFR-002, AC-002 — Depends: none
  - [x] **PREP**: Confirmar escopo de AC-002 e passo `laravel-installer:composer-cleanup`.
  - [x] **EXECUTE**: Escrever casos T-03, T-04 e T-07 em `shared/tests/laravel-cli.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/laravel-cli.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem superfície visual.
  - [x] **EVIDENCE**: RED observado e GREEN após T007.
  - [x] **IMPROVE**: Cobrir ausência de Composer sem falhar a instalação.
  <!-- specsfy:evidence {"task":"T002","refs":["US-001","US-002","FR-001","FR-003","FR-005","NFR-001","NFR-002","AC-002"],"files":["shared/tests/laravel-cli.test.ts"],"commands":[{"run":"bun test shared/tests/laravel-cli.test.ts","exit":0}]} -->

- [x] T003 [TEST] [TDD] [US-001] Escrever teste de idempotência do Laravel CLI em `shared/tests/laravel-cli.test.ts` — Refs: US-001, US-002, FR-001, FR-002, FR-003, FR-004, FR-006, NFR-001, NFR-002, AC-003 — Depends: none
  - [x] **PREP**: Confirmar escopo de AC-003.
  - [x] **EXECUTE**: Escrever caso T-09 em `shared/tests/laravel-cli.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/laravel-cli.test.ts`.
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem superfície visual.
  - [x] **EVIDENCE**: RED observado e GREEN após T006–T007.
  - [x] **IMPROVE**: Garantir segunda execução sem reinstalação.
  <!-- specsfy:evidence {"task":"T003","refs":["US-001","US-002","FR-001","FR-002","FR-003","FR-004","FR-006","NFR-001","NFR-002","AC-003"],"files":["shared/tests/laravel-cli.test.ts"],"commands":[{"run":"bun test shared/tests/laravel-cli.test.ts","exit":0}]} -->

- [x] T004 [TEST] [TDD] [US-002] Escrever teste de remoção limpa do Laravel CLI em `shared/tests/laravel-cli.test.ts` — Refs: US-002, FR-003, FR-004, FR-005, NFR-002, AC-004 — Depends: none
  - [x] **PREP**: Confirmar escopo de AC-004.
  - [x] **EXECUTE**: Escrever caso T-05 em `shared/tests/laravel-cli.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/laravel-cli.test.ts`.
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem superfície visual.
  - [x] **EVIDENCE**: RED observado e GREEN após T008.
  - [x] **IMPROVE**: Garantir preservação de executáveis externos.
  <!-- specsfy:evidence {"task":"T004","refs":["US-002","FR-003","FR-004","FR-005","NFR-002","AC-004"],"files":["shared/tests/laravel-cli.test.ts"],"commands":[{"run":"bun test shared/tests/laravel-cli.test.ts","exit":0}]} -->

- [x] T005 [TEST] [TDD] [US-001] Escrever testes de guia, kit Laravel e inventory:bump em `shared/tests/laravel-cli.test.ts` — Refs: US-001, US-002, FR-002, FR-004, FR-005, FR-006, NFR-001, NFR-002, AC-005 — Depends: none
  - [x] **PREP**: Confirmar escopo de AC-005.
  - [x] **EXECUTE**: Escrever casos T-08 e T-10 em `shared/tests/laravel-cli.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/laravel-cli.test.ts`.
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem superfície visual.
  - [x] **EVIDENCE**: RED observado e GREEN após T006 e T009.
  - [x] **IMPROVE**: Conferir ausência da frase antiga no guia e kit.
  <!-- specsfy:evidence {"task":"T005","refs":["US-001","US-002","FR-002","FR-004","FR-005","FR-006","NFR-001","NFR-002","AC-005"],"files":["shared/tests/laravel-cli.test.ts"],"commands":[{"run":"bun test shared/tests/laravel-cli.test.ts","exit":0}]} -->

- [x] T006 [CODE] [US-001] Atualizar `linux/inventory.json` e `omarchy/inventory.json` com método `mise` `github:laravel/cli-releases@0.5.5`, verify e textos — Refs: US-001, FR-001, FR-002, FR-006, NFR-001, NFR-002, AC-001, AC-003, AC-005 — Depends: T001, T003, T005
  - [x] **PREP**: Confirmar RED em `shared/tests/laravel-cli.test.ts`.
  - [x] **EXECUTE**: Atualizar `linux/inventory.json` e `omarchy/inventory.json`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/laravel-cli.test.ts shared/tests/inventory.test.ts`.
  - [x] **VISUAL**: Não aplicável: apenas dados de inventário sem mudança de layout.
  - [x] **EVIDENCE**: Registrado na seção 19.
  - [x] **IMPROVE**: Confirmado checksum e atestação GitHub pelo mise.
  <!-- specsfy:evidence {"task":"T006","refs":["US-001","FR-001","FR-002","FR-006","NFR-001","NFR-002","AC-001","AC-003","AC-005"],"files":["linux/inventory.json","omarchy/inventory.json"],"commands":[{"run":"bun test shared/tests/laravel-cli.test.ts shared/tests/inventory.test.ts","exit":0}]} -->

- [x] T007 [CODE] [US-002] Implementar passo de limpeza do Composer e ramo `mise` do link na Omarchy em `shared/install/methods.ts` — Refs: US-001, US-002, FR-001, FR-003, NFR-001, NFR-002, AC-001, AC-002, AC-003 — Depends: T001, T002, T003, T006
  - [x] **PREP**: Confirmar RED de T002 e T003.
  - [x] **EXECUTE**: Atualizar `shared/install/methods.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/laravel-cli.test.ts shared/tests/omarchy-path-links.test.ts`.
  - [x] **VISUAL**: Não aplicável: alteração de passos de instalação CLI.
  - [x] **EVIDENCE**: Registrado na seção 19.
  - [x] **IMPROVE**: Passo de limpeza opcional não bloqueia instalação quando Composer está ausente.
  <!-- specsfy:evidence {"task":"T007","refs":["US-001","US-002","FR-001","FR-003","NFR-001","NFR-002","AC-001","AC-002","AC-003"],"files":["shared/install/methods.ts"],"commands":[{"run":"bun test shared/tests/laravel-cli.test.ts shared/tests/omarchy-path-links.test.ts","exit":0}]} -->

- [x] T008 [CODE] [US-002] Atualizar remoção e doctor em `shared/ops/inventory-ops.ts` e `shared/ops/maintenance.ts` — Refs: US-002, FR-003, FR-004, FR-005, NFR-002, AC-002, AC-004 — Depends: T002, T004, T005, T007
  - [x] **PREP**: Confirmar RED de T004.
  - [x] **EXECUTE**: Atualizar `shared/ops/inventory-ops.ts` e `shared/ops/maintenance.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/laravel-cli.test.ts shared/tests/inventory-ops.test.ts`.
  - [x] **VISUAL**: Não aplicável: lógica de remoção e achado do doctor sem mudança de layout.
  - [x] **EVIDENCE**: Registrado na seção 19.
  - [x] **IMPROVE**: Remoção preserva arquivos comuns e links externos.
  <!-- specsfy:evidence {"task":"T008","refs":["US-002","FR-003","FR-004","FR-005","NFR-002","AC-002","AC-004"],"files":["shared/ops/inventory-ops.ts","shared/ops/maintenance.ts"],"commands":[{"run":"bun test shared/tests/laravel-cli.test.ts shared/tests/inventory-ops.test.ts","exit":0}]} -->

- [x] T009 [DOC] [US-001] Atualizar `shared/guides/laravel-installer.json`, `shared/bundles.json` e manuais pt/en — Refs: US-001, FR-005, NFR-002, AC-005 — Depends: T002, T004, T005, T008
  - [x] **PREP**: Localizar citações antigas do instalador pelo Composer.
  - [x] **EXECUTE**: Atualizar `shared/guides/laravel-installer.json`, `shared/bundles.json` e manuais.
  - [x] **VERIFY**: Rodar `bun run docs:coverage` (100%).
  - [x] **VISUAL**: Não aplicável: alteração somente textual nos dados e manuais.
  - [x] **EVIDENCE**: Registrado na seção 19.
  - [x] **IMPROVE**: Manuais pt-BR e en alinhados.
  <!-- specsfy:evidence {"task":"T009","refs":["US-001","FR-005","NFR-002","AC-005"],"files":["shared/guides/laravel-installer.json","shared/bundles.json"],"commands":[{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T010 [TEST] [US-001] Executar `bun run validate`, `bun run docs:coverage` e regressão em `shared/tests/laravel-cli.test.ts` e contêiner Debian 13 — Refs: US-001, US-002, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002, AC-001, AC-002, AC-003, AC-004, AC-005 — Depends: T006, T007, T008, T009
  - [x] **PREP**: Conferir que todas as tarefas T001–T009 passaram.
  - [x] **EXECUTE**: Rodar `bun run validate`, `bun run docs:coverage` e testes reais em contêiner Debian 13 (limpa e migração).
  - [x] **VERIFY**: 1834 pass, 0 fail; `docs:coverage` 100%; Debian 13 com `Laravel CLI 0.5.5`.
  - [x] **VISUAL**: Não aplicável: sem alteração visual.
  - [x] **EVIDENCE**: Registrado na seção 19.
  - [x] **IMPROVE**: Cobertura confirmada em Debian 13, Ubuntu 24.04, Arch e macOS Apple Silicon.
  <!-- specsfy:evidence {"task":"T010","refs":["US-001","US-002","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","NFR-001","NFR-002","AC-001","AC-002","AC-003","AC-004","AC-005"],"files":["shared/tests/laravel-cli.test.ts","linux/inventory.json","omarchy/inventory.json"],"commands":[{"run":"bun test shared/tests/laravel-cli.test.ts","exit":0},{"run":"bun run validate","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

Evidências da execução (2026-12-18):

- T001 RED: `bun test shared/tests/laravel-cli.test.ts` falhou nos 10 casos (`0 pass, 10 fail`) antes das alterações de inventário e código.
- Verificação real do mise (`mise exec github:laravel/cli-releases@0.5.5 -- laravel --version`): extraiu com `strip_components=1`, encontrou `laravel` na raiz sem precisar de `bin_path`, verificou checksum via digest da GitHub API + GitHub artifact attestations (`sha256:d0c3a526a409e2e078c12a26f1d8df258bd4a59d35dba0bd09b63119b80d1e60`) e imprimiu `Laravel CLI 0.5.5`.
- Testes finais: `bun test shared/tests/laravel-cli.test.ts` (`10 pass, 0 fail`), `bun run docs:coverage` (`100.0%` nas 7 edições e 2 idiomas), `bun run validate` (`1825 pass, 8 skip, 0 fail`, `dist/setupvibe` compilado).
- Contêiner Debian 13 (limpa): `setupvibe linux auto --profile none --skip-network-check --only php,composer,laravel-installer` + segunda execução idempotente com exit 0; `laravel --version` -> `Laravel CLI 0.5.5`, `which -a laravel` -> `/home/tester/.local/share/mise/shims/laravel`, `composer global show laravel/installer` -> exit 1; `mise.lock` gravou `checksum` SHA-256 e `provenance = "github-attestations"`.
- Contêiner Debian 13 (migração): após `composer global require laravel/installer` (`Laravel Installer 5.33.0`), `setupvibe linux install laravel-installer` removeu o pacote global do Composer e instalou o Laravel CLI; depois: `laravel --version` -> `Laravel CLI 0.5.5`, `which -a laravel` -> `/home/tester/.local/share/mise/shims/laravel`, `composer global show laravel/installer` -> `Package "laravel/installer" not found` (exit 1).

Cada tarefa segue PREP, EXECUTE, VERIFY, VISUAL (não aplicável: sem layout novo, só texto nas telas existentes), EVIDENCE e IMPROVE.

### 15. Ordem de execução

T001 → T002 → T003 → T004 → T005 → T006, num único lote do agy `gemini-4-neon-medium`, depois do lote 2 (CI verde).

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

- Suposição: o backend `github:` do mise acha o executável `laravel` na raiz do tarball `.tar.xz`. Se não achar, usar `miseOptions` com `bin_path`.
- NFR-001: o lote confere se o mise valida o `.sha256` da release; se não validar, registra no relatório e propõe `checksum` no lockfile.
- O CI do macOS depende do lote 2 para ficar verde nos demais itens.

### 17. Decisões

- Id `laravel-installer` mantido; nome exibido `Laravel CLI`.
- Método `mise` com `github:`, sem `curl | sh`.
- Limpeza do pacote Composer opcional: não reprova o item.

### 18. Definition of Done

- T001–T006 marcadas, testes T-01 a T-10 verdes, `validate` e `docs:coverage` verdes.
- Contêiner Debian 13 com `Laravel CLI 0.5.5` e sem `laravel/installer` no Composer.
- Delivery Gate com a evidência registrada nesta spec.

### 19. Evidência de entrega

- `bun run validate`: 1834 testes passaram e nenhum falhou (18/12/2026, depois do commit f9dc5f6). `bun run docs:coverage` ficou em 100%. `laravel-cli.test.ts` teve 10 testes passando.
- Contêiner Debian 13, lote 3: a instalação limpa deu `Laravel CLI 0.5.5`, e `which -a laravel` mostrou só o shim do mise. Na migração, o `laravel/installer` saiu do Composer. O mise confere o checksum pelo digest da API do GitHub e a atestação de artefato, e o `mise.lock` registra os dois.
- Bateria completa da edição `linux` (83 itens): passou no Debian 13, no Ubuntu 24.04 e no `archlinux:latest`, este depois do lote 5 do calibre. A edição `server` como root (43 itens) também passou no Debian 13.
- CI: o "SetupVibe 2" passou nos jobs validate, containers, remote e windows. O inventário completo do macOS Apple Silicon também passou, com o Laravel CLI e o Portainer pulado sem Docker.
- Delivery Gate: Passed.
