# Especificação integrada: Troca da chave SSH fixada das VMs e recusas da mídia Debian no QEMU

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0078 |
| Slug | 0078-qemu-rekey-iso-refusals |
| Status | Complete |
| Effort | 4 |
| Effort updated at | 2026-12-14 |
| Effort rationale | Novo command `qemu vm rekey` em CLI, TUI, web, API e MCP, motivos de recusa da assinatura e código de rede no download, com manuais da Omarchy. |
| ClickUp Task | 17tr6jhf0k4 |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim. Ação na tela de VMs do QEMU da TUI e na página QEMU da web. |
| Atualizada em | 2026-12-14 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

A entrega da spec 0023 deixou três pendências no QEMU da Omarchy: não havia
command para trocar a chave SSH de host fixada de uma VM depois de reinstalar
o convidado; uma chave Debian CD expirada (`EXPKEYSIG`) podia passar, porque o
gpg ainda imprime `VALIDSIG` e pode sair com 0; e uma falha de rede no `qemu
iso fetch` saía com 3 (`CONFIG`) e não com 5 (`NETWORK_OR_API`). Além disso,
`shared/tests/ecosystem.test.ts` falhava rodado sozinho.

#### Resultado desejado

`qemu vm rekey` troca a chave fixada depois de mostrar a impressão digital
antiga e a nova, nas mesmas superfícies das outras ações de VM. A mídia
Debian é recusada com o motivo de cada linha de status do gpg, e o download
que falha sai com 5 e o diagnóstico do curl.

#### Métricas de sucesso

- `qemu vm rekey dev --host-key <nova> --confirm dev --dry-run` mostra as
  duas impressões digitais e não grava nada.
- `EXPKEYSIG` recusa a mídia com 3 e `reason: expired-key`.
- Download sem rede sai com 5.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o gpg imprime `VALIDSIG` também para chave expirada ou revogada
  e pode sair com 0; só as linhas `EXPKEYSIG`, `REVKEYSIG`, `EXPSIG`,
  `BADSIG`, `ERRSIG` e `NO_PUBKEY` dizem o motivo.
- **R-002**: a impressão digital do OpenSSH é `SHA256:` mais o SHA-256 em
  base64 sem `=` do blob da chave, a mesma de `ssh-keygen -lf`.

#### Fontes e contexto consultados

- Seção 16 da `specs/completed/0023-native-editions-wsl-qemu-catalog/spec.md`.
- `shared/virtualization/qemu.ts`, `shared/virtualization/iso.ts`,
  `shared/commands/virtualization.ts`, `shared/mcp/edition-operations.ts`.

#### Documentação consultada

- `omarchy/docs/cli.md`, `omarchy/docs/mcp.md` e os pares em inglês.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo.

#### Dúvidas respondidas

- **Q**: Aceitar a chave nova na primeira conexão? → **A**: Não. A chave
  vem da pessoa, lida no console da VM; nada é aceito na primeira conexão.
- **Q**: O WSL ganha `rekey`? → **A**: Não. O WSL não fixa chave de host.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- `qemu vm rekey` com `--host-key`, `--confirm` e `--dry-run`.
- Ação na TUI e na web, operação da API, ação `rekey` da tool `omarchy_qemu`.
- Motivo da recusa da assinatura e código 5 no download.
- `ecosystem.test.ts` rodando sozinho.

#### Fora de escopo

- Homologação em máquina real com KVM, que segue na tarefa da spec 0023.

#### Atores

- **Pessoa na Omarchy**: troca a chave depois de reinstalar o convidado.
- **Agente pelo MCP**: pede a troca com prévia e confirmação.

### 4. Princípios e restrições do projeto

- **PR-001**: Nada é aceito na primeira conexão SSH com um convidado.
- **PR-002**: TUI e web têm as mesmas ações, pelos mesmos commands.

### 5. Histórias de usuário

#### US-001 — Trocar a chave fixada de uma VM (P1)

Como pessoa que reinstalou o convidado, quero trocar a chave SSH fixada da
VM vendo as duas impressões digitais, para voltar a preparar a Remote sem
apagar a VM.

**Por que P1**: sem isso, a única saída era remover e recriar a VM.
**Teste independente**: `bun test shared/tests/qemu-rekey.test.ts`.
**Requisitos**: FR-001, FR-002, NFR-001

#### US-002 — Saber por que a mídia foi recusada (P1)

Como pessoa que baixa a mídia Debian, quero saber se a assinatura foi
recusada por chave expirada, revogada ou assinatura ruim, e distinguir uma
falha de rede, para saber o que fazer.

