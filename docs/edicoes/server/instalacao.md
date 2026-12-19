# Instalação da edição Server

Este passo a passo leva um servidor limpo com Ubuntu ou Debian até um host pronto para aplicações ou para integrar um cluster Docker Swarm. Cada passo traz o comando, o que conferir e o link para a [referência da Server](../../../server/docs/README.md).

## 1. Conferir os requisitos

Garanta que o servidor atende aos requisitos:

- Ubuntu 24.04+ ou Debian 12+, x64 ou arm64.
- Acesso SSH ou console do provedor como `root` (a Server é a única edição em que todos os commands aceitam `root`) ou como conta com `sudo`.
- Para Docker Swarm: portas do Swarm liberadas entre os nós da rede.

Consulte os requisitos completos na [visão geral da Server](../../../server/docs/README.md).

## 2. Instalar o binário e conferir a assinatura

Baixe o instalador da branch `v2` (`install-server.sh` ou `install.sh --edition server`), revise em dry-run e instale. O instalador confere `SHA256SUMS` e a assinatura Sigstore (quando `cosign` está presente), grava o binário em `/usr/local/bin/setupvibe` (como root) ou `~/.local/bin/setupvibe` (como conta comum) e cria o link `setupvibe-server`, que executa a edição Server sem prefixo.

```bash
curl --proto '=https' --tlsv1.2 -fL -o install-server.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install-server.sh
SETUPVIBE_INSTALL_DRY_RUN=1 sh install-server.sh
sh install-server.sh
setupvibe --version
```

Você deve ver `setupvibe <versão>` e o link `setupvibe-server` disponível no `PATH`. Veja também [Instalação rápida](../../comecar/instalacao-rapida.md).

## 3. Escolher e gravar a edição

Salve `server` na conta que vai operar o servidor (ou chame sempre `setupvibe-server`).

```bash
setupvibe edition set server
setupvibe edition
```

Você deve ver `server` salvo em `~/.setupvibe/edition.json`. Referência: [`edition set`](../../../server/docs/cli.md#setupvibe-edition-set).

## 4. Executar o `init`

Confira o sistema detectado e rode `init` em dry-run antes de aplicar. O `init` instala as dependências de compilação e o `mise`.

```bash
setupvibe server system
setupvibe server init --dry-run
setupvibe server init
```

Você deve ver Ubuntu ou Debian reconhecido em `system` e o `mise` pronto após `init`. Referência: [`system`](../../../server/docs/cli.md#bin-system), [`init`](../../../server/docs/cli.md#bin-init).

## 5. Escolher um perfil ou kit

Liste os 45 itens e os 8 kits da Server (`base`, `javascript`, `python`, `ai`, `devops`, `network`, `security`, `documents`).

```bash
setupvibe server list
setupvibe server bundle list
setupvibe server bundle show devops
```

Você deve ver os itens por categoria e a ordem de instalação de cada kit. Referência: [`list`](../../../server/docs/cli.md#bin-list), [`bundle list`](../../../server/docs/cli.md#bin-bundle-list), [`bundle show`](../../../server/docs/cli.md#bin-bundle-show).

## 6. Rodar `auto` ou `install` com `--dry-run` primeiro

Revise o plano antes de aplicar. Rodando como `root`, passe `--user` e `--ssh-key` para criar a conta de trabalho com `sudo` e continuar a configuração nela:

```bash
setupvibe server auto --profile essencial --dry-run
setupvibe server auto --profile essencial --user deploy --ssh-key ./deploy.pub
setupvibe server install node --dry-run
setupvibe server bundle install devops --dry-run
```

### Aplicar o módulo de segurança e montar Docker Swarm (próprio da Server)

O módulo de segurança configura firewall (`ufw`), `fail2ban`, atualizações automáticas, SSH só com chave e sincronização de horário. Em uma máquina com sessão gráfica, passe `--confirm-security`. Para nós Swarm, inclua `--swarm` para abrir as portas do cluster:

```bash
setupvibe server security apply --dry-run
setupvibe server security apply --timezone America/Sao_Paulo
setupvibe server security apply --swarm --dry-run
```

O Swarm já inicia como manager por padrão quando o Docker é instalado (`--manager` permanece por compatibilidade). Para revisar, aplicar e consultar o token dos workers:

```bash
setupvibe server auto --profile essencial --dry-run
setupvibe server auto --profile essencial
setupvibe server swarm token worker
```

Em cada worker, passe o token pela variável `SETUPVIBE_SWARM_TOKEN` (que não aparece na lista de processos) junto com `--advertise-addr`:

```bash
read -rs SETUPVIBE_SWARM_TOKEN && export SETUPVIBE_SWARM_TOKEN
setupvibe server auto --profile essencial --advertise-addr 10.0.0.1:2377
```

Referência: [`auto`](../../../server/docs/cli.md#bin-auto), [`install`](../../../server/docs/cli.md#bin-install), [`security apply`](../../../server/docs/cli.md#bin-security-apply), [`swarm token`](../../../server/docs/cli.md#bin-swarm-token).

## 7. Abrir a TUI

Abra a interface interativa para acompanhar inventário, contas, Doctor, logs, Tailscale e recursos do servidor.

```bash
setupvibe server tui
setupvibe server tui --tab doctor
```

Você deve ver a tela Início com os cartões de módulos e a barra de teclas (`?` para ajuda e `q` para sair). Referência: [`tui`](../../../server/docs/cli.md#bin-tui), [telas e teclas](../../../server/docs/tui.md).

## 8. Rodar o `doctor`

Verifique runtime, Docker, `mise`, segurança, serviço e Tailscale.

```bash
setupvibe server doctor
setupvibe server check
```

Você deve ver todas as verificações aprovadas ou alertas claros com o comando de correção. Referência: [`doctor`](../../../server/docs/cli.md#bin-doctor), [`check`](../../../server/docs/cli.md#bin-check).

## 9. Abrir um shell novo e conferir o `PATH`

Aplique os blocos do shell se ainda não rodou `auto`, abra uma nova sessão SSH na conta de trabalho e confirme que `/usr/local/bin`, `~/.local/bin` e os shims do `mise` estão no `PATH`.

```bash
setupvibe server shell apply --dry-run
setupvibe server shell apply
echo "$PATH"
which setupvibe mise docker
```

Você deve ver os binários resolvendo nos caminhos esperados. Referência: [`shell apply`](../../../server/docs/cli.md#bin-shell-apply), [Shell e PATH](../../conceitos/shell-e-path.md).

Voltar para [Edição Server](README.md) ou para a [documentação principal](../../README.md).
