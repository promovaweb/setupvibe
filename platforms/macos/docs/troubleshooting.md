# Troubleshooting

O `{{bin}} doctor` é o primeiro command em qualquer falha: ele sonda cada unidade do kit nativo e mostra a ação que resolve cada pendência. O que segue são as situações mais comuns no Mac, com sintoma, causa, comando e exit code.

```bash
{{bin}} doctor                 # sonda o kit sem alterar nada
{{bin}} doctor --fix --dry-run # plano de reparo
{{bin}} report --output report.md
```

## Root recusado

**Sintoma.** `The macos edition does not run as root` e exit code `ROOT` (12).

**Causa.** O command rodou com `sudo` ou numa sessão de root. A edição trabalha no home da conta da sessão.

**O que fazer.** Rode sem `sudo`. As etapas que precisam de privilégio pedem sudo sozinhas quando você passa `--allow-elevation`.

```bash
{{bin}} init --allow-elevation
```

## Sistema sem suporte

**Sintoma.** `The macOS edition requires a Mac running macOS` ou a versão encontrada abaixo de 12, com exit code `UNSUPPORTED_SYSTEM` (11).

**Causa.** macOS anterior ao 12, ou o binário rodando fora de um Mac.

**O que fazer.** Confira a versão com `sw_vers` e atualize o macOS. Num Linux, use as edições Linux ou Remote.

## Command Line Tools pendente

**Sintoma.** A linha `· build-deps` no `init` ou no `doctor`, com a ação `xcode-select --install`.

**Causa.** O compilador e o Git da Apple não estão instalados.

**O que fazer.** Num terminal, rode `init` sem `--non-interactive` e termine a janela da Apple, ou deixe o SetupVibe usar o `softwareupdate`:

```bash
{{bin}} init --allow-elevation
xcode-select -p
```

Sem `--allow-elevation` e sem terminal, a unidade fica pendente e o command sai com `PARTIAL` (10).

## Elevação necessária

**Sintoma.** `run init again with --allow-elevation` e exit code `SUDO_PASSWORD` (13).

**Causa.** Homebrew, o cask do Tailscale ou o Command Line Tools pelo `softwareupdate` precisam de sudo, e a option não foi passada, ou o sudo pediu senha sem terminal.

**O que fazer.** Rode num terminal com `--allow-elevation` e digite a senha quando o sudo pedir. Para automação, crie antes uma regra de sudo sem senha para a sua conta. Sem terminal, a mensagem do sudo sugere `user nopasswd`, um command que não existe no macOS.

## Homebrew ou Tailscale ausente

**Sintoma.** `· homebrew` ou `· tailscale` com a ação de instalar.

**Causa.** O Homebrew não está em `/opt/homebrew` (Apple Silicon) ou `/usr/local` (Intel), ou o cask do Tailscale não foi instalado.

**O que fazer.** `{{bin}} init --allow-elevation`. O instalador do Homebrew é conferido por SHA-256 antes de rodar; uma falha de download deixa a unidade pendente com `PARTIAL` (10).

## Sessão do Tailscale parada

**Sintoma.** `· tailscale-session` com o estado diferente de `Running`.

**Causa.** O app está instalado, mas não foi aberto, as permissões do sistema não foram aprovadas ou a conta não entrou na tailnet.

**O que fazer.** Abra o Tailscale, aprove a extensão de rede em Ajustes do Sistema e entre na tailnet. Depois:

```bash
{{bin}} doctor
```

Esta unidade não tem reparo automático.

## Perfil do Zsh sem os blocos

**Sintoma.** `· zsh-profile` citando `.zshenv` ou `.zshrc`.

**Causa.** Os blocos do SetupVibe foram apagados, ou `ZDOTDIR` aponta para outra pasta.

**O que fazer.** `{{bin}} doctor --fix` escreve os blocos de novo, respeitando `ZDOTDIR`. Suas linhas ficam em `~/.zshrc.local`.

## sudo sem senha no auto

**Sintoma.** `sudo asks for a password. auto needs passwordless sudo` e exit code `SUDO_PASSWORD` (13).

