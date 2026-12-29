# Especificação integrada: Proxmox VE: editar uma conexão

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0120 |
| Slug | 0120-proxmox-editar-conexao |
| Status | Complete |
| Effort | 5 |
| Effort updated at | 2026-12-29 |
| Effort rationale | Um command novo sobre a tabela e o cofre que já existem, com teste antes de gravar e volta atrás numa falha; uma rota PATCH com a regra da chave da API, uma tool no MCP, a página de edição na web com mockup e Storybook, a ação na TUI, a mensagem do certificado vencido e os manuais de quatro edições em dois idiomas. Sem tabela nova. O cuidado maior é o token guardado não ir para outro endereço sem a pessoa. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (página Editar servidor na web, com o botão Editar no cartão e na página do servidor, e a ação de editar na lista de servidores da aba Proxmox da TUI) |
| Atualizada em | 2026-12-29 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Uma conexão do Proxmox (spec 0090) não muda depois de criada. O Luiz
cadastrou um servidor cujo certificado venceu e, para trocar o endereço, o
token ou a conferência do certificado, precisaria remover a conexão e
adicionar de novo. O pedido, em 29/12/2026, foi literal: "permitir editar
os dados do proxmox". Hoje a mensagem de certificado recusado fala só de
certificado autoassinado e manda adicionar a conexão de novo, e a ajuda dos
erros de token e de cofre manda remover e adicionar.

#### Resultado desejado

O operador corrige o endereço, o token ou a conferência do certificado de
uma conexão no lugar, pela CLI, pela API, pela web e pela TUI, vendo antes
se os dados novos funcionam, sem perder o nome, que é a chave do histórico,
das rotas e do cofre. Um agente pelo MCP troca só o token e volta a
conferir o certificado.

#### Métricas de sucesso

- `proxmox connection edit casa --url https://novo:8006` testa, grava e
  mantém o nome, sem remover nada.
- Uma edição cujo teste falha não grava nada, e a pessoa pode salvar assim
  mesmo.
- A chave da API e o MCP não conseguem levar o token guardado para outro
  endereço.
- `bun run docs:coverage` em 100% com o command novo.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura de `shared/proxmox/connections.ts` (linha de
  `proxmox_connections` e segredo `proxmox.<nome>` no cofre),
  `shared/proxmox/transport.ts` (`networkFailure`, `apiTls`),
  `shared/commands/proxmox.ts` (`connection add|test|remove`),
  `shared/service/api/routes/proxmox.ts` (`createConnection`),
  `shared/mcp/tools.ts` (`proxmox_connection_*`), `shared/parity.ts`,
  `shared/tui/proxmox-dialog.ts`, `shared/tui/proxmox.ts` e
  `web/src/modules/proxmox/ConnectionForm.tsx`, em 29/12/2026.

#### Fontes e contexto consultados

- `specs/completed/0090-*` (conexões) e `0108-proxmox-grupos/` (modelo de
  spec e de AFTER nos testes de MCP).
- Brief `estado/briefs/setupvibe-2026-12-29-pe1-opus-proxmox-editar-conexao.md`
  do Hub.

#### Documentação consultada

- API do Proxmox VE: `GET /version` e `GET /nodes`, as mesmas leituras do
  `connection test`.
- Códigos de erro do OpenSSL no Bun: `CERT_HAS_EXPIRED` para certificado
  vencido, `DEPTH_ZERO_SELF_SIGNED_CERT` e `SELF_SIGNED_CERT_IN_CHAIN` para
  autoassinado.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: as fontes são o código do repositório.

#### Dúvidas respondidas

- O nome muda? Não: é a chave do histórico, das rotas e do cofre (DEC-001).
- Testa antes de gravar? Sim, com os dados novos em memória; falhou, não
  grava, e a pessoa pode salvar assim mesmo (DEC-002).
- Quem pode levar o token para outro endereço? Só a pessoa: sessão da web,
  CLI e TUI (DEC-003).

#### Dúvidas abertas

Nenhuma. O brief fixou as escolhas; as que ficaram para o lote estão na
seção 17.

### 3. Escopo e atores

#### Incluído

- `proxmox connection edit <nome>` com `--url`, `--token-id`,
  `--token-env`, `--token-stdin`, `--insecure`, `--verify`, `--no-test` e
  `--dry-run`.
- `PATCH /api/v1/proxmox/connections/:name` com OpenAPI.
- Tool `proxmox_connection_edit` no MCP, por stdio e HTTP.
- Página Editar servidor na web, com mockup e Storybook.
- Ação de editar na lista de servidores da TUI.
- Mensagem de certificado vencido, em português e inglês, na CLI, na web e
  na TUI.
