# Instalação da edição macOS

Este passo a passo prepara um Mac limpo (Intel ou Apple Silicon) para desenvolvimento na conta da sessão. Cada passo traz o comando, o que conferir e o link para a [referência do macOS](../../../platforms/macos/docs/README.md).

## 1. Conferir os requisitos

Garanta que o Mac atende aos requisitos:

- macOS 12 ou mais recente, Intel ou Apple Silicon.
- Conta comum da sessão com permissão de administrador para etapas que pedem `sudo` (a edição recusa `root`).
- Acesso HTTPS ao GitHub e ao Homebrew.

Consulte os requisitos completos na [visão geral do macOS](../../../platforms/macos/docs/README.md).

## 2. Instalar o binário e conferir a assinatura

No Terminal, baixe o instalador Unix da branch `v2`, rode o dry-run e instale. O script verifica `SHA256SUMS`, confere a assinatura keyless Sigstore quando `cosign` está instalado, grava o binário em `~/.local/bin/setupvibe` e remove o atributo de quarentena do macOS.

```bash
curl --proto '=https' --tlsv1.2 -fL -o install.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_INSTALL_DRY_RUN=1 sh install.sh --edition macos
sh install.sh --edition macos
setupvibe --version
```

Se o shell ainda não encontrar `setupvibe`, rode `export PATH="$HOME/.local/bin:$PATH"`. Você deve ver `setupvibe <versão>`. Veja também [Instalação rápida](../../comecar/instalacao-rapida.md).

## 3. Escolher e gravar a edição

No macOS, commands sem prefixo já assumem `macos` quando nenhuma edição está salva. Salve a preferência mesmo assim para que a TUI abra direto na edição.

```bash
setupvibe edition set macos
setupvibe edition
```

Você deve ver `macos` gravado em `~/.setupvibe/edition.json`. Referência: [`edition set`](../../../platforms/macos/docs/cli.md#setupvibe-edition-set).

## 4. Executar o `init` (Command Line Tools e Homebrew)

Confira o sistema detectado e revise o plano do `init`. O `init` adota o que já existe na conta e instala Command Line Tools, Git, Zsh, `mise` em `~/.local/bin/mise`, Starship, blocos em `.zshenv` e `.zshrc`, Homebrew e Tailscale. Etapas que exigem `sudo` só executam com `--allow-elevation`; sem ela, as Command Line Tools abrem o diálogo gráfico do `xcode-select --install`.

```bash
setupvibe macos system
setupvibe macos init --dry-run
setupvibe macos init --allow-elevation
```

No `--dry-run`, confira cada passo previsto. Na aplicação em máquina real, se o diálogo das Command Line Tools abrir, conclua a instalação nele e repita `setupvibe macos init --allow-elevation`. Referência: [`system`](../../../platforms/macos/docs/cli.md#bin-system), [`init`](../../../platforms/macos/docs/cli.md#bin-init).

## 5. Escolher um perfil ou kit

Consulte o catálogo e os 12 kits disponíveis para escolher entre o perfil `essencial` e kits específicos (`base`, `laravel`, `javascript`, `python`, `go`, `rust`, `ruby`, `ai`).

```bash
setupvibe macos list --category languages
setupvibe macos bundle list
setupvibe macos bundle show python
```

Você deve ver os itens por categoria e a sequência de instalação de cada kit. Referência: [`list`](../../../platforms/macos/docs/cli.md#bin-list), [`bundle list`](../../../platforms/macos/docs/cli.md#bin-bundle-list), [`bundle show`](../../../platforms/macos/docs/cli.md#bin-bundle-show).

## 6. Rodar `auto` ou `install` com `--dry-run` primeiro

Revise o plano com `--dry-run` antes de aplicar o perfil `essencial`, um kit ou itens individuais.

```bash
setupvibe macos auto --profile essencial --dry-run
setupvibe macos auto --profile essencial
setupvibe macos install go rust --dry-run
setupvibe macos install go rust
setupvibe macos bundle install python --dry-run
```

No `--dry-run`, nenhum arquivo é gravado. Na execução real, os pacotes entram via Homebrew ou `mise` conforme o catálogo da edição. Referência: [`auto`](../../../platforms/macos/docs/cli.md#bin-auto), [`install`](../../../platforms/macos/docs/cli.md#bin-install), [`bundle install`](../../../platforms/macos/docs/cli.md#bin-bundle-install).

### Preparar chaves SSH para acessar VPS (opcional)

Para acessar servidores preparados com a edição Remote, gere e autorize uma chave Ed25519:

```bash
setupvibe macos ssh key create --name vps-dev
setupvibe macos ssh copy-id dev@vps --key ~/.ssh/vps-dev.pub
setupvibe macos ssh test dev@vps --key ~/.ssh/vps-dev.pub
```

Referência: [`ssh key create`](../../../platforms/macos/docs/cli.md#bin-ssh-key-create), [`ssh copy-id`](../../../platforms/macos/docs/cli.md#bin-ssh-copy-id), [`ssh test`](../../../platforms/macos/docs/cli.md#bin-ssh-test).

## 7. Abrir a TUI

Abra a interface interativa para gerenciar inventário, Doctor, logs, Tailscale e recursos do Mac.

```bash
setupvibe macos tui
setupvibe macos tui --tab inventory
```

Você deve ver a tela Início com os cartões de módulos e a barra de teclas (`?` para ajuda e `q` para sair). Referência: [`tui`](../../../platforms/macos/docs/cli.md#bin-tui), [telas e teclas](../../../platforms/macos/docs/tui.md).

## 8. Rodar o `doctor`

Verifique executáveis, Homebrew, `mise`, shell e estado do Tailscale.

```bash
setupvibe macos doctor
setupvibe macos check
```

Você deve ver o resumo das verificações. Quando houver reparo automático disponível, rode `setupvibe macos doctor --fix --allow-elevation`. Referência: [`doctor`](../../../platforms/macos/docs/cli.md#bin-doctor), [`check`](../../../platforms/macos/docs/cli.md#bin-check).

## 9. Abrir um shell novo e conferir o `PATH`

Aplique os blocos do shell se ainda não tiver rodado `auto`, abra uma nova janela do Terminal e confirme que `~/.local/bin`, o Homebrew (`/opt/homebrew/bin` no Apple Silicon ou `/usr/local/bin` no Intel) e os shims do `mise` estão no `PATH`.

```bash
setupvibe macos shell apply --dry-run
setupvibe macos shell apply
echo "$PATH"
which setupvibe brew mise
```

Você deve ver os três binários resolvendo nos caminhos esperados. Referência: [`shell apply`](../../../platforms/macos/docs/cli.md#bin-shell-apply), [Shell e PATH](../../conceitos/shell-e-path.md).

Voltar para [Edição macOS](README.md) ou para a [documentação principal](../../README.md).
