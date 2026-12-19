# Documentação do {{title}}

O `{{bin}}` prepara e mantém um ambiente de desenvolvimento headless em Debian
e Ubuntu: VPS, máquina sem tela e Debian convidado no WSL 2 ou no QEMU. Ele
instala a base do sistema, cria ou adota a conta de trabalho, configura SSH,
Zsh, mise e Starship e deixa você escolher os runtimes do inventário, com
versões fixadas no binário.

O mesmo executável tem três modos:

| Modo | Como entrar | Para quem |
| --- | --- | --- |
| TUI | `setupvibe` sem argumentos em um terminal interativo | pessoas |
| CLI | `{{bin}} <command> [options]`, com texto ou `--json` | pessoas, scripts e agentes |
| MCP | `{{bin}} mcp`, servidor Model Context Protocol via stdio | agentes |

Os três compartilham a configuração (`~/.setupvibe/settings.json`), o cofre
cifrado (`~/.setupvibe/credentials.json`) e a tabela de exit codes. O prefixo
`remote` escolhe a edição naquela execução. Sem prefixo, o CLI usa a edição
salva e a informa em stderr; sem edição explícita ou salva, os comandos saem
com código 15 (`EDITION_REQUIRED`). Grave a escolha com
`setupvibe edition set remote`. Na TUI, use `E`.

## Primeira instalação

Na VPS, entre por SSH ou pelo console do provedor. O binário vai para
`~/.local/bin/setupvibe` como usuário comum e para `/usr/local/bin/setupvibe`
como root.

```bash
curl --proto '=https' --tlsv1.2 -fL -o install-setupvibe.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_INSTALL_DRY_RUN=1 sh install-setupvibe.sh
sh install-setupvibe.sh
setupvibe --version
```

Em imagem mínima, instale `ca-certificates` e `curl` pelo APT antes do
download. Se o comando não estiver no PATH, use o caminho impresso ou
`export PATH="$HOME/.local/bin:$PATH"`.

## Preparar a máquina

O `init` exige Debian ou Ubuntu sem sessão gráfica, inclusive Debian convidado
no WSL 2 ou no QEMU. Root indica a conta de trabalho com `--user`; um usuário
comum só prepara a própria conta. Comece pelo plano:

```bash
{{bin}} init --user dev --ssh-key ./dev.pub --dry-run
{{bin}} init --user dev --ssh-key ./dev.pub
```

O segundo comando pede a senha da conta nova no terminal, sem eco. Em
automação, use `--password-stdin`; para conta nova só com chave e sudo sem
senha, use `--nopasswd`. Ao repetir, UID, senha e chaves são preservados.

## Conferir e conectar

```bash
{{bin}} doctor --json
{{bin}} tailscale status
{{bin}} tailscale login
```

O `doctor` confere Git, Zsh, mise, Starship e Tailscale no PATH de uma sessão
SSH sem shell de login e distingue daemon parado, pareamento pendente e
dispositivo aguardando aprovação. O `login` mostra URL e QR no terminal. Depois
do pareamento, publique um serviço local com
`{{bin}} tailscale serve add --port 3000 --path /app`.

## Escolher o stack

```bash
{{bin}} list
{{bin}} install node php --dry-run
{{bin}} install node php
{{bin}} check
```

`install` resolve dependências, instala pelo método do inventário e confere o
binário no PATH do usuário alvo. `check` compara com a versão fixada. Composer,
Laravel, Python e uv, Ruby e Bundler, Go, Rust, Bun e pnpm são seleções
independentes. Para provisionamento sem perguntas, use `{{bin}} auto` com
`--dry-run` e depois com `--profile`.

## Manutenção

```bash
{{bin}} doctor --fix
{{bin}} upgrade --check
{{bin}} upgrade
{{bin}} config export /tmp/selecao.json
{{bin}} report --output ./setupvibe-report.md
```

`upgrade` troca o binário pela versão do canal, conferida pelo SHA256SUMS e,
quando o cosign está instalado, pela assinatura. `config export` e
`config import` repetem a seleção em outra máquina. `report` gera um Markdown
sem segredos para anexar em uma issue.

## Mapa

- [cli.md](cli.md): a sequência de comandos da Remote, do `init` ao diagnóstico.
- [tui.md](tui.md): Início, módulos, teclas e o login do Tailscale com QR.
- [mcp.md](mcp.md): servidor stdio, configuração nos clientes e ferramentas.
- [configuration.md](configuration.md): arquivos de estado, preferências, credenciais e variáveis.
- [exit-codes.md](exit-codes.md): a tabela de códigos e como tratar cada classe.
- [troubleshooting.md](troubleshooting.md): sintoma, causa e comando das falhas comuns.
- [migration.md](migration.md): o que o `migrate` converte de uma máquina antiga.

## Documentação embutida

```bash
{{bin}} --skill
{{bin}} --skill cli
{{bin}} --skill reference
{{bin}} docs inventory
```

`--skill` e `docs` aceitam `cli`, `tui`, `mcp`, `config`, `exit-codes`,
`troubleshooting`, `migration`, `inventory` e `reference`. `reference` traz a
árvore resumida de commands, options e exit codes; `inventory` traz os perfis
e os itens por categoria. `SETUPVIBE_LANG` ou `--lang` escolhem a língua.
Nomes de commands, options, keys e campos do `--json` são em inglês.

[Referência de comandos](../../docs/comandos.md) · [Guia da edição Remote](../../docs/edicoes/remote/README.md)
