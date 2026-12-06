# Especificação integrada: Commands de manutenção: doctor, upgrade, report, config export e import, self uninstall, ssh copy-id e skill

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0010 |
| Slug | 0010-maintenance-commands |
| Status | Complete |
| Effort | 4 |
| Effort updated at | 2026-12-06T19:12:43.532Z |
| Effort rationale | Retroativo: doctor, upgrade com checksums e Sigstore, report, respostas, self uninstall, ssh copy-id e skill; 12 cenários conferidos em testes existentes. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega é CLI e saída JSON; a tela do doctor na TUI pertence à spec 0007. |
| Spec retroativa | Sim. Converte `specs/0010-maintenance-commands.md` (formato Termfy) em 2026-12-06. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Depois de instalada, a máquina não tinha diagnóstico com correção, nem jeito de
atualizar o próprio binário com conferência, nem relatório para pedir ajuda, nem
forma de levar as respostas do `auto` para outra máquina. No SetupVibe 1, tudo isso
era feito à mão.

#### Resultado desejado

`doctor` mostra o runtime e os achados do SetupVibe com o command que corrige, e
`--fix` aplica as correções seguras. `upgrade` troca o binário pela release do
canal conferida contra `SHA256SUMS` e, com o cosign, contra a assinatura Sigstore.
`report`, `config export` e `config import`, `self uninstall`, `ssh copy-id` e
`skill` completam a manutenção, sem expor segredos.

#### Métricas de sucesso

- `setupvibe linux doctor --json` devolve `runtime` e `findings` no envelope, com exit code 3 (`CONFIG`) antes do `init`.
- Os testes de `shared/tests/maintenance.test.ts`, `shared/tests/upgrade-sigstore.test.ts` e os casos de manutenção de `shared/tests/commands.test.ts` passam com 0 falhas.
- Um `upgrade` com checksum ausente ou errado nunca troca o executável.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que a spec Termfy 0010 entregou → `doctor` com achados e `--fix`, `upgrade` com `SHA256SUMS` e Sigstore, `report`, `self uninstall`, `config export` e `import`, `ssh copy-id` e `skill`; entregue em `v2.0.0-dev.6`, `v2.0.0-dev.14` e `v2.0.0-dev.25` (`CHANGELOG.md`).
- **R-002**: nome do command de documentação → na dev.6 o command de documentação embutida passou a se chamar `docs`, e `skill` ficou com o CLI de skills da Vercel; `--skill` continua (caso "docs replaces the old skill command").
- **R-003**: achados que vieram depois → o doctor ganhou o achado de PHP com GD incompleto na spec 0022 e a saúde do Windows na spec 0011; ficam fora desta spec e têm testes próprios.
- **R-004**: testes de contêiner citados na spec antiga (Debian 13 e Arch, dev.6) → não foram repetidos nesta conversão.

#### Fontes e contexto consultados

- `specs/0010-maintenance-commands.md`, `CHANGELOG.md`, `CLISPEC.md` e `V2.md`.
- Código: `shared/ops/maintenance.ts`, `shared/commands/maintenance.ts`.
- Testes: `shared/tests/maintenance.test.ts`, `shared/tests/upgrade-sigstore.test.ts`, `shared/tests/commands.test.ts`.

#### Documentação consultada

- `.specsfy/Spec.md` do Specsfy 0.42.2, `CLISPEC.md` e `V2.md`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A conversão usou somente fontes locais do projeto.

#### Dúvidas respondidas

- **Q**: o upgrade é provado com a rede real? → **A**: não; os casos usam um perfil temporário e um transporte local, sem baixar release de verdade.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Command `doctor` (`--fix`, `--dry-run`), com `data` `{ ok, runtime, findings, applied }`.
- Command `upgrade`, com `SHA256SUMS` e assinatura Sigstore pelo cosign.
- Commands `report` (`--output <file>`) e `self uninstall` (`--keep-data`, `--yes`, `--dry-run`).
- Commands `config export` e `config import`.
- Commands `ssh copy-id` e `skill`.

#### Fora de escopo

- Saúde do Windows e `doctor --repair-windows` (spec 0011).
- Achado das sobras do SetupVibe 1 e o command `migrate` (spec 0012).
- Achado do PHP com GD incompleto (spec 0022).
- Diagnóstico do cofre do núcleo do Termfy (spec 0001).

#### Atores

- **Pessoa usuária**: confere e corrige a máquina, atualiza o binário e pede ajuda com o relatório.
- **Script ou agente**: chama os commands com `--json`, `--dry-run` e `--yes`.

### 4. Princípios e restrições do projeto

- **PR-001**: toda mudança com efeito tem `--dry-run` e, sem terminal, exige `--yes` (`CLISPEC.md`).
- **PR-002**: segredos nunca aparecem em relatório, arquivo de respostas ou argumento de processo (`V2.md`).
- **PR-003**: o binário só é trocado depois da conferência de integridade (`CLISPEC.md`).

