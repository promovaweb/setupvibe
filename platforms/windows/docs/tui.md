# TUI

A interface de terminal abre com `{{bin}}` sem argumentos ou com
`{{bin}} tui`, no Windows Terminal ou noutro terminal que o PowerShell
alcance. Ela exige stdin e stdout num terminal; fora disso o processo encerra
com exit code 8.

No primeiro uso, sem edição salva, o binário no Windows usa a edição
`windows`. A edição aparece no cabeçalho; pressione `E` ou clique nela para
mudar a preferência.

## Início e módulos

A TUI não tem abas. Ela abre no **Início** (`overview`), uma grade com um
cartão por módulo. Os números seguem a ordem dos módulos, não a posição na
grade. No Windows, o oitavo módulo é o **WSL**.

| Número e módulo | `--tab` | O que o cartão resume |
| --- | --- | --- |
| 1 Inventário | `inventory` | barra de progresso, itens por estado e uma barra por categoria do kit |
| 2 Usuários | `user` | usuário, edição, sistema e pendências da checklist |
| 3 Doctor | `doctor` | problemas, avisos, estado do `init` e os primeiros achados |
| 4 Logs | `logs` | última execução, eventos com falha e as execuções anteriores |
| 5 Tailscale | `tailscale` | estado, IP, tailnet e as máquinas online, a cada 15 segundos |
| 6 Sistema | `machine` | CPU, RAM, disco, rede por segundo e histórico de CPU, a cada 2 segundos |
| 7 Sobre | `about` | versão, edição, estado da atualização, sistema e idioma |
| 8 WSL | `wsl` | host, distros ativas e paradas e até cinco nomes, a cada 15 segundos |

O cartão WSL fica na primeira linha da grade. Acima dos cartões, o **próximo
passo** recomendado: migrar o SetupVibe 1, concluir o `init`, corrigir itens
com falha ou instalar itens. Um clique abre o módulo onde o passo se
resolve.

![Início da TUI da edição Windows: cartões dos módulos com o resumo de cada um e o próximo passo](../../../docs/images/tui/windows-inicio.png)

**Cabeçalho.** Uma faixa com o selo `▲ SetupVibe`, a versão, onde você está
(`Início` ou `› módulo`), o sistema detectado, o seletor `PT · EN`, o botão de
tema e um relógio. Dentro de um módulo, o topo mostra **← Voltar**, o ícone, o
nome e o que o módulo mostra.

**Rodapé.** A barra mostra primeiro as teclas do módulo e, depois de um `│`, as
globais. Quando a largura não comporta todas, as do fim saem, mas `?` e `q`
ficam sempre. Cada tecla da barra também é um botão.

**Ícones.** Módulos, painéis e estados usam ícones da Nerd Font. O SetupVibe
não instala fontes no Windows: sem uma Nerd Font no perfil do terminal,
desligue com `{{bin}} config set tui.icons false` ou `SETUPVIBE_ICONS=0`.

**Idioma.** Português por padrão. O seletor `PT · EN` ou a tecla `L` troca
para inglês e volta; a escolha fica em `tui.language`. `SETUPVIBE_LANG` fixa o
idioma nas próximas execuções.

**Mouse.** Com `tui.mouse` ligado (padrão), clique num cartão, num item, numa
distro, numa máquina da tailnet ou num botão. A roda rola as listas. Para
selecionar texto, segure `Shift` ao arrastar.

A TUI abre no Início, no módulo de `tui.initialTab` ou no de `--tab`. Os
valores aceitos por `--tab` estão na tabela acima, além de `overview`.

## Teclas globais

| Tecla | Ação |
| --- | --- |
| `←` `↑` `↓` `→`, `h` `j` `k` `l` | no Início, move entre os cartões |
| `enter`, `espaço` | no Início, abre o cartão selecionado |
| `1` a `8` | abre o módulo de mesmo número, de qualquer lugar |
| `esc`, `Backspace` | volta ao Início; no Início, `esc` sai |
| `L` | troca o idioma (PT · EN) |
| `T` | alterna o modo de brilho (`night`, `day` e `terminal`) sem alterar `tui.palette` |
| `P` | abre o seletor dos 21 temas de cor em truecolor e grava em `tui.palette` (independente de `T`) |
| `E` | abre o menu de edições: `↑` `↓` escolhem, `enter` salva e `esc` fecha |
| `M` | abre a tela Migração enquanto a migração do SetupVibe 1 é possível; fora disso, não faz nada |
| `?` | mostra ou esconde a ajuda de teclas |
| `q`, `Ctrl+C` | sai |

