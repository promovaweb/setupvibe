# A TUI

Na primeira abertura, o menu sugere Omarchy quando encontra
`/usr/share/omarchy`, Desktop numa sessão gráfica e Server em Linux sem
interface gráfica. Use as setas e pressione Enter para salvar. Nas próximas
aberturas, a TUI entra na edição salva e mostra o nome no cabeçalho. Para
trocar, pressione `E` ou clique no nome da edição.

A interface de terminal mostra o estado da máquina e os itens que faltam, além
do progresso da instalação. Cada ação executa um comando do CLI em outro
processo e grava o resultado em `~/.setupvibe/`, a mesma pasta consultada pelo CLI.

Abra com `setupvibe` sem argumentos, num terminal interativo:

```bash
setupvibe
```

Fora de um terminal, o binário imprime a ajuda e sai com 2. O comando explícito
`setupvibe desktop tui` sem TTY sai com 8, `NO_TTY`.

## Início

A TUI não tem abas. Ela abre no **Início**, um painel com sete cartões, um por
módulo. Acima dos cartões fica o próximo passo recomendado: migrar uma máquina
do SetupVibe 1, concluir o `init`, corrigir item com falha, atualizar versões ou
instalar o que falta. Um clique no passo abre o módulo onde ele se resolve.

| Cartão | O que resume |
| --- | --- |
| Inventário | barra de progresso, itens por status e uma barra por categoria |
| Usuários | usuários Linux, criação, concessão de sudo e checklist do usuário de trabalho |
| Doctor | problemas, avisos, estado do `init` e os primeiros achados |
| Logs | última execução, eventos com falha e as execuções anteriores |
| Tailscale | estado, IP, tailnet e máquinas online, a cada 15 segundos |
| Máquina | CPU, RAM, disco, carga, rede e histórico de CPU ao vivo |
| Sobre | versão, edição, sistema detectado e aviso de versão nova |

![Tela Início da edição Desktop com os sete módulos e o próximo passo](../images/tui/desktop-inicio.png)

Depois de uma mudança feita no CLI, use `u` para reler o estado. As teclas `1`
a `7` abrem o módulo correspondente a partir de qualquer tela.

## Cabeçalho, rodapé e idioma

O cabeçalho identifica o binário pela versão, pelo módulo atual e pelo sistema
detectado. A mesma faixa traz o selo do produto, o seletor `PT · EN` e o relógio.
No rodapé, as teclas do módulo aparecem separadas das globais. Use `?` para
consultar a lista completa ou `q` para sair. Esses dois controles permanecem
visíveis quando o terminal fica estreito e as últimas teclas deixam de caber.

`L` alterna o idioma e grava em `tui.language`. `T` alterna entre as paletas
`night`, `day` e `terminal`, grava em `tui.theme` e pode ser acionado pelo ícone
de tema no cabeçalho. Com `SETUPVIBE_LANG` definida, o idioma fica fixo nas
próximas execuções.

## Teclas

| Tecla | Ação |
| --- | --- |
| `1` a `7` | abre o módulo do número |
| `←` `→` `↑` `↓` | move entre os cartões do Início |
| `Enter` ou `espaço` | abre o cartão selecionado |
| `Esc` ou `Backspace` | volta ao Início; no Início, sai |
| `L` | troca o idioma |
| `T` | troca o tema |
| `u` | relê o estado |
| `?` | mostra ou esconde a ajuda |
| `q` ou `Ctrl+C` | sai |

Dentro de um módulo, `Esc` e o botão **← Voltar** retornam ao Início. O rodapé é
clicável: cada tecla exibida também funciona como botão.

![Ajuda do Inventário com as teclas de seleção, filtro e navegação](../images/tui/desktop-ajuda.png)

## Inventário

O módulo abre com as categorias à esquerda e as ferramentas à direita. Cada
categoria mostra `instalados/total` e uma barra. Cada ferramenta mostra nome,
status e versão, com a borda colorida quando o estado é instalado,
desatualizado ou falhou.

| Tecla | Ação |
| --- | --- |
| `c` e `f` | levam o foco às categorias e às ferramentas |
| `Tab` | alterna o foco entre os dois painéis |
| `j` `k` ou `↓` `↑` | move no painel com foco; nas categorias, troca de categoria |
| `h` `l`, `[` `]`, `←` `→` | troca de categoria |
| `g` e `End` | vão ao primeiro e ao último item |
| `espaço` | marca ou desmarca o item |
| `a` | marca todas as ferramentas que ainda podem ser instaladas; de novo, desmarca |
| `s` | alterna o filtro: todos, para instalar, instalados, com problema |
| `i` | instala os itens marcados, ou o item atual quando nada está marcado |
| `r` | remove os itens marcados, ou o item atual |

O filtro aparece no título do painel, com a contagem de itens visíveis sobre o
total. `s` percorre os quatro estados e volta ao primeiro.

![Inventário Desktop filtrado por ferramentas para instalar, com uma linguagem marcada](../images/tui/desktop-inventario.png)

Instalar e remover usam duas etapas. A primeira monta o plano com `--dry-run` e
mostra os passos na tela. A segunda confirma a execução ou cancela com outra tecla. Essa
divisão evita que um clique instale algo que você não leu.

![Plano de instalação com os passos previstos e a tecla de confirmação](../images/tui/desktop-plano.png)

Durante a execução, o painel de detalhes mostra uma barra com os passos
concluídos e o tempo decorrido em segundos. Os últimos passos aparecem com
`✓`, `✗` ou `↷`, acompanhados da mensagem de cada falha. Esses indicadores
usam o log da execução. Ao terminar, a borda fica verde ou vermelha e você pode
pressionar qualquer tecla para voltar aos detalhes.

