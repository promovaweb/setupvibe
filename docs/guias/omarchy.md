# Guia da edição Omarchy

Este guia acrescenta as ferramentas do SetupVibe a uma estação Omarchy, aplica
o pack da Promovaweb e cria VMs Debian no QEMU. O Omarchy continua dono do
shell, do prompt, do Tmux, do Docker e da configuração do mise. Cada passo
traz o comando e o link para a seção da [referência da
Omarchy](../../omarchy/docs/README.md), onde estão as options, a saída e os
exit codes.

## Requisitos

- Omarchy sobre Arch Linux x64. A edição reconhece o Omarchy quando o diretório
  `/usr/share/omarchy` existe e `/etc/os-release` traz `ID=omarchy`, `ID=arch`
  ou `ID_LIKE` contendo `arch`. Arch puro sem `/usr/share/omarchy` não é
  suportado.
- Uma conta comum. A edição recusa root.
- Para VMs: KVM disponível e acessível para a sua conta.

## Instalar o binário

Baixe o instalador da v2 e confira a prévia. `SETUPVIBE_CHANNEL` aceita
`stable` (padrão) e `beta`; `SETUPVIBE_VERSION` fixa uma versão publicada,
como `2.0.0-dev.46`.

```bash
curl --proto '=https' --tlsv1.2 -fL -o install.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_INSTALL_DRY_RUN=1 sh install.sh --edition omarchy
SETUPVIBE_CHANNEL=beta sh install.sh --edition omarchy
setupvibe --version
```

O instalador confere o SHA-256 e grava o binário em `~/.local/bin`. Se o
shell não encontrar `setupvibe`, use o caminho impresso ou
`export PATH="$HOME/.local/bin:$PATH"`.

![Ajuda do CLI Omarchy com a sintaxe e os comandos da edição](../images/cli/omarchy-help.png)

## Salvar a edição

Salve a edição na conta que vai usar a ferramenta. Com ela salva, os comandos
sem prefixo usam a Omarchy.

```bash
setupvibe edition set omarchy
setupvibe edition
```

![Escolha de edição aberta com a tecla E, com a edição Omarchy sugerida](../images/tui/omarchy-edicao.png)

