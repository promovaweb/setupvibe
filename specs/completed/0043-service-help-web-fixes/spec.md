# Especificação integrada: correções do serviço, da ajuda e da web

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0043 |
| Slug | 0043-service-help-web-fixes |
| Status | Complete |
| Effort | 6 |
| Effort updated at | 2026-12-07 |
| Effort rationale | Oito correções pequenas e independentes achadas ao documentar o serviço, espalhadas por CLI, serviço, API, TUI, web e manuais: endereço em uso no lock, exemplos da ajuda, PIN, crases das descrições, canal do aviso de versão, campo access em /modules, config antiga e um teste de atalho instável. Cada uma é local, mas todas pedem paridade, manuais e capturas no mesmo trabalho. |
| ClickUp Task |  |
| Milestones |  |
| Especialistas | interface (ui), ui-components (components) |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim, Configurações e a tela do item do inventário na web, a tela Serviço e o Inventário da TUI |
| Atualizada em | 2026-12-07 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Ao documentar o serviço (spec 0035), a revisão achou oito defeitos. O Luiz
pediu em 07/12/2026: "corrija tudo" (captura
`specs/inbox/processed/2026-12-07-184419-correcoes-servico-ajuda-web.md`).

1. Com o serviço numa porta escolhida por `--port`, `service status`, `service url` e `service mcp-url --rotate` mostravam a porta das configurações.
2. Os exemplos da ajuda repetiam a edição (`setupvibe linux server service status`).
3. A web chamava de senha a credencial do serviço, que é um PIN de 6 dígitos.
4. As descrições do inventário mostravam crases cruas em volta dos comandos.
5. `system.update.latest` apontava 2.0.0-dev.34, mais velha que a instalada, porque o aviso consultava sempre o canal `stable`.
6. `GET /api/v1/modules` listava a rota do módulo Serviço, que a chave da API não lê, sem dizer isso.
7. Um `config.json` com `edition: "desktop"`, de antes da spec 0026, gerava aviso a cada command.
8. O caso AC-008 de `web/tests/shell.test.tsx` falhava de vez em quando, sob carga.

#### Resultado desejado

- Cada saída mostra o dado real, diz de onde ele vem quando não é o real e vale igual no CLI, na TUI, na web e nos manuais.
- A suíte falha só por defeito, sem timeout maior.

#### Métricas de sucesso

- 24 cenários AC verdes, com marcador `SPECSFY: SPEC-0043` em cada caso.
- `bun run validate` com 0 falhas três vezes seguidas e `bun run docs:coverage` em 100%.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: De onde `status` e `url` tiravam o endereço? → de `serviceAddress()` (`shared/service/server.ts`), que lê só as chaves; o `service.lock` guardava só o PID.
- **R-002**: Por que os exemplos repetiam a edição? → os exemplos do código trazem a edição fixa (`setupvibe server ...`) e `qualifyExample` (`shared/core/app/manifest.ts`) só acrescentava a edição do command na frente.
- **R-003**: Onde aparece senha para o PIN? → `settings.sub` e 14 chaves mortas por idioma em `web/src/i18n/web-messages.ts`, funções mortas em `web/src/lib/validate.ts`, o componente `web/src/features/auth/PasswordInput.tsx` sem consumidor e o índice de `troubleshooting.md` das edições Linux, Server e Omarchy.
- **R-004**: Quantas descrições têm crases? → 18 em `linux/inventory.json`, 4 em `server/inventory.json` e 4 em `omarchy/inventory.json`; a web as mostra em `PageHeader` e `ItemDetail`, a TUI em `shared/tui/screens.ts` (linha da lista, detalhe e tela do item).
- **R-005**: Por que a versão velha? → o serviço, o command `system`, a Home da TUI e o startup fixavam o canal `stable`, e `version.json` tem `stable` em 2.0.0-dev.34.
- **R-006**: Por que listar uma rota que a chave não lê? → a paridade da spec 0031 (AC-025) exige todos os módulos em `/modules`; a rota do Serviço é `/api/v1/settings`, só com sessão.
- **R-007**: A spec 0026 decidiu sobre `config.json`? → não: decidiu só que `desktop` em `edition.json` vale como sem edição salva.
- **R-008**: Por que o AC-008 do shell falhava? → `AppShell` registrava o ouvinte de teclas num `useEffect` com `[items, navigate, path]`; o efeito passivo roda depois do commit, e uma tecla no intervalo caía no ouvinte antigo. Um disparo no callback do `MutationObserver` reproduz a falha sempre.

#### Fontes e contexto consultados

- Captura da inbox citada no problema e brief do orquestrador de 07/12/2026.
- Specs 0026, 0031, 0033, 0035, 0038, 0039 e 0042; `INTERFACE.md`, `AGENTS.md` e `V2.md`.

#### Documentação consultada

- Skill `setupvibe-docs` (camadas da documentação e cobertura).

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo: as fontes são o código citado em R-001 a R-008.

#### Dúvidas respondidas

- Esconder ou marcar o módulo Serviço em `/modules`? → marcar com `access` (DEC-002).
- Mudar o canal do `upgrade`? → não: só o aviso muda (DEC-003).

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Serviço e commands: `shared/service/server.ts`, `shared/commands/service.ts`, `shared/commands/service-mcp-url.ts`, `shared/commands/system.ts`, `shared/startup.ts`, `shared/state/update.ts`, `shared/state/store.ts`, `shared/core/app/manifest.ts`.
- API: `shared/service/api/routes/modules.ts`, `shared/service/api/routes/system.ts`, `shared/service/api/routes.ts`.
- TUI: `shared/tui/service.ts`, `shared/tui/home.ts`, `shared/tui/screens.ts`, `shared/tui/style.ts`, `shared/tui/i18n.ts`.
- Web: `web/src/components/ui/inline-code.tsx` (novo), `PageHeader`, `AppShell`, `ItemDetail`, `SetupForm`, `web-messages.ts`, `validate.ts`, `types.ts`; remoção de `PasswordInput.tsx`.
- Testes novos citados na seção 12, o quadro `shared/tests/tui-frames/inventory-100x30.txt` e o ajuste de `shared/tests/service-mcp-token.test.ts`.
- Documentação: manuais das edições, `docs/comandos.md`, `docs/en/commands.md`, capítulo 12 do guia do usuário, `INTERFACE.md`, capturas `docs/images/web/configuracoes.png` e `inventario-item.png` e as capturas da TUI regeneradas.

#### Fora de escopo

- `CHANGELOG.md`, `package.json`, `version.json` e `ebook/` (release do orquestrador).
- Canal do `upgrade` e textos das descrições do inventário (as crases continuam na fonte).
- Mostrar os endereços do serviço na web: lacuna antiga de paridade, anotada na DEC-005.

#### Atores

- **Administrador da máquina**: sobe o serviço, abre a web e lê o aviso de versão.
- **Integrador da API**: monta um cliente com a chave da API.
- **Mantenedor**: roda a suíte antes de cada release.

### 4. Princípios e restrições do projeto

- **PR-001**: Paridade TUI e web (regra de 06/12/2026).
- **PR-002**: Manuais atualizados no mesmo trabalho, com cobertura de 100%.
- **PR-003**: Nada toca o serviço real da porta 7373 nem o `~/.setupvibe` real; os testes usam pastas temporárias.
- **PR-004**: Nenhum timeout aumentado para esconder corrida.

### 5. Histórias de usuário

#### US-001 — Ver o endereço, a versão e os módulos reais (P1)

Como administrador da máquina, quero que o serviço, o aviso de versão e a lista de módulos digam o que de fato está rodando e o que a minha chave lê, para não abrir endereço errado, não baixar versão velha e não chamar rota que recusa.

**Por que P1**: quem abre o serviço numa porta escolhida, lê o aviso de versão ou monta um cliente da API precisa de dados que batem com o que roda.
**Teste independente**: `bun test shared/tests/service-address-in-use.test.ts shared/tests/tui-service-address.test.ts shared/tests/update-channel.test.ts shared/tests/service-api-modules-access.test.ts`.
**Requisitos**: FR-001, FR-005, FR-006

#### US-002 — Ler ajuda, textos e descrições corretos (P1)

Como pessoa que usa a SetupVibe pela ajuda, pela web e pela TUI, quero exemplos que rodam, a credencial chamada pelo nome certo e comandos destacados nas descrições, para copiar e entender sem tropeçar.

**Por que P1**: a ajuda, o nome da credencial e as descrições do inventário são o primeiro texto que a pessoa lê, e hoje três deles estão errados.
**Teste independente**: `bun test shared/tests/help-examples-edition.test.ts web/tests/pin-wording.test.tsx web/tests/modules/inline-code.test.tsx shared/tests/tui-inline-code.test.ts`.
**Requisitos**: FR-002, FR-003, FR-004

#### US-003 — Atualizar sem aviso falso e confiar na suíte (P2)

Como quem atualiza de uma versão anterior e como quem mantém o projeto, quero que a config antiga siga funcionando em silêncio e que a suíte falhe só por defeito, para atualizar e publicar sem ruído.

