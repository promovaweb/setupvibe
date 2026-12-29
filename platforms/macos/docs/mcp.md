# Servidor MCP

`{{bin}} mcp` sobe um servidor Model Context Protocol por stdio. Na edição macOS, o catálogo tem 32 tools, 6 resources e 1 prompt, listados por `{{bin}} mcp --list --json`. `{{bin}} mcp install` registra o servidor no Claude Code, no Codex e no OpenCode. O comando gravado leva a edição ativa, como `setupvibe macos mcp`.

## Configuração do cliente

```json
{ "mcpServers": { "setupvibe": { "command": "setupvibe", "args": ["macos", "mcp"] } } }
```

As tools que mexem na máquina rodam o CLI em outro processo e devolvem o envelope dele. As escritas começam por dry run; aplicar exige `dry_run: false` e, nas remoções, nas migrações e no `init` com etapas de sudo, `confirm: true` depois de mostrar o plano ao usuário. Nenhuma tool devolve valor de credencial nem pede senha: o servidor não tem terminal, então o sudo só funciona com uma regra sem senha.

## Tools

### Tool `about`

**Finalidade.** Versão, executável, runtime, plataforma e créditos do binário, como `{{bin}} about`.

**Entrada.** `edition`: opcional, uma das sete edições; o padrão é a edição usada ao subir o MCP, depois a salva, depois a nativa (`macos` num Mac).

**Saída.** Objeto com `bin`, `version`, `executable`, `runtime`, `platform` (`darwin`), `dataDir` e `credits`.

**Efeitos e permissões.** Só leitura. Não exige sudo.

**Recusas e limites.** Nenhuma recusa própria.

**Exemplos.**

- `{}`: identidade do binário
- `{"edition":"macos"}`: edição explícita
- `{"edition":"linux"}`: mesma resposta pela edição Linux
- `{"edition":"omarchy"}`: a identidade não depende da edição
- `{"edition":"remote"}`: funciona em qualquer sistema, sem conferir a máquina

### Tool `exit_codes`

**Finalidade.** Tabela de exit codes do processo.

**Entrada.** `edition`: opcional, uma das sete edições; o padrão é a edição usada ao subir o MCP, depois a salva, depois a nativa (`macos` num Mac).

**Saída.** Lista com `code`, `name` e `description` de cada código.

**Efeitos e permissões.** Só leitura. Não exige sudo.

**Recusas e limites.** Nenhuma recusa própria. A descrição de `EDITION_REQUIRED` lista as sete edições.

**Exemplos.**

- `{}`: tabela completa
- `{"edition":"macos"}`: edição explícita
- `{"edition":"remote"}`: a mesma tabela na Remote
- `{"edition":"linux"}`: a tabela é a mesma em todas as edições
- `{"edition":"windows"}`: também responde fora do Windows

### Tool `skill`

**Finalidade.** Documentação embutida, inteira ou por tópico, como `{{bin}} docs`.

**Entrada.** `topic`: opcional, um de `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory` ou `reference`. `edition`: opcional, uma das sete edições; o padrão é a edição usada ao subir o MCP, depois a salva, depois a nativa (`macos` num Mac).

**Saída.** Markdown do tópico ou da documentação inteira.

**Efeitos e permissões.** Só leitura. Não exige sudo.

**Recusas e limites.** Tópico fora da lista é recusado pela validação da entrada.

**Exemplos.**

- `{}`: documentação inteira
- `{"topic":"cli"}`: referência dos commands
- `{"topic":"inventory"}`: inventário do macOS
- `{"topic":"troubleshooting"}`: guia de diagnóstico
- `{"topic":"mcp","edition":"macos"}`: este catálogo

### Tool `config_list`

**Finalidade.** Todas as chaves de `settings.json` com o valor efetivo.

**Entrada.** `edition`: opcional, uma das sete edições; o padrão é a edição usada ao subir o MCP, depois a salva, depois a nativa (`macos` num Mac).

**Saída.** Objeto `file`, `exists` e `values`.

**Efeitos e permissões.** Só leitura. Não exige sudo.

**Recusas e limites.** `settings.json` inválido: `CONFIG` (3).

**Exemplos.**

- `{}`: todas as chaves
- `{"edition":"macos"}`: edição explícita
- `{"edition":"omarchy"}`: o arquivo é o mesmo na Omarchy
- `{"edition":"linux"}`: o arquivo é o mesmo em todas as edições
- `{"edition":"remote"}`: responde fora do Linux

### Tool `config_get`

**Finalidade.** Valor efetivo de uma chave de `settings.json`.

**Entrada.** `key`: obrigatório, chave em notação de ponto. `edition`: opcional, uma das sete edições; o padrão é a edição usada ao subir o MCP, depois a salva, depois a nativa (`macos` num Mac).

**Saída.** Objeto `key` e `value`.

**Efeitos e permissões.** Só leitura. Não exige sudo.

**Recusas e limites.** Chave ausente: `CONFIG` (3).

**Exemplos.**

- `{"key":"tui.theme"}`: paleta da TUI
- `{"key":"output.format"}`: formato padrão
- `{"key":"tui.language"}`: idioma da TUI
- `{"key":"shell.agentAliases"}`: aliases de agentes
- `{"key":"tui.initialTab","edition":"macos"}`: módulo inicial

### Tool `credentials_status`

**Finalidade.** Nomes salvos e origem da chave mestra, sem valores.

**Entrada.** `edition`: opcional, uma das sete edições; o padrão é a edição usada ao subir o MCP, depois a salva, depois a nativa (`macos` num Mac).

**Saída.** Objeto `file`, `exists`, `masterKeySource`, `count` e `names`.

**Efeitos e permissões.** Só leitura. Nenhuma tool devolve valor de credencial.

**Recusas e limites.** Nenhuma recusa própria; cofre ilegível aparece como lista vazia.

**Exemplos.**

- `{}`: estado do cofre
- `{"edition":"macos"}`: edição explícita
- `{"edition":"omarchy"}`: o cofre é o mesmo na Omarchy
- `{"edition":"linux"}`: o cofre é o mesmo em todas as edições
- `{"edition":"remote"}`: responde fora do Linux

### Tool `edition_skills`

**Finalidade.** Skills e grupos do catálogo por agente e escopo, como `{{bin}} skill`. As escritas começam por um dry run.

**Entrada.** `operation`: objeto com `action` igual a `list`, `install`, `update` ou `remove`; `id` (skill do catálogo ou grupo `promovaweb` ou `recommended`, obrigatório em `install` e `remove`); `agent` (`codex`, `claude-code`, `opencode` ou `antigravity-cli`, padrão `codex`); `scope` (`project` ou `user`, padrão `project`); nas escritas, `dry_run` (padrão `true`) e `confirm` (padrão `false`). `edition`: opcional, só as edições com catálogo.

**Saída.** O envelope do `{{bin}} skill` correspondente: relatório por skill ou o plano.

**Efeitos e permissões.** `install`, `update` e `remove` com `dry_run: false` gravam em `.agents/skills` ou `.claude/skills`, no projeto do servidor ou no home.

**Recusas e limites.** `dry_run: false` sem `confirm: true`: `USAGE` (2). Os outros códigos são os do `skill` no CLI. Falha devolve `{ ok: false, exitCode, error }`, com o mesmo código do CLI.

**Exemplos.**

- `{"operation":{"action":"list"}}`: skills do Codex no projeto
- `{"operation":{"action":"install","id":"herdrfy"}}`: plano de instalação
- `{"operation":{"action":"install","id":"herdrfy","dry_run":false,"confirm":true}}`: instala depois do aceite
- `{"operation":{"action":"update","agent":"claude-code","scope":"user"}}`: plano de atualização no Claude Code
- `{"operation":{"action":"remove","id":"recommended","agent":"opencode"}}`: plano de remoção

### Tool `edition_ecosystem`

**Finalidade.** Catálogo de CLIs da Promovaweb da edição e a instalação de um CLI. A instalação começa por um dry run.

**Entrada.** `operation`: objeto com `action` igual a `list` ou `install`; em `install`, `id` (`clickupfy`, `designfy`, `discordfy`, `inboundfy`, `pagespeedfy`, `specsfy`, `astrofy`, `ebookfy`, `mvpfy` ou `stacksfy`), `dry_run` (padrão `true`) e `confirm` (padrão `false`). `edition`: opcional, só as edições com catálogo.

