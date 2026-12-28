# Troubleshooting

Cada seção traz o sintoma, a causa, o comando que resolve e o exit code. Antes de abrir uma issue, rode `{{bin}} doctor --json` e `{{bin}} report` e anexe as duas saídas.

## Edição recusada neste sistema

**Sintoma.** `The wsl edition requires a Windows x64 host.` ou `requires a Windows client, not Windows Server`, com exit code 11.

**Causa.** A edição WSL só roda num Windows cliente x64. Windows Server, Windows on ARM, Windows de 32 bits, Linux e macOS são recusados.

**O que fazer.** Dentro de uma distro, use a edição Remote. Num Windows Server, a edição não tem suporte.

```powershell
{{bin}} system --no-update-check   # mostra o motivo da recusa
```

## Commands da distro não aparecem

**Sintoma.** `setupvibe distro list` responde como a edição Windows, ou `distro` é desconhecido, com exit code 2.

**Causa.** No Windows, sem edição salva, o binário usa a edição `windows`.

**O que fazer.** Use o prefixo `wsl` ou salve a edição.

```powershell
setupvibe edition set wsl   # commands sem prefixo passam a usar a WSL
```

## Command do Linux no host

**Sintoma.** `install`, `update`, `remove`, `auto`, `shell`, `skill` ou `user` saem com exit code 2 e a mensagem `The WSL edition manages distributions from the Windows host.`

**Causa.** Esses commands instalam e configuram o Linux. Na edição WSL, eles pertencem à Remote, dentro da distro.

**O que fazer.** Prepare a Remote e rode o command dentro da distro.

```powershell
{{bin}} distro provision Debian --user ana   # instala a Remote na distro
{{bin}} distro shell Debian   # entra e roda setupvibe remote install
```

## Reinício pendente

**Sintoma.** `init` sai com exit code 20 antes de qualquer passo, mesmo com `--dry-run`, ou depois de ligar os recursos do Windows.

**Causa.** O Windows tem reinício pendente do CBS ou do Windows Update, ou o `dism.exe` ou o `wsl.exe` pediram reinício (código 3010).

**O que fazer.** Reinicie, entre com o mesmo usuário e rode `init` de novo. Os passos já feitos são pulados.

```powershell
{{bin}} doctor   # reboot: true confirma o reinício pendente
{{bin}} init   # depois do reinício
```

## Virtualização desligada

**Sintoma.** `init` sai com exit code 3 e `Enable virtualization in the firmware.`

**Causa.** O `doctor` lê `firmware: false` e `hypervisor: false`: a virtualização está desligada no firmware da máquina.

**O que fazer.** Ligue a virtualização (Intel VT-x ou AMD-V) na configuração do firmware e rode `init` de novo.

```powershell
{{bin}} doctor --json   # confira firmware e hypervisor
```

## PowerShell sem elevação

**Sintoma.** `init` sai com exit code 7 e `Open an elevated PowerShell as the same user and run init again.`

**Causa.** Ligar `VirtualMachinePlatform` e `Microsoft-Windows-Subsystem-Linux` pelo `dism.exe` exige elevação (códigos 740 ou 5).

**O que fazer.** Abra o PowerShell como administrador com a mesma conta e rode `init` de novo. A distro é registrada para o usuário que roda o command.

```powershell
{{bin}} init --dry-run   # confira os passos antes
```

## WSL não encontrado

**Sintoma.** `distro list`, `distro status` e as outras ações saem com exit code 6 e pedem `setupvibe wsl init`.

**Causa.** O `wsl.exe` não está no PATH: o recurso do Windows ainda não foi ligado.

**O que fazer.** Rode `init`. Se o `wsl.exe` não aparecer depois dos recursos, `init` sai com 10; reinicie e rode de novo.

```powershell
{{bin}} init   # liga o WSL 2
```

## Distro não registrada depois da instalação

**Sintoma.** `init` ou `distro install` saem com exit code 10 e `Finish the first start of the distribution in Windows and run init again.`

**Causa.** O `wsl.exe --install --no-launch` terminou, mas o registro da distro ainda não existe.

**O que fazer.** Abra o Debian pelo menu Iniciar uma vez, conclua o primeiro início e rode o command de novo, que adota a distro.

```powershell
{{bin}} distro install Debian   # adota a distro depois do primeiro início
```

## Distro que não é Debian

**Sintoma.** `init`, `distro install` ou `distro provision` saem com exit code 11.

**Causa.** A distro com esse nome não é Debian 12 ou 13, ou a CPU do convidado não é x64 nem arm64.

**O que fazer.** Use outro nome para criar um Debian, ou administre a outra distro por fora do SetupVibe.

```powershell
{{bin}} distro install Debian-dev   # Debian novo com outro nome
```

## Distro em WSL 1

**Sintoma.** `init`, `distro install` ou `distro provision` saem com exit code 3.

**Causa.** A distro está registrada em WSL 1.

**O que fazer.** Converta a distro para WSL 2 com o próprio `wsl.exe` e rode o command de novo.

```powershell
wsl.exe --set-version Debian 2   # converte para WSL 2
```

## Outra operação em andamento

**Sintoma.** Exit code 30.

