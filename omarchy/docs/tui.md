# TUI

Abra `setupvibe` em um terminal interativo. No primeiro uso, o menu
sugere Omarchy quando encontra `/usr/share/omarchy`, Linux quando há uma
sessão gráfica e Remote no Debian ou Ubuntu sem interface gráfica. Nos demais
sistemas Linux compatíveis sem interface gráfica, sugere Server. Escolha com as setas
e pressione Enter para salvar. Nas próximas aberturas, a edição salva aparece
no cabeçalho. Pressione `E` ou clique na edição para mudar a preferência.

A interface de terminal abre com `{{bin}}` sem argumentos ou com
`{{bin}} tui`. Ela exige stdin e stdout em um TTY; fora disso o processo
encerra com exit code 8.

## Início e módulos

A TUI não tem abas. Ela abre no **Início**, um bento grid com um cartão por
módulo. Os números seguem a ordem dos módulos, não a posição no grid. A
Omarchy tem doze módulos e dez teclas de número: abra o Proxmox e o Ansible com as
setas e `Enter`, com um clique ou com `--tab proxmox` e `--tab ansible`.

| Número e módulo | Onde fica no grid | O que o cartão resume |
| --- | --- | --- |
| 1 Inventário | primeira linha, à esquerda | barra de progresso, itens por status e uma barra por categoria |
| 2 Usuários | segunda linha | usuário, pendências da checklist e o estado do sudo |
| 3 Doctor | primeira linha, ao centro | problemas, avisos, estado do `init` e os três primeiros achados, os mesmos do módulo e traduzidos |
| 4 Logs | segunda linha | última execução, eventos com falha, uma faixa com as últimas 16 execuções e a lista das anteriores |
| 5 Tailscale | segunda linha | estado, IP, tailnet e as máquinas online, atualizados a cada 15 segundos |
| 6 Sistema | primeira linha, à direita | CPU, RAM, disco raiz, carga, rede por segundo e histórico de CPU, atualizados a cada 2 segundos |
| 7 Sobre | segunda linha, à direita | versão, edição, estado da atualização, itens desatualizados, sistema e idioma |
| 8 QEMU | primeira linha, à direita | host, medidor de VMs ativas, contagem de ativas e paradas e até cinco nomes, atualizados a cada 15 segundos |
| 9 Docker | terceira linha, ao centro | containers, quantos rodam, volumes e imagens da última leitura do módulo; com o acesso desligado, o aviso |
| Proxmox (sem número) | terceira linha, à esquerda | máquinas ligadas sobre o total e até quatro servidores com o estado, a versão e a maior RAM em uso entre os nós, ou a causa da falha |
| Ansible (sem número) | terceira linha, ao lado do Proxmox | quantos projetos estão registrados e o estado da chave de cada um, com os que têm problema primeiro |
| Máquinas (sem número) | terceira linha, depois do Ansible | quantas máquinas responderam na última leitura sobre o total e quantas estão sem identidade confirmada; lê só a lista salva, nunca abre SSH; abra com as setas, com um clique ou com `--tab machines` |
| 0 Serviço | terceira linha, à direita | estado do serviço da web, endereços, acessos da API e do Docker, chave da API, URL do MCP pelo prefixo e tema de cores ativo; aviso de reinício com o command quando o binário em disco é mais novo que o serviço |

Acima dos cartões, o **próximo passo** recomendado: migrar o SetupVibe 1,
concluir o `init`, corrigir itens com falha, atualizar versões ou instalar o
que falta. Um clique nele abre o módulo onde o passo se resolve.

![Início da TUI da edição Omarchy: cartões dos módulos com o resumo de cada um e o próximo passo](../../docs/images/tui/omarchy-inicio.png)

**Cabeçalho.** A primeira linha é uma faixa com o selo `▲ SetupVibe`, a versão,
onde você está (`Início` ou `› módulo`, com o ícone dele), o sistema detectado,
o seletor `PT · EN`, o botão de tema (lua ou sol) e um relógio atualizado a
cada 15 segundos.

Dentro de um módulo, o topo mostra o botão **← Voltar**, o ícone, o nome do
módulo e o que ele mostra. O botão, o selo `SetupVibe`, `Esc` ou `Backspace`
voltam ao Início.

**Rodapé.** A barra inferior mostra primeiro as teclas do módulo e, depois de
um `│`, as globais. Quando a largura não comporta todas, as do fim saem, mas
`?` (ajuda, que lista as teclas do módulo aberto primeiro e depois as globais) e
`q` ficam sempre. Cada tecla da barra também é um botão.

**Ícones.** Módulos, categorias, painéis e estados têm ícones da Nerd Font,
instalada pelo SetupVibe. Num terminal sem essa fonte, desligue com
`config set tui.icons false` ou `SETUPVIBE_ICONS=0`: a TUI passa a usar
símbolos que toda fonte tem.

**Idioma.** A interface fala português por padrão. O seletor `PT · EN` no
cabeçalho (clique) ou a tecla `L` troca para inglês e volta; a escolha fica em
`tui.language` no `settings.json` e o módulo aberto continua aberto. Quando
`SETUPVIBE_LANG` está definida, ela fixa o idioma nas próximas execuções; a
troca vale para a sessão atual e a escolha continua gravada.

**Mouse.** Com `tui.mouse` ligado (padrão), clique num cartão para abrir o
módulo, numa categoria, num item, no marcador `◻`, numa máquina da tailnet, no
nome de uma execução ou num botão. A roda rola as listas e um clique fora fecha
a ajuda. Para selecionar texto, segure `Shift` ao arrastar. O teclado continua
completo.

A TUI abre no Início, ou no módulo de `tui.initialTab` no `settings.json` ou de
`--tab` (`overview` é o Início; `inventory`, `user`, `doctor`, `logs`,
`tailscale`, `machine`, `about`, `qemu`, `proxmox`,
`ansible`, `machines`, `docker` ou `service`). Num terminal com menos de 110
colunas ou 32 linhas, o Inventário estreita as colunas, encurta o painel de detalhes e reduz
os espaços; as listas rolam quando não cabem.

Com os ícones desligados e `TERM=dumb`, os ícones dos módulos usam ASCII.

## Teclas globais

| Tecla | Ação |
| --- | --- |
| `←` `↑` `↓` `→`, `h` `j` `k` `l` | no Início, move entre os cartões |
| `Enter`, `espaço` | abre o cartão selecionado |
| `1` a `9`, `0` | abre o módulo de mesmo número; `0` abre o décimo, Serviço, de qualquer lugar |
| `Esc`, `Backspace` | volta ao Início; no Início, `Esc` sai |
| `L` | troca o idioma (PT · EN) |
| `T` | alterna o modo de brilho (`night`, `day` e `terminal`) sem alterar `tui.palette` |
| `P` | abre o seletor dos 21 temas de cor em truecolor e grava em `tui.palette` (independente de `T`) |
| `E` | abre o menu de edições: `↑` `↓` escolhem, `Enter` salva e `Esc` ou `Backspace` fecha |
| `?` | mostra ou esconde a ajuda de teclas |
| `q`, `Ctrl+C` | sai |

![Escolha de edição aberta com a tecla E, com a edição Omarchy sugerida](../../docs/images/tui/omarchy-edicao.png)

Com a ajuda aberta, só `?`, `Esc` e `Backspace`, que a fecham, e `q` agem.
A barra inferior acompanha o modo do módulo: num campo ou no filtro mostra
`Enter` e `Esc`; no plano, a tecla de confirmação, `Esc` e `PgUp/Dn`.

![Ajuda aberta no Início da edição Omarchy, com as teclas globais](../../docs/images/tui/omarchy-inicio-ajuda.png)

## Teclas por módulo

