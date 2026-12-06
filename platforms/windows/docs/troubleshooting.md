# Troubleshooting

O `{{bin}} doctor` é o primeiro comando em qualquer falha: ele sonda cada
unidade do kit nativo e mostra a ação que resolve cada achado, sem mudar nada.
O que segue são as situações que o código trata, com o sintoma, a causa, o
comando e o exit code.

| Sintoma | Vá para |
| --- | --- |
| tudo sai com 11 | [Host fora do suporte](#host-fora-do-suporte) |
| unidade pendente com 13 | [Administrador e UAC](#administrador-e-uac) |
| `init` sai com 20 | [Reinício pedido pelo OpenSSH](#reinício-pedido-pelo-openssh) |
| `init` ou `doctor` sai com 10 só pela Tailscale | [Sessão da Tailscale](#sessão-da-tailscale) |
| Git, Node.js ou Tailscale não instalam | [WinGet e Chocolatey](#winget-e-chocolatey) |
| executável encontrado, mas a sondagem falha | [Executável que existe e falha](#executável-que-existe-e-falha) |
| `remove` e `update` saem com 11 | [Remover e atualizar](#remover-e-atualizar) |
| `skill` sai com 6 | [Skills sem Node.js](#skills-sem-nodejs) |
| `ssh copy-id` ou `ssh test` sai com 10 | [SSH para um servidor](#ssh-para-um-servidor) |
| outra execução segura a trava | [Outra execução em andamento](#outra-execução-em-andamento) |
| imagem do Windows corrompida | [Reparo do Windows](#reparo-do-windows) |
| ícones viram quadrados na TUI | [Ícones sem Nerd Font](#ícones-sem-nerd-font) |
| command em pipe imprime a ajuda e sai com 2 | [Sem terminal](#sem-terminal) |
| tool do MCP devolve 2 | [Tool do MCP recusa options](#tool-do-mcp-recusa-options) |

## Host fora do suporte

**Sintoma.** Qualquer command, exceto `edition`, `completion`, `docs` e `mcp`,
sai com 11 antes de ler as options.

**Causa.** A edição exige Windows cliente x64, build 22621 (Windows 11 22H2) ou
mais nova. Windows Server, Windows on ARM, Windows 32 bits e builds antigas são
recusados.

```powershell
{{bin}} system --no-update-check
```

`unsupportedReason` diz o motivo. Para um servidor Linux, use a Remote no
Debian.

## Administrador e UAC

**Sintoma.** Uma unidade fica `·` pendente com 13 e a mensagem pede
`--allow-elevation`.

**Causa.** WinGet, Chocolatey e a capability `OpenSSH.Client` pedem
administrador. Sem `--allow-elevation`, o SetupVibe não tenta. Numa sessão
interativa, o WinGet abre o próprio UAC; sem diálogo, ou com o Chocolatey e o
OpenSSH, o PowerShell precisa estar elevado e ser do mesmo usuário.

```powershell
{{bin}} init --allow-elevation
{{bin}} init --allow-elevation --non-interactive
```

Uma elevação com credenciais de outra conta grava no perfil errado; abra o
PowerShell elevado pela sua própria conta. O UAC só se confirma num Windows 11
real.

## Reinício pedido pelo OpenSSH

**Sintoma.** `init`, `install openssh-client` ou `doctor --fix` sai com 20.

**Causa.** A capability `OpenSSH.Client` terminou e o Windows pediu reinício.

```powershell
Restart-Computer
{{bin}} init --allow-elevation
```

Rode de novo com o mesmo usuário depois do reinício. Esse caminho só se
confirma num Windows 11 real.

## Sessão da Tailscale

**Sintoma.** Todas as unidades estão prontas, mas `tailscale-session` fica
pendente e o command sai com 10.

**Causa.** A Tailscale está instalada, mas o estado não é `Running`.

Abra a Tailscale pelo menu Iniciar, aprove as permissões e entre na tailnet.
Depois:

```powershell
{{bin}} doctor
```

Para preparar o kit sem a Tailscale, use
`{{bin}} auto --exclude tailscale --allow-elevation`.

## WinGet e Chocolatey

**Sintoma.** Git, Node.js LTS ou Tailscale ficam pendentes com a saída do
provedor no achado.

**Causa.** O SetupVibe usa o WinGet; sem ele, usa o Chocolatey. Um pacote que
o Chocolatey já registra não é instalado de novo, e o achado pede para
resolver no Chocolatey. Uma falha de rede do provedor também vira achado
pendente, com 10.

```powershell
winget --version
{{bin}} install git --allow-elevation
{{bin}} doctor --json
```

O comportamento do WinGet e do Chocolatey só se confirma num Windows 11 real.

## Executável que existe e falha

**Sintoma.** O achado traz um caminho e diz que o executável falhou na
sondagem.

**Causa.** O SetupVibe encontrou `git.exe`, `node.exe` ou outro executável no
`PATH` ou nas pastas dos instaladores, mas `--version` falhou. Ele não
substitui o que existe.

Corrija ou remova a cópia pelo provedor de origem e rode
`{{bin}} doctor` de novo. Node.js precisa ser uma versão LTS, com `npm` e
`npx` respondendo.

## Remover e atualizar

**Sintoma.** `remove` e `update` saem com 11 e
`reason: "unsupported-operation"`.

**Causa.** O adaptador do Windows não remove nem atualiza. Use o provedor de
onde o item veio:

```powershell
winget upgrade Git.Git
npm install --global typescript@7.0.2
{{bin}} check
```

## Skills sem Node.js

**Sintoma.** `skill install` ou `skill update` sai com 6.

**Causa.** As skills baixam pelo npx do Node.js nativo.

```powershell
{{bin}} install node --allow-elevation
{{bin}} skill install herdrfy --dry-run
```

O download pelo npx nativo só se confirma num Windows 11 real.

## SSH para um servidor

**Sintoma.** `ssh copy-id` ou `ssh test` sai com 10.

**Causa.** A chave do host não está em `known_hosts`
(`StrictHostKeyChecking=yes`), a senha remota não foi aceita, o servidor não
tem `flock` e `awk`, ou o servidor não aceitou a chave escolhida.

```powershell
ssh dev@vps
{{bin}} ssh copy-id dev@vps --key ~/.ssh/trabalho.pub
{{bin}} ssh test dev@vps --key ~/.ssh/trabalho.pub
```

A primeira conexão manual grava a chave do host depois que você confere a
impressão digital. A troca contra um servidor real só se confirma com um.

## Outra execução em andamento

**Sintoma.** O command sai com 30.

**Causa.** Outra execução segura `~/.setupvibe/run.lock`.

Espere a outra execução terminar. A trava guarda o PID: confira com
`Get-Process -Id <pid>` antes de qualquer ação.

## Reparo do Windows

**Sintoma.** Instaladores falham com erros do sistema ou o `sfc` aponta
arquivos corrompidos.

```powershell
{{bin}} doctor --repair-windows --dry-run
{{bin}} doctor --repair-windows
```

Roda `DISM /Online /Cleanup-Image /RestoreHealth` e `sfc /scannow`, cada um
com limite de duas horas, num PowerShell elevado. Um passo com falha sai com
10. O resultado só se confirma num Windows 11 real.

## Ícones sem Nerd Font

**Sintoma.** A TUI mostra quadrados no lugar dos ícones.

```powershell
{{bin}} config set tui.icons false
```

`SETUPVIBE_ICONS=0` tem o mesmo efeito só na sessão.

## Sem terminal

**Sintoma.** `{{bin}}` sem argumentos, num pipe ou num agente, imprime a ajuda
e sai com 2; `{{bin}} tui` sai com 8.

Use o CLI com `--json`:

```powershell
{{bin}} doctor --json
```

## Tool do MCP recusa options

**Sintoma.** A tool `install` com `force` ou `external`, ou a tool `init` com
`user`, `ssh_key` ou `nopasswd`, devolve 2.

**Causa.** A tool repassa options que o CLI do Windows não tem. Mande só os
campos que esta edição usa, ou rode o CLI no PowerShell. A tool também não
repassa `--allow-elevation`.
