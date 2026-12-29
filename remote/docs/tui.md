# TUI da edição Remote

A TUI usa o mesmo executável do CLI e serve para operar a máquina por SSH com
um terminal interativo. Ela abre no Início, um bento grid com um cartão por
módulo, e mostra no cabeçalho a versão, o sistema detectado e a edição salva.

```bash
{{bin}}
{{bin}} tui --tab tailscale
```

Sem TTY, o comando encerra com exit code 8. Para automação, use o CLI com
`--json`.

## Primeiro uso

Na primeira abertura em uma máquina headless Debian ou Ubuntu, o menu sugere a
edição Remote e grava a escolha em `~/.setupvibe/edition.json`. Pressione `E`
para trocar a edição depois. A escolha vale para a TUI e para os comandos sem
prefixo. Em um VPS, entre por SSH com terminal interativo: a TUI roda onde o
binário roda.

## Início e módulos

| Número e módulo | O que mostra |
| --- | --- |
| 1 Inventário | itens instalados, disponíveis e com problema, por categoria |
| 2 Usuários | contas Linux e checklist da conta de trabalho |
| 3 Doctor | problemas, avisos e itens aprovados, iguais aos do `doctor` |
| 4 Logs | execuções e eventos de `~/.setupvibe/logs` |
| 5 Tailscale | dispositivo, IP, tailnet, serviços publicados e teste de rede |
| 6 Sistema | CPU, memória, disco, rede, carga e processos |
| 7 Sobre | versão, edição, atualização, sistema e idioma |
| 8 Proxmox | máquinas ligadas sobre o total e até quatro servidores com o estado, a versão e a maior RAM em uso entre os nós, ou a causa da falha |
| Ansible (sem número) | quantos projetos estão registrados e o estado da chave de cada um; abra com as setas, com um clique ou com `--tab ansible` |
| 9 Docker | containers, quantos rodam, volumes e imagens da última leitura do módulo; com o acesso desligado, o aviso |
| 0 Serviço | estado do serviço da web, endereços, acessos da API e do Docker, chave da API, URL do MCP pelo prefixo e tema de cores ativo; aviso de reinício com o command quando o binário em disco é mais novo que o serviço |

O cartão do Início resume o estado e o próximo passo recomendado. Um clique ou
`Enter` abre o módulo correspondente.

![Início da TUI da edição Remote: cartões dos módulos com o resumo de cada um e o próximo passo](../../docs/images/tui/remote-inicio.png)

## Teclas

| Tecla | Ação |
| --- | --- |
| `←` `↑` `↓` `→`, `h` `j` `k` `l` | move entre os cartões do Início; `u` relê os cartões |
| `Enter`, `espaço` | abre o cartão selecionado |
| `1` a `9`, `0` | abre o módulo de mesmo número; `0` abre o décimo, Serviço |
| `Esc`, `Backspace` | volta ao Início; no Início, `Esc` sai |
| `L` | troca o idioma entre português e inglês |
| `T` | alterna o modo de brilho (`night`, `day` e `terminal`) sem alterar `tui.palette` |
| `P` | abre o seletor dos 21 temas de cor em truecolor e grava em `tui.palette` (independente de `T`) |
| `E` | abre o menu de edições: `↑` `↓` escolhem, `Enter` salva, `Esc` fecha |
| `M` | abre a tela Migração enquanto a migração do SetupVibe 1 é possível; fora disso, não faz nada |
| `?` | mostra ou esconde a ajuda |
| `q`, `Ctrl+C` | sai |

![Escolha de edição aberta com a tecla E, com a edição Remote sugerida](../../docs/images/tui/remote-edicao.png)

Com a ajuda aberta, só `?`, `Esc` e `Backspace`, que a fecham, e `q` agem.

![Ajuda aberta no Início da edição Remote, com as teclas globais](../../docs/images/tui/remote-inicio-ajuda.png)

