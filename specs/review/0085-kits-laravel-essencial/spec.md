# Especificação integrada: Kits Laravel PHP, Go e Rust e perfil essencial com Node, Go, Python e Tailscale

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0085 |
| Slug | 0085-kits-laravel-essencial |
| Status | Reviewing |
| Effort | 4 |
| Effort updated at | 2026-12-19 |
| Effort rationale | Três kits novos com nome antigo aceito, perfil essencial trocado em três inventários, testes e documentação gerada e escrita. |
| ClickUp Task | 17tr6jhkhvf |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | In Progress |
| Evidence Contract | 1 |
| Interface para pessoas | Não (kits e perfis aparecem nas telas existentes da TUI e da web) |
| Atualizada em | 2026-12-19 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Pedidos do Luiz em 19/12/2026: "criar kit laravel php, laravel go, laravel rust . nao quero que o php venha no kit essential . essential deve vir nodejs e go e python" "tailscale deve vir em todas edições" "docker swarm padrao nas edicoes" e "eu falei que swarm roda em todos. vamos desenvolver nessa maquina e quero que tenha um swarm".

Hoje há um kit só, `laravel` (`php-build-deps`, `php`, `composer`, `laravel-installer`, `node`, `pnpm`), que cobre só o Laravel em PHP. O Laravel for Go (`go.laravel.com`, projeto criado por `laravel new --go`) e o Laravel for Rust (esqueleto `laravel/rust`) não têm kit. O perfil `essencial` do `linux/inventory.json` e do `omarchy/inventory.json` instala PHP e Composer e não instala Go. O da Omarchy também não traz Python, e o da Server não traz Go nem Python. O `tailscale` só está no perfil `remoto`, fora do `essencial`.

#### Resultado desejado

- Três kits: `laravel-php`, `laravel-go` e `laravel-rust`, cada um com a linguagem, o Laravel CLI quando ele cria o projeto e o Node com o pnpm para o front-end Inertia.
- O nome `laravel` continua aceito em `bundle install`, `bundle show` e na web, como o kit `laravel-php`.
- O perfil `essencial` sai sem `php-build-deps`, `php` e `composer`, e passa a ter `node`, `go`, `python`, `uv` e `tailscale` em todas as edições que têm esses itens para o sistema. As edições Remote, macOS, Windows, WSL e Linux leem o perfil do `linux/inventory.json`; a Omarchy e a Server têm o próprio.
- O PHP já instalado numa máquina continua lá: sair do perfil não remove nada.

#### Métricas de sucesso

- `setupvibe linux auto --profile essencial --dry-run` não lista PHP nem Composer e lista Node, Go, Python e Tailscale, e o mesmo vale para as outras seis edições.
- `setupvibe linux bundle install laravel-go --dry-run` e `laravel-rust` saem com 0.
- `bun run docs:coverage` em 100%, com as páginas dos três kits.

### 2. Research e esclarecimentos

#### Researchs executados

- `shared/bundles.json`: 13 kits, entre eles `laravel`, `go` (`go`, `build-deps`) e `rust` (`rust`, `build-deps`).
- Perfis em `linux/inventory.json` (`essencial`, `remoto`), `omarchy/inventory.json` e `server/inventory.json`.
- Versões no inventário: `go` 1.27.4, `rust` 1.99.1, `laravel-installer` 0.5.5 (Laravel CLI pelo mise, spec 0081).
- Especialistas do Specsfy: o Laravel for Go exige Go 1.27 e nasce de `laravel new --go`; o Laravel for Rust exige o `rust-version` do esqueleto `laravel/rust` (Rust 1.99 na v0.1.3).

#### Fontes e contexto consultados

`specsfy/specialists/specsfy-specialist-laravel-go/`, `specsfy/specialists/specsfy-specialist-laravel-rust/`, `docs/kits/laravel.md`.

#### Documentação consultada

https://github.com/laravel/cli-releases , https://github.com/laravel/rust

#### Artefatos de pesquisa armazenados

Nenhum além desta seção.

#### Dúvidas respondidas

- O PHP sai do `essencial`; Node, Go e Python entram (pedido do Luiz).
- O Tailscale entra no `essencial` de todas as edições (pedido do Luiz).
- O Docker com o Swarm entra no `essencial` de todas as edições, e o Swarm passa a rodar em todas (correção do Luiz: a máquina de desenvolvimento também tem Swarm). No Windows nativo o item `docker` é `unsupported` e o Docker vem pelo WSL.
- Executor do lote: agy gemini-4-neon-medium (pedido do Luiz).

