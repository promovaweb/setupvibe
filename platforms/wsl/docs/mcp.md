# MCP

`{{bin}} mcp` transforma o processo num servidor Model Context Protocol sobre stdio. Nada além do protocolo vai para stdout; diagnósticos vão para stderr. O mesmo executável reúne TUI, CLI e servidor MCP.

Na edição WSL, o servidor expõe 21 tools, 6 resources e 1 prompt. A tool própria da edição é `wsl_distro`, que administra o WSL 2 do host com dry run por padrão e confirmação antes de aplicar. As tools genéricas que rodam o CLI chamam os commands desta edição; as que pedem commands que a WSL não tem (`install`, `remove`, `update`, `migrate`) devolvem `exitCode` 2.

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

`{{bin}} mcp install` registra o servidor no Claude Code, no Codex e no OpenCode com o argumento `mcp` sem prefixo de edição. Para fixar a WSL no cliente, acrescente `wsl` antes de `mcp` nos argumentos, como acima, ou salve a edição com `setupvibe edition set wsl`.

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
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` ou `server`. Edição desta chamada. |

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
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` ou `server`. Edição desta chamada. |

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
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` ou `server`. Edição desta chamada. |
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
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` ou `server`. Edição desta chamada. |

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
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` ou `server`. Edição desta chamada. |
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
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` ou `server`. Edição desta chamada. |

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
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` ou `server`. Edição desta chamada. |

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
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` ou `server`. Edição desta chamada. |
| `category` | string | não | – | Uma categoria do inventário. A edição WSL não aceita. |

**Saída.** O envelope do CLI com `exitCode`: `{ exitCode, ok, command, data }` ou `{ exitCode, ok: false, error }`. Na WSL, `data` traz `source` e `items`, como `distro list`.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Com `category`, a WSL recusa com `exitCode` 2, porque o `list` dela não tem `--category`. Fora de um Windows cliente x64, a edição WSL recusa com `exitCode` 11.

**Exemplos.**

- `list {}`: distros registradas.
- `list { "edition": "wsl" }`: mesma lista, edição explícita.
- `list { "category": "system" }`: `exitCode` 2 na WSL.
- `list {}` e `data.items[].state`: `running` ou `stopped`.
- `list { "edition": "windows" }`: inventário nativo da edição Windows.

### Tool `check`

**Finalidade.** Roda `check` da edição. Na WSL, confere se o host está pronto.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` ou `server`. Edição desta chamada. |
| `items` | string[] | não | – | Ids de itens. A edição WSL não aceita. |

**Saída.** O envelope do CLI com `exitCode`: `{ exitCode, ok, command, data }` ou `{ exitCode, ok: false, error }`. Na WSL, `data` é o do `doctor`, com `ready`.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Host pendente: `exitCode` 10 e `isError: true`. Com `items`, a WSL recusa com `exitCode` 2. Fora de um Windows cliente x64, a edição WSL recusa com `exitCode` 11.

**Exemplos.**

- `check {}`: 0 pronto, 10 pendente.
- `check { "edition": "wsl" }`: edição explícita.
- `check { "items": ["wsl"] }`: `exitCode` 2 na WSL.
- `check {}` e `data.reboot`: reinício pendente.
- `check {}` e `data.installed`: `wsl.exe` presente.

### Tool `install`

**Finalidade.** Roda `install` da edição.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` ou `server`. Edição desta chamada. |
| `items` | string[] | sim | – | Ids de itens. |
| `dry_run` | boolean | não | `true` | Prévia sem mudança. |
| `force` | boolean | não | `false` | Reinstala itens que já passam no check. |
| `confirm_security` | boolean | não | – | Confirmação do módulo de segurança da Server. |
| `external` | boolean | não | `false` | Ferramenta do mise fora do inventário. |

**Saída.** O envelope do CLI com `exitCode`: `{ exitCode, ok, command, data }` ou `{ exitCode, ok: false, error }`.

**Efeitos e permissões.** Nenhum na WSL.

**Recusas e limites.** Na edição WSL, a tool chama `setupvibe wsl install`, que esta edição não tem: a resposta sai com `exitCode` 2 e a mensagem pede `setupvibe remote install` dentro da distro. Com `edition` de outra edição, roda o command daquela edição, que recusa com 11 no Windows quando ela não roda ali.

**Exemplos.**

- `install { "items": ["wsl"] }`: `exitCode` 2 na WSL; use `wsl_distro` com `init`.
- `install { "edition": "windows", "items": ["git"] }`: plano da edição Windows.
- `install { "items": ["wsl"], "dry_run": false }`: também 2 na WSL.
- `install { "items": ["node"], "force": true }`: 2 na WSL.
- `install { "items": ["terraform"], "external": true }`: 2 na WSL.

### Tool `remove`

