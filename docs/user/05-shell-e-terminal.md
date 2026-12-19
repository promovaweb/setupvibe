# Shell e terminal

Um ambiente preparado se perde no primeiro `git pull` do próprio dotfiles ou no
primeiro instalador que reescreve o `.zshrc`. O SetupVibe evita essa disputa com
um bloco delimitado: ele escreve só entre dois marcadores, guarda uma cópia do
arquivo antes da primeira mudança e deixa um arquivo separado para as suas
linhas.

O `auto` aplica esse bloco ao fim da instalação e `shell apply` permite
reaplicá-lo depois. Ambos convertem arquivos do SetupVibe 1 antes de escrever
o bloco novo, preservando as suas personalizações num arquivo separado. O
funcionamento do bloco e da ordem do `PATH` está resumido em
[Shell e PATH](../conceitos/shell-e-path.md).

O command `shell` existe nas edições Remote, macOS, Omarchy, Linux e Server.
Os exemplos usam `linux`, a edição da máquina de exemplo; troque pelo
prefixo da sua. A edição `windows` não tem `shell`: ela preserva o perfil do
PowerShell e não instala ZSH, Starship nem tmux. Na edição `wsl`, o `shell`
sai com 2 e indica `setupvibe remote shell` dentro da distro.

![Ajuda de shell com os subcomandos apply e remove](../images/cli/linux-shell.png)

![Categoria Shell do Inventário da edição Linux](../images/tui/linux-shell.png)

## O que o `shell apply` escreve

| Caminho | Conteúdo |
| --- | --- |
| `~/.zshrc` (Debian, Ubuntu, Mint, Zorin, macOS, WSL e server) | `PATH`, `mise activate`, Oh My Zsh com plugins, zoxide, Starship, aliases e `~/.zshrc.local` |
| `~/.bashrc` (Omarchy) | `PATH`, aliases e `~/.bashrc.local` |
| `~/.tmux.conf` (menos Omarchy) | carrega `~/.setupvibe/shell/tmux.conf`, que carrega `~/.tmux.conf.local` antes do TPM |
| `~/.setupvibe/shell/aliases.sh` | aliases válidos em ZSH e Bash |
| `~/.setupvibe/shell/aliases-agents.sh` | aliases que abrem agentes sem confirmação |
| `~/.setupvibe/shell/tmux.conf` | plugins, tema e teclas do tmux |
| `~/.zshrc.local`, `~/.bashrc.local`, `~/.tmux.conf.local` | o lugar das suas linhas, criados uma vez e nunca sobrescritos |

Antes da primeira alteração, o arquivo original vai para
`~/.setupvibe/backups/` com o sufixo `.first` e uma cópia com data. No Linux, o
`apply` também troca o shell de login para ZSH com `chsh`, usando sudo quando
precisa.

```bash
setupvibe linux shell apply --dry-run
setupvibe linux shell apply
```

Use o primeiro comando para consultar os arquivos e os blocos previstos e o
segundo para gravá-los. Depois de aplicar, abra um terminal novo ou recarregue o shell
na sessão atual:

```bash
exec $SHELL -l
```

## O bloco e o arquivo local

O bloco começa em `# >>> setupvibe >>>` e termina em `# <<< setupvibe <<<`. Ele é
substituído inteiro a cada execução, então não edite dentro dele: a próxima
atualização descarta a alteração. O que você escreve fora do bloco fica.

As suas linhas vão para o arquivo `.local`:

```bash
# ~/.zshrc.local
export EDITOR=vim
alias deploy='./scripts/deploy.sh'
```

O arquivo usa o formato do `.zshrc` e é carregado no fim do bloco. Para
tmux, `~/.tmux.conf.local` é carregado antes do TPM, o que permite trocar teclas
e tema sem alterar o arquivo gerenciado.

## Presets do Starship e plugins do Zsh

Fora do Omarchy, a primeira instalação aplica o Gruvbox Rainbow com os
separadores do SetupVibe quando ainda não existe `~/.config/starship.toml`.
Para consultar os presets da sua versão do Starship e experimentar outro tema:

```bash
starship preset --list
setupvibe linux shell apply --preset tokyo-night
```

