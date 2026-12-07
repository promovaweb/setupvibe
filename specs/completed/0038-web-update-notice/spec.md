# Especificação integrada: Aviso de versão nova na web

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0038 |
| Slug | 0038-web-update-notice |
| Status | Complete |
| Effort | 5 |
| Effort updated at | 2026-12-06 |
| Effort rationale | Três estados com fontes diferentes (manifesto remoto, executável em disco, versão da aba), sonda de processo com cache por stat, campo novo na API, faixa na casca da web e aviso no módulo Serviço da TUI, sem tocar os arquivos da spec 0039. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

A TUI mostra na Home "nova versão disponível" pela verificação de
`shared/state/update.ts`, mas a web só mostra o estado de atualização dentro
da tela Sobre (`web/src/modules/about/AboutPage.tsx`). Quem usa a web não
fica sabendo que saiu uma versão. Pior: quando o binário é trocado no disco,
o serviço segue rodando a versão antiga até alguém reiniciá-lo, e a aba do
navegador segue com o JavaScript antigo depois do reinício. Nada avisa a
pessoa em nenhum desses dois momentos.

#### Resultado desejado

Uma faixa discreta no topo de toda tela autenticada da web acompanha os três
momentos de uma atualização: versão nova publicada (com o command do
instalador e o changelog), binário novo instalado com o serviço ainda na
versão antiga (com o command de reinício) e serviço já reiniciado com a aba
antiga (com o botão Recarregar). O módulo Serviço da TUI mostra o mesmo
aviso de reinício.

#### Métricas de sucesso

- Os três estados aparecem na web contra um serviço real com dois binários
  de versões diferentes (ensaio de T020).
- Zero processos criados por `GET /api/v1/system`: a sonda do executável
  roda só no timer de 60 s, e roda `--version` só quando o arquivo muda
  (AC-006 e AC-008).
- Zero faixas sem rede (`source: "offline"`) e zero faixas nas telas de
  entrada e de primeira execução (AC-005).

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Quanto custa ler a versão do executável? → `dist/setupvibe
  --version` imprime `setupvibe 2.0.0-dev.51` em 0,11 s nesta máquina
  (2026-12-06). Um aviso de configuração pode sair no stderr. Impacto: a
  sonda lê só o stdout, extrai a SemVer com uma expressão regular, usa
  tempo limite de 3 s e só roda o processo quando `stat` (inode, tamanho,
  mtime) muda.
- **R-002**: Qual command atualiza o binário? → Não existe
  `setupvibe self update` (o `self` só tem `uninstall`). O instalador
  documentado no README é
  `curl --proto '=https' --tlsv1.2 -fsSL https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh | sh`
  (orientação do orquestrador em 2026-12-06), montado de `INSTALL_SH_URL`
  em `shared/repo.ts`.
- **R-003**: Como o serviço sabe se há unit? → `unitPath()` de
  `shared/service/systemd.ts` aponta `/etc/systemd/system/setupvibe.service`;
  a unit roda `<binário> <edição> service run`. Impacto: com a unit, o
  command de reinício é `sudo systemctl restart setupvibe` (sem `sudo`
  quando o serviço é root); sem ela, parar o `service run` e subir de novo.

#### Fontes e contexto consultados

- `shared/state/update.ts`, `shared/service/api/routes/system.ts`,
  `shared/service/api/routes.ts`, `shared/service/systemd.ts`,
  `shared/tui/service.ts`, `shared/tui/home.ts`, `shared/tui/i18n.ts`.
- `web/src/app/state.tsx`, `web/src/components/shell/AppShell.tsx`,
  `web/src/lib/live.ts`, `web/src/components/ui/copy.tsx`.
- Specs 0031 (API), 0033 (casca da web) e 0036 (formato).
- Brief do orquestrador de 2026-12-06 e as duas correções enviadas por
  `hc send` no mesmo dia.

#### Documentação consultada

- Nenhuma documentação externa: o comportamento depende só do binário, da
  unit e da API deste repositório.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo: R-001 rodou nesta máquina, com o resultado
  registrado aqui.

#### Dúvidas respondidas

- **Q**: Qual command a faixa da versão publicada oferece? → **A**: o
  instalador do README (R-002), com o link do changelog.
- **Q**: `service status --json` ganha o campo novo? → **A**: não nesta
  spec: a spec 0039 passou a ser dona de `shared/commands/service.ts` e de
  `shared/service/auth/`; o campo fica como pendência (seção 16).
- **Q**: A faixa recarrega a página sozinha? → **A**: nunca; pode haver
  formulário aberto (brief).

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- `GET /api/v1/system`: `update.changelog`, `update.installCommand` e
  `update.installed: { version, restartRequired, restartCommand,
  restartMode } | null`, com schema zod e OpenAPI.
- Sonda do executável em disco no serviço, a cada 60 s, com cache por
  `stat` e `--version` com tempo limite.
- Arquivo `~/.setupvibe/state/service-runtime.json` gravado pelo serviço ao
  subir (PID, versão, executável, edição, início).
- Faixa de atualização na casca da web (três estados), com descarte por
  versão no navegador para os estados 1 e 2.
- Aviso de reinício no módulo Serviço da TUI.
- Textos pt-BR e en em `shared/tui/i18n.ts`, levados à web por
  `messages.gen.json`.
- Manuais da TUI e da configuração das quatro edições do serviço, pt-BR e
  en.

#### Fora de escopo

- Campo novo em `service status --json` (spec 0039 é dona do arquivo).
- Reiniciar o serviço ou atualizar o binário pela web.
- Telas de entrada e de primeira execução (spec 0037).

#### Atores

- **Pessoa dona da máquina**: usa a web com sessão do navegador e a TUI no
  terminal.
- **Serviço SetupVibe**: processo `service run`, pela unit ou à mão.

### 4. Princípios e restrições do projeto

- **PR-001**: Paridade TUI e web (regra do Luiz de 2026-12-06): o aviso de
  reinício existe nas duas, com o mesmo texto e o mesmo command.
- **PR-002**: `GET /api/v1/system` nunca espera rede nem processo (spec
  0031, NFR-002).
- **PR-003**: Antes do login a web não mostra versão nem dado do servidor.
- **PR-004**: TypeScript com Bun, sem dependência nova; tokens de cor de
  `web/src/styles/app.css`, sem alterar o arquivo.

### 5. Histórias de usuário

#### US-001 — Saber na web que saiu uma versão nova (P1)

Como pessoa dona da máquina, quero ver no topo da web que há uma versão nova,
com o changelog e o command que atualiza o binário, para atualizar sem abrir
a tela Sobre nem a TUI.

**Por que P1**: é o pedido do Luiz de 2026-12-06.
**Teste independente**: `GET /api/v1/system` com o cache da verificação
apontando uma versão maior e a faixa na tela inicial.
**Requisitos**: FR-001, FR-002

#### US-002 — Saber que o serviço precisa reiniciar (P1)

Como pessoa dona da máquina, quero saber, na web e na TUI, que o binário novo
já está no disco mas o serviço ainda roda o antigo, com o command de
reinício, para não achar que a atualização falhou.

**Por que P1**: sem o aviso, a web segue na versão antiga depois de uma
atualização bem-sucedida.
**Teste independente**: sonda com executável de versão maior e a faixa e o
painel da TUI com o command.
**Requisitos**: FR-002, FR-003, FR-004

#### US-003 — Recarregar a aba depois do reinício (P1)

Como pessoa dona da máquina, quero que a aba aberta avise quando o serviço
passou a servir outra versão, com um botão Recarregar, para não usar a
interface antiga contra o serviço novo.

