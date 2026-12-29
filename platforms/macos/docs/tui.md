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
| 6 Sistema | `machine` | CPU, RAM, disco, carga e histórico de CPU, atualizados a cada 2 segundos |
| 7 Sobre | `about` | versão, edição, estado da atualização, itens desatualizados, sistema e idioma |
| 8 Ansible | `ansible` | quantos projetos estão registrados e o estado da chave de cada um, com os que têm problema primeiro |

Acima dos cartões fica o **próximo passo** recomendado: migrar o SetupVibe 1, concluir o `init`, corrigir itens com falha, atualizar versões ou instalar itens. Um clique nele abre o módulo onde o passo se resolve.

![Início da TUI da edição macOS: cartões dos módulos com o resumo de cada um e o próximo passo](../../../docs/images/tui/macos-inicio.png)

**Cabeçalho.** A faixa do topo traz o selo `▲ SetupVibe`, a versão, onde você está (`Início` ou `› módulo`), o sistema detectado (`macOS` com a versão), o seletor `PT · EN`, o botão de tema e um relógio.

Dentro de um módulo, o topo mostra **← Voltar**, o ícone, o nome e o que o módulo mostra. O botão, o selo, `Esc` ou `Backspace` voltam ao Início.

**Rodapé.** A barra inferior mostra as teclas do módulo e, depois de um `│`, as globais. Quando a largura não comporta todas, as do fim saem, mas `?` e `q` ficam sempre. Cada tecla da barra também é um botão.

**Ícones.** Módulos, painéis e estados usam ícones da Nerd Font. Num terminal sem essa fonte, desligue com `config set tui.icons false` ou `SETUPVIBE_ICONS=0`.

**Idioma.** O seletor `PT · EN` ou a tecla `L` troca o idioma e grava `tui.language`. Com `SETUPVIBE_LANG` definida, ela fixa o idioma nas próximas execuções.

**Mouse.** Com `tui.mouse` ligado (padrão), clique num cartão, numa categoria, num item, no marcador `◻`, numa máquina da tailnet, numa execução ou num botão. A roda rola as listas. No Terminal do macOS, segure `Option` (ou `Fn` no iTerm2, conforme a configuração) ao arrastar para selecionar texto. O teclado continua completo.

A TUI abre no Início, no módulo de `tui.initialTab` ou no de `--tab`: `overview`, `inventory`, `user`, `doctor`, `logs`, `tailscale`, `machine`, `about` ou `ansible`. `wsl` e `qemu` são aceitos em `tui.initialTab`, mas abrem o Início no macOS. Em menos de 110 colunas ou 32 linhas, o Inventário estreita as colunas e as listas rolam.

## Teclas globais

| Tecla | Ação |
| --- | --- |
| `←` `↑` `↓` `→`, `h` `j` `k` `l` | no Início, move entre os cartões |
| `Enter`, `espaço` | no Início, abre o cartão selecionado |
| `u` | no Início, relê o estado local e atualiza os cartões |
| `1` a `8` | abre o módulo de mesmo número, de qualquer lugar |
| `esc`, `Backspace` | volta ao Início; no Início, `esc` sai |
| `L` | troca o idioma (PT · EN) |
| `T` | alterna o modo de brilho (`night`, `day` e `terminal`) sem alterar `tui.palette` |
| `P` | abre o seletor dos 21 temas de cor em truecolor e grava em `tui.palette` (independente de `T`) |
| `E` | abre o menu de edições: `↑` `↓` escolhem, `Enter` salva e `esc` fecha |
| `M` | abre a tela Migração enquanto a migração do SetupVibe 1 é possível; fora disso, não faz nada |
| `?` | mostra ou esconde a ajuda de teclas |
| `q`, `Ctrl+C` | sai |

![Escolha de edição aberta com a tecla E, com a edição macOS sugerida](../../../docs/images/tui/macos-edicao.png)

Com a ajuda aberta, só `?`, `esc`, `Backspace` e `q` agem.

![Ajuda aberta no Início da edição macOS, com as teclas globais](../../../docs/images/tui/macos-inicio-ajuda.png)

## Teclas por módulo