**Por que P2**: uma config antiga não pode gerar aviso a cada command, e um teste que falha por tempo esconde falha de verdade.
**Teste independente**: `bun test shared/tests/config-legacy-desktop.test.ts web/tests/shell-keys.test.tsx`.
**Requisitos**: FR-007, FR-008

### 6. Cenários BDD de aceite

#### AC-001 — Status e url mostram o endereço em uso

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-001
Feature: Endereço do serviço em uso

  Scenario: O serviço subiu numa porta diferente das configurações
    Given service.port 7373 nas configurações
    And um serviço vivo que gravou 0.0.0.0 e 7642 em service.lock
    When a pessoa roda service status e service url
    Then a linha Address mostra 0.0.0.0:7642 (in use) e addressSource vale running
    And as URLs usam a porta 7642, e a tela Serviço da TUI também
```

#### AC-002 — Sem serviço, a saída diz que o endereço vem das configurações

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-002
Feature: Endereço sem serviço em execução

  Scenario: Não há serviço vivo
    Given nenhum lock, ou um lock de processo morto
    When a pessoa roda service status e service url
    Then o endereço é o de service.host e service.port, com addressSource settings
    And a linha Address termina com (settings; the service is not running) e o url termina com a nota das configurações
    And um serviço vivo de versão anterior, com só o PID no lock, recebe o pedido de reinício
    And a tela Serviço da TUI mostra a nota abaixo dos endereços
```

#### AC-003 — Um serviço real grava o endereço e o mcp-url usa a porta dele

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-003
Feature: Lock com o endereço e URL do MCP

  Scenario: Um serviço real sobe em 127.0.0.1 numa porta livre
    Given startService com host 127.0.0.1 e uma porta livre
    When o servidor escuta
    Then service.lock tem o PID, o host e a porta, nessa ordem
    And service mcp-url --rotate devolve http://127.0.0.1:<porta>/mcp/<hash>
```

#### AC-004 — A ajuda do service mostra a edição uma vez

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-004
Feature: Exemplos da ajuda do service

  Scenario: A pessoa lê a ajuda
    Given a edição Linux
    When a pessoa roda setupvibe linux service --help
    Then cada exemplo começa com setupvibe linux uma vez só
    And nenhum exemplo mostra setupvibe linux server
```

#### AC-005 — A árvore inteira, em todas as edições, sem edição repetida

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-005
Feature: Exemplos em toda a árvore

  Scenario: A ajuda e a referência de cada command de cada edição
    Given as sete edições
    When o teste percorre --help e --skill de todos os commands
    Then nenhum exemplo repete a edição nem mostra edição diferente da do command
```

#### AC-006 — QualifyExample troca, acrescenta ou preserva

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-006
Feature: Função que qualifica o exemplo

  Scenario: Exemplos com e sem edição
    Given um exemplo com outra edição, um sem edição e um que não é setupvibe
    When qualifyExample roda com o caminho do command
    Then o primeiro ganha a edição do command no lugar da outra
    And o segundo ganha a edição
    And o terceiro fica igual
```

#### AC-007 — O subtítulo de Configurações diz PIN

**Cobre**: US-002, FR-003, NFR-001

```gherkin
@US-002 @FR-003 @NFR-001 @AC-007
Feature: Subtítulo de Configurações

  Scenario: A pessoa abre Configurações
    Given a web em pt-BR e em en
    When a pessoa abre /settings
    Then o subtítulo diz PIN, acessos, chave da API, URL do MCP e edição padrão
    And em inglês diz PIN, access, API key, MCP URL and default edition
```

#### AC-008 — Nenhuma mensagem da web chama o PIN de senha

**Cobre**: US-002, FR-003

```gherkin
@US-002 @FR-003 @AC-008
Feature: Mensagens da web sem senha para o PIN

  Scenario: O catálogo de mensagens da web
    Given web/src/i18n/web-messages.ts nos dois idiomas
    When o teste procura senha e password
    Then só sobram as chaves de sudo, de contas de usuário e de segredo
    And as chaves mortas da troca de senha não existem mais
```

#### AC-009 — O índice dos manuais leva Wrong PIN à seção do PIN

**Cobre**: US-002, FR-003, NFR-001

```gherkin
@US-002 @FR-003 @NFR-001 @AC-009
Feature: Índice dos manuais de problemas

  Scenario: Os manuais de troubleshooting das edições com serviço
    Given os manuais pt-BR e en das edições Linux, Server e Omarchy
    When a pessoa procura o sintoma Wrong PIN.
    Then a linha do índice aponta para a seção do PIN esquecido ou da entrada travada
```

#### AC-010 — A tela do item mostra o comando em código, sem crases

**Cobre**: US-002, FR-004, NFR-001

```gherkin
@US-002 @FR-004 @NFR-001 @AC-010
Feature: Comando na tela do item

  Scenario: O item sshpass, cuja descrição cita setupvibe ssh copy-id entre crases
    Given o inventário com sshpass
    When a pessoa abre /inventory/sshpass na web ou a tela do item na TUI
    Then a descrição mostra setupvibe ssh copy-id sem crases
    And na web o comando fica em <code>, e na TUI na cor de destaque
```

#### AC-011 — O detalhe lateral mostra os mesmos trechos de código

**Cobre**: US-002, FR-004

```gherkin
@US-002 @FR-004 @AC-011
Feature: Comando no detalhe lateral

  Scenario: A lista da categoria com sshpass
    Given a lista do inventário
    When a pessoa abre o detalhe de sshpass
    Then os trechos entre crases aparecem em <code> e nenhuma crase fica à vista
```

#### AC-012 — O componente e a função tratam texto sem crase e crase sem par

**Cobre**: US-002, FR-004, NFR-001

```gherkin
@US-002 @FR-004 @NFR-001 @AC-012
Feature: Casos-limite das crases

  Scenario: Textos com zero, dois e um acento grave
    Given InlineCode na web e codeChunks na TUI
    When recebem um texto sem crase, um com dois pares e um com crase sem par
    Then o texto sem crase sai igual
    And cada par vira código
    And a crase sem par fica como texto
    And codeChunks mantém a largura de fit quando recebe uma largura
```

#### AC-013 — Uma versão de pré-lançamento sem canal consulta beta

**Cobre**: US-001, FR-005

```gherkin
@US-001 @FR-005 @AC-013
Feature: Canal do aviso numa versão de pré-lançamento

  Scenario: A versão 2.0.0-dev.64 sem canal gravado
    Given config.json sem channel
    When updateChannel recebe 2.0.0-dev.64
    Then o canal é beta
    And o aviso não aponta 2.0.0-dev.34, a última do stable
```

#### AC-014 — O canal gravado vence

**Cobre**: US-001, FR-005

```gherkin
@US-001 @FR-005 @AC-014
Feature: Canal gravado pela pessoa

  Scenario: Um canal gravado em config.json
    Given config set channel stable numa versão de pré-lançamento
    When o aviso consulta a versão nova
    Then o canal é stable e não há atualização disponível
```

#### AC-015 — Uma versão final sem canal consulta stable

**Cobre**: US-001, FR-005

```gherkin
@US-001 @FR-005 @AC-015
Feature: Canal do aviso numa versão final

  Scenario: A versão 2.0.0 sem canal gravado
    Given config.json sem channel
    When updateChannel recebe 2.0.0
    Then o canal é stable
```

#### AC-016 — O módulo Serviço é marcado session

**Cobre**: US-001, FR-006, NFR-001

```gherkin
@US-001 @FR-006 @NFR-001 @AC-016
Feature: Campo access em /modules

  Scenario: A lista de módulos da edição Linux
    Given GET /api/v1/modules
    When a resposta chega
    Then o módulo service tem access session
    And os outros têm access session-or-key
    And todos os módulos continuam na lista
```

#### AC-017 — A chave lê toda rota session-or-key e é recusada na session

**Cobre**: US-001, FR-006

```gherkin
@US-001 @FR-006 @AC-017
Feature: Guarda real com a chave da API

  Scenario: Um serviço com a API ligada e uma chave válida
    Given um serviço real com o guarda de autenticação
    When a chave chama a rota de cada módulo
    Then nenhuma rota session-or-key recusa a credencial
    And a rota session responde 403 session_required
```

#### AC-018 — O OpenAPI declara access

**Cobre**: US-001, FR-006

```gherkin
@US-001 @FR-006 @AC-018
Feature: Contrato OpenAPI do campo

  Scenario: O documento da edição
    Given GET /api/v1/openapi.json
    When o teste lê o schema do módulo
    Then access aparece como enum session-or-key e session, com descrição
```

#### AC-019 — Config antiga com desktop não gera aviso

**Cobre**: US-003, FR-007

```gherkin
@US-003 @FR-007 @AC-019
Feature: Startup com config antiga

  Scenario: config.json com edition desktop
    Given config.json de antes da spec 0026 com edition desktop
    When um command roda
    Then nada é escrito no stderr sobre a edição
```

#### AC-020 — A leitura dá o sucessor e a primeira escrita o grava

**Cobre**: US-003, FR-007