- Manuais das quatro edições com Proxmox, pt-BR e en, e as páginas de guia
  que mandavam remover e adicionar.

#### Fora de escopo

- Renomear uma conexão.
- Trocar o modo entre `api` e `local`.
- Editar uma conexão `local`, que não tem endereço, token nem certificado.
- Renovar o certificado no servidor.

#### Atores

- Operador: Luiz e quem administra servidores com o SetupVibe pela TUI,
  pela web (Tailscale), pela CLI ou por um agente no MCP.

### 4. Princípios e restrições do projeto

- PR-001: paridade TUI, web, MCP e CLI (regras de 06/12 e 22/12/2026), com
  a exceção do endereço e do certificado no MCP (DEC-003).
- PR-002: a web e o MCP chamam o mesmo módulo e o command registrado.
- PR-003: o segredo do token não passa por argumento, nunca volta para a
  tela e não aparece em mensagem nem em log.
- PR-004: os testes usam `fetch` falso e `SETUPVIBE_HOME` temporário;
  nenhum teste chama um Proxmox real.
- PR-005: código e mensagens da CLI em inglês; textos da TUI e da web pelos
  arquivos de i18n.

### 5. Histórias de usuário

#### US-001 — Corrigir uma conexão no lugar (P1)

Como operador, quero trocar o endereço, o token ou a conferência do
certificado de um servidor cadastrado, para não remover e adicionar de novo.

**Por que P1**: é o pedido.
**Teste independente**: `connection edit casa --url ...` gravar o endereço
novo e manter o nome.
**Requisitos**: FR-001, FR-002, NFR-001, NFR-003

#### US-002 — Não estragar o que funciona (P1)

Como operador, quero que a edição teste os dados novos antes de gravar e
que o token guardado não vá para outro endereço sem eu pedir.

**Por que P1**: um endereço errado com o token guardado entrega o token a
outro servidor.
**Teste independente**: um teste que falha não grava, e a chave da API não
muda o endereço.
**Requisitos**: FR-002, FR-003, FR-004, NFR-001, NFR-002

#### US-003 — Editar de qualquer superfície (P1)

Como operador, quero editar pela web, pela TUI e por um agente, e entender
quando o certificado venceu.

**Por que P1**: paridade é regra do projeto.
**Teste independente**: a página Editar servidor abre preenchida, a TUI tem
a tecla, o MCP tem a tool.
**Requisitos**: FR-004, FR-005, FR-006, FR-007, NFR-002, NFR-003

### 6. Cenários BDD de aceite

#### AC-001 — Editar o que foi dado

**Cobre**: US-001, FR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-002 @AC-001
Feature: Editar uma conexão

  Scenario: só o que foi dado
    Given a conexão "casa" com endereço, token e certificado conferido
    When o operador roda "proxmox connection edit casa --token-id 'root@pam!novo' --token-env PVE_TOKEN"
    Then o token muda, o segredo novo vai para o cofre e o endereço e a conferência continuam

  Scenario: nada para mudar
    When o operador roda "proxmox connection edit casa" sem opção, ou com os mesmos valores
    Then a saída diz que não há o que mudar e nada é gravado

  Scenario: o nome não muda
    Then a ajuda de "connection edit" explica que o nome é a chave do histórico, das rotas e do cofre

  Scenario: conexão local
    When o operador edita uma conexão local
    Then a resposta recusa e diz que uma conexão local não tem o que editar
```

#### AC-002 — Testar antes de gravar

**Cobre**: US-001, US-002, FR-001, FR-002, NFR-001

```gherkin
@US-001 @US-002 @FR-001 @FR-002 @NFR-001 @AC-002
Feature: Teste antes de gravar

  Scenario: o teste passa
    When o operador edita o endereço e o servidor novo responde
    Then a linha, o segredo, o horário do teste e a versão são gravados de uma vez

  Scenario: o teste falha
    When o servidor novo não responde ou recusa o token
    Then nada é gravado, o segredo antigo segue no cofre e a saída mostra a causa

  Scenario: salvar assim mesmo
    When o operador repete com "--no-test"
    Then os dados são gravados e o horário do teste e a versão ficam vazios

  Scenario: plano
    When o operador passa "--dry-run"
    Then a saída mostra o antes e o depois de cada campo, sem chamar o servidor e sem gravar
```

#### AC-003 — Falha no meio não deixa metade

**Cobre**: US-001, US-002, FR-002, NFR-001

```gherkin
@US-001 @US-002 @FR-002 @NFR-001 @AC-003
Feature: Gravação inteira

  Scenario: cofre que falha
    Given o teste passou
    When gravar o segredo novo no cofre falha
    Then a linha continua como estava e o segredo antigo continua no cofre

  Scenario: valores inválidos
    When o endereço não é https ou o token-id traz o segredo
    Then a resposta recusa com o campo e não repete o valor

  Scenario: opções em conflito
    When o operador passa "--insecure" e "--verify" juntos, ou "--token-env" e "--token-stdin" juntos
    Then a resposta recusa antes de testar
