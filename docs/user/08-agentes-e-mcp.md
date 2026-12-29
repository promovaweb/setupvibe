# Agentes de IA e MCP

As ferramentas recebem `edition` com um dos sete valores: `remote`, `macos`,
`windows`, `wsl`, `omarchy`, `linux` ou `server`. Se omitir, vale a
edição indicada ao iniciar o MCP, como em `setupvibe remote mcp`, depois a
preferência salva pelo usuário e por fim a edição nativa do sistema (`windows`
no Windows, `macos` no Mac).

```json
{ "name": "check", "arguments": { "edition": "remote", "items": ["php"] } }
```

Um agente de código consegue ler um terminal, mas não consegue adivinhar o
estado de uma máquina. Se ele chama `setupvibe linux doctor` e interpreta texto, cada
versão do binário pode quebrar a leitura. O servidor MCP existe para isso: o
agente pergunta em protocolo, recebe um objeto com o mesmo envelope do `--json` e
decide pelo exit code.

O servidor roda dentro do mesmo executável sobre stdio e não escreve nada
além do protocolo em stdout. Diagnóstico vai para stderr. Veja também a visão
geral em [Serviço web e MCP](../conceitos/servico-web-e-mcp.md).

```bash
setupvibe remote mcp
```

## O que o servidor expõe