```gherkin
@US-003 @FR-007 @AC-020
Feature: Sucessor de desktop

  Scenario: config.json com edition desktop num Linux
    Given config.json com edition desktop
    When readState lê o arquivo
    Then a edição é linux, a sucessora no Linux
    And a primeira escrita grava linux
```

#### AC-021 — Edition.json com desktop segue a regra da 0026

**Cobre**: US-003, FR-007

```gherkin
@US-003 @FR-007 @AC-021
Feature: edition.json antigo

  Scenario: edition.json com desktop
    Given edition.json com desktop
    When a edição salva é lida
    Then o resultado é sem edição salva
    And o arquivo não é reescrito
```

#### AC-022 — A tecla do módulo pressionada no instante em que o menu aparece abre o módulo

**Cobre**: US-003, FR-008, NFR-002

```gherkin
@US-003 @FR-008 @NFR-002 @AC-022
Feature: Número do módulo logo após o render

  Scenario: O shell acaba de mostrar o menu
    Given a web montada em /
    When a tecla 3 é disparada no callback do MutationObserver que vê o link /doctor
    Then a tela Doctor abre
```

#### AC-023 — Esc no instante em que a tela do módulo aparece volta ao painel

**Cobre**: US-003, FR-008, NFR-002

```gherkin
@US-003 @FR-008 @NFR-002 @AC-023
Feature: Esc logo após a navegação

  Scenario: A pessoa acaba de abrir o Doctor
    Given a web com o menu pronto
    When Esc é disparado no callback que vê o título Doctor
    Then o painel volta
```

#### AC-024 — ? no instante da primeira tela abre a ajuda

**Cobre**: US-003, FR-008, NFR-002

