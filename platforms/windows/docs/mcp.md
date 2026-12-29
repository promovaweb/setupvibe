# MCP

`{{bin}} mcp` transforma o processo num servidor Model Context Protocol sobre
stdio. Nada além do protocolo vai para stdout; diagnósticos vão para stderr. O
mesmo `setupvibe.exe` reúne TUI, CLI e servidor MCP.

No Windows, o servidor expõe 27 tools, 6 resources e 1 prompt. As tools que
rodam o CLI devolvem o mesmo envelope do `--json`, então o agente vê o que uma
pessoa veria no PowerShell. Tools que alteram a máquina fazem dry run por
padrão; `remove`, `migrate` e as escritas das tools da edição também exigem
`confirm: true`, e `install` e `init` só repassam `--allow-elevation` com
`confirm: true`.

Toda tool aceita o campo opcional `edition`, com `remote`, `macos`, `windows`,
`wsl`, `omarchy`, `linux` ou `server`; as tools da edição aceitam só as
edições que as registram. Sem o campo, o servidor usa a edição escolhida ao
iniciar o MCP, depois a edição salva e, por fim, a edição nativa do sistema,
que no Windows é `windows`.

```json
{ "name": "check", "arguments": { "edition": "windows", "items": ["node"] } }
```

## Como o servidor responde

Uma tool devolve `content[0].text` com JSON e, quando a saída é estruturada,
`structuredContent` com o mesmo objeto.

As tools que rodam o CLI devolvem o envelope `{ exitCode, ok, command, data }`
ou `{ exitCode, ok: false, error }`. As tools nativas (`about`, `exit_codes`,
`skill`, `config_list`, `config_get`, `credentials_status`, `health`, `logs`,
`tailscale`, `machine`) devolvem o objeto descrito em cada seção. As tools da
edição (`wsl_distro`, `edition_skills`, `edition_ecosystem`) devolvem
`{ ok: false, exitCode, error: { code, name, message } }` quando recusam a
chamada.

`isError: true` aparece quando o exit code do CLI não é zero ou quando a tool
recusa a chamada. Leia `exitCode` antes de `isError`: o kit nativo sai com 10
enquanto a sessão da Tailscale estiver pendente, e o `data` vem junto.

Nenhuma tool devolve o valor de uma credencial nem grava `settings.json`.

## Configuração no cliente

```json
{ "mcpServers": { "setupvibe": { "command": "setupvibe", "args": ["windows", "mcp"] } } }
```

No OpenCode, o bloco fica na configuração do aplicativo:

```json
{ "mcp": { "setupvibe": { "type": "local", "command": ["setupvibe", "windows", "mcp"], "enabled": true } } }
```

Quando o cliente não encontra `setupvibe` no `PATH`, use o caminho completo,
por padrão `%LOCALAPPDATA%\Programs\SetupVibe\setupvibe.exe`.
`{{bin}} mcp install` registra o servidor no Claude Code, no Codex e no
OpenCode encontrados; os detalhes estão em [cli.md](cli.md). O comando gravado leva a edição ativa, como `setupvibe windows mcp`.

## Listar sem iniciar

```powershell
{{bin}} mcp --list
{{bin}} mcp --list --json
```

A lista mostra nome e descrição de cada tool, a URI de cada resource e o
prompt, na ordem em que o servidor registra. É a mesma lista deste documento.

## Tools

| Tool | O que faz | Altera a máquina |
| --- | --- | --- |
| `about` | Identidade do binário | não |
| `exit_codes` | Tabela de exit codes | não |
| `skill` | Documentação embutida | não |
| `config_list` | Preferências efetivas | não |
| `config_get` | Uma preferência | não |
| `credentials_status` | Estado do cofre, sem valores | não |
| `wsl_distro` | WSL 2 do host: doctor, init e distros | sim, com `confirm` |
| `edition_skills` | Skills do catálogo por agente e escopo | sim, com `confirm` |
| `edition_ecosystem` | CLIs Promovaweb | sim, com `confirm` |
| `system` | Sistema detectado | não |
| `list` | Kit e CLIs com o estado | não |
| `item` | ficha de um item: descrição longa, versões, data, programa, links e relações | não |
| `check` | Conferência dos itens | não |
| `install` | Instala itens do kit (recusa `revios`) | sim, fora do dry run |
| `windows_revios_status` | Estado do item opcional `revios` (`applied`, `downloaded` ou `unknown`) | não |
| `remove` | Recusa no Windows | não |
| `update` | Recusa no Windows | não |
| `health` | Achados do kit nativo | não |
| `doctor` | Diagnóstico do kit | não |
| `report` | Relatório para issue | não |
| `init` | Prepara o kit nativo | sim, fora do dry run |
| `migrate` | Registra a migração do SetupVibe 1 | sim, com `confirm` |
| `migration_status` | se a migração do SetupVibe 1 é possível e o que ela muda | não |
| `logs` | Execuções e eventos | não |
| `tailscale` | Cliente Tailscale local | não |
| `machine` | CPU, memória, discos e processos | não |

