# SetupVibe Desktop

Prepare sua estação de desenvolvimento em macOS 12+, Ubuntu 24.04+, Debian 12+, Mint 22+, Zorin 18+, Windows 11 x64 (build 22621+) ou WSL. Use uma conta comum no macOS e no Linux.

## Instalar e salvar a edição

Baixe o instalador da v2. `SETUPVIBE_CHANNEL` aceita `stable` (padrão) e `beta`. Para repetir a mesma instalação, fixe uma versão publicada com `SETUPVIBE_VERSION`, por exemplo `2.0.0-dev.36`. Defina a variável na chamada a `sh`.

```bash
curl -fsSL https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh -o install.sh
SETUPVIBE_CHANNEL=beta sh install.sh --edition desktop
```

O instalador confere o SHA-256 e grava o binário em `~/.local/bin` para a conta comum ou `/usr/local/bin` para root. Inclua a pasta no `PATH` se o shell não encontrar `setupvibe`.

No Windows nativo, use o [instalador para PowerShell](../../install.ps1). O comando com `sh` serve para macOS, Linux e o ambiente convidado no WSL.

Na conta que vai usar a ferramenta, salve a edição. A escolha persiste entre sessões. Um prefixo explícito vale apenas para aquela execução.

```bash
setupvibe edition set desktop
setupvibe edition
```

![Tela Início da edição Desktop com os sete módulos e o próximo passo](../images/tui/desktop-inicio.png)

| Consultar a ajuda do CLI | Conferir a versão em Sobre |
| --- | --- |
| ![Ajuda do CLI Desktop com a sintaxe e os comandos da edição](../images/cli/desktop-help.png) | ![Sobre com versão, executável e créditos da edição Desktop](../images/tui/desktop-sobre.png) |

## Preparar o ambiente

Confira o sistema detectado e o plano de pré-requisitos. Execute `init` para instalar as dependências antes de selecionar itens individuais.

```bash
setupvibe desktop system
setupvibe desktop init --dry-run
setupvibe desktop init
```

Para instalar um conjunto de ferramentas, confira o perfil `essencial` e aplique a seleção. Em um terminal interativo, abra a TUI para acompanhar os itens e consultar os logs.

```bash
setupvibe desktop auto --profile essencial --dry-run
setupvibe desktop auto --profile essencial
setupvibe desktop tui --tab inventory
```

![Inventário Desktop filtrado por ferramentas para instalar, com uma linguagem marcada](../images/tui/desktop-inventario.png)

| Ver as teclas do Inventário | Conferir o plano |
| --- | --- |
| ![Ajuda do Inventário com as teclas de seleção, filtro e navegação](../images/tui/desktop-ajuda.png) | ![Plano de instalação com os passos previstos e a tecla de confirmação](../images/tui/desktop-plano.png) |

| Acompanhar os passos | Conferir o resultado |
| --- | --- |
| ![Instalação em andamento com barra de progresso e o primeiro passo registrado](../images/tui/desktop-progresso.png) | ![Instalação concluída com a contagem de passos e os últimos eventos](../images/tui/desktop-resultado.png) |

## Escolher itens, configurar o shell e consultar contas

Consulte a lista da edição antes de instalar. `check` compara o binário encontrado com a versão fixada. `update` usa as versões da lista embutida.

```bash
setupvibe desktop list
setupvibe desktop install node --dry-run
setupvibe desktop install node
setupvibe desktop check node
setupvibe desktop update --dry-run
setupvibe desktop remove node --dry-run
```

![Lista de ferramentas da edição Desktop com versões e estados por categoria](../images/cli/desktop-list.png)

Confira os arquivos de shell no plano e aplique os blocos desejados. Reabra o terminal para carregar o ambiente. Use `shell remove --dry-run` para ver quais blocos podem sair.

```bash
setupvibe desktop shell apply --dry-run
setupvibe desktop shell apply
```

![Categoria Shell do Inventário Desktop com as ferramentas e versões disponíveis](../images/tui/desktop-shell.png)

No Linux, consulte a conta pelo nome. Para preparar outra conta, confira o plano de criação. A criação efetiva pede a senha local. Acrescente `--sudo` se a nova conta precisar administrar a máquina.

