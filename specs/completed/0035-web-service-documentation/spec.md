# Especificação integrada: Documentação do modo serviço, da API, do MCP por HTTP e da web

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0035 |
| Slug | 0035-web-service-documentation |
| Status | Complete |
| Effort | 4 |
| Effort updated at | 2026-12-07 |
| Effort rationale | Documentação de recursos já entregues: um capítulo novo do guia com capturas de um serviço de ensaio, ligações em cinco capítulos e no README, correções pontuais nos manuais embutidos de quatro edições nos dois idiomas e um teste que lê rotas e subcommands do código. Sem mudar comportamento do serviço, da API, da web ou da TUI. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega é documentação e um teste; as capturas mostram telas que outras specs desenharam e nenhuma tela muda. |
| Atualizada em | 2026-12-07 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

As specs 0028 a 0034 e 0036 a 0042 entregaram o modo serviço
(`setupvibe <edição> service ...`), a primeira execução com código e PIN, as
permissões da API e do socket do Docker, a API HTTP em `/api/v1`, o tempo real,
as estatísticas de 7 dias em `service.db`, o MCP por HTTP com hash na URL e a
interface web com paridade com a TUI. A documentação embutida cita os commands,
mas o guia do usuário em `docs/user/` (fonte do ebook) não tem nenhum capítulo
sobre isso, e o `README.md` da raiz não apresenta a web. Quem instala o serviço
não encontra no guia como criar o acesso, o que cada permissão libera, quais
rotas a API tem nem como ligar um agente pela rede.

A conferência dos manuais embutidos contra a ajuda real também mostrou lacunas:
a seção do grupo `service` do `cli.md` lista só 5 dos 9 subcommands, o `mcp.md`
das quatro edições com serviço não fala do MCP por HTTP e a tecla `p` do módulo
Serviço no `tui.md` ainda descreve uma senha, trocada por PIN na spec 0039.

#### Resultado desejado

- O guia tem o capítulo `docs/user/12-servico-web-api-e-mcp.md`, lido logo
  depois do capítulo 08, com o uso completo do serviço, capturas reais da web,
  a tabela de todas as rotas de `/api/v1` e o MCP por HTTP.
- Os capítulos 00, 07, 08 e 11, a abertura do guia e o `README.md` da raiz
  levam ao capítulo; o glossário define os termos novos.
- Os manuais embutidos das edições Remote, Linux, Omarchy e Server descrevem o
  que a ajuda real do `service` e do MCP por HTTP mostra.
- Um teste falha quando uma rota de `/api/v1` ou um subcommand de `service`
  entra no código sem aparecer no capítulo.

#### Métricas de sucesso

- 100% das rotas `/api/v1` registradas nas quatro edições com serviço aparecem
  no capítulo, medido por `shared/tests/service-docs-chapter.test.ts`.
- 100% dos subcommands de `service` das quatro edições aparecem no capítulo,
  medido pelo mesmo teste.
- `bun run docs:coverage` segue em 100% nas sete edições e nos dois idiomas.
- `npx markdownlint-cli2` sai com 0 nos Markdown alterados.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: quais rotas o serviço registra de fato? → um serviço por edição,
  iniciado em teste com `Router` próprio, devolveu 41 rotas sob `/api/v1` mais
  o WebSocket `/api/v1/live`, iguais nas quatro edições, e `GET /api/v1/qemu`
  só na Omarchy. Fora de `/api/v1`: `/healthz` e `/mcp/:hash` (em todos os
  métodos, com 405 fora de `POST`). A tabela do capítulo e o teste partem dessa
  lista.
- **R-002**: o que a ajuda real dos subcommands diz? → `./dist/setupvibe linux
  service --help` e a ajuda de `run`, `install`, `uninstall`, `status`, `url`,
  `reset-pin`, `mcp-url`, `api-key` e `settings` foram lidas na versão
  `2.0.0-dev.63`. O grupo tem 9 subcommands; `api-key` tem `create` e `revoke`.
- **R-003**: o que a web mostra? → um serviço de ensaio com `SETUPVIBE_HOME`
  temporário, na porta 7641, foi percorrido com o Playwright em 1366 × 768 e
  tema claro: primeira execução, entrada, Painel, Inventário, tela de um item,
  Configurações e os módulos Usuários, Doctor, Logs, Tailscale, Máquina, Sobre
  e Docker.
- **R-004**: os manuais embutidos batem com a ajuda? → o grupo `service` do
  `cli.md` lista só `run|install|uninstall|status|url`; o `mcp.md` não cita
  `POST /mcp/<hash>`; a tecla `p` do `tui.md` diz "senha". As três lacunas
  entram no escopo; os demais trechos conferidos batem com a ajuda.
- **R-005**: o guia tem cópia em inglês? → não. `docs/plano-guia.md` registra a
  escolha do Luiz de 13/11/2026: só português do Brasil. O capítulo novo segue
  essa escolha e não ganha cópia em `docs/en/`.

#### Fontes e contexto consultados

- `AGENTS.md`, `V2.md` (seção Specs), `.specsfy/RULES.md`, `.specsfy/Spec.md`.
- Specs concluídas 0029, 0030, 0031, 0032, 0033, 0034, 0036, 0038, 0039 e 0042.
- Código: `shared/service/router.ts`, `server.ts`, `collector.ts`, `db.ts`,
  `log.ts`, `api/routes.ts`, `api/live.ts`, `api/operations/index.ts`,
  `api/routes/*.ts`, `auth/*.ts`, `mcp-http/*.ts`, `shared/commands/service*.ts`,
  `web/src/app/modules.ts`, `web/src/lib/theme.ts`.
- `docs/user/` inteiro, `docs/user/reading-order.txt`, `docs/plano-guia.md`,
  `.ebook/build-ebook.mjs`, `scripts/docs-coverage.ts`, a skill
  `setupvibe-docs` e `MARKDOWN.md`.

#### Documentação consultada

- Ajuda embutida do binário `2.0.0-dev.63`: `setupvibe linux service --help` e
  a de cada subcommand, `setupvibe linux mcp --help`.
- Manuais embutidos `linux/docs/cli.md`, `mcp.md` e `tui.md`, com as cópias de
  `server/`, `omarchy/` e `remote/` e de `en/`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo: todas as fontes são do próprio repositório e do
  binário local.