**Saída.** Em `list`, o envelope de `{{bin}} list --category promovaweb`; em `install`, o de `{{bin}} install <id>`.

**Efeitos e permissões.** `install` com `dry_run: false` instala o CLI pelo mise na versão do catálogo.

**Recusas e limites.** `dry_run: false` sem `confirm: true`: `USAGE` (2). Sem `init`: `CONFIG` (3). Falha devolve `{ ok: false, exitCode, error }`, com o mesmo código do CLI.

**Exemplos.**

- `{"operation":{"action":"list"}}`: CLIs do catálogo
- `{"operation":{"action":"install","id":"specsfy"}}`: plano do Specsfy
- `{"operation":{"action":"install","id":"specsfy","dry_run":false,"confirm":true}}`: instala depois do aceite
- `{"operation":{"action":"install","id":"clickupfy"}}`: plano do ClickUpfy
- `{"operation":{"action":"list"},"edition":"macos"}`: edição explícita

### Tool `system`

**Finalidade.** O que o SetupVibe detectou neste Mac, como `{{bin}} system`.

**Entrada.** `edition`: opcional, uma das sete edições; o padrão é a edição usada ao subir o MCP, depois a salva, depois a nativa (`macos` num Mac).

**Saída.** `edition`, `system`, `name`, `version`, `arch`, `headless`, `variant` e `setupvibe1`.

**Efeitos e permissões.** Só leitura. Não exige sudo.

**Recusas e limites.** Fora de um Mac com a edição macOS: `UNSUPPORTED_SYSTEM` (11). Servidor rodando como root: `ROOT` (12). Falha devolve `{ ok: false, exitCode, error }`, com o mesmo código do CLI.

**Exemplos.**

- `{}`: sistema detectado
- `{"edition":"macos"}`: edição explícita
- `{"edition":"windows"}`: num Mac, sai com exitCode 11
- `{"edition":"linux"}`: num Mac, sai com exitCode 11 e indica `setupvibe macos`
- `{"edition":"remote"}`: num Mac, sai com exitCode 11

### Tool `list`

**Finalidade.** Itens do inventário com o status neste Mac, como `{{bin}} list`.

**Entrada.** `category`: opcional, uma categoria (`system`, `languages`, `terminal`, `shell`, `devops`, `network`, `ai`, `promovaweb`). `edition`: opcional, uma das sete edições; o padrão é a edição usada ao subir o MCP, depois a salva, depois a nativa (`macos` num Mac).

**Saída.** Lista de itens com `id`, `name`, `category`, `version` e `status`.

**Efeitos e permissões.** Só leitura. Não exige sudo.

**Recusas e limites.** Fora de um Mac com a edição macOS: `UNSUPPORTED_SYSTEM` (11). Servidor rodando como root: `ROOT` (12). Falha devolve `{ ok: false, exitCode, error }`, com o mesmo código do CLI.

**Exemplos.**

- `{}`: inventário inteiro
- `{"category":"ai"}`: agentes de IA
- `{"category":"languages"}`: linguagens
- `{"category":"promovaweb"}`: CLIs da Promovaweb
- `{"category":"devops","edition":"macos"}`: DevOps com edição explícita

### Tool `item`

**Finalidade.** Devolve a ficha de um item do inventário, com os mesmos dados de `show <item>`, da tela do item na TUI e da página própria do item na web (`/inventory/<id>`).

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp`, depois a salva, depois a nativa | Edição desta chamada: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. Sem o campo, vale a edição escolhida ao iniciar o `mcp`, depois a salva e depois a nativa do sistema |
| `id` | string | sim | – | Id do item, como devolvido pela tool `list` |

**Saída.** Envelope com `data.system` e `data.item`: descrição curta e longa (`details`), guia bilíngue embutido (`guide`, quando disponível, com `purpose`, `whatItDoes`, `howToUse`, `quickStart`, `tips` e `links`), `homepage`, `docs`, `status`, `method`, `version`, `installed`, `installedAt` com a origem, `binary`, comando de verificação (`verify`), `requires`, `requiredBy`, `bundles`, `actions` e `command`.

**Efeitos e permissões.** Só leitura. Não instala, não remove e não altera `selection.json`.

**Recusas e limites.** Id fora do inventário devolve exit code 6 (`NOT_FOUND`). Sistema sem suporte devolve exit code 11. `installedAt` e `binary` podem vir `null`.

**Exemplos.**

- **Explicar um item:** `item { "id": "composer" }` devolve a descrição longa para responder o que a ferramenta faz.
- **Achar o programa:** `item { "id": "docker" }` devolve `binary` com o caminho no `PATH`.
- **Ver o que depende dele:** `item { "id": "node" }` devolve `requiredBy` antes de sugerir uma remoção.
- **Saber quando entrou:** `item { "id": "jq" }` devolve `installedAt` e `installedAtSource`.
- **Montar o comando:** `item { "id": "claude-code" }` devolve `command` para a pessoa rodar no terminal.

### Tool `languages`

**Finalidade.** Mostra a escolha de versão de cada linguagem instalada pelo mise, como `languages list` (spec 0077).

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp`, depois a salva, depois a nativa | Edição desta chamada: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. Sem o campo, vale a edição escolhida ao iniciar o `mcp`, depois a salva e depois a nativa do sistema |

**Saída.** Envelope com `data.languages`, cada linha com `id`, `name`, `tool`, `choice`, `policy`, `value`, `recommended`, `effective`, `installed` e `pinned`.

**Efeitos e permissões.** Só leitura. Não consulta a rede.

**Recusas e limites.** Sistema sem suporte devolve exit code 11.

**Exemplos.**

- **Ver as escolhas:** `languages {}` devolve uma linha por linguagem.
- **Achar versão sem hash fixado:** `languages {}` mostra `pinned: false` nas escolhas fora da recomendada.
- **Saber a versão efetiva:** `languages {}` devolve `effective`, a versão que a máquina tem ou vai receber.
- **Comparar com o inventário:** `languages {}` devolve `recommended` ao lado de `effective`.
- **Antes de escolher:** `languages {}` dá os ids válidos para `language_versions` e `language_set`.

### Tool `language_versions`

**Finalidade.** Mostra as linhas estáveis que o mise conhece para uma linguagem, como `languages versions <id>`.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp`, depois a salva, depois a nativa | Edição desta chamada: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. Sem o campo, vale a edição escolhida ao iniciar o `mcp`, depois a salva e depois a nativa do sistema |
| `id` | string | sim | – | Id da linguagem, como `node`, `python` ou `dotnet` |

**Saída.** Envelope com `data.id`, `data.tool`, `data.recommended` e `data.lines`, cada linha com `line` e `latest`, da mais nova para a mais antiga.

**Efeitos e permissões.** Só leitura. Roda `mise ls-remote` e precisa de rede.

**Recusas e limites.** Id que não é linguagem instalada pelo mise devolve exit code 6 (`NOT_FOUND`). Falha do mise ou da rede devolve 5 (`NETWORK_OR_API`).

**Exemplos.**

- **Linhas do Node.js:** `language_versions { "id": "node" }` devolve `26`, `25`, `24`... com o patch mais novo.
- **Linhas do Python:** `language_versions { "id": "python" }` agrupa por maior.menor (`3.14`, `3.13`).
- **SDK do .NET:** `language_versions { "id": "dotnet" }` devolve as linhas `10`, `9`, `8`.
- **Escolher uma linha:** `language_versions { "id": "go" }` dá o `line` para usar em `language_set`.
- **Conferir uma versão exata:** `language_versions { "id": "ruby" }` mostra o patch mais novo de cada linha.

### Tool `language_set`

**Finalidade.** Grava a escolha de versão de uma linguagem, como `languages set <id> <choice>`. Não instala nada.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp`, depois a salva, depois a nativa | Edição desta chamada: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. Sem o campo, vale a edição escolhida ao iniciar o `mcp`, depois a salva e depois a nativa do sistema |
| `id` | string | sim | – | Id da linguagem, como `node` |
| `choice` | string | sim | – | `recommended`, `latest`, `line:<linha>` ou `exact:<versão>` |

**Saída.** Envelope com `data.id`, `data.choice`, `data.version`, `data.recommended`, `data.pinned`, `data.settings` e `data.next`, o comando que traz a versão.

