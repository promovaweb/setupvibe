# Especificação integrada: Omarchy: ferramentas no PATH e kit Laravel completo (issues #78 e #79)

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0080 |
| Slug | 0080-omarchy-path-laravel-kit |
| Status | Complete |
| Effort | 6 |
| Effort updated at | 2026-12-17 |
| Effort rationale | Links em `~/.local/bin` para o mise isolado da Omarchy, preferência nova, três itens novos no inventário, achado no doctor, texto do kit por edição e manuais pt/en, sem máquina Omarchy real para a prova final. |
| ClickUp Task | 17tr6jhk0v7 |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim, sem tela nova. A ficha do item (TUI, web, CLI `show`, MCP) passa a mostrar o método com a versão e o programa de itens `preinstalled`; o kit Laravel mostra o texto da Omarchy; o Doctor (TUI e web) lista o achado novo. |
| Atualizada em | 2026-12-17 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Relatos da `2.0.0-dev.87`, conferidos no código da `2.0.0-dev.94` (HEAD `093da9f`):

- **#78.** Na Omarchy, `mise install` grava PHP e os CLIs `@promovaweb/*` em `~/.setupvibe/omarchy/mise`, fora do PATH. O `check` aprova os itens pelo caminho completo, mas `php`, `composer`, `clickupfy` e os demais não respondem pelo nome. Não existe link em `~/.local/bin` nem aviso no `doctor`.
- **#79.** O kit Laravel na Omarchy tem 3 de 6 itens: `composer`, `laravel-installer` e `pnpm` não existem em `omarchy/inventory.json`. A ficha mostra `mise php@{version}` com o marcador literal (`shared/item-info.ts`, `method`). O `node` (`preinstalled`) aparece com `Binary: no program in PATH` porque `NO_PROGRAM_METHODS` inclui `preinstalled`. O texto do kit (`shared/bundles.json`) promete Composer, Laravel Installer, pnpm e PATH, o que a Omarchy não entrega.
- **#79, item 3.** `php-build-deps` fica `available` com o PHP compilado. O check atual passa num contêiner `archlinux:latest` com os 22 pacotes do item (`ok`, as cinco bibliotecas do `pkg-config` presentes). O estado `available` indica pacote de compilação ausente na máquina do relato; o defeito reproduzível é o check não dizer qual pacote falta.

#### Resultado desejado

Na Omarchy, todo programa que o SetupVibe instala pelo mise isolado responde pelo nome num terminal novo, salvo o PHP quando a pessoa desliga `omarchy.exposePhp`. O kit Laravel tem os seis itens e chega a `complete`. A ficha mostra método com versão real e o programa do `node`.

#### Métricas de sucesso

- `clickupfy --version`, `pnpm -v`, `php -v`, `composer --version` e `laravel --version` respondem num shell novo da Omarchy com a preferência padrão.
- `setupvibe omarchy bundle show laravel` lista 6 itens.
- Nenhuma ficha de nenhuma edição mostra `{version}` no método.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura das issues #78 e #79 com comentários (`gh issue view --json`), em 2026-12-17.
- Leitura de `shared/install/methods.ts`, `shared/install/items.ts`, `shared/item-info.ts`, `shared/bundles.ts`, `shared/bundles.json`, `shared/ecosystem/catalog.ts`, `shared/shell/config.ts`, `shared/core/config/settings.ts`, `shared/ops/maintenance.ts`, `omarchy/inventory.json` e `linux/inventory.json`.
- Contêiner `archlinux:latest` com os pacotes de `php-build-deps`: o check atual imprime `ok`.

#### Fontes e contexto consultados