### 5. Histórias de usuário

#### US-001 — Diagnosticar e corrigir a máquina (P1)

Como pessoa usuária, quero ver o runtime e os achados do SetupVibe com o command
que corrige cada um, e aplicar as correções seguras com `--fix`, para manter a
máquina em ordem.

**Por que P1**: é o primeiro passo de qualquer suporte.
**Teste independente**: `bun test shared/tests/maintenance.test.ts shared/tests/commands.test.ts` passa.
**Requisitos**: FR-001

#### US-002 — Atualizar o binário com conferência (P1)

Como pessoa usuária, quero que o `upgrade` troque o binário só pela release do
canal conferida contra os checksums e a assinatura, para não instalar um arquivo
adulterado.

**Por que P1**: o binário roda com sudo em vários passos.
**Teste independente**: `bun test shared/tests/maintenance.test.ts shared/tests/upgrade-sigstore.test.ts` passa.
**Requisitos**: FR-002

#### US-003 — Levar respostas, pedir ajuda e desinstalar (P2)

Como pessoa usuária, quero exportar e importar as respostas, gerar um relatório
sem segredos e remover o SetupVibe sem perder cópias de segurança, para repetir a
configuração em outra máquina e pedir ajuda com segurança.

**Por que P2**: facilita repetir e suportar, sem ser pré-requisito da instalação.
**Teste independente**: `bun test shared/tests/maintenance.test.ts shared/tests/commands.test.ts` passa.
**Requisitos**: FR-003

#### US-004 — Copiar a chave SSH e rodar o CLI de skills (P3)

Como pessoa usuária, quero copiar minha chave pública para um servidor e rodar o
CLI de skills fixado no inventário, para preparar o acesso e as skills sem
ferramenta extra.

**Por que P3**: atalhos de conveniência.
**Teste independente**: `bun test shared/tests/maintenance.test.ts` passa.
**Requisitos**: FR-004

### 6. Cenários BDD de aceite

#### AC-001 — Achados com o command que corrige

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Doctor

  Scenario: máquina com pendências
    Given init pendente, itens com falha, itens desatualizados e o bloco do shell ausente
    When a pessoa roda doctor ou doctor --json
    Then o init pendente falha, os demais avisam com o command que corrige e o JSON traz runtime e findings
```

#### AC-002 — Correção segura, variante e contêineres expostos

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: Doctor

  Scenario: achados da máquina
    Given o init feito, o bloco do shell ausente e contêineres publicados em toda interface
    When o doctor confere a máquina
    Then o bloco ausente vira correção segura e a variante, as duas edições, os contêineres expostos e outros gerenciadores aparecem
```

#### AC-003 — Init pendente sai como falha com exit code

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-003
Feature: Doctor

  Scenario: máquina sem init
    Given uma máquina sem o init do SetupVibe
    When a pessoa roda doctor pelo command
    Then o achado do init é uma falha com a correção e o command sai com o exit code de configuração
```

#### AC-004 — Release do canal com os nomes certos

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-004
Feature: Upgrade

  Scenario: escolha da release
    Given o canal salvo ou um canal explícito
    When o upgrade confere a release
    Then o asset tem o nome da release para o sistema e a arquitetura e uma execução pelo código-fonte não é trocada
```

#### AC-005 — Checksum ausente ou errado é recusado

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-005
Feature: Upgrade

  Scenario: falha de integridade ou de troca
    Given um manifesto indisponível, um checksum ausente ou errado, ou uma troca que falha
    When o upgrade tenta trocar o executável
    Then o cache e o executável ficam, só o hash certo troca o arquivo e o temporário é apagado
```

#### AC-006 — Assinatura Sigstore nas tags assinadas

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-006
Feature: Upgrade

  Scenario: tag assinada
    Given uma tag assinada ou uma das doze pré-releases antigas sem assinatura
    When o upgrade confere a assinatura
    Then o bundle é exigido nas tags assinadas, o cosign confere a tag exata e, sem cosign, a assinatura é pulada
```

#### AC-007 — Relatório em Markdown sem segredos

**Cobre**: US-003, FR-003, NFR-002

```gherkin
@US-003 @FR-003 @NFR-002 @AC-007
Feature: Manutenção

  Scenario: report
    Given achados do doctor, itens e a última execução com segredos
    When a pessoa roda report
    Then o Markdown traz doctor, itens e última execução, com os segredos mascarados
```

#### AC-008 — Arquivo de respostas exportado e importado

**Cobre**: US-003, FR-003, NFR-002

```gherkin
@US-003 @FR-003 @NFR-002 @AC-008
Feature: Manutenção

  Scenario: config export e import
    Given uma máquina com respostas salvas
    When a pessoa exporta e importa o arquivo
    Then o arquivo não tem segredos, tem schemaVersion e o import o aceita
```