#### Dúvidas respondidas

- **Q**: onde fica o capítulo? → **A**: em `docs/user/12-servico-web-api-e-mcp.md`,
  sem renomear os existentes, logo depois de `08-agentes-e-mcp.md` em
  `reading-order.txt` (escopo do orquestrador).
- **Q**: em que ordem o capítulo explica? → **A**: o que é e quando usar;
  subir e instalar; primeira execução; entrar, trocar o PIN e `reset-pin`;
  módulos da web com a TUI; a API; o MCP por HTTP; segurança; problemas comuns.
- **Q**: como tirar as capturas? → **A**: serviço de ensaio com
  `SETUPVIBE_HOME` temporário, porta 7641, 1366 × 768, tema claro, PNG em
  `docs/images/web/`, sem dado pessoal, chave, hash ou PIN reais.
- **Q**: há versão em inglês? → **A**: só se o guia já tiver; não tem (R-005).
- **Q**: quando spec e código divergem, o que vale? → **A**: o código; a
  divergência entra no relatório.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- O capítulo 12 do guia com as capturas da web.
- As ligações nos capítulos 00, 07, 08 e 11, em `docs/user/README.md` e
  `reading-order.txt`, e a seção da interface web no `README.md` da raiz.
- As correções dos manuais embutidos das edições Remote, Linux, Omarchy e
  Server nos dois idiomas: grupo `service` do `cli.md`, seção do MCP por HTTP
  no `mcp.md` e tecla `p` no `tui.md`.
- O teste `shared/tests/service-docs-chapter.test.ts`.

#### Fora de escopo

- Mudar comportamento do serviço, da API, da web ou da TUI. Erro de produto
  encontrado vai para o relatório do lote.
- O site promovaweb.com, `CHANGELOG.md`, `package.json`, `version.json` e a
  geração do ebook, que ficam com o orquestrador na release.
- `docs/plano-guia.md`, fora da lista de arquivos do lote.
- Cópia do guia em inglês (R-005).

#### Atores

- **Pessoa que opera a máquina**: instala o serviço, cria o acesso e usa a web.
- **Integrador**: chama a API com a chave ou liga um agente pelo MCP por HTTP.
- **Mantenedor do SetupVibe**: muda o serviço e precisa saber quando a
  documentação ficou para trás.

### 4. Princípios e restrições do projeto

- **PR-001**: a documentação descreve o que o código faz hoje; onde a spec
  antiga diverge, vale o código.
- **PR-002**: todo comando citado foi rodado, e a saída mostrada é real, com
  segredos, endereços e o nome da máquina trocados por marcadores.
- **PR-003**: escrita em português do Brasil, frases curtas, voz ativa,
  `você`, sem travessão como pontuação, conforme `MARKDOWN.md` e as regras do
  guia.
- **PR-004**: os manuais embutidos mantêm a paridade entre pt-BR e inglês
  medida por `bun run docs:coverage`.

### 5. Histórias de usuário

#### US-001 — Instalar o serviço e usar a web pelo guia (P1)

Como pessoa que opera a máquina, quero um capítulo do guia que me leve da
instalação do serviço ao uso da web, para criar o acesso e operar a máquina pelo
navegador sem ler o código.

**Por que P1**: sem o capítulo, o serviço e a web não aparecem no guia nem no
ebook.
**Teste independente**: o capítulo está na ordem de leitura, cita todos os
subcommands de `service` e mostra as seis telas com texto alternativo.
**Requisitos**: FR-001, FR-002, FR-003

#### US-002 — Chamar a API e ligar um agente por HTTP (P1)

Como integrador, quero a lista de todas as rotas da API com exemplos e o passo a
passo do MCP por HTTP, para automatizar a máquina sem adivinhar endpoints.

**Por que P1**: a API e o MCP por HTTP dão controle da máquina; sem
documentação, o uso fica no código.
**Teste independente**: toda rota `/api/v1` registrada aparece no capítulo, e
nenhum segredo real aparece no texto.
**Requisitos**: FR-001, FR-004

#### US-003 — Saber quando a documentação ficou para trás (P2)

Como mantenedor, quero um teste que falhe quando uma rota ou um subcommand novo
não aparece no capítulo, e manuais embutidos que batem com a ajuda real, para a
documentação acompanhar o código.

**Por que P2**: protege o capítulo nas próximas versões.
**Teste independente**: o detector acusa uma rota retirada do texto; os
manuais das quatro edições citam os nove subcommands e o MCP por HTTP.
**Requisitos**: FR-004, FR-005

### 6. Cenários BDD de aceite

#### AC-001 — Toda rota de /api/v1 aparece no capítulo

**Cobre**: US-002, FR-001, FR-005, NFR-003

```gherkin
@US-002 @FR-001 @FR-005 @NFR-003 @AC-001
Feature: Rotas da API no capítulo

  Scenario: As rotas registradas nas quatro edições estão na tabela
    Given um serviço iniciado para cada edição Remote, Linux, Omarchy e Server
    When o teste lê as rotas sob /api/v1 do roteador
    Then cada rota aparece no capítulo como `MÉTODO /api/v1/caminho`
```

#### AC-002 — Todo subcommand de service aparece no capítulo

**Cobre**: US-001, FR-001, FR-005

```gherkin
@US-001 @FR-001 @FR-005 @AC-002
Feature: Subcommands do serviço no capítulo

  Scenario: Os nove subcommands e os dois de api-key estão citados
    Given a árvore de commands das quatro edições com serviço
    When o teste percorre os subcommands de service, inclusive os de api-key
    Then cada um aparece no capítulo como `service <caminho>`
```

#### AC-003 — O capítulo vem depois do 08 e segue a ordem combinada

**Cobre**: US-001, FR-001, FR-003

```gherkin
@US-001 @FR-001 @FR-003 @AC-003
Feature: Lugar e ordem do capítulo

  Scenario: Ordem de leitura e seções
    Given docs/user/reading-order.txt
    When o leitor segue a ordem
    Then o capítulo 12 vem logo depois do 08
    And as seções seguem a ordem: quando usar, subir e instalar, primeira execução, entrar e PIN, web, API, MCP por HTTP, segurança, problemas comuns e próximo passo
```