### Tool `about`

**Finalidade.** Identifica o binário em execução: nome, versão, runtime,
plataforma, pasta de dados e créditos.

**Entrada.** Só o campo comum `edition`, texto opcional com a edição do
pedido.

**Saída.** `bin`, `title`, `version`, `description`, `author`, `site`,
`repository`, `license`, `executable`, `runtime`, `platform`, `system`, `pid`,
`dataDir` e `credits`.

**Efeitos e permissões.** Só leitura. `pid` e `executable` são do processo do
servidor MCP.

**Recusas e limites.** Nenhuma recusa própria.

**Exemplos.**

- **Conferir a versão:** `about {}` devolve `version` antes de sugerir uma option nova.
- **Ver a plataforma:** `about {}` devolve `platform: "win32-x64"` num Windows x64.
- **Achar o executável:** `about {}` devolve `executable` com o caminho do `setupvibe.exe`.
- **Checar a pasta de dados:** `about {}` devolve `dataDir`, que muda com `SETUPVIBE_HOME`.
- **Coletar créditos:** `about {}` devolve `credits` com o papel e a URL de cada projeto.

### Tool `exit_codes`

**Finalidade.** Devolve a tabela de exit codes do binário.

**Entrada.** Só o campo comum `edition`.

**Saída.** Lista com `code`, `name` e `description`, igual a
[exit-codes.md](exit-codes.md).

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Nenhuma recusa própria.

**Exemplos.**

- **Interpretar um 13:** `exit_codes {}` mostra que 13 é `SUDO_PASSWORD`, que no Windows pede `--allow-elevation`.
- **Interpretar um 20:** `exit_codes {}` mostra `REBOOT_PENDING`, pedido pela capability do OpenSSH.
- **Interpretar um 10:** `exit_codes {}` mostra `PARTIAL`, comum com a sessão da Tailscale pendente.
- **Interpretar um 30:** `exit_codes {}` mostra `LOCKED`, outra execução com a trava.
- **Montar a tabela do agente:** `exit_codes { "edition": "windows" }` devolve a lista completa.

### Tool `skill`

**Finalidade.** Devolve a documentação embutida, inteira ou por tópico.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `topic` | enum | não | todos | `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory` ou `reference` |

Campo comum: `edition`.

**Saída.** O Markdown do tópico pedido, com `{{bin}}` trocado por
`setupvibe windows`.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Tópico fora da lista é recusado pelo schema.

**Exemplos.**

- **Ler o CLI antes de sugerir um command:** `skill { "topic": "cli" }`.
- **Diagnosticar:** `skill { "topic": "troubleshooting" }` traz WinGet, UAC e OpenSSH.
- **Ver o kit:** `skill { "topic": "inventory" }` lista os itens do Windows.
- **Migrar:** `skill { "topic": "migration" }` explica o caminho a partir do `desktop.ps1`.
- **Manual inteiro:** `skill {}` devolve todos os tópicos.

### Tool `config_list`

**Finalidade.** Lista as chaves de `settings.json` com o valor efetivo.

**Entrada.** Só o campo comum `edition`.

**Saída.** `file` e `settings`, com o padrão das chaves não gravadas.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** `settings.json` ilegível devolve exit code 3.

**Exemplos.**

- **Ver o idioma:** `config_list {}` mostra `tui.language`.
- **Ver o módulo inicial:** `config_list {}` mostra `tui.initialTab`.
- **Conferir o formato:** `config_list {}` mostra `output.format`.
- **Achar o arquivo:** `config_list {}` devolve `file`.
- **Conferir a telemetria:** `config_list { "edition": "windows" }` mostra `telemetry.enabled`.

### Tool `config_get`

**Finalidade.** Lê o valor efetivo de uma chave.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `key` | string | sim | nenhum | Chave do schema, como `tui.language` |

Campo comum: `edition`.

**Saída.** `key` e `value`.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Chave desconhecida devolve exit code 3.

**Exemplos.**

- **Idioma:** `config_get { "key": "tui.language" }`.
- **Tema:** `config_get { "key": "tui.theme" }`.
- **Módulo inicial:** `config_get { "key": "tui.initialTab" }`.
- **Formato:** `config_get { "key": "output.format" }`.
- **Mouse:** `config_get { "key": "tui.mouse" }`.

### Tool `credentials_status`

**Finalidade.** Mostra os nomes gravados e a origem da chave mestra, sem
valores.

**Entrada.** Só o campo comum `edition`.

**Saída.** `file`, `exists`, `masterKeySource`, `count` e `names`.

**Efeitos e permissões.** Só leitura. Nenhum valor sai.