| Módulo | Tecla | Ação |
| --- | --- | --- |
| Início | `u` | relê o estado local e atualiza os cartões |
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
| Inventário | `j` `k`, `↓` `↑` | move no painel com foco; no painel de categorias, troca de categoria |
| Inventário | `h` `l`, `[` `]`, `←` `→` | troca de categoria |
| Inventário | `g`, `Home` | vai ao primeiro item |
| Inventário | `End` | vai ao último item |
| Inventário | `espaço` | marca ou desmarca o item |
| Inventário | `a` | marca todos os itens visíveis que podem ser instalados ou corrigidos; de novo, desmarca |
| Inventário | `s` | alterna o filtro entre todos, para instalar, instalados e problemas |
| Inventário | `e` | mostra ou esconde a legenda dos status no lugar da lista: símbolo, palavra, o que cada status quer dizer e o que fazer; `j` `k` rolam a legenda |
| Inventário | `Enter` | abre a tela de detalhes do item selecionado no lugar da lista, com a descrição longa, status explicado, versões, data de instalação (Instalado em), método, programa (Binário), Verificação, site, Documentação, Depende de, Usado por, Kits, Comando, as seções do guia embutido (Para que serve, O que faz, Como usar, Guia rápido de primeiro uso, Dicas e Links) e ações permitidas (specs 0052 e 0072); `j` `k` rolam e `Esc` ou `Backspace` voltam à lista no mesmo item |
| Inventário | `V` | na tela de detalhes de uma linguagem instalada pelo mise, abre a lista de escolhas de versão (`recommended`, `latest`, linha ou versão exata) e grava em `settings.json` (`languages set <item> <choice>`, spec 0077); `j` `k` movem, `Enter` aplica e `Esc` ou `Backspace` cancelam |
| Inventário | `i` | instala os itens marcados, ou o item atual quando nada está marcado |
| Inventário | `r` | remove os itens marcados, ou o item atual quando nada está marcado |
| Inventário | `U` | atualiza os itens marcados, ou o item atual, com `update <ids>`; a primeira tecla monta o plano com `--dry-run` e a segunda executa |
| Usuários | ↑/↓, n, s, u | selecionar um usuário, criar outro, conceder sudo e atualizar a lista |
| Doctor | `f` | aplica as correções seguras |
| Doctor | `u` | refaz a checagem |
| Logs | `j` `k`, `↓` `↑` | troca a execução mostrada à direita |
| Tailscale | `Tab`, `j` `k`, `↓` `↑`, `n`, `u`, `l`, `c`, `d`, `o`, `a`, `x`, `f`, `espaço`, `e` | troca a visão (Esta máquina, Serviços, Funnel, Painel, Configurações, Máquinas e Diagnóstico); escolhe o item; roda o `netcheck`; relê; `l` login com QR, `c` conecta, `d` desconecta, `o` sai da tailnet; `a` publica e `x` remove um serviço; `f` abre ou fecha o endereço na internet; `espaço` liga ou desliga e `e` edita uma configuração |
| Tailscale | `n` | roda o teste de rede (`netcheck`) |
| Tailscale | `u` | recarrega o estado do cliente local |
| Sistema | `[` `]` | alterna a seção (Visão geral, CPU e load, Memória, Disco, Rede, Containers) |
| Sistema | `p` | alterna o período do histórico (24 h, 48 h, 72 h, Semana) e a projeção de 48 h, com pontos de dados marcados (`•` no histórico, `◦` na projeção) e resumo último, mínimo e máximo por item (na web, tooltip por mouse e teclado) |
| Sistema | `u` | recarrega a leitura do sistema |
| Sobre | `U` | atualiza o binário pelo `SEMVER` da branch `v2` (plano `--dry-run`, confirmação `s`, progresso e resultado) |
| Sobre | `u` | refaz a verificação de versão pelo arquivo `SEMVER` |
| QEMU | `↑` `↓`, `j` `k` | escolhe a VM ou a ação |
| QEMU | `Tab` | alterna o foco entre a lista de VMs e as ações |
| QEMU | `Enter` | abre as ações da VM ou a ação escolhida |
| QEMU | `/` | filtra as VMs pelo nome |
| QEMU | `u` | relê a lista de VMs |
| QEMU | `s` | no plano, confirma a ação |
| QEMU | `Esc`, `n`, `Backspace` | no plano, cancela |
| QEMU | `Enter`, `Esc` | num campo ou no filtro, confirma ou cancela |
| QEMU | `Enter`, `Esc`, `u` | no resultado, volta à lista |
| QEMU | `PgUp` `PgDn` | rola o painel de detalhes |
| Proxmox | `c` | leva o foco aos servidores |
| Proxmox | `g` | leva o foco às máquinas (VMs e containers LXC) |
| Proxmox | `Tab` | alterna o foco entre servidores, máquinas, snapshots, backups e agendamentos |
| Proxmox | `↑` `↓`, `j` `k` | escolhe o servidor, a máquina, o snapshot, o backup ou o agendamento no painel com foco |
| Proxmox | `PgUp` `PgDn` | rola o painel de detalhes, os snapshots, os backups, os agendamentos, as imagens ou o plano |
| Proxmox | `/` | filtra as máquinas por texto; `Enter` aplica e `Esc` limpa |
| Proxmox | `f` | alterna o filtro de tipo: todos, VMs e containers |
| Proxmox | `e` | alterna o filtro de estado |
| Proxmox | `a` | abre o formulário **Adicionar servidor** |
| Proxmox | `t` | nos servidores, testa o selecionado na hora e anota a versão e a data; nas máquinas, troca a mídia do leitor de CD de uma VM, com formulário, plano e confirmação |
| Proxmox | `U` | muda a ordem de boot da VM, com formulário, plano e confirmação |
| Proxmox | `,` | abre o cloud-init da VM: editar, adicionar ou remover a unidade, escolher os arquivos próprios, regenerar a imagem e ver a configuração, com plano e confirmação |
| Proxmox | `.` | nas máquinas, abre o console da selecionada; nos servidores, abre o shell de um nó; `Enter` entrega o terminal à sessão |
| Proxmox | `;` | abre a rede do nó: interfaces, pendências e gerência; nela, `n` cria, `i` altera, `d` remove, `a` aplica, `x` descarta, `f` filtra por tipo e `←` `→` trocam de nó, com plano e confirmação nas mudanças |
| Proxmox | `=` | abre os armazenamentos do servidor; nela, `n` cria, `i` altera, `d` remove, `f` filtra por tipo e `Tab` troca de painel, com plano e confirmação nas mudanças |
| Proxmox | `-` | abre o acesso do servidor; nela, `←` `→` trocam de lista, `n` cria, `i` altera, `d` remove, `p` mostra as permissões efetivas e `/` filtra, com plano e confirmação nas mudanças |
| Proxmox | `S` | liga a máquina selecionada, com plano e confirmação |
| Proxmox | `s` | desliga a máquina pelo sistema, com plano e confirmação |
| Proxmox | `R` | reinicia a máquina, com plano e confirmação |
| Proxmox | `z` | suspende a VM, com plano e confirmação |
| Proxmox | `[` | abre o firewall do servidor; nela, `←` `→` trocam de lista, `l` troca de nível, `o` troca de nó, `n` cria, `i` altera, `d` remove, `w` liga ou desliga, `<` sobe e `>` desce a regra, `e` põe e `x` tira uma entrada do conjunto, `r` mostra o log, `Enter` abre as regras do grupo e `/` filtra, com plano e confirmação nas mudanças |
| Proxmox | `]` | abre o cluster do servidor; nela, `←` `→` trocam de lista, `n` cria ou põe, `i` altera, `d` tira ou remove, `m` migra, `r` realoca, `e` mostra a entrada num cluster ou os dados de entrada e `/` filtra, com plano e confirmação nas mudanças |
| Proxmox | `v` | retoma a VM suspensa ou pausada, com plano e confirmação |
| Proxmox | `x` | nas máquinas, para à força e exige digitar o ID; nos servidores, remove a conexão e exige digitar o nome; durante o envio de uma imagem, pergunta se é para cancelar, e outro `x` cancela |
| Proxmox | `p` | leva o foco aos snapshots da máquina selecionada |
| Proxmox | `o` | leva o foco aos backups da máquina selecionada |
| Proxmox | `h` | leva o foco aos agendamentos de backup do servidor |
| Proxmox | `y` | abre as imagens do servidor, com as ISOs, os templates de container e as imagens de disco; nela, `n` baixa, `e` envia um arquivo desta máquina, `t` cria um modelo de VM a partir de uma imagem de disco, `f` filtra por tipo e `d` apaga, com plano e confirmação |
| Proxmox | `\` | abre os arquivos de cloud-init do servidor; nela, `n` grava um arquivo novo, `i` atualiza, `d` remove e `/` filtra, com plano e confirmação nas mudanças |
| Proxmox | `'` | abre os discos físicos e os pools do servidor; nela, `←` e `→` trocam entre **Discos físicos** e **Pools**, `n` cria um pool, `i` inicializa um disco, `d` limpa o disco ou remove o pool, digitando o caminho ou o nome, `f` mostra só os discos sem uso e `/` filtra, com plano e confirmação nas mudanças |
| Proxmox | `` ` `` | abre o nó da máquina selecionada ou, nos servidores, o primeiro online; nele, `←` e `→` mudam a parte, `o` vai a outro nó, `b` reinicia e `d` desliga o nó, digitando o nome, `s`, `x`, `r` e `e` iniciam, param, reiniciam e recarregam um serviço, `r` atualiza a lista de pacotes, `i` mostra como instalar ou altera o DNS, `z` altera o fuso, `f` filtra os registros ou mostra só as tarefas com erro, `/` filtra os serviços e `.` abre o shell do nó, com plano e confirmação nas mudanças |
| Proxmox | `%` | abre o histórico de uso do que está selecionado: máquina, armazenamento ou nó; nele, `←` e `→` mudam a parte, `p` troca o período, `v` alterna média e máximo, `m` troca a medida dos maiores consumidores, `n` alterna entre um nó e todos, `o` vai a outro nó ou armazenamento e `Enter` abre a máquina ou o uso do armazenamento |
| Proxmox | `#` | abre a tela **Grupos** (Pools e Etiquetas); nela, `←` e `→` trocam de aba, `n` cria pool, `i` edita comentário, `e` põe membros, `r` tira membros, `d` remove pool vazio com o nome digitado, `t` e `w` põem e tiram etiquetas e `S`, `s`, `x`, `R`, `z` agem sobre o pool ou a etiqueta selecionada |
| Proxmox | `Space`, `*`, `@` | na lista de máquinas, `Space` (Espaço) marca ou desmarca uma máquina, `*` marca ou desmarca todas as visíveis, `Esc` limpa a seleção e `@` põe ou tira etiquetas na seleção múltipla ou na máquina focada |
| Proxmox | `i` | nos servidores, abre o formulário **Editar servidor** preenchido, com o nome fixo e o segredo vazio para manter o guardado; os dados novos são testados antes de gravar, e um teste que falha oferece **Salvar assim mesmo**; nas máquinas, altera núcleos, memória, swap, nome, descrição e início automático; nos backups, altera as anotações e a proteção; nos agendamentos, altera o agendamento, com formulário, plano e confirmação |
| Proxmox | `w` | nas máquinas, adiciona, altera ou remove uma placa de rede; nos agendamentos, liga ou desliga o agendamento, com plano e confirmação |
| Proxmox | `M` | nos servidores e nas máquinas, cria uma VM ou um container, com formulário, plano e confirmação |
| Proxmox | `n` | cria um snapshot da máquina; nos backups, faz um backup; nos agendamentos, cria um agendamento; nas imagens, baixa uma imagem, com formulário, plano e confirmação |
| Proxmox | `r` | nas máquinas, aumenta um disco; nos backups, restaura o backup selecionado, com formulário, plano e confirmação; nos agendamentos, roda o agendamento agora, com plano e confirmação |
| Proxmox | `b` | nas máquinas, adiciona, move ou remove um disco, com formulário e plano; nos snapshots, volta a máquina ao snapshot e exige digitar o nome dele |
| Proxmox | `d` | nas máquinas, remove a máquina desligada e exige digitar o ID; nos snapshots, apaga o snapshot e exige digitar o nome; nos backups, apaga o backup e exige digitar o volume; nos agendamentos, apaga o agendamento e exige digitar o ID; nas imagens, apaga a imagem e exige digitar o volume |
| Proxmox | `l` | clona a máquina ou o modelo, com formulário, plano e confirmação |
| Proxmox | `m` | migra a máquina para outro nó, com formulário, plano e confirmação |
| Proxmox | `Tab` no plano de migração | aceita ou recusa a cópia dos discos locais e refaz o plano |
| Proxmox | `Tab` no plano de remoção | liga ou desliga a limpeza de backups agendados, réplicas e discos soltos |
| Proxmox | `u` | relê os servidores; o módulo também relê sozinho a cada 15 segundos |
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
| Docker | `Tab` | troca a coleção: containers, serviços, stacks, redes, volumes, imagens, nós, segredos e configs |
| Docker | `j` `k`, `↓` `↑` | escolhe o item da coleção |
| Docker | `Enter` | na coleção Stacks, abre o detalhe da stack (serviços, redes, configs, segredos e arquivo fonte) |
| Docker | `f` | na coleção Stacks, abre **Selecionar stacks** (`Espaço` marca, `Enter` escolhe candidato, `o` informa outro caminho, `s` salva com plano) |
| Docker | `m` | no detalhe da stack, alterna o painel **Mapa** (serviços, recursos e diferenças) |
| Docker | `l` | abre o painel de logs ao vivo do container ou serviço selecionado (inclusive no detalhe de uma stack; `p` pausa, `/` filtra, `Esc` volta) |
| Docker | `n` | na coleção Stacks, cria uma stack nova no editor do terminal (`$VISUAL`, `$EDITOR`, `nano` ou `vi`) e valida ao salvar |
| Docker | `e` | na coleção Stacks, edita o arquivo fonte da stack no editor do terminal e salva com `--base-sha256` após validar com `docker stack config` |
| Docker | `d` | na coleção Stacks, monta o plano e faz o deploy pelo arquivo fonte (`p` alterna `--prune` no plano) |
| Docker | `s` | para o container selecionado ou escala o serviço replicado selecionado; a primeira tecla monta o plano e a segunda executa |
| Docker | `S` | inicia o container selecionado, com plano e confirmação |
| Docker | `R` | reinicia o container selecionado, com plano e confirmação |
| Docker | `r` | reinicia o serviço do Swarm selecionado (`ForceUpdate`), com plano e confirmação |
| Docker | `x` | remove o container, o serviço avulso do Swarm, a stack (exige digitar o nome; `Tab` alterna apagar o arquivo), a imagem, o volume ou a rede selecionada, sem forçar, com plano e confirmação |
| Docker | `H` | abre o histórico de logs guardado pelo serviço: as fontes com retenção e espaço usado; `Enter` abre a fonte e lê as linhas, `e` liga a fonte ou troca a retenção, `d` desliga e `x` apaga (exige digitar o nome da fonte) |
| Docker | `a`, `p`, `D` | na coleção Nós, `a` troca a disponibilidade (`drain` exige digitar o hostname), `p` promove a manager e `D` rebaixa a worker (exige digitar o hostname) |
| Docker | `e`, `x`, `J` | na coleção Nós, `e` põe ou tira uma etiqueta, `x` remove um nó `down` (exige digitar o hostname) e `J` abre a entrada de máquinas (`Tab` troca `worker` e `manager`, `r` troca o token sem mostrá-lo) |
| Docker | `n`, `x`, `Enter` | nas coleções Redes, Volumes, Segredos e Configs, `n` cria um item com plano; em Segredos e Configs, `x` remove um item sem uso; `Enter` mostra quem usa a rede ou o volume, o segredo sem o valor e o conteúdo da config |
| Docker | `u` | relê as coleções; o módulo também relê sozinho a cada 5 segundos |
| Serviço | `k` | gera uma chave nova da API: a primeira tecla mostra o plano, `s` executa e a chave aparece uma vez |
| Serviço | `m` | gera uma URL nova do MCP, com o mesmo plano e confirmação; a URL aparece uma vez |
| Serviço | `p` | troca o PIN de 6 dígitos da conta: digitado duas vezes, enviado a `{{bin}} service reset-pin --pin-stdin` pela entrada padrão, e todas as sessões são encerradas |
| Serviço | `c` | abre o seletor dos 21 temas de cor da máquina e grava em `tui.palette` |
| Serviço | `u` | relê o estado do serviço |

