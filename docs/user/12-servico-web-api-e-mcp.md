# Serviço, interface web, API e MCP por HTTP

Com o serviço do SetupVibe, você acompanha e opera a máquina pelo navegador,
por uma API HTTP e por um servidor MCP que um agente alcança pela rede. O
serviço é o mesmo binário rodando sem parar: um servidor HTTP, um coletor que
mede o sistema a cada minuto e um banco com sete dias de histórico.

Este capítulo segue a ordem de uso: subir o serviço, criar o acesso na primeira
execução, entrar, percorrer a interface web, chamar a API, conectar um agente
por HTTP e proteger o acesso. No fim, uma tabela resume os problemas comuns.
Para um resumo rápido da arquitetura, consulte
[Serviço web e MCP](../conceitos/servico-web-e-mcp.md).

## Quando usar o serviço

Use o serviço quando você quer ver a máquina sem abrir um terminal nela: uma
VPS que você acompanha pelo navegador, um servidor da equipe com painel
compartilhado ou um agente de IA que roda em outra máquina e precisa do estado
desta. Para operar a máquina em que você está sentado, a [TUI](04-a-tui.md)
continua mais direta, e o [MCP por stdio](08-agentes-e-mcp.md) basta para um
agente local.

O serviço existe nas edições Remote, Linux, Omarchy e Server, as que rodam em
Linux com systemd. macOS, Windows e WSL não têm o command `service`.

Os exemplos deste capítulo vêm de um serviço de ensaio na máquina de exemplo
do guia, com a edição Linux, uma pasta de dados temporária e a porta 7641. As
saídas são reais, com três ajustes: a pasta pessoal aparece como `~`, o usuário
como `ana`, e endereços, códigos, chaves e hashes aparecem como marcadores
entre `<` e `>`. Numa instalação comum, a porta é a 7373.

## Subir e instalar o serviço

Você pode rodar o serviço em primeiro plano para experimentar e, depois,
instalá-lo como unit do systemd para ele subir com a máquina.

### Em primeiro plano

`service run` escuta em `service.host:service.port`, por padrão
`0.0.0.0:7373`. As options `--host` e `--port` vencem as chaves naquela
execução.

```bash
setupvibe linux service run --port 7641
```

```text
SetupVibe setup code: <código>  (open the web interface, type it and choose the 6-digit PIN)
{"time":"2026-12-07T19:09:06.652Z","event":"auth","source":"auth","message":"No account yet: the setup code is shown on the terminal of the machine.","name":"setup_pending"}
{"time":"2026-12-07T19:09:06.658Z","event":"start","message":"Service listening on 0.0.0.0:7641."}
SetupVibe service listening on 0.0.0.0:7641. Stop it with Ctrl+C.
```

As linhas JSON são o log do serviço, que também fica em
`~/.setupvibe/logs/service.log`. A option global `--service` tem o mesmo efeito
de `service run`. `Ctrl+C` ou SIGTERM param o serviço com o banco gravado.

### Como unit do systemd

`service install` grava `/etc/systemd/system/setupvibe.service`, roda
`systemctl daemon-reload` e `systemctl enable --now`. Fora da edição Server, os
passos usam `sudo -n`. Veja o plano antes:

```bash
setupvibe linux service install --dry-run
```

```text
service install (dry run)

Unit: /etc/systemd/system/setupvibe.service

# Written by setupvibe service install. Remove it with setupvibe service uninstall.
[Unit]
Description=SetupVibe service (HTTP, statistics and web interface)
Wants=network-online.target
After=network-online.target

[Service]
Type=simple
User=ana
Environment=PATH=/home/ana/.local/bin:/home/ana/.local/share/mise/shims:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
ExecStart=~/hub/setupvibe/dist/setupvibe linux service run
Restart=always
RestartSec=5
TimeoutStopSec=15
KillSignal=SIGTERM

[Install]
WantedBy=multi-user.target

Steps

1. Prepare the unit text for /etc/systemd/system/setupvibe.service
   → write the unit to a temporary file (User=ana)
2. Install the unit at /etc/systemd/system/setupvibe.service
   → sudo install -m 0644 <temporary file> /etc/systemd/system/setupvibe.service.new && sudo mv -f /etc/systemd/system/setupvibe.service.new /etc/systemd/system/setupvibe.service
3. Reload the systemd units
   $ sudo systemctl daemon-reload
4. Enable and start setupvibe.service
   $ sudo systemctl enable --now setupvibe.service
```

`User=` é a conta que rodou o comando, e root na edição Server. Para aplicar,
tire o `--dry-run`; `--yes` pula a confirmação. A unit não carrega segredo.

O `Environment=PATH=` leva `~/.local/bin` e os shims do mise antes dos diretórios do sistema, então os comandos instalados no espaço do usuário respondem dentro do serviço. Quando o `doctor` avisar que `~/.local/bin` falta no PATH do serviço, regrave a unit com `setupvibe <edição> service install --yes` em vez de abrir um shell novo.

### Conferir o estado e os endereços

`service status` mostra a unit, o processo, a conta, as permissões, as fontes
do coletor e o banco:

```bash
setupvibe linux service status
```

```text
Service

  Unit             not installed
  Process          running (PID 3506605)
  Address          0.0.0.0:7373 (in use)
  Last collection  2026-12-07T19:10:00.000Z
  Account          not created; setup code <código>
  Entry            open
  API              off
  Docker access    off
  API key          none
  MCP URL          off
  Executable       2.0.0-dev.63

Sources

  system    ✓ ok
  docker    - disabled  Docker access is off.
  sizes     ✓ ok
  database  ✓ ok

Database

  File               ~/.setupvibe/service.db
  Size               255448 bytes
  Schema             4
  samples            1 rows
  disk_samples       1 rows
  net_samples        2 rows
  docker_samples     0 rows
  container_samples  0 rows
  collector_events   4 rows
  size_measurements  0 rows
  schema_migrations  4 rows

Installed at boot: no
```

`service url` lista um endereço por interface útil e marca o do Tailscale:

```bash
setupvibe linux service url
```

```text
http://<ip-da-rede-local>:7641  ens18
http://<ip-do-tailscale>:7641  tailscale0  Tailscale
```

`status`, `url` e `mcp-url --rotate` mostram o endereço em que o serviço em
execução escuta, inclusive quando ele subiu com `--host` ou `--port`: o
serviço grava host e porta em `service.lock`, depois do PID. No ensaio, a
porta 7641 do `service run --port 7641` aparece sem mudar nenhuma chave, e a
linha `Address` termina com `(in use)`. Com o serviço parado, os três leem as
chaves `service.host` e `service.port`; a linha vira
`(settings; the service is not running)` e o `url` avisa
`From the settings (service.host, service.port): the service is not running.`
O JSON traz `addressSource`, `running` ou `settings`. Na TUI, a tela Serviço
mostra a mesma nota abaixo dos endereços.

### Remover a unit

`service uninstall` roda `systemctl disable --now`, apaga a unit e recarrega o
systemd. O `service.db`, a conta e as chaves ficam na pasta de dados. Sem unit
instalada, nada muda:

```bash
setupvibe linux service uninstall --dry-run
```

```text
No unit setupvibe.service is installed; nothing to remove.
```

## Primeira execução

Na primeira vez, você cria o único acesso da máquina em três passos, numa
tela só. Abra um dos endereços de `service url` no navegador: sem conta, o
serviço leva qualquer página para `/setup`. O rodapé da tela traz o comando
`setupvibe service status`, com o botão **Copiar**.

![Tela Primeira execução com o código do terminal, o PIN de seis dígitos e as permissões da API e do Docker](../images/web/primeira-execucao.png)

1. **Código do terminal.** Copie o código que `service run` mostrou, ou que
   `service status` repete na linha `Account`. O código prova que você tem
   acesso ao terminal da máquina. Errar o código conta no limite de tentativas.
2. **PIN de entrada.** Escolha um PIN de exatamente 6 dígitos e confirme. O
   serviço recusa PIN fraco: seis dígitos iguais, sequências como `123456` ou
   `654321` e PINs comuns.
3. **Permissões.** Ligue ou deixe desligadas as duas permissões:
   - **Habilitar a API** aceita chamadas com a chave da API em `/api/v1`. A
     sessão do navegador funciona com ela desligada.
   - **Habilitar o Docker** deixa o serviço abrir o socket do Docker para ler e
     mudar containers, coletar as estatísticas do Docker e mostrar o módulo
     Docker na web.

**Criar conta** grava a conta, apaga o código e já abre a sessão. Uma segunda
tentativa de criar conta recebe `409 already_configured`. Você muda as
permissões depois em Configurações ou pelo terminal com `service settings`:

```bash
setupvibe linux service settings
setupvibe linux service settings --docker on --dry-run
```

```text
Service settings

  API            on
  Docker access  off
  Docker socket  opens
Service settings (dry run)

  API            on
  Docker access  on
  Docker socket  opens

Would change: dockerEnabled.
```

`Docker socket` diz se o socket abre para o usuário do serviço. Quando não
abre, a web mostra a dica de adicionar o usuário ao grupo `docker` e
reiniciar o serviço.

## Entrar, trocar o PIN e recuperar o acesso

Com a conta criada, você entra só com o PIN: o sexto dígito envia sozinho e
`Esc` limpa o campo. A sessão dura até 7 dias sem uso
e no máximo 30 dias.

![Tela Entrar com os seis campos do PIN](../images/web/entrada.png)

O serviço limita os erros de duas formas. Cinco PINs errados do mesmo IP em 15
minutos levam a `429 too_many_attempts` com `Retry-After`. Vinte PINs errados
em uma hora, de qualquer IP, travam a entrada por 15 minutos com
`423 login_locked`.

Para trocar o PIN na web, abra **Configurações**, digite o PIN atual e o novo
duas vezes e use **Trocar PIN**. As outras sessões terminam; a sua continua.

Se você esqueceu o PIN, troque-o pelo terminal da máquina com
`service reset-pin`. O command pede o PIN novo duas vezes sem eco, ou lê uma
linha da entrada padrão com `--pin-stdin`:

```bash
printf '%s\n' "$NOVO_PIN" | setupvibe linux service reset-pin --pin-stdin
```

```text
✓ New PIN saved. 1 session ended. Sign in again in the web interface.
```

`reset-pin` encerra todas as sessões, destrava a entrada e zera os erros
contados. Estatísticas, permissões, chave da API e URL do MCP ficam como
estavam. Um PIN fraco é recusado sem mudar nada:

```text
error This PIN is too easy to guess: avoid six equal digits, runs like 123456 or 654321 and common PINs. Nothing changed. [2 USAGE]
```

Rode `reset-pin`, `api-key`, `mcp-url` e `settings` com a mesma conta que roda
o serviço, que é root na edição Server.

## A interface web

A web mostra os mesmos módulos da TUI da edição, na mesma ordem e com as
mesmas teclas. Tudo o que muda a máquina passa pelos mesmos commands
registrados, com plano, confirmação, progresso e resultado.

![Painel da web com a barra lateral dos módulos, a faixa ao vivo, o próximo passo e as seções operacionais da máquina](../images/web/dashboard.png)

A barra lateral exibe a marca no topo, reúne os módulos em grupos e
numera cada um de `1` a `9` e `0`. Ao lado do nome aparece o número de
pendências do módulo. **Painel** fica no topo e **Sobre**
fica no fim, sempre visíveis. **Sistema**, **Tailscale** e **Docker** são grupos
próprios, com as telas de cada um dentro. Cada grupo tem ícone e cor próprios. Clique no nome de um grupo para abrir ou fechar. O
navegador guarda o estado de cada grupo, e na primeira visita só o primeiro
fica aberto. Um grupo fechado mostra a soma das pendências, e abrir uma página
pela tecla ou por um link abre o grupo dela. O rodapé da barra traz a versão e o estado da
atualização. `Esc` volta ao Painel. No topo ficam o breadcrumb (com a pílula
da edição no início, que leva a **Configurações › Edição**, seguida do nome da
máquina e da tela atual), o estado da conexão (**Ao vivo**), o idioma (PT ou
EN), o modo de brilho (escuro, claro ou do sistema) e o menu da conta, com a
saída.

A web abre no tema **Marinho** escuro por padrão (marinho profundo com destaque
limão e sucesso em verde-água) e preserva **Petróleo** junto dos outros 19
temas: 21 temas de cor ao todo. Você escolhe o tema de cores da máquina em
**Configurações › Aparência** (`/settings/appearance`); a escolha fica salva
em `tui.palette` no `settings.json` e vale tanto para a web quanto para a TUI.
O modo de brilho no topo (**Escuro**, **Claro** ou **Do sistema**) é
independente do tema de cores e fica guardado no navegador: com **sistema**, a
web segue o modo claro ou escuro do seu computador e troca junto quando ele
muda. O texto usa a fonte Inter e os números, IDs, versões, teclas e comandos
usam a JetBrains Mono. As duas vêm do Google Fonts, sob a licença SIL Open Font
License 1.1, e o próprio serviço as entrega: a página não busca nada fora da
sua máquina. A tela **Sobre** lista as duas nos créditos.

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

O conteúdo ocupa toda a largura da janela. Cada tela mostra um assunto por
vez: no máximo uma faixa de resumo no topo e o conteúdo principal abaixo.
No celular, a barra lateral abre pelo botão **Menu**.

### Submenus e abas

Os módulos com mais de um assunto abrem um submenu na barra lateral. Cada
item do submenu é uma visão com endereço próprio, que você pode salvar ou
compartilhar:

| Módulo | Visões e endereços |
| --- | --- |
| Sistema | Resumo (`/machine`), CPU e memória (`/machine/cpu`), Armazenamento (`/machine/storage`), Rede (`/machine/network`) e Processos (`/machine/processes`) |
| Docker | Containers (`/docker`, detalhe em `/docker/containers/:id`), Serviços (`/docker/services`, detalhe em `/docker/services/:id`), Stacks (`/docker/stacks`, `/docker/stacks/sources`, `/docker/stacks/:name`, `/docker/stacks/:name/source`, `/docker/stacks/:name/source/select`, `/docker/stacks/:name/map`, `/docker/stacks/new`, `/docker/stacks/:name/edit`), Redes (`/docker/networks`, detalhe em `/docker/networks/:id`), Volumes (`/docker/volumes`, detalhe em `/docker/volumes/:id`), Imagens (`/docker/images`, detalhe em `/docker/images/:id`), Nós (`/docker/nodes`, detalhe em `/docker/nodes/:id`, entrada de máquinas em `/docker/swarm/join`), Segredos (`/docker/secrets`, detalhe em `/docker/secrets/:id`), Configs (`/docker/configs`, detalhe em `/docker/configs/:id`), criação em `/docker/networks/new`, `/docker/volumes/new`, `/docker/secrets/new` e `/docker/configs/new`, Logs ao vivo (`/docker/logs/:kind/:ref`) e Histórico de logs (`/docker/logs/history`, fonte em `/docker/logs/history/:kind/:ref`, dia em `/docker/logs/history/:kind/:ref/:day`) |
| Tailscale | Esta máquina (`/tailscale`), Serviços (`/tailscale/services`, detalhe em `/tailscale/services/<service>`), Funnel (`/tailscale/funnel`), Painel (`/tailscale/panel`), Configurações (`/tailscale/settings`), Máquinas (`/tailscale/peers`, detalhe em `/tailscale/peers/<peer>`) e Diagnóstico (`/tailscale/check`); Serviços, Funnel, Painel e Configurações só na Remote, na Server, na Linux e na Omarchy |
| Configurações | Acesso (`/settings`), Segredos (`/settings/secrets`), Edição (`/settings/edition`) e Aparência (`/settings/appearance`) |

O submenu abre sozinho no módulo em que você está, e o módulo continua com o
número de pendências e a tecla da TUI. `[` e `]` passam para a visão
anterior ou para a seguinte. Com a barra recolhida e no celular, as visões
aparecem como abas logo abaixo do título da tela.

Nas outras telas, os assuntos ficam em abas na própria página: Usuários
(Contas e Conferência), Doctor (A corrigir e Em ordem), QEMU (Máquinas
virtuais e Host) e o filtro de status do Inventário. A aba escolhida tem
caminho próprio, como `/doctor/ok`. Cada aba é um link: abra em outra aba do
navegador com `Ctrl`, `Cmd` ou o botão do meio. As setas, `Home` e `End` andam
entre as abas, e `[` e `]` também.

### Tailscale como gerenciador

Na Remote, na Server, na Linux e na Omarchy, o Tailscale da web gerencia a
máquina na tailnet, com os mesmos commands da TUI e do CLI (spec 0049):

- **Serviços** lista o que o Serve publica, com o endereço, o destino local, o
  protocolo e se o Funnel o abre na internet. **Publicar serviço** abre o
  formulário (porta local, caminho, protocolo e porta na tailnet) e o detalhe
  de um endereço tem **Remover**.
- **Funnel** diz se a tailnet permite o Funnel e mostra cada endereço HTTPS.
  **Abrir na internet** só roda depois de um alerta que nomeia a URL e a
  porta. Sem o Funnel na tailnet, a tela diz o próximo passo.
- **Configurações** mostra as opções de `tailscale set` em interruptores, com
  o exit node, o nome na tailnet e as rotas anunciadas em campos. Exit node,
  Tailscale SSH desligado e shields up pedem a confirmação de mudança
  sensível. Quando a mudança pede sudo, a tela mostra
  `sudo tailscale set --operator=$USER`.
- Em **Esta máquina**, **Conectar**, **Desconectar** e **Sair da tailnet**
  avisam que o acesso pela tailnet cai. A web agenda a desconexão para 5
  segundos depois da confirmação e mostra que a conexão vai cair, sem ficar
  esperando uma resposta.

Toda ação abre o diálogo de operação com o plano do `--dry-run`. A chave de
autenticação nunca aparece no plano, no log ou na tela.

![Visão Serviços do Tailscale com a faixa de resumo, o botão Publicar serviço e a tabela dos endereços publicados](../images/web/tailscale-servicos.png)

![Visão Funnel do Tailscale com o Funnel habilitado na tailnet e os endereços HTTPS, cada um com a sua exposição](../images/web/tailscale-funnel.png)

A visão Painel (`/tailscale/panel`) publica o próprio SetupVibe pelo nome da
máquina na tailnet. O interruptor abre o diálogo com o plano; um endereço que
já atende outro destino abre o alerta Substituir, que nomeia esse destino.

![Visão Painel do Tailscale com o painel publicado, o endereço da tailnet, os botões Copiar e Abrir e o destino local](../images/web/tailscale-painel.png)

![Visão Configurações do Tailscale com os interruptores do nó e o campo do exit node](../images/web/tailscale-configuracoes.png)

As tabelas mostram até seis colunas. Clicar numa linha abre a página de
detalhe do item (como `/docker/containers/:id` para containers, ou
`/docker/volumes/:id` para volumes), com todos os dados dela, inclusive os que
não cabem na tabela, como o ID e a criação de um container do Docker.

Um endereço antigo com parâmetro (`?`) perde a query string ao abrir, mantendo
o caminho limpo (spec 0111). As âncoras antigas das Configurações continuam
funcionando: `/settings#segredos` vai para `/settings/secrets`,
`/settings#edicao` vai para `/settings/edition` e `/settings#aparencia` vai
para `/settings/appearance`.

Ao trocar de módulo, a barra lateral e o topo ficam parados e só o conteúdo
muda. Números, anéis e gráficos acompanham cada leitura. Com a opção de
reduzir movimento ligada no sistema, a web mostra tudo sem animação.

No Painel, a faixa do topo traz CPU, memória, disco e rede ao vivo, cada
indicador com um anel, o número e a linha das últimas seis horas. Abaixo vêm
o próximo passo e as seções operacionais com os cards proporcionais de cada
módulo (discos, máquina, inventário, atualizações pendentes, Doctor, últimas
execuções, containers, Tailscale, usuários, serviço e sistema), sem abas.
Links antigos como `/?tab=history` abrem o mesmo Painel normalmente; o
histórico completo com projeção fica no módulo **Sistema** (`/machine`).
Listas vazias dizem o que falta, o motivo e a ação que resolve.

| Na web | Endereço | Tecla | Na TUI | O que você faz |
| --- | --- | --- | --- | --- |
| Painel | `/` | `Esc` | Início | vê CPU, memória, disco e rede ao vivo, o próximo passo e as seções operacionais com cards para cada módulo |
| Inventário | `/inventory` | `1` | Inventário | consulta os itens por categoria e status, instala, remove ou atualiza um item ou um lote |
| Usuários | `/users` | `2` | Usuários | vê o Dashboard dos Usuários e a grade de cartões, a conferência em `/users/check`, abre a página do usuário (`/users/<login>`) com ações de sudo e cria contas em `/users/new` com formulário e FAQ |
| Doctor | `/doctor` | `3` | Doctor | lê problemas e avisos com o comando que resolve (itens em ordem em `/doctor/ok`) e aplica as correções seguras |
| Logs | `/logs` | `4` | Logs | relê as execuções do SetupVibe e os eventos de cada uma em `/logs/<run>` |
| Tailscale | `/tailscale` | `5` | Tailscale | vê esta máquina, a tailnet, os serviços publicados e roda o teste de rede |
| Sistema | `/machine` | `6` | Sistema | acompanha SO, CPU, memória, discos e rede ao vivo |
| Sobre | `/about` | `7` | Sobre | vê executável, versão, edição, runtime e o aviso de versão nova |
| Proxmox | `/proxmox` | `8` | Proxmox | conecta servidores Proxmox VE, vê nós, VMs, containers LXC e armazenamento, mostra o uso ao longo do tempo e a previsão de quando um armazenamento enche, abre a página de cada máquina (`/proxmox/:connection/guests/:vmid`) e a de cada nó (`/proxmox/:connection/node/:node`), baixa, envia e apaga ISOs, templates e imagens de disco, cria modelos, VMs e containers, cuida dos arquivos de cloud-init, muda recursos, discos, mídia de CD, ordem de boot, cloud-init e placas de rede, controla a energia, cria snapshots, faz, agenda e restaura backups, clona, migra, remove, leva ao console, cuida da rede dos nós, define os armazenamentos, mostra os discos físicos e cria pools sobre eles e cuida de usuários, papéis, tokens, permissões e do firewall |
| Docker | `/docker` | `9` | Docker | lista containers, serviços, stacks do Swarm (com seleção de arquivos fonte em `/docker/stacks/sources` e `/docker/stacks/:name/source/select`, mapa visual em `/docker/stacks/:name/map`, detalhe com abas Serviços em `/docker/stacks/:name`, Mapa e Arquivo fonte em `/docker/stacks/:name/source`, editor com trava SHA-256, deploy e remoção), redes, volumes e imagens (cada recurso com página própria em `/docker/:view/:id`), abre logs ao vivo (`/docker/logs/:kind/:ref`) e executa ações em containers, serviços e stacks do Swarm; aparece desabilitado com o acesso ao Docker desligado |
| Configurações | `/settings` | `0` | Serviço | troca o PIN, liga e desliga as permissões, gera e revoga a chave da API e a URL do MCP, escolhe a edição padrão e o tema de cores da máquina (`/settings/appearance`) |
| API | `/api-docs` | sem tecla | Serviço (linhas da API) | abre `/api-docs`, com o endereço base, o `openapi.json` e o Swagger UI para experimentar as rotas |
| Migração | `/migrate` | `M` | Migração | aparece só enquanto há um SetupVibe 1 a migrar; mostra o que foi encontrado e roda o `migrate` |