Issues [#78](https://github.com/promovaweb/setupvibe/issues/78) e [#79](https://github.com/promovaweb/setupvibe/issues/79); specs 0022 (PHP com GD), 0051 (kits), 0067 (texto dos kits), 0069 (opções do mise npm).

#### Documentação consultada

`V2.md`, `AGENTS.md`, `omarchy/docs/`.

#### Artefatos de pesquisa armazenados

Não há artefato além desta spec.

#### Dúvidas respondidas

- Como expor PHP, Composer e Laravel? Resposta do Luiz em 2026-12-17: preferência `omarchy.exposePhp`, ligada por padrão; quem quiser preservar outro PHP desliga.
- Processo? Resposta do Luiz em 2026-12-17: spec mais subagentes pelo Herdrfy, sem commit, push ou release.

#### Dúvidas abertas

Nenhuma.

### 3. Escopo e atores

#### Incluído

- Links em `~/.local/bin` na Omarchy para CLIs `@promovaweb/*` e `pnpm` (sempre) e para `php`, `composer` e `laravel` (com `omarchy.exposePhp`).
- Preferência `omarchy.exposePhp` (boolean, padrão `true`).
- Remoção do link junto com o item.
- Itens `composer`, `laravel-installer` e `pnpm` no inventário Omarchy.
- Achado do `doctor` para item aprovado no check cujo comando não está no PATH, na Omarchy.
- `{version}` resolvido no método exibido (todas as edições).
- Programa de itens `preinstalled` procurado no PATH (todas as edições).
- Check Omarchy de `php-build-deps` que nomeia os pacotes ausentes.
- Texto do kit Laravel próprio da Omarchy.
- Manuais pt/en da Omarchy.

#### Fora de escopo

- Versão detectada do `node` do sistema na coluna Versão (continua `system`).
- Mudar o PATH no `~/.bashrc` além do bloco existente, que já põe `~/.local/bin` na frente.
- Commit, push, release e CHANGELOG da versão.

#### Atores

Pessoa usuária da edição Omarchy; agentes que esperam `php` e `composer` no PATH.

### 4. Princípios e restrições do projeto

Passos com argv, sem shell montado de entrada do usuário (`shared/exec/runner.ts`). Nenhum link sobrescreve arquivo que não seja link (preserva instalação da pessoa). Nada muda nas edições fora da Omarchy, salvo as duas correções de exibição da ficha.

### 5. Histórias de usuário

#### US-001 — Usar pelo nome o que o SetupVibe instala na Omarchy (P1)

Como pessoa na Omarchy, quero rodar `clickupfy`, `pnpm`, `php`, `composer` e `laravel` pelo nome, para usar o que o `check` aprova.

#### US-002 — Kit Laravel completo e fiel na Omarchy (P1)

Como pessoa na Omarchy, quero o kit Laravel com Composer, Laravel Installer e pnpm, e um texto que descreva o que a edição faz.

#### US-003 — Ficha do item correta (P2)

Como pessoa em qualquer edição, quero ver o método com a versão real e o programa de itens que vêm do sistema.

### 6. Cenários BDD de aceite

#### AC-001 — CLIs e pnpm ganham link

**Cobre:** US-001, FR-001

```gherkin
Dado a edição omarchy
Quando o plano instala clickupfy ou pnpm pelo mise
Então o plano tem o passo "<id>:link" depois do mise install
E o passo cria ~/.local/bin/<programa> apontando para o programa dentro de ~/.setupvibe/omarchy/mise
```

#### AC-002 — PHP pela preferência

**Cobre:** US-001, FR-002

```gherkin
Dado a edição omarchy e omarchy.exposePhp true
Quando o plano instala php ou laravel-installer
Então php e composer, ou laravel, ganham link em ~/.local/bin
E com omarchy.exposePhp false o plano não tem passo de link para eles
```

#### AC-003 — Arquivo da pessoa preservado

**Cobre:** FR-003

```gherkin
Dado ~/.local/bin/php como arquivo comum
Quando o passo de link roda
Então o arquivo fica intacto e o passo avisa
```

#### AC-004 — Kit Laravel com seis itens

**Cobre:** US-002, FR-005

```gherkin
Dado o inventário omarchy
Quando bundlesFor("omarchy") monta o kit laravel
Então os itens são php-build-deps, php, composer, laravel-installer, node e pnpm
E o texto do kit é o da omarchy
```

#### AC-005 — Método sem marcador

**Cobre:** US-003, FR-006

```gherkin
Dado o item php da omarchy com tool php@{version}
Quando itemInfo monta a ficha
Então method é "mise php@8.6.0"
```

#### AC-006 — Programa do node

**Cobre:** US-003, FR-007

```gherkin
Dado o item node preinstalled e node no PATH
Quando itemInfo monta a ficha
Então binary é o caminho do node
```

#### AC-007 — Doctor aponta o comando fora do PATH

**Cobre:** FR-004

```gherkin
Dado a omarchy com clickupfy aprovado no check e sem clickupfy no PATH
Quando o doctor roda
Então há o achado "omarchy-path-clickupfy" com a correção "setupvibe omarchy install clickupfy"
```

#### AC-008 — Check de php-build-deps nomeia o pacote

**Cobre:** FR-008

```gherkin
Dado a omarchy sem re2c
Quando o check de php-build-deps roda
Então falha e a saída cita re2c
```

### 7. Requisitos

#### Funcionais

- **FR-001.** Na Omarchy, após `mise install` de item da categoria `promovaweb` ou de `pnpm`, o passo `<id>:link` resolve a pasta com `mise where` (com `omarchyMiseEnv`) e liga o programa em `~/.local/bin`, procurando `bin/<p>`, `<p>` e `node_modules/.bin/<p>`.
- **FR-002.** Preferência `omarchy.exposePhp` (boolean, padrão `true`) em `shared/core/config/settings.ts`. Ligada: `php:link` liga `php` e `composer` da pasta do PHP; `laravel-installer:link` liga `laravel` de `$COMPOSER_HOME/vendor/bin` (padrão `~/.config/composer`).
- **FR-003.** O link só substitui um link existente; arquivo comum fica e o passo registra aviso.
- **FR-004.** `doctor` na Omarchy: item instalado cujo primeiro programa não está no PATH gera o achado `omarchy-path-<id>`, nível `warn`, com correção `setupvibe omarchy install <id>`; para `php`, `composer` e `laravel-installer` com a preferência desligada, a correção cita `config set omarchy.exposePhp true` ou o `mise exec` documentado.
- **FR-005.** `omarchy/inventory.json` ganha `composer` (`preinstalled`, política `managed`, vem com o PHP do mise, requer `php`), `laravel-installer` (`composer`, `laravel/installer` 5.33.0, requer `composer`) e `pnpm` (mise `pnpm` 12.18.0, requer `node`). Na Omarchy, `composer global require` roda com a pasta `bin` do PHP isolado na frente do PATH.
- **FR-006.** A ficha troca `{version}` do `tool` pela versão do item.
- **FR-007.** `preinstalled` sai de `NO_PROGRAM_METHODS`.
- **FR-008.** O check Omarchy de `php-build-deps` usa `pacman -T` com os pacotes do item e cita os ausentes.
- **FR-009.** `bundles.json` aceita `editionDetails.<edição>` com as seis seções; o kit Laravel tem o texto da Omarchy, e `bundleView` usa o texto da edição quando existe.
- **FR-010.** Remover um item na Omarchy apaga o link que aponta para `~/.setupvibe/omarchy/mise`.

#### Não funcionais

- **NFR-001.** Nada muda nas outras edições além de FR-006 e FR-007.
- **NFR-002.** `bun run validate` e `bun run docs:coverage` passam.
- **NFR-003.** Toda mudança tem teste em `shared/tests/`.

#### Erros e casos-limite

Pasta do mise ausente: o passo falha com a mensagem do caminho procurado. Composer sem o PHP: `laravel-installer` falha no plano com a dependência `composer`.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| N/A | N/A | Projeto Bun sem especialista instalado | N/A |

#### Contexto existente

`ansibleEnvStep` (`shared/install/items.ts`) já liga programas em `~/.local/bin` com `forceSymlink` e `resolveMiseInstallDir`. O bloco do `~/.bashrc` (`bashBlock`) põe `~/.local/bin` na frente do PATH.

#### Arquitetura e módulos

Lote 1: `shared/install/items.ts`, `shared/install/methods.ts`, `shared/ops/inventory-ops.ts`, `shared/ops/maintenance.ts`, `shared/core/config/settings.ts`. Lote 2: `omarchy/inventory.json`, `shared/item-info.ts`, `shared/bundles.ts`, `shared/bundles.json`, `shared/bundles.schema.json`. Lote 3: manuais.

#### Migrations

Não há.

#### Models

Não há.

#### Controllers e casos de uso

`install`, `remove`, `doctor`, `show`, `bundle show`.

#### Views e experiência

A TUI e a web leem `itemInfo`, `bundleView` e os achados do doctor; a mudança chega às duas pelos mesmos módulos.

#### Queries e repositórios

Não há.

#### Jobs e processamento assíncrono

Não há.

#### Estrutura de arquivos

Testes novos: `shared/tests/omarchy-path-links.test.ts` (lote 1) e `shared/tests/omarchy-laravel-kit.test.ts` (lote 2).

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Preferência | `omarchy.exposePhp` | boolean, padrão `true` | `settings.json` |
| `Bundle.editionDetails` | edição | seis seções pt/en | kit |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Link | ausente | install | link para o mise isolado | não sobrescreve arquivo comum |

#### Migração e retenção

Não há.

### 10. Interfaces e contratos

#### Interface para pessoas

Sem tela nova. Ficha, kit e Doctor mostram os dados corrigidos na TUI e na web.

#### Stack e convenções de interface

TUI OpenTUI e web React existentes.

#### Telas e responsabilidades

Ficha do item, kit Laravel e Doctor, sem mudança de layout.

#### Fluxo de informação e navegação

Não muda.

#### Menus e navegação principal

Não muda.

#### Formulários e ações

Não muda; a preferência entra pela lista de configurações existente.

#### Composição e disposição

Não muda.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| N/A | N/A | Sem alteração de interface | N/A | N/A | N/A | N/A |

#### Estados e acessibilidade

Não muda.

#### Contrato CRUD

Não aplicável.

#### Revisão visual durante o desenvolvimento

Não aplicável: nenhum componente visual muda; os textos chegam pelos dados.

#### APIs expostas

`GET` da ficha e do kit devolvem os campos corrigidos; sem rota nova.

#### APIs externas utilizadas

Não há.

#### Documentação das APIs consultadas

Não há.

#### Eventos e outros contratos

Não há.

### 11. Estratégia TDD

Cada lote escreve primeiro os testes dos seus AC, observa a falha e implementa.

#### Evidência RED-GREEN-REFACTOR

- Lote 1: RED `Export named omarchyExposePhpEnabled not found`; GREEN 8 testes.
- Lote 2: RED 5 de 6 testes (composer ausente, `mise php@{version}`, `binary` nulo do node, check sem `pacman -T`, `editionDetails` inexistente); GREEN 6 testes, mais o teste da rota `/api/v1/bundles/laravel`.
- Lote 4: RED `Export named omarchyPathSteps not found` e correção `install composer`; GREEN 17 testes nos dois arquivos.

### 12. Plano de testes e rastreabilidade

| AC | Teste |
| --- | --- |
| AC-001, AC-002, AC-003, AC-007 | `shared/tests/omarchy-path-links.test.ts` |
| AC-004, AC-005, AC-006, AC-008 | `shared/tests/omarchy-laravel-kit.test.ts` |

### 13. Validações

#### Gate do Ato I — Definição

Passed em 2026-12-17: problema conferido no código da `2.0.0-dev.94`, escolhas do Luiz registradas na seção 2, AC-001 a AC-008 com requisitos.

#### Gate do Ato II — Plano

Passed em 2026-12-17: quatro lotes com arquivos disjuntos e RED observado em cada lote de código.

#### Gate do Ato III — Entrega

Passed em 2026-12-17, com a ressalva de que não houve prova numa máquina Omarchy real.

- `bun run typecheck`: aprovado (0 erros em raiz e `web`).
- `bun test`: 1812 aprovados, 8 ignorados, 0 falhas em 211 arquivos (6 snapshots, 109354 asserções).
- `bun run build`: `dist/setupvibe` compilado (741 módulos; web embutido com 17 arquivos; `shared/service/web/assets.gen.ts` mantido no stub limpo do HEAD).
- `bun run coverage`: aprovado (1812 aprovados, 8 ignorados, 0 falhas; linhas 94.13% >= 90%, funções 92.28% >= 87%).
- `bun run docs:coverage`: 100.0% nas sete edições, pt-BR e en.
- `bun run scripts/tui-smoke.ts --bin dist/setupvibe`: aprovado (`first launch, saved edition, modules, edition switch and reopen`).
- `bun run inventory:health --edition omarchy`: fontes saudáveis.
- `bun run screenshots`: 28 capturas da Omarchy regeradas e conferidas em `screenshots-fresh.test.ts`.
- Testes novos: `shared/tests/omarchy-path-links.test.ts` e `shared/tests/omarchy-laravel-kit.test.ts`, 17 aprovados (347 asserções).
- Lote 4 (revisão): `install` sem `--force` roda os passos de PATH de itens já instalados; `omarchy.exposePhp` desligada gera `php:unlink` e `laravel-installer:unlink`.

### 14. Tarefas

- [x] T001 Lote 1: links, preferência, remoção, composer no PATH e achado do doctor (FR-001 a FR-004, FR-010), com testes.
- [x] T002 Lote 2: inventário, ficha, check de php-build-deps e texto do kit (FR-005 a FR-009), com testes.
- [x] T003 Lote 3: manuais pt/en da Omarchy e `docs:coverage`.
- [x] T004 Revisão dos diffs, `bun run validate` e comentários nas issues.
- [x] T005 Lote 4: passos de PATH para itens já instalados no `install` sem `--force`, `unlink` com a preferência desligada e correção do achado de `composer` (`install php`).

#### Fase 1 — RED TDD informado pelo BDD

Testes de cada lote antes do código.

#### Fase 2 — US-001 a US-003

T001 e T002 em paralelo, arquivos disjuntos.

#### Fase de interface

Não há.

#### Fase final — Qualidade

T003 e T004.

### 15. Ordem de execução

T001 e T002 em paralelo; T003 depois dos dois; T004 no fim.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

mise com `MISE_DATA_DIR` da Omarchy; `pacman -T`.

#### Riscos

Sem máquina Omarchy para a prova real; os testes cobrem os passos gerados.

#### Suposições

O vfox-php instala o `composer` em `installs/php/<versão>/bin`, como mostra a #78.

### 17. Decisões

- 2026-12-17, Luiz: `omarchy.exposePhp` ligada por padrão.
- 2026-12-17: `php-build-deps` continua exigindo os pacotes; o check passa a nomear os ausentes.

### 18. Definition of Done

AC-001 a AC-008 com testes verdes, `bun run validate` e `bun run docs:coverage` passando, manuais pt/en atualizados, issues comentadas.
