# TUI

Abra `setupvibe` num terminal interativo do Mac, como o Terminal, o iTerm2 ou o Ghostty. No primeiro uso sem edição salva, o menu de edições sugere macOS; escolha com as setas e pressione `Enter` para salvar. Nas próximas aberturas, a edição salva aparece no cabeçalho. `E` ou um clique na edição troca a preferência.

A interface abre com `{{bin}}` sem argumentos ou com `{{bin}} tui`. Ela exige stdin e stdout num TTY; fora disso, o processo sai com `NO_TTY` (8).

## Início e módulos

A TUI não tem abas. Ela abre no **Início** (`overview`), uma grade com um cartão por módulo. Os números seguem a ordem dos módulos.

| Número e módulo | Id | O que o cartão resume |
| --- | --- | --- |
| 1 Inventário | `inventory` | barra de progresso, itens por status e uma barra por categoria |
| 2 Usuários | `user` | a conta da sessão e as pendências da checklist |
| 3 Doctor | `doctor` | problemas, avisos, estado do `init` e os primeiros achados |
| 4 Logs | `logs` | última execução, eventos com falha e a faixa das últimas execuções |
| 5 Tailscale | `tailscale` | estado, IP, tailnet e as máquinas online, atualizados a cada 15 segundos |
| 6 Máquina | `machine` | CPU, RAM, disco, carga e histórico de CPU, atualizados a cada 2 segundos |
| 7 Sobre | `about` | versão, edição, estado da atualização, itens desatualizados, sistema e idioma |

Acima dos cartões fica o **próximo passo** recomendado: migrar o SetupVibe 1, concluir o `init`, corrigir itens com falha, atualizar versões ou instalar o que falta. Um clique nele abre o módulo onde o passo se resolve.

![Início da TUI da edição macOS: cartões dos módulos com o resumo de cada um e o próximo passo](../../../docs/images/tui/macos-inicio.png)

**Cabeçalho.** A faixa do topo traz o selo `▲ SetupVibe`, a versão, onde você está (`Início` ou `› módulo`), o sistema detectado (`macOS` com a versão), o seletor `PT · EN`, o botão de tema e um relógio.

Dentro de um módulo, o topo mostra **← Voltar**, o ícone, o nome e o que o módulo mostra. O botão, o selo, `Esc` ou `Backspace` voltam ao Início.

**Rodapé.** A barra inferior mostra as teclas do módulo e, depois de um `│`, as globais. Quando a largura não comporta todas, as do fim saem, mas `?` e `q` ficam sempre. Cada tecla da barra também é um botão.

**Ícones.** Módulos, painéis e estados usam ícones da Nerd Font. Num terminal sem essa fonte, desligue com `config set tui.icons false` ou `SETUPVIBE_ICONS=0`.

**Idioma.** O seletor `PT · EN` ou a tecla `L` troca o idioma e grava `tui.language`. Com `SETUPVIBE_LANG` definida, ela fixa o idioma nas próximas execuções.

**Mouse.** Com `tui.mouse` ligado (padrão), clique num cartão, numa categoria, num item, no marcador `◻`, numa máquina da tailnet, numa execução ou num botão. A roda rola as listas. No Terminal do macOS, segure `Option` (ou `Fn` no iTerm2, conforme a configuração) ao arrastar para selecionar texto. O teclado continua completo.

A TUI abre no Início, no módulo de `tui.initialTab` ou no de `--tab`: `overview`, `inventory`, `user`, `doctor`, `logs`, `tailscale`, `machine` ou `about`. `wsl` e `qemu` são aceitos em `tui.initialTab`, mas abrem o Início no macOS. Em menos de 110 colunas ou 32 linhas, o Inventário estreita as colunas e as listas rolam.

## Teclas globais

| Tecla | Ação |
| --- | --- |
| `←` `↑` `↓` `→`, `h` `j` `k` `l` | no Início, move entre os cartões |
| `Enter`, `espaço` | no Início, abre o cartão selecionado |
| `u` | no Início, relê o estado local e atualiza os cartões |
| `1` a `7` | abre o módulo de mesmo número, de qualquer lugar |
| `esc`, `Backspace` | volta ao Início; no Início, `esc` sai |
| `L` | troca o idioma (PT · EN) |
| `T` | troca entre as paletas `night`, `day` e `terminal` |
| `E` | abre o menu de edições: `↑` `↓` escolhem, `Enter` salva e `esc` fecha |
| `?` | mostra ou esconde a ajuda de teclas |
| `q`, `Ctrl+C` | sai |