![Escolha de edição aberta com a tecla E, com a edição Windows sugerida](../../../docs/images/tui/windows-edicao.png)

![Ajuda aberta no Início da edição Windows, com as teclas globais](../../../docs/images/tui/windows-inicio-ajuda.png)

## Teclas por módulo

| Módulo | Tecla | Ação |
| --- | --- | --- |
| Início | `←` `↑` `↓` `→` | move entre os cartões |
| Início | `enter` | abre o cartão |
| Início | `u` | relê o estado local e atualiza os cartões |
| Inventário | `c` | leva o foco ao painel de categorias |
| Inventário | `f` | leva o foco ao painel de ferramentas |
| Inventário | `j` `k` | move no painel com foco |
| Inventário | `space` | marca ou desmarca o item (nunca marca `revios`) |
| Inventário | `a` | marca todos os itens visíveis, exceto `revios`; de novo, desmarca |
| Inventário | `s` | alterna o filtro entre todos, para instalar, instalados e problemas |
| Inventário | `e` | mostra ou esconde a legenda dos status no lugar da lista: símbolo, palavra, o que cada status quer dizer e o que fazer; `j` `k` rolam a legenda |
| Inventário | `Enter` | abre a tela de detalhes do item selecionado no lugar da lista, com status explicado, versões, método, site e ações permitidas; `j` `k` rolam e `Esc` ou `Backspace` voltam à lista no mesmo item |
| Inventário | `i` | instala os itens marcados, ou o atual; no item `revios`, abre a caixa de aviso e confirmação |
| Inventário | `r` | pede a remoção, que o Windows recusa com 11 |
| Inventário | `U` | pede a atualização dos itens marcados (`update <ids>`), que o catálogo Windows ainda não oferece |
| Usuários | nenhuma no Windows | o módulo é de leitura neste host |
| Doctor | `f` | pede confirmação; o segundo `f` roda `doctor --fix --allow-elevation` |
| Doctor | `u` | refaz a checagem |
| Logs | `j` `k` | troca a execução mostrada |
| Tailscale | `Tab`, `j` `k`, `↓` `↑`, `n`, `u` | troca a visão (Esta máquina, Máquinas e Diagnóstico), escolhe a máquina, roda o `netcheck` e relê o estado |
| Tailscale | `n` | roda o `netcheck` |
| Tailscale | `u` | recarrega o estado do cliente |
| Sistema | `[` `]` | alterna a seção (Visão geral, CPU e load, Memória, Disco, Rede, Containers) |
| Sistema | `p` | alterna o período do histórico (24 h, 48 h, 72 h, Semana) |
| Sistema | `u` | recarrega a leitura |
| Sobre | `U` | atualiza o binário pelo `SEMVER` da branch `v2` (plano `--dry-run`, confirmação `s`, progresso e resultado) |
| Sobre | `u` | refaz a verificação de versão pelo arquivo `SEMVER` |
| WSL | `Tab` | alterna o foco entre a lista de distros e as ações |
| WSL | `Enter` | abre as ações da distro ou a ação escolhida |
| WSL | `u` | relê a lista de distros |
| WSL | `/` | filtra as distros pelo nome |
| WSL | `↑` `↓` | escolhe a distro ou a ação |
| WSL | `PgUp` `PgDn` | rola o painel de detalhes |
| WSL | `s` | no plano, confirma a ação |
| WSL | `Esc` | no plano, num campo ou no filtro, cancela |

![Ajuda do Inventário da edição Windows, com as teclas da tela](../../../docs/images/tui/windows-ajuda.png)

Na barra do módulo Usuários, as teclas `n`, `s`, `↑`, `↓` e `u` só aparecem
quando o host é Linux; no Windows a barra de Usuários fica vazia.

