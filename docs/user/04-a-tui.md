# A TUI

Na primeira abertura, sem edição salva, o menu sugere uma edição pelo sistema:
`windows` no Windows, `macos` no Mac, `omarchy` quando encontra
`/usr/share/omarchy`, `linux` numa sessão gráfica Linux, `remote` num
Debian ou Ubuntu sem interface gráfica e `server` nos outros Linux sem
interface. Use as setas e pressione Enter para salvar. Nas próximas aberturas,
a TUI entra na edição salva e mostra o nome no cabeçalho. Para trocar,
pressione `E` ou clique no nome da edição.

A interface de terminal mostra o estado da máquina e os itens que faltam, além
do progresso da instalação. Cada ação executa um comando do CLI em outro
processo e grava o resultado em `~/.setupvibe/`, a mesma pasta consultada pelo CLI.

Abra com `setupvibe` sem argumentos, num terminal interativo:

```bash
setupvibe
```

Para abrir direto numa edição, passe o prefixo: `setupvibe remote tui` ou só
`setupvibe remote` num terminal interativo. Fora de um terminal, o binário
imprime a ajuda e sai com 2. O comando explícito `setupvibe <edição> tui` sem
TTY sai com 8, `NO_TTY`.

## Início

A TUI não tem abas. Ela abre no **Início**, um painel com um cartão por módulo:
onze na Remote, na Linux e na Server, doze na Omarchy, oito na `macos` e oito na
`windows`. A edição `wsl` tem seis: Logs, Tailscale, Sistema, Sobre, WSL e Ansible.
Acima dos cartões fica o próximo passo recomendado: migrar uma máquina do
SetupVibe 1, concluir o `init`, corrigir item com falha, atualizar versões ou
instalar itens. Um clique no passo abre o módulo onde ele se resolve.

| Cartão | O que resume |
| --- | --- |
| Inventário | barra de progresso, itens por status e uma barra por categoria |
| Usuários | usuários Linux, criação, concessão de sudo e checklist do usuário de trabalho |
| Doctor | problemas, avisos, estado do `init` e os primeiros achados |
| Logs | última execução, eventos com falha e as execuções anteriores |
| Tailscale | estado, IP, tailnet e máquinas online, a cada 15 segundos |
| Sistema | CPU, RAM, disco, carga, rede e histórico de CPU ao vivo |
| Sobre | versão, edição, sistema detectado e aviso de versão nova |
| WSL (cartão 8 na `windows`, cartão 5 na `wsl`) | distros do host, com contagem de ativas e paradas e até cinco nomes |
| QEMU (cartão 8, edição `omarchy`) | host, medidor de VMs ativas, contagem de ativas e paradas e até cinco nomes |
| Proxmox (cartão 8 na Remote, Linux e Server; sem número na Omarchy) | máquinas ligadas sobre o total e o estado de até quatro servidores Proxmox VE |
| Ansible (cartão 8 na `macos`, 6 na `wsl`; sem número na Remote, Omarchy, Linux e Server) | quantos projetos estão registrados e o estado da chave de cada um |
| Docker (cartão 9 na Remote, Omarchy, Linux e Server) | containers, quantos rodam, volumes e imagens |
| Serviço (tecla `0` na Remote, Omarchy, Linux e Server) | atalho para o estado do serviço da web, os acessos e o tema |

![Tela Início da edição Linux com os cartões dos módulos e o próximo passo](../images/tui/linux-inicio.png)

Depois de uma mudança feita no CLI, use `u` para reler o estado. As teclas de
número abrem o módulo correspondente a partir de qualquer tela: `1` a `9` e `0`
na Remote, Linux, Server e Omarchy, `1` a `8` na `macos` e na
`windows` e `1` a `6` na `wsl`. Quando há mais módulos que teclas, o cartão fica sem
número: abra o Ansible e, na Omarchy, também o Proxmox com as setas e `Enter` ou com um
clique.

## Cabeçalho, rodapé e idioma

O cabeçalho identifica o binário pela versão, pelo módulo atual e pelo sistema
detectado. A mesma faixa traz o selo do produto, o seletor `PT · EN` e o relógio.
No rodapé, as teclas do módulo aparecem separadas das globais. Use `?` para
consultar a lista completa ou `q` para sair. Esses dois controles permanecem
visíveis quando o terminal fica estreito e as últimas teclas deixam de caber.

![Escolha de edição aberta com a tecla E, com a edição Linux sugerida](../images/tui/linux-edicao.png)

`L` alterna o idioma e grava em `tui.language`. `T` alterna o modo de brilho
(`night`, `day` e `terminal`), grava em `tui.theme` e pode ser acionado pelo
ícone de modo no cabeçalho. `P` (ou `c` no módulo Serviço, nas edições com
serviço) abre o seletor dos 21 temas de cor em truecolor e grava em
`tui.palette`, sem alterar `tui.theme`. Com `SETUPVIBE_LANG` definida, o idioma
fica fixo nas próximas execuções.

## Teclas

| Tecla | Ação |
| --- | --- |
| `1` a `9` e `0` (`1` a `7` na `macos`, `1` a `8` na `windows`, `1` a `5` na `wsl`) | abre o módulo do número |
| `←` `→` `↑` `↓` | move entre os cartões do Início |
| `Enter` ou `espaço` | abre o cartão selecionado |
| `E` | troca a edição salva |
| `M` | abre a tela Migração, só enquanto há um SetupVibe 1 a migrar |
| `Esc` ou `Backspace` | volta ao Início; no Início, sai |
| `L` | troca o idioma |
| `T` | alterna o modo de brilho (`night`, `day` e `terminal`) sem alterar `tui.palette` |
| `P` | abre o seletor dos 21 temas de cor em truecolor e grava em `tui.palette` |
| `u` | relê o estado |
| `?` | mostra ou esconde a ajuda |
| `q` ou `Ctrl+C` | sai |

![Ajuda aberta no Início da edição Linux, com as teclas globais](../images/tui/linux-inicio-ajuda.png)

Dentro de um módulo, `Esc` e o botão **← Voltar** retornam ao Início. O rodapé é
clicável: cada tecla exibida também funciona como botão.