#### AC-009 — Self uninstall preserva cópias e dados

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-009
Feature: Manutenção

  Scenario: self uninstall
    Given o estado do SetupVibe, cópias de segurança e dados do Portainer
    When a pessoa roda self uninstall, com --keep-data ou sem terminal
    Then só o estado do SetupVibe sai, as cópias e o Portainer ficam, --keep-data tira só os arquivos do shell e sem terminal o command exige --yes
```

#### AC-010 — ssh copy-id sem a chave no argv

**Cobre**: US-004, FR-004, NFR-002

```gherkin
@US-004 @FR-004 @NFR-002 @AC-010
Feature: Atalhos

  Scenario: cópia da chave
    Given um alvo válido e as chaves padrão da pessoa
    When a pessoa roda ssh copy-id
    Then a chave escolhida vai pelo stdin para um script remoto que nunca a recebe em argumento
```

#### AC-011 — skill repassa os argumentos ao CLI fixado

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-011
Feature: Atalhos

  Scenario: CLI de skills
    Given o CLI de skills instalado em ~/.local/bin
    When a pessoa roda skill com argumentos depois de --
    Then o CLI fixado recebe os argumentos e a saída volta no envelope
```

#### AC-012 — Alvo SSH inválido é recusado

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-012
Feature: Atalhos

  Scenario: alvo inválido
    Given um alvo como bad@@x
    When a pessoa roda ssh copy-id
    Then o command sai com exit code 2 (USAGE) sem abrir conexão
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O sistema deve oferecer `doctor` com as verificações do runtime e os achados do SetupVibe (init pendente, itens com falha e desatualizados, bloco do shell, variante, contêineres que publicam porta em toda interface e outros gerenciadores), cada um com o command que corrige, e `--fix` (com `--dry-run`) para aplicar as correções seguras.
- **FR-002**: O sistema deve oferecer `upgrade`, que baixa a release mais nova do canal salvo ou informado, confere o asset contra `SHA256SUMS` e, nas tags assinadas e com o cosign instalado, contra a assinatura Sigstore da tag exata, e só então troca o executável.
- **FR-003**: O sistema deve oferecer `report` (Markdown, `--output <file>`), `config export` e `config import` (arquivo de respostas aceito também pelo `auto --config`) e `self uninstall`, que remove o SetupVibe e mantém as cópias de segurança e os dados do Portainer.
- **FR-004**: O sistema deve oferecer `ssh copy-id <alvo>`, que copia a chave pública para o servidor, e `skill`, que roda o CLI de skills fixado no inventário com os argumentos depois de `--`.

#### Não funcionais

- **NFR-001**: O executável só é trocado por um arquivo cujo hash confere com `SHA256SUMS` e, nas tags assinadas, cuja assinatura confere com a tag exata; qualquer falha preserva o executável e o cache. **Verificação**: casos de upgrade em `shared/tests/maintenance.test.ts` e `shared/tests/upgrade-sigstore.test.ts`.
- **NFR-002**: Segredos não aparecem no relatório, no arquivo de respostas nem no argv dos processos. **Verificação**: casos de report, config export e ssh copy-id em `shared/tests/maintenance.test.ts`.

#### Erros e casos-limite

- Init pendente → achado `fail` e exit code 3 (`CONFIG`) no doctor.
- Manifesto indisponível → o upgrade mantém o cache e o executável.
- Checksum ausente ou errado, ou bundle ausente numa tag assinada → o upgrade recusa a troca.
- Troca que falha → o arquivo temporário é apagado e a pasta fica.
- Execução pelo código-fonte → o upgrade não troca nada.
- `self uninstall` sem terminal e sem `--yes` → exit code 2 (`USAGE`).
- Alvo SSH inválido → exit code 2 (`USAGE`).
- `config import` antes do `init` → exit code 3 (`CONFIG`).

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Nenhum especialista do catálogo cobre um binário Bun com o núcleo do Termfy; a conversão seguiu as skills `termfy-*` já usadas no projeto.

#### Contexto existente

- Bun 1.4.5, TypeScript e o núcleo do Termfy (`package.json`). Testes com `bun test`.

#### Arquitetura e módulos

- `shared/ops/maintenance.ts`: achados, exportação, assets do upgrade, relatório, desinstalação e ssh copy-id.
- `shared/commands/maintenance.ts`: commands `doctor`, `upgrade`, `report`, `self`, `ssh`, `skill` e `config export|import`.

#### Migrations

- Não aplicável: não há banco. O arquivo de respostas tem `schemaVersion` 1.

#### Models

- Tipos `Finding` e o arquivo de respostas validado por zod em `shared/state/schemas.ts`.

#### Controllers e casos de uso

- Objetos `Command` de `shared/commands/maintenance.ts`: `doctorCommand`, `upgradeCommand`, `reportCommand`, `selfCommand`, `sshCommand`, `skillCommand` e `configSubcommands`.

#### Views e experiência