No Tailscale, `Tab` troca a visão (spec 0049). **Serviços** lista o que o Serve publica e `a` abre o formulário de publicar (porta local, caminho, protocolo e porta na tailnet); `x` deixa de publicar o endereço escolhido. **Funnel** diz se a tailnet permite o Funnel e mostra cada endereço HTTPS; `f` abre ou fecha o endereço na internet, com um aviso que nomeia a URL e a porta. **Painel** (spec 0054) publica o SetupVibe pelo nome desta máquina na tailnet com o Tailscale Serve, só dentro da tailnet: mostra o estado, o endereço, o destino e a porta local e cada impedimento com o próximo passo; `espaço` liga ou desliga, e com outro destino no endereço planeja a substituição com `--replace`. **Configurações** mostra as opções de `tailscale set`; `espaço` liga ou desliga e `e` edita nome, exit node e rotas. Em **Esta máquina**, `c` conecta, `d` desconecta e `o` sai da tailnet, com o aviso de que o acesso pela tailnet cai. Toda ação passa pelo plano do `--dry-run`: a mesma tecla confirma e qualquer outra cancela. A chave de autenticação nunca aparece na tela.

As visões **Credencial** e **Rede** (spec 0117) ficam no fim do Tailscale, depois do diagnóstico. Na Credencial, `C` liga ou troca a credencial e `X` a remove, com o nome da rede digitado; o segredo entra num campo oculto e nunca volta à tela. Em **Esta máquina**, `e` coloca esta máquina na rede pela credencial (`tailscale enroll --yes --after 5`). Na Rede, `enter` mostra a máquina escolhida, `A` aprova, `V` liga ou desliga o vencimento da chave dela, `R` remove com o nome digitado, `t` prepara a etiqueta `tag:setupvibe` e `N` só mostra o command `tailscale key create --reveal`, porque a chave aparece apenas no terminal. `u` relê, `j` e `k` andam na lista e `Tab` troca a visão.

![Ajuda do Inventário da edição Omarchy, com as teclas da tela](../../docs/images/tui/omarchy-ajuda.png)

No Inventário, a primeira tecla `i` ou `r` monta o plano com `--dry-run` e
mostra os passos; a segunda executa. Qualquer outra tecla cancela o plano. As
ações rodam o CLI em outro processo, então a TUI e o CLI seguem um único
caminho de código.

![Plano de instalação na edição Omarchy: passos do --dry-run antes de confirmar](../../docs/images/tui/omarchy-plano.png)

![Instalação em andamento na edição Omarchy, com o medidor e os passos do log](../../docs/images/tui/omarchy-progresso.png)

![Resultado da instalação na edição Omarchy, concluída](../../docs/images/tui/omarchy-resultado.png)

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

**Inventário.** Categorias com nome, contagem `instalados/total` e barra fina à
esquerda; ferramentas em blocos de duas linhas à direita, com faixas alternadas:
marcador, nome em negrito e status à direita; embaixo, a descrição e a versão
fixada (ou instalada → fixada). Instalado, desatualizado e falhou pintam a
borda esquerda do bloco, e só desatualizado e falhou aparecem em selo cheio.
Acima da lista ficam as contagens da categoria e quantos itens estão marcados.
O filtro `s` reduz a lista a `todos`, `para instalar`, `instalados` ou
`com problema`, e o título mostra `visíveis/total` quando o filtro não é `todos`.
O painel com foco tem a borda de destaque e a seleção dele ganha fundo tingido;
`c`, `f` e `Tab` trocam o foco. O painel de detalhes mostra nome, id, descrição,
versão fixada, versão instalada, método, status e o site do item, ou o caminho
da outra cópia quando a ferramenta vem de outro gerenciador. O painel de detalhes
mostra só os botões das ações que o status permite: **Instalar** para
disponível, falhou e outro gerenciador, **Atualizar** para desatualizado,
**Remover** para instalado, desatualizado e falhou, além do botão **Enter Detalhes**; com itens marcados, os três
ficam, porque as teclas agem sobre os marcados. `Enter` (ou clicar em **Enter Detalhes**) abre o detalhe do item ocupando a área da lista, com nome, id, descrição, status explicado, versões fixada e instalada, método explicado, site, outra cópia e os botões das ações permitidas; `j` `k` rolam, `i`/`U`/`r` montam o plano no painel de baixo e `Esc` ou `Backspace` voltam à lista com o mesmo item selecionado. Ao lado das contagens acima da
lista, **Marcar visíveis** e **Filtro** fazem com o mouse o que `a` e `s` fazem. Durante `i` ou `r`, o
mesmo painel vira o progresso da execução: barra com passos concluídos e total,
segundos decorridos, os últimos passos com `✓` (ok), `✗` (falha) e `↷` (pulado),
e a mensagem de erro de cada falha, lida do log da execução. Ao terminar, a
borda fica verde ou vermelha; qualquer tecla volta aos detalhes.

A barra do módulo diz o que é o Inventário: o que a SetupVibe instala nesta
máquina, com versões fixadas. `e` troca a lista de ferramentas pela legenda dos
status, com os cinco status sempre explicados (instalado, desatualizado, falhou,
disponível e outro gerenciador) e gráfico, do sistema, do init e indisponível
quando a categoria tem itens com eles, cada um com a contagem. O detalhe
acrescenta o que quer dizer o status do item e uma frase simples do método de
instalação (mise, pacote do sistema, instalador oficial e os demais). Uma lista
vazia diz por que está vazia e que `s` troca o filtro.