Referência: [`edition set`](../../omarchy/docs/cli.md#setupvibe-edition-set),
[como a edição é escolhida](../README.md#como-a-edição-é-escolhida).

## Preparar a máquina

Confira o sistema detectado e o plano de pré-requisitos. O `init` instala as
dependências de compilação e o mise do SetupVibe antes dos itens.

```bash
setupvibe omarchy system
setupvibe omarchy init --dry-run
setupvibe omarchy init
```

Referência: [`system`](../../omarchy/docs/cli.md#bin-system),
[`init`](../../omarchy/docs/cli.md#bin-init).

## Instalar as ferramentas

Confira o perfil `essencial` e aplique. As ferramentas que o Omarchy já
fornece aparecem como pré-instaladas em `list`. Os pacotes entram por
`omarchy pkg add`, e os runtimes pelo mise numa pasta do SetupVibe.

```bash
setupvibe omarchy auto --profile essencial --dry-run
setupvibe omarchy auto --profile essencial
setupvibe omarchy list
setupvibe omarchy install php --dry-run
setupvibe omarchy install php
setupvibe omarchy check php
```

O PHP do SetupVibe fica no mise da pasta do SetupVibe, para preservar as
versões que você já usa. Por padrão, `php`, `composer` e `laravel` ganham
links em `~/.local/bin` (o bloco do `~/.bashrc` põe essa pasta na frente do
`PATH`), junto dos CLIs da categoria `promovaweb` e do `pnpm`; um arquivo
comum em `~/.local/bin` nunca é sobrescrito. Para preservar outro PHP,
desligue `omarchy.exposePhp` e refaça os links:

```bash
setupvibe omarchy config set omarchy.exposePhp false
setupvibe omarchy install php
setupvibe omarchy install laravel-installer
MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" mise exec php@8.6.0 -- php --version
```

![Lista de ferramentas da edição Omarchy com versões e estados por categoria](../images/cli/omarchy-list.png)

![Inventário da edição Omarchy com um item marcado para instalar](../images/tui/omarchy-inventario.png)

Referência: [`auto`](../../omarchy/docs/cli.md#bin-auto),
[`list`](../../omarchy/docs/cli.md#bin-list),
[`install`](../../omarchy/docs/cli.md#bin-install),
[`check`](../../omarchy/docs/cli.md#bin-check).

## Instalar um pacote e ler a ficha de um item

Um pacote junta os itens de um assunto e instala só o que falta. `show`
imprime a ficha de um item: o que ele faz, versões, caminho do binário, links
e dependências. Na Omarchy, o pacote `laravel` reúne seis itens:
`php-build-deps`, `php`, `composer`, `laravel-installer`, `node` e `pnpm`.

```bash
setupvibe omarchy bundle list
setupvibe omarchy bundle show python
setupvibe omarchy bundle install python --exclude uv --dry-run
setupvibe omarchy show jq
```

Referência: [`bundle list`](../../omarchy/docs/cli.md#bin-bundle-list),
[`bundle show`](../../omarchy/docs/cli.md#bin-bundle-show),
[`bundle install`](../../omarchy/docs/cli.md#bin-bundle-install),
[`show`](../../omarchy/docs/cli.md#bin-show).

## Gerenciar o Tailscale e abrir a interface web

Depois da entrada na tailnet, publique um serviço local com o Serve, abra-o na
internet com o Funnel (`--confirm-public`), mude as preferências do nó e
reconecte. O Painel (`tailscale panel on`) publica o próprio SetupVibe pelo nome da máquina na tailnet, só dentro dela. O serviço entrega a interface web, a API e o MCP por HTTP; a tela
API (`/api-docs`) e `service openapi` mostram todas as rotas.

```bash
setupvibe omarchy tailscale serve add --port 3000 --dry-run
setupvibe omarchy tailscale funnel on --listen 443 --confirm-public --dry-run
setupvibe omarchy tailscale panel on --dry-run
setupvibe omarchy tailscale set --accept-routes on --dry-run
setupvibe omarchy service install --dry-run
setupvibe omarchy service openapi > openapi.json
```

Referência: [`tailscale serve add`](../../omarchy/docs/cli.md#bin-tailscale-serve-add),
[`tailscale funnel on`](../../omarchy/docs/cli.md#bin-tailscale-funnel-on),
[`tailscale panel on`](../../omarchy/docs/cli.md#bin-tailscale-panel-on),
[`tailscale set`](../../omarchy/docs/cli.md#bin-tailscale-set),
[`service install`](../../omarchy/docs/cli.md#bin-service-install),
[`service openapi`](../../omarchy/docs/cli.md#bin-service-openapi).

## Integrar o shell

O `shell apply` grava o bloco do SetupVibe em `~/.bashrc`, com aliases e
autocomplete. O Tmux e o prompt do Omarchy ficam como estão. Um preset
explícito do Starship fica em `~/.setupvibe/shell/starship.toml`.

```bash
setupvibe omarchy shell apply --dry-run
setupvibe omarchy shell apply
```

![Categoria Shell do Inventário Omarchy com as ferramentas e versões disponíveis](../images/tui/omarchy-shell.png)

Referência: [`shell apply`](../../omarchy/docs/cli.md#bin-shell-apply),
[`shell remove`](../../omarchy/docs/cli.md#bin-shell-remove).

## Aplicar o pack da Promovaweb

O pack `promovaweb` traz atalhos de menu, um tema, um wallpaper, um plugin da
barra e uma extensão do tmux. Consulte os componentes, os arquivos, a autoria
e a licença, confira o plano e os conflitos, e instale todos ou só os
componentes escolhidos em `--component`. `--backup-existing` guarda e
substitui arquivos que já existem no destino; `pack remove` restaura os
backups.

```bash
setupvibe omarchy pack list
setupvibe omarchy pack show promovaweb
setupvibe omarchy pack install promovaweb --dry-run
setupvibe omarchy pack install promovaweb --component theme,wallpaper
setupvibe omarchy pack remove promovaweb --dry-run
```

Referência: [`pack list`](../../omarchy/docs/cli.md#bin-pack-list),
[`pack show`](../../omarchy/docs/cli.md#bin-pack-show),
[`pack install`](../../omarchy/docs/cli.md#bin-pack-install),
[`pack update`](../../omarchy/docs/cli.md#bin-pack-update),
[`pack remove`](../../omarchy/docs/cli.md#bin-pack-remove).

## Criar uma VM Debian no QEMU

Confira KVM, os programas, a memória e o disco, instale os programas de
virtualização e baixe a mídia Debian, conferida pela assinatura e pelo
SHA-256.

```bash
setupvibe omarchy qemu doctor
setupvibe omarchy qemu init --dry-run
setupvibe omarchy qemu init
setupvibe omarchy qemu iso fetch debian
```

Crie a definição com disco persistente, inicie a VM e instale o Debian pelo
console gráfico. Depois da instalação, retire a mídia e inicie a VM pelo
disco.

```bash
setupvibe omarchy qemu vm create dev --memory 4G --disk 30G --dry-run
setupvibe omarchy qemu vm create dev --memory 4G --disk 30G
setupvibe omarchy qemu vm start dev
setupvibe omarchy qemu vm console dev
setupvibe omarchy qemu vm eject dev
```

![Tela QEMU da edição Omarchy: lista à esquerda e detalhes da instância selecionada](../images/tui/omarchy-qemu.png)

![Formulário Criar VM na tela QEMU da edição Omarchy, campo 1 de 5](../images/tui/omarchy-qemu-criar.png)

![Plano do --dry-run de uma ação na tela QEMU da edição Omarchy, antes de confirmar](../images/tui/omarchy-qemu-plano.png)

Referência: [`qemu doctor`](../../omarchy/docs/cli.md#bin-qemu-doctor),
[`qemu init`](../../omarchy/docs/cli.md#bin-qemu-init),
[`qemu iso fetch`](../../omarchy/docs/cli.md#bin-qemu-iso-fetch),
[`qemu vm create`](../../omarchy/docs/cli.md#bin-qemu-vm-create),
[`qemu vm start`](../../omarchy/docs/cli.md#bin-qemu-vm-start),
[`qemu vm console`](../../omarchy/docs/cli.md#bin-qemu-vm-console),
[`qemu vm eject`](../../omarchy/docs/cli.md#bin-qemu-vm-eject).

## Preparar a Remote dentro da VM

O `qemu vm provision` confere a identidade SSH fixada da VM, informada em
`--host-key` com a chave pública lida no console, e prepara a edição Remote no
convidado para a conta de `--user`. Depois, entre na VM por SSH e siga o
[guia da Remote](remote.md).

```bash
setupvibe omarchy qemu vm status dev
setupvibe omarchy qemu vm provision dev --user ana --host-key ./ssh_host_ed25519_key.pub --dry-run
setupvibe omarchy qemu vm provision dev --user ana --host-key ./ssh_host_ed25519_key.pub
```

Para parar ou remover a VM, use `qemu vm stop` e `qemu vm remove`. O disco é
preservado, a menos que você passe `--delete-disk`.

```bash
setupvibe omarchy qemu vm stop dev
setupvibe omarchy qemu vm remove dev --confirm dev --dry-run
```

Referência: [`qemu vm status`](../../omarchy/docs/cli.md#bin-qemu-vm-status),
[`qemu vm provision`](../../omarchy/docs/cli.md#bin-qemu-vm-provision),
[`qemu vm stop`](../../omarchy/docs/cli.md#bin-qemu-vm-stop),
[`qemu vm remove`](../../omarchy/docs/cli.md#bin-qemu-vm-remove).

## Usar a TUI

Em um terminal interativo, a TUI mostra o inventário, as contas, o Doctor, os
logs, a tailnet, os recursos da máquina e a tela de máquinas virtuais.

```bash
setupvibe omarchy tui
setupvibe omarchy tui --tab qemu
```

![Tela Início da edição Omarchy com os sete módulos e o próximo passo](../images/tui/omarchy-inicio.png)

| Conferir o plano | Acompanhar os passos | Conferir o resultado |
| --- | --- | --- |
| ![Plano de instalação com os passos previstos e a tecla de confirmação](../images/tui/omarchy-plano.png) | ![Instalação em andamento com barra de progresso e o primeiro passo registrado](../images/tui/omarchy-progresso.png) | ![Instalação concluída com a contagem de passos e os últimos eventos](../images/tui/omarchy-resultado.png) |

Referência: [`tui`](../../omarchy/docs/cli.md#bin-tui), [telas e
teclas](../../omarchy/docs/tui.md).

## Conectar agentes

Configure o servidor MCP nos clientes encontrados e instale as skills do
catálogo para o agente que você usa.

```bash
setupvibe omarchy mcp install --dry-run
setupvibe omarchy mcp install
setupvibe omarchy skill install promovaweb --dry-run
```

Referência: [`mcp install`](../../omarchy/docs/cli.md#bin-mcp-install),
[`skill install`](../../omarchy/docs/cli.md#bin-skill-install), [tools do
MCP](../../omarchy/docs/mcp.md).

## Manter a instalação

`update` aplica as versões fixadas do binário atual. `upgrade --check`
consulta o canal. Antes de desinstalar, confira o plano de `self uninstall`.

```bash
setupvibe omarchy update --dry-run
setupvibe omarchy doctor
setupvibe omarchy report --output setupvibe-report.md
setupvibe omarchy upgrade --check
setupvibe omarchy self uninstall --dry-run
```

![Diagnóstico do CLI com verificações do runtime e do ambiente de trabalho](../images/cli/omarchy-doctor.png)

![Doctor na edição Omarchy: problemas, avisos e o comando que corrige cada um](../images/tui/omarchy-doctor.png)

![Logs na edição Omarchy: execuções e eventos da selecionada](../images/tui/omarchy-logs.png)

Referência: [`update`](../../omarchy/docs/cli.md#bin-update),
[`doctor`](../../omarchy/docs/cli.md#bin-doctor),
[`report`](../../omarchy/docs/cli.md#bin-report),
[`upgrade`](../../omarchy/docs/cli.md#bin-upgrade),
[`self uninstall`](../../omarchy/docs/cli.md#bin-self-uninstall).

## Problemas comuns

| Sintoma | O que fazer |
| --- | --- |
| Código 11 | O sistema não tem `/usr/share/omarchy` ou a CPU não é x64. Confira com `setupvibe omarchy system`. |
| Código 12 | Você rodou como root. Use a sua conta comum. |
| `qemu doctor` indica KVM ausente ou sem acesso | Habilite a virtualização no firmware e confira a permissão da sua conta em `/dev/kvm`. |
| Conflito no `pack install` | Confira os arquivos no plano e repita com `--backup-existing` para guardar os originais. |
| O PHP do sistema responde no lugar do SetupVibe | Rode `setupvibe omarchy install php` para criar os links; para preservar o PHP do sistema, use `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" mise exec php@8.6.0 -- php`. |
| Comando instalado não é encontrado ou `doctor` mostra `omarchy-path-<id>` | Rode `setupvibe omarchy install <id>`; para `php`, `composer` e `laravel-installer`, confira `omarchy.exposePhp`. |

Mais sintomas em [problemas e correções](../../omarchy/docs/troubleshooting.md)
e todos os códigos em [exit codes](../../omarchy/docs/exit-codes.md).
