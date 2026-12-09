# TUI

A interface de terminal da edição WSL abre com `{{bin}}` sem argumentos ou com `{{bin}} tui`, num terminal interativo como o Windows Terminal. Fora de um TTY, o processo encerra com exit code 8. Fora de um Windows cliente x64, encerra com 11.

```powershell
{{bin}}   # abre a TUI no Início
{{bin}} tui --tab wsl   # abre direto no módulo WSL
{{bin}} config set tui.initialTab wsl   # o módulo WSL passa a ser o inicial
```

## Início e módulos

A TUI abre no **Início** (`overview`), um bento grid com um cartão por módulo. Os números seguem a ordem dos módulos, não a posição no grid.

| Número e módulo | Id | O que o cartão resume |
| --- | --- | --- |
| 1 Logs | `logs` | a última execução e os eventos com falha |
| 2 Tailscale | `tailscale` | estado, IP, tailnet e as máquinas online do cliente do Windows |
| 3 Máquina | `machine` | CPU, RAM e processos do host |
| 4 Sobre | `about` | versão, edição, atualização, sistema e idioma |
| 5 WSL | `wsl` | distros registradas, quantas estão ativas e até cinco nomes; fica na primeira linha, ao lado da Máquina, com o dobro da largura |

A WSL não tem os módulos Inventário, Usuários e Doctor das outras edições: o host não tem `install` nem `remove`, as contas ficam dentro da distro e o diagnóstico do WSL está no módulo WSL. A primeira linha do grid traz Máquina e WSL; a segunda, Tailscale, Logs e Sobre. A faixa de próximo passo aponta para o módulo WSL.

Sem distro registrada, o cartão do WSL mostra `○ Nenhuma distro. Abra para instalar o Debian.`

![Início da TUI da edição WSL: cartões dos módulos com o resumo de cada um e o próximo passo](../../../docs/images/tui/wsl-inicio.png)

**Cabeçalho.** A primeira linha mostra o selo `▲ SetupVibe`, a versão, a edição `[wsl]`, onde você está, o seletor `PT · EN`, o botão de tema e um relógio. Dentro de um módulo, o topo mostra **← Voltar**, o nome do módulo e o que ele mostra.

**Rodapé.** A barra inferior mostra as teclas do módulo e, depois de um `│`, as globais. Quando a largura não comporta todas, `?` e `q` ficam sempre. Cada tecla da barra também é um botão.

**Ícones, idioma, temas e mouse.** Os ícones usam a Nerd Font; num terminal sem ela, use `{{bin}} config set tui.icons false` ou `SETUPVIBE_ICONS=0`. A tecla `L` troca o idioma e grava `tui.language`; `SETUPVIBE_LANG` fixa o idioma. `T` alterna o modo de brilho (`night` padrão, `day` ou `terminal` em ANSI) e grava `tui.theme`; `P` abre o seletor dos 21 temas de cor em truecolor e grava `tui.palette`, de forma independente. Com `tui.mouse` ligado, um clique num cartão abre o módulo e a roda rola as listas.

Os 21 temas, na ordem do seletor:

| Id | Nome | Ideia |
| --- | --- | --- |
| `marinho` | Marinho | Padrão. Marinho profundo, chumbo e limão. |
| `petroleo` | Petróleo | O tema atual, mantido para quem já usa. |
| `marca` | SetupVibe | As cores oficiais da pasta brand/. |
| `monocromo` | Monocromo | Alto contraste, sem cor de destaque. |
| `ambar` | Âmbar | Monitor de fósforo âmbar, quente. |
| `fosforo` | Fósforo | Terminal clássico de fósforo verde. |
| `floresta` | Floresta | Verde-mata com areia. |
| `oceano` | Oceano | Azul-petróleo profundo com coral. |
| `ameixa` | Ameixa | Ameixa escura com rosa. |
| `vinho` | Vinho | Bordô com dourado. |
| `cobre` | Cobre | Carvão quente com cobre. |
| `promovaweb` | Promovaweb | Cores oficiais da marca Promovaweb, petróleo profundo e turquesa. |
| `tokyonight` | Tokyo Night | A paleta clássica da TUI do SetupVibe, em modo escuro e Tokyo Day. |
| `indigo` | Índigo | Ardósia anil com índigo elétrico. |
| `ametista` | Ametista | Pedra escura com violeta mineral. |
| `carmim` | Carmim | Obsidiana escura com vermelho carmim. |
| `brasa` | Brasa | Carvão de forja com laranja vivo. |
| `farol` | Farol | Basalto escuro com amarelo sinalização. |
| `fucsia` | Fúcsia | Noite fria com magenta vibrante. |
| `jade` | Jade | Ardósia verde com pedra jade. |
| `linho` | Linho | Papel creme quente com oliva e barra lateral clara, feito para o claro. |