**Efeitos e permissões.** Grava `languages.<edição>.<id>` em `settings.json`. Só `recommended` mantém a versão fixada e testada. Confere a escolha com o mise antes de gravar.

**Recusas e limites.** Escolha inválida, linha sem versão estável ou versão exata desconhecida devolvem exit code 2 (`USAGE`). Id fora das linguagens devolve 6. Falha do mise devolve 5.

**Exemplos.**

- **Ficar numa linha:** `language_set { "id": "node", "choice": "line:22" }` grava a linha e devolve `next`.
- **Versão exata:** `language_set { "id": "python", "choice": "exact:3.12.7" }` confere a versão no mise e grava.
- **Sempre a mais nova:** `language_set { "id": "go", "choice": "latest" }` resolve a mais nova estável.
- **Voltar ao padrão:** `language_set { "id": "node", "choice": "recommended" }` apaga a escolha.
- **Escolher e instalar:** `language_set` seguido da tool `install` com o mesmo id traz a versão.

### Tool `check`

**Finalidade.** Confere itens instalados contra as versões fixadas, como `{{bin}} check`.

**Entrada.** `items`: opcional, IDs a conferir; sem eles, a seleção. `edition`: opcional, uma das sete edições; o padrão é a edição usada ao subir o MCP, depois a salva, depois a nativa (`macos` num Mac).

**Saída.** Envelope de `{{bin}} check`, com `results`.

**Efeitos e permissões.** Só leitura. Não exige sudo.

**Recusas e limites.** Item ausente ou fora da versão: `PARTIAL` (10). Falha devolve `{ ok: false, exitCode, error }`, com o mesmo código do CLI.

**Exemplos.**

- `{}`: toda a seleção
- `{"items":["node"]}`: um item
- `{"items":["node","php"]}`: dois itens
- `{"items":["starship"]}`: o prompt
- `{"items":["docker"],"edition":"macos"}`: edição explícita

### Tool `bundles`

**Finalidade.** Lista os pacotes de instalação da edição (base, laravel, ai e outros) com instalados/total e o estado; com `id`, devolve um pacote com os itens na ordem e o status de cada um. Roda `{{bin}} bundle list` ou `{{bin}} bundle show <id>`.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp`, depois a salva, depois a nativa | Edição desta chamada: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server` |
| `id` | string | não | nenhum | Id do pacote, como `laravel`; sem ele, todos os pacotes |

**Saída.** Sem `id`, envelope com `data.bundles`: `id`, `name`, `description`, `icon`, `total`, `done`, `missing`, `outdated`, `failed` e `state` (`complete`, `partial`, `missing`, `attention` ou `unavailable`). Com `id`, `data.bundle` traz os mesmos campos, `details` (`purpose`, `whatItDoes`, `audience`, `included`, `configures` e `firstSteps`) e `items`.

**Efeitos e permissões.** Só leitura. Lê o inventário e a seleção; não exige sudo.

**Recusas e limites.** Pacote desconhecido devolve exit code 6 (`NOT_FOUND`) com `data.accepted`. Sistema sem suporte devolve 11. Windows e WSL não têm pacotes e não registram a tool.

**Exemplos.**

- **Ver todos os pacotes:** `bundles {}` devolve os pacotes da edição com o progresso.
- **Abrir um pacote:** `bundles { "id": "laravel" }` devolve os itens do Laravel com o status.
- **Achar o que falta:** `bundles {}` e o campo `missing` de cada pacote mostram o que instalar.
- **Pacote errado:** `bundles { "id": "java" }` devolve exit 6 com os ids aceitos em `data.accepted`.
- **Antes de instalar:** `bundles { "id": "ai" }` mostra os itens para a pessoa escolher o que tirar antes de `bundle_install`.

### Tool `bundle_install`

**Finalidade.** Instala os itens de um pacote que ainda faltam, pelo `install` do inventário, com plano por padrão. Roda `{{bin}} bundle install <id>`.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp`, depois a salva, depois a nativa | Edição desta chamada: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server` |
| `id` | string | sim | nenhum | Id do pacote, como `bundle list` mostra |
| `exclude` | array de string | não | nenhum | Itens do pacote que ficam de fora; vira `--exclude a,b` |
| `dry_run` | boolean | não | `true` | `true` devolve o plano; `false` instala |
| `force` | boolean | não | `false` | `true` reinstala itens que já passam no check |
| `confirm_security` | boolean | não | nenhum | A pessoa aprovou firewall e SSH do pacote Segurança; repassa `--confirm-security` |

**Saída.** Envelope de `install` (`data.dryRun` e `data.steps` no plano; `data.results` e `data.log` na execução) com `data.bundle`: `id`, `name`, `targets`, `excluded` e `state`. Pacote completo devolve `steps: []` e exit 0.

**Efeitos e permissões.** Com `dry_run: true`, nada muda. Com `false`, instala pelo método de cada item, pode usar `sudo` e rede, grava o log e atualiza `selection.json`.

**Recusas e limites.** Sem `init` devolve 3 (`CONFIG`). Item de `exclude` fora do pacote devolve 2 (`USAGE`); pacote desconhecido, 6 (`NOT_FOUND`); falha parcial, 10; sistema sem suporte, 11; `sudo` com senha, 13. Todos marcam `isError`. Itens desatualizados ficam para `update`.

**Exemplos.**

- **Planejar:** `bundle_install { "id": "laravel" }` devolve o plano do que falta, sem instalar.
- **Instalar:** `bundle_install { "id": "laravel", "dry_run": false }` instala e devolve `results`.
- **Tirar itens:** `bundle_install { "id": "ai", "exclude": ["kimi", "hermes"] }` planeja o pacote sem dois itens.
- **Reinstalar:** `bundle_install { "id": "base", "dry_run": false, "force": true }` refaz o pacote mesmo com o check passando.
- **Pacote completo:** `bundle_install { "id": "python" }` num pacote completo devolve `steps: []` e nada a instalar.

### Tool `install`

**Finalidade.** Instala itens do inventário; é dry run salvo `dry_run: false`.

**Entrada.** `items`: obrigatório, IDs do inventário; com `external`, uma ferramenta do mise. `dry_run`: padrão `true`. `force`: reinstala o que já passa. `confirm_security`: aceito, sem efeito no macOS. `external`: `items` traz uma ferramenta fora do inventário. `edition`: opcional, uma das sete edições; o padrão é a edição usada ao subir o MCP, depois a salva, depois a nativa (`macos` num Mac).

**Saída.** Envelope de `{{bin}} install <items>`.

**Efeitos e permissões.** Com `dry_run: false`, instala e atualiza `selection.json`. Usa sudo quando o método exige; sem terminal, só com regra sem senha.

**Recusas e limites.** Sem `init`: `CONFIG` (3). Passo com falha: `PARTIAL` (10). sudo que pede senha: `SUDO_PASSWORD` (13). Falha devolve `{ ok: false, exitCode, error }`, com o mesmo código do CLI.

**Exemplos.**

- `{"items":["docker"]}`: plano
- `{"items":["docker"],"dry_run":false}`: instala
- `{"items":["terraform@1.13.4"],"external":true}`: plano de ferramenta externa
- `{"items":["node"],"force":true,"dry_run":false}`: reinstala
- `{"items":["go","rust"],"edition":"macos"}`: plano com edição explícita

### Tool `remove`

**Finalidade.** Remove itens do inventário; precisa de `confirm: true` fora do dry run.

**Entrada.** `items`: obrigatório. `dry_run`: padrão `true`. `confirm`: o usuário aceitou a remoção. `include_native`: remove também os pacotes do Homebrew. `force`: remove item adotado ou exigido por outro. `external`: `items` traz uma ferramenta de `install --external`. `edition`: opcional, uma das sete edições; o padrão é a edição usada ao subir o MCP, depois a salva, depois a nativa (`macos` num Mac).

**Saída.** Envelope de `{{bin}} remove <items>`.

**Efeitos e permissões.** Com `dry_run: false` e `confirm: true`, remove e atualiza `selection.json`.

**Recusas e limites.** Remoção real sem `confirm: true`: `USAGE` (2). Passo com falha: `PARTIAL` (10). Falha devolve `{ ok: false, exitCode, error }`, com o mesmo código do CLI.

**Exemplos.**

