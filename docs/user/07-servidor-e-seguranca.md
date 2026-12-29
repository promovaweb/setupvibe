# Servidor e segurança

Este capítulo trata da edição Server, mantida para máquinas de operação com
Docker Swarm e módulo de segurança. Para uma VPS de desenvolvimento, use a
Remote, cujo preparo está no começo do capítulo
[Instalação e primeiro uso](01-instalacao-e-primeiro-uso.md): ela cria a conta
de trabalho, instala o stack escolhido e não traz Swarm nem o módulo de
segurança.

O Server aceita root em Linux. O instalador `install-server.sh` instala
`setupvibe` e cria o link `setupvibe-server` para automações existentes. Em
uma máquina com sessão gráfica, a edição Server pede confirmação antes de
alterar UFW, fail2ban e o acesso SSH. Em script, revise o plano com
`--dry-run` e passe `--confirm-security` para aplicar.

Um VPS novo começa como root, sem usuário de trabalho, sem firewall e com SSH
aceitando senha. Antes de clonar o primeiro projeto, essa máquina precisa de
quatro coisas na ordem certa: um usuário que não seja root, a chave dele no
lugar, o firewall fechado e o SSH só por chave. O SetupVibe faz as quatro com a
edição server, que é separada da linux de propósito.

A edição server instala só o que uma máquina de operação usa: Docker, Portainer,
Ansible, GitHub CLI, Tailscale, servidor SSH, as CLIs de agente, shell e tmux. Ela
não traz PHP, Ruby, Go nem os aplicativos gráficos da linux. O que as duas
compartilham é a pasta `~/.setupvibe/`, o prefixo `SETUPVIBE_` e a tabela de exit
codes.

![Início da TUI da edição Server: cartões dos módulos com o resumo de cada um e o próximo passo](../images/tui/server-inicio.png)

## Instalar a edição server

O installer é o mesmo, com a edição escolhida na linha de comando:

```bash
curl --proto '=https' --tlsv1.2 -fsSL https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh | sh -s -- --edition server
```

Também existe o endereço que já chega com a edição escolhida:

```bash
curl --proto '=https' --tlsv1.2 -fsSL https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install-server.sh | sh
```

A verificação é a mesma da linux: versão lida de `version.json`, binário do
release, `SHA256SUMS` e assinatura Sigstore quando o `cosign` existe. A edição
server roda em Ubuntu e Debian. Em macOS, o installer recusa com
11, `UNSUPPORTED_SYSTEM`.

Para preparar o Server e manter a Linux como edição padrão, use o
prefixo `setupvibe server` nos comandos. Para mudar o padrão da conta, use
`setupvibe edition set server`.

## Usuário de trabalho

Para criar um usuário de trabalho com sudo e chave SSH no Server, execute:

```bash
setupvibe server user create deploy --sudo --ssh-key ~/.ssh/id_ed25519.pub
```

Confira a ficha com `setupvibe server user list deploy --json`. O campo `data.account` inclui os grupos e o estado e os prazos da senha que o Linux permite consultar. Para listar todas as contas, omita o nome.

O padrão é criar um usuário comum. Digite a senha local e confirme-a quando o CLI pedir. Para conceder sudo a um usuário
existente, use `setupvibe server user sudo deploy`. Acrescente `--nopasswd`
para conceder sudo sem senha. Abra uma nova sessão para carregar os grupos.

A permissão de sudo sem senha criada pelo `auto` é temporária. Com
`user create --nopasswd`, ela fica até você removê-la:

```bash
setupvibe server user nopasswd deploy --remove
```

A regra fica em `/etc/sudoers.d/90-setupvibe-deploy`. Outras regras em
`/etc/sudoers.d/` são preservadas.

![Usuários na edição Server: contas Linux e checklist do usuário de trabalho](../images/tui/server-usuarios.png)

![Ficha de ana com UID, diretório pessoal, grupos e regras sudo](../images/tui/server-ficha.png)

## Módulo de segurança