| Módulo | Teclas | Ação |
| --- | --- | --- |
| Inventário | `v` | alterna entre a visão de pacotes, que abre primeiro, e a de categorias e ferramentas |
| Inventário (Pacotes) | `h` `l` `j` `k`, `←` `→` `↑` `↓` | move entre os cartões dos pacotes |
| Inventário (Pacotes) | `Enter` | abre a ficha do kit: tabela de itens na ordem, com status, versão instalada e método |
| Inventário (Pacotes) | `d` | na ficha aberta do kit, alterna entre a tabela de ferramentas e o guia completo (para que serve, o que faz na máquina, para quem é, o que vem incluído, o que o SetupVibe configura e primeiros passos) |
| Inventário (Pacotes) | `espaço` | no pacote aberto, tira ou devolve um item faltante ou desatualizado |
| Inventário (Pacotes) | `i` | instala o pacote, só os itens ainda não instalados (`bundle install <id> --exclude ...`): a primeira tecla monta o plano, a segunda confirma |
| Inventário (Pacotes) | `U` | atualiza os itens desatualizados do pacote, com plano e confirmação |
| Inventário | `c`, `f`, `Tab` | foco nas categorias, nas ferramentas ou alternado |
| Inventário | `j` `k`, `↓` `↑`, `h` `l`, `g`, `End` | move no painel, troca de categoria, primeiro e último item |
| Inventário | `espaço`, `a`, `s` | marca o item, marca os visíveis, alterna o filtro |
| Inventário | `e` | mostra ou esconde a legenda dos status: o que cada status quer dizer e o que fazer; `j` `k` rolam a legenda |
| Inventário | `Enter` | abre a tela de detalhes do item selecionado no lugar da lista, com a descrição longa, status explicado, versões, data de instalação (Instalado em), método, programa (Binário), Verificação, site, Documentação, Depende de, Usado por, Kits, Comando, as seções do guia embutido (Para que serve, O que faz, Como usar, Guia rápido de primeiro uso, Dicas e Links) e ações permitidas (specs 0052 e 0072); `j` `k` rolam e `Esc` ou `Backspace` voltam à lista no mesmo item |
| Inventário | `V` | na tela de detalhes de uma linguagem instalada pelo mise, abre a lista de escolhas de versão (`recommended`, `latest`, linha ou versão exata) e grava em `settings.json` (`languages set <item> <choice>`, spec 0077); `j` `k` movem, `Enter` aplica e `Esc` ou `Backspace` cancelam |
| Inventário | `i`, `r` | instala ou remove; a primeira tecla monta o plano e a segunda executa |
| Inventário | `U` | atualiza os itens marcados, ou o item atual, com `update <ids>`; a primeira tecla monta o plano com `--dry-run` e a segunda executa |
| Usuários | `↑` `↓`, `/`, `n`, `s`, `u` | seleciona, filtra, cria conta, concede sudo e relê |
| Doctor | `f`, `u` | aplica as correções seguras e refaz a checagem |
| Logs | `j` `k`, `↓` `↑` | troca a execução mostrada |
| Tailscale | `Tab`, `j` `k`, `↓` `↑`, `n`, `u`, `l`, `c`, `d`, `o`, `a`, `x`, `f`, `espaço`, `e` | troca a visão (Esta máquina, Serviços, Funnel, Painel, Configurações, Máquinas e Diagnóstico); escolhe o item; roda o `netcheck`; relê; `l` login com QR, `c` conecta, `d` desconecta, `o` sai da tailnet; `a` publica e `x` remove um serviço; `f` abre ou fecha o endereço na internet; `espaço` liga ou desliga e `e` edita uma configuração |
| Sistema | `[` `]` | alterna a seção (Visão geral, CPU e load, Memória, Disco, Rede, Containers) |
| Sistema | `p` | alterna o período do histórico (24 h, 48 h, 72 h, Semana) e a projeção de 48 h, com pontos de dados marcados (`•` no histórico, `◦` na projeção) e resumo último, mínimo e máximo por item (na web, tooltip por mouse e teclado) |
| Sistema | `u` | relê o sistema |
| Sobre | `U` | atualiza o binário pelo arquivo `SEMVER` (plano `--dry-run`, confirmação `s`, progresso e resultado) |
| Sobre | `u` | refaz a verificação de versão pelo arquivo `SEMVER` |
| Proxmox | `c`, `g`, `p`, `o`, `h`, `y`, `Tab`, `↑` `↓`, `j` `k`, `PgUp` `PgDn` | `c` leva o foco aos servidores, `g` às máquinas, `p` aos snapshots da máquina, `o` aos backups dela, `h` aos agendamentos de backup do servidor, `y` às imagens dele e `Tab` alterna entre os cinco primeiros; as setas e `j` `k` escolhem o item; `PgUp` `PgDn` rolam os detalhes, os snapshots, os backups, os agendamentos ou o plano |
| Proxmox | `/`, `f`, `e`, `a`, `t`, `u` | `/` filtra as máquinas por texto (`Enter` aplica, `Esc` limpa), `f` por tipo e `e` por estado; `a` abre o formulário **Adicionar servidor**, `t`, nos servidores, testa o selecionado na hora e `u` relê os servidores (também acontece a cada 15 segundos) |
| Proxmox | `S`, `s`, `R`, `z`, `v`, `x`, `n`, `b`, `d`, `l`, `r`, `m`, `i`, `w`, `M`, `t`, `U`, `,`, `.`, `;`, `=`, `-`, `[`, `]`, `\`, `'`, `` ` `` | `S` liga, `s` desliga, `R` reinicia, `z` suspende e `v` retoma (as duas últimas só em VMs), com plano e confirmação; `x` para a máquina à força e exige digitar o ID ou, nos servidores, remove a conexão e exige digitar o nome; `n` cria um snapshot e `l` clona a máquina, com formulário e plano; `b` volta ao snapshot e `d` apaga o snapshot, digitando o nome dele; nas máquinas, `d` remove a que está desligada, digitando o ID, e `Tab` no plano liga a limpeza das referências; nos backups, `n` faz um backup, `r` restaura e `d` apaga, digitando o volume, e `i` altera as anotações e a proteção; nos agendamentos, `n` cria, `i` altera, `w` liga ou desliga, `r` roda agora e `d` apaga, digitando o ID; nas imagens, `n` baixa uma, `e` envia um arquivo desta máquina, `t` cria um modelo de VM a partir de uma imagem de disco, `f` filtra por tipo e `d` apaga, digitando o volume, e `x` cancela um envio em andamento; `M` cria uma VM ou um container, com formulário e plano; nas máquinas, `t` troca a mídia de CD de uma VM, `U` muda a ordem de boot dela, `,` abre o cloud-init dela, `.` abre o console da máquina ou, nos servidores, o shell de um nó, `b` adiciona, move ou remove um disco, `w` adiciona, altera ou remove uma placa de rede, `i` altera núcleos, memória, swap, nome, descrição e início automático e `r` aumenta um disco; `m` migra a máquina para outro nó, e `Tab` no plano aceita a cópia dos discos locais; `;` abre a rede do nó: interfaces, pendências e gerência; nela, `n` cria, `i` altera, `d` remove, `a` aplica, `x` descarta, `f` filtra por tipo e `←` `→` trocam de nó, com plano e confirmação nas mudanças; `=` abre os armazenamentos do servidor; nela, `n` cria, `i` altera, `d` remove, `f` filtra por tipo e `Tab` troca de painel, com plano e confirmação nas mudanças; `-` abre o acesso do servidor; nela, `←` `→` trocam de lista, `n` cria, `i` altera, `d` remove, `p` mostra as permissões efetivas e `/` filtra, com plano e confirmação nas mudanças; `[` abre o firewall do servidor; nela, `←` `→` trocam de lista, `l` troca de nível, `o` troca de nó, `n` cria, `i` altera, `d` remove, `w` liga ou desliga, `<` sobe e `>` desce a regra, `e` põe e `x` tira uma entrada do conjunto, `r` mostra o log, `Enter` abre as regras do grupo e `/` filtra, com plano e confirmação nas mudanças; `\` abre os arquivos de cloud-init do servidor; nela, `n` grava um arquivo novo, `i` atualiza, `d` remove e `/` filtra, com plano e confirmação nas mudanças; `'` abre os discos físicos e os pools do servidor; nela, `←` e `→` trocam entre **Discos físicos** e **Pools**, `n` cria um pool, `i` inicializa um disco, `d` limpa o disco ou remove o pool, digitando o caminho ou o nome, `f` mostra só os discos sem uso e `/` filtra, com plano e confirmação nas mudanças; `` ` `` abre o nó da máquina selecionada ou, nos servidores, o primeiro online; nele, `←` `→` mudam a parte, `o` vai a outro nó, `b` reinicia e `d` desliga o nó, digitando o nome, `s`, `x`, `r` e `e` iniciam, param, reiniciam e recarregam um serviço, `r` atualiza a lista de pacotes, `i` mostra como instalar ou altera o DNS, `z` altera o fuso, `f` filtra os registros ou mostra só as tarefas com erro, `/` filtra os serviços e `.` abre o shell do nó, com plano e confirmação nas mudanças; `]` abre o cluster do servidor; nela, `←` `→` trocam de lista, `n` cria ou põe, `i` altera, `d` tira ou remove, `m` migra, `r` realoca, `e` mostra a entrada num cluster ou os dados de entrada e `/` filtra, com plano e confirmação nas mudanças |
| Ansible | `Enter`, `Esc`, `←` `→`, `h` `l`, `↑` `↓`, `j` `k`, `PgUp` `PgDn`, `/`, `o`, `u` | `Enter` abre o projeto, a chave que falta em **Diagnóstico** ou os detalhes em **Playbooks** e **Histórico**, e `Esc` volta; `←` `→` trocam de parte, `↑` `↓` escolhem e `PgUp` `PgDn` rolam; `/` filtra, `o` troca de ambiente e `u` lê de novo |
| Ansible | `n`, `i`, `e`, `d`, `g`, `v`, `x`, `t`, `f`, `p`, `r`, `s`, `a`, `c` | nos projetos, `n` registra uma pasta, `i` cria um projeto, `e` aponta a pasta nova e `d` tira da lista; em **Máquinas**, `n` máquina, `g` grupo, `v` variável, `e` edita, `d` remove, `x` tira variável, `t` testa a conexão e `f` lê informações; em **Segredos**, `n` cria, `g` gera, `e` troca o valor, `d` remove e `p` cifra um valor aberto; em **Chaves**, `g` gera, `r` cadastra, `t` troca, `s` exporta, `i` importa e `d` remove; em **Playbooks**, `v` sintaxe, `s` simula, `r` executa e `a` comando avulso; em **Histórico**, `r` repete nas que falharam; durante a execução ao vivo, `c` cancela com confirmação |
| Docker | `Tab`, `j` `k`, `↓` `↑` | `Tab` troca a coleção (containers, serviços, stacks, redes, volumes e imagens); as outras escolhem o item |
| Docker | `Enter`, `l` | na coleção Stacks, `Enter` abre o detalhe da stack; `l` abre logs ao vivo do container ou serviço selecionado (inclusive no detalhe; `p` pausa, `/` filtra, `Esc` volta) |
| Docker | `f`, `m`, `n`, `e`, `d` | na coleção Stacks, `f` abre **Selecionar stacks** (`Espaço` marca, `Enter` escolhe candidato, `o` informa outro caminho, `s` salva com plano), `m` alterna o painel **Mapa** no detalhe, `n` cria, `e` edita o arquivo fonte no editor do terminal (`$VISUAL`, `$EDITOR`, `nano` ou `vi`) com `--base-sha256` e `d` faz deploy (`p` alterna `--prune`) |
| Docker | `s` | para o container selecionado ou escala o serviço replicado selecionado; a primeira tecla monta o plano e a segunda executa |
| Docker | `S`, `R`, `r` | `S` inicia e `R` reinicia o container selecionado; `r` reinicia o serviço do Swarm selecionado (`ForceUpdate`); todas com plano e confirmação |
| Docker | `x` | remove o container, o serviço avulso do Swarm, a stack (exige digitar o nome; `Tab` alterna apagar o arquivo), a imagem, o volume ou a rede selecionada, sem forçar, com plano e confirmação |
| Docker | `u` | relê as coleções; o módulo também relê sozinho a cada 5 segundos |
| Serviço | `k`, `m` | `k` gera uma chave nova da API e `m`, uma URL nova do MCP: a primeira tecla mostra o plano, `s` executa e a chave ou a URL aparece uma vez |
| Serviço | `p` | troca o PIN de 6 dígitos da conta: digitado duas vezes, enviado a `{{bin}} service reset-pin --pin-stdin` pela entrada padrão, e todas as sessões são encerradas |
| Serviço | `c`, `u` | `c` abre o seletor dos 21 temas de cor da máquina e grava em `tui.palette`; `u` relê o estado do serviço |

