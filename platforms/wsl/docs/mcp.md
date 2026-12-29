# MCP

`{{bin}} mcp` transforma o processo num servidor Model Context Protocol sobre stdio. Nada além do protocolo vai para stdout; diagnósticos vão para stderr. O mesmo executável reúne TUI, CLI e servidor MCP.

Na edição WSL, o servidor expõe 21 tools, 6 resources e 1 prompt. A tool própria da edição é `wsl_distro`, que administra o WSL 2 do host com dry run por padrão e confirmação antes de aplicar. As tools genéricas que rodam o CLI seguem os commands desta edição. Iniciado como `setupvibe wsl mcp`, o servidor não registra `install`, `remove`, `update` e `migrate`, que a WSL não tem, e `list`, `check` e `init` mostram só os campos que os commands da WSL aceitam. Iniciado sem edição, como `setupvibe mcp`, todas as tools ficam registradas; uma chamada que resolve para a WSL e pede um command que ela não tem, ou um campo que o command não aceita, volta com `exitCode` 2 antes de rodar o CLI.

Toda tool aceita o campo opcional `edition`. Sem ele, vale a edição com que o `mcp` foi iniciado; `setupvibe wsl mcp` fixa a WSL. Iniciado como `setupvibe mcp`, o servidor usa a edição salva e, sem ela, a `windows` no Windows, que também registra `wsl_distro`.

```json
{ "name": "wsl_distro", "arguments": { "edition": "wsl", "operation": { "action": "status", "name": "Debian" } } }
```

## Como o servidor responde

Uma tool devolve `content[0].text` com JSON e, quando a saída é estruturada, `structuredContent` com o mesmo objeto.

As tools que rodam o CLI devolvem o envelope `{ exitCode, ok, command, data }` ou `{ exitCode, ok: false, error }`. `wsl_distro` devolve `{ ok, edition, exitCode, dryRun, data }`. As tools nativas (`about`, `exit_codes`, `skill`, `config_list`, `config_get`, `credentials_status`, `logs`, `tailscale`, `machine`) devolvem o objeto descrito em cada seção.

`isError: true` aparece quando o exit code não é zero ou quando a tool recusa a chamada. Leia `exitCode` antes de `isError`.

Nenhuma tool devolve o valor de uma credencial nem grava `settings.json`. Nenhuma tool abre o shell de uma distro: `distro shell` exige terminal e sai com 8 fora dele.

## Configuração no cliente

```json
{ "mcpServers": { "setupvibe": { "command": "setupvibe", "args": ["wsl", "mcp"] } } }
```

`{{bin}} mcp install` registra o servidor no Claude Code, no Codex e no OpenCode com os argumentos `wsl mcp`, como no bloco acima, então o cliente fica com a WSL mesmo sem edição salva.

## Listar sem iniciar

```powershell
{{bin}} mcp --list
{{bin}} mcp --list --json
```

A lista mostra nome e descrição de cada tool, o URI de cada resource e o prompt, na ordem em que o servidor registra.

## Tools

### Tool `about`

**Finalidade.** Identifica o binário que atende a sessão: nome, edição, versão, runtime, plataforma, pasta de dados e créditos.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. Edição desta chamada. |

**Saída.** `bin`, `title`, `version`, `description`, `author`, `site`, `repository`, `license`, `executable`, `runtime`, `platform`, `system`, `pid`, `dataDir` e `credits`.

**Efeitos e permissões.** Só leitura, sem rede.

**Recusas e limites.** Sem edição resolvida (nenhuma salva, fora do Windows e do macOS): `exitCode` 15.

**Exemplos.**

- `about {}`: confere a versão antes de sugerir um command.
- `about { "edition": "wsl" }`: título `SetupVibe WSL`.
- `about { "edition": "windows" }`: identidade pela edição nativa.
- `about {}` com `SETUPVIBE_HOME` definida: `dataDir` mostra a pasta alternativa.
- `about {}` e o campo `platform`: `win32-x64` no host.