**Finalidade.** Roda `remove` da edição. Sem `confirm: true`, uma remoção real é recusada antes do CLI.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` ou `server`. Edição desta chamada. |
| `items` | string[] | sim | – | Ids de itens. |
| `dry_run` | boolean | não | `true` | Prévia sem mudança. |
| `confirm` | boolean | não | `false` | A pessoa confirmou a remoção. |
| `include_native` | boolean | não | `false` | Remove também pacotes do sistema. |
| `force` | boolean | não | `false` | Remove mesmo com dependentes. |
| `external` | boolean | não | `false` | App instalado como externo. |

**Saída.** O envelope do CLI com `exitCode`: `{ exitCode, ok, command, data }` ou `{ exitCode, ok: false, error }`.

**Efeitos e permissões.** Nenhum na WSL.

**Recusas e limites.** `dry_run: false` sem `confirm: true`: `exitCode` 2 antes de chamar o CLI. Na edição WSL, a tool chama `setupvibe wsl remove`, que esta edição não tem: a resposta sai com `exitCode` 2 e a mensagem pede `setupvibe remote remove` dentro da distro. Com `edition` de outra edição, roda o command daquela edição, que recusa com 11 no Windows quando ela não roda ali.

**Exemplos.**

- `remove { "items": ["wsl"] }`: `exitCode` 2 na WSL; use `wsl_distro` com `remove` para uma distro.
- `remove { "items": ["wsl"], "dry_run": false }`: 2 sem `confirm`.
- `remove { "items": ["wsl"], "dry_run": false, "confirm": true }`: 2 na WSL.
- `remove { "items": ["git"], "include_native": true }`: 2 na WSL.
- `remove { "items": ["node"], "force": true, "external": false }`: 2 na WSL.

### Tool `update`

**Finalidade.** Roda `update` da edição.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` ou `server`. Edição desta chamada. |
| `dry_run` | boolean | não | `true` | Prévia sem mudança. |
| `confirm_security` | boolean | não | – | Confirmação do módulo de segurança da Server. |

**Saída.** O envelope do CLI com `exitCode`: `{ exitCode, ok, command, data }` ou `{ exitCode, ok: false, error }`.

**Efeitos e permissões.** Nenhum na WSL.

**Recusas e limites.** Na edição WSL, a tool chama `setupvibe wsl update`, que esta edição não tem: a resposta sai com `exitCode` 2 e a mensagem pede `setupvibe remote update` dentro da distro. Com `edition` de outra edição, roda o command daquela edição, que recusa com 11 no Windows quando ela não roda ali.

**Exemplos.**

- `update {}`: `exitCode` 2 na WSL.
- `update { "dry_run": false }`: 2 na WSL.
- `update { "edition": "windows" }`: plano da edição Windows.
- `update { "confirm_security": true }`: 2 na WSL.
- `update { "edition": "wsl", "dry_run": true }`: 2, com a indicação da Remote.

### Tool `health`

**Finalidade.** Na WSL, roda `doctor` da edição, porque o host não tem stack próprio do SetupVibe.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` ou `server`. Edição desta chamada. |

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
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` ou `server`. Edição desta chamada. |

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
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` ou `server`. Edição desta chamada. |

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
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` ou `server`. Edição desta chamada. |
| `user` | string | não | – | Conta da Remote. A WSL não aceita. |
| `ssh_key` | string | não | – | Chave da Remote. A WSL não aceita. |
| `nopasswd` | boolean | não | – | Sudo sem senha da Remote. A WSL não aceita. |
| `dry_run` | boolean | não | `true` | Prévia sem mudança. |

**Saída.** O envelope do CLI com `exitCode`: `{ exitCode, ok, command, data }` ou `{ exitCode, ok: false, error }`. Com `dry_run`, o plano; na execução, o registro da distro.

**Efeitos e permissões.** Com `dry_run: false`, os efeitos do `init` do CLI. Não pede `confirm`: prefira `wsl_distro`, que exige confirmação.

**Recusas e limites.** Com `user`, `ssh_key` ou `nopasswd`, a WSL recusa com `exitCode` 2. Reinício pendente: 20. Sem elevação para os recursos do Windows: 7. Fora de um Windows cliente x64, a edição WSL recusa com `exitCode` 11.

**Exemplos.**

- `init {}`: plano do `init`.
- `init { "edition": "wsl", "dry_run": true }`: plano explícito.
- `init { "dry_run": false }`: aplica sem confirmação.
- `init { "user": "ana" }`: `exitCode` 2 na WSL.
- `init { "ssh_key": "C:/Users/ana/.ssh/id_ed25519.pub", "nopasswd": true }`: 2 na WSL.

### Tool `migrate`

**Finalidade.** Roda `migrate` da edição.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` ou `server`. Edição desta chamada. |
| `dry_run` | boolean | não | `true` | Prévia sem mudança. |
| `confirm` | boolean | não | `false` | A pessoa confirmou a migração. |
| `remove_legacy` | enum[] | não | – | `go`, `rbenv`, `npm-global`, `nodesource` ou `all`. |

**Saída.** O envelope do CLI com `exitCode`: `{ exitCode, ok, command, data }` ou `{ exitCode, ok: false, error }`.

**Efeitos e permissões.** Nenhum na WSL.

**Recusas e limites.** `dry_run: false` sem `confirm`: `exitCode` 2 antes do CLI. Na WSL, `migrate` não existe e a resposta sai com `exitCode` 2. Para o SetupVibe 1 no Windows, use `edition: "windows"`.

**Exemplos.**

- `migrate {}`: `exitCode` 2 na WSL.
- `migrate { "edition": "windows" }`: plano da edição Windows.
- `migrate { "dry_run": false }`: 2 sem `confirm`.
- `migrate { "dry_run": false, "confirm": true }`: 2 na WSL.
- `migrate { "remove_legacy": ["all"] }`: 2 na WSL.

### Tool `logs`

**Finalidade.** Lista as execuções em `~/.setupvibe/logs` e devolve os eventos de uma.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` ou `server`. Edição desta chamada. |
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
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` ou `server`. Edição desta chamada. |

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
| `edition` | enum | não | edição do `mcp` iniciado, depois a salva, depois `windows` no Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` ou `server`. Edição desta chamada. |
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

## Resources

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