#### AC-004 — As seis telas aparecem com texto alternativo

**Cobre**: US-001, FR-002, NFR-002

```gherkin
@US-001 @FR-002 @NFR-002 @AC-004
Feature: Capturas da web

  Scenario: Primeira execução, entrada, Painel, Inventário, item e Configurações
    Given o capítulo 12
    When o teste lê as imagens citadas
    Then cada uma está em docs/images/web/, existe e tem texto alternativo descritivo
```

#### AC-005 — Os capítulos vizinhos e o README levam ao capítulo

**Cobre**: US-001, US-003, FR-002, FR-003

```gherkin
@US-001 @US-003 @FR-002 @FR-003 @AC-005
Feature: Ligações para o capítulo

  Scenario: Links nos capítulos e no README da raiz
    Given os capítulos 00, 07, 08 e 11, a abertura do guia e o README.md
    When o leitor procura o serviço
    Then cada arquivo leva ao capítulo 12
    And o README.md mostra uma captura da web
```

#### AC-006 — Nenhum segredo real nem travessão nos textos

**Cobre**: US-002, NFR-001, NFR-002

```gherkin
@US-002 @NFR-001 @NFR-002 @AC-006
Feature: Escrita e segredos

  Scenario: Textos alterados sem chave, hash, código ou endereço real
    Given o capítulo 12, os capítulos ligados e o README.md
    When o teste procura padrões de chave svk_, hash do MCP, código de configuração e IP do Tailscale
    Then nenhum padrão aparece
    And nenhum texto usa travessão nem o termo hotsite
```

#### AC-007 — Os manuais embutidos citam os nove subcommands e o MCP por HTTP

**Cobre**: US-003, FR-004, NFR-003

```gherkin
@US-003 @FR-004 @NFR-003 @AC-007
Feature: Manuais embutidos atualizados

  Scenario: Grupo service e MCP por HTTP nas quatro edições
    Given os cli.md e mcp.md de Remote, Linux, Omarchy e Server em pt-BR e inglês
    When o teste monta a sintaxe do grupo service a partir do código
    Then cada cli.md traz essa sintaxe com os nove subcommands
    And cada mcp.md descreve POST /mcp/<hash> e service mcp-url --rotate
```

#### AC-008 — O detector acusa o que falta

**Cobre**: US-003, FR-005, NFR-003

```gherkin
@US-003 @FR-005 @NFR-003 @AC-008
Feature: Detector de desvio

  Scenario: Rota retirada do texto
    Given o capítulo sem a linha de GET /api/v1/stats/history
    When o detector compara o texto com as rotas da edição Linux
    Then ele devolve só GET /api/v1/stats/history
    And um texto vazio devolve todas as rotas
```

#### AC-009 — As tools do MCP por HTTP aparecem no capítulo e nos manuais

**Cobre**: US-002, FR-001, FR-004

```gherkin
@US-002 @FR-001 @FR-004 @AC-009
Feature: Tools exclusivas do MCP por HTTP

  Scenario: Tools de estatística e de Docker documentadas
    Given a tabela de tools do cabeçalho de shared/service/mcp-http/tools.ts
    When o teste lê o capítulo e os mcp.md das quatro edições
    Then as dez tools aparecem em todos eles
```

#### AC-010 — Cada captura é PNG em 1366 × 768

**Cobre**: FR-002, NFR-002

```gherkin
@FR-002 @NFR-002 @AC-010
Feature: Formato das capturas

  Scenario: Tamanho do quadro
    Given as imagens citadas no capítulo
    When o teste lê o cabeçalho PNG
    Then cada uma é PNG com 1366 de largura e 768 de altura
```

#### AC-011 — O glossário define os termos novos

**Cobre**: US-001, FR-003, NFR-001

```gherkin
@US-001 @FR-003 @NFR-001 @AC-011
Feature: Glossário

  Scenario: Cinco termos do serviço
    Given o glossário do capítulo 11
    When o leitor procura serviço, código de configuração, PIN, chave da API e hash do MCP
    Then cada termo tem uma linha na tabela
    And o capítulo 08 aponta o capítulo 12 como próximo passo
```

#### AC-012 — A tecla p fala do PIN

**Cobre**: US-003, FR-004, NFR-001