**Por que P1**: a aba antiga fala com uma API nova e pode quebrar.
**Teste independente**: queda e volta do WebSocket com `/system` em outra
versão.
**Requisitos**: FR-005

### 6. Cenários BDD de aceite

#### AC-001 — Versão nova publicada na API

**Cobre**: US-001, FR-001, NFR-003

```gherkin
@US-001 @FR-001 @NFR-003 @AC-001
Feature: estado de atualização na API

  Scenario: cache com versão maior
    Given o cache da verificação aponta a versão 9.9.9 com changelog
    When a sessão lê GET /api/v1/system
    Then update traz updateAvailable true, latest 9.9.9 e o changelog
    And update.installCommand é o instalador do README
```

#### AC-002 — Sem rede, sem aviso

**Cobre**: US-001, FR-001, NFR-003

```gherkin
@US-001 @FR-001 @NFR-003 @AC-002
Feature: estado de atualização na API

  Scenario: cache vencido
    Given o cache da verificação venceu e a rede não responde
    When a sessão lê GET /api/v1/system
    Then update traz updateAvailable false, source offline e changelog null
```

#### AC-003 — Faixa da versão publicada

**Cobre**: US-001, FR-001, FR-002, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @AC-003
Feature: faixa de atualização

  Scenario: versão nova
    Given /system traz updateAvailable true com latest 2.0.1
    When a pessoa abre qualquer tela autenticada
    Then uma região role status diz Nova versão 2.0.1 disponível
    And há o link do changelog e o command do instalador com o botão Copiar
```

#### AC-004 — Descartar por versão

**Cobre**: US-001, FR-002

```gherkin
@US-001 @FR-002 @AC-004
Feature: faixa de atualização

  Scenario: descarte
    Given a faixa da versão 2.0.1 aparece
    When a pessoa aciona Dispensar aviso
    Then a faixa some e não volta ao montar a web de novo com 2.0.1
    And volta quando /system traz 2.0.2
```

#### AC-005 — Nenhuma faixa sem rede nem antes do login

**Cobre**: US-001, FR-002, NFR-003

```gherkin
@US-001 @FR-002 @NFR-003 @AC-005
Feature: faixa de atualização

  Scenario: offline e entrada
    Given /system traz source offline
    Then nenhuma faixa aparece
    Given a pessoa está na tela de entrada sem sessão
    Then nenhuma faixa aparece e /system não é lido
```

#### AC-006 — Sonda do executável

**Cobre**: US-002, FR-003, NFR-002

```gherkin
@US-002 @FR-003 @NFR-002 @AC-006
Feature: versão em disco

  Scenario: cache por stat
    Given um executável compilado que responde setupvibe 2.0.1 a --version
    When a sonda roda duas vezes sem o arquivo mudar
    Then --version roda uma vez
    When o arquivo muda
    Then --version roda de novo
    And saída sem versão, erro ou tempo esgotado dão versão desconhecida
```

#### AC-007 — Reinício pedido na API

**Cobre**: US-002, FR-003, FR-004, NFR-002

```gherkin
@US-002 @FR-003 @FR-004 @NFR-002 @AC-007
Feature: versão em disco

  Scenario: disco mais novo
    Given o serviço roda 2.0.0 e a sonda leu 2.0.1 no disco
    When a sessão lê GET /api/v1/system
    Then update.installed traz version 2.0.1 e restartRequired true
    And restartCommand é sudo systemctl restart setupvibe com a unit
    And sem a unit, restartMode manual com o command service run
    And com versões iguais, restartRequired false
```

#### AC-008 — Leitura sem processo

**Cobre**: US-002, FR-003, NFR-002

```gherkin
@US-002 @FR-003 @NFR-002 @AC-008
Feature: versão em disco

  Scenario: GET não sonda
    Given o serviço com a sonda trocada por uma que conta as chamadas
    When a sessão lê GET /api/v1/system dez vezes
    Then a sonda não é chamada
    And fora de binário compilado installed é null
```

#### AC-009 — Faixa de reinício

**Cobre**: US-002, FR-002, FR-004, NFR-001

```gherkin
@US-002 @FR-002 @FR-004 @NFR-001 @AC-009
Feature: faixa de atualização

  Scenario: binário novo no disco
    Given /system traz installed com version 2.0.1 e restartRequired true
    And também updateAvailable true
    Then a faixa diz SetupVibe 2.0.1 instalado; reinicie o serviço para usar a versão nova
    And mostra o command de reinício para copiar, no lugar da faixa da versão publicada
```

#### AC-010 — Aviso de reinício na TUI

**Cobre**: US-002, FR-004

```gherkin
@US-002 @FR-004 @AC-010
Feature: módulo Serviço da TUI

  Scenario: paridade
    Given o serviço gravou service-runtime.json com 2.0.0 e o disco tem 2.0.1
    When a pessoa abre o módulo Serviço
    Then o painel do serviço mostra o mesmo texto de reinício e o command
    And sem diferença de versão o aviso não aparece
```

#### AC-011 — Aba antiga depois do reinício

**Cobre**: US-003, FR-005, NFR-001

```gherkin
@US-003 @FR-005 @NFR-001 @AC-011
Feature: faixa de atualização

  Scenario: reconexão com outra versão
    Given a web carregou com a versão 2.0.0
    When o WebSocket cai e volta e /system passa a trazer 2.0.1
    Then a faixa diz A interface foi atualizada para 2.0.1 com o botão Recarregar
    And a página só recarrega quando a pessoa aciona o botão
```

#### AC-012 — Leitura periódica sem mudança

**Cobre**: US-003, FR-005, NFR-003

```gherkin
@US-003 @FR-005 @NFR-003 @AC-012
Feature: faixa de atualização

  Scenario: mesma versão
    Given a web carregou com a versão 2.0.0
    When a leitura periódica de /system traz 2.0.0
    Then nenhuma faixa aparece
    And a faixa de recarga não tem descarte
```

#### AC-013 — Faixa acessível e estável

**Cobre**: US-003, FR-005, NFR-001

```gherkin
@US-003 @FR-005 @NFR-001 @AC-013
Feature: faixa de atualização

  Scenario: acessibilidade e layout
    Given qualquer estado da faixa
    Then a região tem role status e aria-live polite
    And os botões são elementos button com nome acessível
    And a faixa não anima altura, quebra linhas em 390 px e não usa cor fora dos tokens
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `GET /api/v1/system` traz, em `update`, `changelog` (texto ou
  `null`) e `installCommand` (o instalador do README, R-002), além dos
  campos de hoje. O estado continua vindo só do cache de `checkForUpdate`.
- **FR-002**: A casca da web mostra uma faixa no topo de toda tela
  autenticada. Estado 1 (`updateAvailable` com `source` `network` ou
  `cache`): "Nova versão X disponível", link do changelog e o
  `installCommand` para copiar. Estados 1 e 2 têm "Dispensar aviso", que
  guarda a versão no navegador (`sv.update.dismissed` e
  `sv.update.restartDismissed`); a faixa volta quando a versão muda. A
  ordem de prioridade é recarga, reinício, versão publicada.
- **FR-003**: O serviço real sonda o executável em disco
  (`process.execPath`) ao subir e a cada 60 s: lê `stat` e só roda
  `<executável> --version`, com 3 s no máximo, quando inode, tamanho ou
  mtime mudam. `update.installed` traz `{ version, restartRequired,
  restartCommand, restartMode }`, com `restartRequired` verdadeiro quando a
  versão em disco é maior que a em execução; `null` fora de binário
  compilado ou sem leitura válida.