- `{"items":["go"]}`: plano
- `{"items":["go"],"dry_run":false,"confirm":true}`: remove depois do aceite
- `{"items":["imagemagick"],"include_native":true}`: plano com Homebrew
- `{"items":["terraform"],"external":true,"dry_run":false,"confirm":true}`: remove ferramenta externa
- `{"items":["node"],"force":true}`: plano forçado

### Tool `update`

**Finalidade.** Atualiza itens cuja versão fixada mudou; é dry run salvo `dry_run: false`.

**Entrada.** `dry_run`: padrão `true`. `confirm_security`: aceito, sem efeito no macOS. `edition`: opcional, uma das sete edições; o padrão é a edição usada ao subir o MCP, depois a salva, depois a nativa (`macos` num Mac).

**Saída.** Envelope de `{{bin}} update`, com `outdated`.

**Efeitos e permissões.** Com `dry_run: false`, reinstala os desatualizados.

**Recusas e limites.** Sem `init`: `CONFIG` (3). Passo com falha: `PARTIAL` (10). Falha devolve `{ ok: false, exitCode, error }`, com o mesmo código do CLI.

**Exemplos.**

- `{}`: plano
- `{"dry_run":false}`: atualiza
- `{"edition":"macos"}`: plano com edição explícita
- `{"dry_run":true}`: plano explícito
- `{"dry_run":false,"edition":"macos"}`: atualiza com edição explícita

### Tool `upgrade`