### Tool `exit_codes`

**Finalidade.** Devolve a tabela fixa de exit codes.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. Edição desta chamada. |

**Saída.** `codes`, com `code`, `name` e `description` de cada código.

**Efeitos e permissões.** Só leitura. `edition` é aceito e não muda o resultado.

**Recusas e limites.** Nenhuma recusa própria.

**Exemplos.**

- `exit_codes {}`: 20 é `REBOOT_PENDING`: reinicie o Windows.
- `exit_codes { "edition": "wsl" }`: mesma tabela.
- `exit_codes {}` para o código 30: `LOCKED`: outra operação de WSL.
- `exit_codes {}` para o código 10: `PARTIAL`: `check` com host pendente.
- `exit_codes {}` para o código 11: `UNSUPPORTED_SYSTEM`: fora do Windows cliente.

### Tool `skill`

**Finalidade.** Entrega a documentação embutida da edição em Markdown, inteira ou por tópico.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. Edição desta chamada. |
| `topic` | enum | não | tudo | `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory` ou `reference`. |

**Saída.** Texto em `content[0].text`, sem `structuredContent`.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Tópico fora da lista: erro de validação do protocolo.

**Exemplos.**

- `skill { "topic": "cli" }`: commands antes de sugerir um.
- `skill { "edition": "wsl", "topic": "mcp" }`: este manual.
- `skill { "topic": "troubleshooting" }`: sintoma e correção.
- `skill { "topic": "inventory" }`: o único item, `wsl`.
- `skill {}`: tudo.

### Tool `config_list`

**Finalidade.** Lista as chaves de `settings.json` em vigor e o schema.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. Edição desta chamada. |

**Saída.** `file`, `values` (chave em notação de ponto e valor) e `schema`.

**Efeitos e permissões.** Só leitura. Nenhuma tool grava configuração.

**Recusas e limites.** `settings.json` inválido: erro da tool com a mensagem.

**Exemplos.**

- `config_list {}`: valores e schema.
- `config_list { "edition": "wsl" }`: mesmo arquivo para todas as edições.
- `config_list {}` e `values["tui.initialTab"]`: módulo inicial.
- `config_list {}` e `file`: caminho no perfil do Windows.
- `config_list {}` e `schema`: tipos e padrões.

### Tool `config_get`

**Finalidade.** Lê o valor de uma chave.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. Edição desta chamada. |
| `key` | string | sim | – | Chave em notação de ponto, como `output.format`. |

**Saída.** `key`, `value` (ou `null`) e `exists`.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Chave inexistente: `isError: true` com `exists: false`.

**Exemplos.**

- `config_get { "key": "tui.initialTab" }`: módulo inicial.
- `config_get { "key": "output.format" }`: formato padrão.
- `config_get { "key": "tui.theme" }`: paleta.
- `config_get { "edition": "wsl", "key": "tui.language" }`: idioma.
- `config_get { "key": "nao.existe" }`: `exists: false`.

### Tool `credentials_status`

**Finalidade.** Informa o cofre sem revelar valores.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. Edição desta chamada. |

**Saída.** `file`, `exists`, `masterKeySource`, `count` e `names`.

**Efeitos e permissões.** Só leitura. Nenhuma tool devolve o valor de uma credencial.

**Recusas e limites.** Nenhuma recusa própria.

**Exemplos.**

- `credentials_status {}`: nomes e origem da chave.
- `credentials_status { "edition": "wsl" }`: mesmo cofre.
- `credentials_status {}` e `count`: quantas existem.
- `credentials_status {}` e `masterKeySource`: `env`, `file` ou `none`.
- `credentials_status {}` antes de pedir `credentials set`: confere se o nome já existe.

### Tool `wsl_distro`