![Inventário da edição Omarchy: categorias à esquerda, ferramentas e detalhes do item](../../docs/images/tui/omarchy-inventario-categorias.png)

![Inventário da edição Omarchy com um item marcado para instalar](../../docs/images/tui/omarchy-inventario.png)

![Inventário da edição Omarchy com o filtro de status em para instalar](../../docs/images/tui/omarchy-inventario-filtro.png)

![Categoria Shell do Inventário da edição Omarchy](../../docs/images/tui/omarchy-shell.png)

**Usuários.** O topo exibe o resumo de contas, shells ativos e pendências da
conferência. No Linux, use `/` para filtrar por nome ou UID. A tecla `n` abre
o modal **Criar usuário** com o painel de perguntas frequentes ao lado (ou
abaixo em terminais estreitos). Informe o nome, escolha entre **Sem sudo**,
**Sudo com senha** e **Sudo sem senha**, digite a senha local e repita-a. Para autorizar o login por SSH, cole a chave pública no campo opcional.
Use Tab para mudar de campo, as setas para escolher a permissão e Enter em
**Criar usuário** para aplicar. Esc cancela. Para conceder sudo a um usuário
existente, selecione o nome e tecle `s`.
Dê um duplo clique no nome ou pressione Enter para ver os dados da conta,
os grupos, as regras sudo e acionar `s` (atribuir sudo) ou `r` (remover sudo
sem senha após confirmação). Esc fecha os detalhes e volta à seleção.

![Usuários na edição Omarchy: contas Linux e checklist do usuário de trabalho](../../docs/images/tui/omarchy-usuarios.png)

![Ficha da conta ana na edição Omarchy: grupos, sudo e senha](../../docs/images/tui/omarchy-ficha.png)

![Diálogo Criar usuário na edição Omarchy](../../docs/images/tui/omarchy-criar-usuario.png)

**Doctor.** Os mesmos achados do `doctor`, agrupados em problemas, avisos e
itens aprovados, com o comando que resolve cada um. O texto dos achados e das
correções segue o idioma da TUI. `f` aplica as correções
seguras (pastas e bloco do shell) e deixa as demais para você decidir; um `[f]`
ao lado do comando indica que a correção é segura.

![Doctor na edição Omarchy: problemas, avisos e o comando que corrige cada um](../../docs/images/tui/omarchy-doctor.png)

**Logs.** As execuções em `~/.setupvibe/logs`, da mais nova para a mais antiga,
e os eventos de cada uma, com tempo, status, item e ação. A mensagem de erro
aparece abaixo de cada falha. Sem execução, o painel de eventos explica que
cada execução que muda a máquina grava um log com um evento por passo e pede
para escolher uma execução à esquerda.

![Logs na edição Omarchy: execuções e eventos da selecionada](../../docs/images/tui/omarchy-logs.png)

**Tailscale.** Esta máquina (estado traduzido, nome, DNS, IPs, tailnet, MagicDNS, versão,
expiração da chave, exit node, tags, rotas e recursos); serviços publicados com
serve e Funnel; avisos de saúde; teste de rede com `n` (UDP, IPv4, IPv6, UPnP,
NAT-PMP, PCP, NAT difícil, portal cativo e latência por relay); máquinas da
tailnet com sistema, IP, conexão direta ou por relay e último contato; detalhes
da máquina escolhida (IPs, usuário, endereço direto, tráfego e expiração).
Tudo vem do cliente local, sem a API da Tailscale.

![Tailscale na edição Omarchy: estado da tailnet e máquinas online](../../docs/images/tui/omarchy-tailscale.png)

**Sistema.** Ao vivo, a cada segundo: sistema (host, distribuição, kernel,
virtualização, variação, tempo ligado, usuário, shell, fuso e processos); CPU
total, histórico dos últimos 60 segundos, carga, temperatura quando há sensor e
uma barra por núcleo; RAM e swap com histórico; rede por interface (recebido e
enviado por segundo, totais e endereços); discos com uso, espaço livre e leitura
e escrita por segundo; os processos que mais usam CPU (PID, nome, CPU, memória e
RSS). O cartão do Início atualiza a cada 2 segundos; o módulo, a cada segundo.

O painel Histórico mostra a CPU e a memória das últimas 6 horas e dos últimos
7 dias, lidas do `service.db` com os mesmos pontos dos gráficos da web. Sem o
serviço instalado, o painel mostra o comando `setupvibe omarchy service install`.

![Máquina na edição Omarchy: CPU, memória, discos e rede ao vivo](../../docs/images/tui/omarchy-maquina.png)

**Sobre.** Binário, projeto, licença, créditos em duas linhas (nome e link; a
função embaixo) e os padrões que o binário segue (OpenCLI, MCP, exit codes
fixos, formato dos arquivos de dados). A descrição e os padrões seguem o idioma
da TUI.

![Sobre na edição Omarchy: versão, executável e créditos](../../docs/images/tui/omarchy-sobre.png)

### Proxmox

Abra o cartão Proxmox ou execute `{{bin}} tui --tab proxmox`. O módulo mostra os servidores Proxmox VE cadastrados com `{{bin}} proxmox connection add <name>` ou com a tecla `a`, com dezenove painéis: **Resumo** (VMs e containers ligados, CPU e RAM de cada nó), **Armazenamento** (uso por nó, num painel próprio a partir de 130 colunas e dentro do Resumo abaixo disso), **Servidores**, **Máquinas** (agrupadas por nó), **Detalhes**, **Snapshots**, **Backups**, **Agendamentos**, **Imagens**, **Rede**, **Armazenamentos** (as definições), **Acesso**, **Firewall**, **Cluster**, **Arquivos de cloud-init**, **Discos**, **Nó**, **Histórico** e **Grupos**. O estado de cada máquina aparece com símbolo e palavra: `●` ligado, `○` desligado, `◐` pausado, `◌` suspenso, `?` sem leitura e `◇` modelo.

O detalhe de um servidor mostra um estado só: **conectado**, **! sem permissão** ou a causa da falha. Sem permissão, ele traz os comandos com o ID do token e o papel (**PVEAuditor** para ver, **PVEAdmin** para gerenciar). Os botões ficam em cinco grupos, iguais aos da web: **Máquinas**, **Armazenamento**, **Backups**, **Rede** e **Avançado**. A VM onde o SetupVibe roda, reconhecida pelo MAC, leva **· esta máquina** na linha, e desligar, parar, reiniciar ou suspender ela pede o nome digitado.

`a` abre o formulário **Adicionar servidor**: onde o Proxmox está (**Pela rede** ou **Nesta máquina**), nome, endereço, identificador do token, segredo do token e certificado (**Verificar** ou **Aceitar sem verificar**). O segredo aparece como máscara e vai cifrado para o cofre. Com o certificado sem verificação, o servidor mostra o aviso `! TLS sem verificação`.

`p` abre o painel **Snapshots** da máquina, com o nome, a data em UTC, a descrição e a marca **com memória**. Num terminal baixo, ele ocupa o lugar dos detalhes, e `Esc` volta. `n` pede nome e descrição e, numa VM ligada, oferece guardar a memória. `b` volta a máquina ao snapshot e descarta o que mudou depois dele; `d` apaga o snapshot. Os dois pedem o nome digitado.

`l` abre o formulário de clone: nome, ID (já com o próximo livre), tipo (**Completo** ou **Ligado ao modelo**), nó e armazenamento. No fim, a máquina nova fica selecionada. `d` sobre uma máquina desligada mostra os discos que serão apagados e pede o ID. No plano, `Tab` liga a limpeza dos backups agendados, das réplicas e dos discos soltos.

`M` cria uma máquina. A tela pergunta **O que criar**, VM ou container, e abre o formulário. O nó vem primeiro, só entre os que estão online, porque ele define os armazenamentos, as imagens e as bridges oferecidas. Os dois tipos pedem nome, ID (vazio usa o próximo livre), núcleos, memória, armazenamento, tamanho do disco, bridge, **Início automático** e **Ligar depois de criar**. A VM tem ainda **ISO**, **Sistema**, **Firmware** e **Agente do QEMU**. O container tem **Template**, swap, endereço (**DHCP** ou **Fixo**, com gateway), **Chave pública**, **Privilegiado** e **Aninhamento**. Use `PgUp` e `PgDn` para rolar o formulário.

Se o nó não tem template de container, a tela manda baixar um em **Imagens**, na tecla `y`, e `Enter` lê de novo. O plano avisa quando a VM não tem mídia de instalação e quando o container não tem chave pública. `Esc` no plano volta ao formulário com o que você digitou. Depois de uma falha, `Enter` também volta, menos quando a tarefa ainda está rodando no Proxmox. No fim, a máquina nova fica selecionada.

`i` numa máquina altera núcleos, memória, swap (só em container), nome, descrição e início automático, e envia só o que mudou. Se ela não está desligada, núcleos e memória podem valer só depois de reiniciar, e o plano avisa. Uma descrição com várias linhas passa a ter uma só quando você a muda aqui. `r` aumenta um disco: `+10` soma 10 GiB e `50` é o tamanho final. O disco não diminui depois e, numa VM, a partição de dentro é aumentada à parte.

`b` numa máquina abre os discos. A tela pergunta **O que fazer**. **Adicionar** pede o armazenamento e o tamanho em GiB. A VM tem ainda **Barramento**, **SSD** e **Descarte**, e o container, **Caminho de montagem** e **Entra no backup**. **Mover** pede o disco e o armazenamento de destino, no mesmo nó. A VM tem ainda **Formato**. O volume antigo fica guardado como disco sem uso, a menos que você escolha apagar. Uma VM pode ficar ligada, mas um container precisa estar desligado. **Remover** lista os discos que podem sair, sem o de boot, o principal do container e o CD. O volume fica guardado como disco sem uso. Com **Apagar o volume**, ou num disco sem uso, os dados são apagados e a tela pede o ID da máquina.