No Tailscale, `Tab` troca a visão (spec 0049). **Serviços** lista o que o Serve publica e `a` abre o formulário de publicar (porta local, caminho, protocolo e porta na tailnet); `x` deixa de publicar o endereço escolhido. **Funnel** diz se a tailnet permite o Funnel e mostra cada endereço HTTPS; `f` abre ou fecha o endereço na internet, com um aviso que nomeia a URL e a porta. **Painel** (spec 0054) publica o SetupVibe pelo nome desta máquina na tailnet com o Tailscale Serve, só dentro da tailnet: mostra o estado, o endereço, o destino e a porta local e cada impedimento com o próximo passo; `espaço` liga ou desliga, e com outro destino no endereço planeja a substituição com `--replace`. **Configurações** mostra as opções de `tailscale set`; `espaço` liga ou desliga e `e` edita nome, exit node e rotas. Em **Esta máquina**, `c` conecta, `d` desconecta e `o` sai da tailnet, com o aviso de que o acesso pela tailnet cai. Toda ação passa pelo plano do `--dry-run`: a mesma tecla confirma e qualquer outra cancela. A chave de autenticação nunca aparece na tela.

![Ajuda do Inventário da edição Remote, com as teclas da tela](../../docs/images/tui/remote-ajuda.png)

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

No **Inventário**, a barra do módulo explica o que a SetupVibe instala nesta
máquina, com versões fixadas, e `e` troca a lista pela legenda dos status com
contagens. O painel de detalhes mostra só os botões das ações que o status
permite e o botão **Enter Detalhes**, enquanto **Marcar visíveis** e **Filtro**
fazem com o mouse o que `a` e `s` fazem. Pressionar `Enter` (ou clicar em
**Enter Detalhes**) abre o detalhe completo do item ocupando a área da lista,
com status e método explicados, versões fixada e instalada, site, outra cópia e
as ações permitidas; `j` `k` rolam, `i`/`U`/`r` montam o plano no painel de
baixo e `Esc` ou `Backspace` voltam à lista no mesmo item.

![Inventário da edição Remote: categorias à esquerda, ferramentas e detalhes do item](../../docs/images/tui/remote-inventario-categorias.png)

![Inventário da edição Remote com um item marcado para instalar](../../docs/images/tui/remote-inventario.png)

![Inventário da edição Remote com o filtro de status em para instalar](../../docs/images/tui/remote-inventario-filtro.png)

![Categoria Shell do Inventário da edição Remote](../../docs/images/tui/remote-shell.png)

![Plano de instalação na edição Remote: passos do --dry-run antes de confirmar](../../docs/images/tui/remote-plano.png)

![Instalação em andamento na edição Remote, com o medidor e os passos do log](../../docs/images/tui/remote-progresso.png)

![Resultado da instalação na edição Remote, concluída](../../docs/images/tui/remote-resultado.png)

![Doctor na edição Remote: problemas, avisos e o comando que corrige cada um](../../docs/images/tui/remote-doctor.png)

![Logs na edição Remote: execuções e eventos da selecionada](../../docs/images/tui/remote-logs.png)

![Máquina na edição Remote: CPU, memória, discos e rede ao vivo](../../docs/images/tui/remote-maquina.png)

![Sobre na edição Remote: versão, executável e créditos](../../docs/images/tui/remote-sobre.png)

No Tailscale, quando o cliente está instalado e o dispositivo aguarda conexão,
`l` abre o login com URL e QR. A aprovação na tailnet continua sendo uma etapa
da administração.

![Tailscale na edição Remote: estado da tailnet e máquinas online](../../docs/images/tui/remote-tailscale.png)