![Ajuda do Inventário com as teclas de seleção, filtro e navegação](../images/tui/linux-ajuda.png)

## Inventário

O módulo abre na visão **Pacotes**: um cartão por pacote de instalação, com
o estado e um medidor dos itens já instalados. `Enter` abre o pacote com os
itens na ordem, `espaço` tira ou devolve um item que falta e `i` instala o
resto, com plano e confirmação. `v` troca para a visão de categorias e
ferramentas.

![Visão Pacotes do Inventário da edição Linux, com um cartão por pacote](../images/tui/linux-inventario-pacotes.png)

Na visão de ferramentas, as categorias ficam à esquerda e as ferramentas à direita. Cada
categoria mostra `instalados/total` e uma barra. Cada ferramenta mostra nome,
status e versão, com a borda colorida quando o estado é instalado,
desatualizado ou falhou.

| Tecla | Ação |
| --- | --- |
| `v` | alterna entre a visão Pacotes e a de categorias e ferramentas |
| `c` e `f` | levam o foco às categorias e às ferramentas |
| `Tab` | alterna o foco entre os dois painéis |
| `j` `k` ou `↓` `↑` | move no painel com foco; nas categorias, troca de categoria |
| `h` `l`, `[` `]`, `←` `→` | troca de categoria |
| `g` e `End` | vão ao primeiro e ao último item |
| `espaço` | marca ou desmarca o item |
| `a` | marca todas as ferramentas que ainda podem ser instaladas; de novo, desmarca |
| `s` | alterna o filtro: todos, para instalar, instalados, com problema |
| `e` | mostra ou esconde a legenda: o que cada status quer dizer e o que fazer |
| `Enter` | abre a tela de detalhes do item no lugar da lista; `j` `k` rolam e `Esc` volta à lista no mesmo item |
| `i` | instala os itens marcados, ou o item atual quando nada está marcado |
| `U` | atualiza os itens marcados, ou o item atual |
| `r` | remove os itens marcados, ou o item atual |

O filtro aparece no título do painel, com a contagem de itens visíveis sobre o
total. `s` percorre os quatro estados e volta ao primeiro.

A barra do módulo diz o que é o Inventário: o que a SetupVibe instala nesta
máquina, com versões fixadas. `e` troca a lista pela legenda dos status, com a
contagem de cada um. O detalhe explica o status do item e o método de
instalação numa frase simples, e uma lista vazia diz por que está vazia.

O painel de detalhes mostra só os botões das ações que o status do item
permite e o botão **Enter Detalhes**, e os botões **Marcar visíveis** e **Filtro**, ao lado das contagens,
fazem com o mouse o que `a` e `s` fazem. Pressionar `Enter` (ou clicar em **Enter
Detalhes**) abre o detalhe completo do item ocupando a área da lista, com status
e método explicados, versões fixada e instalada, a data de instalação
(**Instalado em**), o **Binário**, a **Verificação**, o site, a
**Documentação**, **Depende de**, **Usado por**, **Kits**, o **Comando**, as
seções do guia embutido (**Para que serve**, **O que faz**, **Como usar**,
**Guia rápido de primeiro uso**, **Dicas** e **Links**, roláveis com `j` e `k`)
e os botões das ações permitidas; `Esc` ou `Backspace` voltam à lista com o
mesmo item selecionado. No terminal, `show <item>` imprime a mesma ficha. Na
interface web, ela abre em página própria em `/inventory/<id>`.

![Inventário Linux filtrado por ferramentas para instalar, com uma linguagem marcada](../images/tui/linux-inventario.png)

Instalar e remover usam duas etapas. A primeira monta o plano com `--dry-run` e
mostra os passos na tela. A segunda confirma a execução ou cancela com outra tecla. Essa
divisão evita que um clique instale algo que você não leu. No Windows, o plano
avisa que a confirmação libera as etapas de administrador, e a segunda tecla
roda o `install` com `--allow-elevation`.

![Plano de instalação com os passos previstos e a tecla de confirmação](../images/tui/linux-plano.png)

Durante a execução, o painel de detalhes mostra uma barra com os passos
concluídos e o tempo decorrido em segundos. Os últimos passos aparecem com
`✓`, `✗` ou `↷`, acompanhados da mensagem de cada falha. Esses indicadores
usam o log da execução. Ao terminar, a borda fica verde ou vermelha e você pode
pressionar qualquer tecla para voltar aos detalhes.

![Instalação em andamento com barra de progresso e o primeiro passo registrado](../images/tui/linux-progresso.png)

![Instalação concluída com a contagem de passos e os últimos eventos](../images/tui/linux-resultado.png)

## Consultar e criar usuários no Linux

![Contas Linux ana e deploy com os UIDs e o checklist de permissões](../images/tui/linux-usuarios.png)

Em **Usuários**, o topo traz o resumo de contas, shells ativos e pendências da
conferência. Dê um duplo clique no nome ou selecione a conta e pressione
Enter. O modal mostra os identificadores, os grupos, o diretório pessoal,
o shell, as regras sudo e a situação da senha e da conta, além das ações
`s` (atribuir sudo) e `r` (remover sudo sem senha, com confirmação antes de
apagar a regra). Dados protegidos aparecem como indisponíveis quando o Linux
restringe a consulta. Esc fecha os detalhes e mantém a seleção e o filtro.

![Ficha de ana com UID, diretório pessoal, grupos e regras sudo](../images/tui/linux-ficha.png)

Em **Usuários**, tecle `n` para abrir **Criar usuário**, acompanhado do painel
de perguntas frequentes ao lado (ou abaixo em terminais estreitos). Preencha o nome,
a permissão, a senha local e a confirmação. A senha também é obrigatória para
quem recebe sudo sem senha. Para autorizar o login por SSH, cole a chave pública no campo opcional. Use Tab para navegar e Enter no botão de criação.
Esc fecha o modal.

![Formulário Criar usuário com nome, permissão, confirmação da senha e chave pública SSH](../images/tui/linux-criar-usuario.png)

## Doctor e Logs