```bash
setupvibe desktop user list
setupvibe desktop user create dev --dry-run
```

![Contas Linux ana e deploy com os UIDs e o checklist de permissões](../images/tui/desktop-usuarios.png)

| Abrir a ficha da conta | Consultar o formulário de criação | Conferir as contas pelo CLI |
| --- | --- | --- |
| ![Ficha de ana com UID, diretório pessoal, grupos e regras sudo](../images/tui/desktop-ficha.png) | ![Formulário Criar usuário com nome, permissão, confirmação da senha e chave pública SSH](../images/tui/desktop-criar-usuario.png) | ![Saída de user list com UID, GID, diretório e shell de cada conta](../images/cli/desktop-user-list.png) |

## Conferir o módulo de segurança

Leia o plano para sua máquina antes de aplicar alterações de firewall ou SSH. Em Server com sessão gráfica, a aplicação pede confirmação. Para desfazer, consulte o plano de remoção baseado no estado salvo.

```bash
setupvibe desktop security apply --dry-run
setupvibe desktop security apply
setupvibe desktop security remove --dry-run
```

![Categoria Segurança com as ferramentas de proteção disponíveis na edição Desktop](../images/tui/desktop-seguranca.png)

![Ajuda de security apply com as opções para revisar o plano](../images/cli/desktop-security.png)

## Conectar agentes e manter a instalação

Confira quais clientes de agente serão configurados. Aplique o plano para registrar o servidor MCP e liste as ferramentas disponíveis.

```bash
setupvibe desktop mcp install --dry-run
setupvibe desktop mcp install
setupvibe desktop mcp --list
```

Use `doctor` para inspecionar a máquina e `report` para salvar o diagnóstico. Consulte a versão do canal de instalação. Para atualizar o binário, repita `upgrade` no mesmo canal sem `--check`. Antes de desinstalar, confira os arquivos no plano de `self uninstall`.

```bash
setupvibe desktop doctor
setupvibe desktop doctor --fix --dry-run
setupvibe desktop report --output setupvibe-report.md
setupvibe desktop upgrade --channel beta --check
setupvibe desktop self uninstall --dry-run
```

![Diagnóstico do CLI com verificações do runtime e do ambiente de trabalho](../images/cli/desktop-doctor.png)

| Abrir Doctor na TUI | Consultar os logs |
| --- | --- |
| ![Doctor com o aviso sobre o bloco de shell e o comando para aplicá-lo](../images/tui/desktop-doctor.png) | ![Eventos da instalação selecionada no módulo Logs](../images/tui/desktop-logs.png) |

| Consultar os recursos da máquina | Consultar a tailnet |
| --- | --- |
| ![Máquina Desktop com os medidores de CPU, memória e disco](../images/tui/desktop-maquina.png) | ![Máquina local e dispositivo da tailnet com seus endereços Tailscale](../images/tui/desktop-tailscale.png) |

## Todos os comandos da edição

| Comando | Uso |
| --- | --- |
| [`edition`](../comandos.md#edition) | Consulte a edição salva para a sua conta. |
| [`edition set`](../comandos.md#edition-set) | Escolha a edição usada pela TUI e pelos comandos sem prefixo. |
| [`tui`](../comandos.md#tui) | Abra a interface de terminal no módulo desejado. |
| [`system`](../comandos.md#system) | Consulte o sistema detectado e a disponibilidade de atualização. |
| [`init`](../comandos.md#init) | Confira os requisitos e instale as dependências de compilação e o mise. |
| [`auto`](../comandos.md#auto) | Instale os itens de um perfil e suas dependências com as respostas da linha de comando, do ambiente ou de um arquivo. |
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
| [`security`](../comandos.md#security) | Gerencie o módulo de segurança da edição. |
| [`security apply`](../comandos.md#security-apply) | Aplique o plano de firewall, SSH, fail2ban, atualizações e sincronização de horário. |
| [`security remove`](../comandos.md#security-remove) | Use o estado salvo para desfazer a configuração de segurança. Os pacotes continuam instalados. |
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
