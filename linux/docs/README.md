# Documentação do {{title}}

O `{{bin}}` instala e mantém um ambiente de desenvolvimento com versões fixadas
num Linux com sessão gráfica: Ubuntu 24.04 ou mais novo, Debian 12 ou mais
novo, LMDE 6 ou mais novo, Linux Mint 22 ou mais novo e Zorin OS 18 ou mais
novo, além do Arch Linux e dos derivados com pacman (CachyOS, EndeavourOS,
Manjaro, BigLinux, Garuda). Ubuntu e Debian rodam em x64 e arm64; LMDE, Mint,
Zorin e a família Arch, em x64. O LMDE usa os repositórios do Debian em que se
baseia. Na família Arch, os pacotes vêm do pacman (sem AUR): o plano mostra
`pacman -Syu` antes da confirmação, porque o Arch não aceita atualização
parcial, e o item sem pacote oficial aparece indisponível com o motivo. Para o
Calibre, o SetupVibe grava wrappers gerenciados em `~/.local/bin` que chamam o
Python do sistema (`/usr/bin/python3`), evitando conflito com o Python do mise
sem sobrescrever arquivos da pessoa, e remove só esses wrappers ao desinstalar
o item. As outras edições recusam a família Arch e indicam `setupvibe linux`. Nas imagens
Universal Blue (Bluefin, Aurora, Bazzite, em x64), o sistema é imutável: o
SetupVibe nunca usa `rpm-ostree install`, instala pelo Homebrew que a imagem
já traz e pelo mise, e trata como já instalados o zsh, o Tailscale, o OpenSSH
e o Docker das imagens DX (nas outras, `ujust devmode`). O Calibre vem do
Flathub, e ufw, fail2ban e unattended-upgrades ficam indisponíveis com o
motivo. As outras edições também recusam essas imagens. A lista oficial do que
ele instala é o inventário embutido no binário.

A edição recusa com `UNSUPPORTED_SYSTEM` (11) o que não é desse grupo e
indica a edição certa: no Mac, use `setupvibe macos`; no Windows,
`setupvibe windows`; na Omarchy, `setupvibe omarchy`; dentro do WSL,
`setupvibe remote` na distribuição. Num Debian ou Ubuntu sem interface
gráfica, a edição sugerida é a `remote`; nos outros Linux sem interface, a
`server`.

`{{bin}}` é um executável único com três modos de uso:

| Modo | Como entrar | Para quem |
| --- | --- | --- |
| TUI | `setupvibe` sem argumentos em um terminal interativo | pessoas |
| CLI | `{{bin}} <command> [options]`, com saída em texto ou `--json` | pessoas, scripts e agentes |
| MCP | `{{bin}} mcp`, servidor Model Context Protocol via stdio | agentes de IA |

Os três modos compartilham a mesma identidade, a mesma configuração
(`~/.setupvibe/settings.json`), o mesmo cofre de credenciais
(`~/.setupvibe/credentials.json`, cifrado) e a mesma tabela de exit codes.
Execute `setupvibe <edition> <command>` para escolher a edição naquela
execução. Sem o prefixo, o CLI usa a edição salva e a informa em stderr.
Sem edição explícita ou salva, os comandos da edição saem com código 15
(`EDITION_REQUIRED`). No Windows e no macOS, sem edição salva, o comando usa a edição nativa (`windows` ou `macos`). Rode `setupvibe edition set <edition>` para gravar a
escolha. Na TUI, use `E` para abrir o menu de edições.

## Instalação automática

`{{bin}} auto` instala tudo sem perguntar nada, para máquinas sem interface,
provisionamento e agentes. As respostas vêm de opções, de variáveis
`SETUPVIBE_*` ou de um arquivo `--config`. Sem `--profile`, entra todo o
inventário compatível com o sistema; itens gráficos ficam de fora em máquina
sem interface.

```bash
{{bin}} auto --dry-run          # mostra o plano sem alterar nada
{{bin}} auto --profile essencial
```

O resultado completo fica em `~/.setupvibe/last-run.json`. Os códigos de
saída estão em [exit-codes.md](exit-codes.md).

## Itens do inventário

Depois do `init`, `{{bin}} list` mostra cada item e o status dele neste
sistema, `{{bin}} install <itens>` instala itens e as dependências,
`{{bin}} remove <itens> --yes` remove o que foi instalado no espaço do
usuário e `{{bin}} update` atualiza os itens cuja versão fixada mudou.
`{{bin}} install --external <ferramenta>` instala pelo mise um app fora do
inventário, com versão fixada.