- Texto com os achados e o envelope `{ ok, command, data }`; o relatório em Markdown.

#### Queries e repositórios

- Leitura do estado em `~/.setupvibe/`, de `docker ps`, do manifesto de versões e de `SHA256SUMS`.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
specs/completed/0010-maintenance-commands/
  spec.md
shared/
  ops/maintenance.ts  commands/maintenance.ts
  tests/maintenance.test.ts  tests/upgrade-sigstore.test.ts  tests/commands.test.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Achado | `id` do achado | `level` ok, warn ou fail, mensagem e `fix` | vários por execução do doctor |
| Arquivo de respostas | caminho dado em `config export` | `schemaVersion` 1, sem segredos | lido por `config import` e `auto --config` |
| Release | tag do canal | asset por sistema e arquitetura, `SHA256SUMS` e bundle Sigstore | uma por versão |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Executável | versão atual | upgrade com hash e assinatura certos | versão nova | temporário apagado |
| Executável | versão atual | upgrade com falha de integridade | versão atual | cache preservado |

#### Migração e retenção

- `self uninstall` mantém `~/.setupvibe/backups/` e os dados do Portainer; `--keep-data` remove só os arquivos do shell.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. A entrega é o CLI e a saída JSON; a tela do doctor na TUI fica na spec 0007.

#### Stack e convenções de interface

- Não aplicável nesta spec: nenhuma tela é criada ou alterada.

#### Telas e responsabilidades

- Não aplicável.

#### Fluxo de informação e navegação

- Não aplicável: a pessoa chama `setupvibe <edição> <command>` diretamente.

#### Menus e navegação principal

- Não há menu nesta spec; o acesso é a linha de comando.

#### Formulários e ações

- Não aplicável.

#### Composição e disposição

- Não aplicável.

#### Blocos React e componentes selecionados

- Não aplicável: o projeto não usa React.

#### Estados e acessibilidade

- Não aplicável. `output.colors` e `NO_COLOR` desligam as cores da saída.

#### Contrato CRUD

- Não aplicável.

#### Revisão visual durante o desenvolvimento

- Não aplicável: nenhuma tarefa desta spec altera tela.

#### APIs expostas

- CLI: `doctor [--fix] [--dry-run]`, `upgrade`, `report [--output <file>]`, `config export <file>`, `config import <file>`, `self uninstall [--keep-data] [--yes] [--dry-run]`, `ssh copy-id <alvo>` e `skill [-- <args>]`.

#### APIs externas utilizadas

- `version.json` e os assets da release no GitHub, `SHA256SUMS` e o bundle Sigstore; o `cosign` local, quando instalado.
- `ssh` e, com senha, `sshpass` para o copy-id.

#### Documentação das APIs consultadas

- `shared/ops/maintenance.ts`, `shared/commands/maintenance.ts` e o manual do CLI da edição.

#### Eventos e outros contratos

- `data` do doctor: `{ ok, runtime, findings, applied }`.

### 11. Estratégia TDD

- **Unidade**: achados, exportação, assets, relatório, desinstalação, copy-id e assinatura.
- **Integração/contrato**: os commands por processo com um HOME temporário e o upgrade com perfil temporário.
- **E2E**: os contêineres Debian 13 e Arch da dev.6 não foram repetidos nesta conversão.
- **Verificação manual**: nenhuma.
- **BDD/aceite**: os cenários AC-001 a AC-012 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.