![Instalação em andamento com barra de progresso e o primeiro passo registrado](../images/tui/desktop-progresso.png)

![Instalação concluída com a contagem de passos e os últimos eventos](../images/tui/desktop-resultado.png)

## Consultar e criar usuários no Linux

![Contas Linux ana e deploy com os UIDs e o checklist de permissões](../images/tui/desktop-usuarios.png)

Em **Usuários**, dê um duplo clique no nome ou selecione a conta e pressione
Enter. O modal mostra os identificadores, os grupos, o diretório pessoal,
o shell, as regras sudo e a situação da senha e da conta. Dados protegidos
aparecem como indisponíveis quando o Linux restringe a consulta. Esc fecha
os detalhes e mantém a seleção e o filtro.

![Ficha de ana com UID, diretório pessoal, grupos e regras sudo](../images/tui/desktop-ficha.png)

Em **Usuários**, tecle `n` para abrir **Criar usuário**. Preencha o nome,
a permissão, a senha local e a confirmação. A senha também é obrigatória para
quem recebe sudo sem senha. Para autorizar o login por SSH, cole a chave pública no campo opcional. Use Tab para navegar e Enter no botão de criação.
Esc fecha o modal.

![Formulário Criar usuário com nome, permissão, confirmação da senha e chave pública SSH](../images/tui/desktop-criar-usuario.png)

## Doctor e Logs

O módulo Doctor agrupa os mesmos achados do `setupvibe desktop doctor`: problemas,
avisos e itens aprovados, cada um com o comando que resolve. `f` aplica as
correções seguras (pastas, modo da pasta de estado e bloco do shell) e deixa as
demais para você decidir. Um `[f]` ao lado do comando indica que a correção é
segura. `u` refaz a checagem.

![Doctor com o aviso sobre o bloco de shell e o comando para aplicá-lo](../images/tui/desktop-doctor.png)

O módulo Logs lista as execuções de `~/.setupvibe/logs`, da mais nova para a mais
antiga, com os eventos de cada uma: tempo, status, item e ação. A mensagem de
erro aparece abaixo de cada falha. Sem execução, o painel explica o que vai
aparecer ali.

![Eventos da instalação selecionada no módulo Logs](../images/tui/desktop-logs.png)

## Tailscale e Máquina

O módulo Tailscale consulta o cliente local para mostrar esta máquina, os
serviços publicados com `serve` e Funnel e os avisos de saúde. A lista da
tailnet identifica cada máquina pelo sistema e pelo IP, com o tipo de conexão
(direta ou por relay) e o último contato.

Use `n` para testar a rede: o diagnóstico inclui UDP, IPv4, IPv6, UPnP,
NAT-PMP, PCP, NAT difícil, portal cativo e latência por relay. Para recarregar
as informações do módulo, use `u`.

![Máquina local e dispositivo da tailnet com seus endereços Tailscale](../images/tui/remote-tailscale.png)

O módulo Máquina atualiza a cada segundo as informações do sistema e o uso
dos recursos. A seção de CPU exibe um histórico de 60 segundos, a carga e uma
barra por núcleo. As demais seções mostram memória e swap, rede por interface,
atividade dos discos e processos com maior uso de CPU. Use `u` para forçar uma
leitura nova.

![Máquina Desktop com os medidores de CPU, memória e disco](../images/tui/desktop-maquina.png)

## Tema, ícones e mouse

A paleta `terminal` usa as cores ANSI do seu terminal. O SetupVibe também oferece
`night` (padrão) e `day`. As
cores têm nome de papel (`accent`, `textDim`, `border`), então a troca de paleta
não muda as telas. A escolha fica em `tui.theme`.

Os ícones vêm da Nerd Font, instalada pelo SetupVibe. Num terminal sem a fonte,
desligue com `setupvibe desktop config set tui.icons false` ou `SETUPVIBE_ICONS=0`: a
interface usa símbolos que dispensam a Nerd Font.

![Consulta de tui.theme com o valor terminal](../images/cli/desktop-config.png)

Com `tui.mouse` ligado, que é o padrão, você pode clicar nos controles para
navegar pelos módulos, selecionar itens e consultar detalhes de execuções ou
máquinas da tailnet. Use a roda para rolar as listas e segure `Shift` ao arrastar
para selecionar texto no terminal. Todas essas ações também têm acesso pelo teclado.

## Abrir num módulo e em terminal estreito

A TUI abre no Início, ou no módulo de `tui.initialTab`. A option `--tab` tem
prioridade:

```bash
setupvibe --tab inventory
setupvibe desktop config set tui.initialTab logs
```

Os valores são `overview`, `inventory`, `user`, `doctor`, `logs`, `tailscale`,
`machine` e `about`. O nome `tab` ficou do modelo antigo por compatibilidade:
`tui.initialTab` e `--tab` continuam com esse nome, mas a interface não tem
abas.

Em terminal com menos de 110 colunas ou 32 linhas, o Inventário estreita as
colunas, encurta o painel de detalhes e reduz os espaços. As listas rolam
quando não cabem.

![Módulo Logs com a lista de execuções e as teclas disponíveis em 80×24](../images/tui/desktop-80x24.png)

## Próximo passo

A interface mostra o estado e usa o CLI para gravar a configuração. O capítulo
[Shell e terminal](05-shell-e-terminal.md) mostra os blocos que o SetupVibe
escreve no shell e indica onde ficam as suas personalizações.
