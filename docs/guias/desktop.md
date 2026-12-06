# Guia da edição Desktop

A Desktop é a edição de compatibilidade do SetupVibe 2: um catálogo único para
macOS, Linux, Windows e WSL. Ela continua funcionando para quem já a usa. Numa
instalação nova, confira primeiro se o seu sistema tem uma edição própria em
[Edições](../edicoes.md#sucessora-sugerida-para-quem-usa-a-desktop). Cada passo
traz o comando e o link para a seção da [referência da
Desktop](../../desktop/docs/README.md), onde estão as options, a saída e os
exit codes.

## Requisitos

- macOS 12+, Ubuntu 24.04+, Debian 12+, Mint 22+, Zorin 18+, Windows 11 x64
  (build 22621+) ou WSL.
- Uma conta comum no macOS e no Linux. A edição recusa root.

## Instalar o binário

No macOS, no Linux e dentro do WSL, use o instalador `sh`. `SETUPVIBE_CHANNEL`
aceita `stable` (padrão) e `beta`; `SETUPVIBE_VERSION` fixa uma versão
publicada, como `2.0.0-dev.46`.

```bash
curl --proto '=https' --tlsv1.2 -fL -o install.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_CHANNEL=beta sh install.sh --edition desktop
setupvibe --version
```

No Windows nativo, use o instalador para PowerShell:

```powershell
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1))) --edition desktop system
```

O instalador confere o SHA-256 e grava o binário em `~/.local/bin` no macOS e
no Linux, ou em `%LOCALAPPDATA%\Programs\SetupVibe` no Windows.

![Ajuda do CLI Desktop com a sintaxe e os comandos da edição](../images/cli/desktop-help.png)

## Salvar a edição e conferir a sucessora

Salve a edição na conta que vai usar a ferramenta. `setupvibe edition` mostra
a sucessora sugerida para o seu sistema, quando há uma. A sugestão não migra
nada.

```bash
setupvibe edition set desktop
setupvibe edition
```

![Escolha de edição aberta com a tecla E, com a edição Desktop sugerida](../images/tui/desktop-edicao.png)

Referência: [`edition`](../../desktop/docs/cli.md#setupvibe-edition),
[`edition set`](../../desktop/docs/cli.md#setupvibe-edition-set),
[como a edição é escolhida](../README.md#como-a-edição-é-escolhida).

## Preparar a máquina

Confira o sistema detectado e o plano de pré-requisitos. O `init` instala as
dependências de compilação e o mise antes dos itens.

```bash
setupvibe desktop system
setupvibe desktop init --dry-run
setupvibe desktop init
```

Referência: [`system`](../../desktop/docs/cli.md#bin-system),
[`init`](../../desktop/docs/cli.md#bin-init).

## Instalar as ferramentas

Confira o perfil `essencial` e aplique. Para escolher item por item, consulte
a lista, instale e confira a versão fixada.

```bash
setupvibe desktop auto --profile essencial --dry-run
setupvibe desktop auto --profile essencial
setupvibe desktop list
setupvibe desktop install node --dry-run
setupvibe desktop install node
setupvibe desktop check node
```

![Lista de ferramentas da edição Desktop com versões e estados por categoria](../images/cli/desktop-list.png)

![Inventário da edição Desktop com um item marcado para instalar](../images/tui/desktop-inventario.png)

![Plano de instalação na edição Desktop: passos do --dry-run antes de confirmar](../images/tui/desktop-plano.png)

![Resultado da instalação na edição Desktop, concluída](../images/tui/desktop-resultado.png)

Referência: [`auto`](../../desktop/docs/cli.md#bin-auto),
[`list`](../../desktop/docs/cli.md#bin-list),
[`install`](../../desktop/docs/cli.md#bin-install),
[`check`](../../desktop/docs/cli.md#bin-check).

## Configurar o shell

Confira os arquivos no plano e aplique. Reabra o terminal para carregar o
ambiente. `shell remove --dry-run` mostra os blocos que podem sair.

```bash
setupvibe desktop shell apply --dry-run
setupvibe desktop shell apply
```

![Categoria Shell do Inventário Desktop com as ferramentas e versões disponíveis](../images/tui/desktop-shell.png)

Referência: [`shell apply`](../../desktop/docs/cli.md#bin-shell-apply),
[`shell remove`](../../desktop/docs/cli.md#bin-shell-remove).

## Administrar contas no Linux

Consulte as contas e confira o plano de criação de outra conta. A criação
efetiva pede a senha no terminal.

```bash
setupvibe desktop user list
setupvibe desktop user create dev --dry-run
```

![Contas Linux ana e deploy com os UIDs e o checklist de permissões](../images/tui/desktop-usuarios.png)

Referência: [`user list`](../../desktop/docs/cli.md#bin-user-list),
[`user create`](../../desktop/docs/cli.md#bin-user-create).

## Conferir o módulo de segurança

Leia o plano antes de aplicar mudanças de firewall ou de SSH. Para desfazer,
confira o plano de remoção, montado a partir do estado salvo antes da
aplicação.

```bash
setupvibe desktop security apply --dry-run
setupvibe desktop security apply
setupvibe desktop security remove --dry-run
```

![Ajuda de security apply com as opções para revisar o plano](../images/cli/desktop-security.png)

![Categoria Segurança do Inventário da edição Desktop](../images/tui/desktop-seguranca.png)

Referência: [`security apply`](../../desktop/docs/cli.md#bin-security-apply),
[`security remove`](../../desktop/docs/cli.md#bin-security-remove).

## Usar a TUI

Em um terminal interativo, a TUI mostra o inventário, as contas, o Doctor, os
logs, a tailnet e os recursos da máquina.

```bash
setupvibe desktop tui
setupvibe desktop tui --tab inventory
```

![Tela Início da edição Desktop com os sete módulos e o próximo passo](../images/tui/desktop-inicio.png)

![Logs da edição Desktop num terminal de 80x24 colunas](../images/tui/desktop-80x24.png)

Referência: [`tui`](../../desktop/docs/cli.md#bin-tui), [telas e
teclas](../../desktop/docs/tui.md).

## Conectar agentes

Configure o servidor MCP nos clientes encontrados. O `skill` executa o CLI de
skills da Vercel fixado no catálogo, com os argumentos dele depois de `--`.

```bash
setupvibe desktop mcp install --dry-run
setupvibe desktop mcp install
setupvibe desktop skill -- list
```

Referência: [`mcp install`](../../desktop/docs/cli.md#bin-mcp-install),
[`skill`](../../desktop/docs/cli.md#bin-skill), [tools do
MCP](../../desktop/docs/mcp.md).

## Manter a instalação

`update` aplica as versões fixadas do binário atual. `upgrade --check`
consulta o canal. Quem vem do SetupVibe 1 confere a conversão com
`migrate --dry-run`.

```bash
setupvibe desktop update --dry-run
setupvibe desktop doctor
setupvibe desktop migrate --dry-run
setupvibe desktop upgrade --check
setupvibe desktop self uninstall --dry-run
```

![Diagnóstico do CLI com verificações do runtime e do ambiente de trabalho](../images/cli/desktop-doctor.png)

![Doctor na edição Desktop: problemas, avisos e o comando que corrige cada um](../images/tui/desktop-doctor.png)

![Logs na edição Desktop: execuções e eventos da selecionada](../images/tui/desktop-logs.png)

Referência: [`update`](../../desktop/docs/cli.md#bin-update),
[`doctor`](../../desktop/docs/cli.md#bin-doctor),
[`migrate`](../../desktop/docs/cli.md#bin-migrate),
[`upgrade`](../../desktop/docs/cli.md#bin-upgrade),
[`self uninstall`](../../desktop/docs/cli.md#bin-self-uninstall).

## Problemas comuns

| Sintoma | O que fazer |
| --- | --- |
| Código 11 | O sistema ou a versão está fora da lista de requisitos. Confira com `setupvibe desktop system`. |
| Código 12 | Você rodou como root no macOS ou no Linux. Use a sua conta comum. |
| Aviso de Omarchy detectado | Use a edição própria: `setupvibe edition set omarchy`. |
| `setupvibe edition` sugere outra edição | Leia [Edições](../edicoes.md) e troque com `setupvibe edition set <edição>` quando quiser. A Desktop continua funcionando. |

Mais sintomas em [problemas e correções](../../desktop/docs/troubleshooting.md)
e todos os códigos em [exit codes](../../desktop/docs/exit-codes.md).