**Finalidade.** Consulta o arquivo `SEMVER` na raiz da branch `v2` no GitHub (com `version.json` como reserva para `minimum` e `changelog`), mostra o plano de atualização em `dry_run` e substitui o binário compilado pela release `v<SEMVER>` conferida pelo `SHA256SUMS`.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp`, depois a salva, depois a nativa | Edição desta chamada: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. |
| `dry_run` | boolean | não | `true` | `true` devolve o plano (`--dry-run`) sem baixar nem alterar o binário; `false` executa a atualização mediante `confirm: true`. |
| `confirm` | boolean | não | `false` | Confirma a substituição do binário quando `dry_run` é `false`. |
| `check` | boolean | não | `false` | Repassa `--check` ao CLI e apenas informa se há versão mais nova no `SEMVER`. |
| `channel` | enum | não | nenhum | Canal de reserva em `version.json` (`stable` ou `beta`). |

**Saída.** Envelope com `data.current`, `data.latest`, `data.updateAvailable`, `data.source` e `data.steps` no plano ou `data.upgraded`, `data.path` e `data.signature` após substituir o binário.

**Efeitos e permissões.** Com `dry_run: true` ou `check: true`, apenas consulta a rede e grava o cache de atualização. Com `dry_run: false` e `confirm: true`, baixa o binário da release `v<SEMVER>`, valida `SHA256SUMS` (e Sigstore se `cosign` estiver instalado) e substitui o executável atomicamente; exige escrita no diretório do binário.

**Recusas e limites.** Sem `confirm: true` para `dry_run: false` devolve 2 (`USAGE`). Rodando a partir do código-fonte devolve 2 (`USAGE`). Falha de rede, checksum divergente ou assinatura inválida devolvem 5 (`NETWORK_OR_API`). Sem permissão de escrita devolve 7 (`PERMISSION`). Plataforma sem asset devolve 11 (`UNSUPPORTED_SYSTEM`).

**Exemplos.**

- **Conferir se há versão nova:** `upgrade { "check": true }` consulta `SEMVER` e devolve `current`, `latest` e `updateAvailable`.
- **Ver o plano sem alterar o binário:** `upgrade {}` roda com `dry_run: true` e devolve os passos de download, verificação e troca.
- **Aplicar a atualização confirmada:** `upgrade { "dry_run": false, "confirm": true }` baixa a release `v<SEMVER>`, valida `SHA256SUMS` e substitui o executável.
- **Testar recusa sem confirmação:** `upgrade { "dry_run": false }` devolve erro de uso pedindo `confirm: true`.
- **Usar canal beta como reserva:** `upgrade { "check": true, "channel": "beta" }` informa `--channel beta` para `version.json`.

### Tool `health`

**Finalidade.** Só os achados do SetupVibe (pré-requisitos, itens, shell, restos do SetupVibe 1), sem as checagens de runtime.

**Entrada.** `edition`: opcional, uma das sete edições; o padrão é a edição usada ao subir o MCP, depois a salva, depois a nativa (`macos` num Mac).

**Saída.** Objeto `ok` e `findings` (`id`, `level`, `text`, `fix`).

**Efeitos e permissões.** Só leitura. Não exige sudo.

**Recusas e limites.** Fora de um Mac com a edição macOS: `UNSUPPORTED_SYSTEM` (11). Servidor rodando como root: `ROOT` (12). No macOS, os achados são os comuns, os mesmos da edição Linux, não as unidades nativas do `doctor`. Falha devolve `{ ok: false, exitCode, error }`, com o mesmo código do CLI.

**Exemplos.**

- `{}`: achados
- `{"edition":"macos"}`: edição explícita
- `{"edition":"windows"}`: num Mac, sai com exitCode 11
- `{"edition":"linux"}`: num Mac, sai com exitCode 11 e indica `setupvibe macos`
- `{"edition":"server"}`: num Mac, sai com exitCode 11

### Tool `doctor`

**Finalidade.** Roda `{{bin}} doctor`: no macOS, as unidades nativas (Command Line Tools, Git, Zsh, mise, Starship, perfil do Zsh, Tailscale e sessão).

**Entrada.** `edition`: opcional, uma das sete edições; o padrão é a edição usada ao subir o MCP, depois a salva, depois a nativa (`macos` num Mac).

**Saída.** Envelope de `{{bin}} doctor`, com `findings` e `nextAction`.

**Efeitos e permissões.** Só leitura: nunca passa `--fix`.

**Recusas e limites.** Unidade pendente: o código dela ou `PARTIAL` (10). Falha devolve `{ ok: false, exitCode, error }`, com o mesmo código do CLI.

**Exemplos.**

- `{}`: unidades nativas
- `{"edition":"macos"}`: edição explícita
- `{"edition":"windows"}`: num Mac, sai com exitCode 11
- `{"edition":"linux"}`: num Mac, sai com exitCode 11 e indica `setupvibe macos`
- `{"edition":"remote"}`: num Mac, sai com exitCode 11

### Tool `report`

**Finalidade.** Relatório em Markdown deste Mac para uma issue, sem segredos.

**Entrada.** `edition`: opcional, uma das sete edições; o padrão é a edição usada ao subir o MCP, depois a salva, depois a nativa (`macos` num Mac).

**Saída.** Envelope com `data.markdown`.

**Efeitos e permissões.** Só leitura. Não exige sudo.

**Recusas e limites.** Falha devolve `{ ok: false, exitCode, error }`, com o mesmo código do CLI.

**Exemplos.**

- `{}`: relatório
- `{"edition":"macos"}`: edição explícita
- `{"edition":"windows"}`: num Mac, sai com exitCode 11
- `{"edition":"linux"}`: num Mac, sai com exitCode 11 e indica `setupvibe macos`
- `{"edition":"remote"}`: num Mac, sai com exitCode 11

### Tool `init`

**Finalidade.** Confere e prepara o kit nativo; é dry run salvo `dry_run: false`.

**Entrada.** `dry_run`: padrão `true`. `confirm`: padrão `false`; o usuário viu o plano e libera as etapas com sudo, e a tool repassa `--allow-elevation`. Os campos `user`, `ssh_key` e `nopasswd` existem só no `init` da Remote: com o servidor iniciado por `setupvibe macos mcp`, não aparecem no schema; sem edição na partida, enviá-los numa chamada do macOS devolve `USAGE` (2) antes de rodar o CLI. `edition`: opcional, uma das sete edições; o padrão é a edição usada ao subir o MCP, depois a salva, depois a nativa (`macos` num Mac).

**Saída.** Envelope de `{{bin}} init`, com `findings`, `steps` e `nextAction`. Com `dry_run: false` sem `confirm`, o envelope é o do plano, com `dryRun: true` e o campo `elevation`, que pede para mostrar o plano e mandar `confirm: true`.

**Efeitos e permissões.** Com `dry_run: false` sem `confirm`, nada muda: a tool roda o `--dry-run` e devolve o plano. Com `dry_run: false` e `confirm: true`, roda `init --allow-elevation`: repara mise, Starship e o perfil do Zsh e instala Command Line Tools, Homebrew e o cask do Tailscale. O servidor não tem terminal, então as etapas com sudo só passam com uma regra sem senha.

**Recusas e limites.** Unidade pendente: `PARTIAL` (10). sudo que pede senha: `SUDO_PASSWORD` (13). Trava ocupada: `LOCKED` (30). Falha devolve `{ ok: false, exitCode, error }`, com o mesmo código do CLI.

**Exemplos.**

- `{}`: plano
- `{"dry_run":false}`: sem `confirm`, devolve o plano com o aviso `elevation`
- `{"dry_run":false,"confirm":true}`: aplica com `--allow-elevation` depois do aceite
- `{"edition":"macos","user":"ana"}`: com o servidor iniciado sem edição, sai com exitCode 2
- `{"dry_run":true,"edition":"macos"}`: plano explícito

### Tool `migrate`

**Finalidade.** Leva um Mac do SetupVibe 1 para o 2; é dry run salvo `dry_run: false` com `confirm: true`.

**Entrada.** `dry_run`: padrão `true`. `confirm`: o usuário aceitou. `remove_legacy`: lista com `go`, `rbenv`, `npm-global`, `nodesource` ou `all`. `edition`: opcional, uma das sete edições; o padrão é a edição usada ao subir o MCP, depois a salva, depois a nativa (`macos` num Mac).

**Saída.** Envelope de `{{bin}} migrate`.

**Efeitos e permissões.** Com `dry_run: false` e `confirm: true`, converte os arquivos e remove as duplicidades listadas.

**Recusas e limites.** Execução real sem `confirm: true`: `USAGE` (2). Passo com falha: `PARTIAL` (10). Falha devolve `{ ok: false, exitCode, error }`, com o mesmo código do CLI.

**Exemplos.**

- `{}`: plano
- `{"dry_run":false,"confirm":true}`: converte depois do aceite
- `{"dry_run":false,"confirm":true,"remove_legacy":["go"]}`: converte e remove o Go antigo
- `{"remove_legacy":["all"]}`: plano com todas as duplicidades
- `{"dry_run":false}`: sem confirm, sai com exitCode 2

### Tool `migration_status`

**Finalidade.** Diz se a migração do SetupVibe 1 é possível nesta edição e o que ela mudaria. É a mesma leitura da tela Migração da TUI e da página `/migrate` da web, e de `GET /api/v1/migration`.

**Entrada.**

`edition`: opcional, uma das sete edições; o padrão é a edição usada ao subir o MCP, depois a salva, depois a nativa (`macos` num Mac).

**Saída.** `ok`, `available` e `reason` (`available`, `not-found`, `migrated` ou `no-capability`), `edition`, `target` (a edição do SetupVibe 2 que assume a instalação), `v1` com `found`, `edition` e `traces`, `files` (caminho, ação e quantas linhas vão para o `.local`), `moved` com as linhas de `~/.zshrc` e `~/.tmux.conf` que vão para os `.local`, segredos como `****`, `duplicates` (o que `--remove-legacy` remove), `linuxbrew`, `migrated` com a data da migração anterior e `command`, o comando do terminal. Caminhos dentro do home saem como `~/`.

**Efeitos e permissões.** Só leitura. Não roda o `migrate` nem escreve arquivo.

**Recusas e limites.** Não recusa: sem SetupVibe 1 devolve `reason: "not-found"` e, depois da migração, `reason: "migrated"`. A execução fica com a tool `migrate`.

**Exemplos.**

- **Saber se há o que migrar:** `migration_status {}` devolve `available` e `reason`.
- **Ver as linhas que mudam de arquivo:** `migration_status {}` devolve `moved.zshrc` com `export GITHUB_TOKEN=****` mascarado.
- **Escolher as duplicatas:** `migration_status {}` lista em `duplicates` os ids aceitos por `remove_legacy` da tool `migrate`.
- **Conferir depois de migrar:** `migration_status {}` devolve `reason: "migrated"` e `migrated.at`.
- **Perguntar por outra edição:** `migration_status { "edition": "omarchy" }` devolve `reason: "no-capability"`.

### Tool `logs`

**Finalidade.** Execuções recentes e os eventos de uma delas.

**Entrada.** `run`: opcional, nome do arquivo de log; sem ele, a mais nova. `edition`: opcional, uma das sete edições; o padrão é a edição usada ao subir o MCP, depois a salva, depois a nativa (`macos` num Mac).

**Saída.** Objeto `runs`, `run`, `events` (`item`, `action`, `status`, `message`) e `failed`.

**Efeitos e permissões.** Só leitura. Não exige sudo.

**Recusas e limites.** Execução desconhecida: `ok: false` com a lista `runs`. Fora de um Mac com a edição macOS: `UNSUPPORTED_SYSTEM` (11). Servidor rodando como root: `ROOT` (12).

**Exemplos.**

- `{}`: a execução mais nova
- `{"run":"2026-12-06T10-00-00-auto.log"}`: uma execução
- `{"edition":"macos"}`: edição explícita
- `{"run":"2026-12-05T09-30-00-install.log"}`: outra execução
- `{"run":"nao-existe.log"}`: devolve a lista runs

### Tool `tailscale`

**Finalidade.** Cliente local do Tailscale: esta máquina, tailnet, pares com tipo de conexão, serve e saúde.

**Entrada.** `edition`: opcional, uma das sete edições; o padrão é a edição usada ao subir o MCP, depois a salva, depois a nativa (`macos` num Mac).

**Saída.** Objeto com `installed`, o estado, os pares e os avisos; `installed: false` sem o CLI do app.

**Efeitos e permissões.** Só leitura, sem a API da Tailscale.

**Recusas e limites.** Fora de um Mac com a edição macOS: `UNSUPPORTED_SYSTEM` (11). Servidor rodando como root: `ROOT` (12). Falha devolve `{ ok: false, exitCode, error }`, com o mesmo código do CLI.

**Exemplos.**

- `{}`: estado da tailnet
- `{"edition":"macos"}`: edição explícita
- `{"edition":"windows"}`: num Mac, sai com exitCode 11
- `{"edition":"linux"}`: num Mac, sai com exitCode 11 e indica `setupvibe macos`
- `{"edition":"server"}`: num Mac, sai com exitCode 11

### Tool `machine`

**Finalidade.** Uma leitura deste Mac: host, kernel, CPU em um segundo, carga, memória, discos e processos.

**Entrada.** `processes`: inteiro de 0 a 50, padrão 8. `edition`: opcional, uma das sete edições; o padrão é a edição usada ao subir o MCP, depois a salva, depois a nativa (`macos` num Mac).

**Saída.** Objeto `info` e `live`. No macOS, swap, rede e disco por segundo e temperatura ficam vazios.

**Efeitos e permissões.** Só leitura. Não exige sudo.

**Recusas e limites.** Fora de um Mac com a edição macOS: `UNSUPPORTED_SYSTEM` (11). Servidor rodando como root: `ROOT` (12).

**Exemplos.**

- `{}`: leitura com 8 processos
- `{"processes":0}`: sem processos
- `{"processes":20}`: 20 processos
- `{"processes":50,"edition":"macos"}`: máximo
- `{"edition":"macos"}`: edição explícita

### Tool `ansible_projects`

**Finalidade.** Lê os projetos Ansible desta máquina: ambientes, grupos, máquinas, variáveis, nomes dos segredos, senhas abertas nos arquivos, estado das chaves, playbooks, histórico de execuções, roles e coleções, módulos, modelos prontos e diagnóstico. Nunca traz o valor de um segredo nem uma chave.

**Entrada.**

- `resource`: `projects`, `project`, `inventory`, `host`, `secrets`, `secret_scan`, `keys`, `doctor`, `playbooks`, `playbook`, `runs`, `run`, `galaxy`, `modules`, `module`, `templates` ou `template`; obrigatório: sim; padrão: nenhum. O que ler.
- `project`: string; obrigatório: não; padrão: nenhum. Nome do projeto; dispensável quando só há um, menos em `project`, que o exige. Não vale em `projects`, `run`, `templates` nem `template`.
- `environment`: string; obrigatório: não; padrão: nenhum. Só em `inventory`, `host`, `secrets` e `playbook`: ambiente do projeto; dispensável quando ele só tem um.
- `host`: string; obrigatório: não; padrão: nenhum. Só em `host`, e obrigatório nele, e em `secrets`: máquina do inventário.
- `group`: string; obrigatório: não; padrão: nenhum. Só em `secrets`: grupo dono dos segredos. Não combina com `host`.
- `file`: string; obrigatório: não; padrão: nenhum. Só em `playbook`, e obrigatório nele: caminho do playbook dentro do projeto.
- `status`: `running`, `succeeded`, `failed`, `cancelled`, `timed_out` ou `interrupted`; obrigatório: não; padrão: nenhum. Só em `runs`: filtra execuções pelo estado.
- `limit`: integer; obrigatório: não; padrão: `50`. Em `runs`, máximo de execuções devolvidas; em `modules`, módulos por página. De 1 a 200.
- `search`: string; obrigatório: não; padrão: nenhum. Só em `modules`: palavras do nome ou do resumo, em inglês.
- `page`: integer; obrigatório: não; padrão: `1`. Só em `modules`: página, a partir de 1.
- `module`: string; obrigatório: não; padrão: nenhum. Só em `module`, e obrigatório nele: nome completo, como `community.general.ufw`.
- `template`: string; obrigatório: não; padrão: nenhum. Só em `template`, e obrigatório nele: id obtido em `templates`.
- `execution`: string; obrigatório: não; padrão: nenhum. Só em `run`, e obrigatório nele: identificador da execução obtido em `runs`.
- `since`: string; obrigatório: não; padrão: nenhum. Só em `runs` e `run`: filtra por duração relativa (`15m`, `1h`, `1d`) ou data ISO-8601.
- `max_events`: integer; obrigatório: não; padrão: `100`. Só em `run`: máximo de eventos mais novos devolvidos, de 1 a 200.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com o mesmo `data` do comando: `projects` (`ansible project list`), `project` (`project show`), `inventory` (`inventory show`), `host` (`host show`), `secrets` (`secret list`), `secret_scan` (`secret scan`), `keys` (`key list`), `doctor`, `playbooks` (`playbook list`), `playbook` (`playbook show`), `runs` (`history list`), `run` (`history show`), `galaxy` (`galaxy list`), `modules` (`module list`), `module` (`module show`), `templates` (`template list`) e `template` (`template show`). Em `run`, os eventos vêm dos mais novos até `max_events` (padrão 100, máximo 200) e com teto de 64 KiB; quando há corte, `eventsTruncated` fica `true`. No lugar do valor de um segredo vem `(secret)`.

**Efeitos e permissões.** Só leitura. Lê a pasta do projeto, o cofre e o histórico do SetupVibe pela conta que roda o servidor. `inventory`, `host`, `playbook`, `galaxy`, `modules` e `module` precisam do Ansible instalado; `playbooks` lê apenas os YAML, e `templates` e `template` vêm no binário. Não conecta nas máquinas nem usa a rede.

**Recusas e limites.** O valor de um segredo e a chave não passam por aqui porque o agente os veria, e a conversa poderia guardá-los. Para ver um valor, a pessoa usa `ansible secret show --reveal` no terminal. Campo de outro `resource`, campo obrigatório que falta, `since` inválido ou `group` com `host` devolve `2`. Nome curto em `module` devolve `2`. Projeto, ambiente, máquina, playbook, execução, módulo ou modelo que não existe, ou Ansible ausente, devolve `6`. A primeira busca em `modules` pode levar alguns segundos. `doctor` devolve `3` quando há um problema, com a lista completa.

**Exemplos.**

- **Listar os projetos:** `ansible_projects { "resource": "projects" }` traz o nome, a pasta e os ambientes de cada um.
- **Ver as máquinas:** `ansible_projects { "resource": "inventory", "project": "infra", "environment": "production" }` traz máquinas, grupos e nomes de segredos.
- **Ver uma máquina:** `ansible_projects { "resource": "host", "host": "web-01" }` traz as variáveis em uso e o arquivo de cada uma.
- **Listar os playbooks:** `ansible_projects { "resource": "playbooks", "project": "infra" }` lista os playbooks e os alvos sem chamar o Ansible.
- **Ver um playbook:** `ansible_projects { "resource": "playbook", "project": "infra", "environment": "production", "file": "playbooks/site.yml" }` traz tarefas, tags e máquinas alcançadas sem conectar.
- **Consultar o histórico:** `ansible_projects { "resource": "runs", "project": "infra", "status": "failed", "since": "24h" }` lista as execuções com falha das últimas 24 horas.
- **Ver eventos de uma execução:** `ansible_projects { "resource": "run", "execution": "0194b1a2-0000-7000-8000-000000000001", "max_events": 50 }` traz os 50 eventos mais novos mascarados.
- **Achar senhas abertas:** `ansible_projects { "resource": "secret_scan", "project": "infra" }` traz o arquivo, a linha e o motivo, sem o valor.
- **Conferir as chaves:** `ansible_projects { "resource": "keys", "project": "infra" }` diz se cada chave abre os arquivos e quando foi copiada.
- **Diagnosticar:** `ansible_projects { "resource": "doctor", "project": "infra" }` traz os problemas com a solução de cada um.
- **Ver o que falta instalar:** `ansible_projects { "resource": "galaxy", "project": "infra" }` traz as roles e as coleções, com `missing` no que foi pedido e não está instalado.
- **Procurar um módulo:** `ansible_projects { "resource": "modules", "project": "infra", "search": "firewall", "limit": 20 }` traz até 20 módulos com o resumo de cada um.
- **Ler as opções de um módulo:** `ansible_projects { "resource": "module", "module": "ansible.builtin.user" }` traz opções, padrões, valores aceitos e exemplos.
- **Conhecer um modelo:** `ansible_projects { "resource": "template", "template": "vps-setup" }` traz variáveis, nomes dos segredos, tarefas e avisos.

### Tool `ansible_action`

**Finalidade.** Registra ou cria um projeto Ansible, muda máquinas, grupos e variáveis abertas, gera um segredo que falta, cifra um valor aberto, testa a conexão, lê dados de uma máquina, confere sintaxe, simula, executa, repete ou cancela playbooks, executa comandos avulsos, instala, atualiza ou remove roles e coleções, confere e corrige os arquivos e aplica um modelo. Simula (devolve o plano) por padrão.

**Entrada.**

- `resource`: `project`, `host`, `group`, `variable`, `secret`, `connection`, `playbook`, `adhoc`, `galaxy`, `lint` ou `template`; obrigatório: sim; padrão: nenhum. O que mudar, alcançar ou executar.
- `action`: `add`, `init`, `set`, `remove`, `generate`, `protect`, `ping`, `facts`, `syntax`, `simulate`, `run`, `retry`, `cancel`, `install`, `upgrade`, `fix` ou `apply`; obrigatório: sim; padrão: nenhum. O que fazer: `add` ou `init` em `project`; `add`, `set` ou `remove` em `host`; `add` ou `remove` em `group`; `set` ou `remove` em `variable`; `generate` ou `protect` em `secret`; `ping` ou `facts` em `connection`; `syntax`, `simulate`, `run`, `retry` ou `cancel` em `playbook`; `run` em `adhoc`; `install`, `upgrade` ou `remove` em `galaxy`; `run` ou `fix` em `lint`; `apply` em `template`.
- `project`: string; obrigatório: não; padrão: nenhum. Nome do projeto; dispensável quando só há um. Não vale em `project`, que usa `name`.
- `environment`: string; obrigatório: não; padrão: nenhum. Ambiente do projeto; dispensável quando ele só tem um. Não vale em `project`, `playbook retry`, `playbook cancel`, `galaxy` nem `lint`.
- `host`: string; obrigatório: não; padrão: nenhum. Obrigatório em `host` e em `connection facts`: a máquina. Em `variable` e `secret`, a máquina dona do valor.
- `group`: string; obrigatório: não; padrão: nenhum. Obrigatório em `group`: o grupo. Em `variable` e `secret`, o grupo dono do valor. Não combina com `host`.
- `name`: string; obrigatório: não; padrão: nenhum. Nome da variável ou do segredo; obrigatório em `variable` e em `secret protect`. Em `project`, o nome do cadastro; sem ele, vale o da pasta. Obrigatório em `galaxy remove`: a role ou a coleção. `galaxy install` e `upgrade` não aceitam nome.
- `path`: string; obrigatório: não; padrão: nenhum. Só em `project`, e obrigatório nele: a pasta, começando com `/` ou `~/`.
- `environments`: array; obrigatório: não; padrão: nenhum. Só em `project init`: ambientes a criar; sem ele, `production`.
- `address`: string; obrigatório: não; padrão: nenhum. Só em `host add` e `host set`: IP ou nome de host.
- `user`: string; obrigatório: não; padrão: nenhum. Só em `host add` e `host set`: conta do SSH.
- `port`: integer; obrigatório: não; padrão: nenhum. Só em `host add` e `host set`: porta do SSH, de 1 a 65535.
- `groups`: array; obrigatório: não; padrão: nenhum. Só em `host add` e `host set`: grupos que já existem e recebem a máquina.
- `remove_groups`: array; obrigatório: não; padrão: nenhum. Só em `host set`: grupos de onde a máquina sai.
- `parent`: string; obrigatório: não; padrão: nenhum. Só em `group add`: grupo que passa a conter o novo.
- `value`: string; obrigatório: não; padrão: nenhum. Só em `variable set`, e obrigatório nele: um valor aberto, nunca um segredo.
- `as`: `become` ou `ssh`; obrigatório: não; padrão: nenhum. Só em `secret generate`, no lugar de `name`: a senha do sudo ou a do login.
- `length`: integer; obrigatório: não; padrão: nenhum. Só em `secret generate`: quantas letras e números, de 12 a 512; sem ele, 32.
- `file`: string; obrigatório: não; padrão: nenhum. Obrigatório em `secret protect` e em `playbook syntax`, `simulate` e `run`: caminho do arquivo dentro do projeto. Em `template apply`, nome do playbook a criar em `playbooks/`; sem ele, vale o id do modelo.
- `line`: integer; obrigatório: não; padrão: nenhum. Só em `secret protect`: linha do nome, quando ele se repete no arquivo.
- `to`: string; obrigatório: não; padrão: nenhum. Só em `secret protect`: nome do segredo; sem ele, vale o da variável.
- `limit`: string; obrigatório: não; padrão: nenhum. Só em `connection ping` e em `playbook simulate` e `run`: só estas máquinas ou grupos, como `web` ou `web:!web-02`.
- `expect`: string; obrigatório: não; padrão: nenhum. O `digest` do plano que a pessoa leu: recusa gravar se os arquivos mudaram desde então. Não vale em `project`, `connection`, `playbook`, `adhoc` nem `lint run`.
- `execution`: string; obrigatório: não; padrão: nenhum. Obrigatório em `playbook retry` e `playbook cancel`: identificador da execução obtido em `ansible_projects` com `resource: "runs"`.
- `tags`: array; obrigatório: não; padrão: nenhum. Só em `playbook simulate` e `run`: executa apenas tarefas com estas tags.
- `skip_tags`: array; obrigatório: não; padrão: nenhum. Só em `playbook simulate` e `run`: pula tarefas com estas tags.
- `vars`: array ou object; obrigatório: não; padrão: nenhum. Só em `playbook simulate` e `run`: variáveis extras como lista `name=value` ou mapa chave-valor. Recusa segredos.
- `start_at`: string; obrigatório: não; padrão: nenhum. Só em `playbook simulate` e `run`: começa na tarefa com este nome exato.
- `timeout`: integer; obrigatório: não; padrão: `3600`. Só em `playbook simulate`, `run`, `retry` e `adhoc run`: tempo limite em segundos, de 1 a 86400.
- `diff`: boolean; obrigatório: não; padrão: `false`. Só em `playbook run`: mostra diferenças de arquivo durante a execução.
- `target`: string; obrigatório: não; padrão: nenhum. Obrigatório em `adhoc run`: padrão de máquinas ou grupos, como `all`, `web` ou `web-01`. Em `template apply`, o grupo ou a máquina do playbook; dispensável quando o ambiente só tem um grupo.
- `module`: string; obrigatório: não; padrão: `command`. Só em `adhoc run`: módulo do Ansible a executar.
- `args`: string; obrigatório: não; padrão: nenhum. Só em `adhoc run`: argumentos do módulo. Recusa segredos.
- `kind`: `role` ou `collection`; obrigatório: não; padrão: nenhum. Só em `galaxy remove`, e obrigatório nele: o que remover.
- `folder`: string; obrigatório: não; padrão: nenhum. Só em `galaxy remove`: pasta que guarda o item, quando ele está em mais de uma.
- `rules`: array; obrigatório: não; padrão: todas. Só em `lint fix`: regras a corrigir. O YAML é sempre reformatado.
- `template`: string; obrigatório: não; padrão: nenhum. Só em `template apply`, e obrigatório nele: id obtido em `ansible_projects` com `resource: "templates"`.
- `variables`: object; obrigatório: não; padrão: nenhum. Só em `template apply`: variáveis do modelo, por nome, com listas como listas. Recusa segredos.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. Quando `true` (padrão), devolve só o plano sem conectar nem mudar nada.
- `confirm`: boolean; obrigatório: não; padrão: `false`. Precisa ser `true` junto com `dry_run: false` para aplicar ou executar (exceto `playbook syntax` e `lint run`, que são só leitura).

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Com `dry_run: true` (padrão), devolve só o plano sem conectar nas máquinas: diferença de arquivos com `digest` (em edições locais) ou máquinas alcançadas, tarefas, tags, variáveis e avisos (em `playbook` e `adhoc`). Em `galaxy`, o plano traz os pedidos ou as pastas; em `lint fix` e `template apply`, a diferença de cada arquivo. `lint run` devolve sempre o resultado, com `ok: false` quando há o que corrigir. Depois de confirmar (`dry_run: false` e `confirm: true`), devolve o mesmo `data` do comando: resumo por máquina, `id` da execução gravada com autor `mcp` e eventos mascarados.

**Efeitos e permissões.** Ações locais (`project`, `host`, `group`, `variable`, `secret`) nunca conectam nas máquinas e alteram apenas os arquivos do projeto ou o cadastro do SetupVibe. `galaxy install` e `upgrade` usam a rede e gravam na pasta de roles e na de coleções; `galaxy remove` apaga uma pasta desta máquina. `lint fix` e `template apply` gravam só no projeto. `playbook syntax` e `lint run` são só leitura local e não precisam de `confirm`. `connection ping` e `facts` conectam por SSH sem mudar nada. `playbook simulate` conecta por SSH em `--check --diff` sem aplicar mudanças (salvo tarefas com `check_mode` desligado, avisadas no plano). `playbook run` e `retry` conectam por SSH e alteram as máquinas. `adhoc run` conecta por SSH e pode alterar as máquinas conforme o módulo. `playbook cancel` envia `SIGINT` ao processo local sem conectar por SSH e roda mesmo enquanto outra execução está ativa. Nada muda sem `dry_run: false` e `confirm: true`.

**Recusas e limites.** Gravar ou mostrar o valor de um segredo, trocar ou remover um segredo, remover um projeto e tudo sobre chaves ficam fora desta tool, porque o agente veria a senha ou a chave: a pessoa faz isso no CLI, na TUI ou na web. `galaxy install` e `upgrade` trazem só o que `requirements.yml` pede e recusam nome ou endereço: a pessoa acrescenta o pedido ao arquivo antes. `variable set`, `playbook` (`vars`), `template apply` (`variables`) e `adhoc` (`args`) recusam nomes ou valores que pareçam segredos sem repetir o valor, e `secret generate` recusa um segredo que já existe. Combinação que não existe, campo de outra ação, campo obrigatório que falta ou `dry_run: false` sem `confirm` devolve `2`. Projeto, máquina, grupo, playbook ou execução que não existe devolve `6`; arquivo que mudou desde o plano, `3`; ambiente sem a chave certa, `4`; máquina que não respondeu ou falhou, `5`. Em `galaxy`, sem rede devolve `5`, acesso recusado, `4`, e outra falha do Ansible, `1`. A confirmação só fica presa ao plano que a pessoa leu quando você envia o `digest` dele em `expect`.

**Exemplos.**

- **Criar um projeto:** `ansible_action { "resource": "project", "action": "init", "path": "~/infra", "environments": ["production"] }` mostra os arquivos que seriam criados.
- **Acrescentar uma máquina:** `ansible_action { "resource": "host", "action": "add", "host": "web-01", "address": "10.0.0.11", "user": "deploy", "groups": ["web"], "dry_run": false, "confirm": true }` grava a máquina no inventário.
- **Definir uma variável:** `ansible_action { "resource": "variable", "action": "set", "name": "http_port", "value": "8080", "group": "web" }` mostra a diferença no arquivo do grupo.
- **Gerar um segredo:** `ansible_action { "resource": "secret", "action": "generate", "name": "db_password", "length": 40, "dry_run": false, "confirm": true }` grava um valor aleatório sem mostrá-lo.
- **Cifrar um valor aberto:** `ansible_action { "resource": "secret", "action": "protect", "name": "smtp_password", "file": "inventory/production/group_vars/web/vars.yml" }` mostra o plano da mudança.
- **Testar a conexão:** `ansible_action { "resource": "connection", "action": "ping", "limit": "web", "dry_run": false, "confirm": true }` traz o resultado de cada máquina do grupo.
- **Planejar uma simulação:** `ansible_action { "resource": "playbook", "action": "simulate", "project": "infra", "environment": "production", "file": "playbooks/site.yml" }` devolve só o plano (padrão `dry_run: true`), sem conectar.
- **Executar um playbook:** `ansible_action { "resource": "playbook", "action": "run", "project": "infra", "environment": "production", "file": "playbooks/site.yml", "diff": true, "dry_run": false, "confirm": true }` aplica o playbook e grava a execução no histórico.
- **Cancelar uma execução:** `ansible_action { "resource": "playbook", "action": "cancel", "execution": "0194b1a2-0000-7000-8000-000000000001", "dry_run": false, "confirm": true }` encerra a execução em andamento nesta máquina.
- **Rodar comando avulso:** `ansible_action { "resource": "adhoc", "action": "run", "project": "infra", "environment": "production", "target": "web", "args": "uptime", "dry_run": false, "confirm": true }` executa `uptime` no grupo `web`.
- **Planejar a instalação das coleções:** `ansible_action { "resource": "galaxy", "action": "install", "project": "infra" }` mostra o que entraria, sem usar a rede.
- **Conferir um projeto:** `ansible_action { "resource": "lint", "action": "run", "project": "infra" }` traz os achados por arquivo, sem `confirm`.
- **Corrigir o plano lido:** `ansible_action { "resource": "lint", "action": "fix", "project": "infra", "rules": ["fqcn"], "expect": "<digest>", "dry_run": false, "confirm": true }` grava só se nada mudou desde o plano.
- **Planejar um modelo:** `ansible_action { "resource": "template", "action": "apply", "template": "server-check", "target": "web", "variables": { "disk_warn_percent": 70 } }` mostra o playbook que seria criado.

### Resource `setupvibe://inventory`