```

#### AC-004 — O token guardado não vai para outro endereço sem a pessoa

**Cobre**: US-002, FR-003, FR-004, FR-005, NFR-002

```gherkin
@US-002 @FR-003 @FR-004 @FR-005 @NFR-002 @AC-004
Feature: Endereço e certificado só com a pessoa

  Scenario: chave da API
    When a chave da API pede um endereço novo ou desliga a conferência do certificado
    Then a resposta é 403 "session_required" e nada muda

  Scenario: revisão
    When a sessão da web, a CLI ou a TUI troca o endereço
    Then a revisão diz "o token guardado passa a ser enviado para <endereço novo>"

  Scenario: MCP
    Then a tool de editar do MCP não aceita endereço nem desligar a conferência, e a descrição orienta a fazer pela web ou pela CLI
```

#### AC-005 — API

**Cobre**: US-003, FR-001, FR-002, FR-004, NFR-002

```gherkin
@US-003 @FR-001 @FR-002 @FR-004 @NFR-002 @AC-005
Feature: PATCH da conexão

  Scenario: edição
    When a sessão envia "PATCH /api/v1/proxmox/connections/casa" com os campos novos
    Then a resposta traz a conexão gravada, sem o segredo

  Scenario: teste que falha
    Then a resposta é 502 com o motivo, "saved: false", e o corpo pode repetir com "test: false"

  Scenario: OpenAPI
    Then o documento descreve a rota, com "tokenSecret" como writeOnly
```

#### AC-006 — MCP

**Cobre**: US-003, FR-005, NFR-003

```gherkin
@US-003 @FR-005 @NFR-003 @AC-006
Feature: Tool de editar

  Scenario: plano por padrão
    When um agente chama "proxmox_connection_edit" sem "dry_run: false"
    Then a resposta é o plano, sem gravar

  Scenario: token e certificado
    Then a tool aceita só "token_id", "token_env" e "verify", por stdio e HTTP, nas quatro edições com Proxmox
```

#### AC-007 — Web

**Cobre**: US-003, FR-003, FR-006, NFR-002, NFR-003

```gherkin
@US-003 @FR-003 @FR-006 @NFR-002 @NFR-003 @AC-007
Feature: Página Editar servidor

  Scenario: abrir
    When o operador clica em "Editar" no cartão ou na página do servidor
    Then a página "/proxmox/:connection/connection/edit" abre com o formulário preenchido e o campo do segredo vazio, dizendo que vazio mantém o atual

  Scenario: nada mudou e salvo
    Then sem mudança a página diz que não há o que salvar, e depois de salvar volta à página do servidor lendo os dados novos
```

#### AC-008 — TUI

**Cobre**: US-003, FR-007, NFR-003

```gherkin
@US-003 @FR-007 @NFR-003 @AC-008
Feature: Editar na TUI

  Scenario: tecla
    When o operador tecla "i" na lista de servidores
    Then o formulário de servidor abre preenchido, com o nome e o modo fixos e o segredo vazio
```

#### AC-009 — Certificado vencido

**Cobre**: US-003, FR-008

```gherkin
@US-003 @FR-008 @AC-009
Feature: Certificado que venceu

  Scenario: CLI
    When o servidor apresenta um certificado vencido
    Then o erro diz que o certificado venceu, com o tipo "tls" e o motivo "expired", e aponta para renovar ou editar a conexão

  Scenario: autoassinado
    Then o certificado autoassinado continua com o tipo "tls" e aponta para editar a conexão em vez de adicionar de novo
```

#### AC-010 — Erros da rota

**Cobre**: US-003, FR-004, NFR-001, NFR-002

```gherkin
@US-003 @FR-004 @NFR-001 @NFR-002 @AC-010
Feature: Erros do PATCH

  Scenario: erros
    Then nome desconhecido é 404, campo inválido é 422 sem repetir o valor, corpo grande é 413, conexão local é 400 e origem cruzada é 403
```

#### AC-011 — Confirmação no MCP

**Cobre**: US-003, FR-005, NFR-003

```gherkin
@US-003 @FR-005 @NFR-003 @AC-011
Feature: Confirmar pela tool

  Scenario: confirmação
    When o agente chama com "dry_run: false" e sem "confirm: true"
    Then a resposta recusa
```

#### AC-012 — Teste que falha na web

**Cobre**: US-003, FR-002, FR-003, FR-006, NFR-002

```gherkin
@US-003 @FR-002 @FR-003 @FR-006 @NFR-002 @AC-012
Feature: Salvar assim mesmo na web

  Scenario: teste que falha
    When o teste dos dados novos falha
    Then a página mostra a causa e o botão "Salvar assim mesmo"
