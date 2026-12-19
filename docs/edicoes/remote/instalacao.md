# Instalação da edição Remote

Este passo a passo leva uma VPS ou VM limpa com Debian ou Ubuntu sem tela até um ambiente de desenvolvimento pronto por SSH. Cada passo mostra o comando, o que conferir e o link para a [referência da Remote](../../../remote/docs/README.md).

## 1. Conferir os requisitos

Garanta que a máquina atende aos pré-requisitos antes de baixar o binário:

- Debian 12+ ou Ubuntu 24.04+, x64 ou arm64, sem sessão gráfica (pode ser VPS, convidado Debian no WSL 2 ou VM no QEMU).
- Acesso SSH ou console do provedor como `root` (para criar a conta de trabalho) ou como a própria conta comum com sudo.
- `curl` e `ca-certificates` instalados. Em imagens mínimas, instale os dois pelo APT.

```bash
apt-get update && apt-get install -y curl ca-certificates
```

Você deve ver os pacotes instalados sem erro de certificado ou rede. Consulte os requisitos completos na [visão geral da Remote](../../../remote/docs/README.md).

## 2. Instalar o binário e conferir a assinatura

Baixe o instalador Unix da branch `v2`, rode primeiro em dry-run para revisar URL, destino e checksums, e depois instale. O instalador confere o hash em `SHA256SUMS` e, quando `cosign` está presente, verifica a assinatura keyless Sigstore (`SHA256SUMS.sigstore.json`).

```bash
curl --proto '=https' --tlsv1.2 -fL -o install.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_INSTALL_DRY_RUN=1 sh install.sh --edition remote
sh install.sh --edition remote
setupvibe --version
```

Como root, o binário vai para `/usr/local/bin/setupvibe`; como conta comum, vai para `~/.local/bin/setupvibe`. Você deve ver `setupvibe <versão>` na saída de `--version`. Veja também [Instalação rápida](../../comecar/instalacao-rapida.md).

## 3. Escolher e gravar a edição

Salve `remote` na conta de trabalho (se começou como root, faça este passo depois de entrar na conta criada no passo 4). Com a edição salva em `~/.setupvibe/edition.json`, você pode omitir o prefixo `remote`.

```bash
setupvibe edition set remote
setupvibe edition
```

Você deve ver `remote` gravado como edição padrão. Referência: [`edition set`](../../../remote/docs/cli.md#edition-set).

## 4. Executar o `init` e criar a conta de trabalho com SSH

Confira o sistema detectado e rode `remote init`. Como root, informe `--user` para criar a conta de trabalho com sudo e `--ssh-key` para autorizar a sua chave pública SSH. Em automação sem TTY, passe a senha por `--password-stdin` ou use `--nopasswd`.

```bash
setupvibe remote system
setupvibe remote init --user dev --ssh-key ./dev.pub --dry-run
setupvibe remote init --user dev --ssh-key ./dev.pub
```

Você deve ver o plano no `--dry-run` e, na aplicação, a conta criada com a chave autorizada em `~/.ssh/authorized_keys`, as dependências de compilação e o `mise` instalados. Depois do `init`, entre por SSH na conta `dev` para os próximos passos. Referência: [`system`](../../../remote/docs/cli.md#system), [`init`](../../../remote/docs/cli.md#init).

## 5. Escolher um perfil ou kit

Liste os itens e kits disponíveis para decidir se prefere começar pelo perfil `essencial` (base completa para desenvolvimento remoto) ou montar por kits como `base`, `laravel`, `javascript`, `python` ou `ai`.

```bash
setupvibe remote list
setupvibe remote bundle list
setupvibe remote bundle show laravel
```

Você deve ver a tabela de itens por categoria e a ordem exata dos itens de cada kit. Referência: [`list`](../../../remote/docs/cli.md#list), [`bundle list`](../../../remote/docs/cli.md#bundle-list), [`bundle show`](../../../remote/docs/cli.md#bundle-show).

## 6. Rodar `auto` ou `install` com `--dry-run` primeiro

Sempre revise o plano com `--dry-run` antes de gravar alterações. Você pode aplicar o perfil `essencial`, um kit com `bundle install` ou itens específicos com `install`.

```bash
setupvibe remote auto --profile essencial --dry-run
setupvibe remote auto --profile essencial
setupvibe remote install node php --dry-run
setupvibe remote install node php
setupvibe remote bundle install laravel --dry-run
```

No `--dry-run`, o SetupVibe imprime cada passo que executaria sem alterar o sistema. Na execução real, grava as ferramentas, aplica os blocos de shell e valida as versões instaladas. Referência: [`auto`](../../../remote/docs/cli.md#auto), [`install`](../../../remote/docs/cli.md#install), [`bundle install`](../../../remote/docs/cli.md#bundle-install).

### Conectar ao Tailscale (próprio da Remote)

Em uma VPS, conecte a máquina à sua tailnet em um terminal SSH com TTY para acessar portas locais com segurança sem expor serviços diretamente à internet:

```bash
setupvibe remote tailscale status
setupvibe remote tailscale login
setupvibe remote tailscale serve add --port 3000 --path /app --dry-run
```

Você deve ver o estado da tailnet e, após aprovar o nó, o IP Tailscale atribuído à máquina. Referência: [`tailscale status`](../../../remote/docs/cli.md#tailscale-status), [`tailscale login`](../../../remote/docs/cli.md#tailscale-login), [`tailscale serve add`](../../../remote/docs/cli.md#tailscale-serve-add).

## 7. Abrir a TUI

Abra a interface interativa de terminal para acompanhar o inventário, contas, Tailscale, Doctor, logs e recursos da máquina.

```bash
setupvibe remote tui
setupvibe remote tui --tab inventory
```

Você deve ver a tela Início com os cartões dos módulos e a barra de teclas no rodapé (`?` abre a ajuda e `q` encerra). Referência: [`tui`](../../../remote/docs/cli.md#tui), [telas e teclas](../../../remote/docs/tui.md).

## 8. Rodar o `doctor`

Verifique o runtime, as ferramentas instaladas, os blocos de shell, o `mise` e o estado do Tailscale.

```bash
setupvibe remote doctor
setupvibe remote check
```

Você deve ver todas as verificações aprovadas ou avisos claros com o comando de correção. Em máquina real, `doctor` também confere a conectividade da tailnet. Referência: [`doctor`](../../../remote/docs/cli.md#doctor), [`check`](../../../remote/docs/cli.md#check).

## 9. Abrir um shell novo e conferir o `PATH`

Aplique os blocos de shell se ainda não tiver rodado `auto`, abra uma nova sessão SSH (ou `exec $SHELL -l`) e confirme que `~/.local/bin` e os shims do `mise` aparecem no `PATH`.

```bash
setupvibe remote shell apply --dry-run
setupvibe remote shell apply
echo "$PATH"
which setupvibe mise node
```

Você deve ver `~/.local/bin` e `~/.local/share/mise/shims` no `PATH` e os binários resolvendo dentro dos caminhos gerenciados pelo SetupVibe. Referência: [`shell apply`](../../../remote/docs/cli.md#shell-apply), [Shell e PATH](../../conceitos/shell-e-path.md).

Voltar para [Edição Remote](README.md) ou para a [documentação principal](../../README.md).