**Recusas e limites.** Cofre ilegível devolve exit code 4.

**Exemplos.**

- **Saber se há cofre:** `credentials_status {}`.
- **Conferir um nome:** `credentials_status {}` lista `github.token` quando gravado.
- **Ver a origem da chave:** `credentials_status {}` devolve `masterKeySource`.
- **Contar credenciais:** `credentials_status {}` devolve `count`.
- **Antes de pedir um token:** `credentials_status { "edition": "windows" }` evita pedir o que já existe.

### Tool `wsl_distro`

**Finalidade.** Opera o WSL 2 do host Windows: diagnóstico, preparo e as ações
de distro. Roda pela árvore de commands da edição `wsl`.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição da conexão | `windows` ou `wsl` |
| `operation` | objeto | sim | nenhum | Operação com `action` e os campos dela |
| `operation.action` | enum | sim | nenhum | Uma das ações da tabela abaixo |
| `name` | string | conforme a ação | nenhum | Nome da distro, até 128 caracteres, sem espaço nas pontas |
| `available` | boolean | não | – | Em `list`, consulta o catálogo online |
| `file` | caminho Windows | em `export` e `import` | nenhum | Arquivo `.tar` num drive, como `D:\wsl\debian.tar` |
| `dir` | caminho Windows | em `import` | nenhum | Pasta da distro importada |
| `user` | string | em `provision` | nenhum | Login Linux pessoal na distro |
| `ssh_key` | caminho Windows | não | – | Arquivo de chave pública num drive |
| `nopasswd` | boolean | não | – | Sudo sem senha para `user` |
| `confirm_name` | string | em `remove` real | – | Repete o nome exato para remover |
| `dry_run` | boolean | não | `true` | `true` devolve o plano |
| `confirm` | boolean | não | `false` | A pessoa viu o plano e confirmou |

| Ação | Campos | Escreve |
| --- | --- | --- |
| `doctor` | nenhum | não |
| `list` | `available` | não |
| `status` | `name` | não |
| `init` | `name` opcional, `dry_run`, `confirm` | sim |
| `install` | `name`, `dry_run`, `confirm` | sim |
| `start` | `name`, `dry_run`, `confirm` | sim |
| `stop` | `name`, `dry_run`, `confirm` | sim |
| `export` | `name`, `file`, `dry_run`, `confirm` | sim |
| `import` | `name`, `file`, `dir`, `dry_run`, `confirm` | sim |
| `provision` | `name`, `user`, `ssh_key`, `nopasswd`, `dry_run`, `confirm` | sim |
| `remove` | `name`, `confirm_name`, `dry_run`, `confirm` | sim |

**Saída.** O envelope do CLI da edição `wsl`. `start`, `stop` e `export` não
têm dry run no CLI: com `dry_run: true`, a tool devolve o plano montado, com o
`argv` que rodaria, sem executar nada.

**Efeitos e permissões.** As leituras não mudam nada. As escritas rodam
`wsl.exe` com os efeitos de `setupvibe wsl distro <ação>`; `remove` apaga a
distro e os dados dela.

**Recusas e limites.** Escrita real sem `confirm: true` devolve exit code 2.
`remove` real com `confirm_name` diferente de `name` também devolve 2. O WSL
real só se confirma num Windows 11 real.

**Exemplos.**

- **Diagnosticar:** `wsl_distro { "operation": { "action": "doctor" } }`.
- **Ver as imagens:** `wsl_distro { "operation": { "action": "list", "available": true } }`.
- **Planejar a instalação:** `wsl_distro { "operation": { "action": "install", "name": "Debian" } }` devolve o plano.
- **Exportar:** `wsl_distro { "operation": { "action": "export", "name": "Debian", "file": "D:\\wsl\\debian.tar", "dry_run": false, "confirm": true } }`.
- **Remover:** `wsl_distro { "operation": { "action": "remove", "name": "Teste", "confirm_name": "Teste", "dry_run": false, "confirm": true } }`.

### Tool `edition_skills`

**Finalidade.** Lista, instala, atualiza e remove skills do catálogo por
agente e escopo. Roda `{{bin}} skill`.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição da conexão | Edições com skills: `remote`, `macos`, `windows`, `omarchy` |
| `operation` | objeto | sim | nenhum | Operação com `action` e os campos dela |
| `operation.action` | enum | sim | nenhum | `list`, `install`, `update` ou `remove` |
| `id` | enum | em `install` e `remove` | todas | Skill do catálogo ou grupo `promovaweb` ou `recommended` |
| `agent` | enum | não | `codex` | `codex`, `claude-code`, `opencode` ou `antigravity-cli` |
| `scope` | enum | não | `project` | `project` ou `user` |
| `dry_run` | boolean | não | `true` | Em `install`, `update` e `remove`, devolve o plano |
| `confirm` | boolean | não | `false` | A pessoa viu o plano e confirmou |