- **FR-004**: O command de reinício é `sudo systemctl restart setupvibe`
  (`systemctl restart setupvibe` quando o serviço é root) com a unit
  instalada (`restartMode: "systemd"`), ou `<executável> <edição> service
  run` depois de parar o processo (`restartMode: "manual"`). A web mostra
  "SetupVibe X instalado; reinicie o serviço para usar a versão nova" com o
  command para copiar; o módulo Serviço da TUI mostra o mesmo texto e o
  mesmo command, lendo `~/.setupvibe/state/service-runtime.json`, gravado
  pelo serviço ao subir. Nada reinicia sozinho.
- **FR-005**: A web guarda a versão do primeiro `/system` da sessão. Quando
  o WebSocket `/api/v1/live` volta depois de cair, e a cada 120 s, relê
  `/system`; se a versão do servidor mudou, a faixa diz "A interface foi
  atualizada para X" com o botão Recarregar, sem descarte. A página nunca
  recarrega sozinha.

#### Não funcionais

- **NFR-001**: A faixa usa `role="status"` com `aria-live="polite"`, botões
  e link com nome acessível e foco visível, cores só dos tokens, nenhuma
  animação de altura (nada anima) e quebra de linha em 390 px sem rolagem
  lateral. **Verificação**: AC-003, AC-009, AC-011 e AC-013 e captura em
  390 e 1440 px.
- **NFR-002**: `GET /api/v1/system` não cria processo; a sonda roda no
  máximo uma vez a cada 60 s e só cria processo quando o arquivo muda, com
  3 s de limite. **Verificação**: AC-006, AC-007 e AC-008.
- **NFR-003**: Nenhum aviso falso: `source` `offline` ou `unknown` não gera
  faixa, versão desconhecida não pede reinício e nada aparece antes do
  login. **Verificação**: AC-001, AC-002, AC-005 e AC-012.

#### Erros e casos-limite

- `--version` sai com erro, sem SemVer ou passa de 3 s → versão
  desconhecida, `installed: null`, nenhuma faixa de reinício.
- Executável apagado do disco → `stat` falha, `installed: null`.
- Disco com versão menor que a em execução (rollback) → `restartRequired`
  falso.
- `localStorage` indisponível → o descarte vale só enquanto a página está
  aberta.
- `/system` falha na releitura → a faixa fica como estava.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

As fases listadas (`specify`, `tasks`, `implement` e `validate`) carregam a
skill especialista no modo indicado. Nenhum especialista foi puxado: a
entrega usa a stack e os componentes existentes.

#### Contexto existente

- Bun 1.4.5, TypeScript, `bun test`; serviço `Bun.serve` com a API da spec
  0031; web React da spec 0033 com testes em happy-dom
  (`web/tests/harness.tsx`).
- O cache da verificação vive seis horas em
  `~/.setupvibe/state/update-check.json`.

#### Arquitetura e módulos

- `shared/state/update.ts`: `INSTALL_COMMAND` e `parseVersionOutput`.
- `shared/service/installed.ts` (novo): `InstalledProbe` (stat + `--version`
  com tempo limite), `restartFor`, `installedState`, `isCompiled`,
  `writeServiceRuntime`, `readServiceRuntime`, `pidAlive` e
  `serviceRestartNotice` (para a TUI).
- `shared/service/api/routes/system.ts`: campos novos de `update`,
  `refreshInstalled(probe)` e `setInstalledState`.
- `shared/service/api/routes.ts`: com `checkUpdates`, grava o
  `service-runtime.json` e liga a sonda a cada 60 s.
- `shared/tui/service.ts`: aviso de reinício no painel do serviço, com
  `setServiceUpdateSource` para os testes.
- `shared/tui/i18n.ts`: chaves `upd.*` em pt-BR e en.
- `web/src/lib/update.ts` (novo): `noticeFor`, chaves do descarte e
  `pageReload`.
- `web/src/components/update/UpdateBanner.tsx` (novo): a faixa.
- `web/src/app/state.tsx`: versão carregada, releitura de `/system` na volta
  do WebSocket e a cada 120 s.
- `web/src/components/shell/AppShell.tsx`: monta a faixa no topo do
  conteúdo.
- `web/src/lib/types.ts`: campos novos de `SystemInfo.update`.

#### Migrations

- Não aplicável: nada muda em `service.db`.

#### Models

- Não aplicável.

#### Controllers e casos de uso

- `GET /api/v1/system`: saída com os campos novos; sem entrada nova.

#### Views e experiência

- `UpdateBanner` na casca, estados na seção 10.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Timer de 60 s da sonda no serviço real, com `unref`, parado em `stop()`.

#### Estrutura de arquivos