`t` numa VM abre a mídia do leitor de CD. Escolha uma ISO do nó ou **Sem mídia**, que deixa o leitor vazio. Se a VM tem mais de um leitor, a tela pergunta qual. Se não tem nenhum, o leitor é criado, e numa VM que não está desligada ele pode aparecer só depois de reiniciar. Sem nenhuma ISO no nó, a tela mostra como trazer uma pelas **Imagens**.

`U` numa VM abre a ordem de boot, com discos, CD, rede, USB e PCI. `Espaço` põe ou tira um dispositivo, `+` sobe e `-` desce. Com o mouse, o clique na linha põe ou tira, e as setas `▲` `▼` movem. A ordem nova vale no próximo início, e o plano avisa quando nenhum disco está nela. Os detalhes de uma VM mostram a mídia e a ordem de boot.

`,` numa VM, ou o botão **[,] Cloud-init** dos detalhes, abre o cloud-init. O painel mostra a unidade, o usuário, se há senha, as chaves, a rede de cada placa, o DNS, o domínio e o que falta na imagem. As ações são **Editar**, **Regenerar imagem**, **Ver configuração** e **Remover unidade**; numa VM sem unidade, **Editar** e **Adicionar unidade**. No formulário, `Espaço` marca uma chave, `a` marca todas, `n` nenhuma, e **Chave nova** recebe o texto de um arquivo `.pub`. Cada placa tem o IPv4 e o IPv6, com endereço e gateway quando são fixos. Não há campo para criar senha, só **Tirar a senha**, que aparece quando há uma gravada. No fim, há um campo para cada arquivo próprio: `user`, `network`, `meta` e `vendor`. O arquivo `user` troca o usuário, a senha e as chaves dos campos acima, e **nenhum** volta aos valores gerados pelo Proxmox. A imagem é refeita depois de gravar, e a VM a lê no próximo início. **Ver configuração** mostra o usuário, a rede e os metadados gerados, com a senha oculta.

`.` numa máquina, ou o botão **[.] Console** dos detalhes, abre o console dela. Nos servidores, `.` ou **[.] Shell do nó** abre o shell de um nó e, quando há mais de um, pergunta qual. A tela mostra antes a tecla de saída, o estado, o command e o endereço para o navegador. `Enter` entrega o terminal inteiro à sessão, e no fim a TUI volta com a mesma seleção e o resultado. A tecla de saída é `Ctrl+]` pela API; na conexão local, `Ctrl+O` numa VM e `Ctrl+A` e depois `q` num container, ou `exit` quando ele usa `cmode: shell`. Num container que pede login, a tela avisa que, se ele foi criado sem senha, a entrada é pelo nó, com `pct enter <vmid>`. Quando não há console de texto, como numa máquina desligada, num modelo ou numa VM sem porta serial, a tela diz o motivo e o que fazer. A linha **Console** dos detalhes diz o que a máquina oferece.

`w` numa máquina abre as placas de rede, com **Adicionar**, **Alterar** e **Remover**. O formulário traz a bridge, a VLAN e o firewall. A VM tem ainda o modelo, e o container, o endereço e o gateway. Ao alterar, só vai o que mudou, e o MAC fica. Numa máquina que não está desligada, a mudança pode cortar o acesso a ela, e o plano avisa.

`;` abre a **Rede** de um nó, no lugar das máquinas, com as interfaces agrupadas por tipo, o detalhe da escolhida e as **Pendências**, com a diferença que o Proxmox calculou. A lista já traz os valores pendentes. `◆ gerência` marca a interface por onde o nó é alcançado, `! pendente`, a que tem mudança por aplicar, e `◇ somente leitura`, Open vSwitch e SDN. `←` e `→` trocam de nó, `f` filtra por tipo e `Tab` alterna entre as interfaces e as pendências. `n` cria uma bridge, uma VLAN ou um bond, `i` altera e `d` remove. Essas três só gravam a mudança: `a` aplica tudo o que está pendente no nó, e `x` descarta, também o que foi mudado no próprio Proxmox. O plano das duas mostra a diferença inteira, e, se ela mudar antes da confirmação, nada é enviado. Alterar ou aplicar algo que toca a gerência pede o nome do nó digitado, e a gerência não tem **Remover**. Uma placa física só muda comentário, MTU e início, e nada muda nela quando recebe o endereço por DHCP. Quando a conexão não sabe o que está pendente, como numa conexão local com outro nó do cluster, aplicar e descartar não aparecem. Abaixo de 110 colunas, o detalhe fica dentro da lista.

`=` abre os **Armazenamentos** do servidor, no lugar das máquinas, com o tipo, o conteúdo, os nós, o estado e o uso de cada um. O detalhe mostra o uso em cada nó, os campos e quem usa: máquinas, volumes e agendamentos. `◆ sistema` marca o `local`, `◇ compartilhado`, o que os nós dividem, e `▪ somente leitura`, tipos como Ceph. `n` pergunta o tipo e abre o formulário dele, `i` altera e `d` remove só a definição: os dados ficam onde estão. A senha de um Proxmox Backup Server ou de um CIFS com usuário aparece como pontos, vai só para o Proxmox e é pedida de novo depois de uma falha. Uma conexão local não aceita senha, então nela o CIFS entra como visitante e o Proxmox Backup Server é recusado. Desligar um armazenamento, ou tirá-lo de um nó, com máquinas ligadas que têm disco nele pede o nome digitado. O `local` e os que têm disco de máquina não são removidos. `f` filtra por tipo, `u` relê e `Esc` limpa o filtro ou volta às máquinas. Num terminal estreito, a barra pode não mostrar `=`, mas a tecla funciona e está na ajuda, em `?`.

`-` abre o **Acesso** do servidor, no lugar das máquinas, com cinco listas: **Usuários**, **Grupos**, **Papéis**, **Tokens** e **Permissões**. `←` e `→` trocam de lista. `n` cria, `i` altera e `d` remove ou, nas permissões, tira. Numa permissão, `i` muda só **Propagar**. `◆ esta conexão` marca o usuário e o token que o SetupVibe usa, que não são removidos. Num usuário ou token, `p` abre as **Permissões efetivas**, com a soma de grupos, papéis e caminhos; nela, `/` pede um caminho. A senha só existe na criação de um usuário do realm `pve` e aparece como pontos. O **Segredo do token** aparece uma única vez, no resultado, e some ao sair da tela: copie na hora ou use **Guardar como conexão**, que o leva direto para o cofre. Uma mudança que pode tirar o acesso do SetupVibe pede o nome da conexão digitado. `/` filtra a lista, `u` relê e `Esc` limpa o filtro ou volta às máquinas. Num terminal estreito, a barra pode não mostrar `-`, mas a tecla funciona e está na ajuda, em `?`.

`[` abre o **Firewall** do servidor, no lugar das máquinas. Ele começa no datacenter: `l` passa para o nó e para a máquina que estava selecionada, e `o`, para outro nó. O datacenter tem as listas **Regras**, **Grupos**, **Aliases**, **Conjuntos de IP** e **Opções**; a máquina não tem grupos, e o nó só tem regras e opções. `←` e `→` trocam de lista. O topo diz se o firewall está ligado, as políticas e se a gerência está coberta, e avisa quando as regras não valem. `◆ cobre a gerência` marca a regra que deixa o SetupVibe entrar pela porta 8006. `n` cria, `i` altera e `d` remove. `w` liga ou desliga a regra ou, em **Opções**, o próprio firewall. A primeira regra que casa decide: `<` sobe a regra e `>` a desce. Num grupo, `Enter` abre as regras dele, e `Esc` volta. Num conjunto, `e` põe um endereço e `x` tira. `r` mostra o log do nó ou da máquina. Se a lista mudou depois da leitura, nada é enviado e ela é lida de novo. Uma mudança que pode fechar a porta 8006 mostra o motivo e pede o nome da conexão digitado; em `Tab`, a tela oferece a regra de gerência já preenchida. Num terminal estreito, a barra pode não mostrar `[`, mas a tecla funciona e aparece na ajuda, em `?`.

`]` abre o **Cluster** do servidor, no lugar das máquinas. O topo diz o nome, se há quórum e quantos votos estão presentes. São quatro listas: **Nós**, **Alta disponibilidade**, **Grupos** e **Opções**, e `←` e `→` trocam de uma para outra. Num servidor sozinho, só aparecem **Nós** e **Opções**. Sem quórum, a tela avisa que a alta disponibilidade está parada e que o Proxmox recusa as mudanças.

Em **Nós**, `n` cria um cluster e `e` abre **Entrar num cluster**. Num servidor que já está em um, `e` mostra os **Dados de entrada** para outro nó. A entrada nunca é enviada: o plano traz os avisos e o `pvecm add` para rodar no nó, e nenhuma tela pede a senha dele. `d` remove um nó desligado. O nó da conexão e um nó online não são removidos, e a tela diz o motivo. Criar um cluster e remover um nó só rodam por uma conexão local e pedem o nome digitado; por um token, a tela mostra o `pvecm` que faz o mesmo.

Em **Alta disponibilidade**, cada máquina mostra o estado pedido e o atual. `n` põe uma máquina, `i` altera o estado, o grupo e os limites, `m` migra, `r` realoca e `d` tira. Realocar desliga a máquina e a liga no outro nó. O Proxmox põe a mudança na fila: acompanhe pelo estado atual. Em **Grupos**, `n` cria, `i` altera e `d` remove um grupo sem uso. O Proxmox VE 9 não tem mais grupos, e a lista diz onde ver as regras de afinidade. Em **Opções**, `i` abre as opções do datacenter, e um campo vazio volta ao padrão.

`/` filtra a lista, `u` relê e `Esc` limpa o filtro ou volta às máquinas. A barra dos servidores só mostra `]` acima de 200 colunas, mas a tecla funciona em qualquer largura e está na ajuda, em `?`.