Abra o cartão 8 ou execute `{{bin}} tui --tab proxmox`. O módulo mostra os servidores Proxmox VE cadastrados com `{{bin}} proxmox connection add <name>` ou com a tecla `a`, com dezoito painéis: **Resumo** (VMs e containers ligados, CPU e RAM de cada nó), **Armazenamento** (uso por nó, num painel próprio a partir de 130 colunas e dentro do Resumo abaixo disso), **Servidores**, **Máquinas** (agrupadas por nó), **Detalhes**, **Snapshots**, **Backups**, **Agendamentos**, **Imagens**, **Rede**, **Armazenamentos** (as definições), **Acesso**, **Firewall**, **Cluster**, **Arquivos de cloud-init**, **Discos**, **Nó** e **Histórico**. O estado de cada máquina aparece com símbolo e palavra: `●` ligado, `○` desligado, `◐` pausado, `◌` suspenso, `?` sem leitura e `◇` modelo. `a` abre o formulário **Adicionar servidor**: onde o Proxmox está (**Pela rede** ou **Nesta máquina**), nome, endereço, identificador do token, segredo do token e certificado (**Verificar** ou **Aceitar sem verificar**). O segredo aparece como máscara e vai cifrado para o cofre. Com o certificado sem verificação, o servidor mostra o aviso `! TLS sem verificação`. `p` abre o painel **Snapshots** da máquina, com o nome, a data em UTC, a descrição e a marca **com memória**. Num terminal baixo, ele ocupa o lugar dos detalhes, e `Esc` volta. `n` pede nome e descrição e, numa VM ligada, oferece guardar a memória. `b` volta a máquina ao snapshot e descarta o que mudou depois dele; `d` apaga o snapshot. Os dois pedem o nome digitado. `l` abre o formulário de clone: nome, ID (já com o próximo livre), tipo (**Completo** ou **Ligado ao modelo**), nó e armazenamento. No fim, a máquina nova fica selecionada. `d` sobre uma máquina desligada mostra os discos que serão apagados e pede o ID. No plano, `Tab` liga a limpeza dos backups agendados, das réplicas e dos discos soltos. `M` cria uma máquina. A tela pergunta **O que criar**, VM ou container, e abre o formulário. O nó vem primeiro, só entre os que estão online, porque ele define os armazenamentos, as imagens e as bridges oferecidas. Os dois tipos pedem nome, ID (vazio usa o próximo livre), núcleos, memória, armazenamento, tamanho do disco, bridge, **Início automático** e **Ligar depois de criar**. A VM tem ainda **ISO**, **Sistema**, **Firmware** e **Agente do QEMU**. O container tem **Template**, swap, endereço (**DHCP** ou **Fixo**, com gateway), **Chave pública**, **Privilegiado** e **Aninhamento**. Use `PgUp` e `PgDn` para rolar o formulário. Se o nó não tem template de container, a tela manda baixar um em **Imagens**, na tecla `y`, e `Enter` lê de novo. O plano avisa quando a VM não tem mídia de instalação e quando o container não tem chave pública. `Esc` no plano volta ao formulário com o que você digitou. Depois de uma falha, `Enter` também volta, menos quando a tarefa ainda está rodando no Proxmox. No fim, a máquina nova fica selecionada. `i` numa máquina altera núcleos, memória, swap (só em container), nome, descrição e início automático, e envia só o que mudou. Se ela não está desligada, núcleos e memória podem valer só depois de reiniciar, e o plano avisa. Uma descrição com várias linhas passa a ter uma só quando você a muda aqui. `r` aumenta um disco: `+10` soma 10 GiB e `50` é o tamanho final. O disco não diminui depois e, numa VM, a partição de dentro é aumentada à parte. `b` numa máquina abre os discos. A tela pergunta **O que fazer**. **Adicionar** pede o armazenamento e o tamanho em GiB. A VM tem ainda **Barramento**, **SSD** e **Descarte**, e o container, **Caminho de montagem** e **Entra no backup**. **Mover** pede o disco e o armazenamento de destino, no mesmo nó. A VM tem ainda **Formato**. O volume antigo fica guardado como disco sem uso, a menos que você escolha apagar. Uma VM pode ficar ligada, mas um container precisa estar desligado. **Remover** lista os discos que podem sair, sem o de boot, o principal do container e o CD. O volume fica guardado como disco sem uso. Com **Apagar o volume**, ou num disco sem uso, os dados são apagados e a tela pede o ID da máquina. `t` numa VM abre a mídia do leitor de CD. Escolha uma ISO do nó ou **Sem mídia**, que deixa o leitor vazio. Se a VM tem mais de um leitor, a tela pergunta qual. Se não tem nenhum, o leitor é criado, e numa VM que não está desligada ele pode aparecer só depois de reiniciar. Sem nenhuma ISO no nó, a tela mostra como trazer uma pelas **Imagens**. `U` numa VM abre a ordem de boot, com discos, CD, rede, USB e PCI. `Espaço` põe ou tira um dispositivo, `+` sobe e `-` desce. Com o mouse, o clique na linha põe ou tira, e as setas `▲` `▼` movem. A ordem nova vale no próximo início, e o plano avisa quando nenhum disco está nela. Os detalhes de uma VM mostram a mídia e a ordem de boot. `,` numa VM, ou o botão **[,] Cloud-init** dos detalhes, abre o cloud-init. O painel mostra a unidade, o usuário, se há senha, as chaves, a rede de cada placa, o DNS, o domínio e o que falta na imagem. As ações são **Editar**, **Regenerar imagem**, **Ver configuração** e **Remover unidade**; numa VM sem unidade, **Editar** e **Adicionar unidade**. No formulário, `Espaço` marca uma chave, `a` marca todas, `n` nenhuma, e **Chave nova** recebe o texto de um arquivo `.pub`. Cada placa tem o IPv4 e o IPv6, com endereço e gateway quando são fixos. Não há campo para criar senha, só **Tirar a senha**, que aparece quando há uma gravada. No fim, há um campo para cada arquivo próprio: `user`, `network`, `meta` e `vendor`. O arquivo `user` troca o usuário, a senha e as chaves dos campos acima, e **nenhum** volta aos valores gerados pelo Proxmox. A imagem é refeita depois de gravar, e a VM a lê no próximo início. **Ver configuração** mostra o usuário, a rede e os metadados gerados, com a senha oculta. `.` numa máquina, ou o botão **[.] Console** dos detalhes, abre o console dela. Nos servidores, `.` ou **[.] Shell do nó** abre o shell de um nó e, quando há mais de um, pergunta qual. A tela mostra antes a tecla de saída, o estado, o command e o endereço para o navegador. `Enter` entrega o terminal inteiro à sessão, e no fim a TUI volta com a mesma seleção e o resultado. A tecla de saída é `Ctrl+]` pela API; na conexão local, `Ctrl+O` numa VM e `Ctrl+A` e depois `q` num container, ou `exit` quando ele usa `cmode: shell`. Num container que pede login, a tela avisa que, se ele foi criado sem senha, a entrada é pelo nó, com `pct enter <vmid>`. Quando não há console de texto, como numa máquina desligada, num modelo ou numa VM sem porta serial, a tela diz o motivo e o que fazer. A linha **Console** dos detalhes diz o que a máquina oferece. `w` numa máquina abre as placas de rede, com **Adicionar**, **Alterar** e **Remover**. O formulário traz a bridge, a VLAN e o firewall. A VM tem ainda o modelo, e o container, o endereço e o gateway. Ao alterar, só vai o que mudou, e o MAC fica. Numa máquina que não está desligada, a mudança pode cortar o acesso a ela, e o plano avisa. `;` abre a **Rede** de um nó, no lugar das máquinas, com as interfaces agrupadas por tipo, o detalhe da escolhida e as **Pendências**, com a diferença que o Proxmox calculou. A lista já traz os valores pendentes. `◆ gerência` marca a interface por onde o nó é alcançado, `! pendente`, a que tem mudança por aplicar, e `◇ somente leitura`, Open vSwitch e SDN. `←` e `→` trocam de nó, `f` filtra por tipo e `Tab` alterna entre as interfaces e as pendências. `n` cria uma bridge, uma VLAN ou um bond, `i` altera e `d` remove. Essas três só gravam a mudança: `a` aplica tudo o que está pendente no nó, e `x` descarta, também o que foi mudado no próprio Proxmox. O plano das duas mostra a diferença inteira, e, se ela mudar antes da confirmação, nada é enviado. Alterar ou aplicar algo que toca a gerência pede o nome do nó digitado, e a gerência não tem **Remover**. Uma placa física só muda comentário, MTU e início, e nada muda nela quando recebe o endereço por DHCP. Quando a conexão não sabe o que está pendente, como numa conexão local com outro nó do cluster, aplicar e descartar não aparecem. Abaixo de 110 colunas, o detalhe fica dentro da lista. `=` abre os **Armazenamentos** do servidor, no lugar das máquinas, com o tipo, o conteúdo, os nós, o estado e o uso de cada um. O detalhe mostra o uso em cada nó, os campos e quem usa: máquinas, volumes e agendamentos. `◆ sistema` marca o `local`, `◇ compartilhado`, o que os nós dividem, e `▪ somente leitura`, tipos como Ceph. `n` pergunta o tipo e abre o formulário dele, `i` altera e `d` remove só a definição: os dados ficam onde estão. A senha de um Proxmox Backup Server ou de um CIFS com usuário aparece como pontos, vai só para o Proxmox e é pedida de novo depois de uma falha. Uma conexão local não aceita senha, então nela o CIFS entra como visitante e o Proxmox Backup Server é recusado. Desligar um armazenamento, ou tirá-lo de um nó, com máquinas ligadas que têm disco nele pede o nome digitado. O `local` e os que têm disco de máquina não são removidos. `f` filtra por tipo, `u` relê e `Esc` limpa o filtro ou volta às máquinas. Num terminal estreito, a barra pode não mostrar `=`, mas a tecla funciona e está na ajuda, em `?`. `-` abre o **Acesso** do servidor, no lugar das máquinas, com cinco listas: **Usuários**, **Grupos**, **Papéis**, **Tokens** e **Permissões**. `←` e `→` trocam de lista. `n` cria, `i` altera e `d` remove ou, nas permissões, tira. Numa permissão, `i` muda só **Propagar**. `◆ esta conexão` marca o usuário e o token que o SetupVibe usa, que não são removidos. Num usuário ou token, `p` abre as **Permissões efetivas**, com a soma de grupos, papéis e caminhos; nela, `/` pede um caminho. A senha só existe na criação de um usuário do realm `pve` e aparece como pontos. O **Segredo do token** aparece uma única vez, no resultado, e some ao sair da tela: copie na hora ou use **Guardar como conexão**, que o leva direto para o cofre. Uma mudança que pode tirar o acesso do SetupVibe pede o nome da conexão digitado. `/` filtra a lista, `u` relê e `Esc` limpa o filtro ou volta às máquinas. Num terminal estreito, a barra pode não mostrar `-`, mas a tecla funciona e está na ajuda, em `?`. `[` abre o **Firewall** do servidor, no lugar das máquinas. Ele começa no datacenter: `l` passa para o nó e para a máquina que estava selecionada, e `o`, para outro nó. O datacenter tem as listas **Regras**, **Grupos**, **Aliases**, **Conjuntos de IP** e **Opções**; a máquina não tem grupos, e o nó só tem regras e opções. `←` e `→` trocam de lista. O topo diz se o firewall está ligado, as políticas e se a gerência está coberta, e avisa quando as regras não valem. `◆ cobre a gerência` marca a regra que deixa o SetupVibe entrar pela porta 8006. `n` cria, `i` altera e `d` remove. `w` liga ou desliga a regra ou, em **Opções**, o próprio firewall. A primeira regra que casa decide: `<` sobe a regra e `>` a desce. Num grupo, `Enter` abre as regras dele, e `Esc` volta. Num conjunto, `e` põe um endereço e `x` tira. `r` mostra o log do nó ou da máquina. Se a lista mudou depois da leitura, nada é enviado e ela é lida de novo. Uma mudança que pode fechar a porta 8006 mostra o motivo e pede o nome da conexão digitado; em `Tab`, a tela oferece a regra de gerência já preenchida. Num terminal estreito, a barra pode não mostrar `[`, mas a tecla funciona e aparece na ajuda, em `?`. `]` abre o **Cluster** do servidor, no lugar das máquinas. O topo diz o nome, se há quórum e quantos votos estão presentes. São quatro listas: **Nós**, **Alta disponibilidade**, **Grupos** e **Opções**, e `←` e `→` trocam de uma para outra. Num servidor sozinho, só aparecem **Nós** e **Opções**. Sem quórum, a tela avisa que a alta disponibilidade está parada e que o Proxmox recusa as mudanças. Em **Nós**, `n` cria um cluster e `e` abre **Entrar num cluster**. Num servidor que já está em um, `e` mostra os **Dados de entrada** para outro nó. A entrada nunca é enviada: o plano traz os avisos e o `pvecm add` para rodar no nó, e nenhuma tela pede a senha dele. `d` remove um nó desligado. O nó da conexão e um nó online não são removidos, e a tela diz o motivo. Criar um cluster e remover um nó só rodam por uma conexão local e pedem o nome digitado; por um token, a tela mostra o `pvecm` que faz o mesmo. Em **Alta disponibilidade**, cada máquina mostra o estado pedido e o atual. `n` põe uma máquina, `i` altera o estado, o grupo e os limites, `m` migra, `r` realoca e `d` tira. Realocar desliga a máquina e a liga no outro nó. O Proxmox põe a mudança na fila: acompanhe pelo estado atual. Em **Grupos**, `n` cria, `i` altera e `d` remove um grupo sem uso. O Proxmox VE 9 não tem mais grupos, e a lista diz onde ver as regras de afinidade. Em **Opções**, `i` abre as opções do datacenter, e um campo vazio volta ao padrão. `/` filtra a lista, `u` relê e `Esc` limpa o filtro ou volta às máquinas. A barra dos servidores só mostra `]` acima de 200 colunas, mas a tecla funciona em qualquer largura e está na ajuda, em `?`. `y` abre o painel **Imagens** do servidor, no lugar das máquinas, com as ISOs, os templates e as imagens de disco. `Tab` volta aos servidores, e `f` filtra por **Tipo**. `n` baixa uma imagem: em **Origem**, escolha **URL** ou **Catálogo**, e o nó baixa o arquivo pela rede dele. Uma URL que termina em `.qcow2`, `.raw` ou `.vmdk` baixa uma imagem de disco, e só aparecem os armazenamentos que a aceitam. Para um `.img` de disco, escolha **Disco** em **Tipo** e dê um nome com a extensão do formato. Um template que o nó já tem não aparece no catálogo. Se o catálogo está vazio, a tela manda rodar `pveam update` no nó. `d` apaga a imagem e pede o volume digitado; o plano cita as VMs que a têm no CD e os modelos feitos dela. No download, a soma de conferência só existe na web, no CLI e no MCP. `e` abre **Enviar imagem**, que leva um arquivo desta máquina ao armazenamento: informe o **Arquivo**, o nó, o armazenamento, o tipo, o **Nome no servidor** e, se quiser, a **Verificação** pela soma. O plano mostra o espaço livre e avisa se o arquivo já existe: digite o nome para trocar. O envio mostra o percentual e os bytes. `x` pergunta se é para cancelar, e outro `x` cancela. A cópia de uma conexão local não informa o andamento e não pode ser cancelada. `t`, numa imagem de disco, abre **Criar modelo**, com nome, ID, armazenamento, memória, núcleos, bridge e **Disco (GiB)**. Se uma etapa falha, o resultado mostra o que rodar para terminar ou para apagar a VM. `\` abre os **Arquivos de cloud-init** do servidor, no lugar das máquinas, com o tamanho e quem usa cada um. O detalhe mostra o caminho no nó e o conteúdo, com as senhas e as chaves privadas ocultas. Nenhuma tecla as revela: para isso, use `{{bin}} proxmox snippet show <volume> --reveal` no terminal. `n` abre **Novo arquivo**, `i` atualiza e `d` remove. O conteúdo vem de um arquivo desta máquina, de até 1 MiB, e não aparece na tela. Trocar um arquivo que existe e remover um em uso pedem o nome digitado. Por token, o conteúdo não aparece e as teclas `n` e `i` ficam desligadas, com o caminho em que gravar o arquivo no nó. Uma lista vazia por token pode ser falta de `Datastore.Allocate` no armazenamento. `/` filtra, `u` relê e `Esc` limpa o filtro ou volta às máquinas. `'` abre os **Discos** do servidor, no lugar das máquinas. Em **Discos físicos**, cada linha traz modelo, tamanho, tipo, uso, saúde e desgaste, e o detalhe, o número de série, as partições e o SMART. O desgaste é a parte da vida do disco que já foi gasta: o aviso sai a partir de 75%, e o erro, em 90%. O disco do sistema aparece com `◆` e sem ações. `←` e `→` levam aos **Pools**, com o espaço, a saúde e o armazenamento sobre cada um, e, num ZFS, o estado de cada disco. `n` abre **Novo pool**: escolha o tipo, os discos sem uso, que nunca vêm marcados, e, num ZFS, o **Nível do ZFS**. **Armazenamento** registra o pool no Proxmox com o mesmo nome. O plano mostra a série de cada disco, e a execução é recusada se ele mudar. `i` grava uma GPT num disco sem uso, o que um pool novo não pede. `d` limpa um disco e pede o caminho digitado, ou remove um pool e pede o nome. Na remoção, **Tirar armazenamento** tira o registro dele no Proxmox, e **Limpar os discos** libera os discos. Por token, a limpeza mostra só o aviso e o comando para rodar no nó, porque o Proxmox só a aceita do próprio `root@pam`. `f` mostra só os discos sem uso, `/` filtra, `u` relê e `Esc` limpa o filtro ou volta às máquinas. `` ` `` abre o **Nó**, no lugar das máquinas: o da máquina selecionada ou, nos servidores, o primeiro online. `←` e `→` mudam entre sete partes, e `o` vai a outro nó. O **Resumo** traz os medidores de CPU, memória, swap e disco do sistema e os avisos: serviço com falha, certificado perto de vencer, kernel à espera do reinício, atualizações pendentes e repositório enterprise sem assinatura. Nele, `b` reinicia e `d` desliga o nó. O plano mostra as máquinas ligadas, o que acontece com elas e o quórum, e a tela pede o nome do nó digitado. Em **Serviços**, `s` inicia, `x` para, `r` reinicia, `e` recarrega e `/` filtra. Os marcados com `◆ essencial` nunca param, e o plano dos outros pedidos sobre eles só segue depois de `Tab`, que aceita a queda da conexão. `Tab` também aceita a perda do quórum, no plano da energia. Em **Atualizações**, `r` lê de novo a lista e `i` mostra como instalar; a tela não instala nada. O detalhe traz as novidades do pacote. Em **Rede e hora**, `i` altera o DNS e `z`, o fuso. **Certificados** mostra os dias que faltam, com aviso abaixo de 30. **Registros** traz as últimas linhas, com os segredos ocultos: `f` escolhe linhas, período e serviço, e só `u` lê de novo. Em **Tarefas**, o detalhe traz o registro da escolhida, e `f` mostra só as que têm erro. `.` abre o shell do nó, onde você instala as atualizações. Se a conexão passa pelo nó que reiniciou, a tela diz **Conexão perdida** e espera ele responder. Num teclado com acento morto, aperte `` ` `` e depois espaço. `u` relê e `Esc` volta às máquinas. `%` abre o **Histórico** do que está selecionado, na largura toda e no lugar das máquinas: a máquina, o armazenamento ou o nó. `←` e `→` mudam entre três partes. **Uso** traz um gráfico por métrica, com o último valor, a tendência, o mínimo, a média e o máximo. Um `·` na base é um trecho sem dado, como o de uma máquina desligada, e não conta como zero. `p` troca o período (**Hora**, **Dia**, **Semana**, **Mês** e **Ano**), `v` alterna **Média** e **Máximo**, e `o` vai a outro nó ou armazenamento. **Maiores consumidores** ordena as máquinas: `m` escolhe CPU, memória, rede ou disco, `n` alterna entre todos os nós e só um, e `Enter` abre a máquina na lista. **Previsão** diz quando cada armazenamento enche, sempre pelo ritmo do último mês. É uma estimativa, e com menos de uma semana de leituras a tela diz **histórico insuficiente**. `Enter` abre o uso do armazenamento. A tela só lê: `u` relê e `Esc` volta às máquinas. `o` abre o painel **Backups** da máquina, com a data em UTC, o tamanho, o armazenamento, as notas, o volume e a marca `✓ protegido` ou `○ sem proteção`. Num terminal baixo, ele também ocupa o lugar dos detalhes. Com o foco nele, `n` abre o formulário do backup: armazenamento, como copiar (**Sem parar**, **Pausar** ou **Desligar**), compressão, notas e **Proteger**. `r` restaura numa máquina nova ou, em **Substituir**, por cima da atual, que precisa estar desligada, perde os discos e tem o ID pedido. `i` altera as anotações e a proteção; tirar a proteção pede o volume digitado. `d` apaga o backup e pede o volume digitado. A lista é relida a cada 60 segundos, no máximo, com `u` e depois de cada ação. `h` abre o painel **Agendamentos** do servidor, no lugar das máquinas. Cada agendamento mostra o ID, o horário em palavras, as máquinas, a retenção, a próxima execução em UTC e o estado, `●` ligado ou `○` desligado. A faixa `! Sem backup agendado` cita as máquinas fora de todo agendamento, e o detalhe traz **Cobre hoje**, com as máquinas do agendamento escolhido. A lista é relida com os servidores. No painel **Agendamentos**, `n` cria, `i` altera, `w` liga ou desliga e `r` roda agora. `d` apaga e pede o ID digitado; os backups já feitos ficam. O formulário pede o horário, no relógio do servidor (as setas trazem exemplos), o armazenamento e as máquinas: **Escolher**, **Todas** ou **Pool**. Ao criar, as que estão sem backup agendado já vêm marcadas. `Espaço` marca, `a` marca todas e `n` limpa. A retenção pode ser **Do armazenamento**, **Todos** ou **Quantidade**, com números para Últimos, Horas, Dias, Semanas, Meses e Anos. O que passa dela é apagado a cada execução, menos os backups protegidos. Há ainda o nó, como copiar, a compressão, o modelo de anotações, o comentário e **Ligado**. Um texto com várias linhas passa a ter uma só quando você o muda aqui. `r` num agendamento faz os backups dele na hora, sem mudar o horário. O plano mostra as máquinas de cada nó, o que fica de fora e se a retenção apaga backups antigos. Os nós rodam um por vez, e uma falha não para os seguintes. No fim, a tela mostra o resultado de cada nó, como em `falhou em 1 de 2 nós`. `m` nas máquinas abre a migração: nó de destino e armazenamento. Uma VM ligada muda sem desligar, e um container ligado reinicia. Quando a VM tem discos locais, o plano os mostra, e `Tab` aceita a cópia deles. Todas as ações, menos o console, rodam o command `proxmox` com `--dry-run` e mostram o plano: a mesma tecla confirma e qualquer outra cancela. Parar à força pede o ID da máquina, e remover um servidor pede o nome dele, porque a primeira corta a energia e a segunda apaga o token guardado. Só aparecem as ações que o estado permite: um modelo não tem ação de energia nem snapshot novo, mas pode ser clonado, alterado e removido, só não muda discos, placas, mídia nem ordem de boot, e container não tem `z`, `v`, mídia, ordem de boot nem cloud-init. A ação continua se você sair da tela, e o resultado traz o identificador da tarefa no Proxmox. Um servidor com falha mostra a causa e o que fazer, e os outros seguem visíveis. A web tem o mesmo módulo em `/proxmox`, com os mesmos dados e ações; o console de texto só abre no terminal, e a web dá o endereço e o command.