#### Dúvidas abertas

Nenhuma. Se o Laravel CLI 0.5.5 não tiver opção para criar projeto Rust, o kit `laravel-rust` não leva o `laravel-installer` e o tutorial cria o projeto pelo esqueleto oficial.

### 3. Escopo e atores

#### Incluído

- Kits `laravel-php`, `laravel-go` e `laravel-rust` em `shared/bundles.json`, com textos em pt-BR e en; `laravel` vira nome alternativo do `laravel-php`.
- Perfil `essencial` em `linux/inventory.json`, `omarchy/inventory.json` e `server/inventory.json`.
- Testes em `shared/tests/kits-laravel.test.ts`; testes existentes que contam itens do perfil ou dos kits.
- Documentação: páginas geradas dos kits (`bun run docs:catalog`), tutoriais `docs/kits/laravel-php.md`, `laravel-go.md` e `laravel-rust.md` e espelhos em inglês, manuais por edição e páginas que descrevem o `essencial`.

#### Fora de escopo

- Remover o PHP de quem já tem.
- Item novo para o esqueleto Rust ou para outro instalador.

#### Atores

Pessoa que roda `auto` com o perfil padrão; pessoa que monta um projeto Laravel em PHP, Go ou Rust.

### 4. Princípios e restrições do projeto

Dados no inventário e no `bundles.json`, um fato em um lugar, mesmo dado na TUI, na web, na CLI e no MCP, compatibilidade com o nome antigo do kit.

### 5. Histórias de usuário

#### US-001 — Kit por sabor do Laravel (P1)

Como pessoa que começa um projeto Laravel, quero um kit para PHP, outro para Go e outro para Rust, para instalar só o que o meu projeto usa.

#### US-002 — Perfil padrão sem PHP (P1)

Como pessoa que roda o `auto` sem escolher nada, em qualquer edição, quero Node, Go, Python e Tailscale, e não o PHP.

#### US-003 — Nome antigo do kit (P2)

Como pessoa que já usa `bundle install laravel`, quero que o comando continue funcionando.

### 6. Cenários BDD de aceite

#### AC-001 — Kits Laravel

**Cobre**: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002

```gherkin
@US-001 @US-002 @US-003 @FR-001 @FR-002 @FR-003 @FR-004 @FR-005 @NFR-001 @NFR-002 @AC-001
Feature: Kits Laravel

  Scenario: Três kits
    When rodo bundle list
    Then aparecem laravel-php, laravel-go e laravel-rust
    And laravel-go tem go, build-deps, node e pnpm, e laravel-rust tem rust, build-deps, node e pnpm
```

#### AC-002 — Perfil essencial

**Cobre**: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002

```gherkin
@US-001 @US-002 @US-003 @FR-001 @FR-002 @FR-003 @FR-004 @FR-005 @NFR-001 @NFR-002 @AC-002
Feature: Perfil essencial

  Scenario: Seleção padrão
    Given as sete edições: remote, macos, windows, wsl, omarchy, linux e server
    When monto a seleção do perfil essencial
    Then ela tem node, go, python, uv e tailscale quando o sistema tem esses itens
    And não tem php-build-deps, php nem composer
    And nas edições com o item docker ela tem docker, swarm-init e swarm-network
```

#### AC-003 — Nome antigo

**Cobre**: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002

```gherkin
@US-001 @US-002 @US-003 @FR-001 @FR-002 @FR-003 @FR-004 @FR-005 @NFR-001 @NFR-002 @AC-003
Feature: Nome antigo do kit

  Scenario: bundle install laravel
    When rodo bundle install laravel --dry-run
    Then o plano é o do kit laravel-php e o comando sai com 0
```

#### AC-004 — Documentação

**Cobre**: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002

```gherkin
@US-001 @US-002 @US-003 @FR-001 @FR-002 @FR-003 @FR-004 @FR-005 @NFR-001 @NFR-002 @AC-004
Feature: Documentação dos kits e do perfil

  Scenario: Páginas
    When rodo bun run docs:catalog --check e bun run docs:coverage
    Then existem as páginas dos três kits em pt-BR e en e a cobertura fica em 100%
```

### 7. Requisitos

#### Funcionais