**Por que P1**: chave expirada passava; falha de rede parecia erro de configuração.
**Teste independente**: `bun test shared/tests/qemu-rekey.test.ts`.
**Requisitos**: FR-003, FR-004, NFR-001

### 6. Cenários BDD de aceite

#### AC-001 — Prévia e troca da chave

**Cobre**: US-001, US-002, FR-001, FR-002, FR-003, FR-004, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-001
Feature: qemu vm rekey

  Scenario: troca com as duas impressões digitais
    Given uma VM com chave de host fixada
    When a pessoa roda qemu vm rekey com a chave nova e o nome confirmado
    Then a prévia mostra a impressão digital antiga e a nova sem gravar
    And a execução regrava known_hosts com a chave nova
```

#### AC-002 — Recusas da troca

**Cobre**: US-001, US-002, FR-001, FR-002, FR-003, FR-004, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-002
Feature: qemu vm rekey

  Scenario: pedido inválido
    Given uma VM
    When o nome não confere, a chave é inválida ou não há chave fixada
    Then o comando sai com 2 ou 3
    And known_hosts fica igual
```

#### AC-003 — Mesma ação em todas as superfícies

**Cobre**: US-001, US-002, FR-001, FR-002, FR-003, FR-004, NFR-001

```gherkin
@US-001 @FR-002 @NFR-001 @AC-003
Feature: Paridade

  Scenario: TUI, web, API e MCP
    Given a edição omarchy
    When a pessoa ou um agente pedem a troca
    Then todos rodam qemu vm rekey pelo registro de commands
    And o MCP aplica só com confirm_name igual ao nome
```

#### AC-004 — Motivo da recusa da assinatura

**Cobre**: US-001, US-002, FR-001, FR-002, FR-003, FR-004, NFR-001

```gherkin
@US-002 @FR-003 @NFR-001 @AC-004
Feature: Mídia Debian

  Scenario: assinatura recusada
    Given o gpg devolve EXPKEYSIG, REVKEYSIG, EXPSIG, BADSIG ou outra chave
    When o SetupVibe confere SHA256SUMS
    Then a mídia é recusada com 3 e o motivo em details.reason
    And nada entra no cache, mesmo com VALIDSIG e saída 0 do gpg
```

#### AC-005 — Falha de rede

**Cobre**: US-001, US-002, FR-001, FR-002, FR-003, FR-004, NFR-001

```gherkin
@US-002 @FR-004 @NFR-001 @AC-005
Feature: Mídia Debian

  Scenario: download falha
    Given o curl não alcança o espelho do Debian
    When o SetupVibe baixa a mídia
    Then o comando sai com 5 e o diagnóstico do curl
    And o cache não guarda arquivo parcial
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `qemu vm rekey <name> --host-key <key> --confirm <name>`
  troca a chave fixada em `known_hosts`, com `--dry-run` mostrando as
  impressões digitais `SHA256:` antiga e nova; chave igual não muda nada.
- **FR-002**: A TUI, a web, a API (`POST /api/v1/operations`) e a ação
  `rekey` da tool `omarchy_qemu` rodam o mesmo command; o MCP exige
  `confirm_name` para aplicar.
- **FR-003**: A recusa da assinatura da mídia traz o motivo
  (`expired-key`, `revoked-key`, `expired-signature`, `bad-signature`,
  `unverifiable`, `other-key`), decidido pelas linhas de status do gpg.
- **FR-004**: Download que falha sai com `NETWORK_OR_API` (5), a URL e o
  diagnóstico do curl; curl ausente sai com `NOT_FOUND` (6).

#### Não funcionais

- **NFR-001**: A prévia não grava nem aceita chave; nenhuma mídia recusada
  ou parcial fica no cache. **Verificação**:
  `bun test shared/tests/qemu-rekey.test.ts`.

#### Erros e casos-limite

- VM sem chave fixada: 3, com a orientação de usar `vm provision --host-key`.
- gpg com saída diferente de 0 sem linha de recusa: 3.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

As fases listadas (`specify`, `tasks`, `implement` e `validate`) carregam a
skill especialista no modo indicado.

#### Contexto existente

- `qemuAction` e `planVm` em `shared/virtualization/qemu.ts` tratam as ações
  de VM sob a trava exclusiva.

#### Arquitetura e módulos

- `shared/virtualization/qemu.ts`: `planRekey` e `hostKeyFingerprint`.
- `shared/virtualization/iso.ts`: `signatureVerdict` e o download.
- `shared/commands/virtualization.ts`: entrada `vm rekey`.
- `shared/mcp/edition-operations.ts`, `shared/parity.ts`,
  `shared/service/api/operations/catalog.ts`.
- `shared/tui/virtual-actions.ts`, `shared/tui/virtual-details.ts`,
  `web/src/modules/qemu/QemuPage.tsx`.

#### Migrations

- Não aplicável.

#### Models

- Sem banco: `known_hosts` da VM.

#### Controllers e casos de uso

- `qemu vm rekey`; `qemu iso fetch`.

#### Views e experiência

- Menu de ações da VM na TUI e na web.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- A web roda pelo diálogo de operação existente.

#### Estrutura de arquivos

```text
specs/<estado>/0078-qemu-rekey-iso-refusals/spec.md
shared/virtualization/qemu.ts
shared/virtualization/iso.ts
shared/commands/virtualization.ts
shared/mcp/edition-operations.ts
shared/parity.ts
shared/service/api/operations/catalog.ts
shared/tui/virtual-actions.ts
shared/tui/virtual-details.ts
web/src/modules/qemu/QemuPage.tsx
shared/tests/qemu-rekey.test.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Chave fixada | `known_hosts` da VM | uma linha `setupvibe-<uuid> <tipo> <base64>` | VM |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Chave fixada | chave antiga | `qemu vm rekey` confirmado | chave nova | a chave nova vem da pessoa |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim.

