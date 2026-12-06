# Windows e WSL

O Windows não aceita o mesmo preparo de um Linux. O gerenciador de pacotes é
outro, o shell é PowerShell e boa parte das ferramentas que um projeto espera
roda dentro do WSL. O SetupVibe trata o PC com Windows com duas edições do
mesmo executável e deixa o stack Linux para a Remote, dentro da distro:

| Edição | Onde roda | O que faz |
| --- | --- | --- |
| `windows` | Windows cliente x64 | prepara a conta, confere e instala o kit nativo, cuida do SSH de saída e das skills |
| `wsl` | o mesmo Windows | habilita o WSL 2, instala ou adota o Debian e administra as distros |
| `remote` | dentro do Debian do WSL 2 | instala o stack Linux: linguagens, shell, CLIs e agentes |

As duas edições do Windows exigem Windows cliente x64 com build 22621 ou mais
recente. Outra arquitetura, uma build anterior e o Windows Server saem com 11,
`UNSUPPORTED_SYSTEM`, antes de qualquer alteração.

## Instalar no Windows

O installer do Windows é um script PowerShell servido pelo branch `v2`. Ele lê a
versão do canal, baixa `setupvibe-windows-x64.exe`, confere o `SHA256SUMS`,
instala em `%LOCALAPPDATA%\Programs\SetupVibe` e acrescenta a pasta ao `PATH` do
usuário.

```powershell
irm https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1 | iex
```

Para passar argumentos ao binário, use a forma de scriptblock. Os argumentos
depois do script vão para o executável instalado:

```powershell
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1))) windows init --dry-run
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1))) --edition wsl doctor
```

A variável `SETUPVIBE_EDITION` aceita `windows`, `wsl` e `desktop`, e
`SETUPVIBE_CHANNEL` escolhe `stable` ou `beta`. O endereço público
`windows.setupvibe.dev` continua servindo o SetupVibe 1; o endereço acima é o
publicado no branch `v2`.

Sem edição no comando e sem preferência salva, o binário usa `windows` no
Windows. Para que os comandos sem prefixo usem o WSL, salve a escolha:

```powershell
setupvibe edition set wsl
```

![Início da TUI da edição Windows: cartões dos módulos com o resumo de cada um e o próximo passo](../images/tui/windows-inicio.png)

## O kit nativo

A edição `windows` instala pouco, de propósito: o que um PC precisa para
trabalhar numa VPS e num repositório Node, sem trocar o shell nem o perfil do
PowerShell.

| Item | De onde vem |
| --- | --- |
| `powershell` | o Windows PowerShell ou o PowerShell 7 que já estão na máquina |
| `openssh-client` | a capability `OpenSSH.Client` do Windows |
| `git` | WinGet (`Git.Git`) ou Chocolatey (`git`) |
| `node` | WinGet (`OpenJS.NodeJS.LTS`) ou Chocolatey (`nodejs-lts`), na versão LTS, com `npm` e `npx` conferidos |
| `typescript` | o npm da sessão, na versão 7.0.2 |
| `tailscale` | WinGet (`Tailscale.Tailscale`) ou Chocolatey (`tailscale`) |

O WinGet é a primeira escolha. O Chocolatey entra quando o WinGet não existe.
Um pacote que o Chocolatey já registra nunca é instalado de novo pelo WinGet:
o comando para e pede que você confira o `PATH` ou repare o pacote pelo
Chocolatey. Os CLIs da Promovaweb com versão para Windows (`clickupfy`,
`designfy`, `discordfy`, `inboundfy`, `pagespeedfy` e `specsfy`) entram como
itens opcionais, pelo npm da sessão.

O kit não instala ZSH, Starship, tmux, runtimes pelo mise nem aplicativos
gráficos, e a edição não tem o command `shell`. Para esse stack, use a Remote
numa distro do WSL, mais adiante neste capítulo.

### Preparar a conta

O `init` confere os componentes do kit e instala o que falta. Comece pelo
plano:

```powershell
setupvibe windows init --dry-run
setupvibe windows init --allow-elevation --yes
```

