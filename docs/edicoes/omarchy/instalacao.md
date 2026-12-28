# Instalação da edição Omarchy

Este passo a passo adiciona o SetupVibe a uma estação Omarchy sobre Arch Linux x64, mantendo as configurações originais da distribuição. Cada passo traz o comando, o que conferir e o link para a [referência da Omarchy](../../../omarchy/docs/README.md).

## 1. Conferir os requisitos

Garanta que a estação atende aos requisitos:

- Omarchy sobre Arch Linux x64 (`/usr/share/omarchy` presente). Arch puro sem Omarchy usa a [edição Linux](../linux/instalacao.md).
- Conta comum com permissão de `sudo` (a edição recusa `root`).
- Para criar VMs Debian no QEMU: virtualização habilitada no firmware e acesso a `/dev/kvm`.

Consulte os requisitos completos na [visão geral da Omarchy](../../../omarchy/docs/README.md).

## 2. Instalar o binário e conferir a assinatura

Baixe o instalador Unix da branch `v2`, confira o plano em dry-run e instale. O script valida `SHA256SUMS` e a assinatura Sigstore (quando `cosign` está presente) e grava o binário em `~/.local/bin/setupvibe`.

```bash
curl --proto '=https' --tlsv1.2 -fL -o install.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_INSTALL_DRY_RUN=1 sh install.sh --edition omarchy
sh install.sh --edition omarchy
setupvibe --version
```

Se o shell ainda não encontrar `setupvibe`, rode `export PATH="$HOME/.local/bin:$PATH"`. Você deve ver `setupvibe <versão>`. Veja também [Instalação rápida](../../comecar/instalacao-rapida.md).

## 3. Escolher e gravar a edição

Salve `omarchy` na sua conta para omitir o prefixo nos comandos seguintes.

```bash
setupvibe edition set omarchy
setupvibe edition
```

Você deve ver `omarchy` salvo em `~/.setupvibe/edition.json`. Referência: [`edition set`](../../../omarchy/docs/cli.md#setupvibe-edition-set).

## 4. Executar o `init`

Confira o sistema detectado e revise o plano do `init`, que prepara as dependências de compilação e o `mise` isolado em `~/.setupvibe/omarchy/mise` sem alterar o `mise` do Omarchy.

```bash
setupvibe omarchy system
setupvibe omarchy init --dry-run
setupvibe omarchy init
```

Você deve ver o Omarchy reconhecido em `system` e o ambiente base pronto ao fim do `init`. Referência: [`system`](../../../omarchy/docs/cli.md#bin-system), [`init`](../../../omarchy/docs/cli.md#bin-init).

## 5. Escolher um perfil ou kit

Liste os itens e os 10 kits da Omarchy. Ferramentas já entregues pelo Omarchy aparecem como pré-instaladas em `list`.

```bash
setupvibe omarchy list
setupvibe omarchy bundle list
setupvibe omarchy bundle show laravel
```

Na Omarchy, o kit `laravel` reúne seis itens: `php-build-deps`, `php`, `composer`, `laravel-installer`, `node` e `pnpm`. Referência: [`list`](../../../omarchy/docs/cli.md#bin-list), [`bundle list`](../../../omarchy/docs/cli.md#bin-bundle-list), [`bundle show`](../../../omarchy/docs/cli.md#bin-bundle-show).

## 6. Rodar `auto` ou `install` com `--dry-run` primeiro

Revise o plano antes de aplicar. Os pacotes de sistema entram por `omarchy pkg add` e os runtimes vão para o `mise` isolado em `~/.setupvibe/omarchy/mise`.

```bash
setupvibe omarchy auto --profile essencial --dry-run
setupvibe omarchy auto --profile essencial
setupvibe omarchy install php --dry-run
setupvibe omarchy install php
setupvibe omarchy bundle install laravel --dry-run
```

### Como funciona o `mise` isolado e `omarchy.exposePhp` (próprio da Omarchy)

Por padrão (`omarchy.exposePhp = true`), `php`, `composer` e `laravel` recebem links simbólicos em `~/.local/bin` (nunca sobrescrevendo arquivos comuns já existentes), assim como os CLIs da categoria `promovaweb` e o `pnpm`. Se você quiser preservar outro PHP no `PATH`, desligue a chave antes ou depois e use o runtime isolado sob demanda:

```bash
setupvibe omarchy config set omarchy.exposePhp false
setupvibe omarchy install php
MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" mise exec php -- php --version
```

### Aplicar o pack da Promovaweb e criar VMs no QEMU (opcional)

```bash
setupvibe omarchy pack show promovaweb
setupvibe omarchy pack install promovaweb --dry-run
setupvibe omarchy qemu doctor
setupvibe omarchy qemu init --dry-run
setupvibe omarchy qemu vm create dev --memory 4G --disk 30G --dry-run
```

Referência: [`auto`](../../../omarchy/docs/cli.md#bin-auto), [`install`](../../../omarchy/docs/cli.md#bin-install), [`pack install`](../../../omarchy/docs/cli.md#bin-pack-install), [`qemu doctor`](../../../omarchy/docs/cli.md#bin-qemu-doctor), [`qemu vm create`](../../../omarchy/docs/cli.md#bin-qemu-vm-create).

## 7. Abrir a TUI

Abra a TUI para ver inventário, contas, Doctor, logs, Tailscale, recursos da máquina e a tela de VMs do QEMU.

```bash
setupvibe omarchy tui
setupvibe omarchy tui --tab qemu
```

Você deve ver a tela Início com os cartões e a barra de teclas (`?` abre a ajuda e `q` encerra). Referência: [`tui`](../../../omarchy/docs/cli.md#bin-tui), [telas e teclas](../../../omarchy/docs/tui.md).

## 8. Rodar o `doctor`

Verifique o `mise` isolado, os links em `~/.local/bin`, o bloco do `~/.bashrc`, o serviço e o Tailscale.

```bash
setupvibe omarchy doctor
setupvibe omarchy check
```

Você deve ver todas as verificações aprovadas ou alertas específicos (como `omarchy-path-<id>`) com o comando para recriar links. Referência: [`doctor`](../../../omarchy/docs/cli.md#bin-doctor), [`check`](../../../omarchy/docs/cli.md#bin-check).

## 9. Abrir um shell novo e conferir o `PATH`

Aplique o bloco do SetupVibe em `~/.bashrc` (o Tmux e o prompt do Omarchy permanecem intactos), abra um novo terminal e confira que `~/.local/bin` está à frente no `PATH`.

```bash
setupvibe omarchy shell apply --dry-run
setupvibe omarchy shell apply
echo "$PATH"
which setupvibe php composer
```

Você deve ver `~/.local/bin` no início do `PATH` e os binários resolvendo conforme `omarchy.exposePhp`. Referência: [`shell apply`](../../../omarchy/docs/cli.md#bin-shell-apply), [Shell e PATH](../../conceitos/shell-e-path.md).

Voltar para [Edição Omarchy](README.md) ou para a [documentação principal](../../README.md).