**Finalidade.** Inventário da edição (itens, versões e métodos de instalação) em JSON.

**Entrada.** Nenhuma; a URI é fixa.

**Saída.** JSON (`application/json`).

**Efeitos e permissões.** Só leitura. Não exige sudo.

**Recusas e limites.** A leitura usa a edição com que o servidor subiu. Tópico fora da lista é recusado.

**Exemplos.**

- `setupvibe://inventory`: inventário inteiro, leitura direta
- `setupvibe://inventory`: inventário inteiro, pelo cliente MCP antes de chamar uma tool
- `setupvibe://inventory`: inventário inteiro, para guardar no contexto do agente
- `setupvibe://inventory`: inventário inteiro, para comparar com a saída do CLI
- `setupvibe://inventory`: inventário inteiro, depois de uma instalação

### Resource `setupvibe://selection`

**Finalidade.** Itens selecionados neste Mac, com versão instalada e status, em JSON.

**Entrada.** Nenhuma; a URI é fixa.

**Saída.** JSON (`application/json`).

**Efeitos e permissões.** Só leitura. Não exige sudo.

**Recusas e limites.** A leitura usa a edição com que o servidor subiu. Tópico fora da lista é recusado.

**Exemplos.**

- `setupvibe://selection`: seleção, leitura direta
- `setupvibe://selection`: seleção, pelo cliente MCP antes de chamar uma tool
- `setupvibe://selection`: seleção, para guardar no contexto do agente
- `setupvibe://selection`: seleção, para comparar com a saída do CLI
- `setupvibe://selection`: seleção, depois de uma instalação