```text
shared/state/update.ts
shared/service/installed.ts
shared/service/api/routes/system.ts
shared/service/api/routes.ts
shared/tui/service.ts
shared/tui/i18n.ts
web/src/lib/update.ts
web/src/lib/types.ts
web/src/components/update/UpdateBanner.tsx
web/src/components/shell/AppShell.tsx
web/src/app/state.tsx
shared/tests/update-installed.test.ts
shared/tests/service-api-update.test.ts
shared/tests/tui-service-update.test.ts
web/tests/update-notice.test.tsx
viewspec/0016-web-update-notice/VIEWSPEC.md
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Estado de reinício | nenhuma | versão em disco, `restartRequired`, command e modo; em memória no serviço | um por serviço |
| Registro do serviço | arquivo `state/service-runtime.json` | PID, versão, executável, edição, início; regravado a cada subida | um por instalação |
| Descarte da faixa | chave do `localStorage` | versão descartada por estado | um por navegador |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Faixa | nenhuma | `/system` com versão publicada | versão publicada | não aparece com `offline` |
| Faixa | versão publicada | sonda acha disco mais novo | reinício | reinício tem prioridade |
| Faixa | reinício | serviço reinicia e o WebSocket volta com outra versão | recarga | nunca recarrega sozinha |

#### Migração e retenção

- Não aplicável: o registro do serviço é regravado a cada subida.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim. A casca da web ganha a faixa de
  atualização e o módulo Serviço da TUI ganha o aviso de reinício.

#### Stack e convenções de interface

- React 19 com a casca da spec 0033 em `web/`, Tailwind com os tokens de
  `web/src/styles/app.css`, componentes próprios no formato shadcn/ui
  (`Button`, `CopyCommand`), ícones `lucide-react`, testes com Testing
  Library em happy-dom. TUI com OpenTUI.

#### Telas e responsabilidades

- Casca de toda tela autenticada (todas as rotas depois do login): mostrar
  o estado da atualização e o próximo passo. ViewSpec:
  [`viewspec/0016-web-update-notice/VIEWSPEC.md`](../../../viewspec/0016-web-update-notice/VIEWSPEC.md).
- Módulo Serviço da TUI: aviso de reinício no painel do serviço.

#### Fluxo de informação e navegação

- `/system` no início da sessão → faixa do estado → a pessoa copia o
  command e roda no terminal → a sonda vê o disco novo → faixa de reinício →
  a pessoa reinicia → o WebSocket volta → faixa de recarga → Recarregar.
  Breadcrumb: o da tela atual, sem tela nova.

#### Menus e navegação principal

- Sem menu novo: a faixa aparece no topo do conteúdo de toda tela
  autenticada e o link do changelog abre a página da release em outra aba.

#### Formulários e ações

- Sem formulário. Ações: Copiar (command), Ver o changelog (link), Dispensar
  aviso (estados 1 e 2) e Recarregar (estado 3, ação principal).

#### Composição e disposição

- Faixa em largura total no topo de `main`, acima do contêiner do conteúdo,
  com borda inferior e fundo `paper-2`; ícone, texto, ações e o command
  numa linha que quebra; em 390 px o command ocupa a linha inteira.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Casca | UpdateBanner | faixa dos três estados | web/src/components/update/UpdateBanner.tsx | Alert com Button e CopyCommand | próprio | novo, reusa `Button` e `CopyCommand` |

#### Estados e acessibilidade

- Estados: nenhum (sem faixa), versão publicada, reinício, recarga. Sem
  carregando nem erro próprios: a faixa só aparece com dado válido.
- `role="status"` e `aria-live="polite"`; foco pelo contorno global de
  `:focus-visible`; cada botão com nome acessível.

#### Revisão visual durante o desenvolvimento

- A revisão visual confere bordas, espaçamentos, margens, padding e
  tipografia da faixa nos três estados, em 390 e 1440 px, claro e escuro,
  pela pré-visualização ou pelo serviço de teste. Tarefas sem interface
  registram `Não aplicável`.

#### APIs expostas

- `GET /api/v1/system` (sessão ou chave), `update` passa a ser:
  `{ current, latest: string|null, updateAvailable, source:
  "network"|"cache"|"offline"|"unknown", changelog: string|null,
  installCommand: string, installed: { version, restartRequired,
  restartCommand, restartMode: "systemd"|"manual" } | null }`. Campos novos
  são aditivos; o OpenAPI sai do schema zod.

#### APIs externas utilizadas

- Nenhuma nova: o manifesto `version.json` segue pela verificação existente.

#### Documentação das APIs consultadas

- Nenhuma externa.

#### Eventos e outros contratos

- Arquivo `~/.setupvibe/state/service-runtime.json`: `{ pid, version,
  executable, edition, startedAt }`, escrito pelo serviço, lido pela TUI.

### 11. Estratégia TDD

- **Unidade**: `parseVersionOutput`, `InstalledProbe`, `restartFor`,
  `installedState`, `noticeFor`.
- **Integração/contrato**: API real (`startApiFixture`) lendo
  `GET /api/v1/system`; módulo Serviço da TUI no renderer de teste; a web
  inteira montada no harness.
- **BDD/aceite**: Gherkin da seção 6, só como referência.
- **Runner TDD**: `bun test` (padrão do projeto).
- **E2E**: ensaio real com dois binários (T020).
- **Verificação manual**: captura da faixa em 390 e 1440 px (T020).

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-003, AC-001 | AC-001 na seção 6 | caso em shared/tests/service-api-update.test.ts com marcador `SPECSFY: SPEC-0038 AC-001` | 2026-12-06: `bun test shared/tests/service-api-update.test.ts` falhou com `Cannot find module '../service/installed'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/update-installed.test.ts shared/tests/service-api-update.test.ts shared/tests/tui-service-update.test.ts web/tests/update-notice.test.tsx` → 13 pass, 0 fail; `bunx tsc --noEmit` e `bunx tsc --noEmit -p web` sem erro | Regressão 2026-12-06: `bun test` completo 1165 pass, 9 skip, 1 fail (fora desta spec: `unsplash.com` das fotos da spec 0037 em `web-build.test.ts`); ensaio real com dois binários (T020) |
| US-001, FR-001, NFR-003, AC-002 | AC-002 na seção 6 | caso em shared/tests/service-api-update.test.ts com marcador `SPECSFY: SPEC-0038 AC-002` | 2026-12-06: `bun test shared/tests/service-api-update.test.ts` falhou com `Cannot find module '../service/installed'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/update-installed.test.ts shared/tests/service-api-update.test.ts shared/tests/tui-service-update.test.ts web/tests/update-notice.test.tsx` → 13 pass, 0 fail; `bunx tsc --noEmit` e `bunx tsc --noEmit -p web` sem erro | Regressão 2026-12-06: `bun test` completo 1165 pass, 9 skip, 1 fail (fora desta spec: `unsplash.com` das fotos da spec 0037 em `web-build.test.ts`); ensaio real com dois binários (T020) |
| US-001, FR-001, FR-002, NFR-001, AC-003 | AC-003 na seção 6 | caso em web/tests/update-notice.test.tsx com marcador `SPECSFY: SPEC-0038 AC-003` | 2026-12-06: `bun test web/tests/update-notice.test.tsx` falhou com `Cannot find module '../src/lib/update.ts'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/update-installed.test.ts shared/tests/service-api-update.test.ts shared/tests/tui-service-update.test.ts web/tests/update-notice.test.tsx` → 13 pass, 0 fail; `bunx tsc --noEmit` e `bunx tsc --noEmit -p web` sem erro | Regressão 2026-12-06: `bun test` completo 1165 pass, 9 skip, 1 fail (fora desta spec: `unsplash.com` das fotos da spec 0037 em `web-build.test.ts`); ensaio real com dois binários (T020) |
| US-001, FR-002, AC-004 | AC-004 na seção 6 | caso em web/tests/update-notice.test.tsx com marcador `SPECSFY: SPEC-0038 AC-004` | 2026-12-06: `bun test web/tests/update-notice.test.tsx` falhou com `Cannot find module '../src/lib/update.ts'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/update-installed.test.ts shared/tests/service-api-update.test.ts shared/tests/tui-service-update.test.ts web/tests/update-notice.test.tsx` → 13 pass, 0 fail; `bunx tsc --noEmit` e `bunx tsc --noEmit -p web` sem erro | Regressão 2026-12-06: `bun test` completo 1165 pass, 9 skip, 1 fail (fora desta spec: `unsplash.com` das fotos da spec 0037 em `web-build.test.ts`); ensaio real com dois binários (T020) |
| US-001, FR-002, NFR-003, AC-005 | AC-005 na seção 6 | caso em web/tests/update-notice.test.tsx com marcador `SPECSFY: SPEC-0038 AC-005` | 2026-12-06: `bun test web/tests/update-notice.test.tsx` falhou com `Cannot find module '../src/lib/update.ts'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/update-installed.test.ts shared/tests/service-api-update.test.ts shared/tests/tui-service-update.test.ts web/tests/update-notice.test.tsx` → 13 pass, 0 fail; `bunx tsc --noEmit` e `bunx tsc --noEmit -p web` sem erro | Regressão 2026-12-06: `bun test` completo 1165 pass, 9 skip, 1 fail (fora desta spec: `unsplash.com` das fotos da spec 0037 em `web-build.test.ts`); ensaio real com dois binários (T020) |
| US-002, FR-003, NFR-002, AC-006 | AC-006 na seção 6 | caso em shared/tests/update-installed.test.ts com marcador `SPECSFY: SPEC-0038 AC-006` | 2026-12-06: `bun test shared/tests/update-installed.test.ts` falhou com `Cannot find module '../service/installed.ts'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/update-installed.test.ts shared/tests/service-api-update.test.ts shared/tests/tui-service-update.test.ts web/tests/update-notice.test.tsx` → 13 pass, 0 fail; `bunx tsc --noEmit` e `bunx tsc --noEmit -p web` sem erro | Regressão 2026-12-06: `bun test` completo 1165 pass, 9 skip, 1 fail (fora desta spec: `unsplash.com` das fotos da spec 0037 em `web-build.test.ts`); ensaio real com dois binários (T020) |
| US-002, FR-003, FR-004, NFR-002, AC-007 | AC-007 na seção 6 | caso em shared/tests/service-api-update.test.ts com marcador `SPECSFY: SPEC-0038 AC-007` | 2026-12-06: `bun test shared/tests/service-api-update.test.ts` falhou com `Cannot find module '../service/installed'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/update-installed.test.ts shared/tests/service-api-update.test.ts shared/tests/tui-service-update.test.ts web/tests/update-notice.test.tsx` → 13 pass, 0 fail; `bunx tsc --noEmit` e `bunx tsc --noEmit -p web` sem erro | Regressão 2026-12-06: `bun test` completo 1165 pass, 9 skip, 1 fail (fora desta spec: `unsplash.com` das fotos da spec 0037 em `web-build.test.ts`); ensaio real com dois binários (T020) |
| US-002, FR-003, NFR-002, AC-008 | AC-008 na seção 6 | caso em shared/tests/service-api-update.test.ts com marcador `SPECSFY: SPEC-0038 AC-008` | 2026-12-06: `bun test shared/tests/service-api-update.test.ts` falhou com `Cannot find module '../service/installed'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/update-installed.test.ts shared/tests/service-api-update.test.ts shared/tests/tui-service-update.test.ts web/tests/update-notice.test.tsx` → 13 pass, 0 fail; `bunx tsc --noEmit` e `bunx tsc --noEmit -p web` sem erro | Regressão 2026-12-06: `bun test` completo 1165 pass, 9 skip, 1 fail (fora desta spec: `unsplash.com` das fotos da spec 0037 em `web-build.test.ts`); ensaio real com dois binários (T020) |
| US-002, FR-002, FR-004, NFR-001, AC-009 | AC-009 na seção 6 | caso em web/tests/update-notice.test.tsx com marcador `SPECSFY: SPEC-0038 AC-009` | 2026-12-06: `bun test web/tests/update-notice.test.tsx` falhou com `Cannot find module '../src/lib/update.ts'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/update-installed.test.ts shared/tests/service-api-update.test.ts shared/tests/tui-service-update.test.ts web/tests/update-notice.test.tsx` → 13 pass, 0 fail; `bunx tsc --noEmit` e `bunx tsc --noEmit -p web` sem erro | Regressão 2026-12-06: `bun test` completo 1165 pass, 9 skip, 1 fail (fora desta spec: `unsplash.com` das fotos da spec 0037 em `web-build.test.ts`); ensaio real com dois binários (T020) |
| US-002, FR-004, AC-010 | AC-010 na seção 6 | caso em shared/tests/tui-service-update.test.ts com marcador `SPECSFY: SPEC-0038 AC-010` | 2026-12-06: `bun test shared/tests/tui-service-update.test.ts` falhou com `Cannot find module '../service/installed.ts'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/update-installed.test.ts shared/tests/service-api-update.test.ts shared/tests/tui-service-update.test.ts web/tests/update-notice.test.tsx` → 13 pass, 0 fail; `bunx tsc --noEmit` e `bunx tsc --noEmit -p web` sem erro | Regressão 2026-12-06: `bun test` completo 1165 pass, 9 skip, 1 fail (fora desta spec: `unsplash.com` das fotos da spec 0037 em `web-build.test.ts`); ensaio real com dois binários (T020) |
| US-003, FR-005, NFR-001, AC-011 | AC-011 na seção 6 | caso em web/tests/update-notice.test.tsx com marcador `SPECSFY: SPEC-0038 AC-011` | 2026-12-06: `bun test web/tests/update-notice.test.tsx` falhou com `Cannot find module '../src/lib/update.ts'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/update-installed.test.ts shared/tests/service-api-update.test.ts shared/tests/tui-service-update.test.ts web/tests/update-notice.test.tsx` → 13 pass, 0 fail; `bunx tsc --noEmit` e `bunx tsc --noEmit -p web` sem erro | Regressão 2026-12-06: `bun test` completo 1165 pass, 9 skip, 1 fail (fora desta spec: `unsplash.com` das fotos da spec 0037 em `web-build.test.ts`); ensaio real com dois binários (T020) |
| US-003, FR-005, NFR-003, AC-012 | AC-012 na seção 6 | caso em web/tests/update-notice.test.tsx com marcador `SPECSFY: SPEC-0038 AC-012` | 2026-12-06: `bun test web/tests/update-notice.test.tsx` falhou com `Cannot find module '../src/lib/update.ts'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/update-installed.test.ts shared/tests/service-api-update.test.ts shared/tests/tui-service-update.test.ts web/tests/update-notice.test.tsx` → 13 pass, 0 fail; `bunx tsc --noEmit` e `bunx tsc --noEmit -p web` sem erro | Regressão 2026-12-06: `bun test` completo 1165 pass, 9 skip, 1 fail (fora desta spec: `unsplash.com` das fotos da spec 0037 em `web-build.test.ts`); ensaio real com dois binários (T020) |
| US-003, FR-005, NFR-001, AC-013 | AC-013 na seção 6 | caso em web/tests/update-notice.test.tsx com marcador `SPECSFY: SPEC-0038 AC-013` | 2026-12-06: `bun test web/tests/update-notice.test.tsx` falhou com `Cannot find module '../src/lib/update.ts'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/update-installed.test.ts shared/tests/service-api-update.test.ts shared/tests/tui-service-update.test.ts web/tests/update-notice.test.tsx` → 13 pass, 0 fail; `bunx tsc --noEmit` e `bunx tsc --noEmit -p web` sem erro | Regressão 2026-12-06: `bun test` completo 1165 pass, 9 skip, 1 fail (fora desta spec: `unsplash.com` das fotos da spec 0037 em `web-build.test.ts`); ensaio real com dois binários (T020) |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Integração | shared/tests/service-api-update.test.ts | Passed: `bun test` dos quatro arquivos da spec em 2026-12-06, 13 pass, 0 fail |
| FR-001 | AC-002 | Integração | shared/tests/service-api-update.test.ts | Passed: `bun test` dos quatro arquivos da spec em 2026-12-06, 13 pass, 0 fail |
| FR-001 | AC-003 | Componente | web/tests/update-notice.test.tsx | Passed: `bun test` dos quatro arquivos da spec em 2026-12-06, 13 pass, 0 fail |
| FR-002 | AC-003 | Componente | web/tests/update-notice.test.tsx | Passed: `bun test` dos quatro arquivos da spec em 2026-12-06, 13 pass, 0 fail |
| FR-002 | AC-004 | Componente | web/tests/update-notice.test.tsx | Passed: `bun test` dos quatro arquivos da spec em 2026-12-06, 13 pass, 0 fail |
| FR-002 | AC-005 | Componente | web/tests/update-notice.test.tsx | Passed: `bun test` dos quatro arquivos da spec em 2026-12-06, 13 pass, 0 fail |
| FR-002 | AC-009 | Componente | web/tests/update-notice.test.tsx | Passed: `bun test` dos quatro arquivos da spec em 2026-12-06, 13 pass, 0 fail |
| FR-003 | AC-006 | Unidade | shared/tests/update-installed.test.ts | Passed: `bun test` dos quatro arquivos da spec em 2026-12-06, 13 pass, 0 fail |
| FR-003 | AC-007 | Integração | shared/tests/service-api-update.test.ts | Passed: `bun test` dos quatro arquivos da spec em 2026-12-06, 13 pass, 0 fail |
| FR-003 | AC-008 | Integração | shared/tests/service-api-update.test.ts | Passed: `bun test` dos quatro arquivos da spec em 2026-12-06, 13 pass, 0 fail |
| FR-004 | AC-007 | Integração | shared/tests/service-api-update.test.ts | Passed: `bun test` dos quatro arquivos da spec em 2026-12-06, 13 pass, 0 fail |
| FR-004 | AC-009 | Componente | web/tests/update-notice.test.tsx | Passed: `bun test` dos quatro arquivos da spec em 2026-12-06, 13 pass, 0 fail |
| FR-004 | AC-010 | Integração | shared/tests/tui-service-update.test.ts | Passed: `bun test` dos quatro arquivos da spec em 2026-12-06, 13 pass, 0 fail |
| FR-005 | AC-011 | Componente | web/tests/update-notice.test.tsx | Passed: `bun test` dos quatro arquivos da spec em 2026-12-06, 13 pass, 0 fail |
| FR-005 | AC-012 | Componente | web/tests/update-notice.test.tsx | Passed: `bun test` dos quatro arquivos da spec em 2026-12-06, 13 pass, 0 fail |
| FR-005 | AC-013 | Componente | web/tests/update-notice.test.tsx | Passed: `bun test` dos quatro arquivos da spec em 2026-12-06, 13 pass, 0 fail |
| NFR-001 | AC-003 | Componente | web/tests/update-notice.test.tsx | Passed: `bun test` dos quatro arquivos da spec em 2026-12-06, 13 pass, 0 fail |
| NFR-001 | AC-009 | Componente | web/tests/update-notice.test.tsx | Passed: `bun test` dos quatro arquivos da spec em 2026-12-06, 13 pass, 0 fail |
| NFR-001 | AC-011 | Componente | web/tests/update-notice.test.tsx | Passed: `bun test` dos quatro arquivos da spec em 2026-12-06, 13 pass, 0 fail |
| NFR-001 | AC-013 | Componente | web/tests/update-notice.test.tsx | Passed: `bun test` dos quatro arquivos da spec em 2026-12-06, 13 pass, 0 fail |
| NFR-002 | AC-006 | Unidade | shared/tests/update-installed.test.ts | Passed: `bun test` dos quatro arquivos da spec em 2026-12-06, 13 pass, 0 fail |
| NFR-002 | AC-007 | Integração | shared/tests/service-api-update.test.ts | Passed: `bun test` dos quatro arquivos da spec em 2026-12-06, 13 pass, 0 fail |
| NFR-002 | AC-008 | Integração | shared/tests/service-api-update.test.ts | Passed: `bun test` dos quatro arquivos da spec em 2026-12-06, 13 pass, 0 fail |
| NFR-003 | AC-001 | Integração | shared/tests/service-api-update.test.ts | Passed: `bun test` dos quatro arquivos da spec em 2026-12-06, 13 pass, 0 fail |
| NFR-003 | AC-002 | Integração | shared/tests/service-api-update.test.ts | Passed: `bun test` dos quatro arquivos da spec em 2026-12-06, 13 pass, 0 fail |
| NFR-003 | AC-005 | Componente | web/tests/update-notice.test.tsx | Passed: `bun test` dos quatro arquivos da spec em 2026-12-06, 13 pass, 0 fail |
| NFR-003 | AC-012 | Componente | web/tests/update-notice.test.tsx | Passed: `bun test` dos quatro arquivos da spec em 2026-12-06, 13 pass, 0 fail |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (READY) em 2026-12-06
- **Comando**: `$SPECSFY gate spec 0038 --allow-draft --project .` e, depois da transição, `$SPECSFY gate spec 0038 --project .`
- **Achados**: estrutura sem erro nem aviso (US 3, FR 5, NFR 3, AC 13, DEC 5); cada US, FR e NFR com ao menos três AC em `**Cobre**`; nenhum `BLOCKER`. Revisão pelas lentes PROD, ARCH e SEC de `references/review-lenses.md`: sem segredo novo, a sonda roda o próprio executável sem shell e com tempo limite, e o único dado novo exposto é a versão em disco, já pública no manifesto.
- **FIND-ARCH-001** [P3] [Accepted] `service status --json` não ganha `update.installed` nesta spec — Refs: FR-004, US-002 — Evidence: shared/commands/service.ts:230 — Effect: o CLI não informa o reinício pendente — Suggestion: pendência para depois da spec 0039, dona do arquivo (seção 16).

#### Gate do Ato II — Plano

- **Resultado**: Passed em 2026-12-06.
- **Comando**: `$SPECSFY gate tasks 0038 --allow-draft --project .` → sem erros nem avisos (21 tarefas, 13 `[TEST] [TDD]`, 24 de 24 IDs cobertos).
- **Achados**: T001 a T013 concluídas com RED observado em 2026-12-06: os quatro arquivos (`shared/tests/update-installed.test.ts`, `shared/tests/service-api-update.test.ts`, `shared/tests/tui-service-update.test.ts`, `web/tests/update-notice.test.tsx`) falharam por módulo ausente (`../service/installed` e `../src/lib/update.ts`), sem erro de sintaxe nem de fixture. Os testes do servidor usam `SETUPVIBE_HOME` temporário; nenhum banco de desenvolvimento é tocado.

#### Gate do Ato III — Entrega

- **Resultado**: Passed em 2026-12-06.
- **Comandos**: `$SPECSFY gate spec 0038`, `gate tasks 0038`,
  `gate trace 0038`, `gate acceptance 0038`, `gate findings 0038`,
  `gate evidence 0038 --delivery` e `verify --spec 0038`, todos com
  `--project .`.
- **Achados**:
  - Testes da spec: `bun test shared/tests/update-installed.test.ts shared/tests/service-api-update.test.ts shared/tests/tui-service-update.test.ts web/tests/update-notice.test.tsx` → 13 pass, 0 fail.
  - `bunx tsc --noEmit` e `bunx tsc --noEmit -p web` sem erro.
  - Regressão `bun test` em 2026-12-06: 1165 pass, 9 skip, 1 fail em 126 arquivos. A falha (`web-build.test.ts` AC-018, host `unsplash.com` no bundle) vem das fotos das telas de entrada da spec 0037, em andamento no mesmo worktree. Em rodadas por arquivo, `tui-service.test.ts` (AC-020 esperando `reset-password`) e `secrets.test.tsx` também falharam pelas mudanças em curso das specs 0039 e 0037; nenhuma toca arquivo desta spec.
  - `bun run docs:coverage`: os únicos itens faltando são do `service reset-pin` da spec 0039; nada desta spec falta. `markdownlint-cli2` sem problemas nos 16 manuais alterados e no ViewSpec.
  - Ensaio real (T020) em `~/.cache/sv-0038/`, porta 7538: binários 2.0.0-dev.900 e 2.0.0-dev.901 compilados de cópias do worktree. Depois da troca por rename, a sonda leu 901 em até 30 s e `GET /api/v1/system` trouxe `installed: { version: "2.0.0-dev.901", restartRequired: true, restartMode: "manual" }`; a faixa de reinício apareceu com o command. Com o serviço reiniciado no 901, as abas abertas mostraram "A interface foi atualizada para 2.0.0-dev.901" com Recarregar; depois do clique, nenhuma faixa. Capturas em 390 e 1440 px em `~/.cache/sv-0038/shots/`. Serviço parado pelo PID e porta livre.
- **Exceções registradas nesta execução**:
  - Não rodados por ordem do brief: `$SPECSFY install`, `update`, `migrate`, `changelog`, `release` e `docs build`.
  - `service status --json` sem `update.installed` (FIND-ARCH-001): pendência para depois da spec 0039.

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

Um caso por AC, em quatro arquivos de teste disjuntos.

- [x] T001 [TEST] [TDD] [US-001] Derivar do AC-001 o caso `GET /api/v1/system traz a versão publicada, o changelog e o instalador` em shared/tests/service-api-update.test.ts — Refs: AC-001, US-001, FR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-001 na seção 6 e confirmar US-001, FR-001, NFR-003 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0038 AC-001`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T002 [TEST] [TDD] [US-001] Derivar do AC-002 o caso `sem rede update traz source offline e changelog null` em shared/tests/service-api-update.test.ts — Refs: AC-002, US-001, FR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-002 na seção 6 e confirmar US-001, FR-001, NFR-003 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0038 AC-002`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T003 [TEST] [TDD] [US-001] Derivar do AC-003 o caso `a faixa da versão publicada mostra o changelog e o command` em web/tests/update-notice.test.tsx — Refs: AC-003, US-001, FR-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-003 na seção 6 e confirmar US-001, FR-001, FR-002, NFR-001 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0038 AC-003`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T004 [TEST] [TDD] [US-001] Derivar do AC-004 o caso `descartar a faixa guarda a versão e ela volta com outra` em web/tests/update-notice.test.tsx — Refs: AC-004, US-001, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-004 na seção 6 e confirmar US-001, FR-002 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0038 AC-004`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T005 [TEST] [TDD] [US-001] Derivar do AC-005 o caso `nenhuma faixa sem rede nem antes do login` em web/tests/update-notice.test.tsx — Refs: AC-005, US-001, FR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-005 na seção 6 e confirmar US-001, FR-002, NFR-003 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0038 AC-005`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T006 [TEST] [TDD] [US-002] Derivar do AC-006 o caso `a sonda roda --version só quando o arquivo muda` em shared/tests/update-installed.test.ts — Refs: AC-006, US-002, FR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-006 na seção 6 e confirmar US-002, FR-003, NFR-002 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0038 AC-006`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T007 [TEST] [TDD] [US-002] Derivar do AC-007 o caso `update.installed pede reinício com o command certo` em shared/tests/service-api-update.test.ts — Refs: AC-007, US-002, FR-003, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-007 na seção 6 e confirmar US-002, FR-003, FR-004, NFR-002 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0038 AC-007`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T008 [TEST] [TDD] [US-002] Derivar do AC-008 o caso `GET /api/v1/system não chama a sonda` em shared/tests/service-api-update.test.ts — Refs: AC-008, US-002, FR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-008 na seção 6 e confirmar US-002, FR-003, NFR-002 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0038 AC-008`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T009 [TEST] [TDD] [US-002] Derivar do AC-009 o caso `a faixa de reinício tem prioridade e mostra o command` em web/tests/update-notice.test.tsx — Refs: AC-009, US-002, FR-002, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-009 na seção 6 e confirmar US-002, FR-002, FR-004, NFR-001 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0038 AC-009`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T010 [TEST] [TDD] [US-002] Derivar do AC-010 o caso `o módulo Serviço mostra o aviso de reinício` em shared/tests/tui-service-update.test.ts — Refs: AC-010, US-002, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-010 na seção 6 e confirmar US-002, FR-004 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0038 AC-010`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T011 [TEST] [TDD] [US-003] Derivar do AC-011 o caso `a volta do WebSocket com outra versão pede Recarregar` em web/tests/update-notice.test.tsx — Refs: AC-011, US-003, FR-005, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-011 na seção 6 e confirmar US-003, FR-005, NFR-001 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0038 AC-011`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T012 [TEST] [TDD] [US-003] Derivar do AC-012 o caso `a releitura com a mesma versão não mostra faixa` em web/tests/update-notice.test.tsx — Refs: AC-012, US-003, FR-005, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-012 na seção 6 e confirmar US-003, FR-005, NFR-003 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0038 AC-012`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T013 [TEST] [TDD] [US-003] Derivar do AC-013 o caso `a faixa é acessível e não anima altura` em web/tests/update-notice.test.tsx — Refs: AC-013, US-003, FR-005, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-013 na seção 6 e confirmar US-003, FR-005, NFR-001 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0038 AC-013`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