#### Stack e convenções de interface

- TUI OpenTUI do SetupVibe; web React com `DataGrid`, `DetailPanel` e o
  diálogo de operação.

#### Telas e responsabilidades

- Tela de VMs do QEMU (TUI) e página `/qemu` (web): trocar a chave da VM.

#### Fluxo de informação e navegação

- Ação **Trocar a chave do host SSH** → campo da chave nova → plano com as
  duas impressões digitais → confirmação → resultado com as duas chaves.

#### Menus e navegação principal

- Não há menu novo: a ação fica na tela de VMs, alcançada pelo menu QEMU da TUI (VM → ações → **Trocar a chave do host SSH**) e pela rota `/qemu?vm=<nome>` da web (menu de ações da VM), ao lado de **Preparar a Remote** e **Remover VM**.

#### Formulários e ações

- Formulário de um campo (chave pública ou caminho) e ação com aviso.

#### Composição e disposição

- Mesma composição das outras ações de VM.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| QEMU | QemuPage | ação de troca da chave | `web/src/modules/qemu/QemuPage.tsx` | formulário e OperationDialog | projeto | reuso |

#### Estados e acessibilidade

- Aviso de troca, plano, erro e resultado; ação por teclado no menu.

#### Contrato CRUD

- **Operações**: editar
- As telas incluídas usam o mesmo `PageHeader` reutilizável da página QEMU, com variações por props.
- **editar**: o botão do menu de ações da VM abre o formulário da chave nova e a ação de confirmar altera a chave fixada pelo diálogo de operação — Tarefa: T003
- Listar, consultar, criar e apagar não mudam nesta spec.

#### Revisão visual durante o desenvolvimento

- Conferir bordas, espaçamentos, margens, padding e tipografia do formulário
  e do resultado contra as ações vizinhas (**Preparar a Remote**), nos quadros
  da TUI e nas capturas da web regenerados por `bun run screenshots`.

#### APIs expostas

- Operação `qemu vm rekey` em `POST /api/v1/operations`; ação `rekey` da
  tool `omarchy_qemu`.

#### APIs externas utilizadas

- Espelho do Debian (`cdimage.debian.org`) e gpg local.

#### Documentação das APIs consultadas

- `omarchy/docs/mcp.md`.

#### Eventos e outros contratos

- Não aplicável.

### 11. Estratégia TDD

- **Unidade**: `shared/tests/qemu-rekey.test.ts` (13 casos).
- **Integração/contrato**: `virtualization.test.ts`, `mcp-editions.test.ts`,
  `tui-virtual.test.ts` e `ecosystem.test.ts` rodado sozinho.