No Inventário, a primeira tecla `i` monta o plano com `--dry-run` e mostra os
passos, com o aviso de que a confirmação libera as etapas de administrador. A
segunda tecla `i` é a confirmação e roda o `install` com `--allow-elevation`,
então Git, Node.js, Tailscale e o OpenSSH podem abrir o UAC. Qualquer outra
tecla cancela o plano.

![Plano de instalação na edição Windows: passos do --dry-run antes de confirmar](../../../docs/images/tui/windows-plano.png)

![Instalação em andamento na edição Windows, com o medidor e os passos do log](../../../docs/images/tui/windows-progresso.png)

![Resultado da instalação na edição Windows, concluída](../../../docs/images/tui/windows-resultado.png)

## Dentro de cada módulo

**Início.** Os oito cartões e o próximo passo. `u` relê o estado gravado.

**Inventário.** À esquerda, as categorias `system`, `languages`, `network` e
`promovaweb`, com a contagem de instalados; à direita, os itens do kit e os
CLIs, com marcador, nome, estado e versão fixada. O painel de detalhes mostra
ID, descrição, versão, método (WinGet, Chocolatey, capability ou npm), estado
e o caminho encontrado. Durante `i`, o mesmo painel mostra o progresso com os
passos concluídos e o tempo.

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

![Inventário da edição Windows: categorias à esquerda, ferramentas e detalhes do item](../../../docs/images/tui/windows-inventario-categorias.png)

![Inventário da edição Windows com um item marcado para instalar](../../../docs/images/tui/windows-inventario.png)

![Inventário da edição Windows com o filtro de status em para instalar](../../../docs/images/tui/windows-inventario-filtro.png)

**ReviOS no Inventário.** O item opcional `revios` aparece na categoria
`system`, sem caixa de marcação: `space` e `a` ("marcar tudo") nunca o
selecionam, e ele não entra nas contagens do kit. O estado mostrado é
`aplicado` (quando os sinais documentados do ReviOS estão no Registro do
Windows), `baixado` (quando o AME Wizard e o Playbook conferidos estão em
`~/.setupvibe/downloads/revios`) ou `não sei` (sem sinal nem download
conferido); ele nunca aparece como `instalado`.