```gherkin
@US-003 @FR-004 @NFR-001 @AC-012
Feature: Módulo Serviço na TUI

  Scenario: Tecla p nos tui.md
    Given os tui.md de Remote, Linux, Omarchy e Server em pt-BR e inglês
    When o leitor procura a tecla p do módulo Serviço
    Then a linha fala do PIN de 6 dígitos e de service reset-pin
    And nenhuma linha fala em trocar a senha da conta
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O guia deve ter o capítulo `docs/user/12-servico-web-api-e-mcp.md`
  com o serviço, a primeira execução, a entrada e o PIN, os módulos da web, a
  API com todas as rotas de `/api/v1`, o tempo real, as estatísticas, o MCP por
  HTTP, a segurança e os problemas comuns.
- **FR-002**: O capítulo deve mostrar capturas reais da web em
  `docs/images/web/`, no mínimo primeira execução, entrada, Painel, Inventário,
  tela de um item e Configurações, e o `README.md` deve mostrar uma delas.
- **FR-003**: O capítulo deve entrar em `reading-order.txt` depois do 08 e ser
  citado nos capítulos 00, 07, 08 e 11, em `docs/user/README.md` e no
  `README.md`, com as entradas do glossário.
- **FR-004**: Os manuais embutidos das edições Remote, Linux, Omarchy e Server,
  nos dois idiomas, devem citar os nove subcommands no grupo `service`,
  descrever o MCP por HTTP e a tecla `p` com o PIN.
- **FR-005**: Um teste em `shared/tests/` deve falhar quando uma rota de
  `/api/v1` registrada no roteador ou um subcommand de `service` não aparece
  no capítulo, com a lista lida do código.

#### Não funcionais

- **NFR-001**: A escrita segue `MARKDOWN.md` e as regras do guia: sem
  travessão, sem `hotsite`, markdownlint sem achado. **Verificação**:
  `npx markdownlint-cli2` nos arquivos alterados e o teste AC-006.
- **NFR-002**: Nenhum texto nem captura mostra chave, hash, PIN, código de
  configuração, endereço ou nome reais da máquina. **Verificação**: teste
  AC-006 e conferência visual das capturas.
- **NFR-003**: A cobertura da documentação continua em 100% e o desvio entre
  código e capítulo é detectado por teste. **Verificação**:
  `bun run docs:coverage` e os testes AC-001, AC-007 e AC-008.

#### Erros e casos-limite

- Rota só de uma edição (`/api/v1/qemu` na Omarchy) → aparece na tabela com a
  edição indicada.
- WebSocket `/api/v1/live` → aparece como `GET /api/v1/live`, o método do
  upgrade.
- Comando que não roda no ensaio (rotas do Docker com o acesso desligado,
  `/api/v1/qemu` fora da Omarchy, operação sem `init`) → o capítulo mostra a
  resposta real e diz por quê.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Nenhum especialista: a entrega é documentação e um teste de leitura.

#### Contexto existente

- Bun 1.4.5 com `bun test`; o guia é Markdown em `docs/user/`, compilado pelo
  `.ebook/build-ebook.mjs` na ordem de `reading-order.txt`.
- Manuais embutidos por edição em `<edição>/docs/` e `<edição>/docs/en/`,
  medidos por `bun run docs:coverage`.
- O roteador do serviço expõe `routes()` para diagnóstico e documentação.

#### Arquitetura e módulos

- `docs/user/12-servico-web-api-e-mcp.md`: capítulo novo.
- `docs/images/web/*.png`: seis capturas.
- `shared/tests/service-docs-chapter.test.ts`: inicia um serviço por edição
  com `Router` próprio, lê `routes()`, percorre a árvore de commands e compara
  com o texto.

#### Migrations

- Não aplicável.

#### Models

- Não aplicável.

#### Controllers e casos de uso

- Não aplicável: nenhum command muda.

#### Views e experiência

- Não aplicável: nenhuma tela muda.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
docs/user/12-servico-web-api-e-mcp.md
docs/images/web/
shared/tests/service-docs-chapter.test.ts
specs/in-progress/0035-web-service-documentation/spec.md
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Não aplicável | | | |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Não aplicável | | | | |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. A entrega é documentação; as capturas
  mostram telas que as specs 0033, 0034, 0037, 0039, 0041 e 0042 desenharam.

#### Stack e convenções de interface

- Não aplicável.

#### Telas e responsabilidades

- Não aplicável.

#### Fluxo de informação e navegação

- Não aplicável: a ordem de leitura do guia leva o leitor ao capítulo.

#### Menus e navegação principal

- Não há menu nesta spec; o acesso é a leitura do guia e do ebook.

#### Formulários e ações

- Não aplicável.

#### Composição e disposição

- Não aplicável.

#### Blocos React e componentes selecionados

- Não aplicável: nenhuma tela muda.

#### Estados e acessibilidade

- Não aplicável. As capturas têm texto alternativo descritivo.

#### Contrato CRUD

- Não aplicável.

#### Revisão visual durante o desenvolvimento

- Não aplicável: nenhuma tarefa altera tela. As capturas foram conferidas uma a
  uma quanto a enquadramento, tema claro e ausência de dado pessoal.

#### APIs expostas

- Nenhuma nova. O capítulo documenta as rotas existentes de `/api/v1`,
  `/healthz` e `/mcp/:hash`.

#### APIs externas utilizadas

- Nenhuma.

#### Documentação das APIs consultadas

- `GET /api/v1/openapi.json` do serviço de ensaio e os comentários de
  `shared/service/api/*.ts` e `shared/service/auth/*.ts`.

#### Eventos e outros contratos

- Ordem das seções do capítulo, conferida pelo teste AC-003.

### 11. Estratégia TDD

- **Unidade**: o detector `missingRoutes` e `missingSubcommands` com textos
  sintéticos (AC-008).
- **Integração/contrato**: o teste lê as rotas do roteador de um serviço real
  por edição, a árvore de commands e os arquivos do guia e dos manuais.
- **BDD/aceite**: os cenários AC-001 a AC-012 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- **E2E**: não aplicável.
- **Verificação manual**: leitura das seis capturas, porque a ausência de dado
  pessoal numa imagem não tem verificação automática confiável.

O RED foi observado num worktree temporário no `HEAD` `16c9dcf`, sem a
documentação nova, com o arquivo de teste copiado:
`bun test shared/tests/service-docs-chapter.test.ts`: 0 pass, 12 fail. As
causas: capítulo ausente (`ENOENT`), sintaxe antiga do grupo `service`,
glossário sem os termos, `mcp.md` sem as tools e `tui.md` com "senha".

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-002, FR-001, FR-005, NFR-003, AC-001 | AC-001 | `shared/tests/service-docs-chapter.test.ts` caso AC-001 | Sim: capítulo ausente (ENOENT) | `bun test shared/tests/service-docs-chapter.test.ts -t AC-001`: 1 pass, 0 fail | T018 |
| US-001, FR-001, FR-005, AC-002 | AC-002 | caso AC-002 | Sim: capítulo ausente (ENOENT) | `bun test shared/tests/service-docs-chapter.test.ts -t AC-002`: 1 pass, 0 fail | T018 |
| US-001, FR-001, FR-003, AC-003 | AC-003 | caso AC-003 | Sim: capítulo fora de `reading-order.txt` (-1) | `bun test shared/tests/service-docs-chapter.test.ts -t AC-003`: 1 pass, 0 fail | T018 |
| US-001, FR-002, NFR-002, AC-004 | AC-004 | caso AC-004 | Sim: capítulo ausente (ENOENT) | `bun test shared/tests/service-docs-chapter.test.ts -t AC-004`: 1 pass, 0 fail | T018 |
| US-001, US-003, FR-002, FR-003, AC-005 | AC-005 | caso AC-005 | Sim: `00-visao-geral.md` sem o link | `bun test shared/tests/service-docs-chapter.test.ts -t AC-005`: 1 pass, 0 fail | T018 |
| US-002, NFR-001, NFR-002, AC-006 | AC-006 | caso AC-006 | Sim: capítulo ausente (ENOENT) | `bun test shared/tests/service-docs-chapter.test.ts -t AC-006`: 1 pass, 0 fail | T018 |
| US-003, FR-004, NFR-003, AC-007 | AC-007 | caso AC-007 | Sim: `linux pt cli` sem a sintaxe dos nove subcommands | `bun test shared/tests/service-docs-chapter.test.ts -t AC-007`: 1 pass, 0 fail | T018 |
| US-003, FR-005, NFR-003, AC-008 | AC-008 | caso AC-008 | Sim: capítulo ausente (ENOENT) | `bun test shared/tests/service-docs-chapter.test.ts -t AC-008`: 1 pass, 0 fail | T018 |
| US-002, FR-001, FR-004, AC-009 | AC-009 | caso AC-009 | Sim: capítulo ausente (ENOENT) | `bun test shared/tests/service-docs-chapter.test.ts -t AC-009`: 1 pass, 0 fail | T018 |
| FR-002, NFR-002, AC-010 | AC-010 | caso AC-010 | Sim: capítulo ausente (ENOENT) | `bun test shared/tests/service-docs-chapter.test.ts -t AC-010`: 1 pass, 0 fail | T018 |
| US-001, FR-003, NFR-001, AC-011 | AC-011 | caso AC-011 | Sim: glossário sem `serviço` | `bun test shared/tests/service-docs-chapter.test.ts -t AC-011`: 1 pass, 0 fail | T018 |
| US-003, FR-004, NFR-001, AC-012 | AC-012 | caso AC-012 | Sim: `tui.md` sem "troca o PIN de 6 dígitos" | `bun test shared/tests/service-docs-chapter.test.ts -t AC-012`: 1 pass, 0 fail | T018 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001, FR-005, NFR-003 | AC-001 | Integração | `shared/tests/service-docs-chapter.test.ts` | Passed: 1 pass, 0 fail (2026-12-07) |
| FR-001, FR-005 | AC-002 | Integração | `shared/tests/service-docs-chapter.test.ts` | Passed: 1 pass, 0 fail (2026-12-07) |
| FR-001, FR-003 | AC-003 | Integração | `shared/tests/service-docs-chapter.test.ts` | Passed: 1 pass, 0 fail (2026-12-07) |
| FR-002, NFR-002 | AC-004 | Integração | `shared/tests/service-docs-chapter.test.ts` | Passed: 1 pass, 0 fail (2026-12-07) |
| FR-002, FR-003 | AC-005 | Integração | `shared/tests/service-docs-chapter.test.ts` | Passed: 1 pass, 0 fail (2026-12-07) |
| NFR-001, NFR-002 | AC-006 | Integração | `shared/tests/service-docs-chapter.test.ts` | Passed: 1 pass, 0 fail (2026-12-07) |
| FR-004, NFR-003 | AC-007 | Integração | `shared/tests/service-docs-chapter.test.ts` e `bun run docs:coverage` | Passed: 1 pass, 0 fail; cobertura 100% (2026-12-07) |
| FR-005, NFR-003 | AC-008 | Unidade | `shared/tests/service-docs-chapter.test.ts` | Passed: 1 pass, 0 fail (2026-12-07) |
| FR-001, FR-004 | AC-009 | Integração | `shared/tests/service-docs-chapter.test.ts` | Passed: 1 pass, 0 fail (2026-12-07) |
| FR-002, NFR-002 | AC-010 | Integração | `shared/tests/service-docs-chapter.test.ts` | Passed: 1 pass, 0 fail (2026-12-07) |
| FR-003, NFR-001 | AC-011 | Integração | `shared/tests/service-docs-chapter.test.ts` | Passed: 1 pass, 0 fail (2026-12-07) |
| FR-004, NFR-001 | AC-012 | Integração | `shared/tests/service-docs-chapter.test.ts` | Passed: 1 pass, 0 fail (2026-12-07) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-07)
- **Comando**: `specsfy gate spec 0035 --allow-draft` e `specsfy gate findings 0035`
- **Achados**: nenhum erro nem aviso; US 3, FR 5, NFR 3, AC 12, DEC 3; cada US, FR e NFR com três AC ou mais; `gate findings` sem finding.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-07)
- **Comando**: `specsfy gate tasks 0035` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 18 tarefas, 12 TDD, 5 CODE, 1 regressão; 108 de 108 itens de checklist; 23 de 23 IDs cobertos. RED observado nas 12 tarefas TDD num worktree do `HEAD` `16c9dcf`.

#### Gate do Ato III — Entrega

- **Resultado**: Passed, 2026-12-07, aprovado pelo orquestrador depois de revisar o diff e as seis capturas e de rodar `bun run validate` e `bun run docs:coverage`
- **Comando**: `specsfy gate trace 0035`, `specsfy gate acceptance 0035` e `specsfy gate evidence 0035 --delivery`
- **Achados** (2026-12-07; o gate fica `Pending` até a revisão do orquestrador):
  - `gate trace`: aprovado, 23 de 23 IDs cobertos em `shared/tests/service-docs-chapter.test.ts`, com 12 marcadores `// SPECSFY: SPEC-0035 <IDs>`.
  - `gate acceptance`: aprovado, 12 de 12 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T013 a T017 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - `gate spec`, `gate tasks` e `gate findings`: aprovados com a spec em `in-progress`.
  - `bun test shared/tests/service-docs-chapter.test.ts`: 12 pass, 0 fail.
  - `bun run docs:coverage`: 100% nas sete edições e nos dois idiomas.
  - `npx markdownlint-cli2` nos 31 Markdown alterados: 0 issues, exit 0.
  - `bun run validate`: exit 0: typecheck, `bun test` com 1236 pass, 0 fail e 9 skip (1245 testes em 131 arquivos) e build.
  - `bun run ebook:verify`: exit 1, "ebook/build.json está desatualizado; execute bun run ebook" (esperado: o orquestrador regenera na release).

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-002] Derivar do AC-001 um caso falhando em shared/tests/service-docs-chapter.test.ts — Refs: AC-001, US-002, FR-001, FR-005, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e confirmar que as rotas vêm de `Router.routes()`.
  - [x] **EXECUTE**: Caso "AC-001 toda rota /api/v1 registrada nas edições com serviço aparece no capítulo", com marcador `SPECSFY:` próprio.
  - [x] **VERIFY**: RED no worktree do `HEAD`: capítulo ausente (ENOENT).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Command e causa na seção 11.
  - [x] **IMPROVE**: As edições são lidas de `SERVICE_EDITIONS`, sem lista à mão.

- [x] T002 [TEST] [TDD] [US-001] Derivar do AC-002 um caso falhando em shared/tests/service-docs-chapter.test.ts — Refs: AC-002, US-001, FR-001, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e confirmar a árvore de commands por edição.
  - [x] **EXECUTE**: Caso "AC-002 todo subcommand de service das quatro edições aparece no capítulo", com os subcommands aninhados de `api-key`.
  - [x] **VERIFY**: RED no worktree do `HEAD`: capítulo ausente (ENOENT).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Command e causa na seção 11.
  - [x] **IMPROVE**: O caminho aninhado entra como `api-key create`, igual ao texto.

- [x] T003 [TEST] [TDD] [US-001] Derivar do AC-003 um caso falhando em shared/tests/service-docs-chapter.test.ts — Refs: AC-003, US-001, FR-001, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e a ordem do brief.
  - [x] **EXECUTE**: Caso "AC-003 o capítulo vem logo depois do 08 e segue a ordem de seções do brief".
  - [x] **VERIFY**: RED no worktree do `HEAD`: índice -1 em `reading-order.txt`.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Command e causa na seção 11.
  - [x] **IMPROVE**: O caso também confere que todo arquivo da ordem existe.

- [x] T004 [TEST] [TDD] [US-001] Derivar do AC-004 um caso falhando em shared/tests/service-docs-chapter.test.ts — Refs: AC-004, US-001, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 e as seis telas do brief.
  - [x] **EXECUTE**: Caso "AC-004 as capturas citadas existem em docs/images/web com texto alternativo".
  - [x] **VERIFY**: RED no worktree do `HEAD`: capítulo ausente (ENOENT).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Command e causa na seção 11.
  - [x] **IMPROVE**: O texto alternativo precisa de mais de 15 caracteres.

- [x] T005 [TEST] [TDD] [US-001] Derivar do AC-005 um caso falhando em shared/tests/service-docs-chapter.test.ts — Refs: AC-005, US-001, US-003, FR-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 e a lista de arquivos ligados.
  - [x] **EXECUTE**: Caso "AC-005 os capítulos 00, 07, 08 e 11, a abertura do guia e o README da raiz levam ao capítulo".
  - [x] **VERIFY**: RED no worktree do `HEAD`: `00-visao-geral.md` sem o link.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Command e causa na seção 11.
  - [x] **IMPROVE**: O caso confere que a captura do README existe.

- [x] T006 [TEST] [TDD] [US-002] Derivar do AC-006 um caso falhando em shared/tests/service-docs-chapter.test.ts — Refs: AC-006, US-002, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 e os formatos de chave, hash e código do código.
  - [x] **EXECUTE**: Caso "AC-006 sem travessão, sem hotsite e sem chave, hash, código ou endereço real nos textos alterados".
  - [x] **VERIFY**: RED no worktree do `HEAD`: capítulo ausente (ENOENT).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Command e causa na seção 11.
  - [x] **IMPROVE**: O padrão de IP cobre a faixa 100.64.0.0/10 do Tailscale.

- [x] T007 [TEST] [TDD] [US-003] Derivar do AC-007 um caso falhando em shared/tests/service-docs-chapter.test.ts — Refs: AC-007, US-003, FR-004, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 e a sintaxe do grupo nos manuais.
  - [x] **EXECUTE**: Caso "AC-007 a doc embutida do grupo service lista os nove subcommands e o mcp.md descreve o MCP por HTTP", com a sintaxe montada da árvore de commands.
  - [x] **VERIFY**: RED no worktree do `HEAD`: `linux pt cli` com a sintaxe antiga.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Command e causa na seção 11.
  - [x] **IMPROVE**: Um subcommand novo muda a sintaxe esperada sem editar o teste.

- [x] T008 [TEST] [TDD] [US-003] Derivar do AC-008 um caso falhando em shared/tests/service-docs-chapter.test.ts — Refs: AC-008, US-003, FR-005, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008.
  - [x] **EXECUTE**: Caso "AC-008 o detector acusa rota e subcommand que faltam no texto".
  - [x] **VERIFY**: RED no worktree do `HEAD`: capítulo ausente (ENOENT).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Command e causa na seção 11.
  - [x] **IMPROVE**: O detector fica exportado para uso em outro teste.

- [x] T009 [TEST] [TDD] [US-002] Derivar do AC-009 um caso falhando em shared/tests/service-docs-chapter.test.ts — Refs: AC-009, US-002, FR-001, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 e a tabela de `mcp-http/tools.ts`.
  - [x] **EXECUTE**: Caso "AC-009 as tools que só o MCP por HTTP tem aparecem no capítulo e no mcp.md das quatro edições".
  - [x] **VERIFY**: RED no worktree do `HEAD`: capítulo ausente (ENOENT).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Command e causa na seção 11.
  - [x] **IMPROVE**: A lista vem do comentário de cabeçalho do código, conferida em 10 tools.

- [x] T010 [TEST] [TDD] Derivar do AC-010 um caso falhando em shared/tests/service-docs-chapter.test.ts — Refs: AC-010, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010.
  - [x] **EXECUTE**: Caso "AC-010 cada captura é PNG em 1366 × 768", lendo o bloco IHDR.
  - [x] **VERIFY**: RED no worktree do `HEAD`: capítulo ausente (ENOENT).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Command e causa na seção 11.
  - [x] **IMPROVE**: Sem dependência de biblioteca de imagem.

- [x] T011 [TEST] [TDD] [US-001] Derivar do AC-011 um caso falhando em shared/tests/service-docs-chapter.test.ts — Refs: AC-011, US-001, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 e o glossário.
  - [x] **EXECUTE**: Caso "AC-011 o glossário do capítulo 11 define serviço, PIN, código de configuração, chave da API e hash do MCP".
  - [x] **VERIFY**: RED no worktree do `HEAD`: glossário sem `serviço`.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Command e causa na seção 11.
  - [x] **IMPROVE**: O caso confere o próximo passo do capítulo 08.

- [x] T012 [TEST] [TDD] [US-003] Derivar do AC-012 um caso falhando em shared/tests/service-docs-chapter.test.ts — Refs: AC-012, US-003, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 e a ajuda de `reset-pin`.
  - [x] **EXECUTE**: Caso "AC-012 a tecla p do módulo Serviço fala do PIN, não da senha, nos tui.md das quatro edições".
  - [x] **VERIFY**: RED no worktree do `HEAD`: `tui.md` com "troca a senha da conta".
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Command e causa na seção 11.
  - [x] **IMPROVE**: O caso confere pt-BR e inglês.

#### Fase 2 — US-001 Instalar o serviço e usar a web pelo guia (P1)

**Objetivo**: capítulo com o uso do serviço e da web, capturas e ligações.
**Teste independente**: `bun test shared/tests/service-docs-chapter.test.ts -t "AC-002|AC-003|AC-004|AC-005|AC-010|AC-011"`.

- [x] T013 [CODE] [US-001] Escrever as seções de serviço, primeira execução, entrada e web em docs/user/12-servico-web-api-e-mcp.md com as capturas de docs/images/web/ — Refs: US-001, FR-001, FR-002, NFR-002, AC-002, AC-003, AC-004, AC-010 — Depends: T002, T003, T004, T010
  - [x] **PREP**: Ler a ajuda real dos nove subcommands e subir o serviço de ensaio na porta 7641 com `SETUPVIBE_HOME` temporário.
  - [x] **EXECUTE**: Seções "Quando usar o serviço" a "A interface web", com saídas reais e seis capturas em 1366 × 768, tema claro, nome da máquina trocado por `maquina-exemplo` no DOM antes da captura.
  - [x] **VERIFY**: `bun test shared/tests/service-docs-chapter.test.ts`: 12 pass, 0 fail; `npx markdownlint-cli2 docs/user/12-servico-web-api-e-mcp.md`: 0 issues.
  - [x] **VISUAL**: Capturas lidas uma a uma em 1366 × 768, tema claro: bordas, espaçamentos, margens, padding e tipografia da web como o sistema desenha, sem corte nem sobreposição; nenhuma mostra PIN, chave, hash, código, IP ou nome reais.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: A máscara do nome da máquina roda por `MutationObserver`, cobrindo texto que chega depois do carregamento. As capturas foram convertidas para PNG indexado (paleta de 256 cores, sem dither), como exige `shared/tests/documentation-images.test.ts`, de 1,05 MiB para 0,49 MiB.
  <!-- specsfy:evidence {"task":"T013","refs":["US-001","FR-001","FR-002","NFR-002","AC-002","AC-003","AC-004","AC-010"],"files":["docs/user/12-servico-web-api-e-mcp.md","docs/images/web/primeira-execucao.png","docs/images/web/entrada.png","docs/images/web/dashboard.png","docs/images/web/inventario.png","docs/images/web/inventario-drawer.png","docs/images/web/configuracoes.png"],"commands":[{"run":"bun test shared/tests/service-docs-chapter.test.ts","exit":0},{"run":"npx markdownlint-cli2 docs/user/12-servico-web-api-e-mcp.md","exit":0},{"run":"bun test shared/tests/documentation-images.test.ts","exit":0}]} -->

- [x] T014 [CODE] [US-001] Ligar o capítulo em docs/user/reading-order.txt, docs/user/README.md, docs/user/00-visao-geral.md, docs/user/07-servidor-e-seguranca.md, docs/user/08-agentes-e-mcp.md, docs/user/11-problemas-e-glossario.md e README.md — Refs: US-001, FR-003, NFR-001, AC-003, AC-005, AC-011 — Depends: T003, T005, T011
  - [x] **PREP**: Ler os cinco capítulos e o README da raiz.
  - [x] **EXECUTE**: Capítulo depois do 08 na ordem; linha na tabela da Parte 2; parágrafos em 00, 07 e 08; próximo passo do 08 para o 12; cinco termos e link no 11; seção "Interface web" com captura no README.
  - [x] **VERIFY**: `bun test shared/tests/service-docs-chapter.test.ts -t "AC-003|AC-005|AC-011"`: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: texto sem tela; a captura do README é a mesma do capítulo.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: `docs/plano-guia.md` também lista os capítulos e ficou fora da lista de arquivos do lote; registrado como pendência no relatório.
  <!-- specsfy:evidence {"task":"T014","refs":["US-001","FR-003","NFR-001","AC-003","AC-005","AC-011"],"files":["docs/user/reading-order.txt","docs/user/README.md","docs/user/00-visao-geral.md","docs/user/07-servidor-e-seguranca.md","docs/user/08-agentes-e-mcp.md","docs/user/11-problemas-e-glossario.md","README.md"],"commands":[{"run":"bun test shared/tests/service-docs-chapter.test.ts","exit":0}]} -->

**Checkpoint**: o capítulo aparece depois do 08 e leva da instalação à web.

#### Fase 3 — US-002 Chamar a API e ligar um agente por HTTP (P1)

**Objetivo**: API com todas as rotas e MCP por HTTP no capítulo.
**Teste independente**: `bun test shared/tests/service-docs-chapter.test.ts -t "AC-001|AC-006|AC-009"`.

- [x] T015 [CODE] [US-002] Escrever as seções da API, do MCP por HTTP, de segurança e de problemas em docs/user/12-servico-web-api-e-mcp.md — Refs: US-002, FR-001, NFR-002, AC-001, AC-006, AC-009 — Depends: T001, T006, T009
  - [x] **PREP**: Listar as rotas do roteador nas quatro edições e rodar um `curl` real para cada rota no serviço de ensaio, com chave e sessão de ensaio.
  - [x] **EXECUTE**: Tabela das 42 rotas de `/api/v1` com acesso e retorno, exemplos `curl`, operações, tempo real, estatísticas, MCP por HTTP, permissões, arquivos e problemas comuns.
  - [x] **VERIFY**: `bun test shared/tests/service-docs-chapter.test.ts -t "AC-001|AC-006|AC-009"`: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: texto sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Chave, URL do MCP e sessão de ensaio foram revogadas ao fim.
  <!-- specsfy:evidence {"task":"T015","refs":["US-002","FR-001","NFR-002","AC-001","AC-006","AC-009"],"files":["docs/user/12-servico-web-api-e-mcp.md"],"commands":[{"run":"bun test shared/tests/service-docs-chapter.test.ts","exit":0}]} -->

**Checkpoint**: toda rota registrada está na tabela e nenhum segredo real aparece.

#### Fase 4 — US-003 Saber quando a documentação ficou para trás (P2)

**Objetivo**: manuais embutidos iguais à ajuda e detector de desvio.
**Teste independente**: `bun test shared/tests/service-docs-chapter.test.ts -t "AC-007|AC-008|AC-012"` e `bun run docs:coverage`.

- [x] T016 [CODE] [US-003] Corrigir o grupo service em linux/docs/cli.md, o MCP por HTTP em linux/docs/mcp.md e a tecla p em linux/docs/tui.md, com as cópias de server, omarchy e remote e de en — Refs: US-003, FR-004, NFR-001, NFR-003, AC-007, AC-009, AC-012 — Depends: T007, T009, T012
  - [x] **PREP**: Comparar os manuais com `service --help`, `mcp --help` e `mcp --list --http`.
  - [x] **EXECUTE**: Sintaxe com os nove subcommands e descrição de `reset-pin`, `mcp-url`, `api-key` e `settings` no grupo; seção "MCP por HTTP do serviço" antes de "Tools"; tecla `p` com o PIN, nas 24 cópias.
  - [x] **VERIFY**: `bun run docs:coverage`: 100% em todas as edições e idiomas; `bun test shared/tests/service-docs-chapter.test.ts -t "AC-007|AC-009|AC-012"`: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: manuais sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: O exemplo JSON usa `<host>` nos dois idiomas, porque o medidor exige o mesmo exemplo em pt-BR e inglês.
  <!-- specsfy:evidence {"task":"T016","refs":["US-003","FR-004","NFR-001","NFR-003","AC-007","AC-009","AC-012"],"files":["linux/docs/cli.md","linux/docs/en/cli.md","linux/docs/mcp.md","linux/docs/en/mcp.md","linux/docs/tui.md","linux/docs/en/tui.md","server/docs/cli.md","server/docs/en/cli.md","server/docs/mcp.md","server/docs/en/mcp.md","server/docs/tui.md","server/docs/en/tui.md","omarchy/docs/cli.md","omarchy/docs/en/cli.md","omarchy/docs/mcp.md","omarchy/docs/en/mcp.md","omarchy/docs/tui.md","omarchy/docs/en/tui.md","remote/docs/cli.md","remote/docs/en/cli.md","remote/docs/mcp.md","remote/docs/en/mcp.md","remote/docs/tui.md","remote/docs/en/tui.md"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun test shared/tests/service-docs-chapter.test.ts","exit":0}]} -->

- [x] T017 [CODE] [US-003] Implementar o detector de desvio em shared/tests/service-docs-chapter.test.ts — Refs: US-003, FR-005, NFR-003, AC-001, AC-002, AC-008 — Depends: T001, T002, T008
  - [x] **PREP**: Confirmar `Router.routes()`, `SERVICE_EDITIONS` e `withEdition` para ler o código.
  - [x] **EXECUTE**: `missingRoutes` e `missingSubcommands` exportados; um serviço por edição em porta livre, com `SETUPVIBE_HOME` temporário, parado ao fim.
  - [x] **VERIFY**: `bun test shared/tests/service-docs-chapter.test.ts`: 12 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: teste sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: O WebSocket entra como `GET`, o método do upgrade, igual ao texto.
  <!-- specsfy:evidence {"task":"T017","refs":["US-003","FR-005","NFR-003","AC-001","AC-002","AC-008"],"files":["shared/tests/service-docs-chapter.test.ts"],"commands":[{"run":"bun test shared/tests/service-docs-chapter.test.ts","exit":0}]} -->

**Checkpoint**: o detector acusa a rota retirada e os manuais batem com a ajuda.

#### Fase final — Qualidade

- [x] T018 [TEST] Executar a regressão com shared/tests/service-docs-chapter.test.ts, bun run validate e bun run docs:coverage — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, NFR-003 — Depends: T013, T014, T015, T016, T017
  - [x] **PREP**: Identificar a suíte da spec, o `validate`, a cobertura, o markdownlint e os gates.
  - [x] **EXECUTE**: `bun run validate`, `bun run docs:coverage`, `npx markdownlint-cli2` nos 31 Markdown alterados e os gates `spec`, `tasks`, `trace`, `acceptance`, `findings` e `evidence --delivery`.
  - [x] **VERIFY**: Resultado registrado na seção 13.
  - [x] **VISUAL**: Não aplicável: nenhuma tarefa desta spec altera tela.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T012 → T013–T017 → T018.
- Tarefas paralelas: T001 a T012 são casos do mesmo arquivo, independentes
  entre si; T013 e T015 tocam seções diferentes do capítulo; T016 toca só os
  manuais embutidos.
- Estratégia de MVP: US-001 e US-002.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Binário local `2.0.0-dev.63` em `dist/setupvibe` para a ajuda real e o
  serviço de ensaio.
- Playwright e Chromium do Hub para as capturas.

#### Riscos

- As capturas envelhecem quando a web muda → o teste confere existência,
  formato e texto alternativo; a atualização visual fica para a spec que mudar
  a tela.
- O teste sobe quatro serviços em porta livre → cada um usa `SETUPVIBE_HOME`
  temporário e é parado em `beforeAll`, sem tocar o serviço real da porta 7373.

#### Suposições

- O ebook é regenerado pelo orquestrador na release; `bun run ebook:verify`
  pode acusar ebook desatualizado até lá.

### 17. Decisões

- **DEC-001**: descrever o código atual, não as specs antigas — onde a spec 0030
  fala em senha, o código usa PIN (spec 0039), e o capítulo segue o código.
- **DEC-002**: sem cópia em inglês do capítulo — o guia é só em português do
  Brasil por escolha registrada em `docs/plano-guia.md` (13/11/2026).
- **DEC-003**: o detector de desvio fica num teste e não em
  `scripts/docs-coverage.ts` — o medidor cobre os manuais embutidos, e o guia é
  outra camada; um teste no `validate` basta para barrar o desvio.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.