Abra o cartão **Ansible** ou execute `{{bin}} tui --tab ansible`. O módulo cuida dos projetos Ansible registrados nesta edição, em seis partes: **Máquinas**, com os grupos e as variáveis; **Segredos**, com os nomes, os usos e as senhas abertas nos arquivos; **Chaves**, com a data da última cópia; **Diagnóstico**, com a solução de cada problema; **Playbooks**, para ver tarefas, tags e máquinas, conferir sintaxe (`v`), simular (`s`), executar (`r`) ou rodar comando avulso (`a`), com andamento ao vivo, cancelamento (`c`) e aviso ao sair (`q`); e **Histórico**, com as execuções gravadas, eventos, diferenças e repetição nas máquinas que falharam (`r`). Toda mudança mostra o plano, a mesma tecla confirma e qualquer outra, fora as setas, cancela. Valores, chaves e frases são digitados num campo escondido, e a TUI nunca mostra um valor guardado: use `{{bin}} ansible secret show` no terminal. Os termos e um exemplo completo estão na página de conceito Ansible.

Abra o cartão 0 ou execute `{{bin}} tui --tab service`. O módulo **Serviço** (`service`) mostra o que `{{bin}} service status` e `{{bin}} service url` respondem: se o serviço está instalado e rodando, os endereços (os do serviço em execução; com ele parado, os das chaves `service.host` e `service.port`, com a nota `das configurações: o serviço não está rodando`), se a conta existe (com o código de configuração enquanto ela não existe), os acessos da API e do Docker, a chave da API e a URL do MCP só pelo prefixo e o tema de cores ativo da máquina com amostra truecolor. `k` roda `{{bin}} service api-key create` e `m` roda `{{bin}} service mcp-url --rotate`: a primeira tecla mostra o plano, `s` confirma e qualquer outra tecla cancela. A chave ou a URL nova fica na tela até o `Enter` e é apagada dela em seguida. `p` pede o PIN novo de 6 dígitos duas vezes, recusa na tela o que não tem 6 dígitos e o entrega a `{{bin}} service reset-pin --pin-stdin` pela entrada padrão, nunca na linha de comando; um PIN fraco volta com a mensagem do command. `c` abre o seletor dos 21 temas de cor e grava em `tui.palette`. Em uma versão sem um desses commands, a tecla correspondente não aparece. A web tem os mesmos dados e ações em **Configurações** (`/settings`, incluindo **Aparência** em `/settings/appearance`).

