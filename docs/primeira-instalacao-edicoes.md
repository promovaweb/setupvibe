# Instalação e primeira configuração das edições

Especificação de 30/11/2026 para a branch v2. A primeira entrega de produto começa em uma máquina limpa e termina com um usuário que consegue abrir o terminal, verificar a base e escolher seu stack. O primeiro caso de aceite é uma VPS Debian. O segundo repete o percurso no Ubuntu. [Contrato das edições](edicoes.md).

## Como obter o executável disponível hoje

O instalador escolhe o arquivo pelo SO e pela CPU. Bun é dependência de build. O aluno precisa do executável nativo, acesso HTTPS ao GitHub e permissão de escrita no destino. A pessoa pode instalar o programa antes de ter Node, npm, mise ou um projeto. A v2 está em pré-release. O canal `beta` seleciona a pré-release com a edição Remote. Confira o número de versão antes de preparar a máquina. [Releases do SetupVibe](https://github.com/promovaweb/setupvibe/releases).

### Debian, Ubuntu, macOS e Omarchy

Na VPS, entrar por SSH ou pelo console do provedor. No Mac ou no Omarchy, abrir o terminal do usuário habitual. No Debian do WSL ou do QEMU, executar estes passos **dentro do convidado**. Em uma pasta de trabalho gravável, com `sh`, `curl`, certificados de CA, `mktemp` e `sha256sum` ou `shasum` disponíveis:

```bash
curl --proto '=https' --tlsv1.2 -fL -o install-setupvibe.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_INSTALL_DRY_RUN=1 sh install-setupvibe.sh
sh install-setupvibe.sh
setupvibe --version
setupvibe --help
```

Para reproduzir uma instalação, informe a versão com `SETUPVIBE_VERSION=2.0.0-dev.35` no ambiente do instalador. A prévia imprime versão, URL, checksum e destino. O script verifica o SHA-256 antes de instalar. Com `cosign`, versões a partir de `2.0.0-dev.13` exigem o bundle `SHA256SUMS.sigstore.json` da tag exata e recusam a instalação quando ele não baixa ou não corresponde ao workflow de release; as tags `2.0.0-dev.1` a `2.0.0-dev.12` avisam e seguem só pelo hash. O usuário comum recebe `~/.local/bin/setupvibe`; root instala em `/usr/local/bin/setupvibe`. Se `setupvibe` ainda não estiver no PATH, rode pelo caminho impresso. Para a sessão do usuário comum, use `export PATH="$HOME/.local/bin:$PATH"`. Em imagens Debian mínimas, instalar `ca-certificates` e `curl` pelo APT com privilégios administrativos antes do download. [Instalador Unix](../install.sh).

### Windows nativo e host do WSL

No PowerShell do usuário que usará o produto, em uma pasta gravável:

```powershell
$origem = 'https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1'
$arquivo = Join-Path $PWD 'install-setupvibe.ps1'
Invoke-WebRequest -Uri $origem -OutFile $arquivo
Get-Content $arquivo
& $arquivo
$setupvibe = Join-Path $env:LOCALAPPDATA 'Programs\SetupVibe\setupvibe.exe'
& $setupvibe --version
& $setupvibe --help
```

O script instala o arquivo Windows x64, compara o SHA-256 e inclui o diretório no PATH do usuário. Em outro terminal já aberto, use o caminho completo ou abra uma nova sessão. Se a política da máquina impedir a execução de scripts, use o download manual abaixo conforme as permissões locais. O mesmo `.exe` atende Windows e, no desenho proposto, a gestão do WSL. A distro recebe o arquivo Linux. [Instalador PowerShell](../install.ps1).

### Download manual e recuperação

Na página da mesma release, baixar `SHA256SUMS` e o arquivo `setupvibe-linux-{x64,arm64}`, `setupvibe-darwin-{x64,arm64}` ou `setupvibe-windows-x64.exe` correspondente. Comparar a linha do nome exato com `sha256sum ARQUIVO` no Linux, `shasum -a 256 ARQUIVO` no Mac ou `Get-FileHash -Algorithm SHA256 ARQUIVO` no PowerShell. Com hashes iguais, copiar para o destino acima com o nome `setupvibe` e modo 0755 em Unix, ou `setupvibe.exe` no Windows. Para instalação offline, transferir o binário e os comprovantes da mesma versão. O preparo posterior ainda precisa de fontes de pacotes acessíveis ou cache íntegro. Em falha de rede, arquitetura ou checksum, manter o executável anterior e repetir a obtenção. Para reproduzir uma versão específica, usar seus assets por tag.

## Preparar uma VPS com a edição Remote

Com o script obtido acima, execute `SETUPVIBE_CHANNEL=beta sh install-setupvibe.sh --edition remote` no console da VPS. Confira a versão com `setupvibe --version`. Como root, coloque a chave **pública** de quem vai usar a máquina em `./dev.pub` e rode:

```bash
setupvibe remote init --user dev --ssh-key ./dev.pub --dry-run
setupvibe remote init --user dev --ssh-key ./dev.pub
```

No terminal, o comando pede a senha da conta nova. Em automação, forneça uma linha pelo stdin com `--password-stdin`. Para uma conta nova que usa chave SSH e precisa de sudo sem senha, escolha `--nopasswd` explicitamente. Ao repetir, o comando preserva o UID, a senha e as chaves já autorizadas. Entre por SSH como `dev` para conferir:

```bash
setupvibe remote doctor --json
setupvibe remote tailscale status
setupvibe remote tailscale login
setupvibe remote install node php --dry-run
```

O login interativo mostra o QR e a URL no terminal. Na TUI, abra Tailscale e use `l` quando o dispositivo aguardar conexão. No modo automático, o resultado distingue o serviço pendente, a autorização da pessoa e a aprovação do dispositivo pela administração da tailnet.

Depois do pareamento, publique um serviço de loopback com `setupvibe remote tailscale serve add --port 3000 --path /app`. Confira com `setupvibe remote tailscale serve list` e retire a rota com `setupvibe remote tailscale serve remove --path /app`. HTTPS exige suporte a certificados no provedor da tailnet. Para servir HTTP dentro de uma rede privada de laboratório, passe `--http` tanto ao adicionar quanto ao remover.

## Primeira configuração na pré-release 2.0.0-dev.34

Nessa pré-release o registro aceita `desktop`, `server` e `omarchy`. Na VPS de desenvolvimento, no Mac, no Windows ou no Debian já instalado no WSL, o caminho atual usa `desktop`. No Omarchy use `omarchy` em cada linha. Para a VPS atual, entrar com um usuário comum com acesso a sudo. O atual `desktop init` recusa root. Se a imagem só forneceu root, criar o usuário de trabalho pela administração da VPS antes deste fluxo.

```text
setupvibe desktop system
setupvibe desktop init --dry-run
setupvibe desktop init
setupvibe desktop doctor --json
setupvibe desktop list
setupvibe desktop tui
```

O `desktop init` dessa pré-release instala os itens marcados `initOnly`, pergunta a identidade Git quando aplicável e registra a inicialização. A base completa, a criação do usuário durante o preparo e o percurso de rede descritos a seguir são requisitos para a próxima edição. O antigo `auto` pode selecionar todo o inventário quando executado sem perfil. O nome `server` seleciona o produto de operação com recursos de segurança e Swarm. [Implementação do init](../shared/commands/init.ts) e [guia da pré-release](user/01-instalacao-e-primeiro-uso.md).

## Primeira configuração especificada

Os exemplos desta seção são contratos para implementação. O instalador continua responsável por colocar o binário no PATH. `init` prepara a máquina mesmo quando ela já contém parte da base. `install` recebe um ou mais itens escolhidos. Cada etapa imprime o alvo efetivo, o que existe, o que será modificado, o resultado e o comando para continuar.

| Onde a pessoa começa | Primeiro comando | Perguntas e comportamento | Como concluir |
| --- | --- | --- | --- |
| VPS Debian ou Ubuntu via SSH/console | `setupvibe remote init` | Selecionar ou criar o usuário de trabalho, conferir chave pública e sudo, configurar Git e instalar a base do manifesto. A sessão administrativa transfere as etapas de usuário para o HOME correto. | Entrar como o usuário de trabalho, rodar `setupvibe remote doctor`, abrir `setupvibe remote tui`. |
| Terminal do macOS | `setupvibe macos init` | Usar o usuário da sessão, detectar pré-requisitos nativos e mise, pedir senha no prompt nativo quando necessário. | Abrir novo shell, rodar `setupvibe macos doctor`, escolher runtimes. |
| PowerShell no Windows | `setupvibe windows init` | Preservar perfil, descobrir serviços e provedores, pedir UAC por operação; instalar Git, OpenSSH cliente, Tailscale e kit pequeno. | Abrir novo PowerShell, rodar `setupvibe windows doctor` e testar o pareamento com a VPS. |
| PowerShell no host do WSL | `setupvibe wsl init` | Detectar suporte a WSL 2, habilitar dependências e retomar após reinício. Oferecer Debian como distro de desenvolvimento e confirmar instância. | Instalar/adotar Debian, rodar Remote dentro dele, conferir os dois diagnósticos. |
| Terminal do Omarchy | `setupvibe omarchy init` | Identificar Omarchy, levantar mise, runtimes e configurações existentes, apresentar apenas complementos. | Rodar `setupvibe omarchy doctor`. Kit e QEMU entram por escolha no menu. |

### VPS limpa em modo interativo

1. Conferir distro, CPU, disco, locale, rede, relógio, privilégios, sessão de acesso e origem do binário. Mostrar a edição Remote quando a máquina for uma VPS de desenvolvimento Debian/Ubuntu. O acesso via SSH ou ausência de tela, isoladamente, não define o papel de uma máquina existente.
2. Solicitar o nome do usuário quando ausente. Validar o nome, verificar se o usuário é de login e pode receber um shell, exibir UID, HOME e grupos do usuário existente e oferecer adoção. Um usuário comum com sudo pode preparar o próprio ambiente. Se o usuário atual não pode administrar o sistema, indicar qual parte exige o administrador.
3. Instalar a base nativa e garantir grupo sudo. Habilitar uma forma efetivamente utilizável de sudo para o novo usuário. Se a política exige senha, defini-la pelo mecanismo nativo interativo ou por credencial protegida no provisionamento. Ingresso no grupo sozinho não comprova que o usuário consegue elevar privilégios. Validar em nova sessão. Preservar o acesso SSH que já funciona.
4. Como usuário de trabalho, preparar o mise, Git, Zsh, Starship e complementos definidos na base. Como administrador, preparar pacotes e serviço Tailscale. Mostrar URL temporária de autorização, com QR na TUI. Em ambiente sem navegador, aprovar de outro dispositivo. Detectar expiração e distinguir autenticação da pessoa de aprovação do dispositivo pela tailnet.
5. Executar `doctor` ao final. Mostrar componentes conformes, etapas interrompidas, dependências externas pendentes e a próxima ação. Entrar novamente como usuário comum. Rodar `setupvibe remote install node php --dry-run`, conferir o plano, repetir sem `--dry-run` e verificar os itens com `setupvibe remote check`.

### Preparação por parâmetros ou arquivo

```bash
setupvibe remote init --user dev --ssh-key ./dev.pub --dry-run
setupvibe remote init --config ./respostas.json --non-interactive --yes
setupvibe remote doctor --json
```

Exemplo de `respostas.json` para o contrato proposto, aproveitando os campos já usados pelo `auto`:

```json
{
  "user": "dev",
  "sshKey": "./dev.pub",
  "git": { "name": "Equipe de desenvolvimento", "email": "dev@example.org" }
}
```

A chave citada é pública e deve estar acessível no alvo. A sessão precisa de privilégios adequados para a fase de sistema e de uma forma de sudo utilizável pelo usuário. Um executor sem TTY usa credenciais fornecidas por canal protegido ou relata a ação humana pendente. O SetupVibe lê a credencial de matrícula do Tailscale de `TAILSCALE_AUTHKEY` quando fornecida, valida sucesso e a descarta. Sem credencial, o modo automático devolve a pendência de autorização e aceita retomada. Flags prevalecem sobre variáveis específicas, depois arquivo, depois valores padrão. Dados obrigatórios ausentes em modo automático resultam em erro identificável antes de modificar a máquina. Senhas, chaves privadas e URLs temporárias ficam fora do arquivo exportado e dos logs.

### Configurar a interface de trabalho

O CLI executa na máquina onde o binário foi chamado. Para usar a TUI da VPS a partir do computador pessoal, abrir uma sessão SSH com terminal interativo e chamar `setupvibe remote tui`. Para um agente que já roda na VPS, configurar o cliente MCP com o executável no PATH desse agente ou usar o caminho absoluto instalado, especialmente em sessões sem shell de login. O contrato novo fixa a edição no início da sessão:

```json
{
  "mcpServers": {
    "setupvibe": {
      "command": "/usr/local/bin/setupvibe",
      "args": ["remote", "mcp"]
    }
  }
}
```

No Windows, usar o caminho de `setupvibe.exe` e os argumentos `["windows", "mcp"]`; no Mac, o prefixo é `macos`. Na versão atual usar um prefixo já registrado. Para um cliente local controlar uma VPS, configurar transporte stdio via SSH em modo sem TTY, por exemplo `ssh -T dev@vps /usr/local/bin/setupvibe remote mcp` no contrato novo. Validar primeiro conexão por chave e caminho do binário. Uma sessão MCP recebe somente mensagens do protocolo em stdout. O cliente lista as ferramentas e consulta `system` e `doctor` antes de pedir qualquer aplicação.

## Aceite da primeira entrega

Em cada alvo suportado, guardar SO/versão/CPU, versão e hash do binário, caminho efetivo, resultado do primeiro `init`, do segundo e do `doctor`. O segundo `init` preserva usuário, chaves, grupos, PATH e configuração local. Remover deliberadamente um componente gerenciado em máquina de teste deve fazê-lo reaparecer como pendente no diagnóstico. Uma instalação parcialmente aplicada deve retomar do último passo verificado. Um namespace incompatível deve explicar o alvo correto antes do primeiro efeito. Só publicar exemplos do novo contrato depois que o binário empacotado passar pelo roteiro.
