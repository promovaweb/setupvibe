# SetupVibe Remote

Prepare um ambiente de desenvolvimento por SSH em Debian 12+ ou Ubuntu 24.04+ sem sessão gráfica, em x64 ou arm64. A máquina pode ser uma VPS ou um convidado Debian ou Ubuntu no WSL 2 ou no QEMU.

## Instalar e salvar a edição

Baixe o instalador da v2. `SETUPVIBE_CHANNEL` aceita `stable` (padrão) e `beta`. Para repetir a mesma instalação, fixe uma versão publicada com `SETUPVIBE_VERSION`, por exemplo `2.0.0-dev.36`. Defina a variável na chamada a `sh`.

```bash
curl -fsSL https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh -o install.sh
SETUPVIBE_CHANNEL=beta sh install.sh --edition remote
```

O instalador confere o SHA-256 e grava o binário em `~/.local/bin` para a conta comum ou `/usr/local/bin` para root. Inclua a pasta no `PATH` se o shell não encontrar `setupvibe`.

Na conta que vai usar a ferramenta, salve a edição. A escolha persiste entre sessões. Um prefixo explícito vale apenas para aquela execução. Se você entrou como root, faça primeiro o preparo abaixo e salve a edição ao entrar na conta criada.

```bash
setupvibe edition set remote
setupvibe edition
```

![Tela Início da edição Remote com os sete módulos e o próximo passo](../images/tui/remote-inicio.png)

| Consultar a ajuda do CLI | Conferir a versão em Sobre |
| --- | --- |
| ![Ajuda do CLI Remote com a sintaxe e os comandos da edição](../images/cli/remote-help.png) | ![Sobre com versão, executável e créditos da edição Remote](../images/tui/remote-sobre.png) |

## Preparar o ambiente

Escolha a conta e confira os pacotes, o SSH e o shell no plano. Troque `dev` e o caminho da chave pelos seus. Aplique em um terminal para informar a senha de uma nova conta. Uma conta já existente conserva a senha e as regras de sudo.

```bash
setupvibe remote init --user dev --ssh-key ./dev.pub --dry-run
setupvibe remote init --user dev --ssh-key ./dev.pub
```

Entre como a conta de trabalho para as etapas seguintes. `doctor` mostra se o daemon está ativo e se a tailnet aguarda pareamento ou aprovação.

Para instalar um conjunto de ferramentas, confira o perfil `essencial` e aplique a seleção. Em um terminal interativo, abra a TUI para acompanhar os itens e consultar os logs.

```bash
setupvibe remote auto --profile essencial --dry-run
setupvibe remote auto --profile essencial
setupvibe remote tui --tab inventory
```

![Inventário Remote filtrado por ferramentas para instalar, com uma linguagem marcada](../images/tui/remote-inventario.png)

| Ver as teclas do Inventário | Conferir o plano |
| --- | --- |
| ![Ajuda do Inventário com as teclas de seleção, filtro e navegação](../images/tui/remote-ajuda.png) | ![Plano de instalação com os passos previstos e a tecla de confirmação](../images/tui/remote-plano.png) |

| Acompanhar os passos | Conferir o resultado |
| --- | --- |
| ![Instalação em andamento com barra de progresso e o primeiro passo registrado](../images/tui/remote-progresso.png) | ![Instalação concluída com a contagem de passos e os últimos eventos](../images/tui/remote-resultado.png) |

## Escolher itens, configurar o shell e consultar contas

Consulte a lista da edição antes de instalar. `check` compara o binário encontrado com a versão fixada. `update` usa as versões da lista embutida.

```bash
setupvibe remote list
setupvibe remote install node --dry-run
setupvibe remote install node
setupvibe remote check node
setupvibe remote update --dry-run
setupvibe remote remove node --dry-run
```

![Lista de ferramentas da edição Remote com versões e estados por categoria](../images/cli/remote-list.png)

Confira os arquivos de shell no plano e aplique os blocos desejados. Reabra o terminal para carregar o ambiente. Use `shell remove --dry-run` para ver quais blocos podem sair.

```bash
setupvibe remote shell apply --dry-run
setupvibe remote shell apply
```

![Categoria Shell do Inventário Remote com as ferramentas e versões disponíveis](../images/tui/remote-shell.png)

No Linux, consulte a conta pelo nome. Para preparar outra conta, confira o plano de criação. A criação efetiva pede a senha local. Acrescente `--sudo` se a nova conta precisar administrar a máquina.

```bash
setupvibe remote user list
setupvibe remote user create dev --dry-run
```

![Contas Linux ana e deploy com os UIDs e o checklist de permissões](../images/tui/remote-usuarios.png)