## Teclas globais

| Tecla | Ação |
| --- | --- |
| `←` `↑` `↓` `→`, `h` `j` `k` `l` | no Início, move entre os cartões |
| `enter` | no Início, abre o cartão selecionado |
| `u` | no Início, relê o estado e atualiza os cartões |
| `1` a `5` | abre o módulo de mesmo número, de qualquer lugar |
| `esc` | volta ao Início; não age no Início |
| `E` | abre o menu de edições |
| `L` | troca o idioma (PT · EN) |
| `T` | alterna o modo de brilho (`night`, `day` e `terminal`) sem alterar `tui.palette` |
| `P` | abre o seletor dos 21 temas de cor em truecolor e grava em `tui.palette` (independente de `T`) |
| `?` | mostra ou esconde a ajuda de teclas |
| `q` | sai |

![Escolha de edição aberta com a tecla E, com a edição WSL sugerida](../../../docs/images/tui/wsl-edicao.png)

Com a ajuda aberta, só `?`, `esc` e `q` agem. Enquanto uma ação do WSL roda, só as teclas globais agem.

![Ajuda aberta no Início da edição WSL, com as teclas globais](../../../docs/images/tui/wsl-inicio-ajuda.png)

## Teclas por módulo

| Módulo | Tecla | Ação |
| --- | --- | --- |
| Logs | `j` `k` | troca a execução mostrada |
| Tailscale | `Tab`, `j` `k`, `↓` `↑`, `n`, `u` | troca a visão (Esta máquina, Máquinas e Diagnóstico), escolhe a máquina, roda o `netcheck` e relê o estado |
| Tailscale | `n` | roda o teste de rede (`netcheck`) |
| Tailscale | `u` | recarrega o estado do cliente local |
| Máquina | `[` `]` | alterna a seção (Visão geral, CPU e load, Memória, Disco, Rede, Contêineres) |
| Máquina | `p` | alterna o período do histórico (24 h, 48 h, 72 h, Semana) |
| Máquina | `u` | recarrega a leitura do sistema |
| Sobre | `U` | atualiza o binário pelo `SEMVER` da branch `v2` (plano `--dry-run`, confirmação `s`, progresso e resultado) |
| Sobre | `u` | refaz a verificação de versão pelo arquivo `SEMVER` |
| WSL | `Tab` | alterna o foco entre as distros e as ações |
| WSL | `Enter` | abre as ações da distro ou a ação escolhida |
| WSL | `u` | relê as distros |
| WSL | `/` | filtra as distros pelo nome |
| WSL | `↑` `↓`, `j` `k` | escolhe a distro ou a ação |
| WSL | `PgUp` `PgDn` | rola o painel de detalhes |
| WSL | `Enter`, `Esc` | num campo ou no filtro, continua ou cancela |
| WSL | `s` | no plano, confirma e executa |
| WSL | `Esc`, `n`, `Backspace` | no plano, cancela |
| WSL | `Enter`, `u`, `Esc` | no resultado, volta à lista |

## O módulo WSL

O módulo mostra as distros WSL 2 deste usuário do Windows: estado, ações e preparo da Remote. À esquerda fica a lista das distros, com o estado `ativa` ou `parada`; à direita, o painel de detalhes da escolhida: instância, estado, distro, versão do WSL, usuário padrão e rede, e, para o host, virtualização, hipervisor, WSL instalado, pronto e reinício pendente. Sem distro, a lista mostra `○ Nenhuma distro registrada.` e a dica `Tab abre as ações: instale ou adote o Debian, ou importe uma distro exportada.`