`y` abre o painel **Imagens** do servidor, no lugar das máquinas, com as ISOs, os templates e as imagens de disco. `Tab` volta aos servidores, e `f` filtra por **Tipo**. `n` baixa uma imagem: em **Origem**, escolha **URL** ou **Catálogo**, e o nó baixa o arquivo pela rede dele. Uma URL que termina em `.qcow2`, `.raw` ou `.vmdk` baixa uma imagem de disco, e só aparecem os armazenamentos que a aceitam. Para um `.img` de disco, escolha **Disco** em **Tipo** e dê um nome com a extensão do formato. Um template que o nó já tem não aparece no catálogo. Se o catálogo está vazio, a tela manda rodar `pveam update` no nó. `d` apaga a imagem e pede o volume digitado; o plano cita as VMs que a têm no CD e os modelos feitos dela. No download, a soma de conferência só existe na web, no CLI e no MCP. `e` abre **Enviar imagem**, que leva um arquivo desta máquina ao armazenamento: informe o **Arquivo**, o nó, o armazenamento, o tipo, o **Nome no servidor** e, se quiser, a **Verificação** pela soma. O plano mostra o espaço livre e avisa se o arquivo já existe: digite o nome para trocar. O envio mostra o percentual e os bytes. `x` pergunta se é para cancelar, e outro `x` cancela. A cópia de uma conexão local não informa o andamento e não pode ser cancelada. `t`, numa imagem de disco, abre **Criar modelo**, com nome, ID, armazenamento, memória, núcleos, bridge e **Disco (GiB)**. Se uma etapa falha, o resultado mostra o que rodar para terminar ou para apagar a VM.

`\` abre os **Arquivos de cloud-init** do servidor, no lugar das máquinas, com o tamanho e quem usa cada um. O detalhe mostra o caminho no nó e o conteúdo, com as senhas e as chaves privadas ocultas. Nenhuma tecla as revela: para isso, use `{{bin}} proxmox snippet show <volume> --reveal` no terminal. `n` abre **Novo arquivo**, `i` atualiza e `d` remove. O conteúdo vem de um arquivo desta máquina, de até 1 MiB, e não aparece na tela. Trocar um arquivo que existe e remover um em uso pedem o nome digitado. Por token, o conteúdo não aparece e as teclas `n` e `i` ficam desligadas, com o caminho em que gravar o arquivo no nó. Uma lista vazia por token pode ser falta de `Datastore.Allocate` no armazenamento. `/` filtra, `u` relê e `Esc` limpa o filtro ou volta às máquinas.

`'` abre os **Discos** do servidor, no lugar das máquinas. Em **Discos físicos**, cada linha traz modelo, tamanho, tipo, uso, saúde e desgaste, e o detalhe, o número de série, as partições e o SMART. O desgaste é a parte da vida do disco que já foi gasta: o aviso sai a partir de 75%, e o erro, em 90%. O disco do sistema aparece com `◆` e sem ações. `←` e `→` levam aos **Pools**, com o espaço, a saúde e o armazenamento sobre cada um, e, num ZFS, o estado de cada disco. `n` abre **Novo pool**: escolha o tipo, os discos sem uso, que nunca vêm marcados, e, num ZFS, o **Nível do ZFS**. **Armazenamento** registra o pool no Proxmox com o mesmo nome. O plano mostra a série de cada disco, e a execução é recusada se ele mudar. `i` grava uma GPT num disco sem uso, o que um pool novo não pede. `d` limpa um disco e pede o caminho digitado, ou remove um pool e pede o nome. Na remoção, **Tirar armazenamento** tira o registro dele no Proxmox, e **Limpar os discos** libera os discos. Por token, a limpeza mostra só o aviso e o comando para rodar no nó, porque o Proxmox só a aceita do próprio `root@pam`. `f` mostra só os discos sem uso, `/` filtra, `u` relê e `Esc` limpa o filtro ou volta às máquinas.

`` ` `` abre o **Nó**, no lugar das máquinas: o da máquina selecionada ou, nos servidores, o primeiro online. `←` e `→` mudam entre sete partes, e `o` vai a outro nó. O **Resumo** traz os medidores de CPU, memória, swap e disco do sistema e os avisos: serviço com falha, certificado perto de vencer, kernel à espera do reinício, atualizações pendentes e repositório enterprise sem assinatura. Nele, `b` reinicia e `d` desliga o nó. O plano mostra as máquinas ligadas, o que acontece com elas e o quórum, e a tela pede o nome do nó digitado. Em **Serviços**, `s` inicia, `x` para, `r` reinicia, `e` recarrega e `/` filtra. Os marcados com `◆ essencial` nunca param, e o plano dos outros pedidos sobre eles só segue depois de `Tab`, que aceita a queda da conexão. `Tab` também aceita a perda do quórum, no plano da energia. Em **Atualizações**, `r` lê de novo a lista e `i` mostra como instalar; a tela não instala nada. O detalhe traz as novidades do pacote. Em **Rede e hora**, `i` altera o DNS e `z`, o fuso. **Certificados** mostra os dias que faltam, com aviso abaixo de 30. **Registros** traz as últimas linhas, com os segredos ocultos: `f` escolhe linhas, período e serviço, e só `u` lê de novo. Em **Tarefas**, o detalhe traz o registro da escolhida, e `f` mostra só as que têm erro. `.` abre o shell do nó, onde você instala as atualizações. Se a conexão passa pelo nó que reiniciou, a tela diz **Conexão perdida** e espera ele responder. Num teclado com acento morto, aperte `` ` `` e depois espaço. `u` relê e `Esc` volta às máquinas.

`%` abre o **Histórico** do que está selecionado, na largura toda e no lugar das máquinas: a máquina, o armazenamento ou o nó. `←` e `→` mudam entre três partes. **Uso** traz um gráfico por métrica, com o último valor, a tendência, o mínimo, a média e o máximo. Um `·` na base é um trecho sem dado, como o de uma máquina desligada, e não conta como zero. `p` troca o período (**Hora**, **Dia**, **Semana**, **Mês** e **Ano**), `v` alterna **Média** e **Máximo**, e `o` vai a outro nó ou armazenamento. **Maiores consumidores** ordena as máquinas: `m` escolhe CPU, memória, rede ou disco, `n` alterna entre todos os nós e só um, e `Enter` abre a máquina na lista. **Previsão** diz quando cada armazenamento enche, sempre pelo ritmo do último mês. É uma estimativa, e com menos de uma semana de leituras a tela diz **histórico insuficiente**. `Enter` abre o uso do armazenamento. A tela só lê: `u` relê e `Esc` volta às máquinas.

`#` abre o painel **Grupos**, no lugar das máquinas, com duas abas trocadas por `←` e `→`: **Pools** e **Etiquetas**. Em **Pools**, cada linha traz o nome, o comentário e as contagens de VMs, containers e armazenamentos, e o detalhe lista os membros e o uso somado de CPU, memória e disco. `n` cria um pool, `i` edita o comentário, `e` põe membros (com `Tab` no plano para mover um guest que já está em outro pool), `r` tira membros e `d` remove um pool vazio pedindo o nome digitado. Em **Etiquetas**, cada etiqueta mostra a contagem e a cor do datacenter em texto, junto das regras de uso; `Enter` filtra a lista de máquinas pela etiqueta, `t` põe e `w` tira. Em qualquer pool ou etiqueta, `S` liga, `s` desliga, `x` para à força, `R` reinicia e `z` suspende em grupo.

