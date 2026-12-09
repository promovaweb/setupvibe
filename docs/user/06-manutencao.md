# Manutenção

Depois de uma atualização do sistema ou de uma falha num item, você pode
conferir o estado da máquina antes de reinstalar ferramentas. Os comandos
deste capítulo ajudam a localizar a falha e a aplicar a correção indicada. Os
exemplos usam `linux`, a edição da máquina de exemplo. Quando o command muda
de uma edição para outra, a seção diz o que muda.

## Diagnóstico

`setupvibe linux doctor` confere o runtime e o estado da instalação para identificar
pré-requisitos pendentes e falhas nos itens selecionados. Ele também examina o
bloco do shell, o `PATH` e os restos do SetupVibe 1. O `doctor` muda por
edição:

| Edição | O que o `doctor` confere | Correção |
| --- | --- | --- |
| `remote`, `omarchy`, `linux`, `server` | runtime, estado, pré-requisitos, itens, shell e restos do SetupVibe 1 | `--fix` aplica as correções seguras |
| `macos`, `windows` | os executáveis do kit nativo, o ambiente e a conexão do Tailscale | `--fix` repara o kit; o que pede administrador exige `--allow-elevation` |
| `windows` | o mesmo, mais o reparo dos componentes do Windows | `--repair-windows` roda DISM e SFC |
| `wsl` | Windows, virtualização, o backend do WSL e reinício pendente | só lê; o preparo é do `setupvibe wsl init` |

```bash
setupvibe linux doctor
setupvibe linux doctor --fix
```

`--fix` aplica as correções seguras: cria `~/.local/bin`, corrige o modo da
pasta de estado e escreve o bloco do shell. Antes de gravar o bloco, ele converte
os arquivos do SetupVibe 1, igual ao `auto` e ao `shell apply`. O que exige
uma escolha sua, como remover uma duplicidade ou trocar de edição, fica listado com o
comando que resolve.

Antes de listar os achados, o `doctor` recheca os itens marcados como `fail` e grava `ok` em `selection.json` quando o item volta a passar. O `check` e o `install` fazem o mesmo ao conferir um item, então um estado de falha antigo não fica preso no arquivo.

Numa máquina que usa APT, como Debian, Ubuntu, Linux Mint ou Zorin, o `doctor` também aponta o mesmo repositório ativo em dois arquivos com chaves diferentes: o `setupvibe-*.list` que ele gravou e o arquivo que você mantém. O `--fix` remove só o arquivo do SetupVibe e roda `apt-get update`, sem tocar no seu.

Dentro da unit do systemd, o aviso de PATH muda de texto: em vez de pedir um shell novo, ele orienta a regravar a unit com `setupvibe <edição> service install --yes`, porque o PATH do serviço vem do `Environment=PATH=` da unit.

![Doctor na edição Linux: problemas, avisos e o comando que corrige cada um](../images/tui/linux-doctor.png)

Um achado de nível `fail` faz o comando sair com 3, `CONFIG`, mesmo que os
outros estejam aprovados. Leia o texto antes de tratar como falha de configuração
no sentido literal.

No Windows, a reparação dos componentes do sistema é explícita e demora:

```powershell
setupvibe windows doctor --repair-windows --dry-run
setupvibe windows doctor --repair-windows
```

Ela roda `DISM /RestoreHealth` e depois `sfc /scannow` e exige PowerShell
elevado. O capítulo [Windows e WSL](09-windows-e-wsl.md) mostra o `doctor` do
kit nativo e o do WSL.

![Diagnóstico do CLI com verificações do runtime e do ambiente de trabalho](../images/cli/linux-doctor.png)

## Atualizar o binário

O `upgrade` consulta primeiro o arquivo `SEMVER` na raiz da branch `v2` no
GitHub (`https://raw.githubusercontent.com/promovaweb/setupvibe/v2/SEMVER`),
usando `version.json` para `minimum`, `changelog` e como reserva. Quando há uma
versão mais nova, baixa o asset da GitHub Release `v<SEMVER>`, confere o
`SHA256SUMS` e, quando o `cosign` está no `PATH`, a assinatura Sigstore desse
arquivo antes de substituir o executável de forma atômica. Uma assinatura ou
checksum divergente interrompe a troca sem alterar o binário atual.

```bash
setupvibe linux upgrade --check
setupvibe linux upgrade --dry-run
setupvibe linux upgrade
```