- **FR-001**: kits `laravel-php`, `laravel-go` e `laravel-rust` no `shared/bundles.json`, com descrição e tutorial em pt-BR e en.
- **FR-002**: `laravel` resolve para `laravel-php` em CLI, TUI, web e MCP.
- **FR-003**: perfil `essencial` sem `php-build-deps`, `php` e `composer`, com `node`, `go`, `python`, `uv` e `tailscale` onde o sistema tem o item, nas sete edições, e com `docker` em todas as edições onde o item tem instalação (remote, macos, wsl, omarchy, linux e server), com `swarm-init` e `swarm-network` em todas elas; a regra da 9443 pela Tailscale continua só na remote e na server.
- **FR-004**: itens que saem do perfil não são removidos de quem já tem; `check` e `doctor` não acusam o PHP instalado fora do perfil.
- **FR-005**: páginas, manuais, tutoriais e ebook descrevem os três kits e o perfil novo.

#### Não funcionais

- **NFR-001**: testes sem rede em `shared/tests/kits-laravel.test.ts`. **Verificação**: `bun test shared/tests/kits-laravel.test.ts`.
- **NFR-002**: `bun run validate` e `docs:coverage` verdes. **Verificação**: `bun run validate && bun run docs:coverage`.

#### Erros e casos-limite

- Edição sem `go` ou `python` para o sistema: o item fica de fora da seleção, como os demais.
- `bundle install laravel-go` numa edição sem o item `go`: o kit aparece como indisponível, igual aos outros kits.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| N/A | N/A | Projeto Bun sem especialista instalado | N/A |

#### Contexto existente

`shared/bundles.json` e o carregador dos kits; perfis nos inventários; `docs:catalog` (spec 0083) gera os blocos das páginas de kit.

#### Arquitetura e módulos

Dados em `shared/bundles.json` e nos inventários; nome antigo no carregador dos kits; documentação gerada por `docs:catalog`.

#### Migrations

Não há banco.

#### Models

Não há.

#### Controllers e casos de uso

`bundle list`, `bundle show`, `bundle install`, `auto`, `check`, `doctor`.

#### Views e experiência

TUI e web mostram kits e perfis pelos mesmos módulos.

#### Queries e repositórios

Não há.

#### Jobs e processamento assíncrono

Não há.

#### Estrutura de arquivos

Teste novo `shared/tests/kits-laravel.test.ts`; páginas novas em `docs/kits/` e `docs/en/kits/`.

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Kit | `laravel-php`, `laravel-go`, `laravel-rust` | itens, descrição pt-BR e en | itens do inventário |
| Perfil | `essencial` | itens por edição | inventários |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Kit | `laravel` | carregar kits | `laravel-php` | o nome antigo resolve para o novo |

#### Migração e retenção

Nenhum item é removido de quem já tem.

### 10. Interfaces e contratos

#### Interface para pessoas

Não se aplica: sem tela nova.

#### Stack e convenções de interface

TUI e web existentes.

#### Telas e responsabilidades

Não se aplica.

#### Contratos

`bundle list --json` lista os três kits; `bundle show laravel` devolve o `laravel-php`.

### 11. Estratégia TDD

`shared/tests/kits-laravel.test.ts` sem rede: itens de cada kit, nome antigo, seleção do perfil por edição e sistema. RED antes do código.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Unidade | `shared/tests/kits-laravel.test.ts` | Passed: bun run validate 1991 pass, 8 skip, 0 fail; docs:coverage 100% (2026-12-22) |
| FR-002 | AC-003 | Unidade | `shared/tests/kits-laravel.test.ts` | Passed: bun run validate 1991 pass, 8 skip, 0 fail; docs:coverage 100% (2026-12-22) |
| FR-003 | AC-002 | Unidade | `shared/tests/kits-laravel.test.ts` | Passed: bun run validate 1991 pass, 8 skip, 0 fail; docs:coverage 100% (2026-12-22) |
| FR-004 | AC-002 | Unidade | `shared/tests/kits-laravel.test.ts` | Passed: bun run validate 1991 pass, 8 skip, 0 fail; docs:coverage 100% (2026-12-22) |
| FR-005 | AC-004 | Integração | `bun run docs:coverage` | Passed: bun run validate 1991 pass, 8 skip, 0 fail; docs:coverage 100% (2026-12-22) |
| NFR-001 | AC-001 | Unidade | `bun test shared/tests/kits-laravel.test.ts` | Passed: bun run validate 1991 pass, 8 skip, 0 fail; docs:coverage 100% (2026-12-22) |
| NFR-002 | AC-004 | Regressão | `bun run validate` | Passed: bun run validate 1991 pass, 8 skip, 0 fail; docs:coverage 100% (2026-12-22) |