Spec retroativa: os testes já existiam e passavam antes desta conversão. O RED
não foi observado e não é registrado como observado. A coluna GREEN traz o
command rodado em 2026-12-06.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, AC-001 | AC-001 | `shared/tests/maintenance.test.ts` | Não observado (retroativo) | `bun test shared/tests/maintenance.test.ts -t "pending init fails; items, outdated and shell warn\|doctor --json reports runtime and SetupVibe findings"`: 2 pass, 0 fail | T017 |
| US-001, FR-001, AC-002 | AC-002 | `shared/tests/maintenance.test.ts` | Não observado (retroativo) | `bun test shared/tests/maintenance.test.ts -t "after init, a missing shell block is a safe fix\|variant, both editions, exposed containers\|docker ps lines bound to every interface"`: 3 pass, 0 fail | T017 |
| US-001, FR-001, AC-003 | AC-003 | `shared/tests/commands.test.ts` | Não observado (retroativo) | `bun test shared/tests/commands.test.ts -t "doctor reports the missing init as a failure with its fix"`: 1 pass, 0 fail | T017 |
| US-002, FR-002, NFR-001, AC-004 | AC-004 | `shared/tests/maintenance.test.ts` | Não observado (retroativo) | `bun test shared/tests/maintenance.test.ts -t "match the release names\|the check uses the saved channel, accepts an explicit one"`: 2 pass, 0 fail | T017 |
| US-002, FR-002, NFR-001, AC-005 | AC-005 | `shared/tests/maintenance.test.ts` | Não observado (retroativo) | `bun test shared/tests/maintenance.test.ts -t "an unavailable manifest keeps the cache\|a missing or wrong checksum is refused\|a failed replacement removes the temporary file"`: 3 pass, 0 fail | T017 |
| US-002, FR-002, NFR-001, AC-006 | AC-006 | `shared/tests/maintenance.test.ts` e `shared/tests/upgrade-sigstore.test.ts` | Não observado (retroativo) | `bun test shared/tests/maintenance.test.ts shared/tests/upgrade-sigstore.test.ts -t "the last unsigned tag skips the bundle\|cosign checks the sums and the bundle against the exact tag\|upgrade requires the bundle for signed tags\|without cosign the signature is skipped\|the cosign command pins the release workflow"`: 5 pass, 0 fail | T017 |
| US-003, FR-003, NFR-002, AC-007 | AC-007 | `shared/tests/maintenance.test.ts` e `shared/tests/commands.test.ts` | Não observado (retroativo) | `bun test shared/tests/maintenance.test.ts shared/tests/commands.test.ts -t "Markdown with doctor, items and the last run, secrets masked\|report prints Markdown\|report writes Markdown without secrets"`: 3 pass, 0 fail | T017 |
| US-003, FR-003, NFR-002, AC-008 | AC-008 | `shared/tests/maintenance.test.ts` | Não observado (retroativo) | `bun test shared/tests/maintenance.test.ts -t "produces an answers file without secrets\|config export writes an answers file that config import accepts"`: 2 pass, 0 fail | T017 |
| US-003, FR-003, AC-009 | AC-009 | `shared/tests/maintenance.test.ts` | Não observado (retroativo) | `bun test shared/tests/maintenance.test.ts -t "removes only SetupVibe state, never backups or Portainer data\|--keep-data removes only the shell files\|self uninstall needs --yes without a terminal"`: 3 pass, 0 fail | T017 |
| US-004, FR-004, NFR-002, AC-010 | AC-010 | `shared/tests/maintenance.test.ts` | Não observado (retroativo) | `bun test shared/tests/maintenance.test.ts -t "targets, key choice and the remote script"`: 1 pass, 0 fail | T017 |
| US-004, FR-004, AC-011 | AC-011 | `shared/tests/maintenance.test.ts` | Não observado (retroativo) | `bun test shared/tests/maintenance.test.ts -t "skill passes its arguments to the installed skills CLI"`: 1 pass, 0 fail | T017 |
| US-004, FR-004, AC-012 | AC-012 | `shared/tests/maintenance.test.ts` e `shared/tests/commands.test.ts` | Não observado (retroativo) | `bun test shared/tests/maintenance.test.ts shared/tests/commands.test.ts -t "ssh copy-id rejects invalid targets\|ssh copy-id refuses a bad target"`: 2 pass, 0 fail | T017 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Unidade | `shared/tests/maintenance.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-001 | AC-002 | Unidade | `shared/tests/maintenance.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-001 | AC-003 | Integração | `shared/tests/commands.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-002, NFR-001 | AC-004 | Unidade | `shared/tests/maintenance.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002, NFR-001 | AC-005 | Unidade | `shared/tests/maintenance.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-002, NFR-001 | AC-006 | Unidade | `shared/tests/maintenance.test.ts`, `shared/tests/upgrade-sigstore.test.ts` | Passed: 5 pass, 0 fail (2026-12-06) |
| FR-003, NFR-002 | AC-007 | Unidade | `shared/tests/maintenance.test.ts`, `shared/tests/commands.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-003, NFR-002 | AC-008 | Unidade | `shared/tests/maintenance.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-003 | AC-009 | Unidade | `shared/tests/maintenance.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-004, NFR-002 | AC-010 | Unidade | `shared/tests/maintenance.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-004 | AC-011 | Unidade | `shared/tests/maintenance.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-004 | AC-012 | Unidade | `shared/tests/maintenance.test.ts`, `shared/tests/commands.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0010` (antes com `--allow-draft`) e `specsfy gate findings 0010`
- **Achados**: nenhum erro; US 4, FR 4, NFR 2, AC 12, DEC 2; cada US, FR e NFR com três AC ou mais; 0 findings.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0010` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 17 tarefas, 12 TDD, 4 CODE, 1 regressão; 22 de 22 IDs cobertos. As 12 tarefas TDD fecharam com GREEN rodado em 2026-12-06 e RED não observado, por ser spec retroativa.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0010`, `specsfy gate acceptance 0010`, `specsfy gate evidence 0010 --delivery` e `specsfy verify --spec 0010`
- **Achados**:
  - `gate trace`: aprovado, 22 de 22 IDs cobertos em 3 arquivos de teste, com 28 linhas de marcador `// SPECSFY: SPEC-0010 <IDs>` acima dos casos, sem mudança de asserção.
  - `gate acceptance`: aprovado, 12 de 12 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T013 a T016 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - Regressão (T017): `bun test shared/tests/commands.test.ts shared/tests/maintenance.test.ts shared/tests/upgrade-sigstore.test.ts`: 69 pass, 0 fail (2026-12-06).
  - `bun run typecheck`: exit 0 (2026-12-06).
  - `specsfy verify --spec 0010`: aprovado; os avisos de especialista não declarado vêm de títulos do modelo e de termos do texto.
  - `specsfy context monitor --check`: `pending` (exit 10) em 2026-12-06 por `package.json` alterado no worktree, fora desta spec; o `.specsfy/PACKAGES.md` fica para a `specsfy-documentator` do orquestrador.
  - Exceção do projeto: a documentação técnica é o manual por edição, com cobertura medida por `bun run docs:coverage`; `specsfy docs build` não se aplica.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Spec retroativa: as tarefas `[TEST] [TDD]` registram o teste que já existia e