#### Fase 2 — US-001 e US-002 Servidor (P1)

**Objetivo**: a API conta a versão publicada, a versão em disco e o reinício.
**Teste independente**: `bun test shared/tests/update-installed.test.ts shared/tests/service-api-update.test.ts`.

- [x] T014 [CODE] [US-002] Implementar a sonda, o command de reinício e o registro do serviço em shared/state/update.ts e shared/service/installed.ts — Refs: US-002, FR-003, FR-004, NFR-002, AC-006, AC-007, AC-008 — Depends: T006, T007, T008
  - [x] **PREP**: Confirmar o RED das tarefas predecessoras.
  - [x] **EXECUTE**: Implementar a menor mudança.
  - [x] **VERIFY**: Executar `bun test shared/tests/update-installed.test.ts`.
  - [x] **VISUAL**: Não aplicável: código do serviço sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN e arquivos alterados.
  - [x] **IMPROVE**: Aplicar melhoria ou justificar nenhuma.
  <!-- specsfy:evidence {"task":"T014","refs":["US-002","FR-003","FR-004","NFR-002","AC-006","AC-007","AC-008"],"files":["shared/state/update.ts","shared/service/installed.ts"],"commands":[{"run":"bun test shared/tests/update-installed.test.ts","exit":0}]} -->