```

#### AC-013 — Estados da página

**Cobre**: US-003, FR-006, FR-008

```gherkin
@US-003 @FR-006 @FR-008 @AC-013
Feature: Estados da página Editar servidor

  Scenario: estados
    Then a página tem carregando, servidor não encontrado e conexão local sem o que editar
```

#### AC-014 — Teste que falha na TUI

**Cobre**: US-003, FR-002, FR-007, NFR-002

```gherkin
@US-003 @FR-002 @FR-007 @NFR-002 @AC-014
Feature: Salvar assim mesmo na TUI

  Scenario: teste que falha
    When o teste falha
    Then o formulário mostra a causa e oferece "Salvar assim mesmo"
```

#### AC-015 — Tecla de editar na TUI

**Cobre**: US-003, FR-007, NFR-003

```gherkin
@US-003 @FR-007 @NFR-003 @AC-015
Feature: Tecla de editar

  Scenario: chips
    Then a barra de teclas mostra "i Editar" com a lista de servidores em foco, sem conflito com as teclas globais nem as do módulo
```

#### AC-017 — Certificado vencido nas telas

**Cobre**: US-003, FR-008, NFR-003

```gherkin
@US-003 @FR-008 @NFR-003 @AC-017
Feature: Texto do certificado vencido

  Scenario: web e TUI
    Then a web e a TUI mostram "O certificado do servidor venceu" e "The certificate of the server expired", com o caminho para renovar ou editar
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `proxmox connection edit <nome>` deve mudar só o endereço, o token-id, o segredo e a conferência do certificado que forem dados, manter o nome e o modo, dizer quando não há o que mudar e recusar uma conexão local.
- **FR-002**: a edição deve testar os dados novos em memória (versão e nós) antes de gravar; passou, grava a linha, o segredo e o teste de uma vez; falhou, não grava e mostra a causa; `--no-test` grava sem testar e limpa o horário do teste e a versão.
- **FR-003**: a revisão de uma troca de endereço deve dizer que o token guardado passa a ser enviado para o endereço novo.
- **FR-004**: `PATCH /api/v1/proxmox/connections/:name` deve editar como o command, com o OpenAPI, recusando com `session_required` a chave da API que troca o endereço, desliga a conferência ou manda o segredo.
- **FR-005**: o MCP deve registrar `proxmox_connection_edit`, só com o token e a volta da conferência do certificado, com plano por padrão e `confirm: true`.
- **FR-006**: a web deve ter a página Editar servidor em caminho próprio, com o formulário de servidor preenchido, o botão Editar no cartão e na página do servidor, e os estados de carregando, teste que falha com "Salvar assim mesmo", nada mudou e salvo.
- **FR-007**: a TUI deve ter a ação de editar na lista de servidores, com o formulário de servidor preenchido e "Salvar assim mesmo".
- **FR-008**: o erro de certificado vencido deve manter o tipo `tls`, com `details.reason: "expired"`, e dizer "venceu", em português e inglês, apontando para renovar ou editar a conexão; a TUI e a web derivam dele a chave de texto `tls-expired`.

#### Não funcionais

- **NFR-001**: falha no teste ou na gravação deixa a linha e o cofre como estavam; nenhum erro repete o valor de um campo.
- **NFR-002**: o segredo do token nunca volta para a tela, para a resposta nem para o log.
- **NFR-003**: paridade: o teste de paridade cobre `proxmox connection edit` nas quatro edições com Proxmox e nas quatro superfícies, e os manuais cobrem o command, a rota, a tool e a tecla.

#### Erros e casos-limite

- Conexão inexistente: NOT_FOUND na CLI, 404 na API.
- Conexão local: USAGE, 400 na API, recusa no MCP e na TUI.
- `--insecure` com `--verify`: USAGE.
- Segredo vazio na web e na TUI: mantém o atual.
- Teste que falha: exit code de rede, 502 na API com `saved: false`.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Nenhuma especialista: o lote segue o padrão das specs 0090 a 0108.

#### Contexto existente

- Bun com TypeScript, commands registrados em `shared/commands/`, rotas em
  `shared/service/api/routes/`, MCP em `shared/mcp/tools.ts`, web em React
  com wouter em `web/src/`, TUI em OpenTUI em `shared/tui/`.

#### Arquitetura e módulos

- `shared/proxmox/connections.ts`: `planConnectionEdit` e
  `editConnection`, com o teste em memória e a gravação numa transação.
- `shared/proxmox/transport.ts`: `networkFailure` separa vencido de
  autoassinado; tipo `tls` com `details.reason: "expired"`.