**Saída.** O envelope de `{{bin}} skill <ação>`.

**Efeitos e permissões.** `list` só lê. As escritas gravam em
`.agents/skills/` ou `.claude/skills/` e baixam pelo npx do Node.js nativo.

**Recusas e limites.** Escrita real sem `confirm: true` devolve exit code 2.
Sem Node.js, devolve 6. O npx nativo só se confirma num Windows 11 real.

**Exemplos.**

- **Listar:** `edition_skills { "operation": { "action": "list" } }`.
- **Planejar um grupo:** `edition_skills { "operation": { "action": "install", "id": "promovaweb" } }`.
- **Instalar no Claude Code:** `edition_skills { "operation": { "action": "install", "id": "herdrfy", "agent": "claude-code", "dry_run": false, "confirm": true } }`.
- **Atualizar no usuário:** `edition_skills { "operation": { "action": "update", "scope": "user", "dry_run": false, "confirm": true } }`.
- **Remover:** `edition_skills { "operation": { "action": "remove", "id": "herdrfy", "dry_run": false, "confirm": true } }`.

### Tool `edition_ecosystem`

**Finalidade.** Mostra os CLIs Promovaweb da edição e instala um deles.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição da conexão | Edições com o catálogo: `remote`, `macos`, `windows`, `omarchy` |
| `operation` | objeto | sim | nenhum | Operação com `action` e os campos dela |
| `operation.action` | enum | sim | nenhum | `list` ou `install` |
| `id` | enum | em `install` | nenhum | ID do catálogo de CLIs |
| `dry_run` | boolean | não | `true` | Em `install`, devolve o plano |
| `confirm` | boolean | não | `false` | A pessoa viu o plano e confirmou |

**Saída.** `list` roda `{{bin}} list --category=promovaweb`; `install` roda
`{{bin}} install <id>`.

**Efeitos e permissões.** `install` real instala o CLI pelo npm da sessão.

**Recusas e limites.** Escrita real sem `confirm: true` devolve exit code 2.
`astrofy`, `ebookfy`, `mvpfy` e `stacksfy` devolvem 11 no Windows.

**Exemplos.**

- **Listar:** `edition_ecosystem { "operation": { "action": "list" } }`.
- **Planejar:** `edition_ecosystem { "operation": { "action": "install", "id": "specsfy" } }`.
- **Instalar:** `edition_ecosystem { "operation": { "action": "install", "id": "clickupfy", "dry_run": false, "confirm": true } }`.
- **Ver um sem suporte:** `edition_ecosystem { "operation": { "action": "install", "id": "stacksfy" } }` devolve 11.
- **Conferir depois:** `edition_ecosystem { "operation": { "action": "list" }, "edition": "windows" }`.

### Tool `system`

**Finalidade.** Mostra o sistema detectado. Roda `{{bin}} system --no-update-check`.

**Entrada.** Só o campo comum `edition`.

**Saída.** O `data` de `system`: `system`, `name`, `version`, `arch`, `wsl`,
`windowsProduct`, `unsupportedReason` e os demais campos.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Fora de um Windows cliente x64 com build 22621 ou mais
nova, devolve exit code 11.

**Exemplos.**

- **Ver a build:** `system {}` devolve `version`.
- **Ver o produto:** `system {}` devolve `windowsProduct`.
- **Ver a arquitetura:** `system {}` devolve `arch: "x64"`.
- **Entender uma recusa:** `system {}` devolve `unsupportedReason`.
- **Conferir rastros antigos:** `system { "edition": "windows" }` devolve `setupvibe1`.

### Tool `list`

**Finalidade.** Lista o kit e os CLIs com o estado. Roda `{{bin}} list`.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `category` | string | não | todas | `system`, `languages`, `network` ou `promovaweb` |

Campo comum: `edition`.

**Saída.** `data.items` com `id`, `category`, `version`, `status`, `path` e
`detail`.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Fora do host suportado, exit code 11.

**Exemplos.**

- **Tudo:** `list {}`.
- **CLIs:** `list { "category": "promovaweb" }`.
- **Sistema:** `list { "category": "system" }`.
- **Linguagens:** `list { "category": "languages" }`.
- **Rede:** `list { "category": "network" }`.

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

- **Explicar um item:** `item { "id": "git" }` devolve a descrição longa para responder o que a ferramenta faz.
- **Achar o programa:** `item { "id": "node" }` devolve `binary` com o caminho no `PATH`.
- **Ver o que depende dele:** `item { "id": "typescript" }` devolve `requiredBy` antes de sugerir uma remoção.
- **Saber quando entrou:** `item { "id": "tailscale" }` devolve `installedAt` e `installedAtSource`.
- **Montar o comando:** `item { "id": "specsfy" }` devolve `command` para a pessoa rodar no terminal.

