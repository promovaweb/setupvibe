# Tutorial: instalar o SetupVibe 2

Este tutorial leva uma máquina nova até o primeiro conjunto de ferramentas
instalado e conferido. Cada passo mostra o comando exato e o que deve aparecer
na tela. O caminho é o mesmo em todas as edições; muda o prefixo e o que cada
sistema aceita.

## O que você vai conseguir

No fim, a máquina tem:

- o binário `setupvibe` com versão e checksum conferidos;
- a edição do sistema gravada como padrão da sua conta;
- os pré-requisitos de compilação e o mise instalados pelo `init`;
- os primeiros itens da lista instalados, com a versão fixada;
- `check` e `doctor` respondendo sem falha.

Tempo médio: de 10 a 25 minutos, conforme a rede e a quantidade de itens.

## O que precisa antes

- Um terminal na máquina onde o SetupVibe vai rodar. Nas edições Linux, macOS
  e Omarchy, a sua conta comum, não root. A Server aceita root; a Remote aceita
  root apenas para criar a conta de trabalho.
- Acesso HTTPS a `github.com` e às releases do projeto. Em rede corporativa,
  o `curl` respeita `HTTPS_PROXY` e o `auto` aceita `--ca-file`.
- `curl` e `ca-certificates` numa imagem mínima de Debian ou Ubuntu.
- Pelo menos 10 GB livres na pasta pessoal, ou 5 GB na Server. O `init`
  confere isso e para antes de alterar a máquina quando falta espaço. Memória
  abaixo de 2 GB gera aviso, e o perfil `remoto` acrescenta swap.