- `shared/commands/proxmox.ts`: subcommand `edit`.
- `shared/service/api/routes/proxmox.ts`: rota `PATCH`.
- `shared/mcp/tools.ts`: tool `proxmox_connection_edit`.
- `shared/parity.ts` e `shared/service/api/operations/catalog.ts`
  (`MACHINE_COMMANDS`).
- Web: `ConnectionForm.tsx` com modo de edição, `ConnectionEditPage.tsx`,
  rota em `App.tsx`, botões no cartão e na página do servidor.
- TUI: `proxmox-dialog.ts` com modo de edição e tecla em `proxmox.ts`.

#### Migrations

Nenhuma.

#### Models

Nenhum novo: a linha de `proxmox_connections` e o segredo no cofre.

#### Controllers e casos de uso

`editConnection` é o caso de uso único; o command, a rota e a TUI o chamam.

#### Views e experiência

Página Editar servidor na web e formulário de servidor na TUI, ambos
preenchidos.

#### Queries e repositórios

`UPDATE proxmox_connections SET url, token_id, tls_verify, tested_at,
version WHERE name`.

#### Jobs e processamento assíncrono

Nenhum.

#### Estrutura de arquivos

```text
shared/proxmox/connections.ts
shared/proxmox/transport.ts
shared/commands/proxmox.ts
shared/service/api/routes/proxmox.ts
shared/mcp/tools.ts
shared/parity.ts
shared/tests/proxmox-connection-edit.test.ts
web/src/modules/proxmox/ConnectionEditPage.tsx
web/src/components/proxmox/ConnectionEditPage.stories.tsx
web/tests/modules/proxmox-connection-edit.test.tsx
shared/tests/tui-proxmox-edit.test.ts
```

### 9. Modelo de dados

#### Entidades

`proxmox_connections` (migration 0007) sem coluna nova.

#### Estados e transições

Testada (com `tested_at` e `version`) ou sem teste (os dois vazios). Salvar
sem teste leva a sem teste.

#### Migração e retenção

Nenhuma.

### 10. Interfaces e contratos

#### Interface para pessoas

Página Editar servidor na web e formulário de servidor em modo de edição na
TUI.

#### Stack e convenções de interface

Os componentes de `web/src/components/ui/` e o padrão de páginas de
`web/AGENTS.md`; na TUI, o padrão de `TUI.md` do Hub.

#### Telas e responsabilidades

- `/proxmox/:connection/connection/edit`: formulário preenchido, revisão do
  endereço novo, teste, "Salvar assim mesmo".

#### Fluxo de informação e navegação

Cartão ou página do servidor → Editar → Salvar → página do servidor,
recarregada.

#### Menus e navegação principal

| Menu | Item | Destino |
| --- | --- | --- |
| Menu Ações do cartão | Editar | `/proxmox/<servidor>/connection/edit` |
| Página do servidor | Editar | `/proxmox/<servidor>/connection/edit` |

#### Formulários e ações

Endereço, token-id, segredo (vazio mantém), certificado (conferir ou
aceitar sem conferir). Botões Salvar, Salvar assim mesmo e Cancelar.

#### Composição e disposição

O formulário de servidor ao lado da ajuda do token, como na adição, numa
coluna no celular.

#### Blocos React e componentes selecionados

`ConnectionForm`, `Alert`, `ErrorNote`, `Button`, `Field`, `SwitchRow`.

#### Estados e acessibilidade

Carregando, não encontrado, local, teste que falha, nada mudou, salvo.
Foco no primeiro campo com erro; mensagens com `role="alert"`.

#### Contrato CRUD

- **Operações**: editar
- A página usa o mesmo `PageHeader` das outras telas do Proxmox.
- **editar**: formulário preenchido para editar a conexão — Tarefa: T007
- A criação e a remoção seguem a spec 0090.

#### Revisão visual durante o desenvolvimento

Captura em 390 e 1440 px, claro e escuro, no relatório do lote, com bordas,
espaçamentos, margens, padding e tipografia conferidos.

#### APIs expostas

`PATCH /api/v1/proxmox/connections/:name`.

#### APIs externas utilizadas

`GET /version` e `GET /nodes` do Proxmox VE.

#### Documentação das APIs consultadas

Seção 2.

#### Eventos e outros contratos

Log de execução `proxmox-connection-edit`, sem o segredo.

### 11. Estratégia TDD

Um teste RED por cenário, com o marcador `SPECSFY: SPEC-0120 AC-NNN`,
antes do código, com `fetch` falso e `SETUPVIBE_HOME` temporário.

#### Evidência RED-GREEN-REFACTOR