passava; nenhuma delas observou RED. As tarefas `[CODE]` registram o código
entregue em `v2.0.0-dev.6`, `v2.0.0-dev.14` e `v2.0.0-dev.25`, conferido em 2026-12-06.

#### Fase 1 — Testes informados pelo BDD (retroativo)

- [x] T001 [TEST] [TDD] [US-001] Registrar os casos de AC-001 em shared/tests/maintenance.test.ts — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "pending init fails; items, outdated and shell warn", "doctor --json reports runtime and SetupVibe findings".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-001 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T002 [TEST] [TDD] [US-001] Registrar os casos de AC-002 em shared/tests/maintenance.test.ts — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "after init, a missing shell block is a safe fix", "variant, both editions, exposed containers", "docker ps lines bound to every interface".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-002 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T003 [TEST] [TDD] [US-001] Registrar o caso de AC-003 em shared/tests/commands.test.ts — Refs: AC-003, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente: "doctor reports the missing init as a failure with its fix".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-003 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T004 [TEST] [TDD] [US-002] Registrar os casos de AC-004 em shared/tests/maintenance.test.ts — Refs: AC-004, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "match the release names", "the check uses the saved channel, accepts an explicit one".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-004 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T005 [TEST] [TDD] [US-002] Registrar os casos de AC-005 em shared/tests/maintenance.test.ts — Refs: AC-005, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "an unavailable manifest keeps the cache", "a missing or wrong checksum is refused", "a failed replacement removes the temporary file".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-005 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T006 [TEST] [TDD] [US-002] Registrar os casos de AC-006 em shared/tests/maintenance.test.ts e shared/tests/upgrade-sigstore.test.ts — Refs: AC-006, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "the last unsigned tag skips the bundle", "cosign checks the sums and the bundle against the exact tag", "upgrade requires the bundle for signed tags", "without cosign the signature is skipped", "the cosign command pins the release workflow".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-006 da seção 11: 5 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T007 [TEST] [TDD] [US-003] Registrar os casos de AC-007 em shared/tests/maintenance.test.ts e shared/tests/commands.test.ts — Refs: AC-007, US-003, FR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "Markdown with doctor, items and the last run, secrets masked", "report prints Markdown", "report writes Markdown without secrets".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-007 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T008 [TEST] [TDD] [US-003] Registrar os casos de AC-008 em shared/tests/maintenance.test.ts — Refs: AC-008, US-003, FR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "produces an answers file without secrets", "config export writes an answers file that config import accepts".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-008 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T009 [TEST] [TDD] [US-003] Registrar os casos de AC-009 em shared/tests/maintenance.test.ts — Refs: AC-009, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "removes only SetupVibe state, never backups or Portainer data", "--keep-data removes only the shell files", "self uninstall needs --yes without a terminal".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-009 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T010 [TEST] [TDD] [US-004] Registrar o caso de AC-010 em shared/tests/maintenance.test.ts — Refs: AC-010, US-004, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente: "targets, key choice and the remote script".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-010 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T011 [TEST] [TDD] [US-004] Registrar o caso de AC-011 em shared/tests/maintenance.test.ts — Refs: AC-011, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente: "skill passes its arguments to the installed skills CLI".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-011 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T012 [TEST] [TDD] [US-004] Registrar os casos de AC-012 em shared/tests/maintenance.test.ts e shared/tests/commands.test.ts — Refs: AC-012, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "ssh copy-id rejects invalid targets", "ssh copy-id refuses a bad target".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-012 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

#### Fase 2 — US-001 Diagnosticar e corrigir a máquina (P1)

**Objetivo**: doctor com achados e `--fix`.
**Teste independente**: `bun test shared/tests/maintenance.test.ts -t "doctor findings"`.