| Módulo | Tecla | Ação |
| --- | --- | --- |
| Inventário | `v` | alterna entre a visão de pacotes, que abre primeiro, e a de categorias e ferramentas |
| Inventário (Pacotes) | `h` `l` `j` `k`, `←` `→` `↑` `↓` | move entre os cartões dos pacotes |
| Inventário (Pacotes) | `Enter` | abre a ficha do kit: tabela de itens na ordem, com status, versão instalada e método |
| Inventário (Pacotes) | `d` | na ficha aberta do kit, alterna entre a tabela de ferramentas e o guia completo (para que serve, o que faz na máquina, para quem é, o que vem incluído, o que o SetupVibe configura e primeiros passos) |
| Inventário (Pacotes) | `espaço` | no pacote aberto, tira ou devolve um item faltante ou desatualizado |
| Inventário (Pacotes) | `i` | instala o pacote, só os itens ainda não instalados (`bundle install <id> --exclude ...`): a primeira tecla monta o plano, a segunda confirma |
| Inventário (Pacotes) | `U` | atualiza os itens desatualizados do pacote, com plano e confirmação |
| Inventário | `c` | leva o foco ao painel de categorias |
| Inventário | `f` | leva o foco ao painel de ferramentas |
| Inventário | `Tab` | alterna o foco entre categorias e ferramentas |
| Inventário | `j` `k`, `↓` `↑` | move no painel com foco |
| Inventário | `h` `l`, `[` `]`, `←` `→` | troca de categoria |
| Inventário | `space` | marca ou desmarca o item |
| Inventário | `a` | marca todos os itens visíveis que podem ser instalados ou corrigidos; de novo, desmarca |
| Inventário | `s` | alterna o filtro entre todos, para instalar, instalados e com problema |
| Inventário | `e` | mostra ou esconde a legenda dos status no lugar da lista: símbolo, palavra, o que cada status quer dizer e o que fazer; `j` `k` rolam a legenda |
| Inventário | `Enter` | abre a tela de detalhes do item selecionado no lugar da lista, com a descrição longa, status explicado, versões, data de instalação (Instalado em), método, programa (Binário), Verificação, site, Documentação, Depende de, Usado por, Kits, Comando, as seções do guia embutido (Para que serve, O que faz, Como usar, Guia rápido de primeiro uso, Dicas e Links) e ações permitidas (specs 0052 e 0072); `j` `k` rolam e `Esc` ou `Backspace` voltam à lista no mesmo item |
| Inventário | `V` | na tela de detalhes de uma linguagem instalada pelo mise, abre a lista de escolhas de versão (`recommended`, `latest`, linha ou versão exata) e grava em `settings.json` (`languages set <item> <choice>`, spec 0077); `j` `k` movem, `Enter` aplica e `Esc` ou `Backspace` cancelam |
| Inventário | `i` | instala os itens marcados, ou o item atual |
| Inventário | `r` | remove os itens marcados, ou o item atual |
| Inventário | `U` | atualiza os itens marcados, ou o item atual, com `update <ids>`; a primeira tecla monta o plano com `--dry-run` e a segunda executa |
| Usuários | `n`, `s`, `↑`, `↓`, `u` | só no Linux: criar conta, conceder sudo, escolher a conta e atualizar. No macOS o módulo não tem teclas próprias |
| Doctor | `f` | pede confirmação; o segundo `f` roda `{{bin}} doctor --fix --allow-elevation --json` |
| Doctor | `u` | refaz a checagem |
| Logs | `j` `k`, `↓` `↑` | troca a execução mostrada à direita |
| Tailscale | `Tab`, `j` `k`, `↓` `↑`, `n`, `u` | troca a visão (Esta máquina, Máquinas e Diagnóstico), escolhe a máquina, roda o `netcheck` e relê o estado |
| Tailscale | `n` | roda o teste de rede (`netcheck`) |
| Tailscale | `u` | recarrega o estado do cliente local |
| Sistema | `[` `]` | alterna a seção (Visão geral, CPU e load, Memória, Disco, Rede, Containers) |
| Sistema | `p` | alterna o período do histórico (24 h, 48 h, 72 h, Semana) |
| Sistema | `u` | recarrega a leitura do sistema |
| Sobre | `U` | atualiza o binário pelo `SEMVER` da branch `v2` (plano `--dry-run`, confirmação `s`, progresso e resultado) |
| Sobre | `u` | refaz a verificação de versão pelo arquivo `SEMVER` |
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