O RED real fica em `estado/briefs/setupvibe-2026-12-29-pe1-red.txt` do Hub
e o GREEN no relatório do lote.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Unidade | `shared/tests/proxmox-connection-edit.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-002 | AC-002, AC-003 | Unidade | `shared/tests/proxmox-connection-edit.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-003 | AC-004 | Unidade | `shared/tests/proxmox-connection-edit.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-004 | AC-004, AC-005, AC-010 | Integração | `shared/tests/proxmox-connection-edit.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-005 | AC-006, AC-011 | Integração | `shared/tests/proxmox-mcp-parity.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-006 | AC-007, AC-012, AC-013 | Componente | `web/tests/modules/proxmox-connection-edit.test.tsx` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-007 | AC-008, AC-014, AC-015 | Componente | `shared/tests/tui-proxmox-edit.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-008 | AC-009, AC-017 | Unidade | `shared/tests/proxmox-transport.test.ts`, `web/tests/modules/proxmox-connection-edit.test.tsx` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| NFR-001 | AC-002, AC-003, AC-005 | Unidade | `shared/tests/proxmox-connection-edit.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| NFR-002 | AC-004, AC-005, AC-007 | Unidade | `shared/tests/proxmox-connection-edit.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| NFR-003 | AC-006, AC-008 | Integração | `shared/tests/parity.test.ts`, `bun run docs:coverage` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-connection-edit.test.ts shared/tests/proxmox-transport.test.ts shared/tests/tui-proxmox-edit.test.ts web/tests/modules/proxmox-connection-edit.test.tsx < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 900 bun run validate < /dev/null)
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

- [x] T001 [TEST] [TDD] [US-001] Escrever os testes RED de AC-001 a AC-005 e AC-010 em `shared/tests/proxmox-connection-edit.test.ts` — Refs: US-001, US-002, AC-001, AC-002, AC-003, AC-004, AC-005, AC-010, NFR-001, NFR-002, FR-001, FR-002, FR-003, FR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever os testes com `fetch` falso e `SETUPVIBE_HOME` temporário.
  - [x] **VERIFY**: Rodar o arquivo e guardar o RED.
  - [x] **VISUAL**: Não aplicável: teste sem interface.
  - [x] **EVIDENCE**: Guardar a saída em `estado/briefs/setupvibe-2026-12-29-pe1-red.txt`.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-003] Escrever os testes RED de AC-006, AC-008, AC-009, AC-011, AC-014, AC-015 e AC-017 em `shared/tests/proxmox-mcp-parity.test.ts`, `shared/tests/tui-proxmox-edit.test.ts` e `shared/tests/proxmox-transport.test.ts` — Refs: US-003, AC-006, AC-008, AC-009, AC-011, AC-014, AC-015, AC-017, NFR-003, FR-005, FR-007, FR-008 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever os testes.
  - [x] **VERIFY**: Rodar os arquivos e guardar o RED.
  - [x] **VISUAL**: Não aplicável: teste sem interface.
  - [x] **EVIDENCE**: Guardar a saída no mesmo arquivo de RED.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-003] Escrever os testes RED de AC-007, AC-012 e AC-013 em `web/tests/modules/proxmox-connection-edit.test.tsx` — Refs: US-003, AC-007, AC-012, AC-013, FR-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste do componente.
  - [x] **VERIFY**: Rodar o arquivo e guardar o RED.
  - [x] **VISUAL**: Não aplicável: teste sem interface.
  - [x] **EVIDENCE**: Guardar a saída no mesmo arquivo de RED.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código, por história

