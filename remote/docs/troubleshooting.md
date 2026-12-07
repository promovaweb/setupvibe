# Problemas comuns na Remote

Cada seção traz o sintoma, a causa provável e o comando que resolve. O
`doctor` mostra o mesmo diagnóstico em texto e em `--json`, e o log da última
execução fica em `~/.setupvibe/logs/`.

| Sintoma | Seção |
| --- | --- |
| `ROOT` ao rodar o `init` como root | [Root sem conta de trabalho](#root-sem-conta-de-trabalho) |
| Senha ou sudo recusados sem terminal | [Senha e sudo](#senha-e-sudo) |
| A segunda sessão SSH não entra | [Acesso SSH](#acesso-ssh) |
| Tailscale pendente, sem QR ou sem rede | [Tailscale](#tailscale) |
| `doctor` acusa ferramenta da base | [Base Remote incompleta](#base-remote-incompleta) |
| APT preso em outra execução | [APT ocupado](#apt-ocupado) |
| Pouco espaço em disco | [Disco](#disco) |
| Rede, relógio ou locale fora do esperado | [Rede, relógio e locale](#rede-relógio-e-locale) |
| Tailscale pendente no Debian do WSL ou do QEMU | [Convidado sem systemd](#convidado-sem-systemd) |
| `settings.json` inválido | [Preferências inválidas](#preferências-inválidas) |
| Parte dos itens falhou | [Falha parcial](#falha-parcial) |
| TUI não abre | [Sem terminal](#sem-terminal) |
| Comando sem edição | [Edição ausente](#edição-ausente) |
| Alterações do shell não aparecem | [PATH e bloco do shell](#path-e-bloco-do-shell) |

## Root sem conta de trabalho

**Sintoma.** O `init` devolve `ROOT` (12).

**Causa.** Você está como root e não indicou a conta que vai trabalhar.

**Comando.** Passe `--user` com um login comum. A conta pode existir ou ser
criada pelo comando.

```bash
{{bin}} init --user dev --ssh-key ./dev.pub --dry-run
```

## Senha e sudo

**Sintoma.** O `init` pede uma senha, ou devolve `SUDO_PASSWORD` (13) em uma
execução sem terminal.

**Causa.** Conta nova com sudo autenticado precisa de uma senha; `--nopasswd`
só vale para conta nova com chave. Uma conta existente mantém a política que
já tinha.

**Comando.** Em terminal, o comando pergunta a senha sem eco. Em automação,
envie uma linha pelo stdin. Confira o sudo em uma sessão nova.

```bash
{{bin}} init --user dev --ssh-key ./dev.pub --password-stdin
{{bin}} user nopasswd dev
```

## Acesso SSH

**Sintoma.** A sessão atual funciona e a segunda conexão como o usuário de
trabalho não entra.

**Causa.** A chave não foi instalada, o shell de login não é válido ou o
serviço SSH não está escutando. O `init` preserva o `sshd_config` e só inicia
um servidor que ele mesmo instalou.

**Comando.** Abra a segunda sessão antes de encerrar a primeira, confira o
serviço e teste o arquivo de configuração. Para autorizar a chave em outro
servidor, use o atalho.

```bash
{{bin}} ssh copy-id dev@203.0.113.10 --port 2222
sudo sshd -t
```

## Tailscale

**Sintoma.** O `doctor` mostra `daemon-pending`, `login-pending` ou
`approval-pending`.

**Causa.** O daemon não subiu, o dispositivo ainda não foi autorizado ou a
tailnet exige aprovação administrativa. São estados diferentes.

**Comando.** Confira o estado, rode o teste de rede e abra o login em uma
sessão com terminal. O QR aparece só no terminal conectado.

```bash
{{bin}} tailscale status
{{bin}} tailscale netcheck
{{bin}} tailscale login
```

Se o serviço estiver parado em uma máquina com systemd, o superusuário inicia o
daemon: `sudo systemctl enable --now tailscaled`. No WSL ou no QEMU sem
systemd, inicie o `tailscaled` pelo supervisor do ambiente e repita o `init`.

## Base Remote incompleta

**Sintoma.** O `doctor` devolve `remote-base` com `fail` e lista Git, Zsh,
mise, Starship ou Tailscale.

**Causa.** A base foi instalada em outro PATH ou uma ferramenta foi removida
depois do `init`. O `doctor` procura no PATH de uma sessão SSH sem shell de
login, incluindo `~/.local/bin` e os shims do mise.

**Comando.** Rode o `init` de novo como root ou como o próprio usuário. Ele
preserva o que já está instalado.

```bash
{{bin}} doctor --fix
{{bin}} init --user dev --ssh-key ./dev.pub
```

## APT ocupado

**Sintoma.** O `init` ou o `install` falha ao obter o lock do APT.

**Causa.** Uma atualização automática ou outra execução está usando o APT.

**Comando.** Espere a execução terminar e repita. O `init` já espera o lock do
APT por um tempo limitado; não remova o lock à força.

```bash
sudo systemctl status unattended-upgrades
{{bin}} init --user dev --ssh-key ./dev.pub
```

## Disco

**Sintoma.** `DISK_SPACE` (14).

**Causa.** Menos espaço livre do que o plano precisa para runtimes, caches e
ferramentas.

**Comando.** Libere espaço, limpe o cache antigo e rode de novo.

```bash
df -h "$HOME"
du -sh ~/.cache ~/.setupvibe/tmp 2>/dev/null
{{bin}} install node --cache-dir /srv/setupvibe-cache
```

## Rede, relógio e locale

**Sintoma.** `NETWORK_OR_API` (5) ou aviso de locale que não é UTF-8.

**Causa.** Proxy, CA, DNS, relógio ou locale fora do esperado.

**Comando.** Aponte o proxy e a CA, confira o horário e gere o locale.

```bash
date -u
curl -I https://github.com
{{bin}} install git --ca-file /etc/ssl/certs/corp.pem
{{bin}} doctor --json
```

## Convidado sem systemd

**Sintoma.** O `doctor` indica que o cliente não obteve o estado do daemon no
Debian do WSL ou do QEMU.

**Causa.** O convidado não usa systemd como PID 1, então o serviço
`tailscaled` não sobe sozinho.

**Comando.** Inicie o daemon pelo supervisor do ambiente e repita o `init`. O
estado `NeedsLogin` indica que o cliente já conversa com o daemon.

```bash
{{bin}} tailscale status
{{bin}} init --user dev --ssh-key ./dev.pub
```

No WSL, confirme o systemd dentro da distro e a versão do WSL no host antes de
culpar o SetupVibe.

## Preferências inválidas

**Sintoma.** `CONFIG` (3) ao ler uma preferência ou um arquivo de estado.

**Causa.** `settings.json` com key desconhecida, arquivo ilegível ou versão de
schema mais nova que o binário.

**Comando.** Leia o caminho indicado, confira o schema e corrija pelo próprio
CLI.

```bash
{{bin}} config path
{{bin}} config schema
{{bin}} config list
```

## Falha parcial

**Sintoma.** `PARTIAL` (10) no `init`, no `auto` ou em um `install`.

**Causa.** Um passo falhou e os anteriores ficaram aplicados.

**Comando.** Leia o log da execução, corrija a causa e repita. O `init` é
idempotente: o que já está instalado é pulado.

```bash
{{bin}} doctor --json
ls -t ~/.setupvibe/logs | head
{{bin}} init --user dev --ssh-key ./dev.pub
```

## Sem terminal

**Sintoma.** `NO_TTY` (8) ao abrir a TUI.

**Causa.** stdin ou stdout não são um terminal, como em um pipe ou em uma
tarefa de provisionamento.

**Comando.** Abra uma sessão SSH com terminal interativo para a TUI ou use o
CLI com `--json`.

```bash
ssh -t dev@203.0.113.10 'setupvibe remote tui'
{{bin}} doctor --json
```

## Edição ausente

**Sintoma.** `EDITION_REQUIRED` (15).

**Causa.** O comando não trouxe o prefixo da edição e o usuário não tem uma
edição salva.

**Comando.** Passe `remote` no comando ou grave a escolha.

```bash
setupvibe edition set remote
{{bin}} system
```

## PATH e bloco do shell

**Sintoma.** Uma ferramenta recém-instalada não aparece em uma sessão SSH sem
shell de login.

**Causa.** O bloco do shell não foi aplicado, ou o PATH foi montado em um
arquivo que a sessão não lê.

**Comando.** Reaplique o bloco e abra uma sessão nova.

```bash
{{bin}} shell apply
exec $SHELL -l
{{bin}} check
```

## Acesso ao serviço

**Sintoma.** O serviço pede um código de configuração (API: 409 `setup_required`) ou a entrada falha e chega a HTTP 429 (5 falhas em 15 min) ou HTTP 423 `login_locked` (20 PINs errados em uma hora).

**Comando.** Sem conta, o código está no terminal; com conta, redefina o PIN
como o usuário do serviço (as sessões terminam, a entrada destrava, o resto fica):

```bash
{{bin}} service status --json | jq -r .data.setupCode
{{bin}} service reset-pin
```
