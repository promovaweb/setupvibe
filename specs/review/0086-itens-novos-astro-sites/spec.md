# Especificação integrada: Dezesseis itens novos e o kit Astro Sites

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0086 |
| Slug | 0086-itens-novos-astro-sites |
| Status | Reviewing |
| Effort | 6 |
| Effort updated at | 2026-12-19 |
| Effort rationale | Quinze itens novos e as extensões do PHP, com instalação por sistema e versão fixada em cada um, kit novo, testes e uma página de doc por item. |
| ClickUp Task | 17tr6jhkhww |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | In Progress |
| Evidence Contract | 1 |
| Interface para pessoas | Não (itens e kits aparecem nas telas existentes da TUI e da web) |
| Atualizada em | 2026-12-19 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Em 19/12/2026 o Luiz pediu um levantamento do que existe na máquina de desenvolvimento dele e não existe no SetupVibe, e escolheu o que entra: n8n CLI, yazi, lazydb, revdiff, diskwatch, syswatch, swaptop, shellcheck, markdownlint-cli, pipx, Astro CLI, Carbon CLI, as extensões do PHP, socat, Cloudflare CLI e Muse Code. Pediu também "criar um kit Astro Sites", sem Astrofy e sem PageSpeedfy.

#### Resultado desejado

- Quinze itens novos no catálogo, cada um com versão fixada, método por sistema, verificação, remoção, ficha e página de doc.
- O item `php` passa a instalar as extensões `xdebug`, `redis`, `mongodb`, `imagick`, `yaml` e `pgsql`, se ainda não as instala.
- Kit novo `astro-sites`: `node`, `pnpm`, `astro`, `cloudflare-cli` e `playwright-chromium`.
- Os itens novos entram nos kits: `ai` (n8n CLI, Muse Code), `base` (yazi, revdiff, shellcheck), `devops` (lazydb, Cloudflare CLI), `network` (diskwatch, syswatch, swaptop, socat), `documents` (markdownlint-cli), `python` (pipx), `javascript` (Astro CLI), `laravel-php` (Carbon CLI).

#### Métricas de sucesso

- `bundle install astro-sites --dry-run` sai com 0 e lista os cinco itens.
- `install <item> --dry-run` sai com 0 para cada item novo nos sistemas que ele suporta.
- `docs:coverage` em 100%, com uma página por item novo e a do kit.

### 2. Research e esclarecimentos

#### Researchs executados

- Levantamento da máquina do Luiz (mise, `~/.local/bin`, npm global, cargo, brew, uv, pipx, apt, Composer global) contra o catálogo.
- Origem de cada item na máquina: n8n CLI (`@n8n/cli`, npm), yazi (brew), lazydb (`~/.local/bin`), revdiff (brew `umputun/apps`), diskwatch e syswatch (brew), swaptop (cargo), shellcheck (brew), markdownlint-cli (npm), pipx (brew), Astro CLI (`astro`, npm), Carbon CLI (Composer global), socat (apt), Cloudflare CLI (`cf`, npm), Muse Code (launcher `https://api.meta.ai/muse-launcher.sh`, login na conta Meta).

#### Fontes e contexto consultados

Catálogo em `linux/inventory.json`, `omarchy/inventory.json`, `server/inventory.json` e `shared/bundles.json`.

#### Documentação consultada

As páginas oficiais de cada item, conferidas no lote de implementação.

#### Artefatos de pesquisa armazenados

Nenhum além desta seção.

#### Dúvidas respondidas

- "panda pdf" é o Pandoc, que o SetupVibe já instala.
- Brandfy fica fora (pedido do Luiz).
- Kit `astro-sites` sem Astrofy e sem PageSpeedfy (pedido do Luiz).

#### Dúvidas abertas

Nenhuma. Item sem fonte oficial verificável para um sistema fica `unsupported` nesse sistema, com o motivo.

### 3. Escopo e atores

#### Incluído

- Quinze itens novos nos inventários das edições em que fazem sentido, com versão exata, método preferindo o mise e os repositórios oficiais, verificação e remoção.
- Extensões do PHP no item `php`.
- Kit `astro-sites` e os itens novos nos kits citados.
- Testes em `shared/tests/itens-novos.test.ts`.
- Páginas geradas e escritas em `docs/itens/`, `docs/kits/astro-sites.md` e espelhos em inglês.

#### Fora de escopo

- Itens não escolhidos no levantamento.
- Perfil `essencial` (spec 0085).

#### Atores

Pessoa que monta a máquina de desenvolvimento; mantenedor do catálogo.

### 4. Princípios e restrições do projeto

Versão fixada e verificável, download com checagem, um fato em um lugar, mesmo dado na TUI, na web, na CLI e no MCP.

### 5. Histórias de usuário

#### US-001 — Ferramentas da máquina do Luiz no catálogo (P1)

Como pessoa que monta uma máquina igual à do Luiz, quero instalar pelo SetupVibe as ferramentas que ele usa.

#### US-002 — Kit Astro Sites (P1)

