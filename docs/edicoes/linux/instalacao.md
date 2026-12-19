# Instalação da edição Linux

Este passo a passo leva uma estação Linux com sessão gráfica (Debian, Ubuntu, Mint, Zorin, família Arch ou Universal Blue) até o ambiente de desenvolvimento pronto. Cada passo traz o comando, o que conferir e o link para a [referência da Linux](../../../linux/docs/README.md).

## 1. Conferir os requisitos

Garanta que a máquina atende aos requisitos:

- Ubuntu 24.04+ ou Debian 12+ (x64 ou arm64), LMDE 6+, Linux Mint 22+, Zorin 18+, família Arch (Arch, CachyOS, EndeavourOS, Manjaro, BigLinux, Garuda) ou Universal Blue (Bluefin, Aurora, Bazzite) em x64.
- Sessão gráfica ativa. Para máquinas sem tela, use [Remote](../remote/instalacao.md) ou [Server](../server/instalacao.md).
- Conta comum com permissão de `sudo` (a edição recusa `root`).

Consulte os requisitos completos na [visão geral da Linux](../../../linux/docs/README.md).

## 2. Instalar o binário e conferir a assinatura

Baixe o instalador Unix da branch `v2`, revise o plano com `SETUPVIBE_INSTALL_DRY_RUN=1` e instale. O instalador confere `SHA256SUMS` e a assinatura keyless Sigstore (quando `cosign` está presente) e grava o binário em `~/.local/bin/setupvibe`.

```bash
curl --proto '=https' --tlsv1.2 -fL -o install.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_INSTALL_DRY_RUN=1 sh install.sh --edition linux
sh install.sh --edition linux
setupvibe --version
```

Se o shell ainda não encontrar `setupvibe`, rode `export PATH="$HOME/.local/bin:$PATH"`. Você deve ver `setupvibe <versão>`. Veja também [Instalação rápida](../../comecar/instalacao-rapida.md).

## 3. Escolher e gravar a edição

Salve `linux` na sua conta para omitir o prefixo nos comandos seguintes.

```bash
setupvibe edition set linux
setupvibe edition
```

Você deve ver `linux` gravado em `~/.setupvibe/edition.json`. Referência: [`edition set`](../../../linux/docs/cli.md#setupvibe-edition-set).

## 4. Executar o `init`

Confira a família de sistema detectada (APT, pacman ou Homebrew em Universal Blue) e rode `init` em dry-run antes de aplicar. O `init` instala as dependências de compilação e o `mise`.

```bash
setupvibe linux system
setupvibe linux init --dry-run
setupvibe linux init
```

Você deve ver a distribuição e a família corretas em `system` e o `mise` pronto após `init`. Referência: [`system`](../../../linux/docs/cli.md#bin-system), [`init`](../../../linux/docs/cli.md#bin-init).

## 5. Escolher um perfil ou kit

Consulte os 85 itens e os 12 kits disponíveis (`base`, `laravel`, `javascript`, `python`, `go`, `rust`, `ruby`, `ai`, `devops`, `network`, `security`, `documents`).

```bash
setupvibe linux list
setupvibe linux bundle list
setupvibe linux bundle show laravel
```

Você deve ver a lista por categoria e os itens de cada kit em ordem de instalação. Referência: [`list`](../../../linux/docs/cli.md#bin-list), [`bundle list`](../../../linux/docs/cli.md#bin-bundle-list), [`bundle show`](../../../linux/docs/cli.md#bin-bundle-show).

## 6. Rodar `auto` ou `install` com `--dry-run` primeiro

Revise o plano com `--dry-run` antes de aplicar o perfil `essencial`, um kit ou itens individuais.

```bash
setupvibe linux auto --profile essencial --dry-run
setupvibe linux auto --profile essencial
setupvibe linux install node --dry-run
setupvibe linux install node
setupvibe linux bundle install laravel --dry-run
```

No `--dry-run`, nenhuma alteração é gravada. Na execução real, o SetupVibe escolhe automaticamente o método de instalação da sua distribuição (APT, pacman, Homebrew ou `mise`). Referência: [`auto`](../../../linux/docs/cli.md#bin-auto), [`install`](../../../linux/docs/cli.md#bin-install), [`bundle install`](../../../linux/docs/cli.md#bin-bundle-install).

### Aplicar o módulo de segurança (opcional)

Para ativar firewall e endurecimento básico com opção de reversão, confira o plano antes:

```bash
setupvibe linux security apply --dry-run
setupvibe linux security apply
```

Referência: [`security apply`](../../../linux/docs/cli.md#bin-security-apply), [`security remove`](../../../linux/docs/cli.md#bin-security-remove).

## 7. Abrir a TUI

Abra a interface interativa para gerenciar inventário, contas, Doctor, logs, Tailscale e recursos da máquina.

```bash
setupvibe linux tui
setupvibe linux tui --tab inventory
```

Você deve ver a tela Início com os cartões de módulos e a barra de teclas (`?` para ajuda e `q` para sair). Referência: [`tui`](../../../linux/docs/cli.md#bin-tui), [telas e teclas](../../../linux/docs/tui.md).

## 8. Rodar o `doctor`

Verifique runtime, `mise`, shell, serviço e Tailscale.

```bash
setupvibe linux doctor
setupvibe linux check
```

Você deve ver todas as verificações aprovadas ou avisos claros com o comando de correção. Referência: [`doctor`](../../../linux/docs/cli.md#bin-doctor), [`check`](../../../linux/docs/cli.md#bin-check).

## 9. Abrir um shell novo e conferir o `PATH`

Aplique os blocos do shell se ainda não rodou `auto`, abra uma nova janela do terminal e confirme que `~/.local/bin` e `~/.local/share/mise/shims` estão no `PATH`.

```bash
setupvibe linux shell apply --dry-run
setupvibe linux shell apply
echo "$PATH"
which setupvibe mise node
```

Você deve ver os binários resolvendo nos caminhos gerenciados pelo SetupVibe. Referência: [`shell apply`](../../../linux/docs/cli.md#bin-shell-apply), [Shell e PATH](../../conceitos/shell-e-path.md).

Voltar para [Edição Linux](README.md) ou para a [documentação principal](../../README.md).