| Abrir a ficha da conta | Consultar o formulário de criação | Conferir as contas pelo CLI |
| --- | --- | --- |
| ![Ficha de ana com UID, diretório pessoal, grupos e regras sudo](../images/tui/remote-ficha.png) | ![Formulário Criar usuário com nome, permissão, confirmação da senha e chave pública SSH](../images/tui/remote-criar-usuario.png) | ![Saída de user list com UID, GID, diretório e shell de cada conta](../images/cli/remote-user-list.png) |

## Conectar a máquina à tailnet

Confira a conexão e faça o pareamento em um terminal SSH com TTY. Para acessar uma aplicação que escuta em `127.0.0.1:3000`, publique uma rota privada. Confira a URL antes de usá-la.

Informe `--port` ao adicionar a rota e `--path` ao removê-la. A falta da opção retorna o código 2.

```bash
setupvibe remote tailscale status
setupvibe remote tailscale netcheck
setupvibe remote tailscale login
setupvibe remote tailscale serve add --port 3000 --path /app --dry-run
setupvibe remote tailscale serve add --port 3000 --path /app
setupvibe remote tailscale serve list
setupvibe remote tailscale serve remove --path /app
```

![Máquina local e dispositivo da tailnet com seus endereços Tailscale](../images/tui/remote-tailscale.png)

## Conectar agentes e manter a instalação

Confira quais clientes de agente serão configurados. Aplique o plano para registrar o servidor MCP e liste as ferramentas disponíveis.

```bash
setupvibe remote mcp install --dry-run
setupvibe remote mcp install
setupvibe remote mcp --list
```

Use `doctor` para inspecionar a máquina e `report` para salvar o diagnóstico. Consulte a versão do canal de instalação. Para atualizar o binário, repita `upgrade` no mesmo canal sem `--check`. Antes de desinstalar, confira os arquivos no plano de `self uninstall`.

```bash
setupvibe remote doctor
setupvibe remote doctor --fix --dry-run
setupvibe remote report --output setupvibe-report.md
setupvibe remote upgrade --channel beta --check
setupvibe remote self uninstall --dry-run
```

![Diagnóstico do CLI com verificações do runtime e do ambiente de trabalho](../images/cli/remote-doctor.png)

| Abrir Doctor na TUI | Consultar os logs | Consultar os recursos da máquina |
| --- | --- | --- |
| ![Doctor com o aviso sobre o bloco de shell e o comando para aplicá-lo](../images/tui/remote-doctor.png) | ![Eventos da instalação selecionada no módulo Logs](../images/tui/remote-logs.png) | ![Máquina Remote com os medidores de CPU, memória e disco](../images/tui/remote-maquina.png) |

## Todos os comandos da edição