### Resource `setupvibe://about`

**Finalidade.** Identidade do binário e runtime em JSON.

**Entrada.** Nenhuma; a URI é fixa.

**Saída.** JSON (`application/json`).

**Efeitos e permissões.** Só leitura. Não exige sudo.

**Recusas e limites.** A leitura usa a edição com que o servidor subiu. Tópico fora da lista é recusado.

**Exemplos.**

- `setupvibe://about`: identidade, leitura direta
- `setupvibe://about`: identidade, pelo cliente MCP antes de chamar uma tool
- `setupvibe://about`: identidade, para guardar no contexto do agente
- `setupvibe://about`: identidade, para comparar com a saída do CLI
- `setupvibe://about`: identidade, depois de uma instalação

### Resource `setupvibe://exit-codes`

**Finalidade.** Tabela de exit codes em JSON.

**Entrada.** Nenhuma; a URI é fixa.

**Saída.** JSON (`application/json`).

**Efeitos e permissões.** Só leitura. Não exige sudo.

**Recusas e limites.** A leitura usa a edição com que o servidor subiu. Tópico fora da lista é recusado.

**Exemplos.**

- `setupvibe://exit-codes`: tabela, leitura direta
- `setupvibe://exit-codes`: tabela, pelo cliente MCP antes de chamar uma tool
- `setupvibe://exit-codes`: tabela, para guardar no contexto do agente
- `setupvibe://exit-codes`: tabela, para comparar com a saída do CLI
- `setupvibe://exit-codes`: tabela, depois de uma instalação