### 13. Validações

```bash
(cd setupvibe && bun test shared/tests/kits-laravel.test.ts)
(cd setupvibe && bun run validate)
(cd setupvibe && bun run docs:catalog --check && bun run docs:coverage)
```

#### Gate do Ato I — Definição

Passed: pedido do Luiz registrado em 19/12/2026.

#### Gate do Ato II — Plano

Passed: plano técnico e tarefas revisados em 19/12/2026.

#### Gate do Ato III — Entrega

Pending

### 14. Tarefas

- [x] T001 [TEST] [TDD] [US-001] Escrever testes dos três kits em `shared/tests/kits-laravel.test.ts` — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-001 — Depends: none
  - [x] **PREP**: Ler o código citado e a spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/kits-laravel.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-002] Escrever testes do perfil essencial por edição em `shared/tests/kits-laravel.test.ts` — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-002 — Depends: none
  - [x] **PREP**: Ler o código citado e a spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/kits-laravel.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-003] Escrever testes do nome antigo `laravel` em `shared/tests/kits-laravel.test.ts` — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-003 — Depends: none
  - [x] **PREP**: Ler o código citado e a spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/kits-laravel.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [CODE] [US-001] Implementar kits, nome antigo e perfil em `shared/bundles.json`, `linux/inventory.json`, `omarchy/inventory.json` e `server/inventory.json` — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Ler o código citado e a spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/kits-laravel.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Kits laravel-php, laravel-go e laravel-rust, nome antigo laravel e perfil essencial no commit 9b8e442; bun run validate 1991 pass, 0 fail (2026-12-22).
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

  <!-- specsfy:evidence {"task":"T004","refs":["US-001","US-002","US-003","FR-001","FR-002","FR-003","FR-004","FR-005","NFR-001","NFR-002","AC-001","AC-002","AC-003"],"files":["shared/bundles.json","linux/inventory.json","omarchy/inventory.json","server/inventory.json","shared/install/methods.ts"],"commands":[{"run":"bun test shared/tests/kits-laravel.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T005 [DOC] [US-001] Escrever `docs/kits/laravel-php.md`, `docs/kits/laravel-go.md`, `docs/kits/laravel-rust.md`, espelhos em `docs/en/kits/`, manuais e páginas do perfil — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-004 — Depends: T001, T002, T003, T004
  - [x] **PREP**: Ler o código citado e a spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/kits-laravel.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [US-002] Rodar `bun run validate`, `docs:catalog --check` e `docs:coverage` em `shared/tests/kits-laravel.test.ts` — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, AC-001, AC-002, AC-003, AC-004 — Depends: T001, T002, T003, T004, T005
  - [x] **PREP**: Ler o código citado e a spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/kits-laravel.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

### 15. Ordem de execução

Lote único com o agy `gemini-4-neon-medium`: T001 a T005. T006 pelo orquestrador.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

Itens `go`, `python`, `uv`, `node`, `tailscale`, `rust` e `laravel-installer` já existentes no inventário.

#### Riscos

- Testes e capturas que contam os itens do perfil padrão mudam de número: atualizar no mesmo lote.
- O Laravel CLI 0.5.5 pode não criar projeto Rust: o kit `laravel-rust` fica sem o CLI e o tutorial usa o esqueleto oficial.

#### Suposições

O Tailscale entra no `essencial` sem login: a sessão continua sendo aberta pela pessoa, como no perfil `remoto`.

### 17. Decisões

- `laravel` continua aceito como nome do `laravel-php`.
- PHP, Composer e `php-build-deps` saem do `essencial` e continuam no kit `laravel-php`.
- Node, Go, Python, `uv` e Tailscale no `essencial` das sete edições, onde o sistema tem o item.
- Docker com Swarm no `essencial` de todas as edições com o item; no macOS o `swarm-init` espera o Docker Desktop; Portainer continua opcional.

### 18. Definition of Done

T001 a T006 marcadas, testes verdes, `docs:coverage` em 100% e Delivery Gate Passed.