**Finalidade.** Administra o WSL 2 do host: `doctor`, `init` e as ações de distro. As escritas começam por um dry run.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp`, depois a salva, depois `windows` | `windows` ou `wsl`. As duas rodam o CLI da edição WSL. |
| `operation` | object | sim | – | A operação, escolhida por `operation.action`; os campos dependem da ação, na tabela abaixo. |

`operation.action` escolhe a ação:

| `action` | Campos | O que faz |
| --- | --- | --- |
| `doctor` | – | diagnóstico do host |
| `list` | `available` | distros registradas, ou o catálogo online com `available: true` |
| `status` | `name` | registro e estado do convidado |
| `init` | `name` (opcional), `dry_run`, `confirm` | liga o WSL 2 e cria ou adota o Debian |
| `install` | `name`, `dry_run`, `confirm` | instala ou adota o Debian |
| `start` | `name`, `dry_run`, `confirm` | inicia a distro |
| `stop` | `name`, `dry_run`, `confirm` | desliga a distro |
| `export` | `name`, `file`, `dry_run`, `confirm` | exporta para um arquivo novo |
| `import` | `name`, `file`, `dir`, `dry_run`, `confirm` | importa como distro nova |
| `provision` | `name`, `user`, `ssh_key`, `nopasswd`, `dry_run`, `confirm` | prepara a Remote no convidado |
| `remove` | `name`, `confirm_name`, `dry_run`, `confirm` | apaga a distro |

Campos de `operation`:

| Campo de `operation` | Tipo | Efeito |
| --- | --- | --- |
| `action` | enum, obrigatório | uma das ações acima |
| `name` | string | nome da distro: letra ou dígito, depois letras, dígitos, `_`, `.`, `-` ou espaço, até 128 caracteres, sem espaço nas pontas |
| `available` | boolean | em `list`, consulta o catálogo online |
| `file` | string | caminho absoluto numa unidade do Windows |
| `dir` | string | pasta de destino da importação, numa unidade do Windows |
| `user` | string | login Linux pessoal no convidado |
| `ssh_key` | string | arquivo de chave pública numa unidade do Windows; o MCP não aceita a chave em texto |
| `nopasswd` | boolean | sudo sem senha durante o preparo |
| `confirm_name` | string | em `remove`, repete o nome exato |
| `dry_run` | boolean, padrão `true` | devolve o plano sem mudança |
| `confirm` | boolean, padrão `false` | a pessoa viu o plano e confirmou |

**Saída.** `{ ok, edition, exitCode, dryRun, data }`, com `dryRun` só nas escritas; `data` é o `data` do command. Em erro, `{ ok: false, exitCode, error: { code, name, message }, edition }`, sem `details`, que pode trazer diagnóstico do convidado.

**Efeitos e permissões.** `dry_run: true` (padrão) roda o `--dry-run` do command e devolve o plano. `start`, `stop` e `export` não têm prévia no CLI: o dry run devolve um passo `run` com o argv, sem rodar nada. Aplicar exige `dry_run: false` e `confirm: true`; `remove` também exige `confirm_name` igual a `name`. As leituras (`doctor`, `list`, `status`) rodam na hora. Não há ação de shell.

**Recusas e limites.** Edição fora de `windows` e `wsl`, `confirm` ausente ao aplicar, ou `confirm_name` diferente: `exitCode` 2. Host fora do Windows cliente x64: `exitCode` 11. Os demais códigos são os do command, como 6, 20 e 30.

**Exemplos.**

- `wsl_distro { "operation": { "action": "doctor" } }`: diagnóstico do host.
- `wsl_distro { "operation": { "action": "init" } }`: plano do `init` com `Debian`.
- `wsl_distro { "operation": { "action": "provision", "name": "Debian", "user": "ana", "dry_run": false, "confirm": true } }`: prepara a Remote depois do plano aprovado.
- `wsl_distro { "edition": "windows", "operation": { "action": "list", "available": true } }`: catálogo online pela edição Windows.
- `wsl_distro { "operation": { "action": "remove", "name": "Lab", "confirm_name": "Lab", "dry_run": false, "confirm": true } }`: remove a distro confirmada.

### Tool `system`

**Finalidade.** Roda `system --no-update-check` da edição.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. Edição desta chamada. |

**Saída.** O envelope do CLI com `exitCode`: `{ exitCode, ok, command, data }` ou `{ exitCode, ok: false, error }`. `data` traz o Windows detectado, como no CLI.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Fora de um Windows cliente x64, a edição WSL recusa com `exitCode` 11.

**Exemplos.**

- `system {}`: Windows e variante.
- `system { "edition": "wsl" }`: pela edição WSL.
- `system {}` e `data.windowsProduct`: `WinNT` num cliente.
- `system {}` e `data.version`: build do Windows.
- `system {}` e `data.modules`: `["wsl"]`.

### Tool `list`

**Finalidade.** Roda `list` da edição. Na WSL, lista as distros registradas.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. Edição desta chamada. |

**Saída.** O envelope do CLI com `exitCode`: `{ exitCode, ok, command, data }` ou `{ exitCode, ok: false, error }`. Na WSL, `data` traz `source` e `items`, como `distro list`.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** O `list` da WSL não tem `--category`, então a tool não tem o campo `category` com o servidor iniciado por `setupvibe wsl mcp`. Com o servidor iniciado sem edição, `category` numa chamada da WSL volta com `exitCode` 2. Fora de um Windows cliente x64, a edição WSL recusa com `exitCode` 11.

**Exemplos.**

- `list {}`: distros registradas.
- `list { "edition": "wsl" }`: mesma lista, edição explícita.
- `list { "edition": "wsl", "category": "system" }` com o servidor iniciado sem edição: `exitCode` 2.
- `list {}` e `data.items[].state`: `running` ou `stopped`.
- `list { "edition": "windows" }`: inventário nativo da edição Windows.

### Tool `check`

**Finalidade.** Roda `check` da edição. Na WSL, confere se o host está pronto.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. Edição desta chamada. |

**Saída.** O envelope do CLI com `exitCode`: `{ exitCode, ok, command, data }` ou `{ exitCode, ok: false, error }`. Na WSL, `data` é o do `doctor`, com `ready`.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Host pendente: `exitCode` 10 e `isError: true`. O `check` da WSL não recebe IDs, então a tool não tem o campo `items` com o servidor iniciado por `setupvibe wsl mcp`; sem edição na partida, `items` numa chamada da WSL volta com `exitCode` 2. Fora de um Windows cliente x64, a edição WSL recusa com `exitCode` 11.

**Exemplos.**

- `check {}`: 0 pronto, 10 pendente.
- `check { "edition": "wsl" }`: edição explícita.
- `check { "edition": "wsl", "items": ["wsl"] }` com o servidor iniciado sem edição: `exitCode` 2.
- `check {}` e `data.reboot`: reinício pendente.
- `check {}` e `data.installed`: `wsl.exe` presente.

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

**Finalidade.** Na WSL, roda `doctor` da edição, porque o host não tem stack próprio do SetupVibe.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. Edição desta chamada. |

**Saída.** O envelope do CLI com `exitCode`: `{ exitCode, ok, command, data }` ou `{ exitCode, ok: false, error }`. `data` traz os campos do `doctor`.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Fora de um Windows cliente x64, a edição WSL recusa com `exitCode` 11.

**Exemplos.**

- `health {}`: diagnóstico do WSL.
- `health { "edition": "wsl" }`: edição explícita.
- `health {}` e `data.ready`: host pronto ou não.
- `health {}` e `data.firmware`: virtualização no firmware.
- `health { "edition": "windows" }`: achados da edição Windows.

### Tool `doctor`

**Finalidade.** Roda `doctor` da edição.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. Edição desta chamada. |

**Saída.** O envelope do CLI com `exitCode`: `{ exitCode, ok, command, data }` ou `{ exitCode, ok: false, error }`. Na WSL, `data` traz `client`, `firmware`, `hypervisor`, `reboot`, `installed`, `ready`, `status` e `version`.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Leitura do Windows com falha: `exitCode` 3. Fora de um Windows cliente x64, a edição WSL recusa com `exitCode` 11.

**Exemplos.**

- `doctor {}`: estado do host.
- `doctor { "edition": "wsl" }`: edição explícita.
- `doctor {}` e `data.status`: saída de `wsl.exe --status`.
- `doctor {}` e `data.reboot`: reinício pendente.
- `doctor {}` e `data.hypervisor`: hipervisor presente.

### Tool `report`

**Finalidade.** Roda `report` da edição e devolve o Markdown.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. Edição desta chamada. |

**Saída.** O envelope do CLI com `exitCode`: `{ exitCode, ok, command, data }` ou `{ exitCode, ok: false, error }`. `data.markdown`.

**Efeitos e permissões.** Só leitura; a tool não grava arquivo.

**Recusas e limites.** Fora de um Windows cliente x64, a edição WSL recusa com `exitCode` 11.

**Exemplos.**

- `report {}`: relatório para uma issue.
- `report { "edition": "wsl" }`: edição explícita.
- `report {}` junto de `doctor {}`: o relatório não traz o diagnóstico do WSL.
- `report {}` e `data.markdown`: texto pronto para colar.
- `report { "edition": "windows" }`: relatório da edição Windows.

### Tool `init`

**Finalidade.** Roda `init` da edição. Na WSL, liga o WSL 2 e cria ou adota o Debian com o nome padrão.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. Edição desta chamada. |
| `dry_run` | boolean | não | `true` | Prévia sem mudança. |

**Saída.** O envelope do CLI com `exitCode`: `{ exitCode, ok, command, data }` ou `{ exitCode, ok: false, error }`. Com `dry_run`, o plano; na execução, o registro da distro.

**Efeitos e permissões.** Com `dry_run: false`, os efeitos do `init` do CLI. Não pede `confirm`: prefira `wsl_distro`, que exige confirmação.

**Recusas e limites.** Os campos `user`, `ssh_key` e `nopasswd` existem só no `init` da Remote; com o servidor iniciado sem edição, enviá-los numa chamada da WSL devolve `exitCode` 2. Reinício pendente: 20. Sem elevação para os recursos do Windows: 7. Fora de um Windows cliente x64, a edição WSL recusa com `exitCode` 11.

**Exemplos.**

- `init {}`: plano do `init`.
- `init { "edition": "wsl", "dry_run": true }`: plano explícito.
- `init { "dry_run": false }`: aplica sem confirmação.
- `init { "edition": "wsl", "user": "ana" }` com o servidor iniciado sem edição: `exitCode` 2.
- `init {}` e `data.steps`: as etapas que o `init` rodaria.

### Tool `migration_status`

**Finalidade.** Diz se a migração do SetupVibe 1 é possível nesta edição e o que ela mudaria. É a mesma leitura da tela Migração da TUI e da página `/migrate` da web, e de `GET /api/v1/migration`.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. Edição desta chamada. |

**Saída.** `ok`, `available` e `reason` (`available`, `not-found`, `migrated` ou `no-capability`), `edition`, `target` (a edição do SetupVibe 2 que assume a instalação), `v1` com `found`, `edition` e `traces`, `files` (caminho, ação e quantas linhas vão para o `.local`), `moved` com as linhas de `~/.zshrc` e `~/.tmux.conf` que vão para os `.local`, segredos como `****`, `duplicates` (o que `--remove-legacy` remove), `linuxbrew`, `migrated` com a data da migração anterior e `command`, o comando do terminal. Caminhos dentro do home saem como `~/`.

**Efeitos e permissões.** Só leitura. Não roda o `migrate` nem escreve arquivo.

**Recusas e limites.** Não recusa: esta edição não tem o command `migrate`, então devolve `available: false` e `reason: "no-capability"`. A migração do SetupVibe 1 é feita pelas edições Remote, macOS, Windows, Linux e Server. A execução fica com a tool `migrate`.

**Exemplos.**

- **Saber se há o que migrar:** `migration_status {}` devolve `available` e `reason`.
- **Ver as linhas que mudam de arquivo:** `migration_status {}` devolve `moved.zshrc` com `export GITHUB_TOKEN=****` mascarado.
- **Escolher as duplicatas:** `migration_status {}` lista em `duplicates` os ids aceitos por `remove_legacy` da tool `migrate`.
- **Conferir depois de migrar:** `migration_status {}` devolve `reason: "migrated"` e `migrated.at`.
- **Perguntar por outra edição:** `migration_status { "edition": "omarchy" }` devolve `reason: "no-capability"`.

### Tool `logs`

**Finalidade.** Lista as execuções em `~/.setupvibe/logs` e devolve os eventos de uma.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. Edição desta chamada. |
| `run` | string | não | a execução mais nova | Nome do arquivo de log, como listado em `runs`. |

**Saída.** `ok`, `runs`, `run`, `events` e `failed`.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** `run` desconhecido: `isError: true` com a lista. Fora de um Windows cliente x64, a edição WSL recusa com `exitCode` 11.

**Exemplos.**

- `logs {}`: execução mais nova.
- `logs { "edition": "wsl" }`: edição explícita.
- `logs { "run": "2026-12-06-mcp-install.log" }`: uma execução.
- `logs {}` e `failed`: eventos com falha.
- `logs {}` e `runs`: nomes disponíveis.

### Tool `tailscale`

**Finalidade.** Lê o cliente local do Tailscale, sem a API.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. Edição desta chamada. |

**Saída.** `ok`, `installed` e o estado do cliente, pares, serve e saúde.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Cliente ausente: `installed: false`, sem erro. Fora de um Windows cliente x64, a edição WSL recusa com `exitCode` 11.

**Exemplos.**

- `tailscale {}`: estado do cliente no Windows.
- `tailscale { "edition": "wsl" }`: edição explícita.
- `tailscale {}` e `installed`: cliente presente.
- `tailscale {}` e os pares: máquinas da tailnet.
- `tailscale {}` e a saúde: avisos do cliente.

### Tool `machine`

**Finalidade.** Faz uma leitura da máquina com um segundo entre as amostras.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. Edição desta chamada. |
| `processes` | integer | não | `8` | Quantos processos devolver, de 0 a 50. |

**Saída.** `ok`, `info` e `live`.

**Efeitos e permissões.** Só leitura. Demora cerca de um segundo.

**Recusas e limites.** No Windows, os campos que dependem de `/proc` e `df` (discos, swap e taxas de rede) ficam vazios. Fora de um Windows cliente x64, a edição WSL recusa com `exitCode` 11.

**Exemplos.**

- `machine {}`: oito processos.
- `machine { "processes": 0 }`: sem processos.
- `machine { "processes": 20 }`: vinte processos.
- `machine { "edition": "wsl" }`: edição explícita.
- `machine {}` e `info`: host e tempo ligado.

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

**Finalidade.** O inventário da edição padrão do servidor em JSON.

**Entrada.**

Nenhuma. A edição é a do servidor, não a de uma chamada.

**Saída.** `application/json` com `items`, `profiles`, `categories` e `repositories`. Na WSL, um item: `wsl`.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Sem edição resolvida: erro do protocolo.

**Exemplos.**

- ler `setupvibe://inventory` com o servidor iniciado por `setupvibe wsl mcp`: o item `wsl`.
- ler com `setupvibe mcp` sem edição salva no Windows: inventário da edição Windows.
- conferir `profiles`: `essencial` e `remoto` com `wsl`.
- conferir `items[0].install.windows`: método `config`.
- conferir `categories`: só `system`.