### Tool `check`

**Finalidade.** Confere os itens escolhidos. Roda `{{bin}} check`.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `items` | array de string | não | seleção salva | IDs do catálogo |

Campo comum: `edition`.

**Saída.** `data.results` com `id`, `status`, `output`, `path` e `action`.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** ID fora do catálogo devolve 6; item com falha, 10.

**Exemplos.**

- **Seleção:** `check {}`.
- **Node.js:** `check { "items": ["node"] }`.
- **OpenSSH:** `check { "items": ["openssh-client"] }`.
- **CLI:** `check { "items": ["specsfy"] }`.
- **Dois itens:** `check { "items": ["git", "typescript"] }`.

### Tool `install`

**Finalidade.** Instala itens do kit com as dependências. Roda o
`install` do CLI.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `items` | array de string | sim | nenhum | IDs do catálogo |
| `dry_run` | boolean | não | `true` | `true` devolve o plano |
| `confirm` | boolean | não | `false` | A pessoa viu o plano e libera as etapas de administrador; a tool repassa `--allow-elevation` |

Campo comum: `edition`. Os campos `force`, `confirm_security` e `external`
das outras edições não existem aqui, porque o `install` do Windows não tem
essas options; com o servidor iniciado sem edição, enviá-los numa chamada do
Windows devolve 2 antes de rodar o CLI.

**Saída.** O plano do kit nativo, com `steps` e `findings`. Com
`dry_run: false` sem `confirm`, a resposta é o plano, com `dryRun: true` e o
campo `elevation`, que pede para mostrar o plano e mandar `confirm: true`.

**Efeitos e permissões.** Com `dry_run: false` sem `confirm`, nada muda: a
tool roda o `--dry-run`. Com `dry_run: false` e `confirm: true`, roda
`install --allow-elevation` e instala pelo WinGet, pelo Chocolatey ou pelo
npm; as unidades de administrador podem abrir o UAC.

**Recusas e limites.** ID fora do catálogo devolve 6. Sem o UAC aceito, a
unidade de administrador fica pendente com 13. Incluir `revios` em `items` é
sempre recusado antes de rodar o CLI (mesmo com `dry_run: true`) com exit code
2, devolvendo `officialUrls` e informando que `revios` só é baixado e aberto
pela CLI ou pela TUI após o aviso e a confirmação digitada `REVIOS`; o MCP só
lê o estado dele com `windows_revios_status`.

**Exemplos.**

- **Planejar:** `install { "items": ["node"] }`.
- **Ver o aviso de elevação:** `install { "items": ["git"], "dry_run": false }` devolve o plano com `elevation`.
- **Instalar depois do aceite:** `install { "items": ["git"], "dry_run": false, "confirm": true }`.
- **CLI pelo npm:** `install { "items": ["specsfy"], "dry_run": false, "confirm": true }`.
- **Campo de outra edição:** `install { "edition": "windows", "items": ["node"], "force": true }` com o servidor iniciado sem edição devolve 2.

### Tool `windows_revios_status`

**Finalidade.** Lê o estado do item opcional `revios` na edição Windows
(`applied`, `downloaded` ou `unknown`), em modo somente leitura. Roda
`{{bin}} check revios`.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição da conexão | Deve ser `windows` (ou omitido quando o servidor foi iniciado em `windows`). |

**Saída.** O envelope do CLI com a linha do `check revios`: `id: "revios"`,
`status` (`applied` só quando os dois sinais documentados do ReviOS estão no
Registro do Windows, `downloaded` quando o AME Wizard e o Playbook conferidos
estão em `~/.setupvibe/downloads/revios` com `revios.json`, ou `unknown` sem
sinal nem download conferido; nunca `installed`), `output`, `signals`, `files`,
`officialUrls` e `optInOnly: true`.

**Efeitos e permissões.** Só leitura. Nunca baixa arquivos nem abre o AME
Wizard; para baixar e abrir o ReviOS, a pessoa usa a CLI ou a TUI com a
confirmação digitada `REVIOS`.

**Recusas e limites.** Só existe quando o servidor MCP inicia em `windows` ou
sem edição fixa; no segundo caso, chamar com outra edição devolve exit code 2.
Fora de um Windows 11 x64 compatível, devolve 11. A prova da leitura do
Registro num Windows 11 real ainda não foi feita.

**Exemplos.**

- **Consultar o estado:** `windows_revios_status {}` devolve `applied`, `downloaded` ou `unknown`.
- **Conferir sinais do Registro:** `windows_revios_status { "edition": "windows" }` lista `signals` quando o estado é `applied`.
- **Ver arquivos já conferidos:** `windows_revios_status {}` mostra `files` quando o AME Wizard e o Playbook estão em `~/.setupvibe/downloads/revios`.
- **Obter os endereços oficiais:** `windows_revios_status {}` sempre devolve `officialUrls` com as páginas do ReviOS e do AME Wizard.
- **Pedir fora do Windows:** `windows_revios_status { "edition": "linux" }` com o servidor iniciado sem edição devolve exit code 2.