- [x] T004 [CODE] [US-001] Implementar `planConnectionEdit` e `editConnection` em `shared/proxmox/connections.ts` e o command em `shared/commands/proxmox.ts` — Refs: US-001, AC-001, AC-002, AC-003, AC-004, FR-001, FR-002, FR-003, NFR-001, NFR-002 — Depends: T001
  - [x] **PREP**: Confirmar escopo, IDs, dependências e baseline.
  - [x] **EXECUTE**: Produzir a entrega no caminho declarado.
  - [x] **VERIFY**: Rodar `shared/tests/proxmox-connection-edit.test.ts`.
  - [x] **VISUAL**: Não aplicável: CLI.
  - [x] **EVIDENCE**: Registrar no relatório.
  - [x] **IMPROVE**: Registrar melhoria ou ausência justificada.
  <!-- specsfy:evidence {"task":"T004","refs":["US-001","AC-001","AC-002","AC-003","AC-004","FR-001","FR-002","FR-003","NFR-001","NFR-002"],"files":["shared/proxmox/connections.ts","shared/commands/proxmox.ts"],"commands":[{"run":"bun test --timeout 30000 shared/tests/proxmox-connection-edit.test.ts shared/tests/proxmox-transport.test.ts shared/tests/tui-proxmox-edit.test.ts shared/tests/proxmox-mcp-parity.test.ts","exit":0},{"run":"bun test --timeout 60000 web/tests/modules/proxmox-connection-edit.test.tsx","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T005 [CODE] [US-002] Implementar a rota `PATCH` em `shared/service/api/routes/proxmox.ts`, o OpenAPI, a tool em `shared/mcp/tools.ts`, a paridade em `shared/parity.ts` e o catálogo do MCP HTTP — Refs: US-002, AC-005, AC-006, AC-010, AC-011, FR-004, FR-005, NFR-003 — Depends: T004
  - [x] **PREP**: Confirmar escopo, IDs, dependências e baseline.
  - [x] **EXECUTE**: Produzir a entrega nos caminhos declarados.
  - [x] **VERIFY**: Rodar os testes de API, MCP, OpenAPI e paridade.
  - [x] **VISUAL**: Não aplicável: API e MCP.
  - [x] **EVIDENCE**: Registrar no relatório.
  - [x] **IMPROVE**: Registrar melhoria ou ausência justificada.
  <!-- specsfy:evidence {"task":"T005","refs":["US-002","AC-005","AC-006","AC-010","AC-011","FR-004","FR-005","NFR-003"],"files":["shared/service/api/routes/proxmox.ts","shared/mcp/tools.ts","shared/parity.ts"],"commands":[{"run":"bun test --timeout 30000 shared/tests/proxmox-connection-edit.test.ts shared/tests/proxmox-transport.test.ts shared/tests/tui-proxmox-edit.test.ts shared/tests/proxmox-mcp-parity.test.ts","exit":0},{"run":"bun test --timeout 60000 web/tests/modules/proxmox-connection-edit.test.tsx","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T006 [CODE] [US-003] Separar certificado vencido de autoassinado em `shared/proxmox/transport.ts`, com os textos da web e da TUI — Refs: US-003, AC-009, AC-017, FR-008 — Depends: T002
  - [x] **PREP**: Confirmar escopo, IDs, dependências e baseline.
  - [x] **EXECUTE**: Produzir a entrega.
  - [x] **VERIFY**: Rodar `shared/tests/proxmox-transport.test.ts`.
  - [x] **VISUAL**: Não aplicável: mensagem de erro.
  - [x] **EVIDENCE**: Registrar no relatório.
  - [x] **IMPROVE**: Registrar melhoria ou ausência justificada.
  <!-- specsfy:evidence {"task":"T006","refs":["US-003","AC-009","AC-017","FR-008"],"files":["shared/proxmox/transport.ts"],"commands":[{"run":"bun test --timeout 30000 shared/tests/proxmox-connection-edit.test.ts shared/tests/proxmox-transport.test.ts shared/tests/tui-proxmox-edit.test.ts shared/tests/proxmox-mcp-parity.test.ts","exit":0},{"run":"bun test --timeout 60000 web/tests/modules/proxmox-connection-edit.test.tsx","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

#### Fase de interface

- [x] T007 [CODE] [US-003] Criar o formulário para editar a conexão em `web/src/modules/proxmox/ConnectionEditPage.tsx`, com botões, mockup e Storybook — Refs: US-003, AC-007, AC-012, AC-013, FR-006 — Depends: T003, T005
  - [x] **PREP**: Ler `web/AGENTS.md` e os testes de guarda.
  - [x] **EXECUTE**: Produzir a página, a rota, os botões e as histórias.
  - [x] **VERIFY**: Rodar o teste do módulo e o `tsc`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia em 390 e 1440 px, claro e escuro.
  - [x] **EVIDENCE**: Registrar as capturas no relatório.
  - [x] **IMPROVE**: Registrar melhoria ou ausência justificada.
  <!-- specsfy:evidence {"task":"T007","refs":["US-003","AC-007","AC-012","AC-013","FR-006"],"files":["web/src/modules/proxmox/ConnectionEditPage.tsx"],"commands":[{"run":"bun test --timeout 30000 shared/tests/proxmox-connection-edit.test.ts shared/tests/proxmox-transport.test.ts shared/tests/tui-proxmox-edit.test.ts shared/tests/proxmox-mcp-parity.test.ts","exit":0},{"run":"bun test --timeout 60000 web/tests/modules/proxmox-connection-edit.test.tsx","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T008 [CODE] [US-003] Ação de editar na TUI em `shared/tui/proxmox.ts` — Refs: US-003, AC-008, AC-014, AC-015, FR-007 — Depends: T002, T004
  - [x] **PREP**: Ler `TUI.md` do Hub e as teclas do módulo.
  - [x] **EXECUTE**: Formulário em modo de edição e tecla `i`.
  - [x] **VERIFY**: Rodar `shared/tests/tui-proxmox-edit.test.ts` e os `tui-proxmox*`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia no quadro do formulário.
  - [x] **EVIDENCE**: Registrar no relatório.
  - [x] **IMPROVE**: Registrar melhoria ou ausência justificada.
  <!-- specsfy:evidence {"task":"T008","refs":["US-003","AC-008","AC-014","AC-015","FR-007"],"files":["shared/tui/proxmox.ts"],"commands":[{"run":"bun test --timeout 30000 shared/tests/proxmox-connection-edit.test.ts shared/tests/proxmox-transport.test.ts shared/tests/tui-proxmox-edit.test.ts shared/tests/proxmox-mcp-parity.test.ts","exit":0},{"run":"bun test --timeout 60000 web/tests/modules/proxmox-connection-edit.test.tsx","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

#### Fase final — Qualidade

- [x] T009 [DOC] [US-003] Manuais das quatro edições com Proxmox, a partir de `linux/docs/cli.md` e `linux/docs/mcp.md`, pt-BR e en, e as páginas de guia — Refs: US-003, NFR-003 — Depends: T005, T007, T008
  - [x] **PREP**: Ler a skill `setupvibe-docs`.
  - [x] **EXECUTE**: Documentar o command, a rota, a tool, a página e a tecla.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas das telas que mudaram.
  - [x] **EVIDENCE**: Registrar no relatório.
  - [x] **IMPROVE**: Registrar melhoria ou ausência justificada.
  <!-- specsfy:evidence {"task":"T009","refs":["US-003","NFR-003"],"files":["linux/docs/cli.md","linux/docs/mcp.md"],"commands":[{"run":"bun test --timeout 30000 shared/tests/proxmox-connection-edit.test.ts shared/tests/proxmox-transport.test.ts shared/tests/tui-proxmox-edit.test.ts shared/tests/proxmox-mcp-parity.test.ts","exit":0},{"run":"bun test --timeout 60000 web/tests/modules/proxmox-connection-edit.test.tsx","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

### 15. Ordem de execução

Um lote só (PE1, Claude Opus 5.5 em esforço médio): T001 a T009. A suíte
inteira, os gates, o commit e a release ficam com o orquestrador.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Spec 0090 (conexões) e as specs 0091 a 0108 do módulo do Proxmox.

#### Riscos

- Token guardado enviado a outro servidor → só a pessoa troca o endereço;
  a revisão avisa; a chave da API e o MCP são recusados.
- Edição que quebra uma conexão que funcionava → teste antes de gravar.
- Gravação pela metade → linha e cofre na mesma transação.

#### Suposições

- O Bun devolve `CERT_HAS_EXPIRED` ou uma mensagem com "expired" para o
  certificado vencido, como o OpenSSL.

### 17. Decisões

- **DEC-001**: o nome e o modo não mudam. Conexão local não tem o que
  editar e é recusada.
- **DEC-002**: a edição testa por padrão com os dados novos em memória.
  Salvar sem teste (`--no-test`, `test: false`, "Salvar assim mesmo")
  limpa `tested_at` e `version` sempre que algum dado de acesso muda, não só
  o endereço, porque o teste antigo deixa de valer para os dados novos.
- **DEC-003**: trocar o endereço, desligar a conferência do certificado e
  mandar o segredo no corpo exigem sessão na API; o MCP não tem esses
  campos. A sessão da web, a CLI e a TUI podem.
- **DEC-004**: o caminho da página é `/proxmox/:connection/connection/edit`:
  dois segmentos depois do nome não casam com `/proxmox/:connection/:section?`,
  e não há seção chamada `connection`.
- **DEC-005**: o certificado vencido mantém o tipo `tls` e ganha
  `details.reason: "expired"`. Um tipo novo quebraria o contrato da spec
  0090 (AC-006 espera `CERT_HAS_EXPIRED` como `tls`) e quem já trata `tls`.
  A TUI (`kindOf`) e a web (`failureKey(kind, reason)`) derivam do motivo a
  chave de texto `tls-expired`, e a visão geral da API devolve `reason` no
  erro de cada conexão. Decidido no lote PE1, em 29/12/2026.
- **DEC-006**: a edição não é operação de `POST /api/v1/operations`, como a
  adição, porque pode levar o segredo; entra em `MACHINE_COMMANDS` para o
  MCP por HTTP.
- **DEC-007**: na TUI a tecla é `i`, a de editar dos outros painéis do
  módulo, livre na lista de servidores.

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
| 2026-12-29 | 5 | Estimativa inicial: um command sobre a tabela e o cofre existentes, com teste antes de gravar, rota PATCH, tool, página, ação na TUI, mensagem do certificado vencido e manuais; sem tabela nova. |