As operações que pedem administrador só rodam com `--allow-elevation`. Numa
sessão interativa, o WinGet pode abrir o próprio pedido do UAC. Os outros
provedores, como a capability do OpenSSH e o Chocolatey, exigem um PowerShell
elevado do mesmo usuário. Sem a option ou sem a sessão elevada, o comando sai
com 13, `SUDO_PASSWORD`, e diz como retomar. A capability do OpenSSH pode
pedir reinício: nesse caso, o comando sai com 20, `REBOOT_PENDING`, e você
repete o `init` depois de reiniciar, com o mesmo usuário.

`--config <arquivo>` lê um JSON com `git.name` e `git.email` e preenche a
identidade global do Git quando ela falta. `--non-interactive` roda sem
diálogos. Ao gravar, o `init` registra os itens em
`~/.setupvibe/selection.json` e o resultado da conferência no campo
`nativeHost` de `~/.setupvibe/config.json`. Um componente que já estava na
máquina entra como adotado.

### Listar, instalar e conferir

```powershell
setupvibe windows list
setupvibe windows list --category promovaweb --check
setupvibe windows install node typescript --dry-run
setupvibe windows install git --allow-elevation
setupvibe windows check node typescript --json
```

O `list` mostra cada item com o estado `installed`, `available`, `failed` ou
`unsupported`. O `install` puxa as dependências de cada item, como o `node`
antes do `typescript`, e aceita as mesmas options do `init`. O `check` confere
a versão e o executável de cada item selecionado; sem argumentos, usa a
seleção salva ou o kit `essencial`. Ele sai com 10, `PARTIAL`, quando algum
item não confere.

![Inventário da edição Windows com um item marcado para instalar](../images/tui/windows-inventario.png)

![Plano de instalação na edição Windows: passos do --dry-run antes de confirmar](../images/tui/windows-plano.png)

`update` e `remove` ainda não existem no kit do Windows e saem com 11. Para
atualizar ou remover, use o provedor de onde o item veio (WinGet, Chocolatey,
capability do Windows ou npm) e confira com `setupvibe windows check`.

### Sem perguntas

O `auto` prepara a seleção sem diálogos. `--profile` escolhe entre o kit
`essencial` e o perfil vazio `none`, e `--only` e `--exclude` acrescentam e
tiram IDs separados por vírgula. `--config` lê as respostas de um
`config export`, e `--plan` grava a prévia em JSON sem alterar nada.

```powershell
setupvibe windows auto --profile essencial --dry-run
setupvibe windows auto --only clickupfy --plan plan.json
setupvibe windows auto --allow-elevation --yes
```

## SSH de saída

Para trabalhar numa VPS, o Windows precisa de uma chave e do servidor
confiável em `known_hosts`. O command `ssh` faz o percurso com o cliente
OpenSSH:

```powershell
setupvibe windows ssh key list
setupvibe windows ssh key create --name vps-dev
setupvibe windows ssh copy-id dev@vps --key $HOME\.ssh\vps-dev.pub
setupvibe windows ssh test dev@vps --key $HOME\.ssh\vps-dev.pub
```

O `key list` mostra as chaves públicas de `~/.ssh` com a impressão digital
SHA-256. O `key create` cria um par Ed25519 com o nome escolhido e pede a senha
da chave no terminal; sem terminal, passe `--no-passphrase` ou o comando sai
com 2. Um nome que já existe também sai com 2.

O `copy-id` envia só a chave pública a um servidor Unix e testa uma sessão nova
por chave. O `test` faz apenas o teste, sem pedir senha, e só passa quando o
servidor aceitou a chave escolhida. Os dois exigem o servidor em
`known_hosts`: um servidor desconhecido termina com 10, `PARTIAL`, e a
mensagem pede que você confira a impressão digital por um canal confiável
antes do primeiro acesso. `--port` muda a porta, que é 22 por padrão.

## Diagnóstico no Windows

`setupvibe windows doctor` confere os executáveis do kit, o ambiente e a
conexão do Tailscale, sem alterar nada. Com `--fix`, aplica os reparos
suportados e confere de novo:

```powershell
setupvibe windows doctor
setupvibe windows doctor --fix --allow-elevation
```

A reparação dos componentes do Windows é explícita e demora:

```powershell
setupvibe windows doctor --repair-windows --dry-run
setupvibe windows doctor --repair-windows
```

Ela roda `DISM /Online /Cleanup-Image /RestoreHealth` e depois `sfc /scannow`
na sessão elevada e sai com 10 quando um dos dois falha. Um component store
que não pode ser reparado exige a imagem de instalação da mesma build.

