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
| 3 Sistema | `machine` | CPU, RAM e processos do host |
| 4 Sobre | `about` | versão, edição, atualização, sistema e idioma |
| 5 WSL | `wsl` | distros registradas, quantas estão ativas e até cinco nomes; fica na primeira linha, ao lado da Máquina, com o dobro da largura |
| 6 Ansible | `ansible` | quantos projetos estão registrados e o estado da chave de cada um, com os que têm problema primeiro |

A WSL não tem os módulos Inventário, Usuários e Doctor das outras edições: o host não tem `install` nem `remove`, as contas ficam dentro da distro e o diagnóstico do WSL está no módulo WSL. A primeira linha do grid traz Máquina, WSL e Ansible; a segunda, Tailscale, Logs e Sobre. A faixa de próximo passo aponta para o módulo WSL.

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
| `1` a `6` | abre o módulo de mesmo número, de qualquer lugar |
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
| Sistema | `[` `]` | alterna a seção (Visão geral, CPU e load, Memória, Disco, Rede, Containers) |
| Sistema | `p` | alterna o período do histórico (24 h, 48 h, 72 h, Semana) |
| Sistema | `u` | recarrega a leitura do sistema |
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
| Ansible | `↑` `↓`, `j` `k` | escolhe o projeto, a máquina, o grupo, o segredo ou o ambiente |
| Ansible | `Enter` | abre o projeto; em **Diagnóstico**, abre a chave que falta; em **Playbooks** e **Histórico**, lê os detalhes do item escolhido; em **Módulos** e **Modelos**, abre ou fecha os detalhes |
| Ansible | `←` `→`, `h` `l` | trocam de parte: **Máquinas**, **Segredos**, **Chaves**, **Diagnóstico**, **Playbooks**, **Histórico**, **Galaxy**, **Módulos**, **Conferência** e **Modelos** |
| Ansible | `n` | nos projetos, registra uma pasta; em **Máquinas**, cria uma máquina; em **Segredos**, cria um segredo; em **Módulos**, vai para a próxima página |
| Ansible | `i` | nos projetos, cria um projeto; em **Chaves**, importa uma cópia da chave; em **Galaxy**, instala o que o projeto pede |
| Ansible | `e` | nos projetos, aponta a pasta nova quando a antiga sumiu; em **Máquinas**, edita; em **Segredos**, troca o valor |
| Ansible | `d` | tira o projeto da lista ou remove a máquina, o grupo, o segredo ou a chave; em **Galaxy**, remove a role ou coleção escolhida |
| Ansible | `g` | em **Máquinas**, cria um grupo; em **Segredos** e em **Chaves**, gera um valor aleatório; em **Conferência** e depois de aplicar um modelo, abre o **Galaxy** quando faltam coleções |
| Ansible | `v`, `x` | em **Máquinas**, `v` define uma variável e `x` tira uma; em **Playbooks**, `v` confere a sintaxe; em **Conferência**, `v` confere o projeto; no plano e no resultado de um modelo, `x` abre **Segredos** |
| Ansible | `t` | em **Máquinas**, testa a conexão do que está escolhido; em **Chaves**, troca a chave ou termina uma troca |
| Ansible | `f` | em **Máquinas**, lê o sistema, a memória, os discos e os endereços da máquina; em **Conferência**, corrige as regras que você marcar |
| Ansible | `p` | em **Segredos**, cifra um valor aberto encontrado nos arquivos; em **Módulos**, volta uma página |
| Ansible | `r`, `s` | em **Chaves**, `r` cadastra a chave que sua equipe já usa e `s` exporta uma cópia; em **Playbooks**, `s` simula e `r` executa; em **Histórico**, `r` repete nas máquinas que falharam; depois de aplicar um modelo, `s` simula o playbook criado |
| Ansible | `a`, `c` | em **Playbooks**, `a` abre o comando avulso; em **Galaxy**, `a` atualiza; em **Modelos**, `a` aplica; durante uma execução ao vivo, uma instalação ou uma correção, `c` pede confirmação para cancelar |
| Ansible | `o` | em **Máquinas**, **Segredos**, **Playbooks** e **Modelos**, troca de ambiente |
| Ansible | `/` | filtra projetos, máquinas, segredos, playbooks, execuções, roles e coleções, módulos, achados ou modelos; `Enter` aplica e `Esc` limpa |
| Ansible | `u` | lê de novo |
| Ansible | `PgUp` `PgDn` | rolam o painel ou o plano |
| Ansible | `Esc` | volta à lista de projetos; no plano e durante uma conferência, cancela |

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

**Sistema.** CPU, RAM e processos do host. Discos, swap e taxas de rede dependem de `/proc` e `df` e ficam vazios no Windows.

![Máquina na edição WSL: CPU, memória, discos e rede ao vivo](../../../docs/images/tui/wsl-maquina.png)