| Comando | Uso |
| --- | --- |
| [`edition`](../comandos.md#edition) | Consulte a edição salva para a sua conta. |
| [`edition set`](../comandos.md#edition-set) | Escolha a edição usada pela TUI e pelos comandos sem prefixo. |
| [`tui`](../comandos.md#tui) | Abra a interface de terminal no módulo desejado. |
| [`system`](../comandos.md#system) | Consulte o sistema detectado e a disponibilidade de atualização. |
| [`init`](../comandos.md#init) | Prepare a conta de trabalho, o SSH, o Tailscale e o shell em Debian ou Ubuntu sem sessão gráfica. |
| [`auto`](../comandos.md#auto) | Instale os itens de um perfil e suas dependências com as respostas da linha de comando, do ambiente ou de um arquivo. |
| [`tailscale`](../comandos.md#tailscale) | Consulte a conexão e gerencie serviços privados na sua tailnet. |
| [`tailscale status`](../comandos.md#tailscale-status) | Confira o dispositivo, o cliente local e as rotas publicadas. |
| [`tailscale netcheck`](../comandos.md#tailscale-netcheck) | Consulte o diagnóstico de conectividade do cliente Tailscale. |
| [`tailscale login`](../comandos.md#tailscale-login) | Abra o pareamento com URL e QR no terminal. |
| [`tailscale serve`](../comandos.md#tailscale-serve) | Gerencie rotas privadas para serviços locais. |
| [`tailscale serve list`](../comandos.md#tailscale-serve-list) | Liste as rotas publicadas com Tailscale Serve. |
| [`tailscale serve add`](../comandos.md#tailscale-serve-add) | Encaminhe uma rota privada para uma porta HTTP local. |
| [`tailscale serve remove`](../comandos.md#tailscale-serve-remove) | Remova a rota privada indicada. |
| [`list`](../comandos.md#list) | Consulte os itens disponíveis e o estado de cada um no sistema. |
| [`install`](../comandos.md#install) | Instale os itens selecionados e suas dependências ou uma ferramenta externa pelo mise. |
| [`remove`](../comandos.md#remove) | Remova itens selecionados ou uma ferramenta externa instalada pelo mise. |
| [`update`](../comandos.md#update) | Atualize os itens selecionados cuja versão fixada mudou nesta edição. |
| [`check`](../comandos.md#check) | Confira a instalação e a versão dos itens selecionados. |
| [`shell`](../comandos.md#shell) | Gerencie a configuração de shell criada pelo SetupVibe. |
| [`shell apply`](../comandos.md#shell-apply) | Aplique os blocos de shell e os ajustes de prompt compatíveis com a edição. |
| [`shell remove`](../comandos.md#shell-remove) | Retire os blocos do SetupVibe dos arquivos de inicialização do shell e do tmux. |
| [`migrate`](../comandos.md#migrate) | Converta a configuração do SetupVibe 1 para o SetupVibe 2. |
| [`upgrade`](../comandos.md#upgrade) | Consulte o canal de releases ou substitua o binário pela versão verificada. |
| [`skill`](../comandos.md#skill) | Execute o CLI de skills da Vercel. Passe os argumentos dele após `--`. |
| [`report`](../comandos.md#report) | Gere um relatório da máquina em Markdown, com os segredos ocultos. |
| [`self`](../comandos.md#self) | Gerencie a instalação do próprio SetupVibe. |
| [`self uninstall`](../comandos.md#self-uninstall) | Remova o binário, os blocos de shell e os arquivos de estado do SetupVibe. |
| [`ssh`](../comandos.md#ssh) | Gerencie o acesso por chave SSH. |
| [`ssh copy-id`](../comandos.md#ssh-copy-id) | Autorize sua chave pública OpenSSH na conta de destino. |
| [`user`](../comandos.md#user) | Consulte contas Linux e gerencie suas permissões. |
| [`user list`](../comandos.md#user-list) | Liste as contas do NSS ou consulte uma pelo nome exato. |
| [`user create`](../comandos.md#user-create) | Crie uma conta Linux e escolha como ela poderá acessar a máquina. |
| [`user sudo`](../comandos.md#user-sudo) | Conceda sudo a uma conta existente. |
| [`user nopasswd`](../comandos.md#user-nopasswd) | Adicione ou retire a regra de sudo sem senha do SetupVibe. |
| [`about`](../comandos.md#about) | Consulte a versão, o executável, o runtime, a plataforma e os créditos. |
| [`config`](../comandos.md#config) | Consulte ou altere as preferências do usuário. |
| [`config list`](../comandos.md#config-list) | Liste os valores efetivos após combinar preferências gravadas e padrões. |
| [`config get`](../comandos.md#config-get) | Leia o valor de uma chave. |
| [`config set`](../comandos.md#config-set) | Grave um valor em `settings.json` usando o tipo da chave. |
| [`config unset`](../comandos.md#config-unset) | Remova uma preferência gravada para voltar ao padrão da chave, quando houver. |
| [`config path`](../comandos.md#config-path) | Localize o diretório de dados, as preferências e os arquivos do cofre. |
| [`config schema`](../comandos.md#config-schema) | Consulte as chaves conhecidas, os tipos e os padrões. |
| [`config export`](../comandos.md#config-export) | Exporte a seleção de itens e a identidade Git para um arquivo de respostas. |
| [`config import`](../comandos.md#config-import) | Instale os itens e aplique a identidade Git de um arquivo exportado. |
| [`credentials`](../comandos.md#credentials) | Gerencie os segredos do cofre local cifrado com AES-256-GCM. |
| [`credentials set`](../comandos.md#credentials-set) | Grave ou substitua uma credencial lida do terminal ou de stdin. |
| [`credentials get`](../comandos.md#credentials-get) | Leia a credencial mascarada ou solicite o valor completo. |
| [`credentials list`](../comandos.md#credentials-list) | Liste os nomes gravados no cofre. |
| [`credentials remove`](../comandos.md#credentials-remove) | Remova uma credencial pelo nome. |
| [`credentials status`](../comandos.md#credentials-status) | Consulte o caminho do cofre, a origem da chave mestra e o número de credenciais. |
| [`credentials clear`](../comandos.md#credentials-clear) | Apague o cofre. A chave mestra permanece no disco. |
| [`credentials rotate-key`](../comandos.md#credentials-rotate-key) | Cifre novamente o cofre com uma nova chave mestra. |
| [`mcp`](../comandos.md#mcp) | Inicie o servidor MCP em stdio ou consulte o catálogo para agentes. |
| [`mcp install`](../comandos.md#mcp-install) | Configure o servidor MCP nos clientes Claude Code, Codex e OpenCode encontrados. |
| [`docs`](../comandos.md#docs) | Leia a documentação embutida completa ou um tópico no idioma escolhido. |
| [`doctor`](../comandos.md#doctor) | Confira o runtime, o estado, os itens e os arquivos da versão anterior. |
| [`completion`](../comandos.md#completion) | Gere o script de completion para o seu shell. |