```gherkin
@US-003 @FR-008 @NFR-002 @AC-024
Feature: Ajuda logo após o primeiro render

  Scenario: O shell acaba de aparecer
    Given a web montada em /
    When ? é disparado no callback que vê o menu
    Then o diálogo Atalhos de teclado abre
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `service status`, `service url` e `service mcp-url --rotate` devem mostrar o endereço em que o serviço em execução escuta, inclusive quando ele subiu com `--host` ou `--port`. O serviço grava host e porta em `service.lock`, depois do PID, assim que escuta; sem serviço vivo, vale o endereço de `service.host` e `service.port`, e a saída diz isso (`addressSource: settings`, linha `Address` com `(settings; the service is not running)`, nota final no `url` e na tela Serviço da TUI). Um serviço vivo de versão anterior, que gravou só o PID, recebe o pedido de reinício em vez de ser chamado de parado.
- **FR-002**: Os exemplos da ajuda (`--help`) e da referência embutida (`--skill`) devem mostrar o prefixo do command uma vez só: `setupvibe <edição> ...` com a edição do command, sem repetir a edição nem mostrar outra edição, em todas as edições e em toda a árvore.
- **FR-003**: A credencial do serviço deve ser chamada de PIN em toda a web e nos manuais: o subtítulo de Configurações diz "PIN, acessos, chave da API, URL do MCP e edição padrão", as mensagens mortas de senha saem (com o componente `PasswordInput`, sem consumidor) e o índice dos manuais de problemas leva o sintoma `Wrong PIN.` à seção do PIN. Senha do sudo e senha de conta de usuário continuam senha.
- **FR-004**: Um comando entre crases numa descrição do inventário deve aparecer sem as crases e em destaque: na web, em `<code>` pelo componente reutilizável `InlineCode` (registrado em `INTERFACE.md`), na tela do item e no detalhe lateral; na TUI, na cor de destaque, pela função `codeChunks`, na linha da lista, no detalhe e na tela do item. Crase sem par fica como texto.
- **FR-005**: O aviso de versão nova (`system.update.latest` na web, na Home da TUI, no command `system` e no startup) deve consultar o canal de `config set channel`; sem canal gravado, uma versão de pré-lançamento consulta `beta` e uma versão final consulta `stable`, para nunca apontar uma versão mais velha que a instalada.
- **FR-006**: `GET /api/v1/modules` deve dizer quem lê a rota de cada módulo, no campo `access`: `session-or-key` quando a chave da API lê, `session` quando só a sessão da web lê (o módulo Serviço, cuja rota é `/api/v1/settings`). Todos os módulos continuam listados, pela paridade da spec 0031, e o OpenAPI declara o campo.
- **FR-007**: Um `config.json` anterior à spec 0026, com `edition: "desktop"`, deve ser lido como a edição sucessora do sistema (macOS, Windows ou Linux), sem aviso, e gravado assim na primeira escrita. `edition.json` segue a regra da 0026: `desktop` vale como sem edição salva e o arquivo não é reescrito.
- **FR-008**: Os atalhos do shell da web (número do módulo, `Esc`, `?`) devem agir sobre a tela que está à vista no instante da tecla: o ouvinte é registrado uma vez, no layout effect, e lê módulos, caminho e navegação da renderização mais recente por ref. Os testes provam isso sem depender de tempo nem de timeout maior.

#### Não funcionais

- **NFR-001**: Paridade entre CLI, TUI, web e manuais: cada correção vale nas superfícies em que o dado aparece e os manuais embutidos (pt-BR e en), `docs/comandos.md`, `docs/en/commands.md` e o capítulo 12 do guia do usuário dizem o mesmo que o código, com `bun run docs:coverage` em 100%.
- **NFR-002**: Determinismo: os testes desta spec não dependem de relógio, de carga da máquina, de rede nem do `~/.setupvibe` real; o teste de atalho dispara a tecla no callback do `MutationObserver` que vê a mudança, antes de qualquer efeito passivo.

#### Casos-limite

- Lock com PID vivo e sem endereço (serviço de versão anterior): pedido de reinício, não "parado".
- Lock de processo morto: endereço das configurações.
- Crase sem par: fica como texto. Descrição sem crase: sai igual.
- Canal gravado vence a regra da versão.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| interface | ui | descrição com código na web e na TUI, subtítulo de Configurações | implement |
| ui-components | components | componente reutilizável `InlineCode` | implement |

As skills `specsfy-specialist-*` não estão instaladas neste repositório; o desenho segue `INTERFACE.md`.

#### Contexto existente

- Bun 1.4.5, OpenTUI 0.9.9, React 19 com Tailwind 4 e primitives no formato do shadcn/ui em `web/src/components/ui/`.

#### Arquitetura e módulos

- `shared/service/server.ts`: `readLock()`, `runningServiceAddress()`, `effectiveServiceAddress()` e `recordLockAddress()`; o lock passa a ter PID, host e porta.
- `shared/core/app/manifest.ts`: `EXAMPLE_HEAD` troca o prefixo do exemplo pelo `commandPrefix(path)`.
- `shared/state/update.ts`: `configuredChannel()` e `updateChannel(current, configured)`.
- `shared/state/store.ts`: `legacyDesktopSuccessor()` e `readLegacy()` só para `config.json`.
- `shared/service/api/routes/modules.ts`: `ModuleAccess` e `SESSION_ONLY`.
- `web/src/components/ui/inline-code.tsx`: `InlineCode`, `Code`, `CODE_CLASS`, `inlineCodeParts`; `shared/tui/style.ts`: `codeChunks`.
- `web/src/components/shell/AppShell.tsx`: ouvinte único com `useRef` e `useLayoutEffect`.

### 9. Modelo de dados

#### Entidades

- `service.lock` (arquivo de estado, não banco): primeira linha o PID, depois host e porta. Um leitor antigo lê o PID com `parseInt` e ignora o resto.
- Nenhuma tabela do `service.db` muda; sem migration.

#### Estados e transições

- Endereço: `running` (lock vivo com endereço) ou `settings` (sem lock vivo, ou lock vivo sem endereço).

#### Migração e retenção

- `config.json` com `desktop` é regravado com o sucessor na primeira escrita; `edition.json` não muda.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim. Web: subtítulo de Configurações, descrição em `PageHeader` e `ItemDetail` com `InlineCode`, atalhos do `AppShell`. TUI: nota dos endereços na tela Serviço e descrições do Inventário com `codeChunks`. Nenhuma tela nova; as telas existentes seguem os ViewSpecs da 0034 e da 0042.

#### Stack e convenções de interface

- React 19, Tailwind 4 com os tokens atuais, `InlineCode` com `font-mono text-[0.9375em] text-ink` (a mesma classe do comando da linha de ajuda do `SetupForm`, que passa a reaproveitar `Code`). TUI com tokens de tema: código em `theme.accent`. Não é Laravel; Octane não se aplica.

#### Contratos

- `service status --json`: `data.address` passa a ser o endereço em uso; campo novo `data.addressSource` (`running` ou `settings`).
- `service url --json`: campo novo `data.addressSource`.
- `GET /api/v1/modules`: campo novo `access` (`session-or-key` ou `session`) em cada entrada, declarado no OpenAPI.
- `service.lock`: três linhas (PID, host, porta) com o serviço escutando.

#### Telas e responsabilidades

- Web `/settings`: só o subtítulo muda (PIN). Web `/inventory/:id` e o detalhe lateral de `/inventory`: a descrição mostra comandos em código. TUI Serviço: nota de origem dos endereços. TUI Inventário: comandos das descrições em destaque.

#### Fluxo de informação e navegação

- Sem mudança de fluxo. Os atalhos do shell (número, `Esc`, `?`) passam a agir sobre a tela à vista no instante da tecla (FR-008).

#### Menus e navegação principal

- Não há menu novo nem item novo, e nenhuma rota muda: o menu lateral da web segue com os itens Painel, Inventário, Usuários, Doctor, Logs, Tailscale, Máquina, Sobre, Docker e Configurações e os mesmos destinos (`/`, `/inventory`, `/users`, `/doctor`, `/logs`, `/tailscale`, `/machine`, `/about`, `/docker`, `/settings`); a Home da TUI segue com os mesmos cartões numerados. Só a tecla de cada item passa a valer no instante em que o menu aparece.

#### Formulários e ações

- Sem formulário novo. A troca de PIN em Configurações continua como na spec 0039; o código morto da troca de senha sai.

#### Composição e disposição

- O código fica em linha, no fluxo do parágrafo, sem caixa nem cor nova; na TUI, a nota fica na coluna dos endereços, abaixo deles.

#### Blocos React e componentes selecionados

- `InlineCode` e `Code` (novo, `web/src/components/ui/inline-code.tsx`), consumidos por `PageHeader`, `ItemDetail` e `SetupForm`; `PasswordInput` removido; registro em `INTERFACE.md`. Par da TUI: `codeChunks` em `shared/tui/style.ts`.

#### Estados e acessibilidade

- `<code>` é lido no texto corrido pelo leitor de tela, sem rótulo extra. Os atalhos seguem as regras de `shortcutFor` (não agem dentro de campo de texto).

#### Contrato CRUD

- **Operações**: consultar
- As telas incluídas usam o mesmo `PageHeader` reutilizável, com variações por props.
- **consultar**: a tela `/inventory/:id` e o detalhe lateral, que já existem (spec 0042), mostram a descrição com `InlineCode` — Tarefa: T008
- Listar, criar, editar e apagar não mudam nesta spec.

#### Revisão visual durante o desenvolvimento

- Capturas de `/settings` e `/inventory/sshpass` em 1366 × 768, tema claro, no serviço de ensaio (porta 7642, `SETUPVIBE_HOME` temporário), conferindo bordas, espaçamentos, margens, padding e tipografia; TUI no renderizador de teste em 200 × 44 e no quadro de 100 × 30.

### 11. Estratégia TDD

- **Unidade**: `qualifyExample`, `updateChannel`, `legacyDesktopSuccessor`, `InlineCode`, `codeChunks`.
- **Integração/contrato**: commands pelo registro, serviço real numa porta livre em 127.0.0.1, guarda real da API, telas React no harness e TUI no renderizador de teste.
- **BDD/aceite**: os cenários AC-001 a AC-024 orientam os casos; o Gherkin não é executado.
- **Runner TDD**: `bun test`.
- **E2E**: não aplicável; o serviço de ensaio na porta 7642 confirmou o item 1 e serviu às capturas.
- **Verificação manual**: capturas de Configurações e da tela do item revisadas.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001, AC-001 | AC-001 na seção 6 | caso em `shared/tests/service-address-in-use.test.ts` e `shared/tests/tui-service-address.test.ts` com marcador `SPECSFY: SPEC-0043 AC-001` | RED 2026-12-07: status e url mostravam 7373, a porta das configurações | GREEN 2026-12-07: addressSource running e porta 7642 nas duas superfícies; confirmado no serviço de ensaio real (porta 7642) | `bun run validate` verde (seção 13) |
| US-001, FR-001, NFR-001, AC-002 | AC-002 na seção 6 | caso em `shared/tests/service-address-in-use.test.ts` e `shared/tests/tui-service-address.test.ts` com marcador `SPECSFY: SPEC-0043 AC-002` | RED 2026-12-07: nenhuma saída dizia de onde vinha o endereço | GREEN 2026-12-07: nota nas duas superfícies; caso do lock antigo coberto por teste próprio | `bun run validate` verde (seção 13) |
| US-001, FR-001, AC-003 | AC-003 na seção 6 | caso em `shared/tests/service-address-in-use.test.ts` com marcador `SPECSFY: SPEC-0043 AC-003` | RED 2026-12-07: o lock tinha só o PID e a URL usava 7373 | GREEN 2026-12-07: lock com três linhas e URL na porta real | `bun run validate` verde (seção 13) |
| US-002, FR-002, AC-004 | AC-004 na seção 6 | caso em `shared/tests/help-examples-edition.test.ts` com marcador `SPECSFY: SPEC-0043 AC-004` | RED 2026-12-07: exemplos como setupvibe linux server service status | GREEN 2026-12-07: um prefixo por exemplo | `bun run validate` verde (seção 13) |
| US-002, FR-002, AC-005 | AC-005 na seção 6 | caso em `shared/tests/help-examples-edition.test.ts` com marcador `SPECSFY: SPEC-0043 AC-005` | RED 2026-12-07: 232 exemplos com edição repetida ou trocada | GREEN 2026-12-07: zero problemas nas sete edições | `bun run validate` verde (seção 13) |
| US-002, FR-002, AC-006 | AC-006 na seção 6 | caso em `shared/tests/help-examples-edition.test.ts` com marcador `SPECSFY: SPEC-0043 AC-006` | RED 2026-12-07: a função só acrescentava a edição na frente | GREEN 2026-12-07: troca pela expressão EXAMPLE_HEAD | `bun run validate` verde (seção 13) |
| US-002, FR-003, NFR-001, AC-007 | AC-007 na seção 6 | caso em `web/tests/pin-wording.test.tsx` com marcador `SPECSFY: SPEC-0043 AC-007` | RED 2026-12-07: o subtítulo dizia senha | GREEN 2026-12-07: subtítulo com PIN; captura configuracoes.png refeita | `bun run validate` verde (seção 13) |
| US-002, FR-003, AC-008 | AC-008 na seção 6 | caso em `web/tests/pin-wording.test.tsx` com marcador `SPECSFY: SPEC-0043 AC-008` | RED 2026-12-07: 14 chaves de senha mortas por idioma | GREEN 2026-12-07: chaves removidas; PasswordInput apagado | `bun run validate` verde (seção 13) |
| US-002, FR-003, NFR-001, AC-009 | AC-009 na seção 6 | caso em `web/tests/pin-wording.test.tsx` com marcador `SPECSFY: SPEC-0043 AC-009` | RED 2026-12-07: o índice falava em senha e apontava para outra âncora | GREEN 2026-12-07: índice com PIN nos seis manuais | `bun run validate` verde (seção 13) |
| US-002, FR-004, NFR-001, AC-010 | AC-010 na seção 6 | caso em `web/tests/modules/inline-code.test.tsx` e `shared/tests/tui-inline-code.test.ts` com marcador `SPECSFY: SPEC-0043 AC-010` | RED 2026-12-07: as crases apareciam cruas nas duas superfícies | GREEN 2026-12-07: InlineCode na web e codeChunks na TUI; captura inventario-item.png refeita | `bun run validate` verde (seção 13) |
| US-002, FR-004, AC-011 | AC-011 na seção 6 | caso em `web/tests/modules/inline-code.test.tsx` com marcador `SPECSFY: SPEC-0043 AC-011` | RED 2026-12-07: o detalhe mostrava as crases | GREEN 2026-12-07: ItemDetail usa InlineCode | `bun run validate` verde (seção 13) |
| US-002, FR-004, NFR-001, AC-012 | AC-012 na seção 6 | caso em `web/tests/modules/inline-code.test.tsx` e `shared/tests/tui-inline-code.test.ts` com marcador `SPECSFY: SPEC-0043 AC-012` | RED 2026-12-07: o componente e a função não existiam (stub) | GREEN 2026-12-07: casos-limite verdes; quadro inventory-100x30.txt regravado sem as crases | `bun run validate` verde (seção 13) |
| US-001, FR-005, AC-013 | AC-013 na seção 6 | caso em `shared/tests/update-channel.test.ts` com marcador `SPECSFY: SPEC-0043 AC-013` | RED 2026-12-07: o canal era stable fixo | GREEN 2026-12-07: beta numa versão de pré-lançamento | `bun run validate` verde (seção 13) |
| US-001, FR-005, AC-014 | AC-014 na seção 6 | caso em `shared/tests/update-channel.test.ts` com marcador `SPECSFY: SPEC-0043 AC-014` | RED 2026-12-07: o canal gravado era ignorado pelo serviço, pela Home e pelo system | GREEN 2026-12-07: configuredChannel lido nos quatro pontos | `bun run validate` verde (seção 13) |
| US-001, FR-005, AC-015 | AC-015 na seção 6 | caso em `shared/tests/update-channel.test.ts` com marcador `SPECSFY: SPEC-0043 AC-015` | RED 2026-12-07: passou no RED: o comportamento antigo já era stable; fica como guarda | GREEN 2026-12-07: stable numa versão final | `bun run validate` verde (seção 13) |
| US-001, FR-006, NFR-001, AC-016 | AC-016 na seção 6 | caso em `shared/tests/service-api-modules-access.test.ts` com marcador `SPECSFY: SPEC-0043 AC-016` | RED 2026-12-07: o campo access não existia | GREEN 2026-12-07: access em cada entrada | `bun run validate` verde (seção 13) |
| US-001, FR-006, AC-017 | AC-017 na seção 6 | caso em `shared/tests/service-api-modules-access.test.ts` com marcador `SPECSFY: SPEC-0043 AC-017` | RED 2026-12-07: o campo não existia para orientar o cliente | GREEN 2026-12-07: a marcação bate com o guarda real | `bun run validate` verde (seção 13) |
| US-001, FR-006, AC-018 | AC-018 na seção 6 | caso em `shared/tests/service-api-modules-access.test.ts` com marcador `SPECSFY: SPEC-0043 AC-018` | RED 2026-12-07: o schema não tinha o campo | GREEN 2026-12-07: enum no zod e no OpenAPI | `bun run validate` verde (seção 13) |
| US-003, FR-007, AC-019 | AC-019 na seção 6 | caso em `shared/tests/config-legacy-desktop.test.ts` com marcador `SPECSFY: SPEC-0043 AC-019` | RED 2026-12-07: o startup avisava a edição desconhecida a cada command | GREEN 2026-12-07: leitura troca desktop pelo sucessor | `bun run validate` verde (seção 13) |
| US-003, FR-007, AC-020 | AC-020 na seção 6 | caso em `shared/tests/config-legacy-desktop.test.ts` com marcador `SPECSFY: SPEC-0043 AC-020` | RED 2026-12-07: a leitura devolvia desktop | GREEN 2026-12-07: legacyDesktopSuccessor por plataforma | `bun run validate` verde (seção 13) |
| US-003, FR-007, AC-021 | AC-021 na seção 6 | caso em `shared/tests/config-legacy-desktop.test.ts` com marcador `SPECSFY: SPEC-0043 AC-021` | RED 2026-12-07: passou no RED: a regra da 0026 já valia; fica como guarda | GREEN 2026-12-07: regra preservada | `bun run validate` verde (seção 13) |
| US-003, FR-008, NFR-002, AC-022 | AC-022 na seção 6 | caso em `web/tests/shell-keys.test.tsx` com marcador `SPECSFY: SPEC-0043 AC-022` | RED 2026-12-07: falhou em cerca de 1 s: a tecla caía no ouvinte antigo, com a lista de módulos vazia | GREEN 2026-12-07: ouvinte único com ref, registrado no layout effect | `bun run validate` verde (seção 13) |
| US-003, FR-008, NFR-002, AC-023 | AC-023 na seção 6 | caso em `web/tests/shell-keys.test.tsx` com marcador `SPECSFY: SPEC-0043 AC-023` | RED 2026-12-07: passou no RED neste ambiente; fica como guarda do caminho antigo | GREEN 2026-12-07: verde com o ref | `bun run validate` verde (seção 13) |
| US-003, FR-008, NFR-002, AC-024 | AC-024 na seção 6 | caso em `web/tests/shell-keys.test.tsx` com marcador `SPECSFY: SPEC-0043 AC-024` | RED 2026-12-07: passou no RED neste ambiente; fica como guarda | GREEN 2026-12-07: verde com o ref | `bun run validate` verde (seção 13) |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| US-001 | AC-001, AC-002, AC-003, AC-013, AC-014, AC-015, AC-016, AC-017, AC-018 | Integração | `bun test shared/tests/service-address-in-use.test.ts shared/tests/tui-service-address.test.ts shared/tests/update-channel.test.ts shared/tests/service-api-modules-access.test.ts` | Passed: AC-001, AC-002, AC-003, AC-013, AC-014, AC-015, AC-016, AC-017, AC-018 verdes em 2026-12-07 |
| US-002 | AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-012 | Integração | `bun test shared/tests/help-examples-edition.test.ts web/tests/pin-wording.test.tsx web/tests/modules/inline-code.test.tsx shared/tests/tui-inline-code.test.ts` | Passed: AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-012 verdes em 2026-12-07 |
| US-003 | AC-019, AC-020, AC-021, AC-022, AC-023, AC-024 | Integração | `bun test shared/tests/config-legacy-desktop.test.ts web/tests/shell-keys.test.tsx` | Passed: AC-019, AC-020, AC-021, AC-022, AC-023, AC-024 verdes em 2026-12-07 |
| FR-001 | AC-001, AC-002, AC-003 | Unidade e integração | `bun test shared/tests/service-address-in-use.test.ts shared/tests/tui-service-address.test.ts` | Passed: AC-001, AC-002, AC-003 verdes em 2026-12-07 |
| FR-002 | AC-004, AC-005, AC-006 | Unidade e integração | `bun test shared/tests/help-examples-edition.test.ts` | Passed: AC-004, AC-005, AC-006 verdes em 2026-12-07 |
| FR-003 | AC-007, AC-008, AC-009 | Unidade e integração | `bun test web/tests/pin-wording.test.tsx` | Passed: AC-007, AC-008, AC-009 verdes em 2026-12-07 |
| FR-004 | AC-010, AC-011, AC-012 | Unidade e integração | `bun test web/tests/modules/inline-code.test.tsx shared/tests/tui-inline-code.test.ts` | Passed: AC-010, AC-011, AC-012 verdes em 2026-12-07 |
| FR-005 | AC-013, AC-014, AC-015 | Unidade e integração | `bun test shared/tests/update-channel.test.ts` | Passed: AC-013, AC-014, AC-015 verdes em 2026-12-07 |
| FR-006 | AC-016, AC-017, AC-018 | Unidade e integração | `bun test shared/tests/service-api-modules-access.test.ts` | Passed: AC-016, AC-017, AC-018 verdes em 2026-12-07 |
| FR-007 | AC-019, AC-020, AC-021 | Unidade e integração | `bun test shared/tests/config-legacy-desktop.test.ts` | Passed: AC-019, AC-020, AC-021 verdes em 2026-12-07 |
| FR-008 | AC-022, AC-023, AC-024 | Unidade e integração | `bun test web/tests/shell-keys.test.tsx` | Passed: AC-022, AC-023, AC-024 verdes em 2026-12-07 |
| NFR-001 | AC-001, AC-002, AC-007, AC-009, AC-010, AC-012, AC-016 | Integração | `bun test shared/tests/service-address-in-use.test.ts shared/tests/tui-service-address.test.ts web/tests/pin-wording.test.tsx web/tests/modules/inline-code.test.tsx shared/tests/tui-inline-code.test.ts shared/tests/service-api-modules-access.test.ts` | Passed: AC-001, AC-002, AC-007, AC-009, AC-010, AC-012, AC-016 verdes em 2026-12-07; `bun run docs:coverage` 100% |
| NFR-002 | AC-022, AC-023, AC-024 | Integração | `bun test web/tests/shell-keys.test.tsx` | Passed: AC-022, AC-023, AC-024 verdes em 2026-12-07 |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed, 2026-12-07: `gate spec` e `gate findings` sem pendência.
- **Comando**: `$SPECSFY gate spec 0043 --project .` e `$SPECSFY gate findings 0043 --project .`
- **Contagens**: US 3, FR 8, NFR 2, AC 24, DEC 5.
- **Achados**: nenhum aberto.

#### Gate do Ato II — Plano

- **Resultado**: Passed, 2026-12-07: plano das seções 14 e 15 escrito, RED observado por item (seção 11) e `gate tasks` aprovado.
- **Comando**: `$SPECSFY gate tasks 0043 --project .` e `$SPECSFY gate trace 0043 --project .`
- **Achados**: nenhum aberto.

#### Gate do Ato III — Entrega

- **Resultado**: Passed, 2026-12-07, aprovado pelo orquestrador depois de revisar o diff e de rodar `bun run validate` e `bun run docs:coverage`. Antes: Pending: a aprovação fica com o orquestrador, depois da revisão do diff (resultados das verificações no relatório do lote E).
- **Comando**: `$SPECSFY gate spec|tasks|trace|acceptance|findings 0043 --project .` e `gate evidence 0043 --delivery`
- **Achados**: nenhum aberto.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

#### Fase 1 — Item 1: endereço em uso (US-001)

- [x] T001 [P] [TEST] [TDD] [US-001] Derivar de AC-001, AC-002, AC-003 casos `bun test` falhando em shared/tests/service-address-in-use.test.ts, shared/tests/tui-service-address.test.ts — Refs: AC-001, AC-002, AC-003, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001, AC-002, AC-003 na seção 6 e confirmar os IDs e o nível de teste.
  - [x] **EXECUTE**: Escrever os casos com o marcador `SPECSFY: SPEC-0043 <AC>`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar os arquivos antes da implementação e observar RED por ausência do comportamento (saída em `red/fr001*.txt` do scratchpad do lote); os casos que passaram no RED ficam registrados como guarda na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Casos-limite da seção 7 cobertos.
  <!-- specsfy:evidence {"task":"T001","refs":["AC-001","AC-002","AC-003","US-001","FR-001","NFR-001"],"files":["shared/tests/service-address-in-use.test.ts","shared/tests/tui-service-address.test.ts"],"commands":[{"run":"bun test shared/tests/service-address-in-use.test.ts shared/tests/tui-service-address.test.ts","exit":0}]} -->

- [x] T002 [CODE] [US-001] Implementar endereço em uso em shared/service/server.ts, shared/commands/service.ts, shared/commands/service-mcp-url.ts e demais arquivos da evidência — Refs: AC-001, AC-002, AC-003, US-001, FR-001, NFR-001 — Depends: T001
  - [x] **PREP**: Confirmar o RED da T001 e o requisito FR-001 na seção 7.
  - [x] **EXECUTE**: `service status`, `service url` e `service mcp-url --rotate` devem mostrar o endereço em que o serviço em execução escuta, inclusive quando ele subiu com `--host` ou `--port`.
  - [x] **VERIFY**: `bun test shared/tests/service-address-in-use.test.ts shared/tests/tui-service-address.test.ts` verde e `bun run typecheck` limpo.
  - [x] **VISUAL**: Tela Serviço da TUI renderizada no teste e conferida no serviço de ensaio: a nota dim fica alinhada à coluna dos endereços (15 colunas), sem quebrar a linha nem mudar bordas, espaçamentos, margens, padding e tipografia do painel.
  - [x] **EVIDENCE**: GREEN registrado na seção 11 e arquivos na evidência abaixo.
  - [x] **IMPROVE**: `PROJECT.md` revisado: sem impacto material, porque a correção não muda as capacidades do projeto.
  <!-- specsfy:evidence {"task":"T002","refs":["AC-001","AC-002","AC-003","US-001","FR-001","NFR-001"],"files":["shared/service/server.ts","shared/commands/service.ts","shared/commands/service-mcp-url.ts","shared/tui/service.ts","shared/tui/i18n.ts","shared/tests/service-address-in-use.test.ts","shared/tests/tui-service-address.test.ts"],"commands":[{"run":"bun test shared/tests/service-address-in-use.test.ts shared/tests/tui-service-address.test.ts","exit":0},{"run":"bun run typecheck","exit":0}]} -->

#### Fase 2 — Item 2: exemplos da ajuda (US-002)

- [x] T003 [P] [TEST] [TDD] [US-002] Derivar de AC-004, AC-005, AC-006 casos `bun test` falhando em shared/tests/help-examples-edition.test.ts — Refs: AC-004, AC-005, AC-006, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004, AC-005, AC-006 na seção 6 e confirmar os IDs e o nível de teste.
  - [x] **EXECUTE**: Escrever os casos com o marcador `SPECSFY: SPEC-0043 <AC>`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar os arquivos antes da implementação e observar RED por ausência do comportamento (saída em `red/fr002*.txt` do scratchpad do lote); os casos que passaram no RED ficam registrados como guarda na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Casos-limite da seção 7 cobertos.
  <!-- specsfy:evidence {"task":"T003","refs":["AC-004","AC-005","AC-006","US-002","FR-002"],"files":["shared/tests/help-examples-edition.test.ts"],"commands":[{"run":"bun test shared/tests/help-examples-edition.test.ts","exit":0}]} -->

- [x] T004 [CODE] [US-002] Implementar exemplos da ajuda em shared/core/app/manifest.ts — Refs: AC-004, AC-005, AC-006, US-002, FR-002 — Depends: T003
  - [x] **PREP**: Confirmar o RED da T003 e o requisito FR-002 na seção 7.
  - [x] **EXECUTE**: Os exemplos da ajuda (`--help`) e da referência embutida (`--skill`) devem mostrar o prefixo do command uma vez só: `setupvibe <edição> ...` com a edição do command, sem repetir a edição nem mostrar outra edição, em todas as edições e em toda a árvore..
  - [x] **VERIFY**: `bun test shared/tests/help-examples-edition.test.ts` verde e `bun run typecheck` limpo.
  - [x] **VISUAL**: Não aplicável: a mudança não altera superfície visual (saída de command, contrato ou estado).
  - [x] **EVIDENCE**: GREEN registrado na seção 11 e arquivos na evidência abaixo.
  - [x] **IMPROVE**: `PROJECT.md` revisado: sem impacto material, porque a correção não muda as capacidades do projeto.
  <!-- specsfy:evidence {"task":"T004","refs":["AC-004","AC-005","AC-006","US-002","FR-002"],"files":["shared/core/app/manifest.ts","shared/tests/help-examples-edition.test.ts"],"commands":[{"run":"bun test shared/tests/help-examples-edition.test.ts","exit":0},{"run":"bun run typecheck","exit":0}]} -->

#### Fase 3 — Item 3: PIN em vez de senha (US-002)

- [x] T005 [P] [TEST] [TDD] [US-002] Derivar de AC-007, AC-008, AC-009 casos `bun test` falhando em web/tests/pin-wording.test.tsx — Refs: AC-007, AC-008, AC-009, US-002, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007, AC-008, AC-009 na seção 6 e confirmar os IDs e o nível de teste.
  - [x] **EXECUTE**: Escrever os casos com o marcador `SPECSFY: SPEC-0043 <AC>`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar os arquivos antes da implementação e observar RED por ausência do comportamento (saída em `red/fr003*.txt` do scratchpad do lote); os casos que passaram no RED ficam registrados como guarda na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Casos-limite da seção 7 cobertos.
  <!-- specsfy:evidence {"task":"T005","refs":["AC-007","AC-008","AC-009","US-002","FR-003","NFR-001"],"files":["web/tests/pin-wording.test.tsx"],"commands":[{"run":"bun test web/tests/pin-wording.test.tsx","exit":0}]} -->

- [x] T006 [CODE] [US-002] Implementar PIN em vez de senha em web/src/i18n/web-messages.ts, web/src/lib/validate.ts, linux/docs/troubleshooting.md e demais arquivos da evidência — Refs: AC-007, AC-008, AC-009, US-002, FR-003, NFR-001 — Depends: T005
  - [x] **PREP**: Confirmar o RED da T005 e o requisito FR-003 na seção 7.
  - [x] **EXECUTE**: A credencial do serviço deve ser chamada de PIN em toda a web e nos manuais: o subtítulo de Configurações diz "PIN, acessos, chave da API, URL do MCP e edição padrão", as mensagens mortas de senha saem (com o componente `PasswordInput`, sem consumidor) e o índice dos manuais de problemas leva o sintoma `Wrong PIN.` à seção do PIN. O componente sem consumidor `web/src/features/auth/PasswordInput.tsx` foi apagado e saiu de `INTERFACE.md`.
  - [x] **VERIFY**: `bun test web/tests/pin-wording.test.tsx` verde e `bun run typecheck` limpo.
  - [x] **VISUAL**: Captura de Configurações em 1366 × 768, tema claro: o subtítulo novo cabe numa linha sob o título; bordas, espaçamentos, margens e padding dos painéis sem mudança; tipografia (família, peso, tamanho e altura de linha) igual à do subtítulo anterior.
  - [x] **EVIDENCE**: GREEN registrado na seção 11 e arquivos na evidência abaixo.
  - [x] **IMPROVE**: `PROJECT.md` revisado: sem impacto material, porque a correção não muda as capacidades do projeto.
  <!-- specsfy:evidence {"task":"T006","refs":["AC-007","AC-008","AC-009","US-002","FR-003","NFR-001"],"files":["web/src/i18n/web-messages.ts","web/src/lib/validate.ts","linux/docs/troubleshooting.md","server/docs/troubleshooting.md","omarchy/docs/troubleshooting.md","INTERFACE.md","web/tests/pin-wording.test.tsx"],"commands":[{"run":"bun test web/tests/pin-wording.test.tsx","exit":0},{"run":"bun run typecheck","exit":0}]} -->

#### Fase 4 — Item 4: a tela do item e o detalhe com o comando em código (US-002)

- [x] T007 [P] [TEST] [TDD] [US-002] Derivar de AC-010, AC-011, AC-012 casos `bun test` falhando em web/tests/modules/inline-code.test.tsx, shared/tests/tui-inline-code.test.ts — Refs: AC-010, AC-011, AC-012, US-002, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010, AC-011, AC-012 na seção 6 e confirmar os IDs e o nível de teste.
  - [x] **EXECUTE**: Escrever os casos com o marcador `SPECSFY: SPEC-0043 <AC>`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar os arquivos antes da implementação e observar RED por ausência do comportamento (saída em `red/fr004*.txt` do scratchpad do lote); os casos que passaram no RED ficam registrados como guarda na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Casos-limite da seção 7 cobertos.
  <!-- specsfy:evidence {"task":"T007","refs":["AC-010","AC-011","AC-012","US-002","FR-004","NFR-001"],"files":["web/tests/modules/inline-code.test.tsx","shared/tests/tui-inline-code.test.ts","shared/tests/tui-frames/inventory-100x30.txt"],"commands":[{"run":"bun test web/tests/modules/inline-code.test.tsx shared/tests/tui-inline-code.test.ts","exit":0}]} -->

- [x] T008 [CODE] [US-002] Implementar a tela do item e o detalhe com o comando em código em web/src/components/ui/inline-code.tsx, web/src/components/shell/PageHeader.tsx, web/src/modules/inventory/ItemDetail.tsx e demais arquivos da evidência — Refs: AC-010, AC-011, AC-012, US-002, FR-004, NFR-001 — Depends: T007
  - [x] **PREP**: Confirmar o RED da T007 e o requisito FR-004 na seção 7.
  - [x] **EXECUTE**: Um comando entre crases numa descrição do inventário deve aparecer sem as crases e em destaque: na web, em `<code>` pelo componente reutilizável `InlineCode` (registrado em `INTERFACE.md`), na tela do item e no detalhe lateral; na TUI, na cor de destaque, pela função `codeChunks`, na linha da lista, no detalhe e na tela do item.
  - [x] **VERIFY**: `bun test web/tests/modules/inline-code.test.tsx shared/tests/tui-inline-code.test.ts` verde e `bun run typecheck` limpo.
  - [x] **VISUAL**: Captura da tela do item sshpass em 1366 × 768, tema claro: tipografia do código em fonte mono a 0,9375em, na cor do texto, alinhado à linha de base, sem crases, sem quebra nem overflow; bordas, espaçamentos, margens e padding do cabeçalho e do detalhe iguais aos de antes; na TUI, quadro de 100 × 30 regravado com o comando na cor de destaque e a mesma largura de coluna (fit sobre o texto sem crases).
  - [x] **EVIDENCE**: GREEN registrado na seção 11 e arquivos na evidência abaixo.
  - [x] **IMPROVE**: `PROJECT.md` revisado: sem impacto material, porque a correção não muda as capacidades do projeto.
  <!-- specsfy:evidence {"task":"T008","refs":["AC-010","AC-011","AC-012","US-002","FR-004","NFR-001"],"files":["web/src/components/ui/inline-code.tsx","web/src/components/shell/PageHeader.tsx","web/src/modules/inventory/ItemDetail.tsx","web/src/features/setup/SetupForm.tsx","shared/tui/style.ts","shared/tui/screens.ts","INTERFACE.md","web/tests/modules/inline-code.test.tsx","shared/tests/tui-inline-code.test.ts","shared/tests/tui-frames/inventory-100x30.txt"],"commands":[{"run":"bun test web/tests/modules/inline-code.test.tsx shared/tests/tui-inline-code.test.ts","exit":0},{"run":"bun run typecheck","exit":0}]} -->

#### Fase 5 — Item 5: canal do aviso de versão (US-001)

- [x] T009 [P] [TEST] [TDD] [US-001] Derivar de AC-013, AC-014, AC-015 casos `bun test` falhando em shared/tests/update-channel.test.ts — Refs: AC-013, AC-014, AC-015, US-001, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-013, AC-014, AC-015 na seção 6 e confirmar os IDs e o nível de teste.
  - [x] **EXECUTE**: Escrever os casos com o marcador `SPECSFY: SPEC-0043 <AC>`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar os arquivos antes da implementação e observar RED por ausência do comportamento (saída em `red/fr005*.txt` do scratchpad do lote); os casos que passaram no RED ficam registrados como guarda na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Casos-limite da seção 7 cobertos.
  <!-- specsfy:evidence {"task":"T009","refs":["AC-013","AC-014","AC-015","US-001","FR-005"],"files":["shared/tests/update-channel.test.ts"],"commands":[{"run":"bun test shared/tests/update-channel.test.ts","exit":0}]} -->

- [x] T010 [CODE] [US-001] Implementar canal do aviso de versão em shared/state/update.ts, shared/service/api/routes/system.ts, shared/startup.ts e demais arquivos da evidência — Refs: AC-013, AC-014, AC-015, US-001, FR-005 — Depends: T009
  - [x] **PREP**: Confirmar o RED da T009 e o requisito FR-005 na seção 7.
  - [x] **EXECUTE**: O aviso de versão nova (`system.update.latest` na web, na Home da TUI, no command `system` e no startup) deve consultar o canal de `config set channel`; sem canal gravado, uma versão de pré-lançamento consulta `beta` e uma versão final consulta `stable`, para nunca apontar uma versão mais velha que a instalada..
  - [x] **VERIFY**: `bun test shared/tests/update-channel.test.ts` verde e `bun run typecheck` limpo.
  - [x] **VISUAL**: Não aplicável: a mudança não altera superfície visual (saída de command, contrato ou estado).
  - [x] **EVIDENCE**: GREEN registrado na seção 11 e arquivos na evidência abaixo.
  - [x] **IMPROVE**: `PROJECT.md` revisado: sem impacto material, porque a correção não muda as capacidades do projeto.
  <!-- specsfy:evidence {"task":"T010","refs":["AC-013","AC-014","AC-015","US-001","FR-005"],"files":["shared/state/update.ts","shared/service/api/routes/system.ts","shared/startup.ts","shared/commands/system.ts","shared/tui/home.ts","shared/tests/update-channel.test.ts"],"commands":[{"run":"bun test shared/tests/update-channel.test.ts","exit":0},{"run":"bun run typecheck","exit":0}]} -->

#### Fase 6 — Item 6: campo access em /modules (US-001)

- [x] T011 [P] [TEST] [TDD] [US-001] Derivar de AC-016, AC-017, AC-018 casos `bun test` falhando em shared/tests/service-api-modules-access.test.ts — Refs: AC-016, AC-017, AC-018, US-001, FR-006, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-016, AC-017, AC-018 na seção 6 e confirmar os IDs e o nível de teste.
  - [x] **EXECUTE**: Escrever os casos com o marcador `SPECSFY: SPEC-0043 <AC>`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar os arquivos antes da implementação e observar RED por ausência do comportamento (saída em `red/fr006*.txt` do scratchpad do lote); os casos que passaram no RED ficam registrados como guarda na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Casos-limite da seção 7 cobertos.
  <!-- specsfy:evidence {"task":"T011","refs":["AC-016","AC-017","AC-018","US-001","FR-006","NFR-001"],"files":["shared/tests/service-api-modules-access.test.ts"],"commands":[{"run":"bun test shared/tests/service-api-modules-access.test.ts","exit":0}]} -->

- [x] T012 [CODE] [US-001] Implementar campo access em /modules em shared/service/api/routes/modules.ts, shared/service/api/routes.ts, web/src/lib/types.ts — Refs: AC-016, AC-017, AC-018, US-001, FR-006, NFR-001 — Depends: T011
  - [x] **PREP**: Confirmar o RED da T011 e o requisito FR-006 na seção 7.
  - [x] **EXECUTE**: `GET /api/v1/modules` deve dizer quem lê a rota de cada módulo, no campo `access`: `session-or-key` quando a chave da API lê, `session` quando só a sessão da web lê (o módulo Serviço, cuja rota é `/api/v1/settings`).
  - [x] **VERIFY**: `bun test shared/tests/service-api-modules-access.test.ts` verde e `bun run typecheck` limpo.
  - [x] **VISUAL**: Não aplicável: a mudança não altera superfície visual (saída de command, contrato ou estado).
  - [x] **EVIDENCE**: GREEN registrado na seção 11 e arquivos na evidência abaixo.
  - [x] **IMPROVE**: `PROJECT.md` revisado: sem impacto material, porque a correção não muda as capacidades do projeto.
  <!-- specsfy:evidence {"task":"T012","refs":["AC-016","AC-017","AC-018","US-001","FR-006","NFR-001"],"files":["shared/service/api/routes/modules.ts","shared/service/api/routes.ts","web/src/lib/types.ts","shared/tests/service-api-modules-access.test.ts"],"commands":[{"run":"bun test shared/tests/service-api-modules-access.test.ts","exit":0},{"run":"bun run typecheck","exit":0}]} -->

#### Fase 7 — Item 7: config antiga com desktop (US-003)

- [x] T013 [P] [TEST] [TDD] [US-003] Derivar de AC-019, AC-020, AC-021 casos `bun test` falhando em shared/tests/config-legacy-desktop.test.ts — Refs: AC-019, AC-020, AC-021, US-003, FR-007 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-019, AC-020, AC-021 na seção 6 e confirmar os IDs e o nível de teste.
  - [x] **EXECUTE**: Escrever os casos com o marcador `SPECSFY: SPEC-0043 <AC>`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar os arquivos antes da implementação e observar RED por ausência do comportamento (saída em `red/fr007*.txt` do scratchpad do lote); os casos que passaram no RED ficam registrados como guarda na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Casos-limite da seção 7 cobertos.
  <!-- specsfy:evidence {"task":"T013","refs":["AC-019","AC-020","AC-021","US-003","FR-007"],"files":["shared/tests/config-legacy-desktop.test.ts"],"commands":[{"run":"bun test shared/tests/config-legacy-desktop.test.ts","exit":0}]} -->

- [x] T014 [CODE] [US-003] Implementar config antiga com desktop em shared/state/store.ts — Refs: AC-019, AC-020, AC-021, US-003, FR-007 — Depends: T013
  - [x] **PREP**: Confirmar o RED da T013 e o requisito FR-007 na seção 7.
  - [x] **EXECUTE**: Um `config.json` anterior à spec 0026, com `edition: "desktop"`, deve ser lido como a edição sucessora do sistema (macOS, Windows ou Linux), sem aviso, e gravado assim na primeira escrita.
  - [x] **VERIFY**: `bun test shared/tests/config-legacy-desktop.test.ts` verde e `bun run typecheck` limpo.
  - [x] **VISUAL**: Não aplicável: a mudança não altera superfície visual (saída de command, contrato ou estado).
  - [x] **EVIDENCE**: GREEN registrado na seção 11 e arquivos na evidência abaixo.
  - [x] **IMPROVE**: `PROJECT.md` revisado: sem impacto material, porque a correção não muda as capacidades do projeto.
  <!-- specsfy:evidence {"task":"T014","refs":["AC-019","AC-020","AC-021","US-003","FR-007"],"files":["shared/state/store.ts","shared/tests/config-legacy-desktop.test.ts"],"commands":[{"run":"bun test shared/tests/config-legacy-desktop.test.ts","exit":0},{"run":"bun run typecheck","exit":0}]} -->

#### Fase 8 — Item 8: atalhos determinísticos (US-003)

- [x] T015 [P] [TEST] [TDD] [US-003] Derivar de AC-022, AC-023, AC-024 casos `bun test` falhando em web/tests/shell-keys.test.tsx — Refs: AC-022, AC-023, AC-024, US-003, FR-008, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-022, AC-023, AC-024 na seção 6 e confirmar os IDs e o nível de teste.
  - [x] **EXECUTE**: Escrever os casos com o marcador `SPECSFY: SPEC-0043 <AC>`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar os arquivos antes da implementação e observar RED por ausência do comportamento (saída em `red/fr008*.txt` do scratchpad do lote); os casos que passaram no RED ficam registrados como guarda na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Casos-limite da seção 7 cobertos.
  <!-- specsfy:evidence {"task":"T015","refs":["AC-022","AC-023","AC-024","US-003","FR-008","NFR-002"],"files":["web/tests/shell-keys.test.tsx"],"commands":[{"run":"bun test web/tests/shell-keys.test.tsx","exit":0}]} -->

- [x] T016 [CODE] [US-003] Implementar atalhos determinísticos em web/src/components/shell/AppShell.tsx, INTERFACE.md — Refs: AC-022, AC-023, AC-024, US-003, FR-008, NFR-002 — Depends: T015
  - [x] **PREP**: Confirmar o RED da T015 e o requisito FR-008 na seção 7.
  - [x] **EXECUTE**: Os atalhos do shell da web (número do módulo, `Esc`, `?`) devem agir sobre a tela que está à vista no instante da tecla: o ouvinte é registrado uma vez, no layout effect, e lê módulos, caminho e navegação da renderização mais recente por ref.
  - [x] **VERIFY**: `bun test web/tests/shell-keys.test.tsx` verde e `bun run typecheck` limpo.
  - [x] **VISUAL**: Não aplicável: a mudança não altera superfície visual (saída de command, contrato ou estado).
  - [x] **EVIDENCE**: GREEN registrado na seção 11 e arquivos na evidência abaixo.
  - [x] **IMPROVE**: `PROJECT.md` revisado: sem impacto material, porque a correção não muda as capacidades do projeto.
  <!-- specsfy:evidence {"task":"T016","refs":["AC-022","AC-023","AC-024","US-003","FR-008","NFR-002"],"files":["web/src/components/shell/AppShell.tsx","INTERFACE.md","web/tests/shell-keys.test.tsx"],"commands":[{"run":"bun test web/tests/shell-keys.test.tsx","exit":0},{"run":"bun run typecheck","exit":0}]} -->

#### Fase final — Documentação e regressão

- [x] T017 [DOC] Atualizar manuais, mapa de commands, docs/user/12-servico-web-api-e-mcp.md e capturas — Refs: NFR-001, FR-001, FR-003, FR-004, FR-005, FR-006 — Depends: T002, T004, T006, T008, T010, T012, T014, T016
  - [x] **PREP**: Ler a skill `setupvibe-docs` e levantar as seções afetadas (status, url, mcp-url, service run, system, tela Serviço).
  - [x] **EXECUTE**: Manuais pt-BR e en das edições com serviço (`addressSource`, lock com endereço, `access` em `/modules`, canal do aviso), `system` das sete edições, `docs/comandos.md`, `docs/en/commands.md`, capítulo 12 e capturas web refeitas no serviço de ensaio (1366 × 768, tema claro, PNG indexado, `maquina-exemplo`, `ana`); `bun run screenshots` para a TUI.
  - [x] **VERIFY**: `bun run docs:coverage` em 100% e `npx markdownlint-cli2` nos Markdown alterados.
  - [x] **VISUAL**: Capturas `configuracoes.png` e `inventario-item.png` conferidas: bordas, espaçamentos, margens, padding e tipografia iguais às da release anterior, com o subtítulo e o código novos sem corte nem overflow.
  - [x] **EVIDENCE**: Arquivos e comandos na evidência abaixo.
  - [x] **IMPROVE**: A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  <!-- specsfy:evidence {"task":"T017","refs":["NFR-001","FR-001","FR-003","FR-004","FR-005","FR-006"],"files":["linux/docs/cli.md","linux/docs/en/cli.md","server/docs/cli.md","server/docs/en/cli.md","omarchy/docs/cli.md","omarchy/docs/en/cli.md","remote/docs/cli.md","remote/docs/en/cli.md","linux/docs/tui.md","linux/docs/en/tui.md","server/docs/tui.md","server/docs/en/tui.md","omarchy/docs/tui.md","omarchy/docs/en/tui.md","remote/docs/tui.md","remote/docs/en/tui.md","platforms/wsl/docs/cli.md","platforms/wsl/docs/en/cli.md","platforms/macos/docs/cli.md","platforms/macos/docs/en/cli.md","platforms/windows/docs/cli.md","platforms/windows/docs/en/cli.md","docs/comandos.md","docs/en/commands.md","docs/user/12-servico-web-api-e-mcp.md","docs/images/web/configuracoes.png","docs/images/web/inventario-item.png","docs/images/tui/manifest.json"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun run screenshots","exit":0}]} -->

- [x] T018 [TEST] Rodar a regressão completa e os gates sobre specs/in-progress/0043-service-help-web-fixes/spec.md — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, NFR-001, NFR-002 — Depends: T017
  - [x] **PREP**: Confirmar todas as tarefas anteriores verdes.
  - [x] **EXECUTE**: `bun run validate` três vezes seguidas, `bun run docs:coverage`, markdownlint e os gates da seção 13.
  - [x] **VERIFY**: 0 falhas nas três rodadas do `validate`; resultados no relatório do lote E.
  - [x] **VISUAL**: Não aplicável: a tarefa só roda verificações.
  - [x] **EVIDENCE**: Contagens no relatório do lote E e na seção 13.
  - [x] **IMPROVE**: Nenhum.
  <!-- specsfy:evidence {"task":"T018","refs":["US-001","US-002","US-003","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","FR-008","NFR-001","NFR-002"],"files":["specs/in-progress/0043-service-help-web-fixes/spec.md"],"commands":[{"run":"bun run validate","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

### 15. Ordem de execução

- Cada item: tarefa TEST (RED) → tarefa CODE (GREEN). Os oito itens são independentes; T017 depende de todas as tarefas CODE e T018 fecha.
- Caminho crítico: T002 → T017 → T018.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Nenhuma spec em andamento toca os mesmos arquivos.

#### Riscos

- Um serviço já rodando, iniciado por versão anterior, não tem o endereço no lock → o texto pede reinício em vez de dizer parado (AC-002).
- Mudar o canal do aviso poderia afetar o `upgrade` → o `upgrade` não muda (DEC-003).
- Esconder o módulo Serviço quebraria a paridade da 0031 → marcar com `access` (DEC-002).

#### Suposições

- Quem roda versão de pré-lançamento quer ser avisado das pré-lançamentos seguintes.

### 17. Decisões

- **DEC-001**: O endereço em uso vai no `service.lock`, depois do PID, porque o lock já é o sinal de serviço vivo e um leitor antigo lê só a primeira linha; só o dono do lock grava.
- **DEC-002**: `/modules` marca cada módulo com `access` em vez de esconder o Serviço, para manter a paridade da spec 0031 (AC-025) e dizer ao cliente o que a chave lê.
- **DEC-003**: Só o aviso de versão segue o canal gravado ou a regra da versão; o `upgrade` mantém o padrão `stable` da option `--channel`.
- **DEC-004**: `desktop` vira o sucessor só em `config.json`; `edition.json` segue a regra da 0026, que já decidiu esse arquivo.
- **DEC-005**: A web não mostra os endereços do serviço (lacuna antiga de paridade com a 0033); fica fora desta spec e vai ao orquestrador.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam (`bun run validate`, `bun run docs:coverage`).
- [x] Manuais, `INTERFACE.md` e capturas atualizados.