Abra o cartão 9 ou execute `{{bin}} tui --tab docker`. O módulo mostra o Docker local em seis coleções, trocadas com `Tab`: **Containers** (ID curto, nome, imagem, estado com símbolo, situação, portas, CPU, memória e criação), **Serviços** do Swarm (modo, réplicas e imagem), **Stacks** do Swarm (serviços, réplicas, origem do arquivo e última gravação), **Redes** (driver, escopo e containers), **Volumes** (driver, montagem e o tamanho medido pelo serviço, ou `medindo`) e **Imagens** (tags, tamanho, criação e uso). O painel de baixo mostra os campos do item selecionado.

As ações seguem o padrão do Inventário: a primeira tecla (`s`, `S`, `R`, `r`, `d` ou `x`) roda o command `docker` com `--dry-run` e mostra o plano; a mesma tecla de novo executa; qualquer outra tecla cancela. Em containers, `s` para, `S` inicia e `R` reinicia. Em serviços do Swarm, `s` pede a quantidade de réplicas para escalar (recusa serviços globais), `r` reinicia incrementando `ForceUpdate` e `x` remove serviços avulsos (recusa serviços que pertencem a uma stack). Em stacks do Swarm, `f` abre **Selecionar stacks** (`Espaço` marca ou desmarca, `Enter` mostra os arquivos fonte candidatos, `o` pede outro caminho e `s` grava a seleção com plano e confirmação), `Enter` abre o detalhe (com `m` para alternar o painel **Mapa** e `l` para os logs do serviço selecionado), `n` cria uma stack nova, `e` edita o arquivo fonte no editor do terminal (`$VISUAL`, `$EDITOR`, `nano` ou `vi`) validando com `docker stack config` na pasta do arquivo e gravando com `--base-sha256` (oferecendo recarregar se o arquivo mudou por fora), `d` faz o deploy pelo arquivo fonte (`p` alterna `--prune` no plano) e `x` remove exigindo digitar o nome da stack (`Tab` alterna apagar a pasta do SetupVibe; arquivos fonte adotados nunca são apagados). `x` também remove container, imagem, volume ou rede, sempre sem forçar. Em containers e serviços, `l` abre os logs ao vivo no painel de detalhes, com `p` para pausar ou retomar, `/` para filtrar texto e `Esc` para voltar à lista. As ações rodam o CLI em outro processo, o mesmo caminho da web e do `{{bin}} docker`.