**Sobre.** Binário, projeto, licença e créditos.

![Sobre na edição WSL: versão, executável e créditos](../../../docs/images/tui/wsl-sobre.png)

**Ansible.** Abra o cartão 6 ou execute `{{bin}} tui --tab ansible`. O módulo cuida dos projetos Ansible registrados nesta edição: máquinas, segredos cifrados, chaves, diagnóstico, playbooks, histórico, Galaxy, módulos, conferência e modelos. Quem nunca usou o Ansible encontra os termos e um exemplo completo na página de conceito Ansible.

A primeira tela lista os projetos, com a pasta, os ambientes e o estado da chave. `n` registra uma pasta que já existe e `i` cria um projeto novo. `Enter` abre o projeto em dez partes, trocadas com `←` e `→`:

- **Máquinas**: os grupos e as máquinas do ambiente. A máquina escolhida mostra o endereço, os grupos e cada variável com o arquivo de onde vem.
- **Segredos**: os nomes, onde cada um é usado e em qual ambiente falta. Os valores abertos nos arquivos aparecem com o motivo, e `p` cifra o escolhido.
- **Chaves**: se a chave de cada ambiente abre os arquivos e quando foi feita a última cópia.
- **Diagnóstico**: o que falta para o projeto funcionar, com a solução de cada ponto.
- **Playbooks**: os playbooks do projeto, com alvo e última execução; `Enter` mostra tarefas, tags, máquinas alcançadas e avisos. `v` confere sintaxe, `s` simula, `r` executa e `a` roda comando avulso, sempre com formulário (ambiente visível e demais opções em **Mais opções**), plano e confirmação. Durante a execução ao vivo, o painel mostra a tarefa atual, a barra de progresso e o estado de cada máquina; `c` cancela com confirmação e `q` avisa antes de sair.
- **Histórico**: as execuções gravadas, com estado, autor e duração; `Enter` abre o resultado por máquina, os eventos e as diferenças, e `r` repete nas máquinas que falharam.
- **Galaxy**: as roles e coleções que o projeto pede no `requirements.yml`, com o que falta primeiro. `i` instala o que o projeto pede, `a` atualiza e `d` remove a escolhida. O plano mostra a origem e a pasta de cada uma antes de confirmar. Quando a internet falha, a tela diz que o problema é de rede.
- **Módulos**: os módulos do Ansible e das coleções instaladas, em páginas (`n` e `p`). `/` procura em todos, e `Enter` abre ou fecha as opções, os valores aceitos, o padrão e os exemplos. A lista abre com o que já foi lido e se completa sozinha.
- **Conferência**: `v` procura erros nos playbooks, nas roles e nas variáveis com o `ansible-lint`, sem mudar nada, e mostra os totais por gravidade e os achados de cada arquivo. `f` corrige as regras que você marcar: antes de gravar, o plano mostra a diferença, o que sobra e os arquivos que ficam de fora. Sem o `ansible-lint`, a tela mostra o comando que o instala.
- **Modelos**: playbooks prontos para tarefas comuns. `Enter` mostra os avisos, as variáveis, os segredos e as tarefas, e `a` abre o formulário. Escolha o grupo de máquinas, preencha os campos e confira cada arquivo no plano. Se faltar um segredo, `x` abre a parte **Segredos**; um segredo ou uma chave privada digitados num campo são recusados. Depois de gravar, `s` abre a simulação do playbook criado e `g` abre o Galaxy quando faltam coleções.

A conferência e os planos demorados param com `Esc`. Ao instalar, atualizar ou corrigir, `c` pede confirmação e cancela. A tela só volta, ou fecha com `q`, depois que o programa termina.

Toda mudança mostra antes o plano, com a diferença em cada arquivo. A mesma tecla que abriu a ação confirma, as setas rolam e qualquer outra tecla cancela. O teste de conexão mostra o resultado de cada máquina, com o motivo da falha e o que fazer. Depois de gerar ou trocar uma chave, `s` exporta a cópia.

O valor de um segredo, a chave e a frase são digitados num campo escondido e somem da memória da tela quando a ação termina. A TUI nunca mostra um valor guardado: ela indica o comando `{{bin}} ansible secret show`, que roda no terminal. A partir de 110 colunas, a lista de projetos fica ao lado do projeto aberto.

O Ansible não roda no Windows. Aqui, a lista de projetos, os segredos já gravados, as chaves e a lista de modelos funcionam; ler máquinas, gravar mudanças, testar a conexão, o Galaxy, os módulos e a conferência pedem o Ansible. Use `setupvibe remote tui --tab ansible` dentro da distro.

## Limites

O comportamento da TUI no Windows Terminal, com mouse, ícones e redimensionamento, só a máquina real confirma: os testes do SetupVibe desenham os quadros sem um console do Windows.