### Tool `remove`

**Finalidade.** Remove itens nas outras edições; no Windows, roda
`{{bin}} remove`, que recusa.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `items` | array de string | sim | nenhum | IDs do catálogo |
| `dry_run` | boolean | não | `true` | Prévia |
| `confirm` | boolean | não | `false` | Obrigatório na execução real |
| `include_native` | boolean | não | `false` | Repassa `--include-native` |
| `force` | boolean | não | `false` | Repassa `--force` |
| `external` | boolean | não | `false` | Repassa `--external` |

Campo comum: `edition`.

**Saída.** O erro com `reason: "unsupported-operation"` e `nextAction`.

**Efeitos e permissões.** Nenhum no Windows.

**Recusas e limites.** Execução real sem `confirm` devolve 2. Com `confirm`,
devolve 11.

**Exemplos.**

- **Prévia:** `remove { "items": ["node"] }` devolve 11.
- **Sem confirmação:** `remove { "items": ["node"], "dry_run": false }` devolve 2.
- **Confirmado:** `remove { "items": ["node"], "dry_run": false, "confirm": true }` devolve 11.
- **Com options herdadas:** `remove { "items": ["git"], "force": true }` devolve 11.
- **Ler o próximo passo:** `remove { "items": ["specsfy"] }` traz `nextAction` com o npm.

### Tool `update`

**Finalidade.** Atualiza itens nas outras edições; no Windows, roda
`{{bin}} update`, que recusa.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `dry_run` | boolean | não | `true` | Prévia |
| `confirm_security` | boolean | não | – | Repassa `--confirm-security`, sem efeito no Windows |

Campo comum: `edition`.

**Saída.** O erro com `reason` e `nextAction`.

**Efeitos e permissões.** Nenhum.

**Recusas e limites.** Sempre exit code 11 no Windows.

**Exemplos.**

- **Prévia:** `update {}` devolve 11.
- **Real:** `update { "dry_run": false }` devolve 11.
- **Com a option herdada:** `update { "confirm_security": true }` devolve 11.
- **Ler o próximo passo:** `update {}` traz `nextAction` com os provedores.
- **Pedir pela edição:** `update { "edition": "windows" }` devolve 11.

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

**Finalidade.** Devolve os achados do SetupVibe lidos do estado gravado
(`init`, itens da seleção e sobras do SetupVibe 1), sem as sondagens do kit
nativo.

**Entrada.** Só o campo comum `edition`.

**Saída.** `ok` e `findings`, cada achado com `id` e `level` (`ok`,
`warn` ou `fail`).

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Fora do host suportado, exit code 11.

**Exemplos.**

- **Ver o estado gravado:** `health {}`.
- **Saber se houve init:** `health {}` traz o achado do `init`.
- **Achar sobras do SetupVibe 1:** `health {}` lista o que ficou.
- **Comparar com o kit:** `health {}` e depois `doctor {}`, que sonda as unidades.
- **Pela edição:** `health { "edition": "windows" }`.

### Tool `doctor`

**Finalidade.** Roda `{{bin}} doctor`, só inspeção.

**Entrada.** Só o campo comum `edition`.

**Saída.** O plano do kit com `action: "doctor"`.

**Efeitos e permissões.** Nenhum. A tool não repassa `--fix` nem
`--repair-windows`.

**Recusas e limites.** Unidade pendente devolve 10.

**Exemplos.**

- **Diagnóstico:** `doctor {}`.
- **Antes do reparo:** `doctor {}` lista `nextAction`.
- **Depois do init:** `doctor {}` confirma `ready: true`.
- **Ver a sessão:** `doctor {}` mostra a Tailscale pendente.
- **Pela edição:** `doctor { "edition": "windows" }`.

### Tool `report`

**Finalidade.** Roda `{{bin}} report` e devolve o Markdown.

**Entrada.** Só o campo comum `edition`.

**Saída.** `data.markdown`.

**Efeitos e permissões.** Nenhum arquivo é gravado.

**Recusas e limites.** Revise antes de publicar: caminhos do usuário aparecem.

**Exemplos.**

- **Abrir uma issue:** `report {}`.
- **Anexar ao chamado:** `report {}` devolve o texto para colar.
- **Depois de uma falha:** `report {}` inclui o fim do log.
- **Conferir a seleção:** `report {}` mostra `selection.json`.
- **Pela edição:** `report { "edition": "windows" }`.

### Tool `init`