- [x] T013 [CODE] [US-001] Implementar o doctor em shared/ops/maintenance.ts e shared/commands/maintenance.ts — Refs: US-001, FR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar os casos de T001, T002 e T003 e o código entregue em `v2.0.0-dev.6`.
  - [x] **EXECUTE**: Código existente: `setupvibeFindings`, `hasBlock`, `machineFindings`, `doctorFindings`, `exposedContainers`, `parseExposed` e `doctorCommand`.
  - [x] **VERIFY**: Commands da linha AC-001 da seção 11: 2 pass, 0 fail; linha AC-002 da seção 11: 3 pass, 0 fail; linha AC-003 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal e arquivos, sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T013","refs":["US-001","FR-001","AC-001","AC-002","AC-003"],"files":["shared/ops/maintenance.ts","shared/commands/maintenance.ts"],"commands":[{"run":"bun test shared/tests/maintenance.test.ts -t \"pending init fails; items, outdated and shell warn|doctor --json reports runtime and SetupVibe findings\"","exit":0},{"run":"bun test shared/tests/maintenance.test.ts -t \"after init, a missing shell block is a safe fix|variant, both editions, exposed containers|docker ps lines bound to every interface\"","exit":0},{"run":"bun test shared/tests/commands.test.ts -t \"doctor reports the missing init as a failure with its fix\"","exit":0}]} -->

**Checkpoint**: `doctor --json` lista o init pendente com a correção.

#### Fase 3 — US-002 Atualizar o binário com conferência (P1)

**Objetivo**: upgrade com checksums e Sigstore.
**Teste independente**: `bun test shared/tests/upgrade-sigstore.test.ts`.

- [x] T014 [CODE] [US-002] Implementar o upgrade em shared/ops/maintenance.ts e shared/commands/maintenance.ts — Refs: US-002, FR-002, NFR-001, AC-004, AC-005, AC-006 — Depends: T004, T005, T006
  - [x] **PREP**: Confirmar os casos de T004, T005 e T006 e o código entregue em `v2.0.0-dev.6` e `v2.0.0-dev.14`.
  - [x] **EXECUTE**: Código existente: `upgradeAsset`, `UNSIGNED_RELEASE`, `verifySignature` e `upgradeCommand`.
  - [x] **VERIFY**: Commands da linha AC-004 da seção 11: 2 pass, 0 fail; linha AC-005 da seção 11: 3 pass, 0 fail; linha AC-006 da seção 11: 5 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal e arquivos, sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T014","refs":["US-002","FR-002","NFR-001","AC-004","AC-005","AC-006"],"files":["shared/ops/maintenance.ts","shared/commands/maintenance.ts"],"commands":[{"run":"bun test shared/tests/maintenance.test.ts -t \"match the release names|the check uses the saved channel, accepts an explicit one\"","exit":0},{"run":"bun test shared/tests/maintenance.test.ts -t \"an unavailable manifest keeps the cache|a missing or wrong checksum is refused|a failed replacement removes the temporary file\"","exit":0},{"run":"bun test shared/tests/maintenance.test.ts shared/tests/upgrade-sigstore.test.ts -t \"the last unsigned tag skips the bundle|cosign checks the sums and the bundle against the exact tag|upgrade requires the bundle for signed tags|without cosign the signature is skipped|the cosign command pins the release workflow\"","exit":0}]} -->

**Checkpoint**: um checksum errado deixa o executável intacto.

#### Fase 4 — US-003 Levar respostas, pedir ajuda e desinstalar (P2)

**Objetivo**: report, config export e import e self uninstall.
**Teste independente**: `bun test shared/tests/maintenance.test.ts -t "report|config export|self uninstall"`.

- [x] T015 [CODE] [US-003] Implementar o relatório, as respostas e a desinstalação em shared/ops/maintenance.ts e shared/commands/maintenance.ts — Refs: US-003, FR-003, NFR-002, AC-007, AC-008, AC-009 — Depends: T007, T008, T009
  - [x] **PREP**: Confirmar os casos de T007, T008 e T009 e o código entregue em `v2.0.0-dev.6` e `v2.0.0-dev.25`.
  - [x] **EXECUTE**: Código existente: `reportMarkdown`, `exportAnswers`, `MANAGED_DATA`, `selfUninstallSteps`, `reportCommand`, `selfCommand` e `configSubcommands`.
  - [x] **VERIFY**: Commands da linha AC-007 da seção 11: 3 pass, 0 fail; linha AC-008 da seção 11: 2 pass, 0 fail; linha AC-009 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal e arquivos, sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T015","refs":["US-003","FR-003","NFR-002","AC-007","AC-008","AC-009"],"files":["shared/ops/maintenance.ts","shared/commands/maintenance.ts"],"commands":[{"run":"bun test shared/tests/maintenance.test.ts shared/tests/commands.test.ts -t \"Markdown with doctor, items and the last run, secrets masked|report prints Markdown|report writes Markdown without secrets\"","exit":0},{"run":"bun test shared/tests/maintenance.test.ts -t \"produces an answers file without secrets|config export writes an answers file that config import accepts\"","exit":0},{"run":"bun test shared/tests/maintenance.test.ts -t \"removes only SetupVibe state, never backups or Portainer data|--keep-data removes only the shell files|self uninstall needs --yes without a terminal\"","exit":0}]} -->