![Escolha de edição aberta com a tecla E, com a edição macOS sugerida](../../../docs/images/tui/macos-edicao.png)

Com a ajuda aberta, só `?`, `esc`, `Backspace` e `q` agem.

![Ajuda aberta no Início da edição macOS, com as teclas globais](../../../docs/images/tui/macos-inicio-ajuda.png)

## Teclas por módulo

| Módulo | Tecla | Ação |
| --- | --- | --- |
| Inventário | `c` | leva o foco ao painel de categorias |
| Inventário | `f` | leva o foco ao painel de ferramentas |
| Inventário | `Tab` | alterna o foco entre categorias e ferramentas |
| Inventário | `j` `k`, `↓` `↑` | move no painel com foco |
| Inventário | `h` `l`, `[` `]`, `←` `→` | troca de categoria |
| Inventário | `space` | marca ou desmarca o item |
| Inventário | `a` | marca todos os itens visíveis que podem ser instalados ou corrigidos; de novo, desmarca |
| Inventário | `s` | alterna o filtro entre todos, para instalar, instalados e com problema |
| Inventário | `e` | mostra ou esconde a legenda dos status no lugar da lista: símbolo, palavra, o que cada status quer dizer e o que fazer; `j` `k` rolam a legenda |
| Inventário | `Enter` | abre a tela de detalhes do item selecionado no lugar da lista, com status explicado, versões, método, site e ações permitidas; `j` `k` rolam e `Esc` ou `Backspace` voltam à lista no mesmo item |
| Inventário | `i` | instala os itens marcados, ou o item atual |
| Inventário | `r` | remove os itens marcados, ou o item atual |
| Inventário | `U` | atualiza os itens marcados, ou o item atual, com `update <ids>`; a primeira tecla monta o plano com `--dry-run` e a segunda executa |
| Usuários | `n`, `s`, `↑`, `↓`, `u` | só no Linux: criar conta, conceder sudo, escolher a conta e atualizar. No macOS o módulo não tem teclas próprias |
| Doctor | `f` | pede confirmação; o segundo `f` roda `{{bin}} doctor --fix --allow-elevation --json` |
| Doctor | `u` | refaz a checagem |
| Logs | `j` `k`, `↓` `↑` | troca a execução mostrada à direita |
| Tailscale | `j` `k`, `↓` `↑` | escolhe a máquina da tailnet |
| Tailscale | `n` | roda o teste de rede (`netcheck`) |
| Tailscale | `u` | recarrega o estado do cliente local |
| Máquina | `u` | recarrega a leitura do sistema |
| Sobre | nenhuma | módulo de leitura |

![Ajuda do Inventário da edição macOS, com as teclas da tela](../../../docs/images/tui/macos-ajuda.png)

No Inventário, a primeira tecla `i` ou `r` monta o plano com `--dry-run` e mostra os passos; a segunda executa. Qualquer outra tecla cancela o plano. As ações rodam o CLI em outro processo.

![Plano de instalação na edição macOS: passos do --dry-run antes de confirmar](../../../docs/images/tui/macos-plano.png)

![Instalação em andamento na edição macOS, com o medidor e os passos do log](../../../docs/images/tui/macos-progresso.png)

![Resultado da instalação na edição macOS, concluída](../../../docs/images/tui/macos-resultado.png)

## Dentro de cada módulo

**Inventário.** Categorias à esquerda, com contagem `instalados/total`; ferramentas à direita, com marcador, nome, status, descrição e versão fixada. O painel de detalhes mostra nome, id, versão fixada e instalada, método (Homebrew, mise, instalador oficial, Git ou arquivo), status e site, ou o caminho da outra cópia quando a ferramenta veio de outro gerenciador. Durante `i` ou `r`, o painel vira o progresso, com `✓`, `✗` e `↷` por passo.