### Resource `setupvibe://selection`

**Finalidade.** O `selection.json` desta máquina.

**Entrada.**

Nenhuma.

**Saída.** `application/json` com `items`; vazio quando nada foi selecionado.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Nenhuma recusa própria.

**Exemplos.**

- ler `setupvibe://selection`: seleção atual.
- ler num host novo: `items` vazio.
- ler depois da edição Windows: itens nativos selecionados.
- comparar com `setupvibe://inventory`: o que falta.
- ler antes de `report`: contexto da seleção.

### Resource `setupvibe://about`

**Finalidade.** A identidade do binário em JSON.

**Entrada.**

Nenhuma.

**Saída.** Os mesmos campos da tool `about`.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Nenhuma recusa própria.

**Exemplos.**

- ler `setupvibe://about`: versão.
- conferir `title`: `SetupVibe WSL` com o servidor da WSL.
- conferir `dataDir`: pasta de dados.
- conferir `executable`: caminho do `setupvibe.exe`.
- conferir `platform`: `win32-x64`.

### Resource `setupvibe://exit-codes`

**Finalidade.** A tabela de exit codes em JSON.

**Entrada.**

Nenhuma.

**Saída.** A mesma lista da tool `exit_codes`.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Nenhuma recusa própria.

**Exemplos.**