As tools comuns seguem os commands da edição: com o servidor iniciado como
`setupvibe <edição> mcp`, uma tool só aparece quando a edição tem o command, e o
schema só traz os campos que o command aceita. A WSL não tem `install`,
`remove`, `update` e `migrate`, a Omarchy não tem `migrate`, e `user`,
`ssh_key` e `nopasswd` do `init` só existem na Remote. Iniciado sem edição,
o servidor registra todas e recusa com 2, antes de rodar o CLI, a chamada que
pede um command ou um campo que a edição resolvida não tem. Todas as edições
registram 6 resources e 1 prompt. As edições Remote, macOS, Windows, WSL e
Omarchy acrescentam tools próprias, na seção
[Tools por edição](#tools-por-edição). As tools que executam o CLI
devolvem `{ exitCode, ok, command, data }` ou `{ exitCode, ok: false, error }`.
As tools nativas, como `logs` e `machine`, devolvem o objeto próprio.

| Tool | O que faz | Altera a máquina |
| --- | --- | --- |
| `about` | identidade e runtime do binário | não |
| `exit_codes` | tabela de exit codes | não |
| `skill` | documentação embutida, inteira ou por tópico | não |
| `config_list` | keys de `settings.json` em vigor | não |
| `config_get` | valor de uma key | não |
| `credentials_status` | nomes e origem da master key, sem valores | não |
| `system` | sistema, arquitetura, WSL, headless, IP público e variante | não |
| `list` | itens com o status neste sistema | não |
| `check` | itens instalados contra as versões fixadas | não |
| `health` | só os achados do SetupVibe no doctor | não |
| `doctor` | runtime e achados, com o comando que corrige | não |
| `report` | relatório em Markdown para uma issue | não |
| `logs` | execuções e os eventos de uma delas | não |
| `tailscale` | cliente local do Tailscale | não |
| `machine` | CPU, memória, discos, rede e processos | não |
| `install` | instala itens e dependências | só com `dry_run: false`; no Windows, as etapas de administrador pedem `confirm: true` |
| `remove` | remove itens do espaço do usuário | só com `dry_run: false` e `confirm: true` |
| `update` | atualiza itens com versão fixada nova | só com `dry_run: false` |
| `init` | pré-requisitos do SetupVibe | só com `dry_run: false`; no macOS e no Windows, as etapas de administrador pedem `confirm: true` |
| `migrate` | migra uma máquina do SetupVibe 1 | só com `dry_run: false` e `confirm: true` |

As tools que alteram a máquina fazem dry run por padrão. Para executar a
alteração, o agente precisa informar `dry_run: false`. Remoção e migração
exigem também `confirm: true`. No macOS e no Windows, `init` e `install` com
`dry_run: false` e sem `confirm` devolvem o plano com o campo `elevation`; com
`confirm: true`, repassam `--allow-elevation` ao CLI. As credenciais ficam fora das respostas.
A gravação de `settings.json` continua pelo CLI, para você confirmar a alteração.

## Tools por edição

Seis tools existem só nas edições que têm o recurso. Nenhuma é registrada com
`linux` ou `server`.

| Tool | Edições | O que faz |
| --- | --- | --- |
| `remote_tailscale` | `remote` | estado, `netcheck` e as rotas privadas do Tailscale Serve |
| `wsl_distro` | `windows`, `wsl` | `doctor`, `init` e as ações de `distro` no host Windows |
| `omarchy_qemu` | `omarchy` | `doctor`, `init`, a mídia Debian e as VMs do QEMU |
| `omarchy_pack` | `omarchy` | listar, mostrar, instalar, atualizar e remover componentes do pack Promovaweb |
| `edition_skills` | `remote`, `macos`, `windows`, `omarchy` | skills do catálogo por `agent` e `scope` |
| `edition_ecosystem` | `remote`, `macos`, `windows`, `omarchy` | o catálogo de CLIs da Promovaweb e a instalação de um deles |

`setupvibe <edição> mcp --list` mostra quais a edição registra: 123 tools na
Remote e na Omarchy, 120 na Linux e na Server, 32 na macOS, 27 na Windows e 21 na
WSL.

Essas tools recebem `edition` e um objeto `operation` com o campo `action`
e os campos daquela ação. Toda escrita começa em `dry_run: true`, que devolve
o plano do `--dry-run` do CLI. Para aplicar, o agente envia `dry_run: false`
e `confirm: true`, depois de mostrar o plano a você. Remover uma distro ou uma
VM exige também `confirm_name` igual ao nome. Sem isso, a tool devolve exit
code 2. Num sistema em que a edição não roda, inclusive o Windows Server, ela
devolve 11 sem montar o plano.

```json
{ "name": "wsl_distro", "arguments": { "edition": "windows", "operation": { "action": "provision", "name": "Debian", "user": "ana" } } }
```

A chamada acima devolve só o plano. A mesma chamada com `"dry_run": false` e
`"confirm": true` dentro de `operation` prepara a Remote na distro.

## Resources

Os resources permitem consultar o estado sem alterá-lo: o agente informa o
URI e recebe JSON ou Markdown.

| Resource | Conteúdo |
| --- | --- |
| `setupvibe://inventory` | a lista da edição, com itens, versões e métodos |
| `setupvibe://selection` | o que esta máquina selecionou, com versão e status |
| `setupvibe://about` | identidade e runtime em JSON |
| `setupvibe://exit-codes` | a tabela de exit codes em JSON |
| `setupvibe://skill` | a documentação embutida em Markdown |
| `setupvibe://skill/{topic}` | uma seção da documentação |

Os tópicos são os mesmos do `--skill`: `cli`, `tui`, `mcp`, `config`,
`exit-codes`, `troubleshooting`, `migration`, `inventory` e `reference`. Um
agente que recebe o binário sem o repositório lê a documentação inteira por um
desses URIs.

## O prompt `operate`

O prompt não executa nada. Ele monta a instrução inicial de um agente com o nome
e a versão do binário, a ordem de leitura e a tarefa recebida.

```json
{ "task": "descobrir por que o node está fora da versão fixada" }
```

A resposta é uma mensagem de usuário com a ordem de leitura e a tarefa. É a
forma de começar uma sessão sem repetir no prompt o que o binário já sabe.

## Listar antes de conectar

```bash
setupvibe remote mcp --list
setupvibe omarchy mcp --list --json
```

A lista mostra nome e descrição de cada tool, o URI de cada resource e o prompt,
na ordem de registro do servidor. Use-a para conferir o que a versão do
binário expõe antes de configurar um cliente.

## Configurar o cliente

O bloco mínimo aponta para o binário e para o subcommand `mcp`:

```json
{ "mcpServers": { "setupvibe": { "command": "setupvibe", "args": ["mcp"] } } }
```

Para fixar a edição do servidor, acrescente o prefixo aos argumentos, como em
`"args": ["remote", "mcp"]`. Sem prefixo, cada chamada usa a preferência
salva ou a edição nativa do sistema.

No OpenCode, o bloco fica na configuração do aplicativo:

```json
{ "mcp": { "setupvibe": { "type": "local", "command": ["setupvibe", "mcp"], "enabled": true } } }
```

O `mcp install` registra o servidor no Claude Code (`claude mcp add --scope
user`), no Codex (`codex mcp add`) e no OpenCode, com cópia de segurança do
arquivo antes de mesclar o bloco. O comando gravado leva a edição ativa, como
`setupvibe remote mcp`.

```bash
setupvibe remote mcp install --dry-run
setupvibe remote mcp install
```

O `mcp install` precisa de uma edição: no comando ou salva. No Linux, sem as
duas, ele sai com 15.

Agente que não está no `PATH` aparece como `not installed` e fica de fora. A
execução é idempotente: rodar de novo não duplica o que já está configurado.

## Um agente em ação

O exemplo junta as três leituras que um agente faz antes de agir.

1. **Entender o problema.** `check` com o item citado devolve `status` e
   `expected`. O `doctor` devolve os achados com o comando que corrige.
2. **Ver o que mudaria.** `install` com o padrão de dry run devolve `items` e
   `skipped`, sem alterar a máquina.
3. **Executar.** `install` com `dry_run: false` devolve `log` e `results`.
   O agente confere o `exitCode` antes de relatar sucesso.

Para remover, o mesmo caminho com `dry_run: false` e `confirm: true`. Para uma
máquina vinda do SetupVibe 1, use `migrate` na mesma sequência: dry run primeiro,
confirmação depois.

O agente deve tratar `exitCode` antes de `isError` e antes da mensagem. Um
`doctor` com achado de nível `fail` marca `isError` e devolve os achados junto,
com exit code 3. Ler apenas o `isError` omite o diagnóstico da falha.

## Skill do próprio binário

Além do protocolo, existe uma skill que ensina o agente a operar o SetupVibe
pelo CLI, com dry run, envelopes e exit codes. Ela é instalada pelo skills CLI:

```bash
setupvibe linux skill -- add https://github.com/promovaweb/setupvibe/tree/v2/linux/skills/setupvibe
```

Na edição server, o caminho termina em `server/skills/setupvibe-server`. Nas
edições com catálogo, as skills da Promovaweb entram por `skill install`, no
capítulo [Manutenção](06-manutencao.md), ou pela tool `edition_skills`. A
skill e o servidor MCP se complementam: a skill diz como conduzir o trabalho, o
servidor entrega o estado em objetos.

## MCP pela rede

O servidor deste capítulo roda por stdio, na máquina do agente ou por SSH. Nas
edições Remote, Linux, Omarchy e Server, o serviço do SetupVibe também responde
MCP por HTTP, numa URL com hash gerada por `setupvibe <edição> service mcp-url
--rotate`, com as tools de estatística e de Docker além das desta lista. Nessas
quatro edições, as cinquenta e quatro tools `proxmox_*` leem os servidores
[Proxmox](../conceitos/proxmox.md), baixam e apagam imagens, criam VMs e
containers, mudam recursos, discos, mídia de CD, ordem de boot, cloud-init e placas
de rede, controlam a energia das máquinas, criam snapshots, fazem, agendam e restauram backups, clonam, migram e
removem, por stdio e por HTTP. Nenhuma delas recebe senha: num container novo e no
cloud-init de uma VM, o agente envia só a chave pública. Nenhuma abre um console:
`proxmox_console` entrega o endereço e o command, e uma pessoa abre a sessão no
terminal, para a credencial dela não passar pela conversa.
`proxmox_network_action` muda a rede de um nó em duas etapas: grava a mudança e, em
outra chamada, aplica. Para aplicar, o agente envia o código da diferença que você
leu, e nada sai se ela mudou.
`proxmox_storage_config` lê os armazenamentos definidos, e `proxmox_storage_action`
os cria, altera e remove. Um Proxmox Backup Server, ou um CIFS com usuário, precisa de
senha: crie você mesmo, pelo CLI, pela TUI ou pela web, e não a escreva na conversa.
`proxmox_access` lê usuários, grupos, papéis, tokens e permissões, e
`proxmox_access_action` os muda. O agente não cria token, não define senha e não
executa o que pode tirar o acesso do SetupVibe ao servidor: ele mostra o plano, e você
faz a mudança.
`proxmox_firewall` lê o firewall do datacenter, dos nós e das máquinas, e
`proxmox_firewall_action` muda regras, grupos, aliases, conjuntos de IP e opções. O que
pode fechar a porta 8006 também fica com você: o agente mostra o plano e sugere a regra
que falta.
`proxmox_cluster` lê o cluster, as opções do datacenter e a alta disponibilidade, e
`proxmox_cluster_action` muda as opções, as máquinas vigiadas e os grupos. Criar um
cluster, entrar em um e remover um nó ficam com você: o agente mostra o `pvecm` para
rodar no nó, como root, e nunca pede a senha dele.
`proxmox_files` lê as imagens, os armazenamentos que recebem arquivos e os arquivos de
cloud-init, e `proxmox_files_action` envia, baixa, cria modelos e grava. O agente envia o
caminho de um arquivo da máquina do SetupVibe, nunca o conteúdo: não cole um arquivo de
cloud-init na conversa, porque ele pode ter senhas. Trocar um arquivo que existe e apagar
um em uso ficam com você.
`proxmox_disks` lê os discos físicos, o SMART e os pools dos nós, e `proxmox_disks_action`
inicializa um disco vazio e cria um pool. O agente mostra o modelo e o número de série de
cada disco e repete a série na execução, que é recusada se o disco for outro. Limpar um
disco e remover um pool ficam com você, porque os dados não voltam.
`proxmox_node` lê o estado, os serviços, as atualizações, os registros e as tarefas de um nó, e
`proxmox_node_action` age sobre um serviço que não é essencial, lê de novo a lista de pacotes e
muda o DNS e o fuso. Os registros chegam ao agente em poucas linhas e com os segredos ocultos.
Reiniciar ou desligar o nó, mexer num serviço essencial e instalar as atualizações ficam com
você, porque as máquinas e a própria conexão podem cair.
`proxmox_metrics` lê o histórico de uso de um nó, de uma máquina ou de um armazenamento, as
máquinas que mais usaram e a previsão de quando cada armazenamento enche. Só o resumo e a
tendência chegam à conversa, e o agente pede os pontos quando precisa deles, até 120 por
métrica. A previsão é uma estimativa: peça ao agente que diga isso ao citar uma data.
`proxmox_groups` lê os pools de recursos com membros e uso somado, as etiquetas em uso com as
regras do datacenter e o plano de seleção de um grupo, e `proxmox_groups_action` cria e edita
pools, põe e tira membros, põe e tira etiquetas e liga um grupo (sempre com plano por padrão
e `confirm: true` para executar). Desligar, parar, reiniciar ou suspender um grupo, remover um
pool e agir sobre um nó inteiro não existem no MCP: exigem confirmação digitada por uma pessoa
na CLI, na TUI ou na web.
Em todas as edições menos na `windows`, `ansible_projects` lê os projetos
[Ansible](../conceitos/ansible.md), com máquinas, nomes de segredos, senhas abertas e
diagnóstico, e `ansible_action` cria projetos, muda máquinas e variáveis, gera um segredo
novo, cifra um valor aberto e testa a conexão. O agente nunca vê o valor de um segredo nem
uma chave, porque tudo o que ele lê fica na conversa. Gravar uma senha sua, removê-la e
cuidar das chaves ficam com você, no CLI, na TUI ou na web.
Na Remote, na Server, na Linux e na Omarchy, `tailscale_network` lê a rede Tailscale pela
[credencial única](../conceitos/tailscale-credencial.md): a credencial sem o valor, as máquinas,
uma máquina, o plano da etiqueta `tag:setupvibe`, o plano de uma chave de entrada e a última
entrada desta máquina. `tailscale_network_action` só aprova uma máquina, com plano por padrão e
`confirm: true` para executar. Gravar a política, colocar esta máquina na rede, criar uma chave,
remover uma máquina, mudar o vencimento da chave e remover a credencial ficam com você, porque
podem cortar o acesso à rede ou levar um segredo para a conversa.
Nas mesmas edições, `machines` lê a lista de [Máquinas](../conceitos/maquinas.md) administradas
por SSH, uma máquina, as chaves públicas e o último estado guardado, sem abrir SSH, e
`machines_action` lê o estado agora ou instala o Tailscale em máquinas Debian e Ubuntu, com
plano por padrão. Nenhuma recebe senha, chave privada ou command livre. Adicionar, importar,
confirmar a identidade, cuidar das chaves e trocar o endereço ficam com você.
Voltar a um snapshot, apagar um snapshot, um
backup, um agendamento, uma imagem ou o volume de um disco, tirar a proteção de
um backup, restaurar por cima de uma máquina e remover uma máquina exigem também
`confirm_name`, com o nome, o volume, o ID ou o número digitado pela pessoa. O
capítulo [Serviço, web, API e MCP por HTTP](12-servico-web-api-e-mcp.md) mostra
como gerar, configurar e revogar essa URL.

## Limites

O servidor MCP não substitui o CLI para configuração. Ele também não executa
comando arbitrário: cada tool tem schema próprio, com campos tipados e
obrigatoriedade declarada. Um agente não consegue, por exemplo, gravar uma
credencial nem mudar uma key de `settings.json` por MCP.

## Próximo passo

O agente já consegue operar a máquina por protocolo. O capítulo
[Serviço, web, API e MCP por HTTP](12-servico-web-api-e-mcp.md) leva o mesmo
acesso para a rede, com a interface web, a API e o MCP por HTTP.
