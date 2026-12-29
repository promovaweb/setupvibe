# Research da spec 0118: OpenSSH local e instalação do Tailscale

Lido em 29/12/2026. Nenhuma máquina remota foi acessada, nenhuma chamada à
API do Tailscale foi feita e nenhum comando `tailscale up`, `down`, `set`,
`login` ou `logout` foi rodado. Os trechos em inglês são curtos e servem só
para proveniência; a interpretação está em português.

## openssh-local

Fonte: manuais do OpenSSH instalado nesta máquina, `OpenSSH_10.0p2
Debian-7+deb13u4` (`ssh -V`), lidos com `man`.

- `ssh_config(5)`: a ordem das fontes começa por "command-line options" e
  "for each parameter, the first obtained value will be used". Uma opção
  passada com `-o` vence o `~/.ssh/config` da pessoa. É por isso que o
  SetupVibe pode usar o apelido do `~/.ssh/config` e ainda garantir a
  verificação de host pela linha de comando.
- `ssh_config(5)`, `StrictHostKeyChecking`: com `yes`, o `ssh` "will never
  automatically add host keys to the ~/.ssh/known_hosts file, and refuses to
  connect to hosts whose host key has changed". Com `accept-new`, adiciona
  chave nova sozinho e recusa chave trocada. Com `no` ou `off`, adiciona
  sozinho e aceita conexão com chave trocada em parte dos casos.
- `ssh-keyscan(1)`: "If an ssh_known_hosts file is constructed using
  ssh-keyscan without verifying the keys, users will be vulnerable to man in
  the middle attacks". A chave lida pelo `ssh-keyscan` só entra no
  `known_hosts` depois de a pessoa conferir a impressão digital. A opção
  `-T timeout` limita a espera e `-p port` escolhe a porta.
- `ssh-keygen(1)`: `-l` "Show fingerprint of specified public key file";
  `-F hostname | [hostname]:port` procura o host no `known_hosts`; `-R`
  remove; `-y` "read a private OpenSSH format file and print an OpenSSH
  public key"; `-P passphrase` dá a frase. `ssh-keygen -y -P '' -f <chave>`
  sai com sucesso só quando a chave não tem frase de proteção, e o que sai é
  a chave pública.
- `ssh(1)`, EXIT STATUS: "ssh exits with the exit status of the remote
  command or with 255 if an error occurred". O código 255 separa falha de
  conexão de falha do comando remoto.

## tailscale-cli-local

Fonte: `tailscale up --help` do cliente 1.104.6 desta máquina.

- `--auth-key value`: "node authorization key; if it begins with "file:",
  then it's a path to a file containing the authkey". `file:/dev/stdin` é o
  caminho que `pairRemote` já usa e que esta spec reaproveita no servidor
  remoto.
- A página de referência da CLI (<https://tailscale.com/kb/1080/cli>, lida
  em 29/12/2026) documenta `--auth-key=<key>` e `--operator=<user>`, mas não
  documenta a forma `file:` para `--auth-key`; ela aparece só no `--help` do
  cliente. A versão do cliente remoto pode ser outra: o lote 2 confere o
  `--help` remoto antes de usar `file:` e, sem a forma, recusa com o motivo
  em vez de passar a chave por argumento.

## kb-1031-install-linux

Fonte: Tailscale, "Install Tailscale on Linux",
<https://tailscale.com/kb/1031/install-linux>, lida em 29/12/2026.

- O script `curl -fsSL https://tailscale.com/install.sh | sh` é o
  "automated install script" para distribuições com `apt`, `yum` ou
  `zypper`, e lista distribuições baseadas em Ubuntu e em Debian, entre
  outras.
- Arch Linux e NixOS aparecem em "Other distributions", com link para wikis
  de terceiros, não para uma página do Tailscale.
- A entrada é `sudo tailscale up`.

## pkgs-tailscale-com

Fonte: Tailscale Packages, stable track,
<https://pkgs.tailscale.com/stable/#linux>, lida em 29/12/2026.

- Debian e Ubuntu: chave em
  `https://pkgs.tailscale.com/stable/<distro>/<codename>.noarmor.gpg`,
  lista em `.../<codename>.tailscale-keyring.list`, gravadas em
  `/usr/share/keyrings/tailscale-archive-keyring.gpg` e
  `/etc/apt/sources.list.d/tailscale.list`, seguidas de
  `apt-get update && apt-get install tailscale` e `tailscale up`.
- Codenames do Debian: trixie, bookworm, forky, sid e bullseye, entre
  outros. Do Ubuntu: resolute (26.04), noble (24.04) e outros.
- Arch Linux: "The Arch Wiki contains instructions for installing Tailscale
  from the Arch User Repository (AUR)". O Tailscale não publica um método
  próprio para o Arch.
- O SetupVibe já instala pelo mesmo repositório, com a chave conferida pela
  impressão digital fixada no catálogo (`tailscalePackages` em
  `shared/init/remote-network.ts`).

## proxmox-agent

Não conferido em documentação nesta leitura. A rota
`GET /nodes/{node}/qemu/{vmid}/agent/network-get-interfaces` da API do
Proxmox VE devolve os endereços que o agente da VM informa; entra como
suposição S-003 da spec, conferida pelo lote 1 antes do código.