Como pessoa que faz sites em Astro, quero um kit com o que preciso para criar, testar e publicar na Cloudflare.

#### US-003 — PHP com as extensões de uso diário (P2)

Como pessoa que desenvolve em Laravel PHP, quero o PHP com xdebug, redis, mongodb, imagick, yaml e pgsql.

### 6. Cenários BDD de aceite

#### AC-001 — Itens novos

**Cobre**: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002

```gherkin
@US-001 @US-002 @US-003 @FR-001 @FR-002 @FR-003 @FR-004 @FR-005 @NFR-001 @NFR-002 @AC-001
Feature: Itens novos

  Scenario: Instalar um item novo
    Given um sistema que o item suporta
    When rodo install <item> --dry-run
    Then o plano tem a versão fixada, o método e a verificação, e sai com 0
```

#### AC-002 — Kit Astro Sites

**Cobre**: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002

```gherkin
@US-001 @US-002 @US-003 @FR-001 @FR-002 @FR-003 @FR-004 @FR-005 @NFR-001 @NFR-002 @AC-002
Feature: Kit Astro Sites

  Scenario: Instalar o kit
    When rodo bundle install astro-sites --dry-run
    Then o plano tem node, pnpm, astro, cloudflare-cli e playwright-chromium
```

#### AC-003 — Extensões do PHP

**Cobre**: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002

```gherkin
@US-001 @US-002 @US-003 @FR-001 @FR-002 @FR-003 @FR-004 @FR-005 @NFR-001 @NFR-002 @AC-003
Feature: Extensões do PHP

  Scenario: Instalar o PHP
    When rodo install php --dry-run
    Then o plano instala xdebug, redis, mongodb, imagick, yaml e pgsql
```

#### AC-004 — Documentação

**Cobre**: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002

```gherkin
@US-001 @US-002 @US-003 @FR-001 @FR-002 @FR-003 @FR-004 @FR-005 @NFR-001 @NFR-002 @AC-004
Feature: Documentação dos itens novos

  Scenario: Páginas
    When rodo bun run docs:catalog --check e bun run docs:coverage
    Then cada item novo e o kit astro-sites têm página em pt-BR e en e a cobertura fica em 100%
```

### 7. Requisitos

#### Funcionais

- **FR-001**: itens `n8n-cli`, `yazi`, `lazydb`, `revdiff`, `diskwatch`, `syswatch`, `swaptop`, `shellcheck`, `markdownlint-cli`, `pipx`, `astro`, `carbon`, `socat`, `cloudflare-cli` e `muse`, com versão exata, método por sistema, verificação e remoção.
- **FR-002**: kit `astro-sites` com `node`, `pnpm`, `astro`, `cloudflare-cli` e `playwright-chromium`.
- **FR-003**: itens novos nos kits `ai`, `base`, `devops`, `network`, `documents`, `python`, `javascript` e `laravel-php`.
- **FR-004**: item `php` com as extensões `xdebug`, `redis`, `mongodb`, `imagick`, `yaml` e `pgsql`.
- **FR-005**: páginas de item e do kit, manuais e ebook atualizados.

#### Não funcionais

- **NFR-001**: testes sem rede em `shared/tests/itens-novos.test.ts`. **Verificação**: `bun test shared/tests/itens-novos.test.ts`.
- **NFR-002**: `bun run validate` e `docs:coverage` verdes. **Verificação**: `bun run validate && bun run docs:coverage`.

#### Erros e casos-limite

- Item sem binário oficial para um sistema ou arquitetura: `unsupported` com o motivo.
- Muse Code pede login na conta Meta: a instalação não faz o login, e a ficha diz como fazer.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| N/A | N/A | Projeto Bun sem especialista instalado | N/A |

#### Contexto existente

Métodos existentes em `shared/install/methods.ts` (mise, nativo, brew, npm, launcher verificado); `docs:catalog` gera os blocos das páginas.

#### Arquitetura e módulos

Dados nos inventários e em `shared/bundles.json`; método novo só se nenhum existente servir.

#### Migrations

Não há banco.

#### Models

Não há.

#### Controllers e casos de uso

`install`, `remove`, `check`, `bundle`, `show`.

#### Views e experiência

TUI e web mostram itens e kits pelos mesmos módulos.

#### Queries e repositórios

Não há.

#### Jobs e processamento assíncrono

Não há.

#### Estrutura de arquivos

Teste novo `shared/tests/itens-novos.test.ts`; páginas novas em `docs/itens/<categoria>/` e `docs/kits/astro-sites.md`.

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Item | ids da FR-001 | versão, método, verificação, remoção | kits |
| Kit | `astro-sites` | cinco itens | itens |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Item | ausente | install | instalado | versão fixada conferida |

#### Migração e retenção

Nada é removido de quem já tem a ferramenta instalada por outro caminho.

### 10. Interfaces e contratos

#### Interface para pessoas

Não se aplica: sem tela nova.

#### Stack e convenções de interface

TUI e web existentes.

#### Telas e responsabilidades

Não se aplica.

#### Contratos

`list --json`, `show <item> --json` e `bundle show astro-sites --json`.

