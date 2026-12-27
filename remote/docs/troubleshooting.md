# Problemas comuns na Remote

Cada seção traz o sintoma, a causa provável e o comando que resolve. O `doctor`
mostra o mesmo diagnóstico em texto e em `--json`, e o log da última execução
fica em `~/.setupvibe/logs/`.

| Sintoma | Seção |
| --- | --- |
| `ROOT` ao rodar o `init` como root | [Root sem conta de trabalho](#root-sem-conta-de-trabalho) |
| Senha ou sudo recusados sem terminal | [Senha e sudo](#senha-e-sudo) |
| A segunda sessão SSH não entra | [Acesso SSH](#acesso-ssh) |
| Tailscale pendente, sem QR ou sem rede | [Tailscale](#tailscale) |
| `doctor` acusa ferramenta da base | [Base Remote incompleta](#base-remote-incompleta) |
| APT preso em outra execução | [APT ocupado](#apt-ocupado) |
| `conflicting APT sources (Signed-By)` | [Fontes APT em conflito](#fontes-apt-em-conflito) |
| Pouco espaço em disco | [Disco](#disco) |
| Rede, relógio ou locale fora do esperado | [Rede, relógio e locale](#rede-relógio-e-locale) |
| Tailscale pendente no Debian do WSL ou do QEMU | [Convidado sem systemd](#convidado-sem-systemd) |
| `settings.json` inválido | [Preferências inválidas](#preferências-inválidas) |
| Parte dos itens falhou | [Falha parcial](#falha-parcial) |
| TUI não abre | [Sem terminal](#sem-terminal) |
| Comando sem edição | [Edição ausente](#edição-ausente) |
| Alterações do shell não aparecem | [PATH e bloco do shell](#path-e-bloco-do-shell) |
| Código de configuração ou PIN recusado no serviço | [Acesso ao serviço](#acesso-ao-serviço) |
| `refused the API token`, `is not trusted` ou `cannot run pvesh as root` no `proxmox` | [Servidor Proxmox recusado](#servidor-proxmox-recusado) |
| `snapshot feature is not available`, `The clone did not finish`, `shut it down before removing it`, `job errors`, `invalid calendar event`, `exists on more than one node`, `The restore did not finish`, `has local disks`, `has one node only`, `There is no ISO`, `does not take`, `is already in use`, `No bridge`, `The creation did not finish`, `The catalog of node ... is empty`, `The download did not finish`, `already exists on node`, `is the boot disk of`, `it does not show as an unused disk`, `container that is on`, `failed on 1 of 2 nodes`, `the image was not regenerated`, `the size of the network goes from`, `refuse a console opened with an API token`, `has no text console`, `needs an interactive terminal`, `only opens the consoles of`, `There is no address`, `you need ifupdown2`, `changed since the plan`, `Pass --allow-management`, `is not removed: node`, `address by DHCP`, `cannot be read through this connection`, `is already in`, `already has the gateway`, `inactive`, `This connection is local`, `Invalid --fingerprint`, `these machines have disks in it`, `of a storage after it is created`, `does not take the change of a password`, `does not keep the password in Proxmox`, `pvesh only takes the password as an argument`, `A new token has a secret`, `pass --allow-self`, `of this connection: it is not removed`, `comes with Proxmox`, `it is in use on`, `These may not be all`, `may become unreachable`, `pass --allow-lockout`, `changed since they were read`, `detected modified configuration`, `needs --proto`, `has no ports`, `already define in macro`, `is in use:`, `could not be read, and may use it`, `pass --force`, `a node has no policy of its own` ou `this tool never runs it` no `proxmox` | [Ação do Proxmox recusada](#ação-do-proxmox-recusada) |

## Root sem conta de trabalho

**Sintoma.** O `init` devolve `ROOT` (12). **Causa.** Você está como root e não
indicou a conta que vai trabalhar. **Comando.** Passe `--user` com um login
comum. A conta pode existir ou ser criada pelo comando.

```bash
{{bin}} init --user dev --ssh-key ./dev.pub --dry-run
```

## Senha e sudo

**Sintoma.** O `init` pede uma senha, ou devolve `SUDO_PASSWORD` (13) sem
terminal. **Causa.** Conta nova com sudo autenticado precisa de senha;
`--nopasswd` só vale para conta nova com chave. Conta existente mantém a
política que já tinha. **Comando.** No terminal, a senha é pedida sem eco. Em
automação, envie uma linha pelo stdin e confira o sudo em uma sessão nova.

```bash
{{bin}} init --user dev --ssh-key ./dev.pub --password-stdin
{{bin}} user nopasswd dev
```

## Acesso SSH

**Sintoma.** A sessão atual funciona e a segunda conexão como o usuário de trabalho não entra. **Causa.** A chave não foi instalada, o shell de login não é válido ou o serviço SSH não está escutando. O `init` preserva o `sshd_config` e só inicia um servidor que ele mesmo instalou. **Comando.** Abra a segunda sessão antes de encerrar a primeira, confira o serviço e teste o arquivo de configuração. Em outro servidor, use o atalho.

```bash
{{bin}} ssh copy-id dev@203.0.113.10 --port 2222
sudo sshd -t
```

## Tailscale

**Sintoma.** O `doctor` mostra `daemon-pending`, `login-pending` ou
`approval-pending`. **Causa.** O daemon não subiu, o dispositivo ainda não foi
autorizado ou a tailnet exige aprovação administrativa. São estados diferentes.
**Comando.** Confira o estado, rode o teste de rede e abra o login em uma sessão
com terminal; o QR aparece só no terminal conectado. Com systemd, o superusuário
sobe o daemon com `sudo systemctl enable --now tailscaled`; no WSL ou no QEMU
sem systemd, inicie o `tailscaled` pelo supervisor do ambiente e repita o
`init`.

```bash
{{bin}} tailscale status
{{bin}} tailscale netcheck
{{bin}} tailscale login
```

## Base Remote incompleta

**Sintoma.** O `doctor` devolve `remote-base` com `fail` e lista Git, Zsh, mise,
Starship ou Tailscale. **Causa.** A base foi instalada em outro PATH ou uma
ferramenta foi removida depois do `init`; o `doctor` procura no PATH de uma
sessão SSH sem shell de login, incluindo `~/.local/bin` e os shims do mise.
**Comando.** Rode o `init` de novo como root ou como o próprio usuário; ele
preserva o que já está instalado.

```bash
{{bin}} doctor --fix
{{bin}} init --user dev --ssh-key ./dev.pub
```

## APT ocupado

**Sintoma.** O `init` ou o `install` falha ao obter o lock do APT. **Causa.**
Uma atualização automática ou outra execução está usando o APT. **Comando.**
Espere a execução terminar e repita. O `init` já espera o lock por um tempo
limitado; não remova o lock à força.

```bash
sudo systemctl status unattended-upgrades
{{bin}} init --user dev --ssh-key ./dev.pub
```

## Fontes APT em conflito

**Sintoma.** O `doctor` falha com
`conflicting APT sources (Signed-By): /etc/apt/sources.list.d/setupvibe-docker.list vs /etc/apt/sources.list.d/docker.list`.
**Causa.** O mesmo repositório está ativo em dois arquivos com chaves
diferentes: um `setupvibe-*.list` de uma versão anterior e o arquivo que você
mantém. O APT recusa a assinatura quando as duas entradas apontam para a mesma
URL e a mesma suíte. **Comando.** O `doctor --fix` remove só o arquivo do
SetupVibe e roda `apt-get update`; o seu arquivo continua no lugar. A instalação
atual reaproveita uma fonte ativa que já cubra a URL e a suíte, sem gravar cópia
nova.

```bash
{{bin}} doctor --fix --dry-run
{{bin}} doctor --fix
apt-cache policy docker-ce   # confere a fonte que ficou ativa
```

**Exit code.** 3 (`CONFIG`) no `doctor` enquanto o conflito existir; 0 depois do
reparo, quando não houver outro achado `fail`.

## Disco

**Sintoma.** `DISK_SPACE` (14). **Causa.** Menos espaço livre do que o plano
precisa para runtimes, caches e ferramentas. **Comando.** Libere espaço, limpe o
cache antigo e rode de novo.

```bash
df -h "$HOME"
du -sh ~/.cache ~/.setupvibe/tmp 2>/dev/null
{{bin}} install node --cache-dir /srv/setupvibe-cache
```

## Rede, relógio e locale

**Sintoma.** `NETWORK_OR_API` (5) ou aviso de locale que não é UTF-8. **Causa.**
Proxy, CA, DNS, relógio ou locale fora do esperado. **Comando.** Aponte o proxy
e a CA, confira o horário e gere o locale.

```bash
date -u
curl -I https://github.com
{{bin}} install git --ca-file /etc/ssl/certs/corp.pem
{{bin}} doctor --json
```

## Convidado sem systemd

**Sintoma.** O `doctor` indica que o cliente não obteve o estado do daemon no
Debian do WSL ou do QEMU. **Causa.** O convidado não usa systemd como PID 1,
então o serviço `tailscaled` não sobe sozinho. **Comando.** Inicie o daemon pelo
supervisor do ambiente e repita o `init`; o estado `NeedsLogin` indica que o
cliente já conversa com o daemon. No WSL, confirme o systemd dentro da distro e
a versão do WSL no host.

```bash
{{bin}} tailscale status
{{bin}} init --user dev --ssh-key ./dev.pub
```

## Preferências inválidas

**Sintoma.** `CONFIG` (3) ao ler uma preferência ou um arquivo de estado.
**Causa.** `settings.json` com key desconhecida, arquivo ilegível ou versão de
schema mais nova que o binário. **Comando.** Leia o caminho indicado, confira o
schema e corrija pelo CLI.

```bash
{{bin}} config path
{{bin}} config schema
{{bin}} config list
```

## Falha parcial

**Sintoma.** `PARTIAL` (10) no `init`, no `auto` ou em um `install`. **Causa.**
Um passo falhou e os anteriores ficaram aplicados. **Comando.** Leia o log,
corrija a causa e repita; o `init` é idempotente e pula o que já está instalado.

```bash
{{bin}} doctor --json
ls -t ~/.setupvibe/logs | head
{{bin}} init --user dev --ssh-key ./dev.pub
```

## Sem terminal

**Sintoma.** `NO_TTY` (8) ao abrir a TUI. **Causa.** stdin ou stdout não são um
terminal, como em um pipe ou em uma tarefa de provisionamento. **Comando.** Abra
uma sessão SSH com terminal interativo para a TUI ou use o CLI com `--json`.

```bash
ssh -t dev@203.0.113.10 'setupvibe remote tui'
{{bin}} doctor --json
```

## Edição ausente

**Sintoma.** `EDITION_REQUIRED` (15). **Causa.** O comando não trouxe o prefixo
da edição e o usuário não tem uma edição salva. **Comando.** Passe `remote` no
comando ou grave a escolha.

```bash
setupvibe edition set remote
{{bin}} system
```

## PATH e bloco do shell

**Sintoma.** Uma ferramenta recém-instalada não aparece em uma sessão SSH sem
shell de login; dentro da unit do systemd, a mensagem é
`! ~/.local/bin is not in the service unit's PATH`. **Causa.** O bloco do shell
não foi aplicado, ou o PATH foi montado em um arquivo que a sessão não lê.
Dentro do serviço, o PATH vem do `Environment=PATH=` da unit, e uma unit de
versão anterior não tem `~/.local/bin` nem os shims do mise. **Comando.**
Reaplique o bloco e abra uma sessão nova; dentro do serviço, regrave a unit para
o PATH novo valer.

```bash
{{bin}} shell apply
exec $SHELL -l
{{bin}} check
{{bin}} service install --yes
{{bin}} service status
```

## Acesso ao serviço

**Sintoma.** O serviço pede um código de configuração (API: 409
`setup_required`), ou a entrada falha e chega a HTTP 429 (5 falhas em 15 min) e
a HTTP 423 `login_locked` (20 PINs errados em uma hora). **Causa.** O serviço
começa sem conta, e a entrada trava depois de tentativas repetidas. **Comando.**
Sem conta, o código está no terminal; com conta, redefina o PIN como o usuário
do serviço (as sessões terminam, a entrada destrava, o resto fica):

```bash
{{bin}} service status --json | jq -r .data.setupCode
{{bin}} service reset-pin
```

## Pacote npm barrado pelo mise (aube)

**Sintoma.** `refusing to add ...`, `trust downgrade for ...`, `aube install failed: ...` ou item `missing` no `mise ls`. **Causa.** O `aube` exige `allow_low_downloads=true` e `trust_policy_excludes=<pacote>@<versão>`; os itens `@promovaweb/*` já enviam essas opções em `install`, `update`, `check` e `remove`, e o log, a TUI e a web exibem causa e orientação. **Comando.** Reinstale pelo SetupVibe:

```bash
{{bin}} install specsfy --force && {{bin}} check specsfy
```

## Servidor Proxmox recusado

**Sintoma.** `refused the API token`, `lacks permission`, `is not trusted` ou `This user cannot run pvesh as root`; sai com 5, 7 ou 4. **Causa.** Token apagado ou trocado, privilégio que falta, o certificado que o Proxmox cria sozinho, ou modo local sem root e sem regra de sudo. **Comando.** Veja a causa com `{{bin}} proxmox connection test casa` e confira no Proxmox se o token tem `VM.Audit`, `VM.PowerMgmt`, `Datastore.Audit` e `Sys.Audit`. Snapshots, clone, remoção, backups e migração pedem também `VM.Snapshot`, `VM.Clone`, `VM.Allocate`, `VM.Backup`, `VM.Migrate`, `Datastore.AllocateSpace` e, no clone e na restauração a partir do Proxmox VE 8, `SDN.Use`. Criar máquinas, mudar a configuração e adicionar, aumentar ou remover discos pedem ainda `VM.Config.Disk`, `VM.Config.CPU`, `VM.Config.Memory`, `VM.Config.Network`, `VM.Config.HWType` e `VM.Config.Options`. Placas de rede pedem `VM.Config.Network` e, a partir do Proxmox VE 8, `SDN.Use`. Abrir o console de uma máquina pede `VM.Console` nela, e abrir o shell de um nó, `Sys.Console` no nó. Mudar, aplicar ou descartar a rede de um nó pede `Sys.Modify` em `/nodes/<nó>`. Criar, alterar e remover armazenamentos pedem `Datastore.Allocate` em `/storage`, e `VM.Audit` mostra as máquinas que os usam. Mudar usuários e tokens pede `User.Modify` em `/access/groups`, criar ou remover usuário pede também `Realm.AllocateUser` em `/access/realm/<realm>`, mudar grupos, `Group.Allocate` em `/access/groups`, mudar papéis, `Sys.Modify` em `/access`, e dar ou tirar permissão, `Permissions.Modify` no caminho. Ler o firewall do datacenter pede `Sys.Audit` em `/`, e mudá-lo, `Sys.Modify` em `/`; num nó, os mesmos em `/nodes/<nó>`, com `Sys.Syslog` para o log; numa máquina, `VM.Audit` para ler, `VM.Config.Network` para mudar e `VM.Console` para o log. Trocar a mídia de CD pede `VM.Config.CDROM`. Mudar o cloud-init e refazer a imagem pedem `VM.Config.Cloudinit`, e adicionar ou remover a unidade pede também `VM.Config.CDROM`. Mudar a ordem de boot e mover discos pedem `VM.Config.Disk`, e mover pede também `Datastore.AllocateSpace` no destino. Baixar imagens pede `Datastore.AllocateTemplate` e, por endereço, também `Sys.AccessNetwork` no nó; apagar imagens pede `Datastore.Allocate`. Criar, alterar e apagar agendamentos de backup pedem `Sys.Modify` em `/`; criar e alterar pedem também `Datastore.Allocate` no armazenamento. Rodar um agendamento pede `VM.Backup` e `Datastore.AllocateSpace` e, quando ele tem retenção própria, também `Datastore.Allocate`. Sem `VM.Backup` e `Datastore.AllocateSpace`, a lista de backups vem vazia, sem erro. Se o segredo mudou, ou para aceitar o certificado numa rede de confiança com `--insecure`, rode `{{bin}} proxmox connection remove casa --confirm casa` e adicione o servidor de novo. No modo local, libere o `pvesh` no sudoers com `<user> ALL=(root) NOPASSWD: /usr/bin/pvesh`.

## Ação do Proxmox recusada

**Snapshot recusado.** `snapshot feature is not available`, com exit code 5: um disco está num armazenamento que não aceita snapshots. Veja qual com `{{bin}} proxmox guest show 100` e leve o disco para LVM-thin, ZFS ou `qcow2` com `{{bin}} proxmox guest disk move 100 --disk scsi0 --storage ssd`. **Clone que passa do tempo.** `The clone did not finish in 600 s`, com exit code 5: a tarefa continua no Proxmox. Não repita o clone; acompanhe a tarefa pelo UPID, confira com `{{bin}} proxmox guests` e use `--timeout 3600` no próximo disco grande. **Remoção recusada.** `shut it down before removing it`, com exit code 2: só uma máquina desligada pode ser removida. Rode `{{bin}} proxmox guest shutdown 100 --yes`, veja o plano com `{{bin}} proxmox guest remove 100 --dry-run` e remova com `--confirm 100`. **Backup recusado.** `The Proxmox task failed: job errors`, com exit code 5: o motivo está no log da tarefa no Proxmox, quase sempre falta de espaço ou o limite de backups do armazenamento. Veja o espaço com `{{bin}} proxmox storage`, escolha um backup antigo com `{{bin}} proxmox backup list --vmid 100` e apague com `proxmox backup remove`. **Mesmo volume em dois nós.** `exists on more than one node`, com exit code 2: dois armazenamentos locais têm um backup com o mesmo nome; restaure ou apague pelo Proxmox, no nó certo. **Backup ou restauração que passa do tempo.** `The restore did not finish in 1800 s`, com exit code 5: a tarefa continua no Proxmox. Não repita o pedido, para não criar outra máquina, e use `--timeout 7200` no próximo disco grande. **Horário de agendamento recusado.** `invalid calendar event`, com exit code 5: use o formato do Proxmox, com os dias em inglês, como em `{{bin}} proxmox backup job update backup-1a2b3c4d-5e6f --schedule 'mon..fri 02:00' --dry-run`. **Agendamento que não roda.** Ele está desligado, está preso a um nó que não tem as máquinas, ou a tarefa falhou. Veja com `{{bin}} proxmox backup job show backup-1a2b3c4d-5e6f`, ligue com `--enable` ou tire o nó com `--clear node` em `proxmox backup job update`; se está tudo certo, leia o log da tarefa no Proxmox. **Backup apagado ou mantido pela retenção.** A cada execução, o Proxmox apaga os backups que passam da retenção, menos os protegidos. Aumente a quantidade com `{{bin}} proxmox backup job update backup-1a2b3c4d-5e6f --keep-daily 14 --dry-run` e proteja o que precisa ficar com `--protected true` em `proxmox backup update`; `--protected false`, com o volume em `--confirm`, libera um protegido. **Máquina sem backup fora da lista.** O Proxmox conta também os agendamentos desligados, então a máquina que só está num deles não aparece em `{{bin}} proxmox backup uncovered`. Confira o estado com `{{bin}} proxmox backup job list`. **Migração recusada.** Sai com exit code 2. Com `has local disks`, veja o plano com `{{bin}} proxmox guest migrate 100 --target pve2 --dry-run` e aceite a cópia com `--with-local-disks`. Com `has the local CD`, tire a imagem com `{{bin}} proxmox guest media 100 --eject`. Com `has one node only`, o servidor não tem outro nó para receber a máquina. **ISO ou template que não aparece.** `There is no ISO` ou `There is no template`, com exit code 6: veja o que o nó alcança com `{{bin}} proxmox image list --node pve1` e baixe a que falta com `proxmox image download`. **Armazenamento que não aceita o disco.** `does not take`, com exit code 2: uma VM precisa de `images` no conteúdo e um contêiner, de `rootdir`; veja a coluna `CONTENT` em `{{bin}} proxmox storage`. **ID em uso.** `is already in use`, com exit code 2: escolha outro número ou deixe `--vmid` de fora. **Bridge inexistente.** `No bridge`, com exit code 6: use uma das que aparecem em `{{bin}} proxmox bridges --node pve1`. Se a lista vem vazia a partir do Proxmox VE 8, confira o privilégio `SDN.Use`. **Criação que falha ou passa do tempo.** `The Proxmox task failed` ou `The creation did not finish in 600 s`, com exit code 5: leia a tarefa no Proxmox pelo UPID e confira com `{{bin}} proxmox guests` antes de repetir, para não criar duas máquinas. **Contêiner sem chave pública.** Não há senha: no nó, entre com `pct enter 200` e grave a sua chave pública, ou passe `--ssh-public-key` na próxima criação. **Núcleos ou memória que não mudam.** Numa máquina ligada, podem valer só depois de `{{bin}} proxmox guest reboot 100 --yes`. **Disco aumentado sem espaço novo.** Numa VM, aumente também a partição e o sistema de arquivos, dentro dela. **Catálogo de templates vazio.** `The catalog of node pve1 is empty`, com exit code 0, ou `is not in the catalog`, com exit code 6: rode `pveam update` no nó, como root, e confira com `{{bin}} proxmox image catalog --node pve1`. **Download que falha ou passa do tempo.** `The Proxmox task failed` ou `The download did not finish in 1800 s`, com exit code 5: quem baixa é o nó, que pode estar sem internet, com um endereço que não existe mais ou com uma soma diferente. Leia a tarefa no Proxmox pelo UPID, veja se a imagem já chegou e use `--timeout 7200` num arquivo grande. **Imagem que já existe.** `already exists on node`, com exit code 2: use a que está lá, ou apague com `proxmox image remove` e baixe de novo. **Armazenamento que não aceita a imagem.** `does not take` no `proxmox image download`, com exit code 2: o conteúdo precisa ter `iso` ou `vztmpl`. **Imagem em uso.** O plano de `{{bin}} proxmox image remove local:iso/debian-13.iso --dry-run` cita as VMs que têm a ISO no CD. Tire a ISO delas com `{{bin}} proxmox guest media 100 --eject` antes de apagar, ou elas podem não ligar. **Disco que não pode ser removido.** `is the boot disk of`, `is a CD drive` ou `is the main disk`, com exit code 2: mude antes a ordem com `{{bin}} proxmox guest boot 100 --order scsi1`; o `rootfs` só sai com o contêiner. `protection mode enabled`, com exit code 5, pede para desligar a proteção da máquina no Proxmox. **Volume que ficou como disco sem uso.** Sem `--destroy`, o volume continua ocupando espaço. Veja com `{{bin}} proxmox guest show 100 --json | jq '.data.guest.unusedDisks'` e apague com `{{bin}} proxmox guest disk remove 100 --disk unused0 --confirm 100`. **Disco ou placa que só vale depois de reiniciar.** Numa máquina ligada, a mudança pode ficar pendente até o `proxmox guest reboot`. `it does not show as an unused disk`, com exit code 5, diz que o volume não foi apagado: reinicie e remova o disco sem uso. **Máquina sem rede depois de mudar a placa.** Volte aos valores antigos com `{{bin}} proxmox guest nic set 100 --nic net0 --bridge vmbr0 --vlan none --yes` ou entre pelo console do Proxmox. **ISO que está em outro nó.** `There is no ISO` no `proxmox guest media`, com exit code 6: a VM usa só as ISOs do nó dela. Veja quais com `{{bin}} proxmox image list --kind iso --node pve1` e baixe nele a que falta. **VM que volta ao instalador.** A ISO continua no leitor, e o CD vem antes do disco. Tire com `{{bin}} proxmox guest media 100 --eject --yes` ou ponha o disco em primeiro com `{{bin}} proxmox guest boot 100 --order scsi0,ide2 --yes`. **Ordem de boot que ainda não vale.** Numa VM ligada, ela vale no próximo início: desligue com `proxmox guest shutdown` e ligue de novo. **Disco que não muda de armazenamento.** Com exit code 2, o contêiner está ligado, ou o destino é o atual ou não aceita esse disco; veja a coluna `CONTENT` em `{{bin}} proxmox storage`. Com exit code 5, o Proxmox recusou: um disco com snapshots não aceita `--delete-source`, e um contêiner protegido precisa sair da proteção, no Proxmox. **Volume antigo de um disco movido.** Sem `--delete-source`, ele fica como disco sem uso na origem: apague com `{{bin}} proxmox guest disk remove 100 --disk unused0 --confirm 100`. **Agendamento que falhou num nó.** `failed on 1 of 2 nodes`, com o código da primeira falha: os outros nós terminaram. Corrija a causa e rode só no que falhou, com `{{bin}} proxmox backup job run backup-1a2b3c4d-5e6f --node pve2 --yes`. **Agendamento que passa do prazo.** `The backup did not finish in 14400 s`, com exit code 5: a tarefa continua no Proxmox. Acompanhe pelo UPID, sem repetir, e use `--timeout 28800` na próxima vez. **VM que não aceita a chave pública.** Veja `Drive`, `User` e `Pending` em `{{bin}} proxmox guest cloudinit 100`: sem unidade, crie com `{{bin}} proxmox guest cloudinit drive 100 --storage local-lvm --yes`; com pendência, rode `{{bin}} proxmox guest cloudinit regenerate 100 --yes`. Reinicie a VM, que precisa ter o cloud-init instalado. **Mudança de cloud-init que não chegou.** A VM só lê a imagem quando inicia: refaça com `{{bin}} proxmox guest cloudinit regenerate 100 --yes` e use `{{bin}} proxmox guest reboot 100 --yes`. **Imagem de cloud-init que não foi refeita.** `The configuration was saved, but the image was not regenerated`: os campos ficaram gravados. Corrija a causa e rode `{{bin}} proxmox guest cloudinit regenerate 100 --yes`. **VM sem endereço de rede.** A placa não tem configuração: use `{{bin}} proxmox guest cloudinit set 100 --ip net0=dhcp --yes`, confira com `{{bin}} proxmox guest cloudinit dump 100 --type network` e reinicie. **Endereço de cloud-init recusado.** `the size of the network goes from 8 to 32`, com exit code 2: escreva o tamanho da rede, de `/8` para cima, como em `{{bin}} proxmox guest cloudinit set 100 --ip net0=192.168.1.20/24,gw=192.168.1.1 --dry-run`, sem gateway junto de `dhcp` ou `auto`. **Unidade de cloud-init que não aparece ou não sai.** Numa VM ligada, uma unidade em `ide` ou `sata` só entra ou sai quando ela para: use `proxmox guest shutdown` e ligue de novo. **Configuração gerada diferente da VM.** Se `Custom` está preenchida, a VM usa arquivos próprios de `cicustom`, que não entram no `dump` e são mudados no Proxmox. **Sessão de console recusada.** `Older versions of Proxmox VE refuse a console opened with an API token`, com exit code 5: a sessão por token pede `pve-manager` 9.0.13 e `libpve-access-control` 9.0.4 ou mais novos. Atualize o nó, use `{{bin}} proxmox guest console 200 --link` ou rode o SetupVibe no próprio nó, com uma conexão local. **VM sem console de texto.** `has no text console`, com exit code 2: rode `qm set 100 --serial0 socket` no nó, ponha `console=ttyS0` nos parâmetros do kernel da VM, desligue e ligue. **Console preto ou sem prompt.** Aperte `Enter`. Se nada aparece, o sistema não escreve na porta serial: use `{{bin}} proxmox guest console 100 --link`. **Console que não aceita o login.** O contêiner não tem senha: abra `{{bin}} proxmox node console pve1` e rode nele `pct enter 200` e `passwd`. No shell do nó, com token, entre com um usuário e uma senha do nó. **Console sem terminal.** `The console needs an interactive terminal`, com exit code 2: rode num terminal, sem pipe, ou use `--link`; por SSH, use `ssh -t`. **Máquina em outro nó.** `only opens the consoles of`, com exit code 2: a conexão local só alcança o próprio nó. Rode no nó da máquina ou cadastre uma conexão por token. **Console sem endereço.** `There is no address`: a conexão local não soube o IP do nó. Abra a interface do Proxmox pelo endereço que você já usa. **Mudança de rede que não valeu.** `proxmox network create`, `set` ou `remove` termina com `✓`, mas a rede do nó segue como antes. A mudança só foi gravada. Ela fica pendente até ser aplicada ou até o nó reiniciar. Leia a diferença e aplique, ou descarte tudo com `revert`: `{{bin}} proxmox network apply --node pve1 --dry-run` e `{{bin}} proxmox network apply --node pve1`. Exit code: nenhum; a gravação sai com `0`. **Nó sem ifupdown2.** `proxmox network apply` termina com `you need ifupdown2 to reload network configuration`. O nó não tem o pacote que recarrega a rede sem reiniciar. As mudanças continuam gravadas. No nó, como root, instale o pacote e aplique de novo: `apt install ifupdown2` e `{{bin}} proxmox network apply --node pve1`. Sem o pacote, as mudanças valem quando o nó reiniciar. Confira a diferença antes de reiniciar. Exit code: `5`. **Pendências que mudaram desde o plano.** `apply` ou `revert` termina com `changed since the plan, so nothing was sent` ou `are no longer the ones shown`. Alguém gravou ou descartou uma mudança de rede no nó depois do plano, pelo SetupVibe ou pelo Proxmox. Leia o plano de novo e use o `pendingDigest` novo em `--expect`: `{{bin}} proxmox network apply --node pve1 --dry-run --json`. Na web, use **Ler de novo**. Exit code: `2`. **Mudança que toca a gerência.** A mudança termina com `Pass --allow-management to go on`, ou a remoção com `is not removed: node pve1 is reached through it`. A mudança toca a interface por onde o nó é alcançado, ou essa interface não foi identificada. Um erro nela pode tirar o nó da rede. Leia o plano e tenha o console do próprio nó à mão. Depois, aceite a mudança: `{{bin}} proxmox network apply --node pve1 --dry-run` e `{{bin}} proxmox network apply --node pve1 --allow-management`. A gerência nunca é removida pelo SetupVibe, nem com essa opção. Exit code: `2`. **Interface com DHCP.** `proxmox network set` termina com `gets its IPv4 address by DHCP, and any change through the API of Proxmox turns that off`. A API do Proxmox não grava DHCP nem endereço automático: qualquer mudança os desliga. Informe um endereço fixo na mesma mudança, ou mude `/etc/network/interfaces` no nó: `{{bin}} proxmox network set vmbr1 --node pve1 --address 10.0.1.1/24 --dry-run`. Uma placa física com DHCP só muda pelo arquivo do nó. Exit code: `2`. **Pendências desconhecidas na conexão local.** A lista avisa `what is pending cannot be read through this connection`, e `apply` e `revert` recusam. A conexão é local, e o nó é outro do cluster. O `pvesh` não entrega a diferença, e o SetupVibe só lê os arquivos do nó em que roda. Rode o SetupVibe naquele nó ou use uma conexão pela API: `{{bin}} proxmox connection add casa --url https://pve.example.com:8006 --token-id 'root@pam!setupvibe' --token-env PVE_TOKEN` e `{{bin}} proxmox network list --connection casa --node pve2`. Exit code: `2` em `apply` e `revert`; a leitura sai com `0`. **Bridge que não aparece na rede.** `proxmox network list` mostra as placas, mas não as bridges, e não dá erro. A partir do Proxmox VE 8, uma bridge só aparece para quem tem `SDN.Use` ou `SDN.Audit` nela. No Proxmox, dê ao token o papel `PVEAuditor` em `/sdn/zones/localnetwork` e leia de novo: `pveum acl modify /sdn/zones/localnetwork --tokens 'root@pam!setupvibe' --roles PVEAuditor` e `{{bin}} proxmox network list --node pve1 --type bridge`. Um papel dado nesse caminho substitui, nele, o que vem de `/`. Se o token também cria máquinas, use `PVESDNUser`, que tem `SDN.Use` e `SDN.Audit`. Exit code: nenhum; a leitura sai com `0`. **Porta ou gateway já em uso.** A mudança termina com `eno2 is already in vmbr1` ou `vmbr0 already has the gateway`. Uma interface fica em uma bridge ou um bond só, e o nó tem um gateway IPv4 e um IPv6. Veja quem usa a porta e escolha outra, ou tire o que está em uso antes. Numa rede interna, deixe o gateway de fora: `{{bin}} proxmox network show eno2 --node pve1` e `{{bin}} proxmox network create --node pve1 --type bridge --name vmbr2 --address 10.0.2.1/24 --dry-run`. Exit code: `2`. **Token que não muda a rede.** A lista aparece, mas a mudança termina com falta de permissão. `create`, `set`, `remove`, `apply` e `revert` pedem `Sys.Modify` no nó. O papel `PVEAuditor` só lê. No Proxmox, crie um papel só para isso e dê ao token no nó. Repita `Sys.Audit`, porque o papel dado no caminho substitui o de `/`: `pveum role add SetupVibeRede --privs "Sys.Audit Sys.Modify"` e `pveum acl modify /nodes/pve1 --tokens 'root@pam!setupvibe' --roles SetupVibeRede`. Se o token já tem outro papel no nó, acrescente `Sys.Modify` a ele. Exit code: `7`. **Armazenamento inativo.** `proxmox storage show` traz `inactive` em um ou mais nós. O nó não alcança o servidor, ou o grupo de volumes, o thin pool ou o pool não existe nele. Um armazenamento criado para todos os nós fica inativo nos que não têm o disco. Veja em quais nós ele falha. Se só alguns têm o disco, limite o armazenamento a eles: `{{bin}} proxmox storage show thin1` e `{{bin}} proxmox storage set thin1 --nodes pve1 --dry-run`. Num NFS, CIFS ou Proxmox Backup Server, confira no nó se o servidor responde e se ele libera o endereço do nó. No nó, `pvesm status` mostra o erro. Exit code: nenhum; a leitura sai com `0`. **Senha de armazenamento fora do lugar.** A mudança termina com `needs the password of its user`, `--mount-options does not take a password` ou `Too many arguments`. Nenhuma opção recebe a senha como valor, porque ela ficaria no histórico do shell. `--password-stdin` não leva texto depois, e `--password-env` recebe o nome da variável. Leia a senha numa variável e envie pela entrada padrão: `read -rs PBS_PASSWORD` e `printf '%s' "$PBS_PASSWORD" | {{bin}} proxmox storage set pbs --password-stdin --yes`. Se a senha foi digitada no comando, troque-a no servidor e apague a linha do histórico. Exit code: `2`. **Senha recusada na conexão local.** Criar um `pbs`, um `cifs` com usuário ou trocar a senha termina com `This connection is local, and pvesh only takes the password as an argument`. O `pvesh` recebe a senha como argumento, e outros usuários do nó podem ler os argumentos de um processo. Cadastre uma conexão pela API e repita por ela: `{{bin}} proxmox connection add casa --url https://pve.example.com:8006 --token-id 'root@pam!setupvibe' --token-env PVE_TOKEN` e `printf '%s' "$PBS_PASSWORD" | {{bin}} proxmox storage set pbs --connection casa --password-stdin --yes`. Um `cifs` sem usuário não tem senha e funciona na conexão local. Exit code: `2`. **Proxmox Backup Server recusado pelo MCP.** A tool `proxmox_storage_action` recusa um `pbs`, ou um `cifs` com `username`, com `The password of a storage never goes through this tool`. O agente veria a senha. Por isso, nenhuma tool a recebe. Crie o armazenamento você mesmo, pelo CLI, pela TUI ou pela web. Depois, o agente pode ler e alterar os outros campos: `printf '%s' "$PBS_PASSWORD" | {{bin}} proxmox storage create pbs --type pbs --server 10.0.0.9 --datastore main --username backup@pbs --fingerprint "$PBS_FINGERPRINT" --password-stdin --yes`. Não escreva a senha na conversa com o agente. Exit code: `2`. **Impressão digital inválida.** A criação ou a mudança de um `pbs` termina com `Invalid --fingerprint`. A impressão digital é a SHA-256 do certificado, com 32 pares hexadecimais separados por dois-pontos. Uma SHA-1 ou um texto cortado não serve. Rode `proxmox-backup-manager cert info` no Proxmox Backup Server, copie o valor de `Fingerprint (sha256)` e grave: `read -r PBS_FINGERPRINT` e `{{bin}} proxmox storage set pbs --fingerprint "$PBS_FINGERPRINT" --dry-run`. Se o certificado mudou, a impressão digital antiga deixa o armazenamento inativo. Grave a nova do mesmo jeito. Exit code: `2`. **Campo de armazenamento que não muda.** `proxmox storage set` termina com `Proxmox does not change --server of a storage after it is created`, ou com outra opção no lugar. Tipo, pasta, servidor, exportação, compartilhamento, datastore, grupo de volumes, thin pool e pool são fixos. Remova a definição, que deixa os dados onde estão, e crie outra com o valor novo: `{{bin}} proxmox storage remove nas --dry-run`, `{{bin}} proxmox storage remove nas --yes` e `{{bin}} proxmox storage create nas --type nfs --server 10.0.0.6 --export /volume1/pve --content backup --yes`. Se há discos de máquinas nele, a remoção é recusada. Crie o novo com outro nome e mova os discos antes. Exit code: `2`. **Armazenamento com discos de máquinas.** `proxmox storage remove` termina com `is not removed: these machines have disks in it`, ou `set` pede `--force`. Sem o armazenamento, essas máquinas não ligam. Discos desconectados também contam. Veja quem usa, mova cada disco e remova a definição: `{{bin}} proxmox storage show nas`, `{{bin}} proxmox guest disk move 100 --disk scsi0 --storage local-lvm --yes` e `{{bin}} proxmox storage remove nas --dry-run`. Se a mensagem diz que uma configuração não pôde ser lida, espere o nó dela voltar. Para só desligar o armazenamento, use `--force` depois de ler o aviso. Exit code: `2`. **Conteúdo que o armazenamento não aceita.** A mudança termina com uma mensagem como `A storage of the type lvmthin does not take backup`. `lvm`, `lvmthin` e `zfspool` guardam só discos (`images` e `rootdir`), e `pbs`, só backups. Para backups, ISOs e templates, use um tipo de arquivos, como `dir` ou `nfs`: `{{bin}} proxmox storage list --content backup` e `{{bin}} proxmox storage create dados --type dir --path /mnt/dados --content backup,iso,vztmpl --dry-run`. Exit code: `2`. **Token que não muda os armazenamentos.** A lista aparece, mas a mudança termina com falta de permissão. Ou faltam armazenamentos na lista. Ler pede `Datastore.Audit`. Criar, alterar e remover pedem `Datastore.Allocate` em `/storage`: um papel dado só em `/storage/<nome>` não basta. Os agendamentos pedem `Sys.Audit`, e as máquinas, `VM.Audit`. No Proxmox, dê ao token o papel `PVEDatastoreAdmin` em `/storage` e leia de novo: `pveum acl modify /storage --tokens 'root@pam!setupvibe' --roles PVEDatastoreAdmin` e `{{bin}} proxmox storage list`. O Proxmox esconde sem erro o que o token não pode ver. Sem `VM.Audit`, o SetupVibe não sabe quais máquinas têm disco no armazenamento. Exit code: `7`; a lista incompleta sai com `0`. **Senha de usuário do Proxmox que não muda.** `proxmox access user set` com `--password-stdin` termina com `Proxmox does not take the change of a password from an API token`. O Proxmox só aceita a troca de senha de quem entrou com usuário e senha. O SetupVibe recusa antes de enviar. Troque na interface do Proxmox ou, no nó, como root: `pveum passwd ana@pve`. Exit code: `2`. **Usuário do Proxmox que não nasce com senha.** `proxmox access user create` recusa a senha, ou diz que `--password-stdin` não recebe valor. A senha não é valor de nenhuma opção e tem de 8 a 64 caracteres. Só o realm `pve` guarda senha no Proxmox. Numa conexão local, o `pvesh` a receberia como argumento, que outros usuários do nó podem ler. Envie a senha pela entrada padrão, a partir de uma variável. Numa conexão local, crie o usuário sem senha e a defina no nó: `printf '%s' "$ANA_PASSWORD" | {{bin}} proxmox access user create ana@pve --password-stdin --yes`, depois `{{bin}} proxmox access user create ana@pve --yes`, depois `pveum passwd ana@pve`. No realm `pam`, a senha é a do usuário do sistema, que precisa existir em cada nó. Exit code: `2`. **Token que o agente não cria.** `proxmox_access_action` ou `POST /api/v1/operations` recusa criar um token. A resposta traz o segredo. O agente o leria, e as operações ficam gravadas. Crie o token você mesmo, pelo CLI, pela TUI ou pela web. Pela API, use a rota `POST /api/v1/proxmox/:connection/access/tokens`, com a sessão da web: `{{bin}} proxmox access token create ana@pve painel --yes`. Exit code: `2` na tool; `400 invalid_argument` na API. **Segredo do token perdido.** O token existe, mas ninguém guardou o segredo, ou a criação passou do tempo. O Proxmox mostra o segredo uma única vez, e o SetupVibe só o grava com `--save-connection`. Remova o token e crie outro. As permissões dele saem junto, então anote-as antes e dê de novo: `{{bin}} proxmox access acl list --subject 'ana@pve!painel'`, depois `{{bin}} proxmox access token remove ana@pve painel --yes`, depois `{{bin}} proxmox access token create ana@pve painel --yes`. Exit code: nenhum; o tempo esgotado sai com `5`. **Token novo que não pode nada.** O token entra, mas as listas vêm vazias ou tudo termina com falta de permissão. Com privilégios separados, o token só pode o que foi dado a ele e que o usuário dele também pode. Dê o papel ao usuário e ao token, no mesmo caminho, e confira o que vale: `{{bin}} proxmox access acl grant --path /vms --role Operador --user ana@pve --yes`, depois `{{bin}} proxmox access acl grant --path /vms --role Operador --token 'ana@pve!painel' --yes`, depois `{{bin}} proxmox access permissions --subject 'ana@pve!painel' --path /vms`. Exit code: `7` no que falta permissão; as listas vazias saem com `0`. **Mudança no acesso da própria conexão.** A mudança termina com `SetupVibe may lose its access to this server. To go on, pass --allow-self`, ou diz que o usuário ou o token é o da conexão. O SetupVibe entra no servidor com esse usuário, token, grupo ou papel, ou não consegue ver se entra. Leia o plano. Se outra conexão com acesso de administrador funciona, siga com `--allow-self`: `{{bin}} proxmox access permissions`, depois `{{bin}} proxmox access group remove ops --dry-run`, depois `{{bin}} proxmox access group remove ops --allow-self`. Remover ou desligar o usuário ou o token da conexão é recusado também com `--allow-self`. Use outra conexão. Se o acesso se perdeu, refaça a permissão na interface do Proxmox. Exit code: `2`. **Papel do Proxmox que não muda.** `proxmox access role set` ou `remove` termina com `comes with Proxmox: it is neither changed nor removed`. `Administrator`, `NoAccess` e os papéis que começam com `PVE` são do próprio Proxmox. Veja os privilégios dele e crie um papel seu, com outro nome: `{{bin}} proxmox access role show PVEVMUser`, depois `{{bin}} proxmox access role create Operador --privs VM.Audit,VM.PowerMgmt --dry-run`. Exit code: `2`. **Papel em uso.** `proxmox access role remove` termina com `is not removed: it is in use on`, ou diz que o token não vê todas as permissões. Alguém tem o papel em um caminho. O Proxmox tiraria essa permissão sem avisar. Veja onde ele é usado, tire cada permissão e remova: `{{bin}} proxmox access role show Operador`, depois `{{bin}} proxmox access acl revoke --path /vms/100 --role Operador --user ana@pve --yes`, depois `{{bin}} proxmox access role remove Operador --yes`. Se o token não vê tudo, dê a ele `Sys.Audit` em `/access`, como faz o papel `PVEAuditor`. Exit code: `2`. **Lista de acesso incompleta.** A lista avisa `These may not be all: Proxmox only lists what this token can see`. O Proxmox esconde sem erro o que o token não pode ver. Dê `Sys.Audit` em `/access` ao token, na interface do Proxmox ou no nó, e leia de novo: `pveum acl modify /access --tokens 'root@pam!setupvibe' --roles PVEAuditor`, depois `{{bin}} proxmox access user list`. Um papel dado em `/access` vale ali no lugar do que vem de `/`. Se o token também muda o acesso, dê a ele em `/access` um papel com todos os privilégios de que precisa. Exit code: `0`. **root@pam que um token não muda.** Alterar o `root@pam`, ou criar, alterar ou remover um token dele, termina com falta de permissão, mesmo com um token do próprio `root@pam`. O Proxmox reserva essas mudanças a quem entrou como `root@pam`. Um token não conta como o usuário dele. Faça no nó, como root, ou use tokens de outro usuário para as outras ferramentas: `pveum user token list root@pam`, depois `{{bin}} proxmox access token create ana@pve painel --dry-run`. Exit code: `7`. **Token que não muda o acesso.** A lista aparece, mas criar, alterar ou remover termina com falta de permissão, com o nome do privilégio. Usuários e tokens pedem `User.Modify` em `/access/groups`, e criar ou remover um usuário pede também `Realm.AllocateUser` em `/access/realm/<realm>`. Grupos pedem `Group.Allocate` em `/access/groups`; papéis, `Sys.Modify` em `/access`; permissões, `Permissions.Modify` no caminho. Um token com todos os privilégios do usuário pede ainda `Realm.AllocateUser` no realm e `Permissions.Modify` em `/`. Veja o que a conexão pode e acrescente o que falta, na interface do Proxmox ou no nó: `{{bin}} proxmox access permissions --path /access/groups`, depois `pveum role add SetupVibeAcesso --privs "Sys.Audit Sys.Modify User.Modify Group.Allocate Realm.AllocateUser"`, depois `pveum acl modify /access --tokens 'root@pam!setupvibe' --roles SetupVibeAcesso`. Quem tem `Permissions.Modify` em `/` pode dar qualquer permissão, inclusive a si mesmo. Prefira dar só nos caminhos que você vai liberar. Exit code: `7`. **Firewall que não liga sem regra de gerência.** Ligar o firewall, ou mudar uma regra, um alias ou um conjunto, termina com `SetupVibe and the web interface of Proxmox may become unreachable`. Nenhuma regra aceita com certeza a porta 8006 vinda do SetupVibe. O Proxmox a aceita sozinho do conjunto `management` e da rede local do nó, mas quem chega por outra rede, como a da Tailscale, precisa de uma regra. Crie a regra, confira a linha `Port 8006` e só então ligue: `{{bin}} proxmox firewall rule add --direction in --action ACCEPT --proto tcp --dport 8006 --source 10.0.0.0/24 --yes`, depois `{{bin}} proxmox firewall show`, depois `{{bin}} proxmox firewall options set --enable --yes`. Quando a mensagem diz que o endereço de onde o SetupVibe chega não é conhecido, confira você mesmo se a origem da regra contém esse endereço e siga com `--allow-lockout`. Tenha o console do nó à mão. Exit code: `2`. **Regra do firewall que não vale.** A regra aparece na lista, mas a porta continua aberta ou fechada. O firewall do datacenter, do nó ou da máquina está desligado; a placa da máquina não tem a opção `firewall`; a regra está `off`; ou outra regra, mais acima, casa primeiro. Leia os avisos com `!`, confira a ordem e o estado das regras e ligue o que falta: `{{bin}} proxmox firewall show --guest 100`, depois `{{bin}} proxmox firewall rule list --guest 100`, depois `{{bin}} proxmox guest nic set 100 --nic net0 --firewall true --yes`, depois `{{bin}} proxmox firewall options set --guest 100 --enable --yes`. O firewall do datacenter liga todos os níveis. Antes de o ligar, cubra a gerência. Exit code: nenhum: o `show` sai com `0`. **Lista de regras que mudou.** `rule set`, `move` ou `remove` termina com `changed since they were read, so nothing was sent`. A posição é o que identifica a regra. Alguém mudou a lista depois da sua leitura, e o número pode ser de outra regra. O `digest` identifica a lista, e `--expect` diz qual você leu. Leia de novo, ache a posição atual e repita com o `digest` novo: `{{bin}} proxmox firewall rule list --json`, depois `{{bin}} proxmox firewall rule remove 3 --expect <digest> --yes`. Exit code: `2`. **Porta ou macro que a regra não aceita.** A regra termina com `--dport needs --proto`, `which has no ports` ou `already define in macro`. Uma porta só existe num protocolo como `tcp` ou `udp`. Uma macro já traz protocolo e portas, e o Proxmox recusa outro valor para eles. Use o protocolo com a porta, ou só a macro. Para trocar a macro de uma regra, tire-a no mesmo command: `{{bin}} proxmox firewall rule add --direction in --action ACCEPT --proto tcp --dport 443 --dry-run`, depois `{{bin}} proxmox firewall rule add --direction in --action ACCEPT --macro HTTPS --dry-run`, depois `{{bin}} proxmox firewall rule set 2 --macro= --proto tcp --dport 8443 --dry-run`. Um intervalo usa dois-pontos, `8000:8100`, e uma regra aceita até 15 portas. Exit code: `2`, quando o SetupVibe recusa; `5`, quando é o Proxmox. **Grupo, alias ou conjunto em uso.** `group remove`, `alias remove` ou `ipset remove` termina com `is in use`, ou diz que um lugar não pôde ser lido. Uma regra ou um conjunto ainda cita esse nome, ou um nó fora do ar pode citar. Veja os lugares, mude ou remova cada regra e tente de novo: `{{bin}} proxmox firewall group list`, depois `{{bin}} proxmox firewall rule list --guest 100`, depois `{{bin}} proxmox firewall rule remove 0 --guest 100 --yes`, depois `{{bin}} proxmox firewall group remove web --yes`. Se um nó não foi lido, espere ele voltar. Nenhuma opção força essa remoção. Exit code: `2`. **Conjunto de IP com entradas.** `ipset remove` termina com `has 2 entries. To remove it with them, pass --force`. O conjunto ainda tem endereços, e o Proxmox só remove um conjunto vazio sem confirmação. Confira os endereços e remova com `--force`: `{{bin}} proxmox firewall ipset show gerencia`, depois `{{bin}} proxmox firewall ipset remove gerencia --force --yes`. Exit code: `2`. **Nó sem políticas próprias.** `options set` com `--node` e `--policy-in` ou `--policy-out` termina com `a node has no policy of its own`. O Proxmox usa num nó as políticas do datacenter. Mude a política no datacenter, ou crie uma regra no nó: `{{bin}} proxmox firewall options set --policy-in DROP --dry-run`, depois `{{bin}} proxmox firewall rule add --node pve1 --direction in --action DROP --source 203.0.113.0/24 --dry-run`. Exit code: `2`. **Mudança de firewall recusada pelo MCP.** O agente mostra o plano, mas a tool não executa a mudança. A mudança pode fechar a porta 8006. Um agente que perde o acesso não consegue reabri-la, por isso a tool não tem o campo que libera. Peça ao agente a regra de gerência antes, ou faça a mudança você mesmo: `{{bin}} proxmox firewall show`, depois `{{bin}} proxmox firewall options set --enable --dry-run`. Exit code: `2`. **Perdi o acesso depois de mudar o firewall.** O SetupVibe e a interface do Proxmox pararam de responder logo depois da mudança. O firewall está ligado e nenhuma regra aceita o seu endereço na porta 8006. Entre no console do nó, pelo teclado e monitor dele ou pelo acesso remoto do provedor, e pare o firewall como root: `pve-firewall stop`. Isso tira as regras do nó até o serviço iniciar de novo. Antes disso, abra `/etc/pve/firewall/cluster.fw` e ponha `enable: 0` na seção `[OPTIONS]`, o que desliga o firewall no cluster inteiro. Rode `pve-firewall start`, crie a regra de gerência e ligue de novo com `proxmox firewall options set --enable`. Exit code: `5` nos commands que não alcançam o servidor. **Token que não alcança o firewall.** Ler ou mudar o firewall termina com falta de permissão, com o nome do privilégio. O datacenter, os grupos, os aliases e os conjuntos pedem `Sys.Audit` em `/` para ler e `Sys.Modify` em `/` para mudar. Um nó pede os mesmos em `/nodes/<node>`, e o log dele, `Sys.Syslog`. Uma máquina pede `VM.Audit` para ler, `VM.Config.Network` para mudar e `VM.Console` para o log, em `/vms/<vmid>`. Veja o que a conexão pode e acrescente o que falta ao papel do token, no nó: `{{bin}} proxmox access permissions --path /`, depois `pveum role modify SetupVibe --append 1 --privs "Sys.Modify Sys.Syslog VM.Console"`. Este exemplo usa o papel `SetupVibe` da página de conceito. `Sys.Modify` em `/` também permite mudar a rede dos nós e os agendamentos de backup. Exit code: `7`.