Use `--check` para consultar a disponibilidade de uma versão sem baixá-la e
`--dry-run` para ver o plano de atualização (asset, checksum e caminho do
executável). O canal de reserva vem de `config.json` ou de `--channel beta`.
Quando o binário está em `/usr/local/bin`, a troca precisa de permissão de
escrita nesse diretório. Rodando a partir do código-fonte, o comando recusa a
troca com código `USAGE` (2).

Na interface web (faixa superior e página Sobre), na TUI (tecla `U` na tela
Sobre) e no MCP (tool `upgrade`), a ação **Atualizar agora** executa o mesmo
comando registrado `upgrade` com plano, confirmação, progresso e resultado.

![Sobre na edição Linux: versão, executável e créditos](../images/tui/linux-sobre.png)

Depois de atualizar o binário, rode o `update` para aplicar as versões que a
lista nova fixa:

```bash
setupvibe linux upgrade && setupvibe linux update
```

O `upgrade` troca o binário e o `update` aplica as versões dos itens. As etapas
são separadas para você conferir as alterações antes de aplicá-las à máquina.

## Relatório para uma issue

`setupvibe linux report` monta um Markdown com sistema, achados do doctor, itens, apps
externos, último run e as últimas linhas do log. Valores de variáveis sensíveis
saem mascarados.

```bash
setupvibe linux report
setupvibe linux report --output report.md
```

O relatório não substitui o log completo quando o problema depende de detalhe.
Para anexar numa issue do GitHub sem abrir o editor:

```bash
setupvibe linux report --output report.md && gh issue create --body-file report.md
```

## Logs e o último resultado

Cada execução grava `~/.setupvibe/logs/<data>-<command>.log`, com um evento
NDJSON por linha. O `auto` grava também `~/.setupvibe/last-run.json`, com o
resultado passo a passo.

Três formas de ler:

```bash
setupvibe linux tui --tab logs
tail -n 40 ~/.setupvibe/logs/*.log
jq '.steps[] | select(.status=="fail")' ~/.setupvibe/last-run.json
```

A TUI mostra a execução e os eventos dentro do módulo Logs, com a mensagem de
erro abaixo de cada falha. No terminal, o `tail` resolve o caso de uma execução
recente. Use o `jq` para filtrar os passos do `last-run.json`.

![Eventos da instalação selecionada no módulo Logs](../images/tui/linux-logs.png)

## Repetir uma seleção em outra máquina

`config export` grava a seleção e a identidade do Git num arquivo sem segredo.
`config import` instala os itens desse arquivo pelo mesmo procedimento de
`install` e aplica a identidade do Git.

```bash
setupvibe linux config export selecao.json
setupvibe linux config import selecao.json --dry-run
setupvibe linux config import selecao.json
```

O arquivo exportado não carrega credencial. Numa máquina nova, instale o
binário e rode o `init` antes de importar, porque `install` e `config import`
exigem a preparação concluída.

## Remover o SetupVibe

`self uninstall` tira os blocos do shell, a regra de sudo, os binários
encontrados e, sem `--keep-data`, a pasta `~/.setupvibe/`. Backups dos seus
arquivos, volumes do Portainer e restos do SetupVibe 1 ficam.

```bash
setupvibe linux self uninstall --dry-run
setupvibe linux self uninstall --yes
```

`--keep-data` mantém estado, logs e backups. `--items` remove também os itens
instalados no espaço do usuário, que de outra forma continuam na máquina. Sem
terminal, `--yes` é obrigatório. O `self uninstall` existe em todas as
edições, menos na `wsl`.

## Chave SSH num servidor

O command `ssh` tem duas formas, conforme a edição.

Na Remote, no Omarchy, na Linux e na Server, `ssh copy-id` acrescenta a sua
chave pública ao `authorized_keys` do servidor remoto uma única vez, com os
modos corretos. O comando envia a chave pela entrada padrão, fora dos
argumentos do processo. Sem `--key`, ele usa a primeira entre
`~/.ssh/id_ed25519.pub`, `id_ecdsa.pub` e `id_rsa.pub`.

```bash
setupvibe linux ssh copy-id deploy@203.0.113.10
setupvibe linux ssh copy-id deploy@host --port 2222
```

Com `--password-stdin`, a senha do servidor é lida da entrada e respondida pelo
`sshpass`. Sem chave pública na máquina, o comando termina com 6, `NOT_FOUND`.