Com o acesso ao Docker desligado nas configurações do serviço, o módulo mostra o aviso da web e não abre o socket. Sem Docker na máquina, mostra o comando `{{bin}} install docker` da edição. A web tem o mesmo módulo, em `/docker`, com os mesmos dados e ações, incluindo **Selecionar stacks do servidor** (`/docker/stacks/fontes`) e o **Mapa da stack** (`/docker/stacks/:name/mapa`), além das abas **Serviços**, **Mapa** e **Arquivo fonte** no detalhe.

![Módulo Docker da edição Remote: containers com estado, portas e detalhes do selecionado](../../docs/images/tui/remote-docker.png)

![Plano de parar um container no módulo Docker da edição Remote, antes de confirmar](../../docs/images/tui/remote-docker-plano.png)

![Módulo Docker da edição Remote com o acesso ao Docker desligado no serviço](../../docs/images/tui/remote-docker-desligado.png)

## Contas Linux

Use `/` para filtrar por nome ou UID. Um clique ou as setas selecionam a conta. Enter ou um duplo clique abre a ficha com grupos, home, shell, regras sudo e prazos da senha que o Linux permite consultar. Esc fecha a ficha e preserva o filtro e a seleção.

![Usuários na edição Remote: contas Linux e checklist do usuário de trabalho](../../docs/images/tui/remote-usuarios.png)