**Finalidade.** Roda `{{bin}} init`, com dry run por padrão.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `dry_run` | boolean | não | `true` | `true` só inspeciona |
| `confirm` | boolean | não | `false` | A pessoa viu o plano e libera as etapas de administrador; a tool repassa `--allow-elevation` |

Campo comum: `edition`. Os campos `user`, `ssh_key` e `nopasswd` existem só no
`init` da Remote; com o servidor iniciado sem edição, enviá-los numa chamada
do Windows devolve 2 antes de rodar o CLI.

**Saída.** O plano do kit com `action: "init"`. Com `dry_run: false` sem
`confirm`, o plano vem com `dryRun: true` e o campo `elevation`.

**Efeitos e permissões.** Com `dry_run: false` sem `confirm`, nada muda. Com
`dry_run: false` e `confirm: true`, os efeitos do `init --allow-elevation`:
as unidades de administrador podem abrir o UAC.

**Recusas e limites.** Unidade que segue pendente devolve o código dela ou 10;
UAC recusado deixa a unidade de administrador com 13.

**Exemplos.**

- **Inspecionar:** `init {}`.
- **Ver o aviso de elevação:** `init { "dry_run": false }` devolve o plano com `elevation`.
- **Aplicar depois do aceite:** `init { "dry_run": false, "confirm": true }`.
- **Campo de outra edição:** `init { "edition": "windows", "user": "ana" }` com o servidor iniciado sem edição devolve 2.
- **Pela edição:** `init { "edition": "windows" }`.

### Tool `migrate`

**Finalidade.** Roda `{{bin}} migrate`, com dry run por padrão.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `dry_run` | boolean | não | `true` | Prévia |
| `confirm` | boolean | não | `false` | Obrigatório na execução real |
| `remove_legacy` | array de enum | não | – | `go`, `rbenv`, `npm-global`, `nodesource` ou `all` |

Campo comum: `edition`.

**Saída.** O `data` de `migrate`, com `v1.windowsState`.

**Efeitos e permissões.** Na execução real, grava `migratedFromV1`.

**Recusas e limites.** Execução real sem `confirm` devolve 2.

**Exemplos.**

- **Procurar rastros:** `migrate {}`.
- **Registrar:** `migrate { "dry_run": false, "confirm": true }`.
- **Sem confirmação:** `migrate { "dry_run": false }` devolve 2.
- **Ver duplicatas:** `migrate { "remove_legacy": ["all"] }`.
- **Pela edição:** `migrate { "edition": "windows" }`.

### Tool `migration_status`

**Finalidade.** Diz se a migração do SetupVibe 1 é possível nesta edição e o que ela mudaria. É a mesma leitura da tela Migração da TUI e da página `/migrate` da web, e de `GET /api/v1/migration`.

**Entrada.**

Campo comum: `edition`.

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

**Finalidade.** Lista as execuções em `~/.setupvibe/logs` e os eventos de uma
delas.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `run` | string | não | a mais recente | Nome da execução |

Campo comum: `edition`.

**Saída.** `runs` e os eventos (`item`, `action`, `status`, `message`).

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Execução inexistente devolve lista vazia.

**Exemplos.**

- **Última execução:** `logs {}`.
- **Uma execução:** `logs { "run": "2026-12-06T10-00-00" }`.
- **Depois de um 10:** `logs {}` mostra a unidade com falha.
- **Depois de um init:** `logs {}` mostra os passos.
- **Pela edição:** `logs { "edition": "windows" }`.

### Tool `tailscale`

**Finalidade.** Lê o cliente Tailscale local: esta máquina, tailnet, peers,
serve e saúde.

**Entrada.** Só o campo comum `edition`.

**Saída.** `ok` e a leitura de `tailscale status` e `tailscale serve`:
esta máquina, tailnet, peers com o tipo de conexão, serve e saúde. Sem o
cliente, `installed: false`.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Não usa a API da Tailscale. A URL de login não sai na
resposta.

**Exemplos.**

- **Estado:** `tailscale {}`.
- **Peers:** `tailscale {}` lista as máquinas da tailnet.
- **Conexão direta:** `tailscale {}` mostra o tipo de conexão de cada peer.
- **Saúde:** `tailscale {}` devolve os avisos do cliente.
- **Pela edição:** `tailscale { "edition": "windows" }`.

### Tool `machine`

**Finalidade.** Uma leitura da máquina: host, CPU, memória, discos, rede e
processos.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `processes` | inteiro de 0 a 50 | não | `8` | Quantidade de processos por CPU |

Campo comum: `edition`.

**Saída.** `ok`, `info` (host, kernel, uptime) e `live` (CPU medida em um
segundo, carga, memória, swap, discos, taxas de rede e processos).

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Valor fora de 0 a 50 é recusado pelo schema.

**Exemplos.**