**Checkpoint**: `self uninstall --dry-run` lista só o estado do SetupVibe.

#### Fase 5 — US-004 Copiar a chave SSH e rodar o CLI de skills (P3)

**Objetivo**: ssh copy-id e skill.
**Teste independente**: `bun test shared/tests/maintenance.test.ts -t "ssh copy-id|skill"`.

- [x] T016 [CODE] [US-004] Implementar o ssh copy-id e o skill em shared/ops/maintenance.ts e shared/commands/maintenance.ts — Refs: US-004, FR-004, NFR-002, AC-010, AC-011, AC-012 — Depends: T010, T011, T012
  - [x] **PREP**: Confirmar os casos de T010, T011 e T012 e o código entregue em `v2.0.0-dev.6`.
  - [x] **EXECUTE**: Código existente: `DEFAULT_KEYS`, `defaultPublicKey`, `COPY_ID_REMOTE`, `copyIdArgv`, `SSH_TARGET`, `sshCommand` e `skillCommand`.
  - [x] **VERIFY**: Commands da linha AC-010 da seção 11: 1 pass, 0 fail; linha AC-011 da seção 11: 1 pass, 0 fail; linha AC-012 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal e arquivos, sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T016","refs":["US-004","FR-004","NFR-002","AC-010","AC-011","AC-012"],"files":["shared/ops/maintenance.ts","shared/commands/maintenance.ts"],"commands":[{"run":"bun test shared/tests/maintenance.test.ts -t \"targets, key choice and the remote script\"","exit":0},{"run":"bun test shared/tests/maintenance.test.ts -t \"skill passes its arguments to the installed skills CLI\"","exit":0},{"run":"bun test shared/tests/maintenance.test.ts shared/tests/commands.test.ts -t \"ssh copy-id rejects invalid targets|ssh copy-id refuses a bad target\"","exit":0},{"run":"HOME=/tmp/claude-1001/s/411161753136/scratchpad/svhome bun run linux/src/main.ts linux doctor --json > /dev/null; test $? -eq 3","exit":0}]} -->

**Checkpoint**: `ssh copy-id bad@@x` sai com exit code 2.

#### Fase final — Qualidade

- [x] T017 [TEST] Executar a regressão de shared/tests/maintenance.test.ts, shared/tests/upgrade-sigstore.test.ts e shared/tests/commands.test.ts — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, NFR-001, NFR-002 — Depends: T013, T014, T015, T016
  - [x] **PREP**: Identificar as suítes da spec e os gates do Ato III.
  - [x] **EXECUTE**: `bun test shared/tests/maintenance.test.ts shared/tests/upgrade-sigstore.test.ts shared/tests/commands.test.ts` e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes; resultado dos gates registrado na seção 13.
  - [x] **VISUAL**: Não aplicável: a regressão roda testes, sem tela.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva da conversão retroativa na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T012 → T013–T016 → T017.
- Tarefas paralelas: T001 a T012 são independentes; T013 a T016 tocam arquivos diferentes.
- Estratégia de MVP: US-001 e US-002, que diagnosticam a máquina e mantêm o binário íntegro.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Bun 1.4.5 ou superior; o `cosign` local é opcional e muda só o caso de assinatura.

#### Riscos

- Os marcadores `// SPECSFY: SPEC-0010 <IDs>` foram aplicados aos casos de teste em 2026-12-06, sem mudar asserções → renomear, mover ou apagar um caso sem levar o marcador reprova o `gate trace` desta spec.
- O caso "config export writes the answers file and import reads it" de `shared/tests/commands.test.ts` depende do estado deixado pelos casos anteriores do mesmo bloco e falha quando roda isolado pelo filtro `-t` → ficou fora do AC-008, que usa os dois casos de `shared/tests/maintenance.test.ts`; passa na suíte completa do arquivo.
- O caso do cosign não roda no Windows → a conferência da assinatura no Windows fica sem prova automatizada.
- Os casos de `shared/tests/commands.test.ts` também servem a outras specs → os marcadores dessas linhas precisam do prefixo da spec.

#### Suposições

- O comportamento atual do código é o comportamento aceito da spec.

### 17. Decisões

- **DEC-001**: converter a spec retroativamente com o comportamento atual do código e dos testes, sem RED inventado; a alternativa de copiar o texto antigo deixaria a spec falsa onde o código mudou.
- **DEC-002**: manter `skill` como o CLI de skills da Vercel e `docs` como a documentação embutida, como ficou na dev.6; a spec 0014 cobre o command `docs`.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T19:12:43.532Z: 1 → 4. Retroativo: doctor, upgrade com checksums e Sigstore, report, respostas, self uninstall, ssh copy-id e skill; 12 cenários conferidos em testes existentes.