O módulo Doctor agrupa os mesmos achados do `setupvibe <edição> doctor`: problemas,
avisos e itens aprovados, cada um com o comando que resolve. `f` aplica as
correções seguras (pastas, modo da pasta de estado e bloco do shell) e deixa as
demais para você decidir. Um `[f]` ao lado do comando indica que a correção é
segura. `u` refaz a checagem. No macOS e no Windows, os reparos podem pedir
administrador: o primeiro `f` mostra o aviso, o segundo roda
`doctor --fix --allow-elevation` e outra tecla cancela.

![Doctor com o aviso sobre o bloco de shell e o comando para aplicá-lo](../images/tui/linux-doctor.png)

O módulo Logs lista as execuções de `~/.setupvibe/logs`, da mais nova para a mais
antiga, com os eventos de cada uma: tempo, status, item e ação. A mensagem de
erro aparece abaixo de cada falha. Sem execução, o painel explica o que vai
aparecer ali.

![Eventos da instalação selecionada no módulo Logs](../images/tui/linux-logs.png)

## Tailscale e Sistema

O módulo Tailscale consulta o cliente local para mostrar esta máquina, os
serviços publicados com `serve` e Funnel e os avisos de saúde. Na Remote, na
Server, na Linux e na Omarchy, `Tab` troca entre nove visões (Esta máquina,
Serviços, Funnel, Painel, Configurações, Máquinas, Diagnóstico, Credencial e
Rede), e cada uma
tem as suas ações: `a` publica e `x` remove um serviço, `f` abre ou fecha um
endereço na internet, `espaço` no Painel publica o SetupVibe pelo nome da
máquina na tailnet, `espaço` e `e` mudam uma configuração e `c`, `d` e `o` conectam,
desconectam e saem da tailnet, sempre com plano e confirmação. O
[capítulo 7](07-servidor-e-seguranca.md#gerenciar-o-tailscale-pelo-setupvibe)
mostra os mesmos passos pelo CLI. A lista da
tailnet identifica cada máquina pelo sistema e pelo IP, com o tipo de conexão
(direta ou por relay) e o último contato.

Use `n` para testar a rede: o diagnóstico inclui UDP, IPv4, IPv6, UPnP,
NAT-PMP, PCP, NAT difícil, portal cativo e latência por relay. Para recarregar
as informações do módulo, use `u`.

As visões Credencial e Rede usam a
[credencial única do Tailscale](../conceitos/tailscale-credencial.md). Na
Credencial, `C` liga ou troca a credencial e `X` a remove, com o nome da rede
digitado. Na Rede, `enter` abre uma máquina, `A` aprova, `V` liga ou desliga o
vencimento da chave, `R` remove com o nome digitado, `t` prepara a etiqueta
`tag:setupvibe` e `N` mostra o command que gera uma chave de entrada no
terminal. Em Esta máquina, `e` coloca a máquina na rede pela credencial.

![Máquina local e dispositivo da tailnet com seus endereços Tailscale](../images/tui/remote-tailscale.png)

O módulo Sistema atualiza a cada segundo as informações do SO e o uso
dos recursos. A seção de CPU exibe um histórico de 60 segundos, a carga e uma
barra por núcleo. As demais seções mostram memória e swap, rede por interface,
atividade dos discos e processos com maior uso de CPU. Use `u` para forçar uma
leitura nova.

![Máquina Linux com os medidores de CPU, memória e disco](../images/tui/linux-maquina.png)

## WSL e QEMU

As edições `windows` e `wsl` têm o módulo **WSL**, com as distros do
Windows. A edição `omarchy` tem o módulo **QEMU**, com as máquinas virtuais
Debian. As duas telas têm o mesmo desenho e executam os mesmos commands do CLI
(`setupvibe wsl distro ...` e `setupvibe omarchy qemu ...`).

![Tela WSL da edição Windows: lista à esquerda e detalhes da instância selecionada](../images/tui/windows-wsl.png)

![Tela QEMU da edição Omarchy: lista à esquerda e detalhes da instância selecionada](../images/tui/omarchy-qemu.png)

A linha de estado mostra o host: no Windows, a virtualização e o WSL; no
Omarchy, o KVM, as ferramentas que faltam ou o `init` que prepara a máquina.
Abaixo ficam dois painéis. À esquerda, as instâncias, cada uma com nome e
estado (`● ativa`, `○ parada`). À direita, os detalhes da instância
escolhida.

![Tela QEMU da edição Omarchy com permissão insuficiente](../images/tui/omarchy-qemu-erro.png)

| Tecla | Ação |
| --- | --- |
| `↑` `↓`, `j` `k` | escolhe a instância ou a ação |
| `Tab` | alterna entre a lista de instâncias e as ações |
| `Enter` | abre as ações da instância ou a ação escolhida |
| `/` | filtra as instâncias pelo nome |
| `u` | relê a lista |
| `s` | no plano, confirma a ação |
| `Esc`, `n` | no plano, cancela sem executar nada |
| `PgUp` `PgDn` | rola o painel de detalhes |

No WSL, as ações de uma distro são ver o estado, iniciar, parar, abrir o shell,
preparar a Remote, exportar e remover. As ações do host são diagnosticar,
preparar o WSL 2, listar as imagens online, instalar ou adotar o Debian e
importar uma distro exportada. No QEMU, as ações de uma VM são ver o estado,
iniciar, parar, abrir o console, preparar a Remote, ejetar a ISO, remover a VM
e remover a VM com o disco, seguidas de diagnosticar, preparar o host, listar e
obter a ISO Debian e criar uma VM.

![Confirmação da remoção na tela WSL da edição Windows, com o aviso e --confirm](../images/tui/windows-wsl-confirmacao.png)

As leituras rodam na hora. Uma ação que muda a máquina pede os campos que
faltam, como o usuário Linux do convidado ou o arquivo de exportação, e mostra
o **plano** com os passos reais do `--dry-run` e o comando equivalente. Com
`s`, a ação executa e o painel mostra o progresso com o tempo decorrido; ao
terminar, mostra o resultado e relê a lista. O shell do WSL e o console do QEMU
suspendem a TUI e voltam a ela quando você sai. Remover uma distro apaga os
dados dela, e a tela avisa para exportar antes.

![Formulário Criar VM na tela QEMU da edição Omarchy, campo 1 de 5](../images/tui/omarchy-qemu-criar.png)

## Proxmox

Nas edições Remote, Omarchy, Linux e Server, o módulo **Proxmox** mostra os seus
servidores Proxmox VE, baixa ISOs e templates, cria VMs e containers LXC, muda
os recursos, os discos, a mídia de CD, a ordem de boot, o cloud-init e as placas
de rede, controla a energia deles, cria snapshots, faz, agenda e restaura backups, clona,
migra e remove máquinas e abre o console delas. A página de conceito
[Proxmox](../conceitos/proxmox.md)
explica como criar o token com a permissão mínima e a diferença entre conectar pela rede e usar o próprio nó.

Sem nenhum servidor, a tela convida a cadastrar o primeiro. `a` abre o
formulário: onde o Proxmox está (**Pela rede** ou **Nesta máquina**), nome,
endereço, identificador do token, segredo e certificado. O segredo aparece como
máscara e vai cifrado para o cofre.

Com um servidor conectado, a tela tem dezenove partes: **Resumo**, com as máquinas
ligadas e a CPU e a RAM de cada nó, **Armazenamento**, **Servidores**,
**Máquinas**, agrupadas por nó, **Detalhes**, **Snapshots**, **Backups**,
**Agendamentos**, **Imagens**, **Rede**, **Armazenamentos**, **Acesso**, **Firewall**,
**Cluster**, **Arquivos de cloud-init**, **Discos**, **Nó**, **Histórico** e **Grupos**. Os doze últimos ocupam o lugar das máquinas
quando você aperta `h`, `y`, `;`, `=`, `-`, `[`, `]`, `\`, `'`, `` ` ``, `%` ou `#`. Num
terminal com menos de 130 colunas, o uso do armazenamento aparece dentro do Resumo. Num
terminal baixo, os snapshots ou os backups ocupam o lugar dos detalhes quando
você aperta `p` ou `o`. A leitura se repete a cada 15 segundos.

| Tecla | Ação |
| --- | --- |
| `c`, `g`, `p` e `o` | levam o foco aos servidores, às máquinas, aos snapshots e aos backups |
| `h` | leva o foco aos agendamentos de backup do servidor |
| `y` | abre as imagens do servidor: ISOs, templates de container e imagens de disco |
| `\` | abre os arquivos de cloud-init do servidor |
| `'` | abre os discos físicos e os pools dos nós |
| `` ` `` | abre o nó da máquina selecionada: estado, serviços, atualizações, registros, tarefas e energia |
| `%` | abre o histórico de uso do que está selecionado, com os maiores consumidores e a previsão dos armazenamentos |
| `#` | abre os grupos do servidor: pools de recursos com membros e uso somado, etiquetas em uso e ações em grupo |
| `Space`, `*`, `@` | na lista de máquinas, `Space` (Espaço) marca uma máquina, `*` marca todas visíveis, `Esc` limpa e `@` põe ou tira etiquetas |
| `;` | abre a rede de um nó: bridges, VLANs, bonds e o que falta aplicar |
| `=` | abre os armazenamentos do servidor: tipo, conteúdo, nós, uso e quem usa |
| `-` | abre o acesso do servidor: usuários, grupos, papéis, tokens e permissões |
| `[` | abre o firewall do servidor: regras, grupos, aliases, conjuntos de IP e opções |
| `]` | abre o cluster do servidor: nós, alta disponibilidade, grupos e opções do datacenter |
| `Tab` | alterna o foco entre os cinco painéis; nas imagens, volta aos servidores |
| `↑` `↓` | escolhe o servidor, a máquina, o snapshot, o backup ou o agendamento |
| `/` | filtra as máquinas por texto |
| `f` e `e` | alternam o filtro de tipo e o de estado; nas imagens, `e` envia um arquivo desta máquina |
| `S` | liga a máquina |
| `s` | desliga pelo sistema da máquina |
| `R` | reinicia |
| `z` e `v` | suspendem e retomam uma VM |
| `x` | nas máquinas, para à força; nos servidores, remove a conexão; durante um envio, pergunta se é para cancelar |
| `M` | nos servidores e nas máquinas, cria uma VM ou um container |
| `n` | cria um snapshot da máquina; nos backups, faz um backup; nos agendamentos, cria um agendamento; nas imagens, baixa uma imagem |
| `i` | nas máquinas, altera núcleos, memória, swap, nome, descrição e início automático; nos backups, muda as anotações e a proteção; nos agendamentos, altera o agendamento |
| `w` | nas máquinas, adiciona, altera ou remove uma placa de rede; nos agendamentos, liga ou desliga o agendamento |
| `r` | nas máquinas, aumenta um disco; nos backups, restaura o backup; nos agendamentos, roda o agendamento agora |
| `U` | muda a ordem de boot de uma VM |
| `,` | abre o cloud-init de uma VM |
| `.` | nas máquinas, abre o console; nos servidores, abre o shell de um nó |
| `b` | nas máquinas, adiciona, move ou remove um disco; nos snapshots, volta a máquina ao snapshot |
| `d` | nos snapshots, apaga o snapshot; nos backups, apaga o backup; nos agendamentos, apaga o agendamento; nas imagens, apaga a imagem; nas máquinas, remove a máquina desligada |
| `l` | clona a máquina ou o modelo |
| `m` | migra a máquina para outro nó |
| `a` | adiciona um servidor |
| `t` | nos servidores, testa o servidor; nas máquinas, troca a mídia do CD de uma VM; nas imagens, cria um modelo a partir de uma imagem de disco |
| `PgUp` `PgDn` | rolam os detalhes, os snapshots, os backups, os agendamentos ou o plano |
| `u` | relê os servidores |

As ações, menos o console, mostram o plano primeiro. A mesma tecla confirma e qualquer
outra cancela. Parar à força corta a energia na hora, então a tela pede o número
da máquina. Remover um servidor pede o nome dele. Você pode sair da tela durante
uma ação: ela continua, e o resultado traz o identificador da tarefa no Proxmox.

Para criar uma máquina, aperte `M` e escolha VM ou container. O formulário começa
pelo nó, porque ele define os armazenamentos, as imagens e as bridges que você
pode usar. Uma VM pede uma ISO para instalar o sistema. Um container pede um
template e já vem com o sistema pronto.

Se a imagem ainda não está no servidor, aperte `y` e depois `n`. Em **Origem**,
**URL** baixa uma ISO ou um template de um link, e **Catálogo** mostra os
templates que o Proxmox oferece. O nó baixa o arquivo pela rede dele. Se o
catálogo aparece vazio, rode `pveam update` no terminal do nó. Para liberar
espaço, escolha uma imagem e aperte `d`: o plano cita as VMs que a têm no CD, e
a tela pede o volume digitado.

Se o arquivo está nesta máquina, aperte `e` para **Enviar imagem**. O plano confere o
espaço livre e avisa quando já existe um arquivo com o mesmo nome. Durante o envio, a
tela mostra o percentual, e `x` duas vezes cancela.

Para não instalar um sistema a cada VM, traga uma imagem de nuvem, como a do Debian,
escolha-a em **Imagens de disco** e aperte `t` para **Criar modelo**. Depois, aperte `l`
sobre o modelo para clonar cada máquina nova. Se uma etapa falha no meio, a tela mostra
o que rodar para terminar ou para apagar a VM.

A tecla `\` abre os **Arquivos de cloud-init**, que instalam pacotes e rodam comandos no
primeiro início de uma VM. `n` grava um arquivo desta máquina no nó, `i` atualiza e `d`
remove. O conteúdo aparece com as senhas ocultas e só numa conexão local, porque a API
do Proxmox não o entrega. Para uma VM usar o arquivo, escolha-o no fim do formulário de
cloud-init dela, na tecla `,`. O passo a passo está em
[Proxmox](../conceitos/proxmox.md#do-download-à-primeira-máquina).

A tecla `'` abre os **Discos** dos nós. `←` e `→` trocam entre os **Discos físicos**, com
uso, saúde e desgaste, e os **Pools**, o espaço montado sobre eles. Para preparar um
disco novo, aperte `f` para ver só os livres e `n` para abrir **Novo pool**. Tudo o que
houver nos discos escolhidos é apagado, então confira o modelo e o número de série no
plano. O disco do sistema aparece com `◆` e não tem ações.

`d` limpa um disco com restos de um uso antigo, ou remove um pool, e pede o caminho ou o
nome digitado. Um pool com disco de alguma máquina não é removido. Limpar só funciona
numa conexão local: por token, a tela mostra o comando para rodar no nó. O passo a passo
está em [Proxmox](../conceitos/proxmox.md#dos-discos-livres-aos-pools).

A tecla `` ` `` abre o **Nó**, para cuidar do próprio servidor. `←` e `→` trocam entre
**Resumo**, **Serviços**, **Atualizações**, **Rede e hora**, **Certificados**, **Registros** e
**Tarefas**, e `o` vai a outro nó. Comece pelo **Resumo**: os avisos dizem o que precisa de
atenção, como um serviço com falha ou um certificado perto de vencer. Quando um backup
falha, abra **Tarefas**, aperte `f` para ver só as que têm erro e leia o registro no detalhe.

Em **Serviços**, os marcados com `◆ essencial` mantêm a sua conexão: eles nunca param, e
reiniciar um pede `Tab` no plano. Em **Atualizações**, `r` lê de novo a lista e `i` mostra
como instalar. A instalação é sua, no shell do nó, que a tecla `.` abre. No **Resumo**, `b`
reinicia e `d` desliga o nó. As máquinas caem com ele, então o plano mostra quais estão
ligadas e a tela pede o nome do nó. O passo a passo está em
[Proxmox](../conceitos/proxmox.md#do-resumo-ao-reinício-do-nó).

A tecla `%` abre o **Histórico** da máquina, do armazenamento ou do nó selecionado. `←` e `→`
trocam entre **Uso**, **Maiores consumidores** e **Previsão**. Em **Uso**, `p` muda o período,
de uma hora a um ano, e `v` troca a média pelo máximo, que mostra os picos. Um `·` na base do
gráfico é um trecho sem dado: a máquina estava desligada, e isso não conta como zero.

Quando o nó estiver lento, abra **Maiores consumidores**, escolha a medida com `m` e aperte
`Enter` para ir à máquina. A **Previsão** diz em quantos dias cada armazenamento enche, pelo
ritmo do último mês. É uma estimativa: a data muda quando o uso muda. O passo a passo está em
[Proxmox](../conceitos/proxmox.md#do-uso-do-nó-à-previsão).

A tecla `#` abre o painel **Grupos**, com as abas **Pools** e **Etiquetas** (`←` e `→`).
Em **Pools**, `n` cria um pool, `i` edita o comentário, `e` põe membros (`Tab` move de outro
pool), `r` tira e `d` remove um pool vazio com o nome digitado. Em **Etiquetas**, `Enter`
filtra a lista de máquinas, `t` põe e `w` tira. Na lista de máquinas, `Space` (Espaço) marca
ou desmarca uma máquina, `*` marca todas as visíveis e `@` abre o formulário de etiquetas.
Em qualquer pool, etiqueta ou seleção marcada, `S` liga, `s` desliga, `x` para à força, `R`
reinicia e `z` suspende; todas menos ligar exigem a quantidade exata digitada, máquinas
pausadas ficam fora de ligar e o resultado aparece por máquina. Na aba **Resumo** do nó
(`` ` ``), `S` liga todas (com `Tab` para `--force`), `x` desliga todas e `m` migra todas,
as duas últimas com o nome do nó digitado.

![Grupos do Proxmox na TUI: pools de recursos, membros e uso somado](../images/tui/linux-proxmox-grupos.png)

![Etiquetas do Proxmox na TUI: etiquetas em uso, cores e regras do datacenter](../images/tui/linux-proxmox-etiquetas.png)

![Plano de ação em grupo no Proxmox na TUI: seleção múltipla, alvos e excluídas](../images/tui/linux-proxmox-grupo-plano.png)

O SetupVibe não define senha para o container. Cole em **Chave pública** a linha
do seu arquivo `.pub` para entrar por SSH. Sem ela, a entrada é pelo console do
nó, e o plano avisa. `Esc` no plano volta ao formulário com o que você digitou.

Para mudar núcleos ou memória, escolha a máquina e aperte `i`. Se ela estiver
ligada, os valores novos podem valer só depois de reiniciar. Para aumentar um
disco, aperte `r` e digite `+10` para somar 10 GiB ou `50` para o tamanho final.
O disco não diminui depois. Numa VM, aumente também a partição, dentro dela.

Para acrescentar ou tirar um disco, aperte `b`. Um disco removido fica guardado
como **sem uso**, e os dados continuam lá. Só **Apagar o volume** os apaga, e a
tela pede o número da máquina. Numa máquina ligada, o disco novo pode aparecer
só depois de reiniciar.

Em **Mover**, na mesma tecla, você leva um disco para outro armazenamento do nó.
Uma VM pode ficar ligada, e um container precisa estar desligado. O volume antigo
fica guardado como **sem uso** até você apagar, ou é apagado no fim da cópia se
você escolher isso.

Para trocar o CD de uma VM, aperte `t` e escolha uma ISO, ou **Sem mídia** para
deixar o leitor vazio. Se ela não tem leitor, ele é criado. Para mudar por onde
ela inicia, aperte `U`: `Espaço` põe ou tira um dispositivo da ordem, `+` sobe e
`-` desce. Ao instalar um sistema, deixe o CD antes do disco. Depois, tire a ISO
ou ponha o disco em primeiro, para a VM não voltar ao instalador. Numa VM ligada,
a ordem nova vale no próximo início.

Se a VM veio de uma imagem de nuvem, aperte `,` para abrir o cloud-init dela. Em
**Editar**, defina o usuário, marque as chaves que podem entrar, cole uma em
**Chave nova** e escolha como cada placa recebe o endereço. O SetupVibe não cria
senha: se já há uma gravada, **Tirar a senha** a apaga. Quando a VM não tem a
unidade que leva esses campos, use **Adicionar unidade**. **Ver configuração**
mostra o que ela vai receber, com a senha oculta. A mudança vale no próximo início.

Quando uma máquina não responde pela rede, aperte `.` para abrir o console dela. A
tela mostra a tecla de saída, e `Enter` entrega o terminal inteiro à sessão. Pela
rede, você sai com `Ctrl+]`, e a TUI volta como estava. Se a tela vier vazia,
aperte `Enter`. O console pede o login da máquina.

Um container tem console de texto. Uma VM só tem com uma porta serial: sem ela, a
tela mostra o comando que cria a porta e o endereço do console gráfico, para abrir
no navegador. Uma máquina desligada não abre console. Com o foco nos servidores,
`.` abre o shell de um nó, que pede um usuário e uma senha dele quando a conexão
usa um token. A sessão por token precisa do Proxmox VE 9 atualizado, como explica
a página de conceito.

Para mudar a rede, aperte `w`. Você adiciona, altera ou remove uma placa, com a
bridge, a VLAN e o firewall. Numa máquina ligada, a mudança pode cortar o acesso
a ela. Se isso acontecer, volte aos valores antigos pela mesma tecla.

Para criar uma rede no nó, aperte `;`. A tela mostra as interfaces e, em
**Pendências**, o que foi gravado e ainda não está em uso. `←` e `→` trocam de nó
e `f` filtra por tipo. Aperte `n` e escolha bridge, VLAN ou bond, `i` para alterar
ou `d` para remover. Uma bridge sem porta liga só as máquinas daquele nó.

Essas mudanças ficam pendentes. Aperte `a` para aplicar ou `x` para descartar: as
duas valem para tudo o que está pendente no nó, também o que foi mudado no
Proxmox. Leia a diferença do plano antes de confirmar. A interface marcada com
**gerência** é o caminho até o nó. Ela não pode ser removida, e mudá-la pede o
nome do nó digitado, porque um erro ali deixa o nó fora da rede.

Para ligar um NAS ou um servidor de backup, aperte `=`. A tela mostra os
armazenamentos do servidor, com o uso em cada nó e quem os usa. `n` pergunta o tipo
e abre o formulário, `i` altera, `d` remove e `f` filtra por tipo. O SetupVibe liga o
que já existe: ele não formata disco nem cria pool. Depois de criar, confira na lista
se nenhum nó aparece como **inativo**.

Um Proxmox Backup Server pede senha, e uma pasta do Windows ou do Samba, só quando
tem usuário. A senha aparece como pontos e vai só para o Proxmox. Se a criação
falhar, digite-a de novo. Numa conexão local, o SetupVibe não envia senha: use uma
conexão pela rede.

Remover tira só a definição, e os dados ficam onde estão. O `local` e os que têm
disco de alguma máquina não podem ser removidos. Desligar um armazenamento que
máquinas ligadas usam pede o nome dele digitado.

Para liberar o servidor a outra pessoa ou ferramenta, aperte `-`. A tela **Acesso** tem
cinco listas, e `←` e `→` passam de uma para outra: **Usuários**, **Grupos**,
**Papéis**, **Tokens** e **Permissões**. `n` cria, `i` altera, `d` remove e `/`
filtra. Um usuário ou token novo não pode nada até receber um papel em **Permissões**.
Para conferir o que vale de fato, selecione o usuário ou o token e aperte `p`.

O **Segredo do token** aparece uma única vez, no resultado. Copie antes de sair da
tela, ou use **Guardar como conexão** para mandá-lo ao cofre. A senha só é pedida ao
criar um usuário do realm `pve`.

O usuário e o token marcados com **esta conexão** são os do próprio SetupVibe e não
podem ser removidos. Uma mudança que pode tirar esse acesso pede o nome da conexão
digitado: se der errado, só dá para refazer o acesso no Proxmox.

Para decidir o que entra e o que sai, aperte `[`. A tela **Firewall** começa no
datacenter, e `l` passa para o nó e para a máquina selecionada. `←` e `→` trocam
entre **Regras**, **Grupos**, **Aliases**, **Conjuntos de IP** e **Opções**.

| Tecla no Firewall | O que faz |
| --- | --- |
| `o` | passa para outro nó |
| `n` `i` `d` | cria, altera e remove |
| `w` | liga ou desliga a regra ou, em **Opções**, o próprio firewall |
| `<` `>` | sobem e descem a regra: a primeira que casa decide |
| `Enter` | num grupo, abre as regras dele; `Esc` volta |
| `e` `x` | põem e tiram um endereço do conjunto |
| `r` | mostra o log do nó ou da máquina |
| `/` | filtra a lista |

O topo da tela avisa quando as regras não valem e diz se a **Gerência** está coberta,
isto é, se uma regra deixa o SetupVibe entrar pela porta 8006. Uma mudança que pode
fechar essa porta pede o nome da conexão digitado. Antes de confirmar, aperte `Tab`: a
tela oferece a regra que falta, já preenchida. O passo a passo para ligar o firewall
está em [Proxmox](../conceitos/proxmox.md#ligar-o-firewall-do-datacenter-com-segurança).

Para juntar servidores ou manter uma máquina no ar quando o nó dela falha, aperte `]`. A
tela **Cluster** mostra se há quórum e quantos votos estão presentes. `←` e `→` trocam
entre **Nós**, **Alta disponibilidade**, **Grupos** e **Opções**. Num servidor sozinho, só
aparecem **Nós** e **Opções**.

| Tecla no Cluster | O que faz |
| --- | --- |
| `n` | cria um cluster, põe uma máquina na alta disponibilidade ou cria um grupo |
| `i` | altera a máquina, o grupo ou as opções |
| `d` | remove um nó desligado, tira a máquina ou remove o grupo |
| `e` | em **Nós**, abre **Entrar num cluster** ou mostra os **Dados de entrada** |
| `m` `r` | migram e realocam a máquina; realocar desliga e liga no outro nó |
| `/` | filtra a lista |

A entrada num cluster termina no terminal do nó: a tela confere, mostra os avisos e o
`pvecm add` para rodar lá. Nenhuma tela pede a senha do outro servidor. Criar um cluster e
remover um nó só rodam quando o SetupVibe está no próprio nó, e pedem o nome digitado. O
passo a passo está em [Proxmox](../conceitos/proxmox.md#montar-um-cluster-de-dois-servidores).

Antes de atualizar uma máquina, aperte `n` e crie um snapshot. Numa VM ligada,
você pode guardar também a memória. Se algo der errado, abra os snapshots com
`p`, escolha um e aperte `b`: a máquina volta àquele estado e perde o que mudou
depois. Voltar e apagar pedem o nome do snapshot digitado.

Um snapshot fica no mesmo disco da máquina. Para ter uma cópia que sobrevive a
ela, aperte `o` e depois `n`. O formulário pede o armazenamento, a compressão, as
notas e como copiar: **Sem parar** serve para quase todo caso, **Pausar** congela
a máquina por um tempo e **Desligar** a deixa fora do ar durante a cópia. Com
**Proteger**, ninguém apaga o backup até a proteção ser tirada. Para mudar a
proteção ou as anotações depois, escolha o backup e aperte `i`. Tirar a proteção
pede o volume digitado.

Para não depender da memória, aperte `h` e depois `n` e agende os backups. O
formulário pede o horário, o armazenamento e as máquinas. As que estão sem backup
agendado já vêm marcadas. Em **Retenção**, **Quantidade** diz quantos backups
guardar por dia, semana ou mês; o que passa disso é apagado a cada execução,
menos os backups protegidos. O horário segue o relógio do servidor, e as setas
trazem exemplos.

O painel mostra a próxima execução de cada agendamento e avisa, em
`! Sem backup agendado`, quais máquinas ficaram de fora. Use `w` para desligar um
agendamento por um tempo e ligar de novo. Apagar, com `d`, pede o ID digitado e
mantém os backups já feitos.

Para fazer os backups na hora, sem esperar o horário, escolha o agendamento e
aperte `r`. O plano mostra as máquinas de cada nó. Os nós rodam um por vez e, se
um falhar, os outros rodam mesmo assim. No fim, a tela mostra o resultado de cada
um. O horário não muda, e a retenção apaga os backups antigos que passam dela.

Para recuperar, escolha o backup e aperte `r`. O padrão cria uma máquina nova e
não mexe na original. **Substituir** restaura por cima da máquina atual: ela
precisa estar desligada, perde os discos que tem, e a tela pede o ID. Apagar um
backup, com `d`, pede o volume digitado.

Num cluster, `m` leva a máquina para outro nó. Uma VM ligada muda sem desligar, e
um container ligado reinicia. Se a VM tem discos que só existem no nó atual, o
plano avisa, e `Tab` aceita a cópia deles.

Para clonar, `l` abre o formulário com o próximo ID livre já preenchido. No fim,
a máquina nova fica selecionada. Para remover, desligue a máquina e aperte `d`: o
plano lista os discos que serão apagados e pede o ID. `Tab` no plano inclui a
limpeza dos backups agendados, das réplicas e dos discos soltos.

Prefira `s` a `x`: desligar pelo sistema dá tempo de gravar os dados. Se um
servidor não responde, a tela mostra a causa e o que fazer, e os outros seguem
visíveis.

## Ansible

Em todas as edições menos na `windows`, o módulo **Ansible** cuida dos seus projetos:
máquinas, segredos cifrados, chaves e diagnóstico. A página de conceito
[Ansible](../conceitos/ansible.md) explica os termos e traz um exemplo completo.

Na lista de projetos, `n` registra uma pasta que já existe e `i` cria um projeto.
`Enter` abre o projeto, e `←` e `→` passam pelas quatro partes:

- **Máquinas**: `n` cria uma máquina, `g` um grupo e `v` uma variável; `e` edita, `d`
  remove, `t` testa a conexão e `f` lê o sistema da máquina.
- **Segredos**: `n` cria, `g` gera um valor aleatório, `e` troca o valor, `d` remove e
  `p` cifra uma senha que estava aberta nos arquivos.
- **Chaves**: `g` gera, `r` cadastra a que a equipe já usa, `t` troca, `s` exporta uma
  cópia, `i` importa e `d` remove.
- **Diagnóstico**: mostra o que falta e como resolver.

`o` muda de ambiente em **Máquinas** e em **Segredos**. Toda mudança mostra o plano, e a
mesma tecla confirma. Senhas, chaves e frases são digitadas num campo escondido, e a
tela nunca mostra um valor guardado. Depois de gerar uma chave, exporte a cópia: sem
ela, perder esta máquina é perder os segredos.

## Máquinas

Na Remote, na Server, na Linux e na Omarchy, o cartão Máquinas do Início abre
a lista das [máquinas que você administra por SSH](../conceitos/maquinas.md).
Ele não tem número: abra com as setas, com um clique ou com `--tab machines`.
O cartão mostra quantas máquinas responderam na última leitura e quantas estão
sem identidade confirmada, sem abrir SSH.

```bash
setupvibe server config set tui.initialTab machines
```

Na Lista, sem nenhuma máquina cadastrada, a tela mostra um começo guiado com
para que o módulo serve, o que ter em mãos e as teclas `n` (adicionar à mão) e
`i` (importar). Com máquinas na lista, cada item traz uma segunda linha com o
próximo passo (`nextStep`, com símbolo, cor e palavra curta). `n` adiciona, `i`
importa, `e` edita, `R` tira da lista, `c` confirma a identidade, `u` lê o
estado agora, `espaço` marca, `a` marca todas, `t` instala o Tailscale nas
marcadas, `w` passa para o endereço da rede Tailscale, `k` instala uma chave,
`s` abre o terminal SSH, `x` roda um comando nas marcadas, `U` atualiza pacotes,
`B` reinicia, `I` instala o SetupVibe remote, `G` gera o inventário do Ansible,
`h` abre o histórico de ações e `Enter` abre o detalhe. No detalhe, o próximo
passo aparece com a explicação, o command e a tecla que o resolve (`c`, `k`,
`u`, `Enter`, `s`, `U` ou `t`).

No cadastro (`n`), o primeiro campo é **Colar comando ou endereço**: ele aceita
`ssh usuario@endereco -p porta -i chave`, `usuario@endereco:porta`, `ssh://` e
IPv6, preenche os campos entendidos sem executar nada, recusa sinais de shell e
avisa o que foi ignorado. Enquanto você navega pelo formulário, a ajuda
acompanha o campo em foco.

Em Chaves, `n` cria uma chave e `X` tira uma chave de uma máquina. Toda ação
mostra o plano antes. Abrir o terminal (`s`), criar uma chave e instalar uma
chave por senha entregam o terminal ao `ssh-keygen` ou ao `ssh`, que pedem a
frase e a senha; a TUI não vê esses valores.

## Tema, ícones e mouse

A TUI separa **modo de brilho** (`tui.theme`) de **tema de cores** (`tui.palette`),
de forma independente: trocar um nunca altera o outro.

- **Modo de brilho (`tui.theme`)**: `night` (escuro, padrão), `day` (claro) ou
  `terminal` (usa as cores ANSI do seu terminal). A tecla `T` ou o botão do
  cabeçalho alternam o modo e gravam em `tui.theme`.
- **Tema de cores (`tui.palette`)**: 21 temas oficiais em truecolor,
  compartilhados com a interface web da máquina (`settings.json`). Pressione
  `P` de qualquer tela (ou `c` no módulo Serviço) para abrir o seletor com
  amostras truecolor, ou defina pela CLI com
  `setupvibe <edição> config set tui.palette <id>`.

No modo `terminal` (ANSI), escolher um tema no seletor continua gravando
`tui.palette` sem alterar `tui.theme`, e o painel lembra que `T` alterna para
os modos escuro ou claro em truecolor. As cores têm nome de papel (`accent`,
`textDim`, `border`), então trocar de tema não muda a estrutura das telas.

### Os 21 temas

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

Os ícones vêm da Nerd Font, instalada pelo SetupVibe. Num terminal sem a fonte,
desligue com `setupvibe remote config set tui.icons false` ou `SETUPVIBE_ICONS=0`: a
interface usa símbolos que dispensam a Nerd Font.

![Consulta de tui.theme com o valor terminal](../images/cli/linux-config.png)

Com `tui.mouse` ligado, que é o padrão, você pode clicar nos controles para
navegar pelos módulos, selecionar itens e consultar detalhes de execuções ou
máquinas da tailnet. Use a roda para rolar as listas e segure `Shift` ao arrastar
para selecionar texto no terminal. Todas essas ações também têm acesso pelo teclado.

## Abrir num módulo e em terminal estreito

A TUI abre no Início, ou no módulo de `tui.initialTab`. A option `--tab` tem
prioridade:

```bash
setupvibe remote tui --tab inventory
setupvibe windows tui --tab wsl
setupvibe omarchy config set tui.initialTab qemu
```

Os valores são `overview`, `inventory`, `user`, `doctor`, `logs`, `tailscale`,
`machine` e `about`, mais `wsl` nas edições `windows` e `wsl`, `qemu` na
`omarchy`, `proxmox`, `machines`, `docker` e `service` na Remote, Omarchy, Linux e Server e
`ansible` em todas, menos na `windows`.
A edição `wsl` aceita só `overview`, `logs`, `tailscale`,
`machine`, `about`, `wsl` e `ansible`, em `--tab` e em `tui.initialTab`. A option `--tab`
aceita só os valores da edição. Em `tui.initialTab`, um módulo gravado
numa edição que não o tem abre o Início. O nome `tab` ficou do modelo antigo por compatibilidade:
`tui.initialTab` e `--tab` continuam com esse nome, mas a interface não tem
abas.

Em terminal com menos de 110 colunas ou 32 linhas, o Inventário estreita as
colunas, encurta o painel de detalhes e reduz os espaços. As listas rolam
quando não cabem.

![Módulo Logs com a lista de execuções e as teclas disponíveis em 80×24](../images/tui/linux-80x24.png)

## Próximo passo

A interface mostra o estado e usa o CLI para gravar a configuração. O capítulo
[Shell e terminal](05-shell-e-terminal.md) mostra os blocos que o SetupVibe
escreve no shell e indica onde ficam as suas personalizações.