### Resource `setupvibe://skill`

**Finalidade.** Documentação inteira em Markdown.

**Entrada.** Nenhuma; a URI é fixa.

**Saída.** Markdown (`text/markdown`).

**Efeitos e permissões.** Só leitura. Não exige sudo.

**Recusas e limites.** A leitura usa a edição com que o servidor subiu. Tópico fora da lista é recusado.

**Exemplos.**

- `setupvibe://skill`: documentação, leitura direta
- `setupvibe://skill`: documentação, pelo cliente MCP antes de chamar uma tool
- `setupvibe://skill`: documentação, para guardar no contexto do agente
- `setupvibe://skill`: documentação, para comparar com a saída do CLI
- `setupvibe://skill`: documentação, depois de uma instalação

### Resource `setupvibe://skill/{topic}`

**Finalidade.** Um tópico da documentação: `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory` ou `reference`.

**Entrada.** `topic` na URI.

**Saída.** Markdown (`text/markdown`).

**Efeitos e permissões.** Só leitura. Não exige sudo.

**Recusas e limites.** A leitura usa a edição com que o servidor subiu. Tópico fora da lista é recusado.

**Exemplos.**

- `setupvibe://skill/cli`: tópico cli
- `setupvibe://skill/tui`: tópico tui
- `setupvibe://skill/inventory`: tópico inventory
- `setupvibe://skill/troubleshooting`: tópico troubleshooting
- `setupvibe://skill/reference`: tópico reference

## Prompts

### Prompt `operate`

**Finalidade.** Orienta o agente a ler a documentação e executar uma tarefa pelo CLI da edição macOS.

**Entrada.** `task`: a tarefa em texto livre.

**Saída.** Mensagens que pedem a leitura de `setupvibe://skill` e o uso das tools com dry run antes das escritas.

**Efeitos e permissões.** Nenhum; o prompt só monta texto.

**Recusas e limites.** O agente continua sujeito às recusas de cada tool.

**Exemplos.**

- `task`: instalar o Docker
- `task`: conferir por que o init ficou pendente
- `task`: migrar do SetupVibe 1
- `task`: instalar a skill herdrfy no Claude Code
- `task`: listar os itens desatualizados

## Limites

- A tool `init` só repassa `--allow-elevation` com `confirm: true`; sem um sudo sem senha, Command Line Tools, Homebrew e o app Tailscale ficam para o terminal.
- A tool `health` mostra os achados comuns, os mesmos da edição Linux; a tool `doctor` mostra as unidades nativas.
- O campo `confirm_security` de `install` e `update` vem de outras edições e não tem efeito no macOS.
- Aprovação de permissões do macOS e login no Tailscale não passam pelo MCP e só se confirmam no Mac.