- **Leitura padrão:** `machine {}`.
- **Mais processos:** `machine { "processes": 20 }`.
- **Sem processos:** `machine { "processes": 0 }`.
- **Disco cheio:** `machine {}` mostra o uso de cada disco.
- **Pela edição:** `machine { "edition": "windows" }`.

## Resources

### Resource `setupvibe://inventory`

**Finalidade.** O catálogo do Windows em JSON: itens, versões e métodos.

**Entrada.** Nenhuma.

**Saída.** O inventário da edição padrão da conexão.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Usa a edição padrão, não o campo `edition`.

**Exemplos.**

- **Ver o kit:** ler `setupvibe://inventory`.
- **Ver a versão do TypeScript:** o item `typescript` traz `7.0.2`.
- **Ver os CLIs:** os itens da categoria `promovaweb`.
- **Ver os provedores:** os métodos citam WinGet, Chocolatey e npm.
- **Antes de um install:** confirmar o ID no inventário.

### Resource `setupvibe://selection`

**Finalidade.** Os itens escolhidos nesta máquina, com versão e estado.

**Entrada.** Nenhuma.

**Saída.** O conteúdo de `selection.json`.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Antes do primeiro `init`, a seleção é vazia.

**Exemplos.**

- **Ver a seleção:** ler `setupvibe://selection`.
- **Conferir uma adoção:** o campo `adopted` marca o que já existia.
- **Depois do auto:** confirmar os IDs escolhidos.
- **Antes de exportar:** comparar com `config export`.
- **Diagnosticar:** comparar com `check`.

### Resource `setupvibe://about`

**Finalidade.** Identidade do binário em JSON.

**Entrada.** Nenhuma.

**Saída.** Os campos da tool `about`.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Nenhuma.

**Exemplos.**

- **Versão:** ler `setupvibe://about`.
- **Executável:** o campo `executable`.
- **Plataforma:** o campo `platform`.
- **Pasta de dados:** o campo `dataDir`.
- **Créditos:** o campo `credits`.

### Resource `setupvibe://exit-codes`

**Finalidade.** Tabela de exit codes em JSON.

**Entrada.** Nenhuma.

**Saída.** A lista da tool `exit_codes`.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Nenhuma.

**Exemplos.**

- **Tabela:** ler `setupvibe://exit-codes`.
- **Código 13:** `SUDO_PASSWORD`.
- **Código 20:** `REBOOT_PENDING`.
- **Código 11:** `UNSUPPORTED_SYSTEM`.
- **Código 30:** `LOCKED`.

### Resource `setupvibe://skill`

**Finalidade.** A documentação inteira em Markdown.

**Entrada.** Nenhuma.

**Saída.** Todos os tópicos.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Texto longo; prefira o resource por tópico.

**Exemplos.**

- **Manual inteiro:** ler `setupvibe://skill`.
- **Contexto inicial:** carregar uma vez por sessão.
- **Buscar uma option:** procurar o nome no texto.
- **Comparar versões:** o texto acompanha a versão do binário.
- **Antes de responder:** confirmar o command no manual.

### Resource `setupvibe://skill/{topic}`

**Finalidade.** Um tópico da documentação.

**Entrada.** `topic` na URI: `cli`, `tui`, `mcp`, `config`, `exit-codes`,
`troubleshooting`, `migration`, `inventory` ou `reference`.

**Saída.** O Markdown do tópico.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Tópico fora da lista é recusado.

**Exemplos.**

- **CLI:** ler `setupvibe://skill/cli`.
- **Diagnóstico:** ler `setupvibe://skill/troubleshooting`.
- **Configuração:** ler `setupvibe://skill/config`.
- **Kit:** ler `setupvibe://skill/inventory`.
- **Referência:** ler `setupvibe://skill/reference`.

## Prompts

### Prompt `operate`

**Finalidade.** Monta a instrução inicial de um agente para operar o binário:
ler a documentação, rodar o CLI com `--json` e tratar o exit code.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `task` | string | sim | nenhum | O que a pessoa quer fazer |

**Saída.** Uma mensagem em `messages`, com nome e versão do binário, a ordem
de leitura e a tarefa.

**Efeitos e permissões.** Nenhum. O prompt não roda command.

**Recusas e limites.** Sem `task`, o schema recusa.

**Exemplos.**

- **Preparar o Windows:** `operate { "task": "preparar o kit nativo" }`.
- **Diagnosticar:** `operate { "task": "descobrir por que o Git não aparece" }`.
- **WSL:** `operate { "task": "instalar uma distro Debian" }`.
- **Skills:** `operate { "task": "instalar as skills da Promovaweb no Codex" }`.
- **Migrar:** `operate { "task": "migrar do desktop.ps1" }`.

## Testar

```powershell
npx @modelcontextprotocol/inspector setupvibe windows mcp
{{bin}} mcp --list --json
```

O Inspector abre uma página local para chamar tools, ler resources e
acompanhar as mensagens JSON-RPC.