## A edição WSL

A edição `wsl` roda no host Windows e cuida do WSL 2. Ela não instala
ferramentas Linux: `auto`, `install`, `update`, `remove`, `skill`, `shell` e
`user` saem com 2 e indicam o command equivalente da Remote dentro da distro.

![Início da TUI da edição WSL: cartões dos módulos com o resumo de cada um e o próximo passo](../images/tui/wsl-inicio.png)

### Conferir o host

```powershell
setupvibe wsl doctor
setupvibe wsl check
```

O `doctor` confere o Windows, a virtualização no firmware, o backend do WSL e o
reinício pendente. O `check` responde se o Windows está pronto para rodar
distros WSL 2 e sai com 10 quando não está, o que serve a um script.

### Preparar o WSL 2 e o Debian

```powershell
setupvibe wsl init --dry-run
setupvibe wsl init
```

O plano do `init` habilita os recursos `VirtualMachinePlatform` e
`Microsoft-Windows-Subsystem-Linux` pelo `dism.exe`, liga o backend com
`wsl --install --no-distribution`, define o WSL 2 como padrão e cria ou adota a
distro. O nome padrão é `Debian`; passe outro como argumento, como em
`setupvibe wsl init trabalho`. Uma distro registrada com o mesmo nome é
adotada, desde que use WSL 2. No fim, o `init` confere que a distro roda
Debian 12 ou 13 e grava o recibo em `~/.setupvibe/virtualization/`.

![Plano do --dry-run de uma ação na tela WSL da edição WSL, antes de confirmar](../images/tui/wsl-wsl-plano.png)

| Situação | Exit code | O que fazer |
| --- | --- | --- |
| o Windows pede reinício | 20 `REBOOT_PENDING` | reinicie, entre com o mesmo usuário e rode `setupvibe wsl init` de novo |
| virtualização desligada no firmware | 3 `CONFIG` | ligue a virtualização na BIOS ou UEFI |
| a distro não terminou o primeiro início | 10 `PARTIAL` | conclua o primeiro início no Windows e repita o `init` |
| a distro não é Debian 12 ou 13 | 11 `UNSUPPORTED_SYSTEM` | escolha outro nome ou instale o Debian |
| outra operação de WSL em andamento | 30 `LOCKED` | espere a outra terminar |

### Administrar as distros

```powershell
setupvibe wsl list
setupvibe wsl distro list --available
setupvibe wsl distro status Debian
setupvibe wsl distro start Debian
setupvibe wsl distro shell Debian
setupvibe wsl distro stop Debian
```

O `list` e o `distro list` mostram as distros registradas para o seu usuário;
com `--available`, o `distro list` consulta as imagens oferecidas online, que
são outra lista. O `distro install <nome>` instala o Debian com aquele nome ou
adota a distro Debian já registrada. O `distro shell` abre um terminal na
distro e precisa de um terminal interativo; sem ele, sai com 8, `NO_TTY`.

![Tela WSL da edição WSL: lista à esquerda e detalhes da instância selecionada](../images/tui/wsl-wsl.png)

![Ações da instância parada na tela WSL da edição WSL](../images/tui/wsl-wsl-acoes.png)

## A Remote dentro da distro

Com o Debian no lugar, o `distro provision` prepara a edição Remote dentro dele,
para a sua conta Linux:

```powershell
setupvibe wsl distro provision Debian --user ana --dry-run
setupvibe wsl distro provision Debian --user ana --ssh-key $HOME\.ssh\vps-dev.pub
```

O plano confere que o convidado roda Debian 12 ou 13 em x64 ou arm64. O host
baixa o `SHA256SUMS` da versão que está rodando e confere a assinatura Sigstore
com o `cosign`, quando ele existe no Windows; sem `cosign`, a assinatura fica
como pulada e vale só o SHA-256, o que o plano e o resultado informam. O
convidado recebe só o SHA-256 esperado: mantém `/usr/local/bin/setupvibe`
quando a versão e os bytes conferem, ou baixa só aquele binário e confere antes
de instalar. Depois roda `setupvibe remote init` para o usuário de `--user`.

`--ssh-key` aceita a chave pública ou o caminho do arquivo. `--nopasswd`
concede sudo sem senha durante o preparo. Sem `--user`, o comando sai com 2.

Depois, entre na distro e trabalhe com a Remote, como numa VPS:

```bash
setupvibe remote doctor
setupvibe remote install node php
setupvibe remote skill install promovaweb --agent claude-code --scope user
```

Dentro da distro, a Remote detecta o WSL pelo `WSL_DISTRO_NAME` ou pelo
`/proc/version` e usa a lista para Debian, Ubuntu e WSL. Para instalar o
binário na distro sem o `provision`, use o installer Linux com
`--edition remote`, como no capítulo
[Instalação e primeiro uso](01-instalacao-e-primeiro-uso.md).

## Exportar, importar e remover

```powershell
setupvibe wsl distro export Debian D:\backup\debian.tar
setupvibe wsl distro import Debian2 D:\backup\debian.tar --dir D:\wsl\debian2 --dry-run
setupvibe wsl distro remove Debian2 --confirm Debian2 --dry-run
```

O `export` grava a distro num arquivo novo, com caminho absoluto numa unidade
do Windows. O `import` cria uma distro WSL 2 nova a partir do arquivo, numa
pasta vazia indicada em `--dir`; um nome que já pertence a outra distro sai com
3. O `remove` desregistra a distro e apaga o disco virtual dela, por isso exige
`--confirm` com o nome exato. Exporte antes de remover o que quer guardar.

![Confirmação da remoção na tela WSL da edição WSL, com o aviso e --confirm](../images/tui/wsl-wsl-confirmacao.png)

## A tela WSL e o MCP

As edições `windows` e `wsl` têm o cartão 8, **WSL**, na TUI, com as distros e
as mesmas ações do CLI. Abra direto com:

![Tela WSL da edição Windows: lista à esquerda e detalhes da instância selecionada](../images/tui/windows-wsl.png)

```powershell
setupvibe windows tui --tab wsl
```

O capítulo [A TUI](04-a-tui.md) mostra a tela e as teclas. Para agentes, a tool
`wsl_distro` do MCP executa as mesmas operações, com dry run por padrão e
`confirm_name` para remover, como o capítulo
[Agentes de IA e MCP](08-agentes-e-mcp.md) mostra.

## A Desktop no Windows

Instalações anteriores continuam com a edição Desktop no Windows, por
compatibilidade. Ela instala os utilitários pelo WinGet e os runtimes pelo mise
e grava um bloco em `%USERPROFILE%\.wslconfig`, com rede espelhada e firewall do
Hyper-V ligado. Com esse firewall, um serviço que responde dentro do WSL não
responde a partir do Windows até você abrir a porta, num PowerShell elevado:

```powershell
New-NetFirewallHyperVRule -Name setupvibe-3000 -DisplayName setupvibe-3000 -Direction Inbound -VMCreatorId '{40E0AC32-46A5-438A-A0B2-2B479E8F2E90}' -Protocol TCP -LocalPorts 3000
```

Com a Desktop salva, `setupvibe edition` sugere a edição `windows`. A troca não
remove nada da máquina.

## Se algo der errado

| Sintoma | Causa provável | O que fazer |
| --- | --- | --- |
| exit code 11 em qualquer command | Windows Server, build anterior a 22621 ou outra arquitetura | use um Windows cliente x64 atualizado |
| exit code 13 no `init` ou no `install` | operação de administrador sem `--allow-elevation` ou sem sessão elevada | repita num PowerShell elevado com `--allow-elevation` |
| exit code 20 no `init` | o OpenSSH ou o WSL pediram reinício | reinicie e repita com o mesmo usuário |
| `update` ou `remove` saem com 11 | o kit do Windows ainda não tem essas operações | use o provedor do item e confira com `check` |
| `ssh copy-id` sai com 10 | o servidor não está em `known_hosts` | confira a impressão digital e conecte uma vez com `ssh` |
| `setupvibe wsl install` sai com 2 | a edição WSL não instala ferramentas Linux | rode `setupvibe remote install` dentro da distro |
| `setupvibe: command not found` | pasta fora do `PATH` do usuário | abra um terminal novo ou acrescente a pasta |

![Tela WSL da edição WSL com permissão insuficiente](../images/tui/wsl-wsl-erro.png)

## Próximo passo

Windows e WSL têm o que precisam. O capítulo [Vindo do SetupVibe 1](10-vindo-do-setupvibe-1.md)
trata da máquina que já foi preparada pelo produto anterior e precisa migrar sem
perder configuração.