- **BDD/aceite**: AC-001 a AC-005 na seção 6.
- **Runner TDD**: `bun test`.
- **E2E**: Não aplicável; a homologação com KVM segue na tarefa da 0023.
- **Verificação manual**: Não aplicável.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001, AC-001, AC-002 | AC-001, AC-002 | prévia, troca e recusas | HEAD f641faa: `signatureVerdict` não exportado, 0 pass, 1 fail | 13 pass, 0 fail | `virtualization.test.ts` |
| US-001, FR-002, NFR-001, AC-003 | AC-003 | TUI, web, API e MCP | mesmo RED | 13 pass | `mcp-editions.test.ts` |
| US-002, FR-003, NFR-001, AC-004 | AC-004 | motivos do gpg | mesmo RED | 13 pass | `virtualization.test.ts` |
| US-002, FR-004, NFR-001, AC-005 | AC-005 | rede e curl ausente | mesmo RED | 13 pass | `bun test` completo |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003 | Unidade | `shared/tests/qemu-rekey.test.ts` | Passed |
| FR-002 | AC-001, AC-003, AC-004 | Contrato | `shared/tests/qemu-rekey.test.ts` | Passed |
| FR-003 | AC-003, AC-004, AC-005 | Unidade | `shared/tests/qemu-rekey.test.ts` | Passed |
| FR-004 | AC-002, AC-004, AC-005 | Unidade | `shared/tests/qemu-rekey.test.ts` | Passed |
| NFR-001 | AC-001 a AC-005 | Regressão | `bun test` | Passed |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed
- **Comando**: `specsfy gate spec 0078`
- **Achados**: menu e navegação mapeados; sem erros.

#### Gate do Ato II — Plano

- **Resultado**: Passed
- **Comando**: `specsfy gate tasks 0078`
- **Achados**: sem erros.

#### Gate do Ato III — Entrega

- **Resultado**: Passed
- **Comando**: `specsfy gate trace 0078` e `specsfy gate acceptance 0078`
- **Achados**: `bun test` com 1778 pass; as falhas restantes são do preflight de disco (código 14) e falham igual no HEAD. `ecosystem.test.ts` sozinho: 13 pass. `docs:coverage` em 100%.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Cada tarefa possui exatamente este checklist, atualizado durante a execução:

```markdown
  - [ ] **PREP**: Confirmar escopo, IDs, dependências e baseline.
  - [ ] **EXECUTE**: Produzir a entrega no caminho declarado.
  - [ ] **VERIFY**: Executar a verificação focal adequada.
  - [ ] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia do sistema; se não houver interface, registrar `Não aplicável` e o motivo.
  - [ ] **EVIDENCE**: Registrar comando, resultado e IDs nas seções 11–13.
  - [ ] **IMPROVE**: Registrar melhoria aplicada ou ausência justificada.
```

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Derivar dos AC-001 a AC-005 os casos Bun Test em shared/tests/qemu-rekey.test.ts — Refs: US-001, US-002, FR-001, FR-002, FR-003, FR-004, NFR-001, AC-001, AC-002, AC-003, AC-004, AC-005 — Depends: none
  - [x] **PREP**: Lido o harness de `virtualization.test.ts`.
  - [x] **EXECUTE**: 13 casos com marcadores `SPECSFY: SPEC-0078`.
  - [x] **VERIFY**: RED contra o HEAD f641faa.
  - [x] **VISUAL**: Não aplicável: só teste.
  - [x] **EVIDENCE**: Seção 11.
  - [x] **IMPROVE**: O host falso devolve gpg com saída 0 e linha de recusa, o caso que passava antes.

#### Fase 2 — US-001

- [x] T002 [CODE] [US-001] Implementar a troca em shared/virtualization/qemu.ts e shared/commands/virtualization.ts — Refs: US-001, FR-001, NFR-001, AC-001, AC-002 — Depends: T001
  - [x] **PREP**: Lido o `provision`, que fixa a primeira chave.
  - [x] **EXECUTE**: `planRekey`, `hostKeyFingerprint` e a entrada `vm rekey`.
  - [x] **VERIFY**: `bun test shared/tests/qemu-rekey.test.ts`.
  - [x] **VISUAL**: Não aplicável: sem tela.
  - [x] **EVIDENCE**: Seções 11 e 12.
  - [x] **IMPROVE**: Chave igual devolve plano vazio, sem regravar.
  <!-- specsfy:evidence {"task":"T002","refs":["US-001","FR-001","NFR-001","AC-001","AC-002"],"files":["shared/virtualization/qemu.ts","shared/commands/virtualization.ts"],"commands":[{"run":"bun test shared/tests/qemu-rekey.test.ts","exit":0}]} -->