- [x] T015 [CODE] [US-001] Implementar os campos novos de update e o timer da sonda em shared/service/api/routes/system.ts e shared/service/api/routes.ts — Refs: US-001, US-002, FR-001, FR-003, FR-004, NFR-002, NFR-003, AC-001, AC-002, AC-007, AC-008 — Depends: T001, T002, T007, T008, T014
  - [x] **PREP**: Confirmar o RED das tarefas predecessoras.
  - [x] **EXECUTE**: Implementar a menor mudança.
  - [x] **VERIFY**: Executar `bun test shared/tests/service-api-update.test.ts shared/tests/service-api-read.test.ts shared/tests/service-api-openapi.test.ts`.
  - [x] **VISUAL**: Não aplicável: rota sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN e arquivos alterados.
  - [x] **IMPROVE**: Aplicar melhoria ou justificar nenhuma.
  <!-- specsfy:evidence {"task":"T015","refs":["US-001","US-002","FR-001","FR-003","FR-004","NFR-002","NFR-003","AC-001","AC-002","AC-007","AC-008"],"files":["shared/service/api/routes/system.ts","shared/service/api/routes.ts"],"commands":[{"run":"bun test shared/tests/service-api-update.test.ts shared/tests/service-api-read.test.ts shared/tests/service-api-openapi.test.ts shared/tests/service-api-parity.test.ts shared/tests/service-mcp-tools.test.ts","exit":0}]} -->