Nas outras edições, troque `linux` pelo nome da edição. Abra um novo
terminal para carregar o tema. O comando grava a escolha em
`~/.setupvibe/shell/starship.toml`. Seu arquivo pessoal permanece no lugar.
Uma variável `STARSHIP_CONFIG` definida por você tem prioridade. Para voltar
ao tema anterior, remova o arquivo do preset em `~/.setupvibe/shell/` e abra
um terminal novo.

No Zsh, o bloco carrega os plugins instalados do Oh My Zsh. A Linux e a
Remote incluem plugins de linguagens e ferramentas como Git, Docker e Composer. O Server
usa a seleção de administração, com Ansible, nmap e tmux. Plugins pessoais
declarados antes do bloco entram na mesma lista, sem duplicatas. O plugin
`zsh-syntax-highlighting` carrega por último. No Omarchy, o Bash continua
usando o prompt da distribuição até você escolher um preset.

## Aliases

Os aliases passam por um guarda que só define o nome quando nada responde por
ele: nem alias, nem função, nem comando instalado. Com essa verificação, os
nomes existentes são preservados. `df` é a exceção, porque
envolve o próprio comando de propósito.

Nomes que escondiam programas comuns foram renomeados: `gs` virou `gstat`
(Ghostscript), `ci` virou `cin` (RCS), `ts` virou `tsv` (moreutils), `dc` virou
`dco` (a calculadora `dc`) e `gofmt` virou `gofmtw`. `pn` e `pnx` são pulados em
silêncio quando o pnpm já instala comandos com esses nomes, porque fazem a mesma
coisa. O `setupvibe linux doctor` lista os aliases pulados na máquina.

Os aliases de agente ficam em arquivo separado e desativam as confirmações
da ferramenta: `cco` para Claude Code, `cxo` para `codex --yolo` e `oco` para
`opencode --auto`. `cc` não serve para Claude Code porque já é o compilador C.
Para deixar os três de fora e voltar a abrir os agentes pelo comando completo:

```bash
setupvibe linux config set shell.agentAliases false
setupvibe linux shell apply
```

A troca vale na próxima aplicação do shell. O `doctor` mostra o estado dos
aliases na checklist do módulo Usuário e nos achados do Doctor.

## Ver o que está aplicado

O comando `shell` sem subcommand imprime a ajuda. Para conferir o estado, use o
`doctor`, que aponta o bloco ausente, o `PATH` incompleto e cada alias pulado:

```bash
setupvibe linux doctor
setupvibe linux config get shell.agentAliases
```

## Remover sem perder o resto

`shell remove` apaga só o conteúdo entre os marcadores. Os arquivos `.local`,
os backups, os itens instalados e a pasta `~/.setupvibe/` ficam.

```bash
setupvibe linux shell remove
```

O comando não desinstala pacote, não apaga o estado e não desfaz a troca do
shell de login. Para desfazer tudo, use `self uninstall`, no capítulo de
manutenção.

Para restaurar o ambiente depois de remover o bloco, aplique outra vez:

```bash
setupvibe linux shell apply
```

## macOS

No macOS, o `setupvibe macos init` já grava os blocos do SetupVibe em
`~/.zshenv` e `~/.zshrc` como parte do kit nativo, junto com o mise em
`~/.local/bin/mise` e o Starship. O `setupvibe macos shell apply` reaplica o
bloco do `.zshrc` e o do tmux, com o mesmo arquivo `.local` para as suas
linhas.

## Omarchy

O Omarchy administra Bash, Starship, Tmux, Docker e mise. A edição
`setupvibe omarchy` acrescenta o bloco de integração do Bash, que põe
`~/.local/bin` na frente do `PATH`, e instala pacotes com `omarchy pkg add`.
O PHP usa a versão 8.6.0 num diretório de dados do mise dedicado ao SetupVibe.
Por padrão, `php`, `composer` e `laravel` ganham links em `~/.local/bin`, ao
lado dos CLIs da categoria `promovaweb` e do `pnpm`; um arquivo comum em
`~/.local/bin` nunca é sobrescrito. Para preservar outro PHP, desligue
`omarchy.exposePhp` e refaça os links:

```bash
setupvibe omarchy install php
setupvibe omarchy check php
setupvibe omarchy config set omarchy.exposePhp false
setupvibe omarchy install php
setupvibe omarchy install laravel-installer
MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" mise exec php@8.6.0 -- php --version
```