## Ambiente do terminal

`{{bin}} auto` configura o shell, o prompt e o tmux. As alterações em
`~/.zshrc` e em `~/.tmux.conf` ficam entre os
marcadores `# >>> setupvibe >>>` e `# <<< setupvibe <<<`, com cópia de
segurança antes da primeira mudança. Personalizações vão em `~/.zshrc.local`,
`~/.bashrc.local` e `~/.tmux.conf.local`. `{{bin}} shell apply` refaz a
configuração e `{{bin}} shell remove` tira os blocos.

## Manutenção

- `{{bin}} doctor --fix` confere o sistema, o init, os itens e restos do
  SetupVibe 1, e aplica as correções seguras.
- `{{bin}} upgrade` troca o binário pela versão nova, conferida pelo SHA256SUMS.
- `{{bin}} config export arquivo.json` e `{{bin}} config import arquivo.json`
  repetem a seleção em outra máquina.
- `{{bin}} report` gera o relatório para anexar em issue, sem segredos.
- `{{bin}} ssh copy-id usuario@servidor` autoriza a sua chave SSH num servidor.
- `{{bin}} mcp install` registra o servidor MCP no Claude Code, no Codex e no OpenCode; `{{bin}} mcp --list` mostra as tools.
- `{{bin}} skill -- add dono/repo` usa o skills CLI da Vercel.
- `{{bin}} self uninstall --yes` remove o SetupVibe e mantém backups e dados
  do Portainer.
- `{{bin}} docs` mostra esta documentação, como `--skill`.

## Mapa

- [cli.md](cli.md): commands, opções globais, convenções de saída e a referência gerada do registry.
- [tui.md](tui.md): Início, módulos, teclas por módulo, tema e como criar um módulo.
- [mcp.md](mcp.md): tools, resources e prompt, com entrada, saída, efeitos, recusas e exemplos, e a configuração nos clientes.
- [configuration.md](configuration.md): settings.json, arquivos de estado, credentials.json, master key e variáveis de ambiente.
- [exit-codes.md](exit-codes.md): tabela de exit codes, os codes de cada command e como tratá-los.
- [troubleshooting.md](troubleshooting.md): sintoma, causa, comando e exit code das falhas que o binário trata.
- [migration.md](migration.md): guia de quem vem do SetupVibe 1, com o que o `migrate` converte e o que ele pergunta.

## Documentação embutida

O binário embute `README.md`, `cli.md`, `tui.md`, `mcp.md`, `configuration.md`,
`exit-codes.md`, `troubleshooting.md` e `migration.md`, nas duas línguas. Um agente lê essa referência sem acesso ao
repositório:

```bash
{{bin}} --skill          # tudo
{{bin}} --skill cli      # só a seção do CLI, com a referência gerada
{{bin}} --skill mcp --json
```

O `{{bin}} --skill` e o `{{bin}} docs` aceitam `cli`, `tui`, `mcp`, `config`,
`exit-codes`, `troubleshooting`, `migration`, `inventory` e `reference`. O tópico
`inventory` é gerado do inventário embutido, com os perfis e uma tabela por
categoria. O tópico `reference` contém somente a referência gerada do registry,
com commands, options e exit codes.

## Idioma

O código, os nomes de commands, options, keys de configuração, campos do
`--json` e as mensagens do binário são em inglês. Esta documentação existe em
português do Brasil e em inglês, com os termos técnicos preservados em inglês.
`SETUPVIBE_LANG`, ou `--lang` no `{{bin}} docs`, escolhem a versão embutida.

## Vindo do SetupVibe 1

Numa máquina preparada pelo SetupVibe 1, `{{bin}} system` e `{{bin}} doctor`
mostram o que ele deixou. `{{bin}} migrate --dry-run` mostra o plano e o
[migration.md](migration.md) explica cada passo: o `.zshrc` e o `.tmux.conf`
antigos vão para `~/.setupvibe/backups/`, as linhas que você acrescentou passam
para `~/.zshrc.local` e `~/.tmux.conf.local`, o `ssh_copy_id` continua
funcionando como atalho de `{{bin}} ssh copy-id` e as duplicidades (Go em
`~/.local/go`, rbenv, `~/.npm-global`, NodeSource) só saem quando você confirma
cada uma. O `auto` também converte o `.zshrc` e o `.tmux.conf` antes de
escrever os blocos novos, então nada é carregado em dobro.

[Referência de comandos](../../docs/comandos.md) · [Guia da edição Linux](../../docs/edicoes/linux/README.md)