#### Fase 3 — US-002 TUI (P1)

**Objetivo**: o módulo Serviço mostra o aviso de reinício.
**Teste independente**: `bun test shared/tests/tui-service-update.test.ts`.

- [x] T016 [CODE] [US-002] Implementar o aviso de reinício no módulo Serviço e os textos upd.* em shared/tui/service.ts e shared/tui/i18n.ts — Refs: US-002, FR-004, AC-007, AC-009, AC-010 — Depends: T007, T009, T010, T014
  - [x] **PREP**: Confirmar o RED das tarefas predecessoras.
  - [x] **EXECUTE**: Implementar a menor mudança.
  - [x] **VERIFY**: Executar `bun test shared/tests/tui-service-update.test.ts shared/tests/tui-service.test.ts`.
  - [x] **VISUAL**: Conferir no quadro capturado bordas, espaçamentos, margens, padding e tipografia do painel do serviço: alinhamento do rótulo, recuo e quebra do command.
  - [x] **EVIDENCE**: Registrar GREEN e arquivos alterados.
  - [x] **IMPROVE**: Aplicar melhoria ou justificar nenhuma.
  <!-- specsfy:evidence {"task":"T016","refs":["US-002","FR-004","AC-007","AC-009","AC-010"],"files":["shared/tui/service.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test shared/tests/tui-service-update.test.ts","exit":0}]} -->