- [x] T003 [CODE] [US-001] Ligar o botão e a ação de editar a chave na TUI, na web, na API e no MCP em shared/tui/virtual-actions.ts, shared/tui/virtual-details.ts, web/src/modules/qemu/QemuPage.tsx, shared/parity.ts e shared/mcp/edition-operations.ts — Refs: US-001, FR-002, NFR-001, AC-003 — Depends: T002
  - [x] **PREP**: Lidas as ações de VM existentes.
  - [x] **EXECUTE**: Ação com aviso, formulário, resultado, operação da API e ação MCP com `confirm_name`.
  - [x] **VERIFY**: `bun test shared/tests/qemu-rekey.test.ts shared/tests/mcp-editions.test.ts`.
  - [x] **VISUAL**: Conferidos bordas, espaçamentos, margens, padding e tipografia do formulário contra **Preparar a Remote**, nos quadros e capturas regenerados.
  - [x] **EVIDENCE**: Seção 12.
  - [x] **IMPROVE**: A descrição da tool `wsl_distro` deixou de citar `rekey`, que é só do QEMU.
  <!-- specsfy:evidence {"task":"T003","refs":["US-001","FR-002","NFR-001","AC-003"],"files":["shared/tui/virtual-actions.ts","shared/tui/virtual-details.ts","web/src/modules/qemu/QemuPage.tsx","shared/parity.ts","shared/mcp/edition-operations.ts"],"commands":[{"run":"bun test shared/tests/qemu-rekey.test.ts","exit":0}]} -->

#### Fase 3 — US-002

- [x] T004 [CODE] [US-002] Recusar a mídia pelo motivo e tratar a rede em shared/virtualization/iso.ts — Refs: US-002, FR-003, FR-004, NFR-001, AC-004, AC-005 — Depends: T001
  - [x] **PREP**: Lidas as linhas de status do gpg.
  - [x] **EXECUTE**: `signatureVerdict` e o download com `NETWORK_OR_API`.
  - [x] **VERIFY**: `bun test shared/tests/qemu-rekey.test.ts shared/tests/virtualization.test.ts`.
  - [x] **VISUAL**: Não aplicável: sem tela.
  - [x] **EVIDENCE**: Seções 11 e 12.
  - [x] **IMPROVE**: `signedByDebianCd` segue exportado para os chamadores antigos.
  <!-- specsfy:evidence {"task":"T004","refs":["US-002","FR-003","FR-004","NFR-001","AC-004","AC-005"],"files":["shared/virtualization/iso.ts"],"commands":[{"run":"bun test shared/tests/qemu-rekey.test.ts","exit":0}]} -->

- [x] T005 [DOC] [US-001] Documentar em omarchy/docs/cli.md, omarchy/docs/mcp.md, docs/comandos.md e nos pares em inglês — Refs: US-001, FR-001, FR-002, NFR-001, AC-001, AC-003 — Depends: T003
  - [x] **PREP**: Seção `qemu vm remove` como modelo.
  - [x] **EXECUTE**: Seção do command, ação e campos da tool, mapa.
  - [x] **VERIFY**: `bun run docs:coverage` em 100%.
  - [x] **VISUAL**: Não aplicável: texto.
  - [x] **EVIDENCE**: Seção 13.
  - [x] **IMPROVE**: Contagens de tools dos `mcp.md` corrigidas com as tools da spec 0077.

#### Fase final — Qualidade

- [x] T006 [TEST] [US-002] Rodar a regressão de shared/tests/qemu-rekey.test.ts com bun test completo e ecosystem.test.ts sozinho — Refs: US-001, US-002, FR-001, FR-002, FR-003, FR-004, NFR-001, AC-001, AC-002, AC-003, AC-004, AC-005 — Depends: T004, T005
  - [x] **PREP**: Asserções antigas da 0023 atualizadas (contagem de ações, mensagem de download).
  - [x] **EXECUTE**: `bun test`, `bun run typecheck`, `bun run docs:coverage`.
  - [x] **VERIFY**: Só falhas do preflight de disco (código 14), que falham igual no HEAD.
  - [x] **VISUAL**: Capturas regeneradas por `bun run screenshots`, conferindo bordas, espaçamentos, margens, padding e tipografia.
  - [x] **EVIDENCE**: Seção 13.
  - [x] **IMPROVE**: `ecosystem.test.ts` registra as edições e passa sozinho.

### 15. Ordem de execução

- Caminho crítico: T001 → T002 → T003 → T005 → T006; T004 depois de T001.
- Tarefas paralelas: T004 com T002.
- Estratégia de MVP: US-001 e US-002 completas.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- gpg e curl no host; chave Debian CD fixada em `DEBIAN_CD_KEY`.

#### Riscos

- A homologação com KVM real segue pendente na tarefa da spec 0023.

#### Suposições

- A pessoa tem acesso ao console da VM para ler a chave nova.

### 17. Decisões

- **DEC-001**: A troca exige a chave nova da pessoa e o nome confirmado; não
  há aceite na primeira conexão. Decisão do orquestrador em 2026-12-14
  (pedido do Luiz: zerar pendências).
- **DEC-002**: As linhas de status do gpg decidem a recusa, não a saída do gpg.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.