As versões mínimas de sistema estão na tabela de
[edições](../comecar/escolher-a-edicao.md#qual-edição-usar) e no capítulo
[Instalação e primeiro uso](../user/01-instalacao-e-primeiro-uso.md#o-que-a-máquina-precisa).

## Passo 1. Escolha a edição

A edição é definida pela máquina, não pelo gosto. O prefixo escolhe a lista de
itens, as recusas e as telas.

| Sua máquina | Edição | Primeiro comando |
| --- | --- | --- |
| VPS ou máquina Debian/Ubuntu sem tela | `remote` | `setupvibe remote init --user dev --dry-run` |
| Debian dentro do WSL 2 | `remote`, dentro da distro | `setupvibe remote init --dry-run` |
| Mac com macOS 12 ou mais recente | `macos` | `setupvibe macos init --dry-run` |
| PC com Windows 11, para usar o próprio Windows | `windows` | `setupvibe windows init --dry-run` |
| PC com Windows 11, para ter um Debian no WSL 2 | `wsl` | `setupvibe wsl init --dry-run` |
| Estação Omarchy | `omarchy` | `setupvibe omarchy init --dry-run` |
| PC com Debian, Ubuntu, Mint ou Zorin e interface gráfica | `linux` | `setupvibe linux init --dry-run` |
| Servidor de aplicações ou nó do Docker Swarm | `server` | `setupvibe server init --dry-run` |

Se ficar na dúvida, rode `setupvibe` num terminal e escolha no menu. A TUI
sugere uma edição pela máquina e só grava depois que você confirma. Para
comparar as recusas de cada uma, leia [Escolher a edição](../comecar/escolher-a-edicao.md).

## Passo 2. Baixe e confira o binário

No Linux e no macOS, o instalador lê a versão do canal, baixa o binário do
release, confere o `SHA256SUMS` e, quando o `cosign` está na máquina, a
assinatura Sigstore do arquivo.

Comece pela prévia, que não altera nada:

```bash
curl --proto '=https' --tlsv1.2 -fL -o install.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_INSTALL_DRY_RUN=1 sh install.sh --edition linux
```

A saída nomeia a versão, o binário, o arquivo de checksums e o destino:

```text
version=2.0.0-dev.102
binary=https://github.com/promovaweb/setupvibe/releases/download/v2.0.0-dev.102/setupvibe-linux-x64
checksums=https://github.com/promovaweb/setupvibe/releases/download/v2.0.0-dev.102/SHA256SUMS
install=/home/ana/.local/bin/setupvibe
```

Com o destino conferido, instale:

```bash
sh install.sh --edition linux
```

```text
Downloading setupvibe 2.0.0-dev.102 for linux-x64...
Signature of SHA256SUMS verified with cosign for v2.0.0-dev.102.
Installed /home/ana/.local/bin/setupvibe (2.0.0-dev.102).
```

A linha da assinatura aparece só quando o `cosign` existe. Sem ele, a
conferência fica no SHA-256. O destino é `~/.local/bin` na conta comum e
`/usr/local/bin` como root. Quando a pasta não está no `PATH`, o instalador
avisa em vez de editar o seu shell.

Confira a versão:

```bash
setupvibe --version
```

```text
setupvibe 2.0.0-dev.102
```

O canal `beta` serve para testar uma versão antes da estável e usa a mesma
verificação:

```bash
SETUPVIBE_CHANNEL=beta sh install.sh --edition linux
```

Para fixar uma versão publicada, use `SETUPVIBE_VERSION`, por exemplo
`SETUPVIBE_VERSION=2.0.0-dev.46 sh install.sh --edition linux`. O instalador
confere a versão e recusa um formato inválido antes de baixar.

## Passo 3. Abra a primeira vez e salve a edição

Num terminal de verdade, `setupvibe` sem argumentos abre a TUI. Sem edição
gravada, ela abre a escolha de edição e sugere a da máquina. Confirme e o
SetupVibe grava a preferência em `~/.setupvibe/edition.json`.

Para registrar pelo CLI, sem abrir a TUI:

```bash
setupvibe edition set linux
setupvibe edition
```

```text
Saved edition: linux
```

A partir daí, um comando sem prefixo usa essa edição e avisa em stderr:

```text
Using saved edition: linux.
```

Para uma execução específica, escreva o prefixo no comando, como
`setupvibe server doctor`. O prefixo vale só naquela linha. No macOS e no
Windows, sem edição salva, o binário usa `macos` e `windows`; nos outros
sistemas, os comandos sem edição saem com 15, `EDITION_REQUIRED`.

## Passo 4. Prepare a máquina com `init`

O `init` instala as dependências de compilação e o mise, grava o primeiro
registro e para. Ele não instala o resto da lista. Rode o plano primeiro:

```bash
setupvibe linux init --dry-run
```

As primeiras linhas conferem o ambiente, e o plano lista cada passo:

```text
Requirements

✓ user: not root
✓ disk: 74.0 GB free (minimum 10 GB)
✓ memory: 20.5 GB
✓ locale: en_US.UTF-8
✓ network: github.com reachable
✓ clock: 8 s from the server

init (dry run)

1. Refresh the package index
   $ sudo apt-get -o DPkg::Lock::Timeout=600 update
2. Install build-essential, git, curl, wget, unzip, xz-utils, file, procps, ca-certificates, gnupg, libssl-dev, … with the system package manager
```

Um passo pulado aparece com a condição que o dispensa, como um pacote já
presente. Leia o plano e execute:

```bash
setupvibe linux init
```

O `init` pode pedir a senha do sudo e, numa máquina sem identidade Git, pergunta
o nome e o e-mail uma vez. Um passo que falha não interrompe os outros: o
comando termina com 10, `PARTIAL`, e lista o que ficou pendente.

## Passo 5. Instale os primeiros itens

Veja a lista da sua edição antes de escolher. A coluna do meio é a versão que
este binário instala, não a que está na máquina.

```bash
setupvibe linux list
setupvibe linux list --category languages
```

```text
Languages

  ● node                   24.22.3       installed
  ◐ python                 3.14.10       other (/usr/bin/python)
  ○ uv                     0.13.7        available
```

Comece pelo ambiente do terminal: `zsh`, `starship` e `tmux`. O plano mostra as
dependências que entram junto e a ordem:

```bash
setupvibe linux install zsh starship tmux --dry-run
```

```bash
setupvibe linux install zsh starship tmux
```

Cada item é instalado e conferido antes de entrar na seleção. Um item que já
passa na verificação é pulado e o motivo aparece na saída. Para reinstalar um
item quebrado, use `--force`.

Uma ferramenta fora da lista entra pelo mise, com a versão gravada em
`~/.setupvibe/external.json`:

```bash
setupvibe linux install --external terraform@1.13.4
```

## Passo 6. Deixe o `auto` fazer o restante

O `auto` percorre a instalação inteira sem perguntas. Ele serve para uma máquina
que precisa ficar igual a outra ou que não tem ninguém para responder. Sem
`--profile`, entra todo item compatível com o sistema.

```bash
setupvibe linux auto --dry-run
setupvibe linux auto --profile essencial
```

O perfil `essencial` repete a seleção padrão da TUI. O perfil `remoto`
acrescenta o acesso de trabalho: `tailscale`, `mosh`, `openssh-server` e, na
Linux, `linger`, `swap`, `ufw`, `fail2ban`, `unattended-upgrades` e `time-sync`.
`--only` e `--exclude` ajustam a seleção. As dependências de um item entram
junto, a menos que você exclua uma delas.

Para revisar em arquivo, use `--plan`:

```bash
setupvibe linux auto --plan /tmp/plano.json
```

O resultado completo fica em `~/.setupvibe/last-run.json`, com o status de cada
item. O log fica em `~/.setupvibe/logs/`.

Se o sistema pedir reinício, o `auto` sai com 20, `REBOOT_PENDING`. Reinicie e
rode de novo, ou passe `--reboot` para reiniciar e continuar sozinho.

## Por sistema

### Debian e Ubuntu sem tela

Escolha `remote` para desenvolvimento por SSH ou `server` para um servidor de
aplicações. Como root na Remote, indique a conta de trabalho:

```bash
setupvibe remote init --user dev --ssh-key ./dev.pub --dry-run
setupvibe remote init --user dev --ssh-key ./dev.pub
```

Depois entre como `dev` e rode `setupvibe remote doctor`. O guia completo está
em [Remote](../edicoes/remote/README.md).

### Servidor de aplicações

A Server roda como root. Nas outras edições, os comandos recusam root, exceto o
`init` da Remote, que usa root para criar a conta de trabalho. O `init` prepara
as dependências e o mise; o módulo de segurança e o Docker Swarm entram pelo
`auto` ou por `security apply`.

```bash
setupvibe server init --dry-run
setupvibe server init
setupvibe server auto --dry-run
```

O instalador com `--edition server` também cria o link `setupvibe-server`. O
guia completo está em [Server](../edicoes/server/README.md).

### macOS

No Terminal, instale com `--edition macos`. As etapas que pedem sudo só rodam
com `--allow-elevation`; sem ela, as Command Line Tools abrem o diálogo gráfico
do `xcode-select --install`.

```bash
sh install.sh --edition macos
setupvibe macos init --dry-run
setupvibe macos init --allow-elevation
```

O guia completo está em [macOS](../edicoes/macos/README.md).

### Windows

No PowerShell, o instalador é outro. Ele grava em
`%LOCALAPPDATA%\Programs\SetupVibe` e acrescenta a pasta ao `PATH` do usuário.

```powershell
irm https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1 | iex
setupvibe --version
setupvibe windows init --dry-run
setupvibe windows init --allow-elevation
```

As operações de administrador exigem `--allow-elevation` ou um PowerShell
elevado. O guia completo está em [Windows](../edicoes/windows/README.md).

### WSL

A edição `wsl` roda no host Windows e administra as distros. O mesmo binário da
edição `windows` serve; a diferença é o prefixo.

```powershell
setupvibe wsl doctor
setupvibe wsl init --dry-run
setupvibe wsl init
setupvibe wsl distro provision Debian --user ana --ssh-key $HOME\.ssh\vps-dev.pub
```

O `init` habilita o WSL 2 e cria ou adota o Debian. O `distro provision`
instala o binário dentro da distro e roda `setupvibe remote init`. O guia
completo está em [WSL](../edicoes/wsl/README.md).

### Omarchy

A Omarchy é uma camada complementar: ela não troca o shell, o prompt, o Tmux, o
Docker nem a configuração do mise. O `init` acrescenta as dependências que
faltam.

```bash
sh install.sh --edition omarchy
setupvibe omarchy init --dry-run
setupvibe omarchy init
setupvibe omarchy list
```

O guia completo está em [Omarchy](../edicoes/omarchy/README.md).

## Como conferir que deu certo

Rode a verificação dos itens e o diagnóstico da máquina:

```bash
setupvibe linux check
setupvibe linux doctor
```

`check` compara cada item selecionado com a versão fixada e responde com 0
quando tudo confere e 10 quando algum falha. `doctor` confere runtime, estado,
pré-requisitos, itens e restos do SetupVibe 1. `✓` é aprovado, `!` é aviso e
`✗` é problema.

Por fim, abra um shell novo. O bloco do SetupVibe carrega o mise, o Starship e
os aliases. Confira que as ferramentas respondem no terminal:

```bash
zsh --version
starship --version
tmux -V
```

Se o shell novo não encontrar um item, rode `setupvibe linux check <item>` e
leia a linha da versão esperada antes de reinstalar.

## Problemas comuns

| Saída | Causa provável | O que fazer |
| --- | --- | --- |
| `setupvibe: command not found` | `~/.local/bin` fora do `PATH` | abra um terminal novo ou acrescente a pasta ao `PATH` |
| exit code 3 com `init has not been completed` | comando de item antes do `init` | rode `setupvibe <edição> init` |
| exit code 11 `UNSUPPORTED_SYSTEM` | sistema, versão ou arquitetura fora da lista | confira a tabela de [edições](../comecar/escolher-a-edicao.md) |
| exit code 12 `ROOT` | execução como root numa edição que recusa | rode como a sua conta; a Server aceita root |
| exit code 14 `DISK_SPACE` | menos de 10 GB livres na Linux | libere espaço e repita |
| exit code 15 `EDITION_REQUIRED` | comando sem edição e sem preferência salva | escreva o prefixo ou rode `setupvibe edition set` |
| exit code 20 `REBOOT_PENDING` | o sistema pede reinício | reinicie e repita o comando |
| exit code 10 `PARTIAL` | um passo falhou e os outros seguiram | leia `~/.setupvibe/logs/` e rode o `doctor` |
| `checksum mismatch` no instalador | o arquivo baixado não corresponde ao `SHA256SUMS` | baixe de novo e confira o release |

## Para onde ir depois

- [Instalação e primeiro uso](../user/01-instalacao-e-primeiro-uso.md): o
  caminho completo, com o que muda em cada arquivo da máquina.
- [Instalação automática](../user/02-instalacao-automatica.md): perfis,
  arquivo de respostas, provisionamento e retomada.
- [Itens e versões fixadas](../user/03-itens-e-versoes.md): políticas de versão,
  pacotes e fichas de item.
- [A TUI](../user/04-a-tui.md): os módulos, as teclas e o plano na tela.
- [Windows e WSL](../user/09-windows-e-wsl.md): o kit nativo, as distros e o
  SSH de saída.
- [Tutorial: atualizar o SetupVibe 2](02-atualizar.md): o próximo roteiro,
  quando sair uma versão nova.