- ler `setupvibe://exit-codes`: 19 códigos.
- procurar 20: `REBOOT_PENDING`.
- procurar 30: `LOCKED`.
- procurar 8: `NO_TTY`.
- procurar 6: `NOT_FOUND`.

### Resource `setupvibe://skill`

**Finalidade.** A documentação inteira em Markdown.

**Entrada.**

Nenhuma.

**Saída.** `text/markdown` com os oito tópicos e a referência gerada.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Nenhuma recusa própria.

**Exemplos.**

- ler `setupvibe://skill`: tudo de uma vez.
- ler com o servidor da WSL: manuais da WSL.
- ler com `SETUPVIBE_LANG=en`: manuais em inglês.
- procurar `distro provision`: seção do command.
- procurar `wsl_distro`: seção desta tool.

### Resource `setupvibe://skill/{topic}`

**Finalidade.** Um tópico da documentação.

**Entrada.**

`topic` na URI: `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory` ou `reference`.

**Saída.** `text/markdown` do tópico.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Tópico fora da lista: erro do protocolo.

**Exemplos.**

- ler `setupvibe://skill/cli`: commands.
- ler `setupvibe://skill/mcp`: este manual.
- ler `setupvibe://skill/troubleshooting`: problemas.
- ler `setupvibe://skill/reference`: referência gerada.
- ler `setupvibe://skill/inventory`: o item `wsl`.

## Prompt

### Prompt `operate`

**Finalidade.** Monta a instrução para o agente ler a documentação e cumprir uma tarefa pelo CLI com `--json`.

**Entrada.**

`task` (string, obrigatório): o que a pessoa quer fazer.

**Saída.** Uma mensagem de usuário que manda chamar `skill` com `cli`, rodar os commands com `--json`, tratar os exit codes e nunca pedir o valor de uma credencial no chat.

**Efeitos e permissões.** Nenhum.

**Recusas e limites.** Sem `task`: erro de validação do protocolo.

**Exemplos.**

- `operate { "task": "preparar a Remote no Debian para ana" }`: leva a `wsl_distro` com `provision`.
- `operate { "task": "exportar a distro Debian" }`: leva a `distro export`.
- `operate { "task": "ver por que o WSL não inicia" }`: leva a `doctor`.
- `operate { "task": "listar as imagens online" }`: leva a `list` com `available`.
- `operate { "task": "remover a distro Lab" }`: leva ao plano e à confirmação.