A barra do módulo diz o que é o Inventário: o que a SetupVibe instala nesta
máquina, com versões fixadas. `e` troca a lista de ferramentas pela legenda dos
status, com os cinco status sempre explicados (instalado, desatualizado, falhou,
disponível e outro gerenciador) e gráfico, do sistema, do init e indisponível
quando a categoria tem itens com eles, cada um com a contagem. O detalhe
acrescenta o que quer dizer o status do item e uma frase simples do método de
instalação (mise, pacote do sistema, instalador oficial e os demais). Uma lista
vazia diz por que está vazia e que `s` troca o filtro. O detalhe mostra só os
botões das ações que o status permite e o botão **Enter Detalhes**, e **Marcar visíveis** e **Filtro**, ao
lado das contagens, fazem com o mouse o que `a` e `s` fazem. Pressionar `Enter`
(ou clicar em **Enter Detalhes**) abre o detalhe completo do item no lugar da
lista, com status e método explicados, versões, site, outra cópia e as ações
permitidas; `Esc` ou `Backspace` voltam à lista no mesmo item.

![Inventário da edição macOS: categorias à esquerda, ferramentas e detalhes do item](../../../docs/images/tui/macos-inventario-categorias.png)

![Inventário da edição macOS com um item marcado para instalar](../../../docs/images/tui/macos-inventario.png)

![Inventário da edição macOS com o filtro de status em para instalar](../../../docs/images/tui/macos-inventario-filtro.png)

![Categoria Shell do Inventário da edição macOS](../../../docs/images/tui/macos-shell.png)

**Usuários.** No macOS, o módulo mostra o painel da conta de trabalho (a conta da sessão) e a checklist: sudo, sudo sem senha, modo 700 de `~/.setupvibe` e de `~/.ssh`, `~/.local/bin` no `PATH`, `init` concluído e o estado dos aliases dos agentes. A criação de contas e a concessão de sudo existem só no Linux; no Mac, use Ajustes do Sistema.

![Usuários na edição macOS: contas Linux e checklist do usuário de trabalho](../../../docs/images/tui/macos-usuarios.png)

![Ficha da conta ana na edição macOS: grupos, sudo e senha](../../../docs/images/tui/macos-ficha.png)

![Diálogo Criar usuário na edição macOS](../../../docs/images/tui/macos-criar-usuario.png)

**Doctor.** Os achados comuns, os mesmos da edição Linux, agrupados em problemas, avisos e itens aprovados, com o comando que resolve cada um. A tecla `f` pede confirmação, porque os reparos podem usar sudo: a primeira mostra o aviso, a segunda roda o `doctor --fix --allow-elevation` nativo do macOS e qualquer outra tecla cancela. A lista da tela pode diferir das unidades do `{{bin}} doctor` no CLI, que confere Command Line Tools, Homebrew e a sessão do Tailscale.

![Doctor na edição macOS: problemas, avisos e o comando que corrige cada um](../../../docs/images/tui/macos-doctor.png)

**Logs.** As execuções em `~/.setupvibe/logs`, da mais nova para a mais antiga, com tempo, status, item, ação e a mensagem de cada falha.

![Logs na edição macOS: execuções e eventos da selecionada](../../../docs/images/tui/macos-logs.png)

**Tailscale.** Esta máquina (estado, nome, DNS, IPs, tailnet, versão, expiração da chave, exit node, tags e rotas), serviços publicados, avisos de saúde, o teste de rede com `n` e as máquinas da tailnet com conexão direta ou por relay. Tudo vem do CLI local do app Tailscale, sem a API.

![Tailscale na edição macOS: estado da tailnet e máquinas online](../../../docs/images/tui/macos-tailscale.png)

**Máquina.** Sistema, CPU total e histórico, carga, RAM, discos com uso e espaço livre e os processos que mais usam CPU, lidos com `ps -Ao` no macOS. Leituras que dependem de `/proc` no Linux (swap, rede e disco por segundo, temperatura) ficam vazias no Mac.

![Máquina na edição macOS: CPU, memória, discos e rede ao vivo](../../../docs/images/tui/macos-maquina.png)

**Sobre.** Binário, projeto, licença, créditos e os padrões que o binário segue (OpenCLI, MCP, exit codes fixos).

![Sobre na edição macOS: versão, executável e créditos](../../../docs/images/tui/macos-sobre.png)

## Tema

As paletas são `night` (padrão), `day` e `terminal`, que usa as cores ANSI do terminal. `T` ou o botão do cabeçalho trocam e gravam `tui.theme`.

## Limites

O desenho foi testado com terminal simulado. Fonte, cores, seleção de texto com mouse e o comportamento das teclas `Option` e `Fn` variam entre Terminal, iTerm2 e Ghostty e só se confirmam num Mac real.