### Pack Promovaweb

O pack `promovaweb` acrescenta componentes visuais ao Omarchy sem trocar o que
a distribuição administra. São seis componentes: `shortcuts` (atalho de menu
para as teclas do Omarchy), `portal` (atalho para o portal da Promovaweb),
`theme` (tema Promovaweb Marinho), `wallpaper` (papel de parede Brasil),
`plugin` (relógio UTC na barra) e `tmux` (extensão que lista os painéis da
sessão).

```bash
setupvibe omarchy pack list
setupvibe omarchy pack show promovaweb
setupvibe omarchy pack install promovaweb --dry-run
setupvibe omarchy pack install promovaweb --component theme,wallpaper
setupvibe omarchy pack remove promovaweb --component theme --dry-run
```

O pack grava só na pasta pessoal, sem sudo, e mantém um recibo por arquivo em
`~/.setupvibe/omarchy/packs/promovaweb/`. Ativar o tema, o papel de parede e o
plugin fica com você. Um arquivo diferente no destino bloqueia a seleção
inteira, inclusive no `--dry-run`, que sai com 3; com `--backup-existing`, o
`install` guarda o original no recibo e substitui. O `update` atualiza só os
arquivos que continuam como foram instalados. O `remove` apaga o que o pack
criou e restaura os originais guardados. Um arquivo que você editou depois da
instalação aparece como `divergent` e bloqueia o `update` e o `remove`,
para que nada seu seja apagado. Um componente em uso também bloqueia a
remoção: antes, troque de tema e de papel de parede e rode
`omarchy plugin disable promovaweb.utc`.

### Máquinas virtuais com QEMU

A edição Omarchy cria VMs Debian com KVM, para testar a Remote sem outra
máquina. O percurso tem quatro etapas:

```bash
setupvibe omarchy qemu doctor
setupvibe omarchy qemu init --dry-run
setupvibe omarchy qemu iso fetch debian
setupvibe omarchy qemu vm create dev --cpus 2 --memory 4G --disk 30G --dry-run
```

O `qemu doctor` confere o KVM, os programas, a memória e o disco. O
`qemu init` instala pelo pacman os programas que faltam (`qemu-desktop`,
`qemu-img`, `tigervnc`, `openssh`, `gnupg` e `curl`), com sudo sem senha,
e não muda firmware nem grupos. O `qemu iso fetch debian` baixa a imagem
netinst atual, confere a assinatura do Debian CD e o SHA-256 e guarda em
`~/.setupvibe/virtualization/qemu/iso/`. O `vm create` grava a definição e o
disco persistente; sem options, usa 2 CPUs, 4G de memória, 30G de disco, a ISO
Debian mais nova e a primeira porta livre a partir de 2222 para o SSH.

```bash
setupvibe omarchy qemu vm start dev
setupvibe omarchy qemu vm console dev
setupvibe omarchy qemu vm eject dev
setupvibe omarchy qemu vm provision dev --user ana --host-key /caminho/ssh_host_ed25519_key.pub
```

O `vm start` liga a VM com KVM, rede privada e SSH em `127.0.0.1`. No primeiro
boot, o sistema sai da ISO, e o `vm console` abre o console gráfico para você
instalar o Debian. Depois, o `vm eject` tira a mídia da definição para o
próximo boot. O `vm provision` fixa a chave do host que você leu no console,
confere o Debian 12 ou 13, instala o binário da mesma versão do host,
conferido por SHA-256, e roda `setupvibe remote init` para o usuário de
`--user`. A chave do host nunca é aceita no primeiro uso sem `--host-key`.

O `vm list` e o `vm status` mostram as VMs e o estado de cada uma, e o
`vm stop` pede o desligamento ACPI. O `vm remove dev --confirm dev` apaga a
definição e mantém o disco; `--delete-disk` apaga o disco também. A TUI tem o
cartão 8, **QEMU**, com as mesmas ações, descrito no capítulo
[A TUI](04-a-tui.md).

## Próximo passo

O ambiente do terminal está aplicado e as suas personalizações têm lugar
próprio. O capítulo [Manutenção](06-manutencao.md) cobre o que fazer daqui em
diante: diagnosticar, atualizar o binário, tirar um relatório e remover a
instalação quando ela não serve mais.