Na lista de máquinas, `Space` (Espaço) marca ou desmarca uma máquina, `*` marca ou desmarca todas as visíveis e `Esc` limpa a seleção. Com máquinas marcadas, a barra oferece `S`, `s`, `x`, `R`, `z` e `@`, que abre o formulário de pôr ou tirar etiqueta (também disponível sem marcação para a máquina focada). O plano lista cada alvo e cada máquina excluída com o motivo; máquinas pausadas ficam fora de `S` (ligar) e modelos nunca entram. Desligar, parar, reiniciar e suspender em grupo exigem a quantidade exata digitada, e o progresso e o resultado aparecem por máquina. Na aba **Resumo** do painel **Nó** (`` ` ``), `S` liga todas as máquinas do nó (com `Tab` para `--force`, já que sem ele o Proxmox liga só as de início automático), `x` desliga todas e `m` migra todas para outro nó; `x` e `m` pedem o nome do nó digitado.

![Grupos do Proxmox na TUI: pools de recursos, membros e uso somado](../../docs/images/tui/linux-proxmox-grupos.png)

![Etiquetas do Proxmox na TUI: etiquetas em uso, cores e regras do datacenter](../../docs/images/tui/linux-proxmox-etiquetas.png)

![Plano de ação em grupo no Proxmox na TUI: seleção múltipla, alvos e excluídas](../../docs/images/tui/linux-proxmox-grupo-plano.png)

`o` abre o painel **Backups** da máquina, com a data em UTC, o tamanho, o armazenamento, as notas, o volume e a marca `✓ protegido` ou `○ sem proteção`. Num terminal baixo, ele também ocupa o lugar dos detalhes. Com o foco nele, `n` abre o formulário do backup: armazenamento, como copiar (**Sem parar**, **Pausar** ou **Desligar**), compressão, notas e **Proteger**. `r` restaura numa máquina nova ou, em **Substituir**, por cima da atual, que precisa estar desligada, perde os discos e tem o ID pedido. `i` altera as anotações e a proteção; tirar a proteção pede o volume digitado. `d` apaga o backup e pede o volume digitado. A lista é relida a cada 60 segundos, no máximo, com `u` e depois de cada ação.

`h` abre o painel **Agendamentos** do servidor, no lugar das máquinas. Cada agendamento mostra o ID, o horário em palavras, as máquinas, a retenção, a próxima execução em UTC e o estado, `●` ligado ou `○` desligado. A faixa `! Sem backup agendado` cita as máquinas fora de todo agendamento, e o detalhe traz **Cobre hoje**, com as máquinas do agendamento escolhido. A lista é relida com os servidores.

No painel **Agendamentos**, `n` cria, `i` altera, `w` liga ou desliga e `r` roda agora. `d` apaga e pede o ID digitado; os backups já feitos ficam. O formulário pede o horário, no relógio do servidor (as setas trazem exemplos), o armazenamento e as máquinas: **Escolher**, **Todas** ou **Pool**. Ao criar, as que estão sem backup agendado já vêm marcadas. `Espaço` marca, `a` marca todas e `n` limpa. A retenção pode ser **Do armazenamento**, **Todos** ou **Quantidade**, com números para Últimos, Horas, Dias, Semanas, Meses e Anos. O que passa dela é apagado a cada execução, menos os backups protegidos. Há ainda o nó, como copiar, a compressão, o modelo de anotações, o comentário e **Ligado**. Um texto com várias linhas passa a ter uma só quando você o muda aqui.

`r` num agendamento faz os backups dele na hora, sem mudar o horário. O plano mostra as máquinas de cada nó, o que fica de fora e se a retenção apaga backups antigos. Os nós rodam um por vez, e uma falha não para os seguintes. No fim, a tela mostra o resultado de cada nó, como em `falhou em 1 de 2 nós`.

`m` nas máquinas abre a migração: nó de destino e armazenamento. Uma VM ligada muda sem desligar, e um container ligado reinicia. Quando a VM tem discos locais, o plano os mostra, e `Tab` aceita a cópia deles.

Todas as ações, menos o console, rodam o command `proxmox` com `--dry-run` e mostram o plano: a mesma tecla confirma e qualquer outra cancela. Parar à força pede o ID da máquina, e remover um servidor pede o nome dele, porque a primeira corta a energia e a segunda apaga o token guardado. Só aparecem as ações que o estado permite: um modelo não tem ação de energia nem snapshot novo, mas pode ser clonado, alterado e removido, só não muda discos, placas, mídia nem ordem de boot, e container não tem `z`, `v`, mídia, ordem de boot nem cloud-init. A ação continua se você sair da tela, e o resultado traz o identificador da tarefa no Proxmox.

Um servidor com falha mostra a causa e o que fazer, e os outros seguem visíveis. A web tem o mesmo módulo em `/proxmox`, com os mesmos dados e ações; o console de texto só abre no terminal, e a web dá o endereço e o command.

### Ansible

Abra o cartão **Ansible** ou execute `{{bin}} tui --tab ansible`. O módulo cuida dos projetos Ansible registrados nesta edição: máquinas, segredos cifrados, chaves, diagnóstico, playbooks, histórico, Galaxy, módulos, conferência e modelos. Quem nunca usou o Ansible encontra os termos e um exemplo completo na página de conceito Ansible.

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

### Docker

Abra o cartão 0 ou execute `{{bin}} tui --tab service`. O módulo **Serviço** (`service`) mostra o que `{{bin}} service status` e `{{bin}} service url` respondem: se o serviço está instalado e rodando, os endereços (os do serviço em execução; com ele parado, os das chaves `service.host` e `service.port`, com a nota `das configurações: o serviço não está rodando`), se a conta existe (com o código de configuração enquanto ela não existe), os acessos da API e do Docker, a chave da API e a URL do MCP só pelo prefixo e o tema de cores ativo da máquina com amostra truecolor. `k` roda `{{bin}} service api-key create` e `m` roda `{{bin}} service mcp-url --rotate`: a primeira tecla mostra o plano, `s` confirma e qualquer outra tecla cancela. A chave ou a URL nova fica na tela até o `Enter` e é apagada dela em seguida. `p` pede o PIN novo de 6 dígitos duas vezes, recusa na tela o que não tem 6 dígitos e o entrega a `{{bin}} service reset-pin --pin-stdin` pela entrada padrão, nunca na linha de comando; um PIN fraco volta com a mensagem do command. `c` abre o seletor dos 21 temas de cor e grava em `tui.palette`. Em uma versão sem um desses commands, a tecla correspondente não aparece. A web tem os mesmos dados e ações em **Configurações** (`/settings`, incluindo **Aparência** em `/settings/appearance`).

Abra o cartão 9 ou execute `{{bin}} tui --tab docker`. O módulo mostra o Docker local em nove coleções, trocadas com `Tab`: **Containers** (ID curto, nome, imagem, estado com símbolo, situação, portas, CPU, memória e criação), **Serviços** do Swarm (modo, réplicas e imagem), **Stacks** do Swarm (serviços, réplicas, origem do arquivo e última gravação), **Redes** (driver, escopo e containers), **Volumes** (driver, montagem e o tamanho medido pelo serviço, ou `medindo`), **Imagens** (tags, tamanho, criação e uso), **Nós** do Swarm (papel, disponibilidade, estado e líder), **Segredos** (nome e serviços, nunca o valor) e **Configs** (tamanho e serviços). A tecla `H` abre o histórico de logs guardado pelo serviço. O painel de baixo mostra os campos do item selecionado.

As ações seguem o padrão do Inventário: a primeira tecla (`s`, `S`, `R`, `r`, `d` ou `x`) roda o command `docker` com `--dry-run` e mostra o plano; a mesma tecla de novo executa; qualquer outra tecla cancela. Em containers, `s` para, `S` inicia e `R` reinicia. Em serviços do Swarm, `s` pede a quantidade de réplicas para escalar (recusa serviços globais), `r` reinicia incrementando `ForceUpdate` e `x` remove serviços avulsos (recusa serviços que pertencem a uma stack). Em stacks do Swarm, `f` abre **Selecionar stacks** (`Espaço` marca ou desmarca, `Enter` mostra os arquivos fonte candidatos, `o` pede outro caminho e `s` grava a seleção com plano e confirmação), `Enter` abre o detalhe (com `m` para alternar o painel **Mapa** e `l` para os logs do serviço selecionado), `n` cria uma stack nova, `e` edita o arquivo fonte no editor do terminal (`$VISUAL`, `$EDITOR`, `nano` ou `vi`) validando com `docker stack config` na pasta do arquivo e gravando com `--base-sha256` (oferecendo recarregar se o arquivo mudou por fora), `d` faz o deploy pelo arquivo fonte (`p` alterna `--prune` no plano) e `x` remove exigindo digitar o nome da stack (`Tab` alterna apagar a pasta do SetupVibe; arquivos fonte adotados nunca são apagados). `x` também remove container, imagem, volume ou rede, sempre sem forçar. Em containers e serviços, `l` abre os logs ao vivo no painel de detalhes, com `p` para pausar ou retomar, `/` para filtrar texto e `Esc` para voltar à lista. As ações rodam o CLI em outro processo, o mesmo caminho da web e do `{{bin}} docker`.

Com o acesso ao Docker desligado nas configurações do serviço, o módulo mostra o aviso da web e não abre o socket. Sem Docker na máquina, mostra o comando `{{bin}} install docker` da edição. A web tem o mesmo módulo, em `/docker`, com os mesmos dados e ações, incluindo **Selecionar stacks do servidor** (`/docker/stacks/fontes`) e o **Mapa da stack** (`/docker/stacks/:name/mapa`), além das abas **Serviços**, **Mapa** e **Arquivo fonte** no detalhe.

![Módulo Docker da edição Omarchy: containers com estado, portas e detalhes do selecionado](../../docs/images/tui/omarchy-docker.png)

![Plano de parar um container no módulo Docker da edição Omarchy, antes de confirmar](../../docs/images/tui/omarchy-docker-plano.png)

![Módulo Docker da edição Omarchy com o acesso ao Docker desligado no serviço](../../docs/images/tui/omarchy-docker-desligado.png)

![Nós do Swarm no módulo Docker da edição Omarchy, com papel, disponibilidade e líder](../../docs/images/tui/omarchy-docker-nos.png)

![Plano de esvaziar um nó do Swarm na edição Omarchy, com o hostname a digitar](../../docs/images/tui/omarchy-docker-esvaziar.png)

![Formulário de um segredo novo do Swarm na edição Omarchy](../../docs/images/tui/omarchy-docker-segredo.png)

![Histórico de logs do Docker na edição Omarchy: fontes, retenção e espaço usado](../../docs/images/tui/omarchy-docker-historico.png)

![Linhas guardadas de um dia na edição Omarchy, filtradas por texto e saída](../../docs/images/tui/omarchy-docker-historico-dia.png)

### Máquinas

Abra o cartão **Máquinas**, execute `{{bin}} tui --tab machines` ou grave a tela inicial com `{{bin}} config set tui.initialTab machines`. O módulo Máquinas (`machines`, specs 0118, 0119 e 0122) mostra as outras máquinas que você administra por SSH, em duas visões trocadas com `Tab`, **Lista** e **Chaves**. Sem máquinas cadastradas, a tela abre com um começo guiado explicando para que o módulo serve, o que ter em mãos e como adicionar (`n`) ou importar (`i`). Na lista, cada máquina traz estado com símbolo e palavra, endereço, usuário, etiquetas, origens e uma segunda linha com o próximo passo (`nextStep`); a partir de 100 colunas, o detalhe e o plano ficam ao lado. Na Lista de Máquinas, `n` adiciona (o primeiro campo **Colar comando ou endereço** entende `ssh usuario@endereco -p porta -i chave`, `usuario@endereco:porta`, `ssh://` e IPv6 sem executar nada, recusa sinais de shell, avisa o que ignorou, e a ajuda acompanha o campo em foco), `i` importa (primeiro a prévia, depois a escolha), `e` edita, `R` tira da lista com o nome digitado, `c` confirma a identidade SSH, `u` lê o estado agora, `espaço` marca, `a` marca todas, `t` instala o Tailscale nas marcadas, `w` passa para o endereço da rede Tailscale, `k` instala uma chave, `s` abre o terminal SSH, `x` roda um comando nas marcadas (com plano e painel de saída com rolagem), `U` atualiza pacotes em Debian e Ubuntu, `B` reinicia exigindo digitar o nome de cada máquina e protegendo o quórum do Swarm, `I` instala o SetupVibe remote, `G` gera o inventário do Ansible com a diferença, `h` abre o histórico de ações e `Enter` abre o detalhe; no detalhe, o próximo passo aparece com a explicação e a tecla que o resolve (`c`, `k`, `u`, `Enter`, `s`, `U` ou `t`), `j` anda pelos vínculos e `g` abre o módulo do vínculo (Docker, Ansible, Proxmox ou Tailscale).

Nas Chaves de Máquinas, `n` cria uma chave nova e `X` tira uma chave de uma máquina. Abrir o terminal (`s`), criar uma chave e instalar uma chave numa máquina que só aceita senha suspendem a tela e entregam o terminal ao `ssh` ou ao `ssh-keygen`, que pedem a frase e a senha; a TUI volta quando o programa termina e nunca vê os dois valores. A senha do sudo e a senha da conta nova do `remote init` entram em campos ocultos e saem da memória ao fim da ação.

Toda ação mostra antes o plano do `--dry-run`: a mesma tecla confirma e qualquer outra cancela. Identidade trocada interrompe, sem opção para ignorar ([Máquina com identidade SSH trocada](troubleshooting.md#máquina-com-identidade-ssh-trocada)). Tirar da lista não muda nada no servidor. A web tem o mesmo módulo em `/machines` (incluindo `/machines/runs`, `/machines/update`, `/machines/reboot` e `/machines/ansible-inventory`, com o command da CLI para copiar onde não há terminal).

## Máquinas virtuais

Abra o cartão 8 ou execute `{{bin}} tui --tab qemu`. O módulo existe na
edição Omarchy; nas edições Windows e WSL, o mesmo módulo aparece como **WSL**,
com as distribuições do host, e abre com `--tab wsl`. Nas outras edições,
`--tab qemu` abre o Início.

![Tela QEMU da edição Omarchy: lista à esquerda e detalhes da instância selecionada](../../docs/images/tui/omarchy-qemu.png)

A linha de estado mostra o host: KVM disponível, ferramentas que faltam ou o
comando `init` que prepara a máquina. Abaixo, dois painéis com o título dentro
da borda. À esquerda, as VMs em blocos de duas linhas: nome em negrito, estado
com símbolo, cor e palavra (`● ativa`, `○ parada`), vCPUs e memória. À
direita, os detalhes da VM escolhida: fase, vCPUs, memória, ISO, disco, PID e a
porta SSH local. O painel com foco tem a borda de destaque.

![Tela QEMU da edição Omarchy sem instâncias](../../docs/images/tui/omarchy-qemu-vazio.png)

![Tela QEMU da edição Omarchy filtrada por nome](../../docs/images/tui/omarchy-qemu-filtro.png)

`Tab` ou `Enter` abre as ações da VM: status, iniciar, parar, console,
provisionar, ejetar a ISO, remover a VM e remover a VM com o disco, seguidas de
doctor, `init`, listar e baixar ISOs e criar uma VM. As leituras rodam na
hora. As ações que mudam a máquina pedem os campos necessários e mostram o
**plano**: os passos reais do `--dry-run`, o comando equivalente e o aviso da
ação. `s` confirma; `Esc` ou `n` cancela sem executar nada. Durante a
execução, só as teclas globais agem e o painel mostra o progresso com o tempo decorrido; ao terminar, o
resultado com `✓` ou `✗` e a lista é relida. O console suspende a TUI e volta
a ela quando você sai.

![Ações da instância parada na tela QEMU da edição Omarchy](../../docs/images/tui/omarchy-qemu-acoes.png)

![Formulário Criar VM na tela QEMU da edição Omarchy, campo 1 de 5](../../docs/images/tui/omarchy-qemu-criar.png)

![Plano do --dry-run de uma ação na tela QEMU da edição Omarchy, antes de confirmar](../../docs/images/tui/omarchy-qemu-plano.png)

![Ação em andamento na tela QEMU da edição Omarchy](../../docs/images/tui/omarchy-qemu-progresso.png)

![Resultado da ação na tela QEMU da edição Omarchy](../../docs/images/tui/omarchy-qemu-resultado.png)

![Ajuda da tela QEMU da edição Omarchy](../../docs/images/tui/omarchy-qemu-ajuda.png)

Remover a VM conserva o disco. Apagar o disco é uma ação separada, com aviso
próprio. Sem permissão, com outra execução em andamento ou com reinício
pendente, o painel explica o motivo e o que fazer.

![Confirmação da remoção na tela QEMU da edição Omarchy, com o aviso e --confirm](../../docs/images/tui/omarchy-qemu-confirmacao.png)

![Tela QEMU da edição Omarchy com permissão insuficiente](../../docs/images/tui/omarchy-qemu-erro.png)

```text
 ╭─ VMs · 2/2 ──────────────────╮ ╭─ Detalhes · dev ───────────────────╮
 │ ▌ dev                        │ │ Instância         dev              │
 │   ● ativa · 2 vCPU · 4 GiB   │ │ Estado            ● ativa          │
 │   lab                        │ │ Fase              boot pelo disco  │
 │   ○ parada · 1 vCPU · 2 GiB  │ │ SSH               127.0.0.1:2222   │
 ╰──────────────────────────────╯ ╰────────────────────────────────────╯
```

## Tema

A TUI separa **modo de brilho** (`tui.theme`: `night` padrão, `day` ou `terminal` em ANSI) de **tema de cores** (`tui.palette`, padrão `marinho`). A tecla `T` ou o botão do cabeçalho alternam o modo e gravam em `tui.theme`; `P` (ou `c` no módulo Serviço) abre o seletor dos 21 temas de cor em truecolor e grava em `tui.palette`, compartilhado com a interface web. No modo `terminal`, a paleta continua sendo salva e `T` alterna para escuro ou claro truecolor. As cores têm nomes de papel (`accent`, `textDim`, `border`), não de matiz, para que uma troca de tema não exija editar as screens.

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

Princípios do visual, no estilo modern unix:

- bordas arredondadas com título na própria borda;
- rótulos apagados à esquerda e valores em cor plena à direita;
- uma cor de accent para o que está ativo, uma secundária para links e
  origens externas; verde, âmbar e vermelho só para estado;
- barra de status com teclas em blocos invertidos;
- duas colunas de respiro entre painéis vizinhos e uma linha entre faixas;
  padding interno de uma célula e uma linha vazia antes do conteúdo;
- texto que quebra continua alinhado ao texto, não ao símbolo da linha;
- nada pisca, nada rola sozinho.

## Como criar um módulo

1. Copie `shared/tests/template/screen/example.ts` para um arquivo novo em
   `shared/tui/` ou em `shared/core/tui/screens/`.
2. Preencha `id`, `title`, `description` e `mount(ctx)`. Use os componentes de
   `shared/core/tui/components.ts` (`panel`, `keyValueTable`, `list`, `heading`,
   `dim`, `spacer`) e as cores de `ctx.theme`.
3. Declare as teclas próprias em `keys` e trate-as em `onKey`. Elas aparecem na
   barra inferior antes das globais. Devolva `true` só para a tecla tratada.
4. Se o módulo precisar de atualização periódica, inicie o timer em `onEnter` e
   limpe em `onLeave`. O `onLeave` também roda quando a TUI fecha.
5. Registre o módulo em `shared/core/tui/screens/index.ts`. A ordem da lista
   define o número de cada módulo.
6. Acrescente o módulo ao `BENTO` em `shared/tui/home.ts`, senão ele ganha
   número e tecla, mas não ganha cartão no Início.
7. Acrescente os textos em `shared/tui/i18n.ts`, incluindo `sub.<id>` para o
   subtítulo do módulo nos dois idiomas.
8. Se o `id` for uma opção válida de módulo inicial, acrescente-o em
   `tui.initialTab` (`shared/core/config/settings.ts`) e em `--tab`
   (`shared/core/cli/commands/tui.ts`).

A TUI roda sobre o OpenTUI (`@opentui/core`). Use `BoxRenderable`,
`TextRenderable` e `ScrollBoxRenderable`, e os demais renderables do pacote.
Sempre devolva o terminal com `renderer.destroy()`; `mountTui()` já cuida disso
para `q`, `Esc` e `Ctrl+C`.

A interface não tem abas: `tui.initialTab` e `--tab` mantêm o nome `tab`, e os
textos de ajuda chamam cada tela de módulo. `Tab` continua alternando o foco
entre categorias e ferramentas no Inventário.

## Testar sem terminal

`shared/tests/tui.test.ts` monta a interface com `createTestRenderer` de
`@opentui/core/testing`, pressiona teclas com `mockInput.pressKey` e confere
o frame com `captureCharFrame`. `mountTui` aceita qualquer renderer;
`startTui` cria o renderer real.

## Lista com seleção

`listPanel(renderer, theme, { title, items, onSelect })` monta uma lista
com `ScrollBoxRenderable`. O item atual recebe `theme.surfaceHigh` no fundo
e `theme.accent` no texto, e a rolagem acompanha o item selecionado.

| Retorno | Uso |
| --- | --- |
| `box` | adicione ao layout; `handleKeyPress` trata up/down, j/k e Enter |
| `move(delta)` | move o destaque sem chamar `onSelect`; respeita os limites |
| `selected()` | retorna o índice atual, ou -1 para lista vazia |
| `select(index)` | destaca o índice e chama `onSelect(index)` |

Na screen, trate up/k com `move(-1)`, down/j com `move(1)` e Enter com
`select(selected())` dentro de `onKey`. A tecla `r` pode voltar ao primeiro
item com `move(-selected())`. Declare essas teclas em `keys` para aparecerem
na barra inferior. O exemplo completo está em
`shared/tests/template/screen/example.ts`. Não encaminhe a mesma tecla pelo
foco de `box` e por `onKey` ao mesmo tempo.