No macOS e no Windows, `ssh` cuida do acesso de saída com o cliente OpenSSH,
em quatro subcommands:

| Command | O que faz |
| --- | --- |
| `ssh key list` | lista as chaves públicas de `~/.ssh` com a impressão digital SHA-256 |
| `ssh key create --name <nome>` | cria um par Ed25519 com o nome escolhido; `--no-passphrase` permite a chave privada sem senha |
| `ssh copy-id <destino>` | envia a chave pública a um servidor Unix conhecido e testa uma sessão nova só por chave |
| `ssh test <destino>` | testa a conexão por chave sem pedir senha |

```bash
setupvibe macos ssh key create --name vps-dev
setupvibe macos ssh copy-id dev@vps --key ~/.ssh/vps-dev.pub
setupvibe macos ssh test dev@vps --key ~/.ssh/vps-dev.pub
```

O servidor precisa estar em `known_hosts` antes do `copy-id` e do `test`: o
SetupVibe não aceita uma chave de host nova sozinho. Confira a impressão digital
do servidor por outro canal e conecte uma vez com `ssh` para gravá-la. O
`test` só passa quando o servidor aceitou a chave escolhida. `--port` muda a
porta, que é 22 por padrão.

## Skills de agente

Nas edições Remote, macOS, Windows e Omarchy, `skill` administra as skills do
catálogo por agente e por escopo. Cada skill está presa a um commit e a um
SHA-256, e o SetupVibe registra o que instalou em
`~/.setupvibe/ecosystem/skills/`.

| Command | O que faz |
| --- | --- |
| `skill list [id]` | lista as skills do catálogo, a revisão e os destinos |
| `skill install <id>` | instala uma skill ou um grupo |
| `skill update [id]` | atualiza as skills administradas no escopo escolhido |
| `skill remove <id>` | remove a skill ou o grupo administrado |

O `id` é uma skill do catálogo ou um dos grupos `promovaweb` e
`recommended`. `--agent` escolhe quem lê a skill (`codex`, `claude-code`,
`opencode` ou `antigravity-cli`, com `codex` por padrão) e `--scope`
escolhe o projeto atual (`project`, o padrão) ou o usuário da sessão
(`user`). `install`, `update` e `remove` aceitam `--dry-run`.

```bash
setupvibe remote skill list --agent claude-code
setupvibe remote skill install promovaweb --agent claude-code --scope user --dry-run
setupvibe remote skill install herdrfy --agent codex --scope user
setupvibe remote skill update --agent codex --scope user
```

O skills CLI da Vercel continua disponível: os argumentos vão depois de `--`.
Na Linux e na Server, essa é a única forma do `skill`:

```bash
setupvibe linux skill -- list
setupvibe linux skill -- add promovaweb/herdrfy -g -a claude-code -a codex -a antigravity-cli -a opencode
setupvibe linux skill -- add https://github.com/promovaweb/setupvibe/tree/v2/linux/skills/setupvibe
```

A última linha instala a skill que ensina um agente a operar o próprio binário.
Ela está em `linux/skills/setupvibe` e em `server/skills/setupvibe-server`.
Na edição `wsl`, `skill` sai com 2 e indica `setupvibe remote skill` dentro
da distro.

## Documentação embutida

O binário carrega a documentação que um agente lê sem o repositório:

```bash
setupvibe linux --skill
setupvibe windows docs inventory
setupvibe wsl docs cli --lang en
```

`--skill` aceita `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`,
`migration`, `inventory` e `reference`. O `docs` aceita os mesmos tópicos e
`--lang`. A documentação impressa é a da edição do prefixo, e o tópico
`reference` traz só a referência gerada do registro daquela edição, com
commands, options e exit codes.

## Rotina

Uma sequência curta cobre a maior parte da manutenção:

| Frequência | Comando | Para que |
| --- | --- | --- |
| depois de uma atualização do sistema | `setupvibe linux doctor` | ver o que mudou de estado |
| antes de abrir uma issue | `setupvibe linux report` | anexar o estado sem segredo |
| quando o binário avisa de versão nova | `setupvibe linux upgrade && setupvibe linux update` | trocar binário e versões fixadas |
| antes de formatar a máquina | `setupvibe linux config export` | levar a seleção para a próxima |

## Próximo passo

O capítulo [Servidor e segurança](07-servidor-e-seguranca.md) trata da máquina
de operação: usuário de trabalho, UFW, fail2ban, SSH e Swarm.