![Ficha da conta ana na edição Remote: grupos, sudo e senha](../../docs/images/tui/remote-ficha.png)

Pressione `n` para criar uma conta. Preencha nome, permissão, senha local e confirmação. Se quiser, cole a chave pública SSH. Tab muda de campo e Enter em **Criar usuário** confirma. Para conceder sudo a uma conta existente, pressione `s`, selecione sudo comum ou sem senha e confirme. Use `u` para recarregar.

![Diálogo Criar usuário na edição Remote](../../docs/images/tui/remote-criar-usuario.png)

## Migração

A tela **Migração** move uma máquina preparada pelo SetupVibe 1 para o SetupVibe 2. Ela existe só enquanto a migração é possível: a edição tem o command `{{bin}} migrate`, o SetupVibe 1 foi encontrado e `config.json` ainda não tem `migratedFromV1`. Nesse caso, a tecla `M` abre a tela de qualquer lugar, a barra do Início mostra `M ● Migração`, a ajuda lista a tecla e a faixa de próximo passo do Início diz `SetupVibe 1 encontrado. Aperte M para abrir a tela Migração.`; um clique nela também abre a tela. Fora disso, `M` não faz nada. A tela fica fora da numeração, então `1` a `9` e `0` não mudam.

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

![Tela Migração da edição Remote: o que o SetupVibe 1 deixou, o que muda e o plano](../../docs/images/tui/remote-migracao.png)

![Tela Migração da edição Remote depois da execução, com o log da migração](../../docs/images/tui/remote-migracao-resultado.png)

## Idioma, tema e ícones

O seletor `PT · EN` no cabeçalho e a tecla `L` trocam o idioma; a escolha fica
em `tui.language`. `T` alterna o modo de brilho (`night`, `day` ou `terminal`) e
grava em `tui.theme`. `P` (ou `c` no módulo Serviço) abre o seletor dos 21
temas de cor em truecolor e grava em `tui.palette`, compartilhado com a
interface web. Tema de cores e modo são independentes: no modo `terminal`
(ANSI), a paleta continua sendo salva em `tui.palette` e `T` alterna para
escuro ou claro em truecolor. Os ícones usam a
Nerd Font, que é um item do inventário e não entra pelo `init`. Num terminal sem
essa fonte, rode `{{bin}} config set tui.icons false` ou exporte
`SETUPVIBE_ICONS=0`.

São 21 temas no seletor, de `marinho`, o padrão, a `linho`, passando por
`marca`, `promovaweb` e `tokyonight`. A tabela completa, na ordem do seletor,
está em [Os 21 temas](../../docs/user/04-a-tui.md#os-21-temas).

Com os ícones desligados e `TERM=dumb`, os ícones dos módulos usam ASCII.

## Ajustes

As preferências da TUI ficam no mesmo `settings.json` do CLI. As mais úteis em
uma VPS:

```bash
{{bin}} config set tui.initialTab inventory
{{bin}} config set tui.theme day
{{bin}} config set tui.palette marinho
{{bin}} config set tui.mouse false
```

`tui.initialTab` aceita `overview`, `inventory`, `user`, `doctor`, `logs`,
`tailscale`, `machine`, `about`, `proxmox`, `ansible`, `docker` e `service`. `--tab` tem
prioridade sobre a preferência.
Com `tui.mouse false`, a interface responde só ao teclado, o que ajuda em
clientes SSH que repassam cliques de forma irregular.

## Limites

A TUI não substitui o CLI em provisionamento: ela executa os mesmos comandos em outro processo, e um provisionamento repetível usa `auto` com `--json`. A tela não guarda segredo nem mostra o valor de uma credencial. O login do Tailscale só abre em terminal interativo; em uma sessão sem TTY, use o CLI.

Os detalhes de cada módulo, o comportamento do mouse e o desenho do Início seguem o núcleo compartilhado. O CLI da edição está em [cli.md](cli.md).
