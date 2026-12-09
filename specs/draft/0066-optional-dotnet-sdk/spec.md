# Especificação integrada: Item opcional .NET SDK no inventário da v2

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0066 |
| Slug | 0066-optional-dotnet-sdk |
| Status | Draft |
| Effort | 3 |
| Effort updated at | 2026-12-09 |
| Effort rationale | Novo item opcional no inventário com `mise` (`dotnet`), testes de inventário e documentação. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Pending |
| Plan Gate | Pending |
| Delivery Gate | Pending |
| Evidence Contract | 1 |
| Interface para pessoas | Não. O item aparece automaticamente nas listas de inventário da TUI e do painel web. |
| Atualizada em | 2026-12-09 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O inventário do SetupVibe v2 (`linux/inventory.json`, `server/inventory.json`, `omarchy/inventory.json`) não inclui o `.NET SDK`. Pessoas desenvolvedoras que trabalham com C#/.NET precisam instalar o SDK manualmente fora do inventário.

Origem: [PR #19](https://github.com/promovaweb/setupvibe/pull/19) de `brunovicenteb` (Bruno Belchior), aberto contra `main` (v1), propondo instalação opcional do `.NET SDK` (séries 8, 9 e 10 LTS) no Desktop e no Server com `DOTNET_ROOT` e `PATH`.

#### Resultado desejado

Oferecer um item opcional `dotnet` (`default: false`) no inventário da v2 instalado pelo `mise` (`dotnet`), com verificação via `dotnet --version`, disponível nas edições de desenvolvimento e servidor.

#### Métricas de sucesso

- `setupvibe install dotnet` instala o .NET SDK via `mise` e `setupvibe check dotnet` valida a versão.
- `bun test shared/tests/inventory.test.ts` passa sem falhas.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: suporte do `mise` ao `.NET` → `mise backends ls` inclui `dotnet` nativamente, dispensando o repositório APT da Microsoft e o script `dotnet-install.sh` usados na v1.

#### Fontes e contexto consultados

- [PR #19](https://github.com/promovaweb/setupvibe/pull/19) (`brunovicenteb`).
- `linux/inventory.json`, `server/inventory.json`, `omarchy/inventory.json`.

#### Documentação consultada

- `V2.md`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo.

#### Dúvidas respondidas

- **Q**: Deve ser instalado por padrão? → **A**: Não (`default: false`), conforme o PR #19.

#### Dúvidas abertas

- Definir série/versão padrão (`.NET 10` LTS) e se entra também em `server/inventory.json` e `omarchy/inventory.json`, além da integração com a spec `0061` (versões estáveis do mise sem fixar).

### 3. Escopo e atores

#### Incluído

- Item `dotnet` (`default: false`) no inventário da v2 via `mise`.
- Verificação com `dotnet --version`.

#### Fora de escopo

- Alterações nos scripts da v1 (`legacy/desktop.sh`, `legacy/server.sh`).
- Implementação nesta rodada (permanece em `Draft` para priorização).

#### Atores

- **Pessoa desenvolvedora .NET**: instala o `.NET SDK` sob demanda com `setupvibe install dotnet`.

### 4. Princípios e restrições do projeto

- **PR-001**: O item deve seguir o schema `shared/inventory.schema.json` e não entrar no perfil `essencial`.

### 5. Histórias de usuário

#### US-001 — Instalar o .NET SDK sob demanda pelo inventário (P3)

Como pessoa desenvolvedora, quero instalar o `.NET SDK` com `setupvibe install dotnet`, para ter o ambiente C#/.NET gerenciado pelo SetupVibe junto às demais linguagens.

**Por que P3**: expansão opcional do catálogo de linguagens.
**Teste independente**: `bun test shared/tests/inventory.test.ts` e `setupvibe install dotnet --dry-run`.
**Requisitos**: FR-001

### 6. Cenários BDD de aceite

#### AC-001 — Item dotnet opcional no inventário

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Item opcional .NET SDK

  Scenario: plano de instalação do dotnet
    Given o item dotnet no inventário com default false
    When a pessoa executa setupvibe install dotnet --dry-run
    Then o plano instala o dotnet via mise sem alterar o perfil essencial
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O inventário deve declarar o item `dotnet` (`default: false`) instalado via `mise` e verificado por `dotnet --version`.