`security apply` configura o UFW para negar conexões de entrada, liberando SSH
e as portas do Swarm quando você usa `--swarm` no servidor. O módulo também
configura o jail `sshd` do fail2ban e as atualizações automáticas de segurança
em Debian e Ubuntu. Para fixar o fuso usado pela sincronização de horário,
informe `--timezone`.

O SSH muda para login só por chave com `/etc/ssh/sshd_config.d/10-setupvibe.conf`
apenas quando o usuário atual já tem uma chave autorizada. O arquivo passa por
`sshd -t` antes de o serviço recarregar. O arquivo define
`PasswordAuthentication no` para desativar o acesso por senha.

```bash
setupvibe server security apply --dry-run
setupvibe server security apply --timezone America/Sao_Paulo
```

Antes da primeira mudança, o módulo registra em
`~/.setupvibe/state/security.json` se o UFW e o fail2ban estavam ativos e quais
arquivos dele já existiam. Esse registro é o que permite desfazer sem adivinhar:

```bash
setupvibe server security remove
```

O `remove` apaga os arquivos que o SetupVibe criou, desliga o fail2ban e o UFW
quando eles estavam desligados antes e apaga o registro. Os pacotes continuam
instalados. Os arquivos preexistentes são preservados. Sem registro, o
comando sai com 3, `CONFIG`.

![Categoria Segurança com as ferramentas de proteção disponíveis na edição Server](../images/tui/server-seguranca.png)

## O fluxo de um VPS novo

A sequência abaixo parte de uma máquina que acabou de subir, com a sua chave já
na mão. O `auto` cria o usuário, continua como ele, instala a seleção da edição
server e inicia o Swarm como manager.

```bash
curl -fsSL https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install-server.sh \
  | sh -s -- auto --user deploy --ssh-key ~/.ssh/id_ed25519.pub \
    --manager --advertise-addr 10.0.0.1:2377
```

O endereço anunciado precisa ser o que os outros nós alcançam. O `auto` remove a
regra temporária de sudo no fim, salvo `--keep-nopasswd`. O módulo de segurança
entra automaticamente na edição server e na linux exposta.

Para juntar um worker, peça o token no manager e passe para a máquina nova:

```bash
TOKEN=$(ssh deploy@10.0.0.1 setupvibe server swarm token)
curl -fsSL https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install-server.sh \
  | sh -s -- auto --user deploy --ssh-key ~/.ssh/id_ed25519.pub \
    --join "$TOKEN" --advertise-addr 10.0.0.2:2377
```

`swarm token manager` devolve o token de manager. A option `--rotate` troca o token de
worker antes de imprimir. Com `--encrypted-network`, a rede overlay do Swarm
cifra o tráfego. Para fornecer o token sem escrevê-lo na linha de comando,
use a variável `SETUPVIBE_SWARM_TOKEN`.

## Portainer e portas publicadas

Nas variantes remotas, o `auto` sobe o [Portainer](../itens/devops/portainer.md)
como stack no Docker Swarm ([Docker](../itens/devops/docker.md)), prende o
acesso e grava `"ip": "127.0.0.1"` em `/etc/docker/daemon.json` quando o arquivo
não tem endereço. Docker escreve as próprias regras de iptables e não passa pelo
UFW. Uma porta publicada sem esse cuidado ficaria aberta para a internet. Chegue
ao Portainer por túnel SSH ou pela tailnet.

O `doctor` lista cada container que publica uma porta em todas as interfaces e mostra o
comando para prender a porta ao localhost. Para abrir só uma porta, publique com
`-p 127.0.0.1:PORTA:PORTA` e alcance pelo túnel ou pelo Tailscale.

