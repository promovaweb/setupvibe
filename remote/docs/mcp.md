# MCP da edição Remote

O `{{bin}} mcp` transforma o processo em um servidor Model Context Protocol
sobre stdio. Um agente lista as ferramentas, lê o estado da máquina e executa o
mesmo CLI que uma pessoa executaria. Nada além do protocolo vai para stdout;
diagnósticos vão para stderr.

```json
{ "mcpServers": { "setupvibe": { "command": "/usr/local/bin/setupvibe", "args": ["remote", "mcp"] } } }
```

Em uma sessão sem shell de login, use o caminho absoluto do binário. Para um
cliente local controlar a VPS, o transporte stdio pode passar por SSH:

```bash
ssh -T dev@203.0.113.10 /usr/local/bin/setupvibe remote mcp
```

Valide antes a conexão por chave e o caminho do binário. Uma sessão MCP recebe
apenas mensagens do protocolo em stdout.

## Configurar nos clientes

```bash
{{bin}} mcp install --dry-run
{{bin}} mcp install
{{bin}} mcp --list
{{bin}} mcp --list --json
```

`mcp install` registra o servidor no Claude Code, no Codex e no OpenCode que
estiverem instalados. Rodar de novo não muda o que já está configurado. A lista
`--list` mostra o nome e a descrição de cada ferramenta, o URI de cada resource
e o prompt.

## Edição da sessão

Cada ferramenta aceita `edition`. Sem o parâmetro, o servidor usa a edição
salva pelo usuário. Como o servidor foi iniciado com o prefixo `remote`, a
edição da conexão é a Remote. Uma chamada explícita mantém o alvo visível:

```json
{ "name": "check", "arguments": { "edition": "remote", "items": ["node", "php"] } }
```

## Ferramentas úteis na Remote

| Ferramenta | O que faz | Altera a máquina |
| --- | --- | --- |
| `system` | SO, versão, arquitetura, WSL, headless, IP público e variação | não |
| `list` | itens do inventário com o status neste sistema | não |
| `check` | itens instalados contra as versões fixadas | não |
| `install` | instala itens e dependências | só com `dry_run: false` |
| `update` | atualiza itens cuja versão fixada mudou | só com `dry_run: false` |
| `remove` | remove itens do espaço do usuário | só com `dry_run: false` e `confirm: true` |
| `doctor` | runtime e achados, com o comando que corrige | não |
| `health` | só os achados do SetupVibe | não |
| `init` | prepara a base da Remote | só com `dry_run: false` |
| `migrate` | migra uma máquina do SetupVibe 1 | só com `dry_run: false` e `confirm: true` |
| `tailscale` | cliente local, tailnet, peers, Serve e saúde | não |
| `machine` | CPU, memória, discos, rede e processos | não |
| `logs` | execuções e eventos de uma delas | não |
| `report` | relatório em Markdown, sem segredos | não |
| `remote_tailscale` | status, netcheck e rotas privadas do Serve | só com `dry_run: false` e `confirm: true` |
| `edition_skills` | skills do catálogo por `agent` e `scope` | só com `dry_run: false` e `confirm: true` |
| `edition_ecosystem` | catálogo Promovaweb e instalação de um CLI | só com `dry_run: false` e `confirm: true` |

A tool `init` recebe `user`, `ssh_key` e `nopasswd`, além de `dry_run`. Ela não
recebe senha: uma conta nova sem chave exige a CLI em um terminal. As demais
ferramentas do núcleo, como `about`, `exit_codes`, `skill`, `config_list`,
`config_get` e `credentials_status`, continuam disponíveis e não mudam a
máquina.

```json
{ "name": "init", "arguments": { "edition": "remote", "user": "dev", "ssh_key": "ssh-ed25519 AAAA...", "dry_run": true } }
```

## Tools da edição

Toda operação que altera a máquina parte de `dry_run: true` e devolve o plano
do `--dry-run` do próprio comando. Para aplicar, mande `dry_run: false` com
`confirm: true`, depois de mostrar o plano à pessoa. Uma ação sem `--dry-run`
no CLI devolve, na prévia, um plano no mesmo formato
(`{ dryRun, provider, action, target, steps[] }`) sem executar nada. Edição
fora da tool, campo desconhecido ou valor inválido saem com `exitCode: 2`
antes de o CLI rodar; um host recusado, como o Windows Server, sai com 11.
Nenhuma dessas tools existe quando o servidor sobe com `desktop` ou `server`.

| Tool | `operation.action` | Campos |
| --- | --- | --- |
| `remote_tailscale` | `status`, `netcheck`, `serve_list` | nenhum |
| `remote_tailscale` | `serve_add` | `path` (padrão `/`), `port`, `http` |
| `remote_tailscale` | `serve_remove` | `path`, `http` |
| `edition_skills` | `list`, `install`, `update`, `remove` | `id` (skill ou grupo `promovaweb`, `recommended`), `agent`, `scope` |
| `edition_ecosystem` | `list`, `install` | `id` de um CLI do catálogo |

As rotas do Serve voltam só com o endereço publicado: o destino local e
qualquer URL com credencial ficam fora da resposta.

```json
{ "name": "remote_tailscale", "arguments": { "operation": { "action": "serve_add", "path": "/app", "port": 3000 } } }
```

## Resources e prompt

O servidor publica o inventário, a seleção, a identidade, a tabela de exit
codes e a documentação embutida como resources. O prompt `operate` orienta um
agente a começar pelo diagnóstico e a mostrar o plano antes de instalar.

## Limites

Ferramentas que alteram a máquina fazem dry run por padrão. `remove` e `migrate`
também exigem `confirm: true`. Nenhuma ferramenta devolve valor de credencial e
nenhuma grava `settings.json`: a escrita de preferências fica no CLI. Um achado
`fail` do `doctor` volta com `isError` e o código correspondente; leia
`exitCode` antes de `isError`.

Antes de sugerir um comando, leia o tópico `cli` pela tool `skill`. Antes de
instalar ou remover, rode o dry run e mostre o plano à pessoa. O catálogo
completo sai em `{{bin}} mcp --list --json`; a configuração dos arquivos de
estado está em [configuration.md](configuration.md).