Com o cursor em `revios` e nenhum outro item marcado, `i` abre a caixa
**ReviOS · leia antes de continuar** com os cinco avisos em linguagem simples
(muda o Windows inteiro, o SetupVibe não desfaz, faça backup completo antes, o
ReviOS é de outra equipe em [revi.cc](https://revi.cc/) e o SetupVibe só
baixa, confere o SHA-256 e abre o AME Wizard) e dois campos:

- **Digite REVIOS para continuar:** exige exatamente `REVIOS` em maiúsculas.
  Outro texto mantém a caixa aberta com o motivo e nada é baixado.
- **Arquivo .apbx baixado do site oficial (opcional):** caminho de um Playbook
  `.apbx` baixado por você no site oficial quando a release no GitHub não traz
  o arquivo direto; o SetupVibe copia o arquivo e confere o SHA-256 dele contra
  a release oficial.

Na caixa, `Enter` confirma quando o texto é `REVIOS`, `Tab` alterna entre os
dois campos e `Esc` (ou `Ctrl+C`) cancela sem baixar nada. Se houver outros
itens marcados, a TUI pede para desmarcá-los antes. Se o estado já for
`aplicado`, `i` avisa que o ReviOS já está aplicado sem abrir nada. Ao
confirmar, a TUI baixa, confere o SHA-256 e abre o AME Wizard (se o Windows
pedir permissão de administrador, o Explorer abre o mesmo arquivo conferido e
mostra o pedido), informando o caminho do Playbook conferido. Se faltar hash
conferível, se o hash divergir ou se faltar o arquivo `.apbx`, nada é aberto e
os endereços oficiais ficam no painel inferior. A prova desse fluxo num
Windows 11 real ainda não foi feita.

**Usuários.** Um painel com usuário, edição, sistema e variante, e a
**Checklist** com permissões, pastas e estado do SetupVibe. Criar contas e
conceder sudo existe só nos hosts Linux.

![Usuários na edição Windows: contas Linux e checklist do usuário de trabalho](../../../docs/images/tui/windows-usuarios.png)

![Ficha da conta ana na edição Windows: grupos, sudo e senha](../../../docs/images/tui/windows-ficha.png)

![Diálogo Criar usuário na edição Windows](../../../docs/images/tui/windows-criar-usuario.png)

**Doctor.** Os achados lidos do estado gravado (`init`, itens da seleção e
sobras do SetupVibe 1), os mesmos da tool `health` do MCP, agrupados em
problemas, avisos e itens aprovados. As sondagens das unidades do kit ficam com
`{{bin}} doctor` no PowerShell. `f` pede confirmação, porque os reparos podem
pedir administrador: a primeira tecla mostra o aviso, a segunda roda
`{{bin}} doctor --fix --allow-elevation` e qualquer outra tecla cancela.

![Doctor na edição Windows: problemas, avisos e o comando que corrige cada um](../../../docs/images/tui/windows-doctor.png)

**Logs.** As execuções em `~/.setupvibe/logs`, da mais nova para a mais
antiga, e os eventos de cada uma, com tempo, estado, item e ação.

![Logs na edição Windows: execuções e eventos da selecionada](../../../docs/images/tui/windows-logs.png)

**Tailscale.** Esta máquina, serviços publicados, avisos de saúde, teste de
rede com `n` e as máquinas da tailnet com o tipo de conexão. Tudo vem do
cliente local.

![Tailscale na edição Windows: estado da tailnet e máquinas online](../../../docs/images/tui/windows-tailscale.png)

**Sistema.** Ao vivo: sistema, CPU com histórico, RAM, rede por interface,
discos e os processos que mais usam CPU.

![Máquina na edição Windows: CPU, memória, discos e rede ao vivo](../../../docs/images/tui/windows-maquina.png)

**Sobre.** Binário, projeto, licença, créditos e os padrões que o binário
segue.

![Sobre na edição Windows: versão, executável e créditos](../../../docs/images/tui/windows-sobre.png)

**WSL.** Descrito na seção seguinte.

## Distros do WSL

Abra o cartão 8 ou rode `{{bin}} tui --tab wsl`. O módulo lê as distros do
host pelo `wsl.exe`, através da edição `wsl`.

![Tela WSL da edição Windows: lista à esquerda e detalhes da instância selecionada](../../../docs/images/tui/windows-wsl.png)

A linha de estado mostra o host (`Windows · WSL 2`). Abaixo, dois painéis com
o título dentro da borda. À esquerda, **Distros**: nome em negrito e estado
com símbolo, cor e palavra (`● ativa`, `○ parada`). À direita, **Detalhes** da
distro escolhida. Sem distro registrada, o painel sugere abrir as ações com
`Tab` para instalar ou adotar o Debian, ou importar uma distro exportada.

![Tela WSL da edição Windows sem instâncias](../../../docs/images/tui/windows-wsl-vazio.png)

![Tela WSL da edição Windows filtrada por nome](../../../docs/images/tui/windows-wsl-filtro.png)

`Tab` ou `Enter` abre as **Ações**. Com uma distro escolhida: estado, iniciar,
parar, abrir o shell, provisionar (pede o usuário), exportar (pede o arquivo)
e remover (pede confirmação). Sempre disponíveis: diagnosticar o host, `init`,
ver as imagens disponíveis, instalar (Debian por padrão) e importar (pede
nome, arquivo e pasta). As leituras rodam na hora. As ações que mudam o host
pedem os campos e mostram o **plano**: os passos do `--dry-run`, ou o comando
que roda quando a ação não tem prévia. `s` confirma; `Esc` cancela sem
executar. Ao terminar, o resultado com `✓` ou `✗` e a lista é relida.

![Ações da instância parada na tela WSL da edição Windows](../../../docs/images/tui/windows-wsl-acoes.png)

![Plano do --dry-run de uma ação na tela WSL da edição Windows, antes de confirmar](../../../docs/images/tui/windows-wsl-plano.png)

![Confirmação da remoção na tela WSL da edição Windows, com o aviso e --confirm](../../../docs/images/tui/windows-wsl-confirmacao.png)

![Ação em andamento na tela WSL da edição Windows](../../../docs/images/tui/windows-wsl-progresso.png)

![Resultado da ação na tela WSL da edição Windows](../../../docs/images/tui/windows-wsl-resultado.png)

As ações rodam `setupvibe wsl distro <ação>` em outro processo. O WSL real só
se confirma num Windows 11 real.

![Tela WSL da edição Windows com permissão insuficiente](../../../docs/images/tui/windows-wsl-erro.png)

![Ajuda da tela WSL da edição Windows](../../../docs/images/tui/windows-wsl-ajuda.png)

## Migração

A tela **Migração** move uma máquina preparada pelo SetupVibe 1 para o SetupVibe 2. Ela existe só enquanto a migração é possível: a edição tem o command `{{bin}} migrate`, o SetupVibe 1 foi encontrado e `config.json` ainda não tem `migratedFromV1`. Nesse caso, a tecla `M` abre a tela de qualquer lugar, a barra do Início mostra `M ● Migração`, a ajuda lista a tecla e a faixa de próximo passo do Início diz `SetupVibe 1 encontrado. Aperte M para abrir a tela Migração.`; um clique nela também abre a tela. Fora disso, `M` não faz nada. A tela fica fora da numeração, então `1` a `9` não mudam.

A tela tem três painéis:

| Painel | O que mostra |
| --- | --- |
| Encontrado | a edição do SetupVibe 1 e a do SetupVibe 2 que assume, os rastros encontrados e as linhas suas que vão para `~/.zshrc.local` e `~/.tmux.conf.local`, com segredos como `****` |
| O que muda | a cópia de segurança de cada arquivo, os arquivos `.local` que guardam suas linhas, o atalho `ssh_copy_id` e as duplicatas do SetupVibe 1 que `--remove-legacy` remove |
| Plano | os passos de `{{bin}} migrate --dry-run` para a escolha atual; durante e depois da execução, os eventos do log |

| Tecla | Ação |
| --- | --- |
| `j` `k` | move entre as duplicatas |
| `espaço` | marca ou desmarca a duplicata para remover |
| `m` | relê o plano da escolha e pede confirmação; `m` de novo roda `{{bin}} migrate`, com `--remove-legacy` quando há duplicata marcada |
| `u` | relê o que o SetupVibe 1 deixou e o plano |

A execução é o command registrado, em outro processo. A linha de estado mostra o progresso pelo log (`2 de 4`) e o resultado: `✓ Migração concluída` com o nome do log, ou `✗ Migração falhou` com o código de saída e o log. Quando o command pede sudo (código 13), a tela mostra o comando para rodar num terminal. Depois de uma migração concluída, a tela some da navegação sem reiniciar a TUI, o próximo passo do Início muda e a execução aparece em Logs. Relida com `u` depois da migração, a tela diz `Nada a migrar` e o motivo. A web tem a mesma tela em `/migrate`, com o item **Migração** logo abaixo do Painel.

![Tela Migração da edição Windows: o que o SetupVibe 1 deixou, o que muda e o plano](../../../docs/images/tui/windows-migracao.png)

![Tela Migração da edição Windows depois da execução, com o log da migração](../../../docs/images/tui/windows-migracao-resultado.png)

## Tema

A TUI separa **modo de brilho** (`tui.theme`: `night` padrão, `day` ou `terminal`,
que usa as cores ANSI do terminal) de **tema de cores** (`tui.palette`, padrão
`marinho`). A tecla `T` ou o botão do cabeçalho alternam o modo e gravam em
`tui.theme`; `P` abre o seletor dos 21 temas em truecolor e grava em
`tui.palette`. No modo `terminal`, a escolha continua sendo salva e `T`
alterna para escuro ou claro truecolor.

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

## Testar sem terminal

```powershell
{{bin}} tui --tab wsl
{{bin}} config set tui.initialTab wsl
{{bin}} config set tui.icons false
```

Sem terminal, `{{bin}} tui` sai com 8. Para conferir o estado sem a TUI, use
`{{bin}} doctor --json` e `{{bin}} list --json`.
