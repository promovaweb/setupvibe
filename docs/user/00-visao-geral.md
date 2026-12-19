# Visão geral

Preparar uma máquina de desenvolvimento envolve quatro trabalhos diferentes:
instalar pacotes do sistema, escolher versões de runtime, configurar o shell e
registrar o que foi feito. Quando cada trabalho fica num script separado, o
resultado depende da última execução e da versão disponível naquele dia.

O SetupVibe 2 junta os quatro num binário com uma lista de itens por edição.
Cada lista diz o que entra e em qual versão. O binário executa a instalação e
grava o resultado para permitir a conferência das versões e a consulta ao
histórico de alterações.

## As peças

| Peça | Onde vive | O que faz |
| --- | --- | --- |
| binário | `~/.local/bin/setupvibe` ou `/usr/local/bin/setupvibe`; no Windows, `%LOCALAPPDATA%\Programs\SetupVibe` | executa os commands, abre a TUI e serve o MCP |
| listas de itens | `linux/inventory.json`, `server/inventory.json`, `omarchy/inventory.json` e o kit nativo do Windows, embutidos no binário | definem cada item, a versão fixada, as dependências, o método de instalação e a verificação |
| installers | `install.sh`, `install-server.sh` e `install.ps1` | baixam o binário do release e conferem o checksum |
| estado | `~/.setupvibe/` | guarda a seleção, o resultado das execuções, as preferências e o cofre |
| documentação embutida | dentro do binário | responde `--skill` e `docs` sem o repositório, por edição |

As listas viajam dentro do binário. Isso resolve um problema prático de
provisionamento: a máquina que executa não precisa de acesso ao repositório
para saber o que instalar. O binário e as listas têm a mesma versão, então uma
máquina preparada com `2.0.0-dev.46` instala exatamente o que aquele binário
conhece.

## A edição vem primeiro

Toda linha de comando segue a mesma gramática:

```text
setupvibe [edição] <command> [subcommand] [argumentos] [options]
```

A edição decide quatro coisas daquela execução: a árvore de commands, a lista
de itens, os módulos da TUI e as tools do MCP. Por isso o mesmo `install` faz
coisas diferentes em cada edição, e alguns commands só existem em uma delas.

| Edição | Comando | Onde roda | Lista de itens |
| --- | --- | --- | --- |
| Remote | `setupvibe remote` | Debian 12 ou 13 e Ubuntu 24.04, x64 e arm64, inclusive o Debian convidado do WSL 2 e do QEMU | a lista de desenvolvimento para Debian, Ubuntu e WSL, sem itens gráficos e sem o módulo de segurança |
| macOS | `setupvibe macos` | macOS 12 ou mais recente, Intel e Apple Silicon | a lista de desenvolvimento filtrada para o macOS |
| Windows | `setupvibe windows` | Windows cliente x64, build 22621 ou mais recente | o kit nativo: PowerShell, cliente OpenSSH, Git, Node.js LTS, TypeScript e Tailscale, mais os CLIs da Promovaweb com versão para Windows |
| WSL | `setupvibe wsl` | o mesmo Windows cliente | nenhum item instalável: administra o WSL 2 e as distros do usuário |
| Omarchy | `setupvibe omarchy` | Omarchy x64 (`/usr/share/omarchy`) | a lista própria, que preserva o que a distribuição já entrega |
| Linux | `setupvibe linux` | Linux com interface gráfica: Ubuntu, Debian, Mint, LMDE, Zorin, Arch Linux e derivados, e Bluefin, Aurora e Bazzite | a lista de desenvolvimento completa, com os itens gráficos e o módulo de segurança |
| Server | `setupvibe server` | Ubuntu e Debian | a lista de operação, com Docker Swarm e módulo de segurança |

![Escolha de edição aberta com a tecla E, com a edição Linux sugerida](../images/tui/linux-edicao.png)

A edição recusa um sistema fora do suporte com 11, `UNSUPPORTED_SYSTEM`, antes
de qualquer alteração. As edições `windows` e `wsl` também recusam o Windows
Server com 11.

### Como a edição é escolhida

Quando o comando traz a edição, vale ela. Quando não traz, o binário usa a
preferência gravada em `~/.setupvibe/edition.json`:

```bash
setupvibe edition              # mostra a edição salva
setupvibe edition set remote   # salva a Remote para esta conta
```

O `edition set` mostra em stderr o que muda, recusa com 11 a edição que não
roda no sistema e com 12 uma edição diferente da Server executada como root
fora do Windows. A troca não mexe nos itens instalados nem nas configurações
do sistema.

Sem edição no comando e sem preferência salva, o Windows usa `windows` e o
macOS usa `macos`. No Linux, o comando sai com 15, `EDITION_REQUIRED`. A TUI,
nesse caso, abre a escolha da edição e sugere `omarchy` no Omarchy, `linux`
numa sessão gráfica, `remote` em Debian ou Ubuntu sem sessão gráfica e
`server` nos outros Linux sem sessão gráfica.

## O ciclo de uso

Os seis passos seguem a ordem abaixo e podem ser repetidos sem desfazer o
trabalho anterior. Os exemplos usam a Remote; o macOS e o Omarchy têm os mesmos
commands.