Para acompanhar e operar stacks do Swarm no dia a dia, use `setupvibe server docker stacks`
e `setupvibe server docker stack show|candidates|adopt|release|graph|save|deploy|remove`
(também disponíveis na coleção **Stacks** da TUI e da web e no MCP). Cada stack adotada
fica registrada na tabela `managed_stacks` do `service.db` apontando para o próprio arquivo
fonte em disco, editado no lugar com trava `--base-sha256` e até 10 versões anteriores em
`~/.setupvibe/stacks/<nome>/versions/` (permissões `0700`/`0600`); stacks criadas pelo
SetupVibe ficam em `~/.setupvibe/stacks/<nome>/stack.yml` e a stack `portainer` usa
`~/.setupvibe/portainer/stack.yml`. Stacks sem arquivo fonte ficam em modo somente leitura,
e remover uma stack adotada nunca apaga o arquivo fonte.

## Acesso remoto

Três itens resolvem o acesso de trabalho: `openssh-server`, `tailscale` e
`mosh`. O Tailscale entra com a auth key da variável `TAILSCALE_AUTHKEY`.
Depois da entrada na tailnet, `--tailscale-ssh` ativa o SSH do Tailscale.

```bash
setupvibe server auto --profile remoto --tailscale-authkey "$TAILSCALE_AUTHKEY" --tailscale-ssh
```

Com o SSH só por chave, a primeira conexão precisa acontecer depois de a chave
estar no `authorized_keys`. O `ssh copy-id` faz isso antes de o módulo de
segurança entrar:

```bash
setupvibe server ssh copy-id deploy@203.0.113.10
```

![Máquina local e dispositivo da tailnet com seus endereços Tailscale](../images/tui/server-tailscale.png)

### Gerenciar o Tailscale pelo SetupVibe

Na Remote, na Server, na Linux e na Omarchy, o grupo `tailscale` cuida da
máquina na tailnet depois da entrada. Os mesmos commands rodam pela TUI (seis
visões trocadas por `Tab`), pela web (submenu do Tailscale) e pelo MCP (tool
`tailscale_manage`). Toda escrita aceita `--dry-run` e mostra o comando do
Tailscale antes de rodar.

Para publicar um serviço local só para a tailnet, use o Serve. O padrão é
HTTPS na porta 443; `--http` usa HTTP e `--tcp` encaminha uma porta TCP
inteira, com `--listen`:

```bash
setupvibe server tailscale serve list
setupvibe server tailscale serve add --port 3000 --dry-run
setupvibe server tailscale serve add --port 5432 --tcp --listen 5432
setupvibe server tailscale serve remove --path /
```

O plano do primeiro `add` diz o endereço e o comando:

```text
Publish http://127.0.0.1:3000 at https://maquina-exemplo.tailnet-exemplo.ts.net inside the tailnet
tailscale serve --bg --https=443 --set-path=/ http://127.0.0.1:3000
```

Para abrir um endereço HTTPS na internet, use o Funnel. Ele exige que a
política da tailnet libere o atributo `funnel` e a confirmação
`--confirm-public`, que nomeia a URL e a porta que ficam públicas. Sem o
atributo, o command sai com o código 3 e diz a quem pedir:

```bash
setupvibe server tailscale funnel list
setupvibe server tailscale funnel on --listen 443 --confirm-public
setupvibe server tailscale funnel off --listen 443
```

Para abrir o próprio SetupVibe pelo nome da máquina na tailnet, ligue o
Painel. Ele publica o serviço em `https://<máquina>.<tailnet>.ts.net` com o
Tailscale Serve, em HTTPS 443, só para as máquinas da tailnet e nunca com o
Funnel. O serviço precisa estar rodando, a tailnet precisa ter MagicDNS e
HTTPS ligados e o endereço não pode estar aberto no Funnel. Se o endereço já
atende outro destino, o command para com o código 2 e nomeia o destino;
`--replace` confirma a substituição. Quando a porta do serviço muda, `status`
mostra o desalinhamento e um novo `on` corrige, sem escrita automática. O
`off` remove só a entrada do painel:

```bash
setupvibe server tailscale panel status
setupvibe server tailscale panel on --dry-run
setupvibe server tailscale panel on
setupvibe server tailscale panel off
```

