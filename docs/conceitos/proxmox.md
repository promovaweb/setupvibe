# Proxmox

O módulo Proxmox liga o SetupVibe a um ou mais servidores Proxmox VE. Ele mostra os nós, as VMs, os contêineres LXC e o armazenamento e controla a energia de cada máquina, pelo CLI, pela TUI, pela interface web, pela API e pelo MCP.

O módulo existe nas edições `remote`, `omarchy`, `linux` e `server`. As edições `macos`, `windows` e `wsl` não registram o grupo `proxmox`.

## O que o módulo faz

| Assunto | O que você vê ou faz | Command |
| --- | --- | --- |
| Conexões | cadastra, lista, testa e remove servidores | `proxmox connection` |
| Nós | estado, CPU, memória, disco e tempo ligado | `proxmox nodes` |
| VMs e contêineres | lista com filtros e os dados completos de uma máquina | `proxmox guests` e `proxmox guest show` |
| Armazenamento | uso e estado em cada nó | `proxmox storage` |
| Energia | liga, desliga, reinicia, suspende, retoma e para à força | `proxmox guest start`, `shutdown`, `reboot`, `suspend`, `resume` e `stop` |

Suspender e retomar valem só para VMs. Um modelo de VM ou de contêiner aparece na lista e não tem ação de energia.

Toda ação de energia mostra um plano com `--dry-run`, pede confirmação e acompanha a tarefa no Proxmox até o fim. O resultado traz o UPID, o identificador da tarefa. Parar à força corta a energia na hora e, por isso, exige o número da máquina em `--confirm`.

## Pela API ou no próprio nó

| Modo | Quando usar | O que precisa |
| --- | --- | --- |
| API | o Proxmox está em outra máquina, na rede ou na tailnet | endereço `https`, identificador e segredo de um token |
| Local | o SetupVibe roda no próprio nó do Proxmox | o programa `pvesh`, como root ou com uma regra de sudo |

No modo API, a porta padrão é 8006. No modo local, um usuário comum precisa desta regra em `/etc/sudoers.d/`, porque o SetupVibe chama o `pvesh` com `sudo -n`, sem pedir senha:

```text
<user> ALL=(root) NOPASSWD: /usr/bin/pvesh
```

O serviço web usa a conta que o executa. Para o modo local funcionar na web e no MCP por HTTP, é essa conta que precisa ser root ou ter a regra.

## Criar o token com a permissão mínima

Um token de API com permissões próprias limita o que o SetupVibe alcança. Quatro privilégios bastam:

| Privilégio | Para que serve |
| --- | --- |
| `VM.Audit` | ler as VMs, os contêineres e a configuração deles |
| `VM.PowerMgmt` | ligar, desligar, reiniciar, suspender, retomar e parar |
| `Datastore.Audit` | ler o armazenamento e o uso |
| `Sys.Audit` | ler o estado e os recursos dos nós |

No terminal do Proxmox, crie um papel com esses privilégios, crie o token e dê o papel a ele:

```bash
pveum role add SetupVibe --privs "VM.Audit VM.PowerMgmt Datastore.Audit Sys.Audit"
pveum user token add root@pam setupvibe
pveum acl modify / --tokens 'root@pam!setupvibe' --roles SetupVibe
```

O segundo comando mostra o segredo uma única vez. Copie na hora. Para só consultar, sem controlar a energia, deixe `VM.PowerMgmt` de fora.

Pela interface do Proxmox, o caminho é **Datacenter**, **Permissions**, **API Tokens**, **Add**. Os papéis prontos `PVEAuditor` e `PVEVMUser`, sugeridos nas telas do SetupVibe, também funcionam, mas `PVEVMUser` libera mais do que a energia.

## Cadastrar o servidor

O segredo entra por uma variável de ambiente, pela entrada padrão ou pela credencial `proxmox.<nome>` que já está no cofre. Ele nunca é aceito como argumento, para não ficar no histórico do shell.

```bash
read -rs PVE_TOKEN && export PVE_TOKEN
setupvibe linux proxmox connection add casa --url https://pve.exemplo.com:8006 --token-id 'root@pam!setupvibe' --token-env PVE_TOKEN
unset PVE_TOKEN
setupvibe linux proxmox connection test casa
```

Use aspas simples no identificador do token: sem elas, o shell interativo tenta interpretar o `!`.

No próprio nó, basta o nome da conexão:

```bash
setupvibe server proxmox connection add pve1 --local
```

## Onde fica o segredo

- O segredo do token fica no cofre cifrado, `~/.setupvibe/credentials.json`, com o nome `proxmox.<nome>`.
- O endereço, o identificador do token e a data do último teste ficam em `~/.setupvibe/service.db`, sem o segredo.
- O CLI, a TUI, a web, a API e o MCP nunca devolvem o segredo.
- `proxmox connection remove` apaga a conexão e o segredo. O Proxmox e as máquinas ficam intactos, e o token continua existindo lá até você apagar.

Cadastrar um servidor com o segredo pela API exige a sessão da web. A chave da API lê os dados e pede ações, mas não grava token. No MCP, o segredo nunca passa pela chamada.

## Certificado TLS

O Proxmox cria um certificado próprio, que o SetupVibe recusa por padrão. Há duas saídas:

- **Instalar um certificado válido** no Proxmox, o caminho recomendado.
- **Aceitar sem verificar**, com `--insecure` no cadastro. A conexão guarda essa escolha e mostra um aviso permanente.

Sem a verificação, alguém no meio do caminho pode se passar pelo servidor e receber o token. Use `--insecure` só numa rede de confiança.

## Usar no dia a dia

```bash
setupvibe linux proxmox nodes
setupvibe linux proxmox guests --status running
setupvibe linux proxmox guest show 100
setupvibe linux proxmox guest shutdown 100 --dry-run
setupvibe linux proxmox guest shutdown 100 --yes
```

Com uma só conexão, `--connection` é opcional. Com várias, as listas reúnem todas, e uma conexão com falha não esconde as outras.

Na TUI, abra o módulo com `tui --tab proxmox`. Na web, o endereço é `/proxmox`.

## O que fica para depois

Esta versão lê os servidores e controla a energia. Criar e clonar máquinas, snapshots, backups e a configuração de redes ficam para as próximas versões. Até lá, use a interface do Proxmox para essas tarefas.

## Para onde ir agora

- Veja as telas da TUI em [A TUI](../user/04-a-tui.md#proxmox) e as da web em [Serviço, interface web, API e MCP por HTTP](../user/12-servico-web-api-e-mcp.md#proxmox-na-web).
- Consulte cada command e option no [índice de commands](../comandos/README.md#proxmox).
- Leia sobre o cofre em [Configuração](configuracao.md).

Voltar para [Conceitos](README.md) ou para a [documentação principal](../README.md).