#### Fase de interface

- [x] T017 [CODE] [US-001] Implementar a faixa dos três estados com descarte, releitura e Recarregar em web/src/components/update/UpdateBanner.tsx, web/src/lib/update.ts, web/src/lib/types.ts, web/src/app/state.tsx e web/src/components/shell/AppShell.tsx — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-004, FR-005, NFR-001, NFR-003, AC-003, AC-004, AC-005, AC-009, AC-011, AC-012, AC-013 — Depends: T003, T004, T005, T009, T011, T012, T013, T015, T016
  - [x] **PREP**: Confirmar o RED das tarefas predecessoras.
  - [x] **EXECUTE**: Implementar a menor mudança.
  - [x] **VERIFY**: Executar `bun test web/tests/update-notice.test.tsx web/tests/shell.test.tsx` e exercitar teclado, foco, descarte, cópia e Recarregar.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia da faixa nos três estados, em 390 e 1440 px, claro e escuro.
  - [x] **EVIDENCE**: Registrar GREEN e arquivos alterados.
  - [x] **IMPROVE**: Aplicar melhoria ou justificar nenhuma.
  <!-- specsfy:evidence {"task":"T017","refs":["US-001","US-002","US-003","FR-001","FR-002","FR-004","FR-005","NFR-001","NFR-003","AC-003","AC-004","AC-005","AC-009","AC-011","AC-012","AC-013"],"files":["web/src/components/update/UpdateBanner.tsx","web/src/lib/update.ts","web/src/lib/types.ts","web/src/app/state.tsx","web/src/components/shell/AppShell.tsx","web/tests/harness.tsx"],"commands":[{"run":"bun test web/tests/update-notice.test.tsx web/tests/shell.test.tsx","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->

- [x] T018 [DOC] [US-001] Escrever o ViewSpec da faixa em viewspec/0016-web-update-notice/VIEWSPEC.md — Refs: US-001, US-002, US-003, FR-002, FR-004, FR-005, NFR-001 — Depends: none
  - [x] **PREP**: Ler um ViewSpec existente da web.
  - [x] **EXECUTE**: Escrever objetivo, conteúdo, estrutura, estados, responsivo, movimento e acessibilidade.
  - [x] **VERIFY**: Conferir o vínculo da seção 10.
  - [x] **VISUAL**: Não aplicável: documento.
  - [x] **EVIDENCE**: Registrar o caminho.
  - [x] **IMPROVE**: Registrar melhoria ou nenhuma.

#### Fase final — Documentação, ensaio e qualidade

- [x] T019 [DOC] Atualizar os manuais da TUI e da configuração em remote/docs, linux/docs, omarchy/docs e server/docs, pt-BR e en — Refs: FR-001, FR-002, FR-003, FR-004, FR-005 — Depends: T015, T016, T017
  - [x] **PREP**: Ler a skill `setupvibe-docs` e os trechos do serviço.
  - [x] **EXECUTE**: Descrever a faixa, o aviso da TUI e o arquivo `service-runtime.json`.
  - [x] **VERIFY**: Executar `bun run docs:coverage`.
  - [x] **VISUAL**: Não aplicável: documentação.
  - [x] **EVIDENCE**: Registrar comando e resultado.
  - [x] **IMPROVE**: Registrar melhoria ou nenhuma.

- [x] T020 [TEST] Ensaiar os estados 2 e 3 com dois binários num diretório de teste, capturar a web e registrar em specs/defined/0038-web-update-notice/spec.md — Refs: FR-003, FR-004, FR-005, NFR-001, AC-007, AC-009, AC-011 — Depends: T015, T017
  - [x] **PREP**: Montar HOME e TMPDIR em `~/.cache/sv-0038/`, porta acima de 7500.
  - [x] **EXECUTE**: Subir o serviço com um binário, trocar o executável pelo outro, ler a API e capturar a web.
  - [x] **VERIFY**: Ver `restartRequired` na API e as faixas de reinício e de recarga.
  - [x] **VISUAL**: Conferir nas capturas em 390 e 1440 px bordas, espaçamentos, margens, padding e tipografia da faixa.
  - [x] **EVIDENCE**: Registrar comandos, saídas e capturas no relatório.
  - [x] **IMPROVE**: Parar tudo pelo PID e registrar aprendizado.

- [x] T021 [TEST] Executar regressão, tipos e rastreabilidade em web/tests/update-notice.test.tsx e shared/tests/service-api-update.test.ts — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, NFR-003 — Depends: T014, T015, T016, T017, T018, T019, T020
  - [x] **PREP**: Identificar suites, checks e gates.
  - [x] **EXECUTE**: Executar `bunx tsc --noEmit`, `bunx tsc --noEmit -p web`, `bun test` e os gates.
  - [x] **VERIFY**: Confirmar ausência de gaps.
  - [x] **VISUAL**: Repassar nas capturas de T020 bordas, espaçamentos, margens, padding e tipografia.
  - [x] **EVIDENCE**: Registrar contagens e comandos finais.
  - [x] **IMPROVE**: Registrar retrospectiva do processo.

### 15. Ordem de execução

- Caminho crítico: T001 a T013 → T014 → T015 → T016 → T017 → T019 → T020 → T021.
- Tarefas paralelas: T001 a T013 entre si (quatro arquivos de teste); T018 a qualquer momento.
- Estratégia de MVP: US-001 (T001 a T005, T015, T017) entrega a faixa da versão publicada.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Spec 0031 (API) e 0033 (casca da web).
- Spec 0039 (autenticação por PIN), em paralelo, dona de
  `shared/commands/service.ts` e `shared/service/auth/`.

#### Riscos

- `service status --json` sem o campo `installed` → pendência para depois
  da spec 0039: acrescentar `update.installed` à saída com a mesma função
  `installedState` e documentar no `cli.md` das quatro edições. Enquanto
  isso, a TUI lê o `service-runtime.json` direto.
- Serviço rodando como outro usuário (root na `server`, TUI como usuário
  comum) → a TUI lê o `service-runtime.json` do próprio HOME e não acha o
  registro: sem aviso, nunca aviso falso.
- `--version` lento num disco ruim → tempo limite de 3 s e `installed: null`.

#### Suposições

- O executável do serviço é o mesmo caminho que o instalador substitui.

### 17. Decisões

- **DEC-001**: O command da faixa da versão publicada é o instalador do
  README, porque não existe `self update` (R-002).
- **DEC-002**: A sonda guarda inode, tamanho e mtime e só cria processo
  quando um deles muda; o instalador troca o arquivo por rename, o que muda
  o inode.
- **DEC-003**: A web relê `/system` na volta do WebSocket e a cada 120 s em
  vez de um tópico novo no tempo real: a releitura já cobre o reinício (o
  socket cai) e a sonda do disco, sem mudar o hub.
- **DEC-004**: A TUI lê `service-runtime.json` em vez de `service status
  --json`, que pertence à spec 0039 nesta rodada.
- **DEC-005**: A faixa fica no topo do `main`, não entre a barra superior e
  a grade, para não empurrar a barra lateral fixa.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.