Os números seguem a ordem da edição. Na Omarchy, o módulo QEMU (`/qemu`, aba do host em `/qemu/host` e detalhe da VM em `/qemu/vms/<vm>`)
fica com o `8`, Docker com o `9` e Configurações com o `0`; o Proxmox não tem
tecla e abre pela barra lateral. Sem sessão, a web abre em
`/login`; antes de a conta existir, em `/setup`.

### Inventário e a ficha de um item

O Inventário abre na aba **Kits** (`/inventory`), com os kits de
instalação em uma grade uniforme de até três colunas: cada cartão mostra uma
capa com os símbolos das tecnologias do kit, o nome, o estado resumido com a
contagem de instaladas, a descrição curta, a ação principal (**Instalar** ou
**Atualizar**) e o botão **Detalhes**. A lista de ferramentas fica na página do
kit. Clicar em **Detalhes** abre a página própria do kit em
`/inventory/kit-<id>` (por exemplo `/inventory/kit-python` ou
`/inventory/kit-laravel`), com botão **Voltar** para a grade, cabeçalho com o
estado e a ação do kit, filtro por estado e a tabela completa das
ferramentas com nome, descrição curta, versão instalada, estado com símbolo e
palavra, método de instalação, link para o item em `/inventory/<id>` e chave
para deixar itens de fora antes de executar pelo diálogo de operação, o mesmo
de `bundle install`. Links antigos `/inventory?bundle=<id>` redirecionam para
`/inventory/kit-<id>`. Instalar um kit instala só os itens ainda não
instalados. O [capítulo 3](03-itens-e-versoes.md#pacotes-de-instalação)
mostra os kits pelo terminal.

As outras abas mostram a lista de ferramentas. **Todos** fica em
`/inventory/list/all`, as demais abas de situação ficam em
`/inventory/list/<status>` e o filtro por categoria fica em
`/inventory/category/<categoria>`. Todas as abas
começam com uma faixa de números, sem barra: Instalados, Desatualizados, Com
falha, Disponíveis, Outro gerenciador e, quando a edição tem pacotes, Pacotes.
Cada rótulo leva à aba que mostra aqueles itens. Ao lado fica o chip do sistema
detectado, e no cabeçalho da página (ao lado de **Ler de novo**) o botão
**O que cada status quer dizer** abre em sobreposição (popover ancorado no
desktop ou painel lateral no celular) a explicação de cada status com o que
fazer, inclusive os raros (gráfico, do sistema, do init e indisponível), sem
deslocar a faixa de resumo nem as abas logo abaixo. Abaixo, as abas filtram por
situação e mostram quantos itens há em cada uma (uma aba com zero itens não
aparece), e o cabeçalho da lista escolhe
a categoria. Cada linha tem uma chave para marcar o item e agir em lote. A chave
do cabeçalho marca os itens visíveis que aceitam marcação, igual à tecla `a`.

![Inventário da web com a faixa de números dos status, as abas de filtro com a contagem e a tabela com uma chave por linha](../images/web/inventario.png)

A linha de um item instalado tem o botão **Atualizar** ou **Remover**, e toda
linha tem o ícone **Ver detalhes**. Para instalar, abra a página do item ou
marque uma ou mais linhas e use **Instalar** na barra de seleção. Clicar no nome da ferramenta, na
linha ou em **Ver detalhes** abre a página própria do item em `/inventory/<id>`,
sem parâmetros na URL (o caminho de volta à lista ou ao kit fica no histórico). O mesmo vale
para as ferramentas listadas na página de um kit (`/inventory/kit-<id>`). A
página traz cabeçalho com ícone, nome, status, versão instalada, método, botão
**Voltar** (que retorna à lista ou ao kit de origem) e os botões das ações
permitidas; no conteúdo principal aparecem as seções do guia embutido (**Para
que serve**, **O que faz**, **Guia rápido de primeiro uso** com passos numerados
e comandos copiáveis, **Como usar** e **Dicas**), e quando o guia não está
disponível a página exibe a descrição e os detalhes do inventário. Na coluna
lateral ficam a **Ficha técnica** (versões fixada e instalada, data de
instalação, método, binário, comando de verificação, kits, dependências, quem
depende dele, comando do terminal com **Copiar** e **Ver o plano** em dry-run) e
os **Links** externos (abrem em nova aba com `rel="noopener"`).

Nas linguagens que o mise instala (Node.js, Python, Go, .NET e as demais), o
topo da coluna lateral traz o painel **Versão** (spec 0077): a escolha atual,
a versão efetiva, a recomendada do inventário e o aviso quando a versão não
tem hash fixado. **Escolher versão** consulta as linhas que o mise conhece e
**Aplicar** grava a escolha pelo diálogo de operação, com `languages set`, a
mesma ação da tecla `V` na tela do item da TUI. A escolha não instala nada:
o `install` ou o `update` do item traz a versão.

![Página de detalhes do item no Inventário da web, com guia de uso, ficha técnica e links](../images/web/inventario-drawer.png)

### Ações, sudo e aviso de versão

Uma ação na web monta primeiro o plano com `--dry-run` e mostra os passos.
Você confirma ou cancela. O diálogo mostra as quatro fases (plano,
confirmação, execução e resultado) com uma barra que acompanha o andamento e
destaca o passo em execução. Quando o plano precisa de `sudo` com senha, a web pede
a senha do sudo uma vez, entrega ao command por um canal próprio e roda
`sudo -k` no fim. Sem HTTPS, a web avisa antes do campo que a senha vai sem
criptografia pela rede. A senha nunca fica gravada.

Quando o binário em disco fica mais novo que o serviço em execução, a web
mostra o aviso de reinício com o comando para reiniciar.

O aviso de versão nova (`system.update.latest`, na web, na Home da TUI e em
`setupvibe linux system`) consulta o canal de `config set channel`. Sem canal
gravado, uma versão de pré-lançamento, como `2.0.0-dev.64`, consulta o canal
`beta`, e uma versão final consulta o `stable`, para não oferecer uma versão
mais velha que a instalada.

### Swarm e histórico de logs na web

Com o acesso ao Docker ligado, o módulo Docker mostra o Swarm desta máquina.
As telas leem e mudam o mesmo que os commands `docker nodes`, `docker node`,
`docker swarm`, `docker secret`, `docker config`, `docker network` e
`docker volume`. Toda mudança passa pelo plano, pela confirmação, pelo
progresso e pelo resultado, como no terminal.

- **Nós** (`/docker/nodes`) lista os nós com papel, disponibilidade, estado,
  líder e o quórum dos managers. O detalhe (`/docker/nodes/:id`) mostra as
  tarefas do nó e as ações: disponibilidade, promover, rebaixar, etiquetas e
  remover. Esvaziar (`drain`), rebaixar e remover pedem o hostname digitado.
  Numa máquina worker, a tela mostra os endereços dos managers.
- **Entrada de máquinas** (`/docker/swarm/join`) mostra o endereço do
  manager, as portas e os passos para `worker` e `manager`, e troca o
  token de entrada. A web nunca mostra o token: rode
  `setupvibe linux docker swarm join worker --reveal` no terminal de um manager.
- **Segredos** (`/docker/secrets`) lista os segredos e quem usa cada um. O
  valor nunca volta. Criar (`/docker/secrets/new`) aceita um texto digitado,
  que segue direto para a Engine e não fica gravado. Um arquivo binário, como
  um certificado em DER, vira segredo pela linha de comando, com
  `docker secret create <nome> --file <arquivo>`.
- **Configs** (`/docker/configs`) lista as configs. O detalhe esconde o
  conteúdo atrás de **Mostrar conteúdo**, porque a config não tem
  criptografia.
- **Redes** e **Volumes** ganham o detalhe com quem usa cada item e a criação
  em `/docker/networks/new` e `/docker/volumes/new`. Um nome reservado,
  como `new`, abre em `/docker/<aba>/item/<nome>`.

Um segredo ou uma config em uso não muda. Para trocar, crie outro com nome
novo, atualize o serviço para usar o novo e remova o antigo.

O **Histórico de logs** (`/docker/logs/history`) lista as fontes guardadas
pelo serviço, com retenção, linhas, tamanho, última coleta e o teto de
`service.docker_logs_max_mb`. Ligue uma fonte, troque a retenção (1 a 90
dias, 7 por padrão), desligue ou apague. A fonte
(`/docker/logs/history/:kind/:ref`) mostra os dias e as lacunas, e o dia
(`/docker/logs/history/:kind/:ref/:day`) lê as linhas com filtro de texto e
de saída e baixa o recorte como arquivo de texto. A guarda começa quando você
liga a fonte. O dia é em UTC. Desligar preserva os arquivos; apagar é
definitivo e pede o nome da fonte digitado. Os logs podem ter senhas, tokens e
dados pessoais: a tela mostra o aviso em toda visão. O conceito completo está
em [Docker Swarm](../conceitos/docker-swarm.md).

### Proxmox na web

A página `/proxmox` reúne os servidores cadastrados, com o mesmo conteúdo do
módulo da TUI. O topo resume quantos servidores respondem, os nós online e as
máquinas ligadas. Abaixo ficam os servidores, os nós, as VMs e os containers,
com filtros por texto, nó, tipo e estado.

O nome de um servidor abre a página dele, em `/proxmox/:connection`. Uma faixa leva
a cada seção, que tem o próprio endereço e só lê os próprios dados. No celular, a
faixa vira uma lista de seleção.

**Editar**, no cartão e na página do servidor, abre `/proxmox/:connection/connection/edit`.
O formulário vem preenchido com o endereço, o token e a verificação do certificado.
O nome não muda, e o segredo vazio mantém o guardado. Um endereço novo avisa que
o token guardado passa a ser enviado para ele. Os dados novos são testados antes de
gravar: quando o teste falha, a página mostra a causa, diz que nada foi salvo e
oferece **Salvar assim mesmo**. Salvo, volta à página do servidor com os dados novos.

| Seção | Endereço | Um item |
| --- | --- | --- |
| Visão geral | `/proxmox/:connection` | `/proxmox/:connection/node/:node` e `/proxmox/:connection/guests/:vmid` |
| Armazenamentos | `/proxmox/:connection/storage` | `/storage/:storage` |
| Discos | `/proxmox/:connection/disks` | `/disks/device/:node/:path` e `/disks/pool/:pool` |
| Acesso | `/proxmox/:connection/access/:tab` | `/access/:tab/:item` |
| Firewall | `/proxmox/:connection/firewall/:tab`, `/firewall/node/:node/:tab` e `/firewall/guest/:vmid/:tab` | o mesmo endereço, com `/:item` |
| Cluster | `/proxmox/:connection/cluster/:tab` | `/cluster/:tab/:item` |
| Rede | `/proxmox/:connection/network` | `/network/:node/:iface` |
| Imagens | `/proxmox/:connection/images` | as ações ficam na linha |
| Cloud-init | `/proxmox/:connection/snippets` | `/snippets/:node/:volume` |
| Backups | `/proxmox/:connection/backups` | `/backups/:node/:volid` |
| Agendamentos | `/proxmox/:connection/jobs` | `/jobs/:job` |

Abrir uma linha leva à página do item, com os dados, as ações e **Voltar**. Um
endereço pode ser guardado ou enviado a outra pessoa. Filtros e períodos não
entram nele: ficam no histórico do navegador e continuam lá quando você volta.

**Adicionar servidor** abre o formulário, com o passo a passo para criar o token.
Escolha **Pela rede** para outro servidor ou **Nesta máquina** quando o
SetupVibe roda no próprio nó. O segredo vai cifrado para o cofre e a página não
o mostra de novo. Sem HTTPS no serviço, ele passa em texto pela rede até chegar
lá: cadastre pelo endereço da tailnet ou pelo terminal da máquina.

Cada servidor tem **Testar** e **Remover**. Uma falha aparece no cartão do
servidor, com a causa e o que fazer, e os outros seguem visíveis. A página de
uma máquina mostra recursos, discos, redes, snapshots, backups e as ações que o
estado permite. A ação segue o mesmo caminho de plano, confirmação, execução e
resultado, e **Parar à força** pede o ID da máquina.

**Nova VM** e **Novo container**, na lista de máquinas, abrem o formulário de
criação. Quando há mais de um servidor respondendo, escolha primeiro o servidor e
depois o nó. O nó define os armazenamentos, as imagens e as bridges que aparecem.
Uma VM pede uma ISO, ou **Sem mídia** para instalar o sistema mais tarde. Um
container pede um template e, se você quiser entrar por SSH, a **Chave pública**.
O SetupVibe não define senha: sem a chave, a entrada é pelo console do nó. Se a
imagem ainda não está no servidor, baixe na seção **Imagens**, e **Ler de novo**
atualiza os templates. Um plano recusado volta ao formulário com o que você digitou.

A seção **Imagens** lista as ISOs, os templates e as imagens de disco do servidor. **Baixar imagem**
manda o nó baixar o arquivo pela rede dele. Em **Origem**, **URL** pede o
**Endereço da imagem**, e o nome e o tipo vêm dele: ISO, template ou
**Imagem de disco**, que termina em `.qcow2`, `.raw` ou `.vmdk`. Um `.img` entra
como ISO. Se ele for um disco, escolha **Imagem de disco** e troque o final do nome
pela extensão do formato. A lista só mostra os armazenamentos que aceitam o tipo. **Conferir a soma do
arquivo** é opcional: o Proxmox recusa o arquivo se ela não bater. **Catálogo**
mostra os templates que o Proxmox oferece, com filtro por **Seção**, e marca com
**Já baixado** os que o nó tem. Quando o catálogo está vazio, a tela mostra o
comando que o nó precisa rodar.

**Enviar** leva um arquivo do seu computador ao armazenamento. A janela pede o arquivo,
o nó, o armazenamento e, se você quiser, a **Soma de conferência**. O plano mostra o
espaço livre. Se já existe um arquivo com o mesmo nome, ligue **Substituir o arquivo que
existe** para trocá-lo. Durante o envio, a janela mostra o percentual e tem um botão para
cancelar. Deixe a aba aberta até o fim: fechar a aba também cancela.

**Criar modelo**, numa imagem de disco, cria uma VM com o disco da imagem e a converte em
modelo. O resultado mostra cada um dos **Passos**. Se um deles falha, a janela traz o que
rodar para terminar ou para apagar a VM.

**Apagar** remove uma imagem. A janela cita as VMs que têm a ISO no CD e pede o
volume digitado.

A seção **Arquivos de cloud-init** lista os arquivos próprios, o tamanho e as VMs que usam
cada um. Numa conexão local, **Novo arquivo** e **Editar** abrem o conteúdo. As senhas e as
chaves privadas aparecem ocultas, e você precisa escrever o valor verdadeiro no lugar antes
de gravar. Por token, a tela mostra o caminho do arquivo no nó, porque a API do Proxmox
não entrega o conteúdo. Remover funciona nos dois casos, e um arquivo em uso pede
**Remover mesmo em uso**.

Na página de uma máquina, **Editar** muda núcleos, memória, swap (só em
container), nome, descrição e início automático. Se ela estiver ligada, núcleos e
memória podem valer só depois de reiniciar. Em cada disco, **Aumentar** oferece
**Acrescentar**, que soma ao tamanho atual, ou **Tamanho final**. O disco não
diminui depois. Numa VM, aumente também a partição, dentro dela. O botão não
aparece em CD, modelo, pasta ou dispositivo do nó, nem em disco sem tamanho
conhecido.

**Adicionar disco** pede o armazenamento e o tamanho. Uma VM tem ainda
**Barramento**, **SSD** e **Descarte**, e um container, **Caminho de montagem**
e **Entra no backup**. **Remover** tira o disco da máquina e guarda o volume,
que passa a aparecer como **Sem uso**. A chave **Apagar o volume**, no plano,
apaga também os dados e pede o ID da máquina. Um disco sem uso só pode ser
apagado, com o ID digitado. O disco de boot e o principal de um container não
têm o botão.

**Mover**, em cada disco, pede o **Armazenamento de destino**, no mesmo nó. Uma VM
tem ainda **Formato** e pode ficar ligada durante a cópia. Um container precisa
estar desligado. A chave **Apagar o volume antigo** libera o espaço no fim. Sem
ela, o volume antigo passa a aparecer como **Sem uso**.

No leitor de CD de uma VM, **Trocar mídia** oferece as ISOs do nó e **Sem mídia**,
que deixa o leitor vazio. Numa VM sem leitor, o botão é **Inserir mídia**, e o
leitor é criado. Se o nó não tem nenhuma ISO, a janela mostra o caminho para
**Baixar imagem**.

**Ordem de boot**, na página de uma VM, mostra os dispositivos por onde ela tenta
iniciar. Ligue os que devem entrar e use **Subir** e **Descer**. A janela avisa
quando nenhum disco está na ordem. Se a VM estiver ligada, a ordem nova vale no
próximo início. Containers não têm mídia nem ordem de boot.

**Cloud-init**, na página de uma VM, mostra a unidade, o usuário, se há senha
gravada, as chaves públicas, o endereço de cada placa, o DNS e o que ainda não está
na imagem. **Editar** muda esses campos e refaz a imagem. Não há campo para criar
senha: o acesso é por chave pública, e **Tirar a senha** apaga a que já existe.
Em **Arquivos próprios**, escolha um arquivo para **Usuário e sistema**, **Rede**,
**Metadados** ou **Fornecedor**. O primeiro troca o usuário, a senha e as chaves dos campos.
**Ver configuração** mostra o usuário, a rede e os metadados que a VM recebe, com a
senha oculta. **Regenerar imagem** refaz a imagem com os campos gravados. Sem
unidade, use **Adicionar unidade**: os campos ficam guardados, mas só chegam à VM
por ela. **Remover unidade** apaga o volume e mantém os campos. A VM lê a imagem no
próximo início. Containers não têm essa seção. Se a VM só tem chaves que o SetupVibe
não consegue ler, a web não as tira: rode `setupvibe linux proxmox guest cloudinit set
<vmid> --no-ssh-keys` no terminal.

**Abrir console**, no topo da página de uma máquina, abre o console dela em outra aba,
na interface do Proxmox, que pede o login dela. O bloco **Console** diz o que a
máquina oferece: console de texto num container, console gráfico numa VM e os dois
numa VM com porta serial. Ele traz também o comando que abre o console de texto,
para copiar e rodar no terminal. Sem porta serial, o bloco mostra o comando que a
cria. Com a máquina desligada, o link fica desabilitado, com o motivo ao lado. Em
`/proxmox`, cada nó online tem **Abrir shell**, e **Pelo terminal** mostra o comando.
A web não abre a sessão dentro da página: ela é de uma pessoa num terminal, e a
credencial dela não passa pelo serviço.

Em cada placa de rede há **Editar** e **Remover**, e **Adicionar placa** cria
outra. O formulário traz a bridge, a VLAN e o firewall. Uma VM tem ainda o
modelo, e um container, o endereço e o gateway. Editar mantém o endereço MAC. Se
a máquina estiver ligada, a mudança pode cortar o acesso a ela pela rede, e a
janela avisa.

Na página do servidor, a seção **Rede** mostra as interfaces de cada nó, com tipo, endereço,
portas e estado. Abra uma para ver quem a usa. **Nova interface** cria uma bridge,
uma VLAN ou um bond, e **Editar** e **Remover** ficam na página dela. A mudança é
gravada e fica pendente: uma faixa mostra a diferença, com **Aplicar** e
**Descartar**. As duas valem para tudo o que está pendente no nó, também o que foi
mudado no Proxmox. Se a diferença mudar antes de você confirmar, nada é enviado, e
**Ler de novo** traz a atual.

A interface marcada como **gerência** é o caminho até o nó, e **Remover** fica
desligado nela. Mudá-la, ou aplicar algo que a toca, pede a chave **Sei que o nó
pode ficar inalcançável**. As listas de portas e membros só mostram interfaces
livres e sem endereço. Uma VLAN direto sobre uma placa, como `eno1.30`, só pode ser
porta de uma bridge pelo terminal.

A seção **Armazenamento** lista os armazenamentos do servidor, com tipo, conteúdo,
nós, estado e uso. **Uso por nó** mostra o espaço em cada nó. Abra um para ver os
campos dele e **Quem usa**: máquinas, volumes e agendamentos. **Novo armazenamento**
pede o tipo, em cartões, e os campos dele. O SetupVibe liga o que já existe e não
formata nada.

Um Proxmox Backup Server, ou um CIFS com usuário, tem o campo **Senha**. Ela vai só
para o Proxmox e nunca volta: a tela mostra **senha definida**. Se o Proxmox recusar
a criação, digite-a de novo. Para trocá-la, use **Editar** e **Nova senha**. Numa
conexão local, a senha não é aceita. Um CIFS criado sem usuário não ganha um pela
web: remova a definição e crie outra.

**Remover** tira só a definição, e os dados ficam onde estão. Ele fica desligado no
`local`, e o plano recusa a remoção quando há disco de alguma máquina. Desligar um
armazenamento, ou tirá-lo de um nó, com máquinas ligadas que têm disco nele pede a
chave **Sei que as máquinas ligadas perdem o disco**.

A seção **Discos** mostra os **Discos físicos** de cada nó, com uso, saúde e desgaste, e os
**Pools** sobre eles. **Só sem uso** deixa na lista os que estão livres. Abra um disco para
ver o número de série, as partições e o SMART. O desgaste avisa a partir de 75% e vira erro
em 90%: copie os dados e troque o disco.

**Novo pool** pede o nó, o tipo, em cartões, e os discos. Nenhum vem escolhido, e só os
livres aparecem. Num ZFS, escolha o **Nível do ZFS** e veja a **Capacidade útil estimada**.
**Registrar o armazenamento** já deixa o pool pronto para as máquinas. O plano mostra o
modelo e a série de cada disco, e nada é enviado se um deles mudar até a execução. Um disco
que não informa a série traz um aviso: confira o modelo e o tamanho.

**Inicializar** grava uma tabela GPT num disco livre. Um pool novo não precisa disso.
**Limpar** apaga o que um uso antigo deixou e pede o caminho do disco digitado. Por token, a
janela mostra o aviso e o comando para rodar no nó, porque o Proxmox só aceita a limpeza do
próprio `root@pam`. **Remover**, num pool, pede o nome digitado. **Tirar o armazenamento** já
vem ligado, e **Limpar os discos**, desligado. O disco e o pool do sistema não têm ações, e um
pool com disco de alguma máquina não é removido. O passo a passo está em
[Proxmox](../conceitos/proxmox.md#discos-e-pools-do-nó).

O nome de um nó, em `/proxmox`, abre a página dele, em `/proxmox/:connection/node/:node`. O
**Resumo** traz os medidores de uso, a versão, o kernel, a assinatura, os repositórios e os
**Avisos**, que levam à aba do problema. As outras abas são **Histórico**, **Serviços**, **Atualizações**,
**Rede e hora**, **Certificados**, **Registros** e **Tarefas**, cada uma em
`/proxmox/:connection/node/:node/:tab`.

Em **Serviços**, cada linha tem **Iniciar**, **Parar**, **Reiniciar** e **Recarregar**, conforme o
estado. Num serviço **essencial**, **Parar** fica desligado, e reiniciar pede a chave **Reiniciar
mesmo assim**, porque a conexão pode cair por alguns segundos. Em **Atualizações**, **Atualizar
lista** lê de novo os repositórios, **Novidades** mostra as notas de um pacote e **Como
instalar** traz os dois comandos para copiar: o que abre o shell do nó e o que instala. A web
não instala pacotes.

**Editar DNS** e **Editar fuso** ficam em **Rede e hora**. Em **Registros**, escolha as linhas, o
período e o serviço; as linhas não se atualizam sozinhas, então use **Atualizar registros**. Em
**Tarefas**, ligue **Só com erro** e abra uma linha para ler o registro dela. Um certificado com
menos de 30 dias aparece marcado.

**Reiniciar nó** e **Desligar nó**, no topo, mostram as máquinas ligadas, o que acontece com elas
e o quórum, e pedem o nome do nó digitado. Se o cluster ficaria sem quórum, é preciso ligar
**Continuar sem quórum**. O Proxmox não cria tarefa para a energia: a página diz que o pedido
foi enviado. Quando a conexão passa por esse nó, ela mostra **Conexão perdida** até ele voltar.
O passo a passo está em [Proxmox](../conceitos/proxmox.md#administração-do-nó).

O uso ao longo do tempo aparece em três lugares. Na página do nó, a aba **Histórico** traz
processador, memória, rede, carga, disco do sistema e os **Maiores consumidores**, em que cada
linha abre a máquina. Na página de uma VM ou de um container, **Uso ao longo do tempo** traz
processador, memória, rede e disco. Na seção de armazenamentos, cada um mostra o uso do último
mês e em quantos dias enche.

Escolha **Hora**, **Dia**, **Semana**, **Mês** ou **Ano**, e **Média** ou **Máximo**. A escolha
fica no endereço, em `period` e `value`, e o link abre a mesma visão. Passe o mouse no gráfico,
ou use as setas do teclado, para ler um ponto. **Valores em tabela** traz os mesmos números em
linhas. Um espaço na linha é um trecho sem dado, como o de uma máquina desligada.

A previsão é uma estimativa, pelo ritmo do último mês. Ela aparece como aviso abaixo de 30 dias
e como erro abaixo de 7. Com menos de uma semana de leituras, a página diz **histórico
insuficiente**. O passo a passo está em [Proxmox](../conceitos/proxmox.md#histórico-de-uso).

A seção **Acesso** diz quem entra no servidor e o que pode, em cinco abas:
**Usuários**, **Grupos**, **Papéis**, **Tokens** e **Permissões**. Abra um item para ver
o detalhe. Num usuário ou token, **Permissões efetivas** mostra o que vale de fato, com
o que vem de grupos e de caminhos acima. Preencha **Caminho (opcional)**, como
`/vms/100`, e use **Ver permissões efetivas** para olhar uma máquina só.

Um usuário novo só aceita **Senha** no realm `pve`. O **Segredo do token** aparece uma
única vez: use **Copiar**, ou ligue **Guardar como conexão** antes de criar, para ele ir
ao cofre sem aparecer. Criar um token e criar um usuário com senha pedem a sessão da
web. **Privilégios separados**, ligado por padrão, deixa ao token só o que for dado a
ele e que o usuário também pode: dê o papel aos dois, em **Dar permissão**.

O usuário e o token com a marca **esta conexão** são os do próprio SetupVibe e não podem
ser removidos. Uma mudança que pode tirar esse acesso pede a chave **Sei que o SetupVibe
pode perder o acesso a este servidor**. Os papéis com a marca **do Proxmox** não mudam.

A seção **Firewall** decide o que entra e o que sai. Escolha o **Nível**: o datacenter,
um nó ou uma máquina. As abas são **Regras**, **Grupos**, **Aliases**, **Conjuntos de
IP** e **Opções**; uma máquina não tem grupos, e um nó só tem regras e opções. O topo
mostra se o firewall está ligado, as políticas e o selo **gerência coberta** ou
**gerência sem regra**, e avisa quando as regras não valem ou quando uma placa fica de
fora. **Ver log** traz as últimas linhas de um nó ou de uma máquina.

A primeira regra que casa decide, então a ordem importa: as setas sobem e descem cada
regra, e o plano mostra a ordem nova. Se a lista mudou depois da leitura, nada é
enviado: feche para ler de novo e refaça a mudança. Remover um conjunto com endereços
pede a chave **Remover também as entradas**.

Uma mudança que pode fechar a porta 8006 é recusada com o motivo. **Criar a regra de
gerência** abre o formulário já preenchido. Para seguir sem ela, ligue **Sei que posso
perder o acesso a este servidor**. O passo a passo está em
[Proxmox](../conceitos/proxmox.md#ligar-o-firewall-do-datacenter-com-segurança).

A seção **Cluster** mostra se há quórum, os votos presentes e quatro abas: **Nós**, **Alta
disponibilidade**, **Grupos** e **Opções**. Num servidor sozinho, a aba **Nós** oferece
**Criar cluster** e **Entrar num cluster**. Num que já está em um, ela traz **Dados de
entrada**, com o endereço e a impressão digital que outro nó usa.

O guia de entrada confere o nó, mostra os avisos e termina no `pvecm add` para copiar e
rodar no terminal dele. Não há campo de senha: quem a pede é o `pvecm add`. Criar um
cluster e remover um nó desligado só rodam por uma conexão local e pedem o nome digitado.
Por um token, a janela mostra o `pvecm` que faz o mesmo.

**Pôr na alta disponibilidade** pede a máquina, o estado, o grupo e os limites de
tentativas, e avisa quando ela vai ligar, desligar ou mudar de nó. **Migrar** leva uma VM
sem desligar. **Realocar** desliga e liga no destino. As duas só põem o pedido na fila:
acompanhe pelo **Estado atual**. No Proxmox VE 9, a aba **Grupos** diz onde ver as regras
de afinidade. O passo a passo está em
[Proxmox](../conceitos/proxmox.md#cluster-e-alta-disponibilidade).

A seção **Snapshots** lista os snapshots do mais novo para o mais antigo.
**Criar snapshot** pede um nome e uma descrição e, numa VM ligada, oferece
**Guardar a memória**. Abra um snapshot para ver os dados dele e usar **Voltar a
este snapshot** ou **Apagar snapshot**. As duas ações pedem o nome digitado, e
voltar descarta tudo o que mudou depois.

A seção **Backups** aparece na página de cada máquina, com os backups dela, e na
página do servidor, com todos os dele, inclusive os de máquinas que já foram
apagadas. **Fazer backup** pede o armazenamento, como copiar (**Sem parar**,
**Pausar** ou **Desligar**), a compressão, as notas e a proteção contra exclusão.
Abra um backup para ver os dados dele e usar **Restaurar** ou **Apagar**.
Restaurar cria uma máquina com o próximo ID livre. **Substituir o guest
existente** usa uma máquina desligada, apaga os discos atuais dela e pede o ID.
Apagar pede o ID do backup, que é o volume, e fica desabilitado num backup
protegido. **Editar** muda as anotações e a chave **Protegido**. Tirar a proteção
pede o volume digitado, porque a retenção de um agendamento pode apagar o backup.

A seção **Agendamentos** mostra os backups automáticos do servidor, com horário,
máquinas, armazenamento, retenção e próxima execução. A chave **Ligado** liga e
desliga cada um, depois do plano. Um aviso cita as máquinas sem backup agendado,
e **Agendar estas máquinas** abre o formulário com elas já escolhidas.

**Novo agendamento** pede o horário, com exemplos prontos como **Dias úteis às
2h**, o armazenamento e as máquinas: **Escolher**, **Todas** ou **Pool**. A
retenção pode ser **A do armazenamento**, **Guardar todos** ou **Por
quantidade**. A cada execução, os backups que passam dela são apagados, menos os
protegidos. Abra um agendamento para ver as **Máquinas cobertas** e usar **Editar
agendamento** ou **Apagar agendamento**. Apagar pede o ID digitado e mantém os
backups já feitos.

**Rodar agora** faz os backups de um agendamento sem esperar o horário, que não
muda. O plano mostra as máquinas de cada nó, o que fica de fora e se a retenção
apaga backups antigos. Os nós rodam um por vez. Se um falhar, os outros rodam
mesmo assim, e a janela traz o **Resultado por nó**.

**Migrar** leva a máquina para outro nó do cluster. A janela mostra se ela
continua ligada, reinicia ou muda desligada e, quando há discos locais, oferece
**Copiar os discos locais**.

**Clonar** abre um formulário com o próximo ID livre, o tipo de clone
(**Completo** ou **Ligado ao modelo**), o nó e o armazenamento. **Remover** só
fica disponível com a máquina desligada: o plano lista os discos que serão
apagados e pede o ID. **Limpar também o que cita esta VM** tira a máquina dos
backups agendados e das réplicas.

A criação do token com a permissão mínima e o aviso de certificado estão na
página de conceito [Proxmox](../conceitos/proxmox.md).

### Ansible na web

A página `/ansible` lista os projetos, com a pasta, os ambientes e o estado das chaves,
e registra ou cria um projeto. Ao abrir um deles, ficam sete partes: **Máquinas**,
**Segredos**, **Chaves**, **Diagnóstico**, **Playbooks**, **Histórico** e **Ferramentas**. Em
Ferramentas estão **Galaxy**, **Módulos**, **Conferência** e **Modelos**. O conteúdo e as ações são os mesmos da TUI, com
plano, confirmação e resultado.

Cada lugar tem o próprio caminho, que você pode copiar e abrir direto:

| Endereço | O que abre |
| --- | --- |
| `/ansible/<projeto>` | O primeiro ambiente do projeto, em Máquinas |
| `/ansible/<projeto>/<ambiente>/machines` | As máquinas do ambiente |
| `/ansible/<projeto>/<ambiente>/machines/<máquina>` | Uma máquina, com as variáveis e as ações |
| `/ansible/<projeto>/<ambiente>/secrets` | Os segredos e os valores abertos |
| `/ansible/<projeto>/<ambiente>/secrets/<segredo>` | Um segredo, sem o valor |
| `/ansible/<projeto>/<ambiente>/keys` | As chaves dos ambientes |
| `/ansible/<projeto>/<ambiente>/doctor` | O diagnóstico do projeto |
| `/ansible/<projeto>/<ambiente>/playbooks` | Os playbooks, com o alvo e a última execução |
| `/ansible/<projeto>/<ambiente>/playbooks/<arquivo>` | Um playbook, com as tarefas, as máquinas e as ações |
| `/ansible/<projeto>/<ambiente>/history` | O que foi executado no ambiente |
| `/ansible/<projeto>/<ambiente>/history/<execução>` | Uma execução, em andamento ou terminada |
| `/ansible/<projeto>/<ambiente>/galaxy` | As roles e coleções, com o que falta instalar primeiro |
| `/ansible/<projeto>/<ambiente>/modules` | A busca nos módulos instalados |
| `/ansible/<projeto>/<ambiente>/modules/<módulo>` | Um módulo, com as opções, o que devolve e os exemplos |
| `/ansible/<projeto>/<ambiente>/lint` | A conferência do projeto com o `ansible-lint` |
| `/ansible/<projeto>/<ambiente>/templates` | Os modelos de playbook |
| `/ansible/<projeto>/<ambiente>/templates/<modelo>` | Um modelo, com os avisos e o formulário |

Quando o mesmo nome de segredo existe em mais de um lugar do ambiente, o endereço leva o
lugar antes do nome, como em `secrets/group%3Aweb/db_password`. O grupo escolhido em
Máquinas, o filtro de Segredos, a busca e a página de Módulos não aparecem no endereço, e
voltar devolve a lista como estava. O valor de um segredo nunca vai para o endereço.

O valor de um segredo, a chave e a frase são digitados num campo escondido e enviados uma
vez, por rotas próprias. A página não mostra um valor guardado: ela copia o comando
`ansible secret show`, que você roda no terminal da máquina. Sem HTTPS no serviço, o que
você digita passa em texto pela rede até chegar lá: use o endereço da tailnet.

#### Executar um playbook pela web

1. Em **Playbooks**, abra o arquivo. A página mostra as tarefas em ordem e as máquinas
   alcançadas.
2. Use **Conferir sintaxe** para achar erros de escrita e **Simular** para ver o que mudaria
   sem mudar nada.
3. Clique em **Executar** e confira o ambiente. **Mais opções** limita a execução a algumas
   máquinas ou grupos, escolhe tarefas por tag, passa variáveis, define a tarefa inicial e o
   tempo máximo.
4. Leia o plano, que diz quantas e quais máquinas serão alcançadas, e confirme.

A página da execução mostra a tarefa atual, quantas máquinas estão em cada estado e o
resultado de cada uma, com as que falharam primeiro. O endereço é o mesmo durante e depois:
recarregar ou abrir em outra aba continua de onde a execução está. Fechar a página não para
o Ansible.

**Cancelar execução** pede confirmação. O que já mudou nas máquinas não volta atrás, e o
estado fica em **Cancelando** até o Ansible parar. Quando só parte das máquinas falha,
**Repetir nas que falharam** abre o plano já preenchido com elas.

**Comando avulso**, em Playbooks, roda um só módulo do Ansible, como `uptime` pelo módulo
`command`, com o mesmo plano e a mesma página de andamento.

Variáveis e argumentos ficam guardados no histórico. O serviço recusa um valor que pareça
segredo: guarde-o em **Segredos** e use o nome da variável no playbook.

#### Usar as ferramentas do Ansible pela web

**Galaxy** mostra as roles e coleções que o projeto usa. O que o `requirements.yml` pede e
ainda não está na máquina aparece primeiro. As coleções que vieram com o sistema ficam atrás de
um botão que diz quantas são, e a busca procura em todas.

1. Clique em **Instalar o que o projeto pede**, ou em **Atualizar** para buscar versões mais novas.
2. Leia o plano: o que entra, a versão, a origem e a pasta.
3. Confirme. O download usa a rede da máquina do serviço e não muda nada nos seus servidores.

Quando a rede falha, a página diz isso, mostra o que já entrou e oferece **Tentar de novo**.
**Remover** fica no menu de cada linha. O que veio com o sistema, o que é código do próprio
projeto e as pastas que são um link não têm essa opção.

**Módulos** procura pelo nome e pelo que cada módulo faz, em páginas de 50. A primeira resposta
traz os módulos do próprio Ansible, e as outras coleções entram em seguida. Os textos de cada
módulo são da documentação do Ansible, em inglês.

**Conferência** roda o `ansible-lint` quando você clica em **Conferir**. Os pontos aparecem por
arquivo, com a linha, a gravidade e a página da regra. **Corrigir** deixa escolher as regras e
mostra, antes de gravar, a diferença de cada arquivo, o que fica de fora e o que ainda sobra
para você resolver. Sem o `ansible-lint` na máquina, a página mostra o comando de instalação e
leva ao item no inventário.

**Modelos** cria um playbook pronto no projeto:

1. Abra um modelo e leia os avisos. Os que mudam quem entra no servidor dizem isso no cartão e
   na página.
2. Escolha o grupo de máquinas e preencha os campos. As pessoas da equipe têm campos próprios
   para a conta, os grupos e as chaves públicas.
3. Clique em **Ver o plano**, confira os arquivos e use **Criar playbook**.
4. **Abrir o playbook** leva à página dele, onde você confere a sintaxe, simula e executa.

Criar o playbook não roda nada nas máquinas. O serviço recusa um campo com segredo ou chave
privada, e a página limpa esse campo: guarde o valor em **Segredos**, com o nome que o modelo
mostra.

As pastas e os arquivos citados na página são da máquina onde o serviço roda, não do seu
computador. A cópia exportada de uma chave também fica lá. A página de conceito
[Ansible](../conceitos/ansible.md) explica os termos e traz um exemplo completo.

### Credencial e rede do Tailscale na web

Na Remote, na Server, na Linux e na Omarchy, o Tailscale da web tem as visões
**Credencial** e **Rede**, depois de Configurações (spec 0117). Elas usam a
[credencial única](../conceitos/tailscale-credencial.md) guardada nesta
máquina.

- **Credencial** (`/tailscale/credential`) mostra o tipo (cliente OAuth ou token de API), a rede, cada
  permissão com o que libera e o vencimento. **Conectar** abre
  `/tailscale/credential/connect`, com o ID e o segredo em campos ocultos;
  **Remover** abre `/tailscale/credential/remove` e pede o nome da rede
  digitado. O valor nunca volta à tela.
- **Rede** (`/tailscale/network`) lista as máquinas com etiquetas, dono, conexão, vencimento da chave
  e aprovação. O detalhe (`/tailscale/network/devices/<id>`) tem **Aprovar**,
  o vencimento da chave e **Remover**, com o nome digitado.
- **Preparar a etiqueta** (`/tailscale/network/prepare`) mostra a diferença
  na política antes de gravar `tag:setupvibe`.
- **Chave de entrada** (`/tailscale/network/key`) mostra o plano e o command
  `tailscale key create --reveal` com o botão de copiar: a chave só aparece
  num terminal.
- **Entrar na rede** (`/tailscale/enroll`) coloca esta máquina na rede pela
  credencial, em segundo plano, e mostra o resultado quando ela volta.

### Máquinas na web

Na Remote, na Server, na Linux e na Omarchy, **Máquinas** (`/machines`)
mostra as [máquinas que você administra por SSH](../conceitos/maquinas.md), em
três visões: **Lista**, **Chaves** (`/machines/keys`) e **Histórico**
(`/machines/runs`). Cada página roda os mesmos commands `machines` da CLI e da
TUI, com plano e confirmação.

Sem máquinas cadastradas, `/machines` vira um começo guiado: explica para que o
módulo serve, o que ter em mãos (endereço, usuário e chave ou senha), oferece
**Adicionar à mão** (`/machines/new`) e **Importar** (`/machines/import`) e já
mostra as cinco origens de importação.

Com máquinas na lista, a tabela ocupa a largura inteira com **ID**, **Estado e
sistema** (estado com símbolo, cor e palavra, sistema e tempo ligada), **Uso**
(medidores de CPU, memória e disco; dado ausente aparece como traço, nunca como
zero), **Pendências** (atualizações, Docker, Swarm e Tailscale; leitura com mais
de 24 horas marcada como antiga) e **Próximo passo** (com o botão que abre a
tela ou a ação que resolve). A linha inteira abre `/machines/<nome>`. Abaixo da
lista ficam três quadros:

- **O que fazer agora**: agrupa os próximos passos do mais urgente ao mais
  simples, com até três nomes e o restante, e o botão para resolver o grupo.
- **Atividade recente**: mostra as cinco últimas ações do histórico, com link
  para `/machines/runs`; se o histórico falhar, só esse quadro mostra o erro.
- **Como funciona**: acompanha os quatro passos (Cadastrar, Confirmar a
  identidade, Ler o estado e Agir), marca o que já foi feito e traz perguntas
  comuns.

| Página | O que faz |
| --- | --- |
| `/machines` | lista com estado e sistema, uso, pendências, próximo passo e os três quadros abaixo (ou o começo guiado quando vazia) |
| `/machines/new` | adiciona uma máquina em três blocos (**Identificação**, **Conexão** e **Acesso**) com o campo **Colar comando ou endereço** (`ssh usuario@endereco -p porta -i chave`, `usuario@endereco:porta`, `ssh://` e IPv6, sem executar nada; chave só quando bate com um par completo em `~/.ssh`), guia acompanhando o campo em foco, comando `ssh` para copiar e aviso de nome ou endereço repetido; depois de salvar, segue para `/machines/<nome>/trust` |
| `/machines/import` | mostra as cinco origens (`ssh-config`, `tailscale`, `swarm`, `ansible` e `proxmox`) dizendo quando usar, o que traz e do que precisa, e fecha com o cartão **Adicionar à mão** |
| `/machines/import/ansible/<projeto>/<ambiente>` e `/machines/import/proxmox/<conexão>` | a prévia de um projeto e ambiente do Ansible ou de uma conexão Proxmox, sem gravar; depois, a escolha |
| `/machines/<nome>` | o detalhe, com a impressão digital, as origens, os vínculos e o último estado |
| `/machines/<nome>/edit` e `/machines/<nome>/remove` | `/machines/<nome>/edit` usa o mesmo formulário e guia do cadastro (voltando para `/machines/<nome>` ao salvar); `/machines/<nome>/remove` tira da lista sem mudar nada no servidor |
| `/machines/<nome>/trust` | mostra as chaves de host e grava no `known_hosts` só o que você confirmar |
| `/machines/<nome>/keys/install` e `/machines/<nome>/keys/remove` | instala ou tira uma chave pública |
| `/machines/tailscale` e `/machines/<nome>/tailscale` | instala o Tailscale em várias máquinas ou passa uma para o endereço da rede |
| `/machines/keys/new` | mostra o command `machines keys create` com o botão de copiar, porque a chave nasce num terminal |
| `/machines/<nome>/terminal` | mostra o command `machines ssh` com o botão de copiar e o motivo de não haver terminal nem comando livre no navegador |
| `/machines/update` e `/machines/<nome>/update` | atualiza pacotes em máquinas Debian e Ubuntu marcadas ou numa só, com plano, andamento por máquina e aviso de reinício pedido |
| `/machines/reboot` e `/machines/<nome>/reboot` | reinicia as máquinas marcadas ou uma só, exigindo digitar o nome de cada uma, com proteção dos managers do Swarm e opção de esperar a volta |
| `/machines/<nome>/remote-init` | instala o SetupVibe remote em Debian ou Ubuntu com conta nova só por chave (`.pub`) ou adotando conta existente |
| `/machines/ansible-inventory` | leva as máquinas marcadas para o inventário de um projeto e ambiente do Ansible, mostrando a diferença antes de gravar |
| `/machines/runs` e `/machines/<nome>/runs` | mostra o histórico de ações com coluna ID e resumo limpo, sem saída completa nem segredos |

A web não pede senha e não executa comandos livres. Uma máquina que só aceita
senha no SSH, ou que precisa da senha do sudo, aparece com o command da CLI
para você rodar num terminal. Identidade trocada interrompe, sem opção para
ignorar.

Nas rotas `GET /api/v1/machines` e `GET /api/v1/machines/:name`, cada máquina
traz o campo `nextStep` calculado pelo núcleo sem abrir SSH:

```json
{
  "nextStep": {
    "id": "identity-unknown",
    "level": "warn",
    "command": "setupvibe server machines trust vps-1"
  }
}
```

### Migração do SetupVibe 1

Numa máquina preparada pelo SetupVibe 1, a web mostra o item **Migração** logo
abaixo do Painel, com a marca de pendente e a tecla `M`, enquanto a migração
é possível. A página `/migrate` traz o que foi encontrado, o que muda, as
linhas que vão para os `.local` (segredos como `****`) e as duplicatas, cada
uma com um interruptor. **Migrar** abre o diálogo de operação do command
`migrate`, com `--remove-legacy` para as duplicatas ligadas. Depois da
migração, o item some sem recarregar e a página leva a Logs. Sem nada a
migrar, `/migrate` diz `Nada a migrar` e volta ao Painel. O caminho
completo está no [capítulo 10](10-vindo-do-setupvibe-1.md#pela-tela-migração).

### Configurações

**Configurações** reúne o que a TUI mostra no módulo Serviço, em quatro visões
do submenu: **Acesso** (`/settings`, PIN e acessos da API e do Docker),
**Segredos** (`/settings/secrets`, chave da API e URL do MCP), **Edição**
(`/settings/edition`, a edição padrão do CLI e da TUI) e **Aparência**
(`/settings/appearance`, escolha entre os 21 temas de cor da máquina).

![Configurações da web na visão Acesso, com a troca de PIN e os acessos da API e do Docker, e o submenu aberto na barra lateral](../images/web/configuracoes.png)

Na visão **Aparência**, você alterna imediatamente entre os 21 temas, com
**Marinho** como padrão e a lista completa na tabela do capítulo
[Interface](04-a-tui.md#os-21-temas). A escolha grava o
campo `palette` por `PATCH /api/v1/settings` em `tui.palette` no
`settings.json`, sincroniza com a TUI (tecla `c` no módulo Serviço ou `P` de
qualquer tela) e mantém intacto o modo escuro, claro ou do sistema escolhido no
topo.

A chave e a URL aparecem por inteiro só na hora em que você as gera. Depois,
a tela mostra só o prefixo, a criação e o último uso.

## A API HTTP

Com a API ligada e uma chave gerada, um script ou outro sistema lê o estado da
máquina e pede operações por HTTP.

### Explorar a API na tela API

O item **API**, último do grupo Serviço da barra lateral, abre `/api-docs`:
o explorador da API com o Swagger UI oficial, embutido no binário. Ele lista
as rotas da edição por grupo, com parâmetros, corpos, respostas e a regra de
acesso de cada uma. A faixa do topo mostra a versão da API, o endereço base
`/api/v1`, o link para baixar o `openapi.json` e como autenticar.

![Tela API da web com a faixa de acesso, a descrição da API e o explorador das rotas](../images/web/api.png)

Para experimentar uma rota, abra-a, use **Try it out** e depois **Execute**.
A chamada vai com a sessão deste navegador, sem chave. Para testar como um
script, use **Authorize** com a chave `svk_...`; ela vale só nesta visita e
não fica guardada no navegador. As rotas que alteram a máquina (POST, PATCH e
DELETE) levam o aviso **Changes this machine.** e pedem confirmação antes de
sair. Confirmação do plano, PIN e senha do sudo continuam valendo como em
qualquer outra tela. O Swagger UI carrega só quando você abre a tela, dos
arquivos do próprio serviço, sem CDN nem validador externo.

No terminal, `setupvibe linux service url` mostra o endereço da tela API e o
do documento, e o módulo Serviço da TUI mostra as linhas **Tela da API** e
**OpenAPI**. `setupvibe linux service openapi > openapi.json` grava o mesmo
documento sem o serviço rodando.

### Gerar a chave

```bash
setupvibe linux service api-key create
```

```text
API key

<chave>

This key is shown only now: keep it like a password. Send it as Authorization: Bearer <key>.

Revoke it with: setupvibe linux service api-key revoke
```

A chave começa com `svk_` e aparece uma vez. Gerar outra invalida a anterior.
`service api-key revoke` derruba a chave na hora:

```bash
setupvibe linux service api-key revoke
```

```text
✓ API key revoked.
```

### Autenticação

Toda rota de dados aceita a sessão do navegador (cookie `setupvibe_session`)
ou a chave no cabeçalho `Authorization: Bearer <chave>`. As rotas de
Configurações aceitam só a sessão. Os exemplos usam duas variáveis:

```bash
export SV=http://<endereço>:7373
export SV_KEY=<chave>
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/system"
```

```text
{"ok":true,"data":{"version":"2.0.0-dev.63","edition":"linux","os":"Debian GNU/Linux 13 (trixie)","os_version":"13","kernel":"6.12.74+deb13+1-amd64","arch":"x64","hostname":"maquina-exemplo",…}}
```

Toda resposta usa o envelope `{"ok":true,"data":…}` ou
`{"ok":false,"error":{"code","message"}}`. As recusas mais comuns:

| Situação | Resposta |
| --- | --- |
| sem sessão nem chave | `401 session_required` |
| chave errada, revogada ou em outro formato | `401 invalid_key` |
| chave certa com a API desligada | `403 api_disabled` |
| chave numa rota só de sessão | `403 session_required` |
| cinco chaves erradas do mesmo IP em 15 minutos | `429 too_many_attempts` com `Retry-After` |
| antes da primeira execução | `409 setup_required` |
| rota do Docker com o acesso desligado | `docker_disabled` |
| mudança por sessão vinda de outra origem | `403 cross_origin` |

Uma mudança feita com a sessão precisa de corpo JSON
(`Content-Type: application/json`) e da mesma origem do serviço.

### Todas as rotas de `/api/v1`

A tabela vem das rotas registradas no código. `GET /api/v1/openapi.json`
devolve o mesmo conjunto em OpenAPI 3.1, gerado da edição em execução.

| Rota | Acesso | O que devolve |
| --- | --- | --- |
| `GET /api/v1/setup` | livre | `required: true` enquanto a conta não existe |
| `POST /api/v1/setup` | só antes da conta | cria a conta com `setupCode`, `pin`, `apiEnabled` e `dockerEnabled` e abre a sessão |
| `POST /api/v1/auth/login` | livre | abre a sessão com `{ "pin": "<pin>" }` e devolve `expiresAt` |
| `POST /api/v1/auth/logout` | sessão | encerra a sessão e apaga o cookie (204) |
| `GET /api/v1/auth/session` | livre | `authenticated`, `setupRequired`, `apiEnabled` e `dockerEnabled`, sem mudar nada |
| `GET /api/v1/settings` | sessão | permissões, tema de cores ativo (`palette`), acesso ao socket do Docker, metadados da chave e da URL do MCP, sem segredo |
| `PATCH /api/v1/settings` | sessão | liga ou desliga `apiEnabled` e `dockerEnabled` e grava o tema de cores `palette` em `tui.palette` (com auditoria `settings_changed`) |
| `POST /api/v1/settings/pin` | sessão | troca o PIN com `currentPin` e `newPin` e encerra as outras sessões |
| `POST /api/v1/settings/api-key` | sessão | gera a chave e a devolve só nesta resposta (201) |
| `DELETE /api/v1/settings/api-key` | sessão | revoga a chave (204) |
| `GET /api/v1/settings/mcp-url` | sessão | estado da URL do MCP, sem o hash |
| `POST /api/v1/settings/mcp-url` | sessão | gera a URL do MCP e a devolve só nesta resposta (201) |
| `DELETE /api/v1/settings/mcp-url` | sessão | revoga a URL do MCP (204) |
| `GET /api/v1/system` | sessão ou chave | versão, edição, sistema, kernel, arquitetura, uptime, preferências `tui` (`language`, `theme`, `palette`) e aviso de versão |
| `GET /api/v1/modules` | sessão ou chave | os módulos da TUI da edição, em ordem, cada um com a rota de leitura e `access`: `session-or-key` quando a chave lê a rota, `session` quando só a sessão da web lê (o módulo Serviço) |
| `GET /api/v1/overview` | sessão ou chave | o resumo de cada módulo e o próximo passo, como no Início da TUI |
| `GET /api/v1/inventory` | sessão ou chave | categorias e itens com status e versões |
| `GET /api/v1/inventory/:id` | sessão ou chave | a ficha de um item: descrição longa, guia bilíngue embutido (`guide`, quando disponível), versões, data de instalação, método, programa, comando de verificação (`verify`), links, dependências, quem depende dele, pacotes e o comando; id desconhecido devolve 404 |
| `GET /api/v1/bundles` | sessão ou chave | os pacotes de instalação da edição com instalados/total, estado e o que falta (404 em Windows e WSL) |
| `GET /api/v1/bundles/:id` | sessão ou chave | um pacote com os itens na ordem e o status de cada um; id desconhecido devolve 404 |
| `GET /api/v1/languages` | sessão ou chave | a escolha de versão de cada linguagem que o mise instala (spec 0077): escolha, versão recomendada, versão efetiva e se é fixada, como `languages list` |
| `GET /api/v1/languages/:id` | sessão ou chave | uma linguagem com as linhas estáveis que o mise conhece, da mais nova para a mais antiga (`languages versions`); consulta o mise e precisa de rede; id fora das linguagens devolve 404 e falha do mise, 503 |
| `GET /api/v1/doctor` | sessão ou chave | os achados do Doctor |
| `GET /api/v1/migration` | sessão ou chave | o que o SetupVibe 1 deixou e se a migração é possível (`available`, `reason`), a leitura da página `/migrate` e da tool `migration_status` |
| `GET /api/v1/tailscale` | sessão ou chave | cliente local do Tailscale: esta máquina, tailnet, pares, serve, `services` publicados e `funnel` |
| `GET /api/v1/tailscale/netcheck` | sessão ou chave | teste de rede do Tailscale; `null` sem cliente rodando |
| `GET /api/v1/tailscale/panel` | sessão ou chave | estado do Painel (spec 0054): se o Serve publica o SetupVibe pelo nome da máquina, endereço, destino, porta, alinhamento com a porta do serviço e impedimentos com o próximo passo; Remote, Server, Linux e Omarchy |
| `GET /api/v1/tailscale/prefs` | sessão ou chave | configurações do nó de `tailscale set` (sem chaves), `sudoRequired` e as máquinas que oferecem exit node; Remote, Server, Linux e Omarchy |
| `GET /api/v1/tailscale/credential` | sessão ou chave | a credencial guardada sem o valor: tipo, rede, permissões, datas e vencimento |
| `POST /api/v1/tailscale/credential` | só sessão | testa a credencial e a guarda cifrada; com a chave da API, devolve 403 `session_required` sem ler nem guardar nada |
| `GET /api/v1/tailscale/network` | sessão ou chave | as máquinas da rede pela API do Tailscale, com etiquetas, dono, conexão, vencimento da chave e aprovação; sem credencial, `available: false` |
| `GET /api/v1/tailscale/network/devices/:id` | sessão ou chave | uma máquina da rede, por nome ou ID; desconhecida devolve 404 |
| `GET /api/v1/tailscale/network/policy` | sessão ou chave | o plano de `tailscale network prepare`, com a diferença; nada é gravado |
| `GET /api/v1/tailscale/network/key` | sessão ou chave | o plano de uma chave de entrada e o command que a mostra num terminal; nenhuma chave é criada |
| `GET /api/v1/tailscale/enroll` | sessão ou chave | o resultado da última entrada desta máquina em segundo plano, sem a chave |
| `GET /api/v1/machines` | sessão ou chave | as máquinas da lista, com endereço, usuário, porta, etiquetas, origens, vínculos, último estado e `nextStep` (`id`, `level` e `command`, calculado sem abrir SSH); aceita `tag` |
| `GET /api/v1/machines/keys` | sessão ou chave | as chaves de `~/.ssh` com tipo, impressão digital, frase, ssh-agent e máquinas que usam cada uma; nunca lê a chave privada |
| `GET /api/v1/machines/runs` | sessão ou chave | o histórico de ações das máquinas, da mais nova para a mais antiga, com resumo limpo de até 4 KiB; aceita `machine`, `action`, `since` e `limit` |
| `GET /api/v1/machines/import/:source` | sessão ou chave | a prévia de uma importação (`ssh-config`, `tailscale`, `swarm`, `ansible` ou `proxmox`), sem SSH e sem gravar; aceita `project`, `environment` e `connection` |
| `GET /api/v1/machines/:name/status` | sessão ou chave | o último estado guardado de uma máquina, sem abrir SSH |
| `GET /api/v1/machines/:name/runs` | sessão ou chave | o histórico de ações de uma máquina, da mais nova para a mais antiga, sem saída completa nem segredos; aceita `action`, `since` e `limit` |
| `GET /api/v1/machines/:name` | sessão ou chave | uma máquina, com impressão digital, origens, vínculos, último estado, `nextStep` (`id`, `level` e `command`), avisos e o command do terminal; desconhecida devolve 404 |
| `GET /api/v1/machine` | sessão ou chave | fatos da máquina e a última leitura ao vivo |
| `GET /api/v1/users` | sessão ou chave | contas e checklist do módulo Usuários |
| `GET /api/v1/users/:name` | sessão ou chave | ficha de uma conta: grupos, pasta, shell, regras de sudo e datas da senha |
| `GET /api/v1/logs` | sessão ou chave | execuções, da mais nova para a mais antiga, e os eventos de uma delas |
| `GET /api/v1/qemu` | sessão ou chave | VMs do QEMU, mídias e conferência do host; só na Omarchy |
| `GET /api/v1/proxmox` | sessão ou chave | conexões do Proxmox, cada uma com nós, VMs, containers e armazenamento; `console` de cada nó traz o endereço (`url`) e o command (`command`) do shell e `online`; a conexão com falha traz `error` com `kind` e `message` e não derruba as outras |
| `GET /api/v1/proxmox/:connection/guests/:vmid` | sessão ou chave | uma VM ou um container com recursos, discos, discos sem uso e redes; `bootOrder` traz a ordem de boot de uma VM (`null` num container, lista vazia quando vale a padrão do Proxmox), `bootDevices`, os dispositivos que podem entrar nela, `cloudInit`, a unidade e os campos do cloud-init (`null` num container), e `console`, com o tipo (`kind`), se há texto agora (`text`), o motivo quando não há (`reason`), o endereço (`url`) e o command (`command`); conexão ou número desconhecido devolve 404 |
| `GET /api/v1/proxmox/:connection/guests/:vmid/cloudinit-dump` | sessão ou chave | configuração que o cloud-init entrega a uma VM, em `text`, com a senha oculta; aceita `type` (`user`, `network` ou `meta`; sem ele, `user`); `type` inválido ou container devolve 400, conexão ou número desconhecido, 404, falta de permissão, 403, e servidor sem resposta, 502 |
| `GET /api/v1/proxmox/:connection/guests/:vmid/snapshots` | sessão ou chave | snapshots da máquina, do mais novo para o mais antigo, com nome, descrição, data, snapshot anterior e memória; conexão ou número desconhecido devolve 404, falta de permissão, 403, e servidor sem resposta, 502 |
| `GET /api/v1/proxmox/:connection/backups` | sessão ou chave | backups do servidor, do mais novo para o mais antigo, com volume, máquina, data, tamanho, armazenamento, nó, proteção e notas; aceita `vmid` e `storage`; conexão ou armazenamento desconhecido devolve 404, `vmid` inválido ou armazenamento que não aceita backups, 400, falta de permissão, 403, e servidor sem resposta, 502 |
| `GET /api/v1/proxmox/:connection/backup-jobs` | sessão ou chave | agendamentos de backup do servidor, com horário, estado, armazenamento, máquinas, retenção e próxima execução; conexão desconhecida devolve 404, falta de permissão, 403, e servidor sem resposta, 502 |
| `GET /api/v1/proxmox/:connection/backup-jobs/uncovered` | sessão ou chave | máquinas que não estão em nenhum agendamento, com número, nome e tipo; mesmos erros da lista |
| `GET /api/v1/proxmox/:connection/backup-jobs/:id` | sessão ou chave | um agendamento com as máquinas que ele cobre hoje; ID impossível devolve 400 e agendamento desconhecido, 404 |
| `GET /api/v1/proxmox/:connection/images` | sessão ou chave | ISOs, templates de container e imagens de disco, com volume, nome, tipo, armazenamento, nó, tamanho e, nas imagens de disco, `format`; aceita `kind` (`iso`, `template` ou `disk`), `storage` e `node`; `kind` inválido ou armazenamento que não aceita o tipo devolve 400, conexão, nó ou armazenamento desconhecido, 404, falta de permissão, 403, e servidor sem resposta, 502 |
| `GET /api/v1/proxmox/:connection/image-targets` | sessão ou chave | armazenamentos que recebem arquivos, com o conteúdo aceito, `folderBased` e o espaço livre; aceita `node`; `folderBased: false` diz que ele não recebe um arquivo enviado |
| `POST /api/v1/proxmox/:connection/images/upload` | sessão ou chave | envia uma imagem no corpo, em `application/octet-stream`, com `Content-Length`; na URL, `node`, `storage`, `filename` e, se quiser, `kind`, `checksum`, `checksum_algorithm` e `overwrite`; responde 201 no fim, com a operação; com `dry_run=true` e `size`, sem corpo, devolve só o plano (200) |
| `GET /api/v1/proxmox/:connection/snippets` | sessão ou chave | arquivos de cloud-init, com tamanho e `usedBy`; aceita `storage` e `node`; por token sem `Datastore.Allocate`, a lista vem vazia |
| `GET /api/v1/proxmox/:connection/snippets/content` | só sessão | conteúdo de um arquivo, em `volume`, com as senhas ocultas; aceita `node`; a chave da API recebe `403 session_required`, uma conexão por token, `409 conflict` com o caminho em `details.path`, e um arquivo com mais de 1 MiB, `413 too_large` |
| `PUT /api/v1/proxmox/:connection/snippets/content` | só sessão | grava um arquivo com `name`, `storage`, `content` e, se quiser, `node`, `overwrite` e `dry_run`; só numa conexão local; por token ou com um arquivo que já existe, `409 conflict`, conteúdo com mais de 1 MiB, `413 too_large`, e campo inválido ou máscara no conteúdo, 400 |
| `GET /api/v1/proxmox/:connection/image-catalog` | sessão ou chave | templates de container que o Proxmox oferece, com nome, versão, seção, sistema, descrição e o volume dos já baixados, o nó lido em `node` e o tamanho do catálogo em `total`; aceita `node`, `section` e `search`; `total` igual a 0 pede `pveam update` no nó; conexão ou nó desconhecido devolve 404, falta de permissão, 403, e servidor sem resposta, 502 |
| `GET /api/v1/proxmox/:connection/bridges` | sessão ou chave | bridges de rede dos nós, com estado, endereço e comentário, e `offlineNodes` com os nós que não foram lidos; aceita `node`; conexão ou nó desconhecido devolve 404, falta de permissão, 403, e servidor sem resposta, 502 |
| `GET /api/v1/proxmox/:connection/network` | sessão ou chave | interfaces de rede dos nós, com os valores pendentes; `nodes` traz a diferença por aplicar (`pending`), se ela é conhecida (`pendingKnown`) e a gerência (`management`), e `offlineNodes`, os nós que não foram lidos; aceita `node` e `type` (`eth`, `bridge`, `bond`, `vlan` ou `other`); `type` inválido devolve 400, conexão ou nó desconhecido, 404, falta de permissão, 403, e servidor sem resposta, 502 |
| `GET /api/v1/proxmox/:connection/network/:iface` | sessão ou chave | uma interface com `usedBy`: máquinas, bridge ou bond e VLANs que a usam; aceita `node`, obrigatório quando a conexão tem mais de um (sem ele, 400); interface desconhecida devolve 404 |
| `GET /api/v1/proxmox/:connection/storages` | sessão ou chave | armazenamentos definidos, com tipo, conteúdo, nós, estado, campos e uso em cada nó; `hasPassword` só diz se há senha, e `offlineNodes` e `nodesNotRead` trazem os nós sem leitura; aceita `type`, `content` e `node`; filtro inválido devolve 400, conexão ou nó desconhecido, 404, falta de permissão, 403, e servidor sem resposta, 502 |
| `GET /api/v1/proxmox/:connection/storages/:storage` | sessão ou chave | um armazenamento com `usedBy`: volumes em cada nó, máquinas com disco nele e agendamentos; nome desconhecido devolve 404 |
| `GET /api/v1/proxmox/:connection/disks` | sessão ou chave | discos físicos dos nós, com modelo, série, tamanho, uso, saúde e desgaste; aceita `node` e `unused` (`true` ou `false`); `healthNotRead` traz os nós em que o SMART demorou; filtro inválido devolve 400, conexão ou nó desconhecido, 404, falta de permissão, 403, e servidor sem resposta, 502 |
| `GET /api/v1/proxmox/:connection/disks/detail` | sessão ou chave | um disco com as partições e o `smart`; pede `disk`, o caminho, e aceita `node`, necessário quando há mais de um; disco desconhecido devolve 404 |
| `GET /api/v1/proxmox/:connection/disk-pools` | sessão ou chave | pools LVM, LVM-thin e ZFS e diretórios, com espaço, saúde, discos e armazenamentos; aceita `node` e `kind` (`lvm`, `lvmthin`, `zfs` ou `directory`) |
| `GET /api/v1/proxmox/:connection/disk-pools/detail` | sessão ou chave | um pool; num ZFS, `zfs` traz o estado e os erros de cada disco; pede `name` e aceita `node`, `kind` e `volume_group`; nome que se repete devolve 400, e desconhecido, 404 |
| `GET /api/v1/proxmox/:connection/nodes/:node/status` | sessão ou chave | estado do nó: versão, kernel, `rebootPending`, uso, assinatura e repositórios; nestas dez rotas, conexão ou nó desconhecido devolve 404, parâmetro inválido, 400, falta de permissão, 403, e servidor sem resposta ou nó offline, 502 |
| `GET /api/v1/proxmox/:connection/nodes/:node/services` | sessão ou chave | serviços, com estado, início com o nó e `essential` |
| `GET /api/v1/proxmox/:connection/nodes/:node/updates` | sessão ou chave | pacotes com atualização e `refreshedAt`; com `plan=true`, traz também `guide`, com as máquinas ligadas e o comando para uma pessoa instalar |
| `GET /api/v1/proxmox/:connection/nodes/:node/updates/changelog` | sessão ou chave | notas da versão nova de um pacote; pede `package`; pacote sem atualização devolve 404 |
| `GET /api/v1/proxmox/:connection/nodes/:node/dns` | sessão ou chave | servidores DNS, na ordem, e domínio de busca |
| `GET /api/v1/proxmox/:connection/nodes/:node/time` | sessão ou chave | fuso, hora local e hora em UTC |
| `GET /api/v1/proxmox/:connection/nodes/:node/certificates` | sessão ou chave | certificados, com emissor, nomes, `daysLeft` e `state` |
| `GET /api/v1/proxmox/:connection/nodes/:node/log` | sessão ou chave | últimas linhas do registro do sistema, com os segredos ocultos; aceita `lines` (1 a 5000, padrão 100), `since` (`15m`, `2h`, `1d`) e `service`; `truncated` diz se ficaram linhas de fora |
| `GET /api/v1/proxmox/:connection/nodes/:node/tasks` | sessão ou chave | tarefas, das mais novas para as mais antigas; aceita `errors` (`true` ou `false`), `type`, `user`, `since`, `limit` (1 a 500, padrão 50) e `vmid` |
| `GET /api/v1/proxmox/:connection/nodes/:node/tasks/detail` | sessão ou chave | uma tarefa com as últimas linhas do registro; pede `upid` e aceita `lines`; o UPID de outro nó devolve 400 |
| `GET /api/v1/proxmox/:connection/metrics/node` | sessão ou chave | histórico de uso de um nó; pede `node` e aceita `timeframe` (`hour`, `day`, `week`, `month` ou `year`, padrão `day`), `cf` (`average` ou `max`), `metric`, repetido ou com vírgulas, e `points` (1 a 500, padrão 70); em `values`, `null` é um trecho sem dado; nestas cinco rotas, valor ausente ou inválido devolve 400, com o campo, alvo ou conexão desconhecida, 404, falta de permissão, 403, com o privilégio, e servidor sem resposta ou nó offline, 502 |
| `GET /api/v1/proxmox/:connection/metrics/guest` | sessão ou chave | histórico de uma VM ou de um container; pede `vmid` e aceita `timeframe`, `cf`, `metric` e `points`; a métrica `rootfs` só existe em container |
| `GET /api/v1/proxmox/:connection/metrics/storage` | sessão ou chave | histórico do espaço de um armazenamento; pede `storage` e aceita `node`, necessário quando cada nó tem o seu com o mesmo nome, `timeframe`, `cf`, `metric` e `points` |
| `GET /api/v1/proxmox/:connection/metrics/top` | sessão ou chave | máquinas que mais usaram; aceita `metric` (`cpu`, `memory`, `network` ou `disk-io`), `by` (`average` ou `max`), `node`, `limit` (1 a 50, padrão 10) e `timeframe`; lê até 200 máquinas, e `warnings` diz o que ficou de fora |
| `GET /api/v1/proxmox/:connection/metrics/forecast` | sessão ou chave | estimativa de quando cada armazenamento enche; aceita `storage`, `node`, `threshold` (1 a 100, padrão 100) e `timeframe` (padrão `month`); com menos de uma semana de dados, `state` vem `insufficient`, sem número |
| `GET /api/v1/proxmox/:connection/pools` | sessão ou chave | lista os pools de recursos com comentário e contagens de VMs, containers e armazenamentos |
| `GET /api/v1/proxmox/:connection/pools/detail` | sessão ou chave | membros e uso somado de um pool; pede `pool`; nome inválido devolve 400 e pool inexistente, 404 |
| `GET /api/v1/proxmox/:connection/tags` | sessão ou chave | etiquetas em uso com contagem, cor e regras do datacenter |
| `GET /api/v1/proxmox/:connection/tags/detail` | sessão ou chave | máquinas que carregam a etiqueta; pede `tag`; etiqueta inválida devolve 400 e sem uso, 404 |
| `GET /api/v1/proxmox/:connection/bulk/selection` | sessão ou chave | plano de seleção em grupo (`targets` e `excluded`); aceita `action` (padrão `start`), `tag` (lista), `pool`, `node`, `type`, `vmid` (lista) e `parallel`; sem critério devolve 400 e pool ou VMID inexistente, 404 |
| `POST /api/v1/proxmox/:connection/storages` | sessão ou chave; com `password`, só sessão | cria um armazenamento na hora, com `name`, `type`, os campos do tipo, `content`, `nodes`, `enabled` e `password` (201); com `dry_run`, devolve só o plano (200); nome repetido devolve `409 conflict`, campo inválido, `422 invalid_field`, com o nome em `details.field`, e a chave da API com `password`, `403 session_required` |
| `PUT /api/v1/proxmox/:connection/storages/:storage/secret` | só sessão | troca a senha, em `password`, de um Proxmox Backup Server ou de um CIFS com usuário; não a devolve; a chave da API recebe `403 session_required` |
| `GET /api/v1/proxmox/:connection/access/users` | sessão ou chave | usuários, com grupos, estado, validade e quantidade de tokens; `self` marca o da conexão, e `complete: false`, uma lista que pode estar incompleta; falta de permissão devolve 403, e servidor sem resposta, 502 |
| `GET /api/v1/proxmox/:connection/access/users/:userid` | sessão ou chave | um usuário com os tokens e as permissões dele e dos grupos; nome desconhecido devolve 404 |
| `GET /api/v1/proxmox/:connection/access/groups` | sessão ou chave | grupos, com membros e comentário |
| `GET /api/v1/proxmox/:connection/access/roles` | sessão ou chave | papéis, com os privilégios e `builtin` nos que vêm com o Proxmox, e `privileges`, com todos os que o servidor conhece |
| `GET /api/v1/proxmox/:connection/access/roles/:roleid` | sessão ou chave | um papel com `usedBy`: os caminhos e quem o tem; nome desconhecido devolve 404 |
| `GET /api/v1/proxmox/:connection/access/tokens` | sessão ou chave | tokens de API de todos os usuários, sem os segredos |
| `GET /api/v1/proxmox/:connection/access/acl` | sessão ou chave | permissões como foram dadas; aceita `path` e `subject` (`usuario@realm`, `@grupo` ou `usuario@realm!token`); filtro inválido devolve 400 |
| `GET /api/v1/proxmox/:connection/access/permissions` | sessão ou chave | o que vale de fato, por caminho; aceita `subject` e `path`; sem `subject`, o acesso da conexão; um grupo devolve 400 |
| `GET /api/v1/proxmox/:connection/access/realms` | sessão ou chave | realms do servidor; `storesPassword` diz em quais um usuário novo aceita senha |
| `GET /api/v1/proxmox/:connection/firewall/summary` | sessão ou chave | estado, políticas, opções e se as portas 8006 e 22 são aceitas; aceita `node` ou `guest`, e sem eles é o datacenter; os dois juntos devolvem 400, nó ou máquina inexistente, 404, falta de permissão, 403, e servidor sem resposta, 502 |
| `GET /api/v1/proxmox/:connection/firewall/rules` | sessão ou chave | regras na ordem e o `digest` da lista; aceita `node`, `guest` ou `group` |
| `GET /api/v1/proxmox/:connection/firewall/groups` | sessão ou chave | grupos de segurança, com `usedBy`, e `notRead`, os lugares que não puderam ser lidos |
| `GET /api/v1/proxmox/:connection/firewall/groups/:group` | sessão ou chave | um grupo com as regras; nome desconhecido devolve 404 |
| `GET /api/v1/proxmox/:connection/firewall/aliases` | sessão ou chave | aliases do datacenter ou, com `guest`, de uma máquina |
| `GET /api/v1/proxmox/:connection/firewall/ipsets` | sessão ou chave | conjuntos de IP do datacenter ou, com `guest`, de uma máquina |
| `GET /api/v1/proxmox/:connection/firewall/ipsets/:name` | sessão ou chave | um conjunto com as entradas; aceita `guest`; nome desconhecido devolve 404 |
| `GET /api/v1/proxmox/:connection/firewall/macros` | sessão ou chave | macros que uma regra pode usar |
| `GET /api/v1/proxmox/:connection/firewall/log` | sessão ou chave | últimas linhas do log; pede `node` ou `guest` e aceita `lines`, de 1 a 999999, com 50 por padrão |
| `GET /api/v1/proxmox/:connection/cluster/status` | sessão ou chave | nome, quórum, votos e nós do cluster; um servidor sozinho responde `clustered: false`; falta de permissão devolve 403, e servidor sem resposta, 502 |
| `GET /api/v1/proxmox/:connection/cluster/options` | sessão ou chave | opções do datacenter, com o padrão de cada uma; `complete: false` diz que o token não vê todas |
| `GET /api/v1/proxmox/:connection/cluster/join-info` | sessão ou chave | endereço e impressão digital para outro nó entrar; fora de um cluster, devolve 404 |
| `GET /api/v1/proxmox/:connection/ha/status` | sessão ou chave | quórum, nó mestre e gerente de cada nó |
| `GET /api/v1/proxmox/:connection/ha/resources` | sessão ou chave | máquinas da alta disponibilidade, com `state`, o estado pedido, e `status`, o atual |
| `GET /api/v1/proxmox/:connection/ha/resources/:vmid` | sessão ou chave | uma máquina; número inválido devolve 400, e máquina fora da alta disponibilidade, 404 |
| `GET /api/v1/proxmox/:connection/ha/groups` | sessão ou chave | grupos de nós e quem os usa; no Proxmox VE 9, `supported: false` |
| `GET /api/v1/proxmox/:connection/ha/groups/:group` | sessão ou chave | um grupo; nome desconhecido devolve 404 |
| `POST /api/v1/proxmox/:connection/access/users` | sessão ou chave; com `password`, só sessão | cria um usuário na hora, com `userid`, `email`, `firstname`, `lastname`, `comment`, `groups`, `expire`, `enabled` e `password` (201); com `dry_run`, devolve só o plano (200); usuário repetido devolve `409 conflict`, campo inválido, `422 invalid_field`, e a chave da API com `password`, `403 session_required` |
| `POST /api/v1/proxmox/:connection/access/tokens` | só sessão, também no plano | cria um token na hora, com `userid`, `name`, `comment`, `expire`, `privsep` e `save_connection` (201); `secret` só existe nessa resposta e vem `null` com `save_connection`; com `dry_run`, devolve só o plano (200); token ou conexão repetidos devolvem `409 conflict` |
| `PATCH /api/v1/proxmox/connections/:name` | sessão ou chave; endereço novo, `tokenSecret` ou `insecure: true`, só sessão | edita um servidor com `url`, `tokenId`, `tokenSecret`, `insecure` e `test`; testa os dados novos antes de gravar e responde `502` com `details.saved: false` quando o teste falha; `test: false` grava sem testar; a chave da API que muda o endereço, envia segredo ou desliga a verificação recebe `403 session_required` |
| `POST /api/v1/proxmox/connections` | sessão ou chave; com `tokenSecret`, só sessão | cadastra um servidor com `name`, `mode` (`api` ou `local`), `url`, `tokenId`, `tokenSecret` e `insecure` (201); a chave da API com `tokenSecret` recebe `403 session_required` |
| `GET /api/v1/ansible/projects` | sessão ou chave | projetos registrados, com a pasta, os ambientes, playbooks, roles e coleções |
| `GET /api/v1/ansible/projects/:project` | sessão ou chave | um projeto; nome desconhecido devolve 404 |
| `GET /api/v1/ansible/projects/:project/inventory` | sessão ou chave | grupos, máquinas e nomes dos segredos do ambiente `env`; 503 `ansible_missing` sem o Ansible |
| `GET /api/v1/ansible/projects/:project/host` | sessão ou chave | a máquina `host` do ambiente `env`, com cada variável e o arquivo de onde vem |
| `GET /api/v1/ansible/projects/:project/secrets` | sessão ou chave | nomes dos segredos, onde são usados e onde faltam; aceita `env` e `group` ou `host` |
| `GET /api/v1/ansible/projects/:project/secrets/scan` | sessão ou chave | valores abertos nos arquivos, com a linha e o motivo, sem o valor |
| `PUT /api/v1/ansible/projects/:project/secrets/:name` | só sessão, também no plano | cria um segredo ou troca o valor, com `value`, `env`, `group` ou `host`, `expect` e `dry_run`; o valor não volta na resposta |
| `GET /api/v1/ansible/projects/:project/keys` | sessão ou chave | estado da chave de cada ambiente e a data da última cópia, sem a chave |
| `PUT /api/v1/ansible/projects/:project/keys/:environment` | só sessão, também no plano | guarda a chave que o ambiente já usa, com `key` e `dry_run`; 409 quando ela não abre os arquivos |
| `POST /api/v1/ansible/projects/:project/keys/:environment/export` | só sessão, também no plano | grava uma cópia cifrada na máquina do serviço, com `path`, `passphrase`, `allow_in_repo` e `dry_run` (201; 200 no plano) |
| `POST /api/v1/ansible/projects/:project/keys/:environment/import` | só sessão, também no plano | guarda a chave de uma cópia que está na máquina do serviço, com `path`, `passphrase` e `dry_run` |
| `GET /api/v1/ansible/projects/:project/playbooks` | sessão ou chave | playbooks do projeto com os alvos, lendo só os arquivos |
| `GET /api/v1/ansible/projects/:project/playbook` | sessão ou chave | o playbook `file` no ambiente `env`: tarefas em ordem, tags e máquinas alcançadas, sem conectar; 503 `ansible_missing` sem o Ansible |
| `GET /api/v1/ansible/projects/:project/runs` | sessão ou chave | histórico de execuções, das mais novas para as mais antigas; aceita `status` e `limit` |
| `GET /api/v1/ansible/runs/:id` | sessão ou chave | uma execução com o resultado por máquina e os eventos mascarados |
| `GET /api/v1/ansible/projects/:project/galaxy` | sessão ou chave | roles e coleções instaladas, com versão, pasta e origem, e o que `requirements.yml` pede e falta; 503 `ansible_missing` sem o Ansible |
| `GET /api/v1/ansible/projects/:project/modules` | sessão ou chave | módulos que o projeto pode usar; aceita `search`, `page`, `limit` (1 a 200, padrão 50) e `complete`; 503 `ansible_missing` sem o Ansible |
| `GET /api/v1/ansible/projects/:project/module` | sessão ou chave | opções e exemplos do módulo `module`, com o nome completo; 503 `ansible_missing` sem o Ansible |
| `GET /api/v1/ansible/projects/:project/templates` | sessão ou chave | modelos de playbook, com os textos em português e em inglês |
| `GET /api/v1/ansible/projects/:project/template` | sessão ou chave | variáveis, segredos, tarefas e avisos do modelo `template` |
| `GET /api/v1/ansible/projects/:project/doctor` | sessão ou chave | conferências do projeto com a solução de cada uma; responde 200 também quando há problema |
| `GET /api/v1/stats/live` | sessão ou chave | última leitura: CPU, núcleos, memória, swap, carga, rede, discos, temperaturas e processos |
| `GET /api/v1/stats/history` | sessão ou chave | histórico de uma métrica com `metric`, `period` (`24h`, `48h`, `72h` ou `7d`), `from`, `to` e `step`, em pontos com média, mínimo e máximo |
| `GET /api/v1/stats/forecast` | sessão ou chave | projeção para as próximas 48 h (ou `horizon` de 1 a 72 h) com faixa de incerteza e data estimada de disco cheio quando houver tendência |
| `GET /api/v1/stats/items` | sessão ou chave | montagens de disco, interfaces de rede e containers Docker pelo nome registrados nos últimos 7 dias |
| `GET /api/v1/disks` | sessão ou chave | pontos de montagem com tamanho, uso e taxas de leitura e escrita |
| `GET /api/v1/directories` | sessão ou chave | último tamanho medido de cada pasta de `service.directories` |
| `GET /api/v1/docker/info` | sessão ou chave | versão do Docker Engine, contagens e uso de disco |
| `GET /api/v1/docker/containers` | sessão ou chave | containers com estado, portas e o último uso de CPU e memória |
| `GET /api/v1/docker/services` | sessão ou chave | serviços do Swarm; vazio fora de um manager |
| `GET /api/v1/docker/stacks` | sessão ou chave | stacks do Swarm (em execução e paradas registradas em `managed_stacks`), serviços, réplicas e metadados do arquivo fonte |
| `GET /api/v1/docker/stacks/candidates` | sessão ou chave | candidatos de arquivo fonte encontrados em `docker.stackSearchPaths`, ordenados por semelhança com os serviços em execução (`?name=` opcional) |
| `GET /api/v1/docker/stacks/:name` | sessão ou chave | detalhe da stack: serviços, redes, configs, segredos e metadados do arquivo fonte registrado |
| `GET /api/v1/docker/stacks/:name/graph` | sessão ou chave | mapa visual da stack (serviços, redes, volumes, segredos, configs, portas, arestas e diferenças arquivo × Swarm) |
| `GET /api/v1/docker/stacks/:name/source` | sessão ou chave | caminho, conteúdo YAML e SHA-256 atual do arquivo fonte registrado |
| `PUT /api/v1/docker/stacks/:name/file` | sessão ou chave | valida com `docker stack config` na pasta do arquivo (`dryRun`), exige `baseSha256` em stacks geridas (retorna `409` se mudou por fora) e grava no próprio arquivo fonte guardando até 10 versões |
| `GET /api/v1/docker/networks` | sessão ou chave | redes com driver, escopo e containers |
| `GET /api/v1/docker/volumes` | sessão ou chave | volumes com o último tamanho medido |
| `GET /api/v1/docker/images` | sessão ou chave | imagens com tags e tamanho |
| `GET /api/v1/docker/logs` | sessão ou chave | últimas linhas do log de um container ou serviço (`kind`, `ref`, `tail`, `since`, `timestamps`), com o fluxo, o horário e, no serviço, a tarefa e o nó |
| `GET /api/v1/docker/logs/stream` | sessão ou chave | o mesmo log ao vivo por SSE, com os eventos `line` e `end`; no máximo 4 fluxos abertos por sessão (`429 too_many_streams`) |
| `GET /api/v1/docker/logs/history` | sessão ou chave | fontes do histórico local de logs, com retenção, linhas, tamanho, última coleta e o teto `max_mb` |
| `GET /api/v1/docker/logs/history/:kind/:ref` | sessão ou chave | uma fonte com os dias guardados e as lacunas |
| `GET /api/v1/docker/logs/history/:kind/:ref/entries` | sessão ou chave | linhas guardadas com `from`, `to`, `day`, `query`, `stream`, `limit` (1 a 5000) e `cursor` |
| `GET /api/v1/docker/logs/history/:kind/:ref/download` | sessão ou chave | o recorte filtrado como `text/plain` em anexo, com o cabeçalho `X-SetupVibe-Warning` |
| `GET /api/v1/docker/nodes` | sessão ou chave | nós do Swarm e o quórum; numa máquina worker ou fora do Swarm, `available: false` com os managers |
| `GET /api/v1/docker/nodes/:id` | sessão ou chave | um nó com etiquetas, quórum e tarefas |
| `GET /api/v1/docker/swarm/join/:role` | sessão ou chave | endereço do manager, portas e passos para `worker` ou `manager`, nunca o token |
| `GET /api/v1/docker/networks/:id` | sessão ou chave | uma rede com containers e serviços que a usam |
| `GET /api/v1/docker/volumes/:name` | sessão ou chave | um volume com tamanho medido e containers que o usam |
| `GET /api/v1/docker/secrets` | sessão ou chave | segredos com datas e quantidade de serviços, nunca o valor |
| `GET /api/v1/docker/secrets/:id` | sessão ou chave | um segredo com os serviços e o destino de cada um, nunca o valor |
| `POST /api/v1/docker/secrets` | só sessão | cria um segredo com `name`, `value`, `labels` e `dry_run`; o valor vai pela entrada padrão do command e nunca fica gravado |
| `GET /api/v1/docker/configs` | sessão ou chave | configs com tamanho e quantidade de serviços |
| `GET /api/v1/docker/configs/:id` | sessão ou chave | uma config com os serviços e o conteúdo; `?content=false` omite o conteúdo |
| `POST /api/v1/docker/configs` | só sessão | cria uma config com `name`, `content`, `labels` e `dry_run` |
| `POST /api/v1/operations` | sessão ou chave | planeja uma operação do catálogo ou executa um plano confirmado |
| `GET /api/v1/operations` | sessão ou chave | as 50 operações mais novas, sem eventos |
| `GET /api/v1/operations/:id` | sessão ou chave | uma operação com os eventos |
| `DELETE /api/v1/operations/:id` | sessão ou chave | cancela a operação em andamento com SIGINT |
| `GET /api/v1/events` | sessão ou chave | eventos por SSE dos tópicos pedidos |
| `GET /api/v1/live` | sessão ou chave | WebSocket com os mesmos tópicos |
| `GET /api/v1/openapi.json` | sessão ou chave | o documento OpenAPI 3.1 das rotas da edição |

As rotas do Ansible que recebem um valor, uma chave ou uma frase recusam a chave da API
com 403 `session_required`, e `POST /api/v1/operations` recusa os mesmos commands, porque
as operações ficam gravadas. As outras mudanças do Ansible passam pelas operações.

As mudanças do Swarm e do histórico passam por `POST /api/v1/operations`,
com os commands `docker node availability`, `docker node promote`,
`docker node demote`, `docker node label add`, `docker node label remove`,
`docker node remove`, `docker swarm rotate`, `docker network create`,
`docker volume create`, `docker secret remove`, `docker config remove`,
`docker logs history enable`, `docker logs history disable` e
`docker logs history clear`. `docker node remove` e
`docker logs history clear` não aceitam `--yes`: a confirmação é o nome em
`--confirm-name`. Criar segredos e configs fica fora das operações, porque as
operações ficam gravadas: use as rotas `POST` próprias, que recusam a chave
da API com 401 `session_required`. Nome repetido recebe 409
`already_exists`, valor inválido recebe 400 `usage`, item inexistente
recebe 404 `not_found`, Engine fora do ar recebe 503 `docker_unavailable` e
erro da Engine recebe 502 `docker_error`. Um plano executado depois de o nó
ou o Swarm mudar recebe 409 `plan_mismatch`. O `--reveal` do token de
entrada não existe na API.

As rotas do Docker só respondem com o acesso ao Docker ligado. Fora de
`/api/v1`, `GET /healthz` responde `{"ok":true,"data":{"status":"ok"}}` sem
autenticação e sem versão, edição ou nome da máquina.

### Exemplos `curl`

Leituras com a chave seguem o mesmo formato. Troque o caminho:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/modules"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/overview"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/inventory"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/doctor"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/tailscale"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/tailscale/netcheck"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/machine"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/users"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/users/ana"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/logs"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/qemu"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/guests/100"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/guests/100/snapshots"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/backups?vmid=100"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/backup-jobs"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/backup-jobs/uncovered"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/backup-jobs/backup-1a2b3c4d-5e6f"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/images?kind=iso&node=pve1"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/image-targets?node=pve1"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/images?kind=disk"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/snippets?storage=local"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/image-catalog?node=pve1&section=system"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/bridges?node=pve1"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/network?node=pve1"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/network/vmbr1?node=pve1"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/storages?content=backup"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/storages/nas"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/disks?node=pve1&unused=true"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/disks/detail?node=pve1&disk=/dev/sdb"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/disk-pools?kind=zfs"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/disk-pools/detail?node=pve1&name=tank&kind=zfs"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/nodes/pve1/status"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/nodes/pve1/services"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/nodes/pve1/updates?plan=true"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/nodes/pve1/updates/changelog?package=pve-manager"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/nodes/pve1/dns"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/nodes/pve1/time"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/nodes/pve1/certificates"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/nodes/pve1/log?lines=50&since=1h&service=postfix"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/nodes/pve1/tasks?errors=true&limit=20"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/nodes/pve1/tasks/detail?upid=UPID:pve1:0001A2B3:0C0D0E0F:676E9A00:vzdump:100:root@pam:&lines=50"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/metrics/node?node=pve1&metric=cpu,memory"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/metrics/guest?vmid=100&timeframe=week&points=60"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/metrics/storage?storage=backups&timeframe=month"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/metrics/top?metric=cpu&timeframe=week&limit=5"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/metrics/forecast?threshold=90"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/pools"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/pools/detail?pool=producao"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/tags"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/tags/detail?tag=web"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/bulk/selection?action=shutdown&tag=web&node=pve1"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/access/users"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/access/users/ana@pve"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/access/groups"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/access/roles"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/access/roles/Operador"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/access/tokens"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/access/acl?path=/vms/100"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/access/permissions?subject=ana@pve&path=/vms/100"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/access/realms"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/firewall/summary"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/firewall/summary?guest=100"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/firewall/rules?node=pve1"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/firewall/groups"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/firewall/groups/web"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/firewall/aliases"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/firewall/ipsets"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/firewall/ipsets/gerencia"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/firewall/macros"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/firewall/log?node=pve1&lines=100"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/cluster/status"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/cluster/options"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/cluster/join-info"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/ha/status"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/ha/resources"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/ha/resources/100"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/ha/groups"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/ha/groups/principal"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/stats/live"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/disks"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/directories"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/docker/info"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/docker/containers"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/docker/services"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/docker/networks"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/docker/volumes"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/docker/images"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/openapi.json"
```

Na máquina do ensaio, fora da Omarchy, `/api/v1/qemu` respondeu
`{"ok":false,"error":{"code":"not_found","message":"Not found."}}`, e as rotas
do Docker, com o acesso desligado:

```text
{"ok":false,"error":{"code":"docker_disabled","message":"Docker access is off; turn it on in the service settings."}}
```

As rotas de sessão usam um arquivo de cookies. Entre com o PIN e reaproveite
o cookie nas chamadas seguintes:

```bash
curl -s -c sv.cookies -H "Content-Type: application/json" -d '{"pin":"<pin>"}' "$SV/api/v1/auth/login"
curl -s -b sv.cookies "$SV/api/v1/auth/session"
curl -s -b sv.cookies "$SV/api/v1/settings"
curl -s -b sv.cookies -X PATCH -H "Content-Type: application/json" -d '{"dockerEnabled":false}' "$SV/api/v1/settings"
curl -s -b sv.cookies -X PATCH -H "Content-Type: application/json" -d '{"palette":"petroleo"}' "$SV/api/v1/settings"
curl -s -b sv.cookies -H "Content-Type: application/json" -d '{"currentPin":"<pin>","newPin":"<novo-pin>"}' "$SV/api/v1/settings/pin"
curl -s -b sv.cookies -X POST -H "Content-Type: application/json" -d '{}' "$SV/api/v1/settings/api-key"
curl -s -b sv.cookies -X DELETE "$SV/api/v1/settings/api-key"
curl -s -b sv.cookies "$SV/api/v1/settings/mcp-url"
curl -s -b sv.cookies -X POST -H "Content-Type: application/json" -d '{}' "$SV/api/v1/settings/mcp-url"
curl -s -b sv.cookies -X DELETE "$SV/api/v1/settings/mcp-url"
curl -s -b sv.cookies -X POST -H "Content-Type: application/json" -d '{}' "$SV/api/v1/auth/logout"
```

```text
{"ok":true,"data":{"expiresAt":"2027-01-06T19:14:49.000Z"}}
{"ok":true,"data":{"authenticated":true,"setupRequired":false,"apiEnabled":true,"dockerEnabled":false}}
```

`POST /api/v1/setup` é a chamada que a tela Primeira execução faz. Depois da
conta criada, ela recebe:

```bash
curl -s -H "Content-Type: application/json" -d '{"setupCode":"<código>","pin":"<pin>","apiEnabled":true,"dockerEnabled":false}' "$SV/api/v1/setup"
```

```text
{"ok":false,"error":{"code":"already_configured","message":"The account already exists. Sign in instead."}}
```

### Operações

Mudanças na máquina só passam por `POST /api/v1/operations`, e só os commands
que a web também executa, os da tabela de paridade entre a TUI e a web. Um
command fora dela recebe `403 command_not_allowed`. Os que precisam de um terminal,
`proxmox guest console`, `proxmox node console` e, na Omarchy, `qemu vm console`,
recebem `400 not_in_catalog`. A operação tem dois passos:

1. Sem `confirm`, o serviço monta o plano com `--dry-run --json` e devolve o
   `id` do plano, válido por 10 minutos.
2. Com `confirm: true` e o `plan_id` desse plano, ele executa (202). Só uma
   operação roda por vez; outra recebe `409 locked`.

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["install"],"args":["sshpass"]}' "$SV/api/v1/operations"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/operations"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/operations/<id>"
curl -s -H "Authorization: Bearer $SV_KEY" -X DELETE "$SV/api/v1/operations/<id>"
```

No ensaio, a pasta de dados nova ainda não tinha passado pelo `init`, e o plano
voltou com a recusa do próprio command:

```text
{"ok":true,"data":{"id":"<id>","status":"failed","plan":null,"result":{"ok":false,"command":"setupvibe install","error":{"code":3,"name":"CONFIG","message":"✗ init has not been completed. Run: setupvibe linux init"},"data":{"init":false}},"expires_at":"2026-12-07T19:22:00.376Z"}}
```

Testar e remover um servidor Proxmox, baixar e apagar imagens, criar um modelo, remover um
arquivo de cloud-init, criar uma VM ou um container, mudar recursos, adicionar, aumentar, mover e remover discos, trocar a
mídia de CD, mudar a ordem de boot e o cloud-init, adicionar, alterar e remover placas de rede,
controlar a energia de uma máquina, criar snapshots, fazer, agendar, rodar um
agendamento, restaurar e apagar backups, clonar, migrar e remover também passam por
aqui. O plano de desligar a VM `100` do servidor `casa`:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","guest","shutdown"],"args":["100"],"options":{"connection":"casa"}}' "$SV/api/v1/operations"
```

As roles, as coleções, a conferência e os modelos do Ansible têm seis operações:

| Operação | `args` e `options` | O que faz |
| --- | --- | --- |
| `ansible galaxy install` | `project` | instala o que `requirements.yml` pede e falta |
| `ansible galaxy upgrade` | `project` | leva o que ele pede à versão mais nova permitida |
| `ansible galaxy remove` | `args` com o nome; `project`, `kind` (`role` ou `collection`) e `folder` | apaga uma role ou coleção |
| `ansible lint run` | `project` e `strict` | confere os arquivos, sem gravar nada no projeto |
| `ansible lint fix` | `project` e `rule` | corrige os arquivos |
| `ansible template apply` | `args` com o id; `project`, `env`, `hosts`, `var` e `file` | grava o playbook de um modelo |

`rule` e `var` aceitam um texto ou uma lista. Cada item de `var` tem a forma `nome=valor`, e uma lista vai em JSON. Primeiro peça o plano e leia a diferença dos arquivos em `plan`:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["ansible","template","apply"],"args":["server-check"],"options":{"project":"infra","hosts":"web","var":["disk_warn_percent=70"]}}' "$SV/api/v1/operations"
```

Depois confirme com o `id` que voltou:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["ansible","template","apply"],"args":["server-check"],"options":{"project":"infra","hosts":"web","var":["disk_warn_percent=70"]},"confirm":true,"plan_id":"<id>"}' "$SV/api/v1/operations"
```

O serviço executa só o plano que você leu. Se um arquivo mudou nesse meio tempo, a operação termina em `failed` com o código 3 e nada é gravado. O plano de `ansible lint run` não traz achados: eles vêm no resultado, em `data`, e a operação termina em `succeeded` mesmo com `ok: false`, a não ser com `strict`. Quando a instalação falha no meio, `data.failure` traz o motivo e `data.added`, o que já entrou.

Um segredo em `var` recebe `400 invalid_argument`, sem repetir o valor, porque as operações ficam gravadas. Crie o segredo com `ansible secret set`, no terminal, e o modelo o lê pelo nome.

A lista de módulos pode levar alguns segundos na primeira leitura. Sem `complete=true`, a rota responde logo com o que já leu, e `loading: true` avisa que falta uma parte: repita a busca.

```bash
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/ansible/projects/infra/modules?search=firewall&limit=20&complete=true"
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/ansible/projects/infra/module?module=ansible.builtin.user"
```

Estas operações exigem a option `confirm`, no plano e na execução:

| Operação | O que vai em `confirm` |
| --- | --- |
| `proxmox guest stop` e `proxmox guest remove` | número da máquina |
| `proxmox backup restore` com `force` | número da máquina |
| `proxmox snapshot rollback` e `proxmox snapshot remove` | nome do snapshot |
| `proxmox image remove` | volume da imagem |
| `proxmox guest disk remove` com `destroy` ou num disco `unused` | número da máquina |
| `proxmox backup remove` | volume do backup |
| `proxmox backup update` com `protected` em `false` | volume do backup |
| `proxmox backup job remove` | ID do agendamento |
| `proxmox disk wipe` | caminho do disco |

Sem ela, a API responde `400 invalid_argument`. A descrição de um snapshot, as
notas de um backup, a descrição de uma máquina e os textos de um agendamento
enviados pela API ocupam uma linha só. Em `proxmox backup update`, `notes` vazio
apaga as notas e, em `proxmox guest set`, `description` vazio apaga a descrição.
O plano de voltar a VM `100` ao snapshot `antes-upgrade`:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","snapshot","rollback"],"args":["100","antes-upgrade"],"options":{"connection":"casa","confirm":"antes-upgrade"}}' "$SV/api/v1/operations"
```

O plano de uma VM nova, com 32 GiB de disco e uma ISO:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","vm","create"],"options":{"connection":"casa","node":"pve1","name":"web","storage":"local-lvm","disk":"32","iso":"local:iso/debian-13.iso"}}' "$SV/api/v1/operations"
```

O plano de 4 núcleos, 4096 MiB de memória e início automático na VM `100`:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","guest","set"],"args":["100"],"options":{"connection":"casa","cores":"4","memory":"4096","onboot":true}}' "$SV/api/v1/operations"
```

O plano de somar 10 GiB ao disco `scsi0` da mesma VM:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","guest","resize"],"args":["100"],"options":{"connection":"casa","disk":"scsi0","size":"+10G"}}' "$SV/api/v1/operations"
```

O plano de um disco novo de 50 GiB na mesma VM:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","guest","disk","add"],"args":["100"],"options":{"connection":"casa","storage":"local-lvm","size":"50"}}' "$SV/api/v1/operations"
```

O plano de apagar o volume de um disco sem uso:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","guest","disk","remove"],"args":["100"],"options":{"connection":"casa","disk":"unused0","confirm":"100"}}' "$SV/api/v1/operations"
```

O plano de levar o disco `scsi1` para o armazenamento `ssd`:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","guest","disk","move"],"args":["100"],"options":{"connection":"casa","disk":"scsi1","storage":"ssd"}}' "$SV/api/v1/operations"
```

O plano de pôr uma ISO no CD da VM. Para tirar, envie `"eject":true` no lugar de `iso`:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","guest","media"],"args":["100"],"options":{"connection":"casa","iso":"local:iso/debian-13.iso"}}' "$SV/api/v1/operations"
```

O plano de iniciar pelo CD e, depois, pelo disco:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","guest","boot"],"args":["100"],"options":{"connection":"casa","order":"ide2,scsi0"}}' "$SV/api/v1/operations"
```

O plano de dar um usuário e um endereço à VM pelo cloud-init. `ssh-key`, `ip` e `ip6`
aceitam uma lista ou um texto com um valor por linha:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","guest","cloudinit","set"],"args":["100"],"options":{"connection":"casa","user":"deploy","ip":["net0=192.168.1.20/24,gw=192.168.1.1"],"nameserver":"1.1.1.1"}}' "$SV/api/v1/operations"
```

O plano de adicionar a unidade de cloud-init. Para tirar, envie `"remove":true` no lugar de `storage`:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","guest","cloudinit","drive"],"args":["100"],"options":{"connection":"casa","storage":"local-lvm"}}' "$SV/api/v1/operations"
```

O plano de refazer a imagem com os campos gravados:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","guest","cloudinit","regenerate"],"args":["100"],"options":{"connection":"casa"}}' "$SV/api/v1/operations"
```

A rede que a VM vai receber:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/guests/100/cloudinit-dump?type=network"
```

O cloud-init não aceita senha pela API: `password` e `cipassword` recebem
`400 invalid_argument`. Uma chave privada ou o caminho de um arquivo em `ssh-key`
também. Um valor vazio em `user`, `nameserver` ou `searchdomain` tira o campo.

O plano de rodar um agendamento agora:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","backup","job","run"],"args":["backup-1a2b3c4d-5e6f"],"options":{"connection":"casa"}}' "$SV/api/v1/operations"
```

`proxmox guest media` sem `iso` e sem `eject`, ou com os dois, e `proxmox guest
boot` sem `order` recebem `400 invalid_argument`: a ordem atual está em
`GET /api/v1/proxmox/:connection/guests/:vmid`. As outras recusas do command chegam
no plano, com `status` em `failed` e `plan` em `null`. Se um agendamento falha num
nó, a operação termina com falha, e o resultado diz o que aconteceu em cada um.

A API não abre o console nem envia teclas. O endereço e o command da sessão vêm na
leitura da máquina, e o do shell, em cada nó de `GET /api/v1/proxmox`:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/proxmox/casa/guests/200" | jq '.data.guest.console'
```

O plano de pôr a placa `net0` na VLAN 20 da bridge `vmbr1`:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","guest","nic","set"],"args":["100"],"options":{"connection":"casa","nic":"net0","bridge":"vmbr1","vlan":"20"}}' "$SV/api/v1/operations"
```

A rede de um nó muda por `proxmox network create`, `set`, `remove`, `apply` e
`revert`. `ports` e `members` aceitam uma lista ou um texto com vírgulas, e um texto
vazio tira o valor em `set`. Para desligar, envie `no-autostart` ou `no-vlan-aware` em
`true`. O plano de uma bridge interna:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","network","create"],"options":{"connection":"casa","node":"pve1","type":"bridge","name":"vmbr1","address":"10.0.1.1/24"}}' "$SV/api/v1/operations"
```

`apply` e `revert` aceitam `expect`, que garante que só sai o que você leu. São dois
planos: o primeiro traz `pendingDigest`, e o segundo leva esse código em `expect` e é
o que você confirma. Mandar `expect` só na execução devolve `409 plan_mismatch`:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","network","apply"],"options":{"connection":"casa","node":"pve1"}}' "$SV/api/v1/operations"
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","network","apply"],"options":{"connection":"casa","node":"pve1","expect":"<pendingDigest>"}}' "$SV/api/v1/operations"
```

Quando a mudança toca a gerência, o plano traz o aviso, e a execução termina com
falha sem `allow-management` em `true`. Remover a gerência falha já no plano.

Os armazenamentos mudam por `proxmox storage create`, `set` e `remove`. `content` e
`nodes` aceitam uma lista ou um texto com vírgulas, e um texto vazio em `nodes` volta
a todos os nós. Quando o plano traz `needsForce`, a execução pede `force` em `true`.
O plano de um NAS por NFS:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","storage","create"],"args":["nas"],"options":{"connection":"casa","type":"nfs","server":"10.0.0.5","export":"/volume1/pve","content":"backup,iso"}}' "$SV/api/v1/operations"
```

As operações ficam gravadas, então nenhuma delas recebe senha. Um `pbs` ou um `cifs`,
mesmo sem usuário, é recusado em `create`. Use a rota própria,
`POST /api/v1/proxmox/:connection/storages`, que cria na hora e não aparece no histórico
de operações. Um CIFS sem usuário é criado com a chave da API:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"name":"publico","type":"cifs","server":"nas","share":"pve","content":["iso"],"dry_run":true}' "$SV/api/v1/proxmox/casa/storages"
```

Com `dry_run` em `true`, a rota só devolve o plano. Um armazenamento com senha pede a
sessão da web, tanto para criar quanto para trocar a senha.

O acesso muda por `proxmox access user`, `group`, `role`, `token` e `acl`. `groups`,
`privs`, `add-privs` e `remove-privs` aceitam uma lista ou um texto com vírgulas, e um
texto vazio tira o campo. Quando o plano traz `needsAllowSelf`, a execução pede
`allow-self` em `true`. O plano de dar um papel numa máquina:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","access","acl","grant"],"options":{"connection":"casa","path":"/vms/100","role":"Operador","user":"ana@pve"}}' "$SV/api/v1/operations"
```

Nenhuma operação recebe senha nem cria token, porque as operações ficam gravadas. Um
usuário com senha e um token são criados pelas rotas próprias, com a sessão da web. Um
usuário sem senha pode ser criado com a chave da API:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"userid":"ana@pve","groups":["ops"],"dry_run":true}' "$SV/api/v1/proxmox/casa/access/users"
```

O firewall muda por `proxmox firewall rule`, `group`, `alias`, `ipset` e `options`. Em
`rule set`, `rule move` e `rule remove`, envie em `expect` o `digest` da leitura: a
operação é recusada quando a lista já é outra. Quando o plano traz `needsAllowLockout`,
a execução pede `allow-lockout` em `true`, e `managementCommand` mostra a regra que
falta. O plano de aceitar a porta 443 numa máquina e o de ligar o firewall do datacenter:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","firewall","rule","add"],"options":{"connection":"casa","guest":"100","direction":"in","action":"ACCEPT","proto":"tcp","dport":"443"}}' "$SV/api/v1/operations"
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","firewall","options","set"],"options":{"connection":"casa","enable":true}}' "$SV/api/v1/operations"
```

As opções do datacenter mudam por `proxmox cluster options set`, e a alta disponibilidade,
por `proxmox ha resource` e `proxmox ha group`. Um texto vazio volta uma opção ao padrão.
O plano de vigiar a VM 100 e o de migrá-la para o `pve2`:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","ha","resource","add"],"args":["100"],"options":{"connection":"casa","group":"principal"}}' "$SV/api/v1/operations"
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","ha","resource","migrate"],"args":["100"],"options":{"connection":"casa","target":"pve2"}}' "$SV/api/v1/operations"
```

`proxmox cluster create` pede `confirm-name` na execução, e `proxmox cluster node remove`,
`confirm-node`. Com uma conexão por token, o plano traz em `command` o `pvecm` para rodar
no nó, e a execução termina em `failed`. `proxmox cluster join` só tem plano: a execução
sempre termina em `failed`, com o `pvecm add`. Um campo `password` é recusado com
`400 unknown_option`.

Os discos mudam por `proxmox disk init`, `disk wipe`, `disk pool create` e `disk pool remove`.
Primeiro leia o disco e envie o número de série em `expect-serial` já no pedido do plano,
porque a execução só aceita as mesmas opções. `device` e `expect-serial` aceitam um texto ou
uma lista, na mesma ordem. O plano de um espelho, o de um diretório e o de uma GPT:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","disk","pool","create"],"args":["tank"],"options":{"connection":"casa","node":"pve1","kind":"zfs","device":["/dev/sdb","/dev/sdc"],"raid":"mirror","expect-serial":["WD-WCC7K1111111","WD-WCC7K2222222"]}}' "$SV/api/v1/operations"
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","disk","pool","create"],"args":["backups"],"options":{"connection":"casa","node":"pve1","kind":"directory","device":"/dev/nvme0n1","filesystem":"xfs","expect-serial":"S7DNNJ0W900001"}}' "$SV/api/v1/operations"
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","disk","init"],"args":["/dev/sdb"],"options":{"connection":"casa","node":"pve1","expect-serial":"WD-WCC7K1111111"}}' "$SV/api/v1/operations"
```

Remover um pool pede `confirm-name` com o nome, e limpar um disco, `confirm` com o caminho:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","disk","pool","remove"],"args":["tank"],"options":{"connection":"casa","node":"pve1","kind":"zfs","cleanup-config":true,"cleanup-disks":true,"confirm-name":"tank"}}' "$SV/api/v1/operations"
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","disk","wipe"],"args":["/dev/sdd"],"options":{"connection":"casa","node":"pve1","confirm":"/dev/sdd"}}' "$SV/api/v1/operations"
```

Um `expect-serial` vazio, `null` ou `false` recebe 400: deixe o campo de fora quando o disco não
informa a série. Uma recusa, como disco em uso ou série diferente, termina a operação em
`failed`, com o motivo em `result.error`. Por token, o plano da limpeza traz o motivo em
`refusal`, e a execução termina em `failed`.

Um nó muda por nove operações: `proxmox node service start`, `stop`, `restart` e `reload`,
`node update refresh`, `node dns set`, `node time set`, `node power reboot` e `node power
shutdown`. `server` aceita um texto ou uma lista, e a lista troca a atual inteira. O plano de um
reinício de serviço, da lista de pacotes, do DNS e do fuso:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","node","service","restart"],"args":["postfix"],"options":{"connection":"casa","node":"pve1"}}' "$SV/api/v1/operations"
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","node","update","refresh"],"args":["pve1"],"options":{"connection":"casa"}}' "$SV/api/v1/operations"
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","node","dns","set"],"args":["pve1"],"options":{"connection":"casa","server":["1.1.1.1","9.9.9.9"],"search":"casa.lan"}}' "$SV/api/v1/operations"
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","node","time","set"],"args":["pve1"],"options":{"connection":"casa","timezone":"America/Sao_Paulo"}}' "$SV/api/v1/operations"
```

A energia usa `confirm-name` com o nome do nó. Envie-o já no pedido do plano, porque a execução
só aceita as mesmas opções:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","node","power","reboot"],"args":["pve1"],"options":{"connection":"casa","confirm-name":"pve1"}}' "$SV/api/v1/operations"
```

O plano traz as máquinas ligadas em `guests`, o que acontece com elas em `fate`, os votos em
`quorum` e, em `throughNode`, se a conexão passa pelo nó. Sem `confirm-name`, a execução termina
em `failed`. Também terminam assim a perda do quórum sem `allow-quorum-loss`, reiniciar ou
recarregar um serviço essencial sem `allow-essential` e parar um essencial, com qualquer opção.
O motivo vem em `refusal`, no plano, ou em `result.error`. O Proxmox não cria tarefa para a
energia, então o resultado só diz que o pedido foi enviado.

Pools, etiquetas, ações em grupo e ações de nó inteiro entram por quinze operações em
`POST /api/v1/operations`: `proxmox pool create`, `pool set`, `pool add`, `pool drop`,
`pool remove`, `tag add`, `tag remove`, `bulk start`, `bulk shutdown`, `bulk stop`,
`bulk reboot`, `bulk suspend`, `node guests start`, `node guests stop` e `node guests migrate`.
Listas (`vmid`, `storage`, `tag`) vão como array. `pool remove`, `node guests stop` e
`node guests migrate` exigem `confirm-name`; `bulk shutdown`, `stop`, `reboot` e `suspend`
exigem `confirm-count` com o total exato de `targets` do plano.

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","pool","create"],"args":["producao"],"options":{"connection":"casa","comment":"Clientes"}}' "$SV/api/v1/operations"
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","tag","add"],"args":["web"],"options":{"connection":"casa","pool":"producao"}}' "$SV/api/v1/operations"
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","bulk","shutdown"],"options":{"connection":"casa","tag":["web"],"confirm-count":"2"}}' "$SV/api/v1/operations"
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","node","guests","migrate"],"args":["pve1"],"options":{"connection":"casa","target":"pve2","confirm-name":"pve1"}}' "$SV/api/v1/operations"
```

Em `proxmox bulk` e `proxmox tag`, o plano e a execução tratam exatamente das mesmas máquinas:
na confirmação (`plan_id`), o serviço confere a seleção de novo e recusa com HTTP `409`
(`plan_mismatch`, trazendo `planned` e `now` em `details`) se alguma máquina entrou ou saiu
desde o plano, mesmo quando a contagem total coincide. Os eventos de progresso de `bulk` trazem
o andamento por máquina (`guest <vmid> (<nó>): running`, `ok` ou `failed - <motivo>`).

O plano de baixar um template do catálogo:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","image","download"],"options":{"connection":"casa","node":"pve1","storage":"local","template":"debian-13-standard_13.0-1_amd64.tar.zst"}}' "$SV/api/v1/operations"
```

O plano de criar um modelo a partir de uma imagem de disco, o de remover um arquivo de cloud-init e o de apontar uma VM para outro:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","image","template"],"args":["local:import/debian-13-genericcloud-amd64.qcow2"],"options":{"connection":"casa","name":"debian-13","storage":"local-lvm","vmid":"9000","disk-size":"20"}}' "$SV/api/v1/operations"
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","snippet","remove"],"args":["local:snippets/antigo.yaml"],"options":{"connection":"casa"}}' "$SV/api/v1/operations"
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","guest","cloudinit","set"],"args":["110"],"options":{"connection":"casa","custom-user":"local:snippets/base-user.yaml"}}' "$SV/api/v1/operations"
```

Um arquivo em uso só é removido com `"force":true`. `proxmox image upload` e `proxmox snippet write` recebem 400 nesta rota, com o endereço da rota certa: o envio e a gravação levam conteúdo e têm rotas próprias.

Para enviar uma imagem, confira o plano com `dry_run` e o tamanho em `size`, e depois mande o arquivo no corpo:

```bash
ISO=~/Downloads/debian-13.iso
curl -s -H "Authorization: Bearer $SV_KEY" -X POST "$SV/api/v1/proxmox/casa/images/upload?node=pve1&storage=local&filename=debian-13.iso&dry_run=true&size=$(stat -c %s "$ISO")"
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/octet-stream" -T "$ISO" -X POST "$SV/api/v1/proxmox/casa/images/upload?node=pve1&storage=local&filename=debian-13.iso"
```

O serviço repassa o corpo ao Proxmox enquanto ele chega, sem guardar o arquivo. O envio conta como uma operação: enquanto ele roda, as outras recebem `409 locked`, e o andamento sai nos eventos da operação, em `sentBytes`, `totalBytes` e `percent`. Fechar a conexão antes do último byte ou chamar `DELETE /api/v1/operations/{id}` cancela. A resposta 201 sai no fim: leia o `status` da operação, que pode ser `succeeded`, `failed` ou `cancelled`. Um envio pode durar até 6 horas.

| Resposta do envio | Causa |
| --- | --- |
| `400 invalid_argument` | campo inválido, ou `size` sem `dry_run` |
| `409 conflict` | já existe um arquivo com esse nome; envie `overwrite=true` para trocar |
| `409 locked` | outra operação está rodando |
| `411 length_required` | falta o `Content-Length` |
| `415` | o corpo não é `application/octet-stream` |

O plano de um backup da mesma VM no armazenamento `local`:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","backup","create"],"args":["100"],"options":{"connection":"casa","storage":"local"}}' "$SV/api/v1/operations"
```

O plano de um agendamento de segunda a sexta, às 2h, que guarda 7 dias:

```bash
curl -s -H "Authorization: Bearer $SV_KEY" -H "Content-Type: application/json" -d '{"command":["proxmox","backup","job","create"],"options":{"connection":"casa","schedule":"mon..fri 02:00","storage":"local","vmid":"100,200","keep-daily":"7"}}' "$SV/api/v1/operations"
```

A senha de `user create` vai em `stdin_secret`, só com sessão, direto para a
entrada padrão do command. O serviço nunca grava essa senha.

As mudanças da credencial única e de Máquinas também passam por `POST /api/v1/operations`, com o command no corpo: `tailscale credential remove`, `tailscale network prepare`, `tailscale enroll`, `tailscale device approve|expiry|remove` e os `machines` de adicionar, editar, remover, importar, confirmar a identidade, ler o estado, instalar e tirar chaves, instalar o Tailscale, atualizar pacotes (`machines update`), reiniciar (`machines reboot`), instalar o SetupVibe remote (`machines remote-init`) e levar ao inventário do Ansible (`machines ansible-inventory`). `tailscale credential connect` e `tailscale key create` são recusados como operação, porque o valor passaria pela requisição, e `machines keys create`, `machines ssh` e `machines run` também, porque rodam num terminal. `machines trust` pela API exige `--fingerprint`, `machines reboot` exige `--confirm-name` com todos os nomes e segue a proteção do Swarm, e `machines remote-init` aceita em `--ssh-key` apenas o caminho de um arquivo `.pub` desta máquina. Nenhuma operação de `machines` aceita `--password-stdin`, `--sudo-stdin` ou `sudo_secret`: `sudo_secret` é a senha desta máquina e é recusado nessas operações.

### Tempo real

Quatro tópicos saem ao vivo: `stats` (uma leitura a cada 2 segundos),
`docker` (a cada ciclo do coletor, com o acesso ao Docker ligado),
`operations` (cada evento de uma operação) e `overview` (o resumo dos
módulos). Você assina por SSE:

```bash
curl -sN -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/events?topics=stats"
```

```text
retry: 5000

event: stats
data: {"topic":"stats","channel":"stats","at":"2026-12-07T19:11:56.471Z","data":{"cpu":20,"per_core":[38,21,18,15,15,23,11,21],…}}
```

Ou pelo WebSocket `/api/v1/live`, enviando
`{"type":"subscribe","topics":["stats"]}` depois de conectar. Cada mensagem
traz `topic`, `at` e `data`. O serviço atende até 32 clientes ao vivo e confere
a credencial de cada um a cada 5 segundos: uma sessão encerrada ou uma chave
revogada fecha a conexão.

Para logs de containers e serviços do Swarm, a API oferece duas rotas dedicadas
(exigindo sessão ou chave de API e o acesso ao Docker ligado):
`GET /api/v1/docker/logs?kind=container|service&ref=<id>&tail=<n>&since=<duração>&timestamps=true`
para ler as últimas linhas (até 5000) e `GET /api/v1/docker/logs/stream` com os
mesmos parâmetros para receber o fluxo ao vivo por SSE (eventos `line` e `end`).
Na web, a ação **Logs** em containers e serviços abre `/docker/logs/:kind/:ref`,
e a lista de serviços oferece **Escalar**, **Reiniciar** e **Remover** pelo mesmo
diálogo de operação (`POST /api/v1/operations`), recusando escalar serviço global
e recusando remover sozinho um serviço que pertence a uma stack.

Para stacks do Swarm, a coleção **Stacks** (`/docker/stacks`) lista stacks em
execução e paradas registradas na tabela `managed_stacks` do `service.db`,
sempre mostrando o arquivo fonte vinculado (ou `sem arquivo fonte`, em modo
somente leitura). A tela **Selecionar stacks do servidor**
(`/docker/stacks/sources`, ou `/docker/stacks/:name/source/select` com a stack
escolhida, ou `f` na TUI) mostra os candidatos encontrados em
`docker.stackSearchPaths` ordenados pela semelhança com os serviços em execução
e grava a adoção ou liberação em `managed_stacks` via `POST /api/v1/operations`
(`adopt stack` e `release stack`). O detalhe (`/docker/stacks/:name`) traz as
abas **Serviços** (com link para logs ao vivo), **Mapa**
(`/docker/stacks/:name/map`, ou `m` na TUI, mostrando serviços, redes, volumes,
segredos, configs, portas e diferenças arquivo × Swarm) e **Arquivo fonte**
(`/docker/stacks/:name/source`), com caminho, SHA-256 curto e aviso quando o
arquivo mudou desde o último deploy. O editor (`/docker/stacks/new` e
`/docker/stacks/:name/edit`)
edita o próprio arquivo fonte no lugar, valida com `docker stack config` na
pasta dele (resolvendo caminhos relativos, até 512 KiB, CLI `docker` 25+),
envia `baseSha256` para bloquear conflitos (`409`, oferecendo **Recarregar o
arquivo** e **Copiar o meu texto**) e arquiva até 10 versões anteriores em
`~/.setupvibe/stacks/<nome>/versions/` (`0700`/`0600`). Deploy (`--prune`
opcional) e remoção (exigindo digitar o nome da stack; arquivos fonte adotados
nunca são apagados) passam por `POST /api/v1/operations`.

Exemplo de leitura somente leitura de `redis` (em pasta de dados isolada com `SETUPVIBE_HOME` temporário):

```text
$ setupvibe linux docker stack candidates redis
STACK  STATE      SCORE  COMMON  PATH
redis  unmanaged  175    redis   /home/luizeof/stacks-internos/redis/redis.yaml

$ setupvibe linux docker stack graph redis
Stack redis (no source file)
KIND     LABEL                 REPLICAS  STATUS    IMAGE
network  network_swarm_public  -         external  -
port     6379:6379/tcp         -         local     -
service  redis                 1/1       ok        redis:7
volume   data                  -         local     -
```

### Estatísticas de 7 dias

A cada minuto, o coletor grava em `service.db` uma amostra de CPU, carga,
memória, swap, uso de cada disco real e tráfego de cada interface de rede. Com
o acesso ao Docker ligado, grava também o estado do Docker e o uso de CPU e
memória de cada container. A cada 10 minutos, mede o tamanho dos volumes, das
imagens e do cache do Docker e das pastas da chave `service.directories`. O
que passa de 7 dias é apagado sozinho.

`GET /api/v1/stats/history` lê uma métrica: `cpu`, `load1`, `load5`, `load15`,
`mem_used`, `swap_used`, ou uma por item com `:<item>`, como `disk_used:/`,
`net_rx:ens18`, `net_tx:ens18`, `container_cpu:<nome>` e
`container_mem:<nome>`. Aceita `period` (`24h`, `48h`, `72h` ou `7d`) ou
`from` e `to` (ISO 8601 ou milissegundos), e `step` agrupa os pontos em
segundos, no mínimo 60. `GET /api/v1/stats/forecast` calcula a projeção das
próximas 48 h sobre o histórico do SQLite usando regressão linear robusta com
sazonalidade diária, faixa de incerteza e, em discos com crescimento, a data
estimada em que o volume enche; abaixo de 6 h de dados devolve
`insufficient_data` sem inventar números. `GET /api/v1/stats/items` lista as
montagens, interfaces e containers Docker pelo nome já registrados. Na web, a
página Sistema organiza essas visões em submenus na barra lateral (`/machine`,
`/machine/cpu`, `/machine/memory`, `/machine/storage`, `/machine/network`,
`/machine/containers` e `/machine/processes`), com seletor de período (24 h,
48 h, 72 h e Semana), projeção tracejada após "Agora", atualização ao vivo pelo
WebSocket `stats` e pontos de dados marcados por amostra exibida (sólidos no
histórico e vazados na projeção, com linha guia vertical e tooltip por mouse ou
teclado). Na TUI, cada item
mostra o último valor, mínimo e máximo do período com marcadores `•` e `◦`.

```bash
curl -s -H "Authorization: Bearer $SV_KEY" "$SV/api/v1/stats/history?metric=cpu&step=60"
```

```text
{"ok":true,"data":{"metric":"cpu","step":60,"from":"2026-12-07T18:11:51.000Z","to":"2026-12-07T19:11:51.000Z","points":[{"at":"2026-12-07T19:09:51.000Z","avg":23,"min":23,"max":23},{"at":"2026-12-07T19:10:51.000Z","avg":23,"min":23,"max":23}]}}
```

Para medir pastas, grave a lista com caminhos absolutos separados por vírgula:

```bash
setupvibe linux config set service.directories /srv/app,/var/backups
```

## MCP por HTTP

Com o MCP por HTTP, um agente em outra máquina usa as mesmas tools do
[MCP por stdio](08-agentes-e-mcp.md), mais as de estatística e de Docker, sem
SSH. O endereço é `POST /mcp/<hash>` na porta do serviço.

### Gerar, ver e revogar a URL

```bash
setupvibe linux service mcp-url --rotate
```

```text
MCP over HTTP

http://<endereço>:7373/mcp/<hash>

This URL is shown only now and gives control of this machine: keep it like a password. Configure it in the MCP client as an HTTP server.

Revoke it with: setupvibe linux service mcp-url --revoke
```

O hash tem 32 bytes aleatórios e é a única credencial: o serviço guarda só o
SHA-256 dele. Sem option, `mcp-url` mostra o estado sem o hash:

```bash
setupvibe linux service mcp-url
```

```text
MCP over HTTP

  MCP over HTTP  on
  Prefix         <prefixo>
  Generated      2026-12-07T19:11:43.456Z
  Last used      never
```

Girar com `--rotate` de novo derruba a URL anterior na hora. `--revoke`
desliga o MCP por HTTP; todo endereço `/mcp/` responde 404 até você gerar
outro:

```bash
setupvibe linux service mcp-url --revoke
```

```text
✓ MCP URL revoked; the MCP over HTTP is off.
```

A URL usa o endereço das chaves do serviço. Gerada na web, ela usa o endereço
que o navegador abriu.

### Configurar o cliente

No cliente MCP, cadastre a URL como servidor HTTP:

```json
{ "mcpServers": { "setupvibe-http": { "type": "http", "url": "http://<endereço>:7373/mcp/<hash>" } } }
```

Para conferir o que a conexão oferece sem subir nada, liste as tools do MCP
por HTTP:

```bash
setupvibe linux mcp --list --http
```

Na edição Linux, a conexão tem 126 tools com o acesso ao Docker ligado: 120 da
edição, entre elas as cinquenta e quatro do Proxmox, as duas do Ansible, as duas da rede Tailscale e as duas de Máquinas, e `stats_live`, `stats_history`,
`stats_forecast`, `stats_items`, `disks` e `directories`.
As tools do Proxmox são `proxmox_connections`, `proxmox_nodes`,
`proxmox_guests`, `proxmox_guest`, `proxmox_storage`,
`proxmox_connection_add`, `proxmox_connection_edit`, `proxmox_connection_test`,
`proxmox_connection_remove`, `proxmox_guest_action`, `proxmox_snapshots`,
`proxmox_snapshot_action`, `proxmox_guest_clone`, `proxmox_guest_remove`,
`proxmox_backups`, `proxmox_backup_action`, `proxmox_backup_restore`,
`proxmox_backup_jobs`, `proxmox_backup_uncovered`, `proxmox_backup_job_action`,
`proxmox_backup_update`, `proxmox_guest_migrate`, `proxmox_images`,
`proxmox_bridges`, `proxmox_guest_create`, `proxmox_guest_config`,
`proxmox_image_catalog`, `proxmox_image_manage`, `proxmox_guest_disk`,
`proxmox_guest_media`, `proxmox_guest_boot`, `proxmox_guest_cloudinit`,
`proxmox_guest_cloudinit_action`, `proxmox_guest_nic`, `proxmox_console`,
`proxmox_network`, `proxmox_network_action`, `proxmox_storage_config`,
`proxmox_storage_action`, `proxmox_access`, `proxmox_access_action`,
`proxmox_firewall`, `proxmox_firewall_action`, `proxmox_cluster`,
`proxmox_cluster_action`, `proxmox_files`, `proxmox_files_action`,
`proxmox_disks`, `proxmox_disks_action`, `proxmox_node`,
`proxmox_node_action`, `proxmox_metrics`, `proxmox_groups` e `proxmox_groups_action`. O segredo de um token e a senha de um usuário ou de um armazenamento nunca passam por elas, e `proxmox_console` só entrega o endereço e o
command: a sessão é aberta por uma pessoa.
As do Ansible são `ansible_projects`, que lê, e `ansible_action`, que muda. Nenhuma recebe
ou mostra o valor de um segredo ou uma chave. A primeira também lê roles e coleções (`galaxy`), módulos
(`modules` e `module`) e modelos (`templates` e `template`). A segunda instala, atualiza e remove (`galaxy`),
confere e corrige (`lint`) e grava um playbook a partir de um modelo (`template`), com `dry_run: true` por
padrão e `confirm: true` para executar. `lint run` só lê e não pede confirmação. O agente envia em `expect` o
`digest` do plano que você leu, e a tool recusa se algo mudou desde então.
Com o acesso ao Docker desligado, saem as 31 tools de Docker e ficam 90. As 31
tools de Docker são as 6 leituras
(`docker_info`, `docker_containers`, `docker_services`, `docker_networks`,
`docker_volumes` e `docker_images`), `docker_logs` (até 1000 linhas, com `since`),
as 10 ações (`docker_container_start`, `docker_container_stop`,
`docker_container_restart`, `docker_container_remove`, `docker_service_scale`,
`docker_service_restart`, `docker_service_remove`, `docker_image_remove`,
`docker_volume_remove` e `docker_network_remove`) e as 9 tools de stacks do Swarm
(`docker_stacks`, `docker_stack_show`, `docker_stack_candidates`,
`docker_stack_adopt`, `docker_stack_release`, `docker_stack_graph`,
`docker_stack_save`, `docker_stack_deploy` e `docker_stack_remove`), as 2 do
Swarm (`docker_swarm`, que lê, e `docker_swarm_action`, que muda) e as 3 do
histórico de logs (`docker_log_history_sources`, `docker_log_history_read` e
`docker_log_history_enable`), todas as ações com `dry_run: true` por padrão e
`confirm: true` para executar (`docker_stack_save` grava quando `dry_run: false`,
exigindo `base_sha256` em stacks geridas). O MCP nunca mostra o token de entrada
nem o valor de um segredo. Esvaziar, pausar, promover, rebaixar e remover nós,
trocar o token, criar e remover segredos e remover configs ficam com uma
pessoa, no CLI, na TUI ou na web. Desligar e apagar o histórico também. Com o acesso ao Docker desligado, nenhuma tool de Docker
aparece por HTTP.

### Diferença para o MCP por stdio

| | MCP por stdio | MCP por HTTP |
| --- | --- | --- |
| Como começa | o cliente roda `setupvibe <edição> mcp` | o cliente chama a URL do serviço |
| Onde o agente roda | na mesma máquina, ou por SSH | em qualquer máquina que alcance o serviço |
| Credencial | a conta que roda o processo | o hash da URL |
| Tools | as da edição | as da edição, mais estatísticas e, com o acesso ligado, Docker |
| Escritas | dry run por padrão, como no CLI | as mesmas regras, uma operação por vez com as da API |

O MCP por HTTP aceita só `POST`; outros métodos recebem 405. Um hash errado,
revogado ou ausente recebe 404, e cinco erros do mesmo IP em 15 minutos levam
a 429. Um `Origin` de outro host recebe 403, para uma página web não usar uma
URL vazada pelo navegador.

## Segurança

O serviço não tem TLS próprio. A sessão, o PIN, a chave e o hash vão em texto
pela rede se você abrir o serviço por HTTP numa rede que não controla.

- **Use o Tailscale.** O endereço marcado `Tailscale` em `service url` já vai
  cifrado pela tailnet. É o caminho recomendado para uma VPS.
- **Ou use um proxy com HTTPS** na frente do serviço. Atrás de um proxy local,
  o serviço lê `X-Forwarded-Host` e `X-Forwarded-Proto` para montar a URL do
  MCP.
- **Ou deixe só local** com `setupvibe linux config set service.host 127.0.0.1`
  e acesse por um túnel SSH.

O que cada permissão libera:

| Permissão | Ligada | Desligada |
| --- | --- | --- |
| API | a chave `svk_` lê os dados e pede operações em `/api/v1` | só a sessão do navegador usa a API; a chave recebe `403 api_disabled` |
| Docker | o serviço abre o socket do Docker para ler e mudar containers, coletar estatísticas do Docker e atender as tools de Docker do MCP | nada abre o socket; o módulo Docker fica desabilitado e as rotas recebem `docker_disabled` |

Quem tem a chave da API ou a URL do MCP pode pedir operações que mudam a
máquina. Guarde as duas como senha e revogue na hora em que vazarem.

Onde ficam os arquivos, todos com modo 0600 numa pasta 0700:

| Arquivo | Conteúdo |
| --- | --- |
| `~/.setupvibe/service.db` | conta, sessões, permissões, chave e URL do MCP só como resumo SHA-256, estatísticas de 7 dias e operações |
| `~/.setupvibe/service.lock` | o PID do serviço em execução |
| `~/.setupvibe/logs/service.log` | uma linha JSON por evento; gira aos 10 MiB e guarda 3 arquivos |

Na edição Server, a pasta é a de root. Com a unit instalada, o mesmo log sai
também no journald da unit `setupvibe.service`. O log nunca grava PIN, chave,
hash, senha de sudo nem os argumentos das tools; o caminho do MCP aparece como
`/mcp/***`.

O serviço nunca apaga o banco. Para zerar o histórico, pare o serviço e apague
`service.db` à mão. A conta, as chaves e a URL do MCP vão junto.

## Problemas comuns

| Sintoma | Causa | O que fazer |
| --- | --- | --- |
| `service run` sai com 30 `LOCKED` | outro serviço segura `service.lock` | pare o outro processo ou a unit; a mensagem traz o PID |
| `service run` sai com 5 `NETWORK_OR_API` | a porta está ocupada ou o endereço não existe na máquina | escolha outra porta com `--port` ou `service.port` |
| `service run` sai com 3 `CONFIG` | chave `service.*` inválida ou `service.db` mais novo que o binário | corrija a chave ou atualize o binário |
| `service install` sai com 13 `SUDO_PASSWORD` | o sudo pede senha sem terminal | rode num terminal interativo ou como root |
| não lembro o código da primeira execução | o código só aparece no terminal | rode `service status` e copie a linha `Account` |
| esqueci o PIN | o PIN não é recuperável | rode `service reset-pin` no terminal da máquina |
| a entrada responde 423 `login_locked` | vinte PINs errados em uma hora | espere 15 minutos ou rode `service reset-pin` |
| `curl` com a chave recebe `403 api_disabled` | a API está desligada | `service settings --api on` |
| o módulo Docker aparece desabilitado | o acesso ao Docker está desligado | `service settings --docker on`; confira `Docker socket` |
| `Docker socket` não abre | o usuário do serviço não está no grupo `docker` | `sudo usermod -aG docker <usuário>` e reinicie o serviço |
| um servidor Proxmox mostra que o certificado não foi aceito | o Proxmox usa um certificado próprio | instale um certificado válido ou remova e adicione o servidor aceitando sem verificar |
| um servidor Proxmox recusa o token | o token foi apagado, trocado ou não tem permissão | confira o token e as permissões no Proxmox; se o segredo mudou, remova e adicione o servidor |
| o Proxmox local pede permissão | a conta do serviço não executa o `pvesh` como root | crie a regra de sudo do `pvesh` ou conecte por token |
| o Proxmox recusa um snapshot com `snapshot feature is not available` | o armazenamento de um disco não aceita snapshots | use **Mover**, na página da máquina, para levar o disco a LVM-thin, ZFS ou `qcow2` |
| um clone termina com aviso de tempo esgotado | a cópia passou de 600 segundos e continua no Proxmox | acompanhe a tarefa pelo UPID e não repita o clone |
| o formulário diz que o nó não tem ISO, template ou bridge | não há nada disso nele, ou o token não tem `Datastore.Audit` ou, para as bridges a partir do Proxmox VE 8, `SDN.Use` | baixe a imagem na seção **Imagens**, crie a bridge na seção **Rede** e confira os privilégios |
| criar ou editar uma máquina, ou mudar discos e placas, falha por falta de permissão | o token não tem os privilégios da ação | dê ao token os papéis `PVEAuditor`, `PVEVMAdmin`, `PVEDatastoreUser` e, a partir do Proxmox VE 8, `PVESDNUser`, ou os privilégios da página de conceito |
| baixar ou apagar uma imagem falha por falta de permissão | o token não tem os privilégios do armazenamento ou, por endereço, `Sys.AccessNetwork` no nó | dê o papel `PVEDatastoreAdmin` e, para baixar por endereço, um papel próprio com `Sys.AccessNetwork` |
| o catálogo de templates aparece vazio | o nó nunca carregou a lista | rode `pveam update` no nó, como root, e leia de novo |
| um disco novo ou removido não muda na página da máquina | ela estava ligada, e a mudança ficou pendente | reinicie a máquina e abra a página de novo |
| uma máquina perde a rede depois de editar a placa | a bridge, a VLAN ou o endereço novo não é o da sua rede | edite a placa de novo com os valores antigos |
| **Enviar** termina em cancelado | a aba foi fechada ou recarregada antes do último byte | envie de novo e deixe a aba aberta até o fim |
| **Enviar** diz que o arquivo já existe | o armazenamento tem um arquivo com esse nome | ligue **Substituir o arquivo que existe** ou mude o nome |
| **Criar modelo** para no meio | a VM foi criada, e um passo seguinte falhou | rode o comando que a janela mostra; não repita a criação |
| **Arquivos de cloud-init** aparece vazia, mas os arquivos existem | o token não tem `Datastore.Allocate` no armazenamento | dê ao token o papel `PVEDatastoreAdmin` |
| **Novo pool** não mostra um disco | ele tem dados, um dono ou é do sistema | abra o disco para ver o uso; restos de um uso antigo saem com **Limpar**, numa conexão local |
| **Limpar** mostra só um comando | a conexão usa um token, e o Proxmox o recusa | rode o comando no nó, com uma conexão criada com `--local` |
| **Remover** é recusado num pool | uma máquina tem disco nele, mesmo desligada ou num snapshot, ou o token não vê tudo | mova os discos, apague os snapshots ou dê `Datastore.Audit` e `VM.Audit` ao token |
| os discos vêm sem saúde e sem desgaste | um deles demora a responder ao SMART | abra um disco por vez para achar o que demora |
| criar um pool falha por falta de permissão | o token não tem `Sys.Modify` em `/` ou `Datastore.Allocate` em `/storage` | dê os privilégios da página de conceito [Proxmox](../conceitos/proxmox.md#privilégios-para-os-discos) |
| **Parar** fica desligado num serviço do nó | ele é essencial: a conexão ou o cluster depende dele | pare pelo shell do nó, se for mesmo preciso |
| **Atualizar lista** falha e cita o repositório enterprise | ele está ligado sem assinatura | no Proxmox, em **Updates**, **Repositories** do nó, desative-o e adicione o **No-Subscription** |
| **Reiniciar nó** pede **Continuar sem quórum** | outro nó está fora, e faltariam votos | ligue antes os nós que estão fora |
| a página do nó mostra **Conexão perdida** | o nó reiniciou ou desligou, e a conexão passa por ele | espere alguns minutos; se ele foi desligado, ligue-o no local |
| uma aba do nó diz que o token não tem permissão | falta um privilégio em `/nodes/<nó>`, como `Sys.Syslog` para os registros | dê os privilégios da página de conceito [Proxmox](../conceitos/proxmox.md#privilégios-para-o-nó) |
| um gráfico diz **Sem dado neste período** | a máquina ficou desligada, ou o nó, fora do ar, em todo o período | escolha um período maior |
| um armazenamento diz **histórico insuficiente** | há menos de uma semana de leituras dele | espere completar uma semana |
| um gráfico diz que o token não tem permissão | falta `Sys.Audit`, `VM.Audit` ou `Datastore.Audit` no caminho que a tela mostra | dê o privilégio da página de conceito [Proxmox](../conceitos/proxmox.md#privilégios-para-o-histórico) |
| um arquivo de cloud-init não mostra o conteúdo | a conexão usa um token, e a API do Proxmox não o entrega | leia o arquivo no nó ou use uma conexão local |
| **Trocar mídia** não mostra uma ISO que existe | ela está em outro nó, e a VM usa só as do nó dela | baixe a imagem no nó da VM, na seção **Imagens** |
| uma VM volta ao instalador a cada início | a ISO continua no CD, que vem antes do disco | use **Trocar mídia** com **Sem mídia** ou ponha o disco em primeiro em **Ordem de boot** |
| uma VM recusa a chave gravada em **Cloud-init** | ela não tem a unidade, a imagem não foi refeita ou a VM não reiniciou | use **Adicionar unidade** ou **Regenerar imagem** e reinicie a VM |
| a unidade de cloud-init não aparece ou não sai da VM | a VM estava ligada, e a mudança ficou pendente | desligue, ligue e abra a página de novo |
| mudar o cloud-init falha por falta de permissão | o token não tem `VM.Config.Cloudinit` ou, para a unidade, `VM.Config.CDROM` | dê ao token os papéis `PVEVMUser` e `PVEAuditor` |
| **Mover** aparece desabilitado num container | ele está ligado | desligue o container e abra a página de novo |
| **Abrir console** aparece desabilitado | a máquina está desligada ou é um modelo | ligue a máquina; de um modelo, crie um clone |
| **Abrir console** não aparece numa conexão local | o Proxmox não informou o IP do nó | abra a interface do Proxmox pelo endereço que você já usa |
| uma VM não tem console de texto | falta a porta serial | rode no nó o comando que o bloco **Console** mostra, ponha `console=ttyS0` nos parâmetros do kernel, desligue e ligue a VM |
| o command do console é recusado com um token | o Proxmox é anterior à versão que aceita a sessão por token, ou falta `VM.Console` ou `Sys.Console` | atualize o nó ou use **Abrir console**; se for permissão, dê o privilégio ao token |
| `POST /api/v1/operations` responde `400 not_in_catalog` a um console | o command precisa de um terminal | leia `console` na máquina ou no nó e rode o command num terminal |
| a rede do nó não mudou depois de salvar uma interface | a mudança está pendente | confira a diferença na seção **Rede** e use **Aplicar** |
| **Aplicar** falha com `you need ifupdown2` | o nó não tem o pacote que recarrega a rede | instale `ifupdown2` no nó e aplique de novo, ou reinicie o nó |
| a seção **Rede** não mostra as bridges | o token não tem `SDN.Use` nem `SDN.Audit`, e o Proxmox não avisa | dê `PVEAuditor` ou `PVESDNUser` em `/sdn/zones/localnetwork` |
| a seção **Rede** diz que não sabe se há pendências | a conexão é local e o nó é outro do cluster | cadastre uma conexão por token ou rode o SetupVibe naquele nó |
| criar, editar ou aplicar a rede falha por falta de permissão | o token não tem `Sys.Modify` no nó | dê em `/nodes/<nó>` um papel com `Sys.Audit` e `Sys.Modify` |
| um armazenamento aparece como inativo | o nó não alcança o servidor, ou o grupo de volumes ou o pool não existe nele | confira com `pvesm status` no nó, ou limite o armazenamento aos nós que o têm |
| criar um Proxmox Backup Server falha numa conexão local | o `pvesh` só recebe a senha como argumento, visível para outros usuários do nó | cadastre uma conexão por token |
| **Remover** é recusado num armazenamento | há discos de máquinas nele, mesmo desligadas | mova ou remova os discos e tente de novo |
| criar, editar ou remover um armazenamento falha por falta de permissão | o token não tem `Datastore.Allocate` em `/storage` | dê o papel `PVEDatastoreAdmin` em `/storage`; em `/storage/<nome>` não basta |
| `403 session_required` ao criar um armazenamento pela API | a chave da API não envia senha | crie pela interface web ou pelo terminal |
| `POST /api/v1/operations` recusa um `pbs` ou um `cifs` | as operações ficam gravadas e não recebem senha | use `POST /api/v1/proxmox/:connection/storages` |
| `403 session_required` ao criar um token ou um usuário com senha | a chave da API não cria token nem envia senha | entre no painel, ou use o terminal |
| `POST /api/v1/operations` recusa `proxmox access token create` | as operações ficam gravadas, e o segredo também ficaria | use `POST /api/v1/proxmox/:connection/access/tokens`, com a sessão |
| o segredo de um token sumiu da tela | ele aparece uma única vez | remova o token e crie outro |
| um token novo não pode nada | falta o papel no token ou no usuário dele | dê o papel aos dois e confira em **Permissões efetivas** |
| **Remover** fica desligado num usuário ou token | é o da própria conexão, ou o `root@pam` | use outra conexão, ou a interface do Proxmox |
| a lista de acesso pode estar incompleta | o token não tem `Sys.Audit` em `/access` | dê a ele um papel com esse privilégio em `/access` |
| um papel não pode ser removido | alguém o tem em um caminho, ou ele é do Proxmox | tire as permissões mostradas em **Onde é usado** |
| o plano do firewall diz que a mudança pode fechar a porta 8006 | nenhuma regra aceita com certeza o SetupVibe | use **Criar a regra de gerência** e refaça a mudança |
| uma regra do firewall não vale | o datacenter ou a máquina está com o firewall desligado, a placa não tem a opção ou outra regra casa antes | leia os avisos no topo da seção **Firewall** |
| a lista de regras mudou depois da leitura | outra pessoa mudou o firewall | feche para ler de novo e refaça a mudança; na API, envie o `digest` novo |
| um grupo, alias ou conjunto não pode ser removido | uma regra ainda o usa, ou um nó não foi lido | tire dos lugares mostrados, ou espere o nó voltar |
| o servidor parou de responder depois de mudar o firewall | a porta 8006 foi fechada | siga [Perder o acesso e voltar](../conceitos/proxmox.md#perder-o-acesso-e-voltar) no console do nó |
| **Criar cluster** ou **Remover nó** mostra um `pvecm` no lugar de executar | a conexão usa um token, e o Proxmox só aceita o `root@pam` em pessoa | rode o command no nó, como root, ou use uma conexão local |
| **Remover nó** fica desligado | o nó está online ou é o da própria conexão | desligue o nó e use a conexão de um que fica |
| a seção **Cluster** diz **sem quórum** | faltam nós, e o Proxmox recusa as mudanças | ligue os nós que faltam e confira a rede entre eles |
| uma máquina aparece **com erro** na alta disponibilidade | as tentativas de ligar acabaram | edite para **desativada**, corrija a causa e edite para **ligada** |
| **Rodar agora** termina com falha em um dos nós | o backup falhou só nele, e os outros terminaram | leia a mensagem no **Resultado por nó**, corrija a causa e rode de novo só nele, pelo terminal, com `proxmox backup job run <id> --node <nó>` |
| uma criação termina com aviso de tempo esgotado | ela passou de 600 segundos e continua no Proxmox | acompanhe a tarefa pelo UPID e não repita a criação |
| um backup termina com `job errors` | falta espaço ou o armazenamento chegou ao limite de backups | veja o log da tarefa no Proxmox; apague um backup antigo ou escolha outro armazenamento |
| a seção **Backups** aparece vazia, mas os backups existem | o token não tem `VM.Backup` ou `Datastore.AllocateSpace` | dê os dois privilégios ao token no Proxmox |
| criar um agendamento falha com `invalid calendar event` | o Proxmox não aceitou o horário | use um dos exemplos do formulário ou o formato `mon..fri 02:00` |
| criar ou alterar um agendamento falha por falta de permissão | o token não tem `Sys.Modify` em `/` ou `Datastore.Allocate` no armazenamento | dê os dois privilégios ao token no Proxmox |
| uma máquina sem backup não aparece no aviso de **Agendamentos** | ela está num agendamento desligado, e o Proxmox conta esse agendamento | ligue o agendamento ou crie outro para ela |
| a migração diz que o servidor tem um nó só | ele não faz parte de um cluster | faça o backup e restaure no outro servidor |
| **Remover** aparece desabilitado numa máquina | a máquina não está desligada | desligue a máquina e abra a página de novo |
| uma rota do Ansible devolve 503 `ansible_missing` | o Ansible não está instalado na máquina do serviço, ou não está no `PATH` dele | instale com `setupvibe <edição> install ansible` e reinicie o serviço |
| gravar um segredo ou uma chave do Ansible devolve 403 `session_required` | a chave da API não faz essas mudanças | use a interface web, a TUI ou o CLI |
| o cliente MCP recebe 404 | a URL foi girada ou revogada | gere outra com `service mcp-url --rotate` |
| `service url` mostra a porta das chaves, não a do `--port` | o serviço está parado e a linha final diz `From the settings` | suba o serviço ou grave `service.port` com `config set` |
| o gráfico de histórico está vazio | o serviço acabou de subir | a primeira leitura chega em até 1 minuto |

## Próximo passo

O capítulo [Windows e WSL](09-windows-e-wsl.md) mostra o que muda quando o
alvo é o Windows nativo e como o WSL entra nessa história.