![Tela WSL da edição WSL: lista à esquerda e detalhes da instância selecionada](../../../docs/images/tui/wsl-wsl.png)

![Tela WSL da edição WSL sem instâncias](../../../docs/images/tui/wsl-wsl-vazio.png)

![Tela WSL da edição WSL filtrada por nome](../../../docs/images/tui/wsl-wsl-filtro.png)

`Tab` leva às ações. As ações de uma distro são:

| Ação | Command equivalente | Pede |
| --- | --- | --- |
| Ver estado | `{{bin}} distro status <nome>` | nada |
| Iniciar | `{{bin}} distro start <nome>` | nada |
| Parar | `{{bin}} distro stop <nome>` | nada |
| Abrir shell | `{{bin}} distro shell <nome>` | nada; entrega o terminal ao WSL |
| Preparar a Remote | `{{bin}} distro provision <nome> --user <login>` | o login |
| Exportar distro | `{{bin}} distro export <nome> <arquivo>` | o arquivo |
| Remover distro | `{{bin}} distro remove <nome> --confirm <nome>` | a confirmação, com aviso de perda de dados |

![Ações da instância parada na tela WSL da edição WSL](../../../docs/images/tui/wsl-wsl-acoes.png)

![Confirmação da remoção na tela WSL da edição WSL, com o aviso e --confirm](../../../docs/images/tui/wsl-wsl-confirmacao.png)

As ações do host são:

| Ação | Command equivalente | Pede |
| --- | --- | --- |
| Diagnosticar host | `{{bin}} doctor` | nada |
| Preparar host | `{{bin}} init` | nada; avisa que define o WSL 2 como padrão e instala ou adota o Debian |
| Listar imagens online | `{{bin}} distro list --available` | nada |
| Instalar ou adotar Debian | `{{bin}} distro install <nome>` | o nome, com `Debian` como padrão |
| Importar distro | `{{bin}} distro import <nome> <arquivo> --dir <pasta>` | o nome, o arquivo e a pasta |

Toda ação que muda o host mostra antes o plano com a linha do CLI equivalente. `s` confirma; `Esc`, `n` ou `Backspace` cancelam. O resultado mostra o envelope do command; `Enter`, `u` ou `Esc` voltam à lista. As ações rodam o próprio CLI em outro processo, com as mesmas recusas e exit codes descritos em [cli.md](cli.md).

![Plano do --dry-run de uma ação na tela WSL da edição WSL, antes de confirmar](../../../docs/images/tui/wsl-wsl-plano.png)

![Ação em andamento na tela WSL da edição WSL](../../../docs/images/tui/wsl-wsl-progresso.png)

![Resultado da ação na tela WSL da edição WSL](../../../docs/images/tui/wsl-wsl-resultado.png)

![Tela WSL da edição WSL com permissão insuficiente](../../../docs/images/tui/wsl-wsl-erro.png)

![Ajuda da tela WSL da edição WSL](../../../docs/images/tui/wsl-wsl-ajuda.png)

## Os outros módulos na WSL

**Logs.** As execuções em `~/.setupvibe/logs`, como as do `mcp install`. Sem execução, a tela diz que os planos do SetupVibe neste host, como o `mcp install`, gravam o registro ali.

![Logs na edição WSL: execuções e eventos da selecionada](../../../docs/images/tui/wsl-logs.png)

**Tailscale.** O cliente do Tailscale para Windows, quando instalado, sem a API.

![Tailscale na edição WSL: estado da tailnet e máquinas online](../../../docs/images/tui/wsl-tailscale.png)

**Máquina.** CPU, RAM e processos do host. Discos, swap e taxas de rede dependem de `/proc` e `df` e ficam vazios no Windows.

![Máquina na edição WSL: CPU, memória, discos e rede ao vivo](../../../docs/images/tui/wsl-maquina.png)

**Sobre.** Binário, projeto, licença e créditos.

![Sobre na edição WSL: versão, executável e créditos](../../../docs/images/tui/wsl-sobre.png)

## Limites

O comportamento da TUI no Windows Terminal, com mouse, ícones e redimensionamento, só a máquina real confirma: os testes do SetupVibe desenham os quadros sem um console do Windows.