Com o Painel ligado, `service url` e a URL do MCP passam a mostrar primeiro o
endereço da tailnet. O login, o cookie seguro, a checagem de origem e o canal
ao vivo funcionam atrás do proxy, porque o serviço confia no
`X-Forwarded-Proto` e no `X-Forwarded-Host` que chegam do loopback. A TUI e
a web têm a visão Painel no módulo Tailscale.

As preferências do nó ficam em `tailscale prefs`, e `tailscale set` muda uma
ou mais de uma vez. Ligar o exit node, desligar o Tailscale SSH e ligar o
shields up pedem `--confirm-sensitive`:

```bash
setupvibe server tailscale prefs
setupvibe server tailscale set --accept-routes on --auto-update on
setupvibe server tailscale set --ssh off --confirm-sensitive --dry-run
```

`tailscale up` reconecta a máquina. `down` e `logout` derrubam o acesso pela
tailnet, inclusive o SSH e a web abertos por ela, e por isso pedem
`--confirm-disconnect`. Com `--after`, o command espera alguns segundos em
segundo plano antes de rodar, para a resposta chegar antes da queda:

```bash
setupvibe server tailscale up
setupvibe server tailscale down --confirm-disconnect --after 5
setupvibe server tailscale logout --confirm-disconnect --dry-run
```

Se a mudança pede permissão do operador, rode uma vez
`sudo tailscale set --operator=$USER`. As options completas estão na
referência do CLI da edição (`setupvibe server --skill cli`).

### Uma credencial para a rede e as outras máquinas

Na máquina principal, a que você usa para administrar as outras, ligue uma
[credencial do Tailscale](../conceitos/tailscale-credencial.md): um cliente
OAuth com escopo `all`, que não vence, ou um token de API, que vence de 1 a 90
dias. Ela fica cifrada no cofre e nunca vai para um servidor.

```bash
setupvibe server tailscale credential connect
setupvibe server tailscale network prepare
setupvibe server tailscale devices
```

Com ela, a lista de [Máquinas](../conceitos/maquinas.md) instala o Tailscale
nas suas VPS de uma vez, cada uma com uma chave de uso único que vence em 1
hora. Confirme a identidade de cada máquina antes:

```bash
setupvibe server machines add vps-1 --address 192.0.2.10 --user deploy --tag staycloud
setupvibe server machines trust vps-1
setupvibe server machines tailscale install --tag staycloud --dry-run
```

O SetupVibe não fecha porta nem muda o firewall. Depois que as máquinas
usarem o endereço da rede Tailscale, feche o SSH público você mesmo.

## Conferir o servidor

Depois da instalação, a conferência é a mesma da linux, com o binário da
edição server:

```bash
setupvibe server check
setupvibe server doctor
```

O `doctor` mostra o estado do Swarm, das portas publicadas, do firewall e dos
itens. O `report` gera o Markdown para uma issue quando a falha precisa de
investigação pelo suporte.

Para acompanhar o servidor pelo navegador, instale o serviço com
`setupvibe server service install`. Na Server, a unit roda como root e a porta
padrão é a 7373, sem TLS próprio: abra a interface pelo endereço do Tailscale
ou atrás de um proxy com HTTPS. O capítulo
[Serviço, web, API e MCP por HTTP](12-servico-web-api-e-mcp.md) mostra a
primeira execução, a API e as permissões.

## Se algo der errado

| Sintoma | Exit code | O que fazer |
| --- | --- | --- |
| sessão gráfica sem confirmação | 2 `USAGE` em automação | revise o plano e passe `--confirm-security` |
| sudo pede senha sem terminal | 13 `SUDO_PASSWORD` | crie a regra com `user nopasswd` ou rode no terminal |
| `security remove` sem registro | 3 `CONFIG` | o módulo não foi aplicado por este binário; confira o estado à mão |
| parte dos passos falhou | 10 `PARTIAL` | leia o log e rode `doctor` |
| edição linux já preparada | 2 `USAGE` | rode `self uninstall` antes de instalar a server |

## Próximo passo

O capítulo [Agentes de IA e MCP](08-agentes-e-mcp.md) mostra como um agente
consulta o estado do servidor e executa o SetupVibe por protocolo.