### 11. Estratégia TDD

`shared/tests/itens-novos.test.ts` sem rede: presença e campos de cada item, kits, extensões do PHP. RED antes do código.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Unidade | `shared/tests/itens-novos.test.ts` | Passed: bun run validate 1991 pass, 8 skip, 0 fail; docs:coverage 100% (2026-12-22) |
| FR-002 | AC-002 | Unidade | `shared/tests/itens-novos.test.ts` | Passed: bun run validate 1991 pass, 8 skip, 0 fail; docs:coverage 100% (2026-12-22) |
| FR-003 | AC-002 | Unidade | `shared/tests/itens-novos.test.ts` | Passed: bun run validate 1991 pass, 8 skip, 0 fail; docs:coverage 100% (2026-12-22) |
| FR-004 | AC-003 | Unidade | `shared/tests/itens-novos.test.ts` | Passed: bun run validate 1991 pass, 8 skip, 0 fail; docs:coverage 100% (2026-12-22) |
| FR-005 | AC-004 | Integração | `bun run docs:coverage` | Passed: bun run validate 1991 pass, 8 skip, 0 fail; docs:coverage 100% (2026-12-22) |
| NFR-001 | AC-001 | Unidade | `bun test shared/tests/itens-novos.test.ts` | Passed: bun run validate 1991 pass, 8 skip, 0 fail; docs:coverage 100% (2026-12-22) |
| NFR-002 | AC-004 | Regressão | `bun run validate` | Passed: bun run validate 1991 pass, 8 skip, 0 fail; docs:coverage 100% (2026-12-22) |

### 13. Validações

```bash
(cd setupvibe && bun test shared/tests/itens-novos.test.ts)
(cd setupvibe && bun run validate)
(cd setupvibe && bun run docs:catalog --check && bun run docs:coverage)
```

#### Gate do Ato I — Definição

Passed: escolhas do Luiz registradas em 19/12/2026.

#### Gate do Ato II — Plano

Passed: plano técnico e tarefas revisados em 19/12/2026.

#### Gate do Ato III — Entrega

Pending

### 14. Tarefas

- [x] T001 [TEST] [TDD] [US-001] Escrever testes dos itens novos em `shared/tests/itens-novos.test.ts` — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-001 — Depends: none
  - [x] **PREP**: Ler o código citado e a spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/itens-novos.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-002] Escrever testes do kit astro-sites e dos kits atualizados em `shared/tests/itens-novos.test.ts` — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-002 — Depends: none
  - [x] **PREP**: Ler o código citado e a spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/itens-novos.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-003] Escrever testes das extensões do PHP em `shared/tests/itens-novos.test.ts` — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-003 — Depends: none
  - [x] **PREP**: Ler o código citado e a spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/itens-novos.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [CODE] [US-001] Implementar itens, kits e extensões em `linux/inventory.json`, `omarchy/inventory.json`, `server/inventory.json` e `shared/bundles.json` — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Ler o código citado e a spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/itens-novos.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Itens, kit astro-sites e extensões do PHP com php:extensions também no rebuild; bun run validate 1991 pass, 0 fail; relatório em relatorio-lote-testes.md (2026-12-22).
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

  <!-- specsfy:evidence {"task":"T004","refs":["US-001","US-002","US-003","FR-001","FR-002","FR-003","FR-004","FR-005","NFR-001","NFR-002","AC-001","AC-002","AC-003"],"files":["shared/bundles.json","linux/inventory.json","omarchy/inventory.json","server/inventory.json","shared/install/methods.ts"],"commands":[{"run":"bun test shared/tests/itens-novos.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T005 [DOC] [US-001] Escrever as páginas em `docs/itens/`, `docs/kits/astro-sites.md` e espelhos em `docs/en/` — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-004 — Depends: T001, T002, T003, T004
  - [x] **PREP**: Ler o código citado e a spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/itens-novos.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [US-002] Rodar `bun run validate`, `docs:catalog --check` e `docs:coverage` em `shared/tests/itens-novos.test.ts` — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-001, AC-002, AC-003, AC-004 — Depends: T001, T002, T003, T004, T005
  - [x] **PREP**: Ler o código citado e a spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/itens-novos.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

### 15. Ordem de execução

Lote único com o agy `gemini-4-neon-medium`, depois do lote da spec 0085: T001 a T005. T006 pelo orquestrador.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

Spec 0085 aceita (kit `laravel-php`).

#### Riscos

- Ferramenta sem binário oficial para Linux ARM ou macOS: fica `unsupported` nesse sistema.
- Muse Code baixa de domínio da Meta com login: a ficha explica, e o SetupVibe não guarda credencial.

#### Suposições

As versões fixadas são as estáveis no dia do lote.

### 17. Decisões

- Brandfy fora; Pandoc já coberto.
- Kit `astro-sites` sem Astrofy e sem PageSpeedfy.

### 18. Definition of Done

T001 a T006 marcadas, testes verdes, `docs:coverage` em 100% e Delivery Gate Passed.