**Causa.** Outra operação de WSL segura `~/.setupvibe/virtualization/wsl/lock.sqlite`, por outra janela, pela TUI ou pelo MCP.

**O que fazer.** Espere a outra operação terminar e rode de novo. `distro list`, `distro status` e `distro shell` não tomam a trava.

```powershell
{{bin}} distro list   # funciona enquanto a trava está ocupada
```

## Estado que não confere

**Sintoma.** `distro start` ou `distro stop` saem com exit code 3 e `The observed state does not match the operation.`

**Causa.** A distro não chegou a `running` em 30 segundos, ou a `stopped` em 6 segundos.

**O que fazer.** Leia o estado e tente de novo; se persistir, desligue o WSL inteiro.

```powershell
{{bin}} distro status Debian   # estado atual
wsl.exe --shutdown   # desliga todas as distros
```

## Shell sem terminal

**Sintoma.** `distro shell` sai com exit code 8.

**Causa.** O shell exige terminal interativo. `--json`, o MCP e a saída redirecionada não servem.

**O que fazer.** Rode no Windows Terminal, sem `--json`.

```powershell
{{bin}} distro shell Debian   # num terminal interativo
```

## Preparo da Remote com falha de rede

**Sintoma.** `distro provision` sai com exit code 5.

**Causa.** O host não baixou o `SHA256SUMS` da versão, a assinatura não conferiu, ou a Remote no convidado ficou sem rede.

**O que fazer.** Confira a rede do host e da distro e rode de novo. Sem cosign no host, só o SHA-256 é conferido.

```powershell
{{bin}} distro provision Debian --user ana --dry-run   # o plano mostra a assinatura
```

## Login recusado

**Sintoma.** `distro provision` sai com exit code 2.

**Causa.** O `--user` não segue `[a-z_][a-z0-9_-]{0,31}`, começa com `_` ou `systemd-`, ou é uma conta de serviço como `root`, `daemon` ou `docker`; ou a chave pública não pôde ser lida.

**O que fazer.** Use um login pessoal e confira o arquivo da chave.

```powershell
{{bin}} distro provision Debian --user ana --ssh-key $env:USERPROFILE\.ssh\id_ed25519.pub   # login e chave válidos
```

## Exportação recusada

**Sintoma.** `distro export` sai com exit code 3 ou 2.

**Causa.** O destino já existe (3), ou o caminho não é absoluto numa unidade do Windows, tem caractere proibido ou usa nome reservado como `CON` (2).

**O que fazer.** Escolha um arquivo novo com caminho completo.

```powershell
{{bin}} distro export Debian D:\backup\debian-2026-12-06.tar   # arquivo novo
```

## Importação recusada

**Sintoma.** `distro import` sai com exit code 3 ou 6.

**Causa.** O nome já está registrado ou a pasta de `--dir` tem conteúdo (3), ou o arquivo não existe (6).

**O que fazer.** Use um nome livre e uma pasta vazia ou nova.

```powershell
{{bin}} distro import Debian-copy D:\backup\debian.tar --dir D:\WSL\Debian-copy --dry-run   # confere antes
```

## Remoção recusada

**Sintoma.** `distro remove` sai com exit code 2 e `Unregister erases the data. Export the distribution and confirm with --confirm NAME.`

**Causa.** O `--confirm` não é igual ao nome registrado, com as mesmas maiúsculas.

**O que fazer.** Confira o nome exato e exporte antes, se quiser uma cópia.

```powershell
{{bin}} distro list   # nome exato do registro
{{bin}} distro remove Debian --confirm Debian --dry-run   # plano da remoção
```

## Tool do MCP devolve isError

**Sintoma.** Uma tool responde com `isError: true`.

**Causa.** O `exitCode` da resposta diz o motivo: 2 quando a tool pede um command que a WSL não tem (`install`, `remove`, `update`, `migrate`) ou quando `wsl_distro` aplica sem `confirm`; 11 fora do Windows cliente x64.

**O que fazer.** Leia `exitCode` antes de `isError` e use `wsl_distro` para as distros.

```powershell
{{bin}} mcp --list   # tools disponíveis
```

## Ansible que não está instalado

**Sintoma.** `Ansible is not installed: the program ... was not found`.

**Causa.** O Ansible não foi instalado, ou o terminal ainda não tem `~/.local/bin` no `PATH`.

**O que fazer.** O Ansible não roda no Windows. Instale e use dentro da distro, com a edição Remote. Neste host, `project`, `key` e a leitura de segredos funcionam sem ele.

```bash
setupvibe remote install ansible
setupvibe remote ansible doctor
```

**Exit code.** `6`.

## Chave do Ansible ausente ou errada

**Sintoma.** `has no key in the vault` ou `does not open`, ao gravar um segredo ou cadastrar uma chave. No `ansible ping`, `Attempting to decrypt but no vault secrets found`.

**Causa.** A chave do ambiente não está nesta máquina, ou é de outro ambiente ou de antes de uma troca. Nada é mudado.

**O que fazer.** Veja o estado, importe a cópia atual ou cadastre a chave que a equipe usa. Sem nenhuma cópia, os segredos não abrem mais.

```bash
{{bin}} ansible key list
{{bin}} ansible key import ~/production.svkey
```

**Exit code.** `4`; no `ping`, `5`.