1. **detectar**: `setupvibe remote system` mostra o sistema, a variação da
   máquina (local, remota ou sem interface), o suporte, os módulos da edição e o
   estado da versão.
2. **preparar**: `setupvibe remote init` confere os requisitos, prepara a conta
   de trabalho e instala as dependências de compilação e o mise.
3. **escolher**: `setupvibe remote list` mostra os itens e o estado de cada
   um. A TUI permite marcar e instalar pelo teclado.
4. **instalar**: `setupvibe remote install <itens>` instala a seleção
   explícita. `setupvibe remote auto` instala sem perguntas.
5. **conferir**: `setupvibe remote check` compara a máquina com a versão
   fixada. `setupvibe remote doctor` olha o conjunto.
6. **manter**: `setupvibe remote update` troca versões, `setupvibe remote
   upgrade` atualiza o binário e `setupvibe remote remove` tira o que você não
   quer manter.

![Início da TUI da edição Linux: cartões dos módulos com o resumo de cada um e o próximo passo](../images/tui/linux-inicio.png)

No Windows, o ciclo usa os commands do kit nativo (`init`, `list`, `install`,
`auto`, `check` e `doctor`), e o WSL usa `doctor`, `init` e `distro`. O
capítulo [Windows e WSL](09-windows-e-wsl.md) mostra os dois.

Nada nesse ciclo depende de um serviço do SetupVibe estar no ar. O binário
consulta a versão nova uma vez e avisa. A instalação e a conferência são
locais, com downloads dos fornecedores de cada ferramenta.

Se você quiser acompanhar a máquina pelo navegador, nas edições Remote, Linux,
Omarchy e Server o mesmo binário roda como serviço, com interface web, API
HTTP, MCP por HTTP e sete dias de estatísticas. O serviço é opcional, e o
capítulo [Serviço, web, API e MCP por HTTP](12-servico-web-api-e-mcp.md)
mostra como subir e proteger esse acesso.

## Versões fixadas

Cada item carrega uma política de versão. Uma linguagem instalada pelo mise
fica na versão exata (`php@8.6.0`, `node@24.22.3`), uma CLI que se atualiza
sozinha fica com versão mínima e um pacote do sistema segue a distribuição. O
`check` aplica a mesma política na conferência. Já o `update` troca só o item
cuja versão fixada mudou entre o binário que você tem e o novo.

O SetupVibe cuida das ferramentas da máquina, preservando o controle de
dependências do projeto pelo `composer.lock`, pelo `package-lock.json` e pelo
`mise.toml` local. Veja os detalhes em [Canais e versões](../conceitos/canais-e-versoes.md) e [mise](../conceitos/mise.md).

## Catálogo da Promovaweb

Além da lista de cada edição, o binário carrega um catálogo fixado por versão:

- **CLIs oficiais** na categoria `promovaweb`, cada um com versão exata do npm.
  `setupvibe remote list --category promovaweb` mostra os disponíveis e
  `setupvibe remote install clickupfy` instala um deles. No Windows, entram só
  os CLIs que têm versão para Windows.
- **Skills de agente**, presas a um commit e a um SHA-256, instaladas por agente
  (`codex`, `claude-code`, `opencode`, `antigravity-cli`) e por escopo
  (`project` ou `user`) com `setupvibe <edição> skill install`. O capítulo
  [Manutenção](06-manutencao.md) mostra o caminho.

O catálogo existe nas edições Remote, macOS, Windows e Omarchy.

## O que o binário guarda

Quatro arquivos explicam quase todo comportamento que surpreende numa primeira
sessão:

- `edition.json` guarda a edição escolhida pela conta atual.
- `config.json` guarda a edição, o sistema detectado, o registro do `init`, a
  identidade do Git e o canal de release como registro da preparação da
  máquina. No macOS e no Windows, o campo `nativeHost` guarda o resultado da
  última conferência do kit.
- `selection.json` guarda os itens escolhidos, a versão instalada e o status do
  último `check`, usados por `list`, `check` e `update`.
- `settings.json` guarda as preferências que você altera pelos comandos de
  configuração, em texto claro e com keys em notação de ponto.

A edição WSL guarda o próprio estado em `~/.setupvibe/editions/wsl/`, e as
operações de WSL e QEMU guardam travas e recibos em
`~/.setupvibe/virtualization/`.

O [apêndice de configuração](../../linux/docs/configuration.md) e a página
[Configuração](../conceitos/configuracao.md) listam os arquivos, os comandos
que escrevem neles e o tratamento das mudanças de formato.

## Conhecimentos necessários

Para usar este guia, você precisa saber usar terminal, `sudo`, variáveis de
ambiente e Git. No Windows, também PowerShell. Não precisa saber Bun, mise,
WSL, QEMU, Docker Swarm nem Model Context Protocol: o guia mostra o que o
produto faz com cada um e onde está a documentação oficial quando o assunto
passa do escopo.

A especificação interna e o código de `shared/` estão documentados no
repositório e em `V2.md`.

## Próximo passo

O capítulo [Instalação e primeiro uso](01-instalacao-e-primeiro-uso.md) instala
o binário, prepara a máquina com `init` e instala o primeiro conjunto de itens.