**Causa.** Fora do `--dry-run`, o `auto` roda `sudo -n true` antes de começar.

**O que fazer.** Rode `init --allow-elevation` num terminal e use `install` para os itens, ou crie uma regra de sudo sem senha antes do `auto`.

## Outra execução em andamento

**Sintoma.** `Another SetupVibe run is in progress` e exit code `LOCKED` (30).

**O que fazer.** Espere a outra execução, ou confira o PID em `~/.setupvibe/run.lock`.

## Proxy e CA

**Sintoma.** Downloads falham numa rede corporativa.

**O que fazer.** Passe a CA e o cache, ou grave-os no bloco `network` do `config.json`:

```bash
{{bin}} install node --ca-file /Library/Certificates/corp.pem --cache-dir /Users/Shared/setupvibe-cache
```

## Falha parcial

**Sintoma.** `N of M steps failed` e exit code `PARTIAL` (10).

**O que fazer.** Leia o log indicado na mensagem ou abra o módulo Logs da TUI; depois rode o command de novo, que pula o que já passou.

```bash
{{bin}} check --json
```

## Binário bloqueado pelo Gatekeeper

**Sintoma.** O macOS diz que o `setupvibe` não pode ser aberto.

**Causa.** O binário foi baixado sem o `install.sh`, que tira o atributo de quarentena.

**O que fazer.** Reinstale pelo `install.sh` ou rode `xattr -d com.apple.quarantine ~/.local/bin/setupvibe`.

## Doctor da TUI diferente do CLI

**Sintoma.** A tela Doctor mostra achados diferentes de `{{bin}} doctor`.

**Causa.** A tela e a tool `health` usam os achados comuns, os mesmos da edição Linux; o CLI usa as unidades nativas.

**O que fazer.** Para o kit do macOS, confie no CLI.

## Pacote npm barrado pela política do mise (aube)

**Sintoma.** A instalação de um item `npm:` falha com `refusing to add ...`, `trust downgrade for ...` ou `aube install failed: ...`, ou `mise ls` marca um item como `missing`.

**Causa.** O instalador `aube` do mise exige `allow_low_downloads=true` e `trust_policy_excludes=<pacote>@<versão>` para pacotes com poucos downloads ou sem atestado de origem recente. Os itens `@promovaweb/*` já passam essas opções de forma idêntica no `install`, no `update`, no `check` e no `remove`, e o log e a TUI mostram a causa real e a orientação.

**O que fazer.** Reinstale o item com `{{bin}} install specsfy --force` e confira com `{{bin}} check specsfy`.

## Ansible que não está instalado

**Sintoma.** `Ansible is not installed: the program ... was not found`.

**Causa.** O Ansible não foi instalado, ou o terminal ainda não tem `~/.local/bin` no `PATH`.

**O que fazer.** Rode o comando de instalação que a mensagem traz e abra outro terminal.

```bash
{{bin}} install ansible
{{bin}} ansible doctor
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

## Máquina do Ansible que não responde

**Sintoma.** O `ansible ping` mostra `refused`, `down` ou `failed` e termina com erro, com o resultado de todas as máquinas.

**Causa.** `refused`: a conta ou a chave SSH não foi aceita, falta a senha do sudo, ou a identidade SSH mudou ou não é conhecida. `down`: máquina desligada, endereço errado ou porta fechada. `failed`: falta o Python 3 ou a pasta temporária não pôde ser criada.

**O que fazer.** Leia a solução ao lado da máquina. Teste com `ssh`, corrija a conta ou o endereço, e grave a senha do sudo como segredo. Se a identidade mudou, confirme com quem cuida do servidor antes de esquecer a antiga: outro pode estar no lugar dele.

```bash
{{bin}} ansible ping --limit web-01
{{bin}} ansible host set web-01 --address 10.0.0.15 --user deploy
{{bin}} ansible secret set --as become --host web-01
```

**Exit code.** `5`.

## Limites

Mensagens da Apple, janelas do `xcode-select` e aprovação de extensões mudam entre versões do macOS e só se confirmam num Mac real.