![Ajuda do Inventário da edição macOS, com as teclas da tela](../../../docs/images/tui/macos-ajuda.png)

No Inventário, a primeira tecla `i` ou `r` monta o plano com `--dry-run` e mostra os passos; a segunda executa. Qualquer outra tecla cancela o plano. As ações rodam o CLI em outro processo.

![Plano de instalação na edição macOS: passos do --dry-run antes de confirmar](../../../docs/images/tui/macos-plano.png)

![Instalação em andamento na edição macOS, com o medidor e os passos do log](../../../docs/images/tui/macos-progresso.png)

![Resultado da instalação na edição macOS, concluída](../../../docs/images/tui/macos-resultado.png)

## Dentro de cada módulo

**Kits.** O Inventário abre na visão Kits (spec 0051, atualizada na spec
0058): um cartão por kit de instalação, como Base, Laravel, IA ou Docker e
DevOps, com ícone distinto e nome na borda, a descrição curta, as ferramentas do kit pelo id (com "mais N" quando não cabem) e o estado resumido com
símbolo, cor, palavra e contagem `instalados/total`, sem medidor. O cabeçalho
da visão mostra números (kits, completos, que requerem atenção e não
instalados) no lugar da barra. `Enter` abre a tela do kit com a tabela das
ferramentas (nome, versão instalada, estado com símbolo e palavra e método de
instalação); `espaço` tira um item antes de instalar. `i` (instalar) e `U`
(atualizar) mostram o plano (dry run), pedem a mesma tecla para confirmar,
acompanham o progresso pelo log e terminam no resultado; instalar um kit
instala só os itens ainda não instalados. `v` troca para as categorias e
ferramentas descritas abaixo.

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

**Sistema.** Sistema, CPU total e histórico, carga, RAM, discos com uso e espaço livre e os processos que mais usam CPU, lidos com `ps -Ao` no macOS. Leituras que dependem de `/proc` no Linux (swap, rede e disco por segundo, temperatura) ficam vazias no Mac.

![Máquina na edição macOS: CPU, memória, discos e rede ao vivo](../../../docs/images/tui/macos-maquina.png)

**Sobre.** Binário, projeto, licença, créditos e os padrões que o binário segue (OpenCLI, MCP, exit codes fixos).

![Sobre na edição macOS: versão, executável e créditos](../../../docs/images/tui/macos-sobre.png)

**Ansible.** Abra o cartão 8 ou execute `{{bin}} tui --tab ansible`. O módulo cuida dos projetos Ansible registrados nesta edição: máquinas, segredos cifrados, chaves, diagnóstico, playbooks, histórico, Galaxy, módulos, conferência e modelos. Quem nunca usou o Ansible encontra os termos e um exemplo completo na página de conceito Ansible.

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

![Tela Migração da edição macOS: o que o SetupVibe 1 deixou, o que muda e o plano](../../../docs/images/tui/macos-migracao.png)

![Tela Migração da edição macOS depois da execução, com o log da migração](../../../docs/images/tui/macos-migracao-resultado.png)

## Tema

A TUI separa **modo de brilho** (`tui.theme`: `night` padrão, `day` ou `terminal`, que usa as cores ANSI do terminal) de **tema de cores** (`tui.palette`, padrão `marinho`). `T` ou o botão do cabeçalho alternam o modo e gravam em `tui.theme`; `P` abre o seletor dos 21 temas em truecolor e grava em `tui.palette`. No modo `terminal`, a escolha continua sendo salva e `T` alterna para escuro ou claro truecolor.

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

## Limites

O desenho foi testado com terminal simulado. Fonte, cores, seleção de texto com mouse e o comportamento das teclas `Option` e `Fn` variam entre Terminal, iTerm2 e Ghostty e só se confirmam num Mac real.
