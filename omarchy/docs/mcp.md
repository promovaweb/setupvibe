# MCP

Toda tool aceita o campo opcional `edition`, com `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`; as tools da edição aceitam só as edições que as registram. Sem o parâmetro, o servidor usa a edição salva pelo
usuário. Para fixar a edição padrão da conexão, inicie com
`setupvibe omarchy mcp` ou com o prefixo da edição desejada. Ferramentas que
precisam de um inventário retornam código 15 quando nenhuma edição foi
selecionada. Sem edição salva, o Windows usa a edição `windows` e o macOS usa a `macos`. Os recursos de
inventário e documentação usam a edição padrão.

Para executar `install` ou `update` com Server em um Linux com sessão
gráfica, envie `confirm_security: true` após a pessoa aprovar o plano.

```json
{ "name": "check", "arguments": { "edition": "omarchy", "items": ["php"] } }
```

`{{bin}} mcp` transforma o processo em um servidor Model Context Protocol sobre stdio. Nada além do protocolo é escrito em stdout; diagnósticos vão para stderr. O mesmo executável reúne TUI, CLI e servidor MCP.

Na Omarchy, o servidor expõe 123 tools, 6 resources e 1 prompt. As tools que rodam o próprio CLI devolvem o mesmo envelope do `--json`, para o agente ver o que uma pessoa veria no terminal. Tools que alteram a máquina fazem dry run por padrão; `remove` também exige `confirm: true`. A Omarchy não tem o command `migrate`, então a tool `migrate` não é registrada com o servidor iniciado por `setupvibe omarchy mcp`.

## Como o servidor responde

Uma tool devolve `content[0].text` com JSON e, quando a saída é estruturada, `structuredContent` com o mesmo objeto.

As tools que rodam o CLI devolvem o envelope `{ exitCode, ok, command, data }` ou `{ exitCode, ok: false, error }`. As tools nativas (`about`, `exit_codes`, `skill`, `config_list`, `config_get`, `credentials_status`, `health`, `logs`, `tailscale`, `machine`) devolvem o objeto descrito em cada seção.

`isError: true` aparece quando o exit code do CLI não é zero ou quando a tool recusa a chamada. O `data` pode vir junto: `doctor` com achado fail devolve os achados e marca `isError`, com exit code 3. Leia `exitCode` antes de `isError`.

Nenhuma tool devolve o valor de uma credencial. Nenhuma tool grava `settings.json`; escrita de configuração continua no CLI, onde há confirmação humana. As tools que alteram a máquina (`install`, `remove`, `update`, `init`) fazem dry run por padrão.

Antes de sugerir um command, leia `skill` com o tópico `cli`. Antes de chamar uma tool que instala ou remove, rode o dry run e mostre o plano à pessoa.

## Configuração no cliente

```json
{ "mcpServers": { "setupvibe": { "command": "setupvibe", "args": ["omarchy", "mcp"] } } }
```

No OpenCode, o bloco fica na configuração do aplicativo:

```json
{ "mcp": { "setupvibe": { "type": "local", "command": ["setupvibe", "omarchy", "mcp"], "enabled": true } } }
```

`{{bin}} mcp install` registra o servidor no Claude Code (`claude mcp add --scope user`), no Codex (`codex mcp add`) e no OpenCode (bloco `mcp` de `~/.config/opencode/opencode.json`, com cópia de segurança). Agente que não está instalado fica de fora, e rodar de novo não muda o que já está configurado. O comando gravado leva a edição ativa, como `setupvibe omarchy mcp`.

Para desenvolvimento, sem compilar, use `bun` com o entry point `main.ts` no lugar do binário.

## Listar sem iniciar

```bash
{{bin}} mcp --list
{{bin}} mcp --list --json
```

A lista mostra nome e descrição de cada tool, o URI de cada resource e o prompt, na ordem em que o servidor registra. É a mesma lista que este documento descreve.

## MCP por HTTP do serviço

Com o serviço rodando (`{{bin}} service run` ou a unit de `{{bin}} service install`), o mesmo servidor MCP também responde por HTTP em `POST /mcp/<hash>`, na porta do serviço. `{{bin}} service mcp-url --rotate` gera a URL e a mostra uma vez; `{{bin}} service mcp-url` mostra o estado sem o hash e `--revoke` desliga o acesso. O hash tem 32 bytes aleatórios e é a única credencial: o serviço guarda só o SHA-256 dele.

A conexão por HTTP registra as tools desta lista e acrescenta `stats_live`, `stats_history`, `stats_forecast`, `stats_items`, `disks` e `directories`. Com o acesso ao Docker ligado em `{{bin}} service settings --docker on`, entram também as 31 tools de Docker (`docker_info`, `docker_containers`, `docker_services`, `docker_networks`, `docker_volumes`, `docker_images`, `docker_logs`, `docker_container_start`, `docker_container_stop`, `docker_container_restart`, `docker_container_remove`, `docker_service_scale`, `docker_service_restart`, `docker_service_remove`, `docker_image_remove`, `docker_volume_remove`, `docker_network_remove`, `docker_stacks`, `docker_stack_show`, `docker_stack_candidates`, `docker_stack_adopt`, `docker_stack_release`, `docker_stack_graph`, `docker_stack_save`, `docker_stack_deploy`, `docker_stack_remove`, `docker_swarm`, `docker_swarm_action`, `docker_log_history_sources`, `docker_log_history_read` e `docker_log_history_enable`). Com o acesso ao Docker desligado, nenhuma tool de Docker aparece por HTTP. `{{bin}} mcp --list --http` mostra a lista dessa conexão sem iniciar nada. As cinquenta e quatro tools `proxmox_*` valem nas duas conexões e não dependem do acesso ao Docker.

```json
{ "mcpServers": { "setupvibe-http": { "type": "http", "url": "http://<host>:7373/mcp/<hash>" } } }
```

Só `POST` é aceito (outros métodos recebem 405). Hash errado, revogado ou ausente recebe 404, e cinco erros do mesmo IP em 15 minutos levam a 429 com `Retry-After`. Um `Origin` de outro host recebe 403, o corpo passa de 1 MiB com 413 e a nona requisição simultânea recebe 503. O log do serviço grava o caminho como `/mcp/***` e nunca os argumentos das tools. O serviço não tem TLS próprio: use a URL pelo Tailscale ou atrás de um proxy com HTTPS.

## Tools

| Tool | O que faz | Altera a máquina |
| --- | --- | --- |
| `about` | identidade e runtime do binário | não |
| `exit_codes` | tabela de exit codes | não |
| `skill` | documentação embutida, inteira ou por tópico | não |
| `config_list` | keys de settings.json em vigor e o schema | não |
| `config_get` | valor de uma key | não |
| `credentials_status` | nomes e origem da master key, sem valores | não |
| `system` | sistema, arquitetura, WSL, headless, IP público e variante | não |
| `list` | itens do inventário com o status neste sistema | não |
| `item` | ficha de um item: descrição longa, versões, data, programa, links e relações | não |
| `check` | itens instalados contra as versões fixadas | não |
| `bundles` | pacotes de instalação com instalados/total e o estado | não |
| `bundle_install` | instala um pacote (só os itens ainda não instalados) | só com `dry_run: false` |
| `install` | instala itens e dependências | só com `dry_run: false` |
| `remove` | remove itens do espaço do usuário | só com `dry_run: false` e `confirm: true` |
| `update` | atualiza itens cuja versão fixada mudou | só com `dry_run: false` |
| `health` | só os achados do SetupVibe do doctor | não |
| `doctor` | runtime e achados do SetupVibe, com a correção | não |
| `report` | relatório em Markdown para uma issue | não |
| `init` | pré-requisitos do SetupVibe | só com `dry_run: false` |
| `migration_status` | se a migração do SetupVibe 1 é possível e o que ela muda | não |
| `logs` | execuções e eventos de uma delas | não |
| `tailscale` | cliente local do Tailscale | não |
| `machine` | sistema, CPU, memória, discos, rede e processos | não |
| `proxmox_connections` | servidores Proxmox cadastrados, sem o segredo do token | não |
| `proxmox_nodes` | nós com estado, CPU, memória, disco e tempo ligado | não |
| `proxmox_guests` | VMs e containers LXC, com filtros | não |
| `proxmox_guest` | dados completos de uma VM ou de um container | não |
| `proxmox_storage` | armazenamento de cada nó, com uso e estado | não |
| `proxmox_connection_add` | cadastra um servidor; o segredo nunca passa pela chamada | só com `dry_run: false` e `confirm: true` |
| `proxmox_connection_edit` | troca o token de um servidor ou volta a verificar o certificado, com teste antes de gravar | só com `dry_run: false` e `confirm: true` |
| `proxmox_connection_test` | lê versão e nós de um servidor e anota a data | só a versão e a data no cadastro |
| `proxmox_connection_remove` | esquece um servidor e apaga o segredo do cofre | só com `dry_run: false` e `confirm: true` |
| `proxmox_guest_action` | liga, desliga, para, reinicia, suspende ou retoma uma máquina | só com `dry_run: false` e `confirm: true` |
| `proxmox_snapshots` | snapshots de uma máquina, com data, descrição e memória | não |
| `proxmox_snapshot_action` | cria um snapshot, volta a ele ou o apaga | só com `dry_run: false` e `confirm: true` |
| `proxmox_guest_clone` | clona uma VM, um container ou um modelo | só com `dry_run: false` e `confirm: true` |
| `proxmox_guest_remove` | apaga uma máquina desligada, com os discos | só com `dry_run: false` e `confirm: true` |
| `proxmox_backups` | backups das máquinas, do mais novo para o mais antigo | não |
| `proxmox_backup_action` | faz o backup de uma máquina ou apaga um backup | só com `dry_run: false` e `confirm: true` |
| `proxmox_backup_restore` | restaura um backup numa máquina nova ou por cima de uma desligada | só com `dry_run: false` e `confirm: true` |
| `proxmox_backup_jobs` | agendamentos de backup do cluster, ou um deles com as máquinas | não |
| `proxmox_backup_uncovered` | máquinas que não estão em nenhum agendamento de backup | não |
| `proxmox_backup_job_action` | cria, altera, liga, desliga, roda agora ou apaga um agendamento de backup | só com `dry_run: false` e `confirm: true` |
| `proxmox_backup_update` | muda as notas ou a proteção de um backup | só com `dry_run: false` e `confirm: true` |
| `proxmox_guest_migrate` | leva uma máquina para outro nó do cluster | só com `dry_run: false` e `confirm: true` |
| `proxmox_images` | ISOs e templates de container do armazenamento | não |
| `proxmox_bridges` | bridges de rede dos nós, com estado e endereço | não |
| `proxmox_guest_create` | cria uma VM ou um container | só com `dry_run: false` e `confirm: true` |
| `proxmox_guest_config` | muda recursos e dados de uma máquina ou aumenta um disco | só com `dry_run: false` e `confirm: true` |
| `proxmox_image_catalog` | templates de container que o Proxmox oferece para baixar | não |
| `proxmox_image_manage` | baixa uma ISO ou um template para o nó, ou apaga uma imagem | só com `dry_run: false` e `confirm: true` |
| `proxmox_guest_disk` | adiciona, move, tira ou apaga um disco de uma máquina | só com `dry_run: false` e `confirm: true` |
| `proxmox_guest_media` | põe uma ISO no leitor de CD de uma VM ou deixa o leitor vazio | só com `dry_run: false` e `confirm: true` |
| `proxmox_guest_boot` | mostra a ordem de boot de uma VM ou muda essa ordem | só com `order`, `dry_run: false` e `confirm: true` |
| `proxmox_console` | endereço do console de uma máquina ou do shell de um nó, e o command que uma pessoa roda | não |
| `proxmox_network` | interfaces de rede dos nós, mudanças pendentes e gerência; com `iface`, uma delas e quem a usa | não |
| `proxmox_network_action` | cria, altera ou remove bridge, VLAN ou bond de um nó, e aplica ou descarta as pendências | sim |
| `proxmox_storage_config` | armazenamentos definidos, com tipo, conteúdo, nós e uso; com `storage`, um deles e quem o usa | não |
| `proxmox_storage_action` | cria, altera ou remove a definição de um armazenamento, sem receber senha | sim |
| `proxmox_access` | lê usuários, grupos, papéis, tokens, permissões e realms, sem segredos | não |
| `proxmox_access_action` | muda usuários, grupos, papéis, tokens e permissões, sem receber senha nem criar token | sim |
| `proxmox_firewall` | lê o firewall do datacenter, de um nó ou de uma máquina: estado, regras, grupos, aliases, conjuntos de IP, macros e log | não |
| `proxmox_firewall_action` | muda regras, grupos, aliases, conjuntos de IP e opções do firewall, sem executar o que pode fechar a gerência | sim |
| `proxmox_cluster` | lê o cluster do Proxmox: quórum, nós, opções do datacenter, dados de entrada e alta disponibilidade | não |
| `proxmox_cluster_action` | muda as opções do datacenter e as máquinas e os grupos da alta disponibilidade; não cria cluster, não entra em um nem remove nó | sim |
| `proxmox_files` | imagens, armazenamentos que recebem arquivos e arquivos de cloud-init, com as VMs que os usam | não |
| `proxmox_files_action` | envia, baixa ou apaga uma imagem, cria um modelo de VM, grava ou apaga um arquivo de cloud-init e escolhe os de uma VM | só com `dry_run: false` e `confirm: true` |
| `proxmox_disks` | discos físicos dos nós, com uso, saúde e desgaste, o SMART de um deles e os pools LVM, LVM-thin, ZFS e diretórios | não |
| `proxmox_disks_action` | grava uma GPT num disco sem uso ou cria um pool; não limpa disco nem remove pool | só com `dry_run: false` e `confirm: true` |
| `proxmox_node` | um nó: estado, serviços, atualizações, DNS, hora, certificados, registros do sistema e tarefas | não |
| `proxmox_node_action` | age sobre um serviço não essencial, lê de novo a lista de pacotes e muda o DNS ou o fuso; não reinicia nem desliga o nó | só com `dry_run: false` e `confirm: true` |
| `proxmox_metrics` | histórico de uso de um nó, de uma máquina ou de um armazenamento, as máquinas que mais usaram e a previsão de quando cada armazenamento enche | não |
| `proxmox_groups` | pools de recursos com membros e uso somado, etiquetas em uso com regras do datacenter e o plano de seleção de um grupo | não |
| `proxmox_groups_action` | cria e edita pool, põe e tira membros, põe e tira etiquetas e liga um grupo (plano por padrão; não desliga em grupo, não remove pool nem age no nó inteiro) | sim |
| `ansible_projects` | projetos Ansible, máquinas, variáveis, nomes dos segredos, senhas abertas, estado das chaves, playbooks, histórico, roles e coleções, módulos, modelos e diagnóstico | não |
| `ansible_action` | cria ou registra um projeto, muda máquinas, grupos e variáveis, gera ou cifra um segredo, testa a conexão, simula/executa/repete/cancela playbooks, roda comando avulso, instala o que `requirements.yml` pede, confere e corrige os arquivos e aplica modelos | sim, com `confirm` |
| `tailscale_network` | credencial (sem o valor), máquinas da rede, uma máquina, plano da etiqueta, plano de chave de entrada e última entrada desta máquina | não |
| `tailscale_network_action` | aprova uma máquina da rede que espera aprovação | sim, com `confirm` |
| `machines` | lista de máquinas por SSH, uma máquina, chaves desta máquina, último estado guardado e histórico (`view: runs`) | não |
| `machines_action` | lê o estado agora por SSH, instala o Tailscale ou atualiza pacotes (`update`) em máquinas Debian e Ubuntu | sim, com `confirm` na instalação e na atualização |
| `proxmox_guest_cloudinit` | mostra o cloud-init de uma VM ou a configuração gerada por ele | não |
| `proxmox_guest_cloudinit_action` | muda o cloud-init de uma VM, cuida da unidade ou refaz a imagem | só com `dry_run: false` e `confirm: true` |
| `proxmox_guest_nic` | adiciona, altera ou remove uma placa de rede de uma máquina | só com `dry_run: false` e `confirm: true` |
| `omarchy_qemu` | KVM, mídia Debian e VMs do QEMU | só com `dry_run: false` e `confirm: true` |
| `omarchy_pack` | componentes do pack Promovaweb | só com `dry_run: false` e `confirm: true` |
| `edition_skills` | skills do catálogo por `agent` e `scope` | só com `dry_run: false` e `confirm: true` |
| `edition_ecosystem` | catálogo Promovaweb e instalação de um CLI | só com `dry_run: false` e `confirm: true` |

### Tool `about`

**Finalidade.** Identifica o binário em execução: nome, edição, versão, runtime, plataforma, pasta de dados e créditos.

**Entrada.**

Só o campo comum `edition`: texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** `bin`, `title`, `version`, `description`, `author`, `site`, `repository`, `license`, `executable`, `runtime`, `platform`, `system`, `pid`, `dataDir` e `credits`, uma lista com `name`, `role` e `url`.

**Efeitos e permissões.** Só leitura. Não grava arquivo nem consulta a rede. `pid` e `executable` são do processo do servidor MCP, não do cliente que chama a tool.

**Recusas e limites.** Nenhuma recusa própria.

**Exemplos.**

- **Confirmar a edição:** `about {}` devolve `bin: "setupvibe"` e o `dataDir` da sessão, o que mostra qual binário atende a sessão.
- **Conferir a versão:** `about {}` devolve `version`, útil antes de sugerir uma flag que só existe na versão nova.
- **Ver a plataforma:** `about {}` devolve `platform: "linux-x64"`, o que explica por que um item existe em `list` e outro não.
- **Checar a pasta de dados:** `about {}` devolve o `dataDir` efetivo, inclusive quando a sessão roda com `SETUPVIBE_HOME` apontando para outro lugar.
- **Coletar créditos:** `about {}` devolve `credits` com o papel e a URL de cada projeto usado pelo binário.

### Tool `exit_codes`

**Finalidade.** Devolve a tabela fixa de exit codes do CLI, com nome simbólico e descrição.

**Entrada.**

Só o campo comum `edition`: texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** `codes`, uma lista com `code`, `name` e `description` de cada código, em ordem.

**Efeitos e permissões.** Só leitura. A tabela vem do código compilado, sem ler arquivo.

**Recusas e limites.** Nenhuma recusa própria.

**Exemplos.**

- **Explicar uma falha parcial:** `exit_codes {}` mostra que 10 é `PARTIAL` e que o resto do plano ficou aplicado.
- **Orientar sobre sudo:** `exit_codes {}` mostra que 13 é `SUDO_PASSWORD` e que a regra sem senha resolve.
- **Investigar concorrência:** `exit_codes {}` mostra que 30 é `LOCKED`, com outra execução segurando `run.lock`.
- **Tratar interrupção:** `exit_codes {}` mostra que 130 é `INTERRUPTED` e que nada foi concluído.
- **Montar a tabela do agente:** `exit_codes {}` devolve os 18 codes para o agente decidir sem interpretar texto.

### Tool `skill`

**Finalidade.** Entrega a documentação embutida no binário em Markdown, inteira ou por tópico.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `topic` | string | não | tudo | `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory` ou `reference` |

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Markdown em `content[0].text`. A tool não devolve `structuredContent`.

**Efeitos e permissões.** Só leitura. A documentação já está compilada no binário, então a resposta sai sem rede.

**Recusas e limites.** Um tópico fora da lista é recusado pelo schema, antes de a tool rodar.

**Exemplos.**

- **Aprender os commands:** `skill { "topic": "cli" }` devolve o manual do CLI com a referência gerada do registry.
- **Entender as teclas:** `skill { "topic": "tui" }` devolve os módulos, as teclas por módulo e o tema.
- **Investigar uma falha:** `skill { "topic": "troubleshooting" }` devolve sintoma, causa, comando e exit code de cada situação.
- **Migrar uma máquina antiga:** `skill { "topic": "migration" }` devolve o guia do SetupVibe 1.
- **Descobrir ids de itens:** `skill { "topic": "inventory" }` devolve perfis e uma tabela por categoria.

### Tool `config_list`

**Finalidade.** Lista as preferências de `settings.json` já misturadas com os padrões, mais o schema que o binário conhece.

**Entrada.**

Só o campo comum `edition`: texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** `file` (caminho), `values` (key achatada para o valor efetivo) e `schema`, uma lista com `key`, `type`, `default`, `values` quando enum e `description`.

**Efeitos e permissões.** Só leitura. Não cria `settings.json`; numa máquina sem o arquivo, `values` traz os padrões.

**Recusas e limites.** Nenhuma recusa própria. Um arquivo inválido vira erro da tool ao ler o JSON.

**Exemplos.**

- **Ver o formato efetivo:** `config_list {}` mostra `output.format` com o valor em vigor, não o que está escrito no arquivo.
- **Conferir a paleta:** `config_list {}` mostra `tui.theme` e o padrão `night` no schema.
- **Listar os padrões:** `config_list {}` mostra o valor de cada key mesmo numa máquina sem `settings.json`.
- **Ler o schema:** `config_list {}` devolve `values` e `default` de cada key, para o agente validar uma escolha.
- **Localizar o arquivo:** `config_list {}` devolve `file`, útil quando `SETUPVIBE_HOME` aponta para outro lugar.

### Tool `config_get`

**Finalidade.** Devolve o valor efetivo de uma key de `settings.json`.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `key` | string | sim | nenhum | Key em notação de ponto, como `output.format`; mínimo de 1 caractere |

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** `key`, `value` e `exists`. Quando a key não existe, `value` é `null` e `exists` é `false`.

**Efeitos e permissões.** Só leitura. Não cria o arquivo e não altera a key.

**Recusas e limites.** Key desconhecida devolve `exists: false` com `isError: true`; não há exit code de CLI nesse caminho. A tool lê só `settings.json`, não `config.json`.

**Exemplos.**

- **Ler o formato de saída:** `config_get { "key": "output.format" }` devolve `text` quando nada foi gravado.
- **Ler o idioma:** `config_get { "key": "tui.language" }` devolve `pt-BR` ou `en`.
- **Tratar key inexistente:** `config_get { "key": "editor.preferred" }` devolve `exists: false` e marca `isError`.
- **Conferir ícones:** `config_get { "key": "tui.icons" }` devolve `true` ou `false`.
- **Conferir aliases:** `config_get { "key": "shell.agentAliases" }` devolve o interruptor dos aliases dos agentes.

### Tool `credentials_status`

**Finalidade.** Mostra o estado do cofre: arquivo, existência, origem da master key e nomes guardados, sem valores.

**Entrada.**

Só o campo comum `edition`: texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** `file`, `exists`, `masterKeySource` (`env`, `file` ou `none`), `count` e `names`, uma lista de nomes.

**Efeitos e permissões.** Só leitura. Não cria o cofre nem a chave. Nunca devolve o valor de uma credencial.

**Recusas e limites.** Nenhuma recusa própria. Um cofre ilegível aparece com `count: 0` e nomes vazios, sem expor o conteúdo.

**Exemplos.**

- **Ver se o cofre existe:** `credentials_status {}` devolve `exists: false` numa máquina nova.
- **Conferir a origem da chave:** `credentials_status {}` devolve `masterKeySource: "env"` quando a chave vem da variável.
- **Contar credenciais:** `credentials_status {}` devolve `count` e `names`, sem nenhum valor.
- **Conferir nomes:** `credentials_status {}` mostra `github.token` ou `openai.api_key` quando já foram gravados.
- **Investigar cofre vazio:** `credentials_status {}` mostra `count: 0` depois de `credentials clear`, com `exists: true`.

### Tool `system`

**Finalidade.** Descreve a máquina detectada: sistema, versão, arquitetura, WSL, headless, IP público, variante e traços do SetupVibe 1.

**Entrada.**

Só o campo comum `edition`: texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope do CLI com `data.edition`, `system`, `id`, `name`, `version`, `arch`, `wsl`, `headless`, `publicIp`, `variant`, `distro` quando houver e `setupvibe1`, com `found`, `edition` e `traces`.

**Efeitos e permissões.** Só leitura. Roda `system --no-update-check`, então não imprime aviso de versão nem altera arquivo.

**Recusas e limites.** Um sistema sem suporte devolve exit code 11 (`UNSUPPORTED_SYSTEM`) e a tool marca `isError`.

**Exemplos.**

- **Decidir compatibilidade:** `system {}` devolve `system: "debian"` e `arch: "x64"` antes de sugerir um item.
- **Conferir WSL:** `system {}` devolve `wsl: true` quando a distribuição roda dentro do WSL.
- **Ver máquina sem interface:** `system {}` devolve `headless: true` e explica por que itens gráficos saem da seleção.
- **Escolher o tipo de Portainer:** `system {}` devolve `variant: "remote-exposed"` quando a máquina tem IP público.
- **Detectar o SetupVibe 1:** `system {}` devolve `setupvibe1.found` e a lista de `traces`, antes de indicar o tópico `migration`.

### Tool `list`

**Finalidade.** Lista os itens do inventário da edição com o status de cada um nesta máquina.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `category` | string | não | todas | Id de uma categoria, como `ai`, `languages` ou `security` |

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.system` e `data.items`, cada item com `id`, `name`, `category`, `version`, `default`, `status` e `elsewhere` quando o comando vem de outro gerenciador.

**Efeitos e permissões.** Só leitura. Não instala, não remove e não altera `selection.json`.

**Recusas e limites.** Sistema sem suporte devolve exit code 11. Uma categoria desconhecida devolve a lista vazia, sem erro.

**Exemplos.**

- **Ver o inventário inteiro:** `list {}` devolve todos os itens da edição com o status atual.
- **Focar nos agentes de IA:** `list { "category": "ai" }` devolve só a categoria `ai`.
- **Encontrar itens de outro gerenciador:** `list {}` mostra `status: "other"` e `elsewhere` com o caminho da cópia atual.
- **Separar o que falta:** `list {}` mostra `available`, `failed` e `outdated`, que o agente usa para escolher o próximo passo.
- **Alimentar um install:** `list { "category": "languages" }` devolve ids válidos para a tool `install`.

### Tool `item`

**Finalidade.** Devolve a ficha de um item do inventário, com os mesmos dados de `show <item>`, da tela do item na TUI e da página própria do item na web (`/inventory/<id>`).

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp`, depois a salva, depois a nativa | Edição desta chamada: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. Sem o campo, vale a edição escolhida ao iniciar o `mcp`, depois a salva e depois a nativa do sistema |
| `id` | string | sim | – | Id do item, como devolvido pela tool `list` |

**Saída.** Envelope com `data.system` e `data.item`: descrição curta e longa (`details`), guia bilíngue embutido (`guide`, quando disponível, com `purpose`, `whatItDoes`, `howToUse`, `quickStart`, `tips` e `links`), `homepage`, `docs`, `status`, `method`, `version`, `installed`, `installedAt` com a origem, `binary`, comando de verificação (`verify`), `requires`, `requiredBy`, `bundles`, `actions` e `command`.

**Efeitos e permissões.** Só leitura. Não instala, não remove e não altera `selection.json`.

**Recusas e limites.** Id fora do inventário devolve exit code 6 (`NOT_FOUND`). Sistema sem suporte devolve exit code 11. `installedAt` e `binary` podem vir `null`.

**Exemplos.**

- **Explicar um item:** `item { "id": "docker" }` devolve a descrição longa para responder o que a ferramenta faz.
- **Achar o programa:** `item { "id": "node" }` devolve `binary` com o caminho no `PATH`.
- **Ver o que depende dele:** `item { "id": "jq" }` devolve `requiredBy` antes de sugerir uma remoção.
- **Saber quando entrou:** `item { "id": "claude-code" }` devolve `installedAt` e `installedAtSource`.
- **Montar o comando:** `item { "id": "neovim" }` devolve `command` para a pessoa rodar no terminal.

### Tool `languages`

**Finalidade.** Mostra a escolha de versão de cada linguagem instalada pelo mise, como `languages list` (spec 0077).

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp`, depois a salva, depois a nativa | Edição desta chamada: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. Sem o campo, vale a edição escolhida ao iniciar o `mcp`, depois a salva e depois a nativa do sistema |

**Saída.** Envelope com `data.languages`, cada linha com `id`, `name`, `tool`, `choice`, `policy`, `value`, `recommended`, `effective`, `installed` e `pinned`.

**Efeitos e permissões.** Só leitura. Não consulta a rede.

**Recusas e limites.** Sistema sem suporte devolve exit code 11.

**Exemplos.**

- **Ver as escolhas:** `languages {}` devolve uma linha por linguagem.
- **Achar versão sem hash fixado:** `languages {}` mostra `pinned: false` nas escolhas fora da recomendada.
- **Saber a versão efetiva:** `languages {}` devolve `effective`, a versão que a máquina tem ou vai receber.
- **Comparar com o inventário:** `languages {}` devolve `recommended` ao lado de `effective`.
- **Antes de escolher:** `languages {}` dá os ids válidos para `language_versions` e `language_set`.

### Tool `language_versions`

**Finalidade.** Mostra as linhas estáveis que o mise conhece para uma linguagem, como `languages versions <id>`.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp`, depois a salva, depois a nativa | Edição desta chamada: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. Sem o campo, vale a edição escolhida ao iniciar o `mcp`, depois a salva e depois a nativa do sistema |
| `id` | string | sim | – | Id da linguagem, como `node`, `python` ou `dotnet` |

**Saída.** Envelope com `data.id`, `data.tool`, `data.recommended` e `data.lines`, cada linha com `line` e `latest`, da mais nova para a mais antiga.

**Efeitos e permissões.** Só leitura. Roda `mise ls-remote` e precisa de rede.

**Recusas e limites.** Id que não é linguagem instalada pelo mise devolve exit code 6 (`NOT_FOUND`). Falha do mise ou da rede devolve 5 (`NETWORK_OR_API`).

**Exemplos.**

- **Linhas do Node.js:** `language_versions { "id": "node" }` devolve `26`, `25`, `24`... com o patch mais novo.
- **Linhas do Python:** `language_versions { "id": "python" }` agrupa por maior.menor (`3.14`, `3.13`).
- **SDK do .NET:** `language_versions { "id": "dotnet" }` devolve as linhas `10`, `9`, `8`.
- **Escolher uma linha:** `language_versions { "id": "go" }` dá o `line` para usar em `language_set`.
- **Conferir uma versão exata:** `language_versions { "id": "ruby" }` mostra o patch mais novo de cada linha.

### Tool `language_set`

**Finalidade.** Grava a escolha de versão de uma linguagem, como `languages set <id> <choice>`. Não instala nada.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp`, depois a salva, depois a nativa | Edição desta chamada: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. Sem o campo, vale a edição escolhida ao iniciar o `mcp`, depois a salva e depois a nativa do sistema |
| `id` | string | sim | – | Id da linguagem, como `node` |
| `choice` | string | sim | – | `recommended`, `latest`, `line:<linha>` ou `exact:<versão>` |

**Saída.** Envelope com `data.id`, `data.choice`, `data.version`, `data.recommended`, `data.pinned`, `data.settings` e `data.next`, o comando que traz a versão.

**Efeitos e permissões.** Grava `languages.<edição>.<id>` em `settings.json`. Só `recommended` mantém a versão fixada e testada. Confere a escolha com o mise antes de gravar.

**Recusas e limites.** Escolha inválida, linha sem versão estável ou versão exata desconhecida devolvem exit code 2 (`USAGE`). Id fora das linguagens devolve 6. Falha do mise devolve 5.

**Exemplos.**

- **Ficar numa linha:** `language_set { "id": "node", "choice": "line:22" }` grava a linha e devolve `next`.
- **Versão exata:** `language_set { "id": "python", "choice": "exact:3.12.7" }` confere a versão no mise e grava.
- **Sempre a mais nova:** `language_set { "id": "go", "choice": "latest" }` resolve a mais nova estável.
- **Voltar ao padrão:** `language_set { "id": "node", "choice": "recommended" }` apaga a escolha.
- **Escolher e instalar:** `language_set` seguido da tool `install` com o mesmo id traz a versão.

### Tool `check`

**Finalidade.** Confere itens instalados contra a versão fixada no inventário, rodando o check de cada um.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `items` | array de string | não | a seleção | Ids de itens, cada um no formato `[a-z0-9][a-z0-9-]*` |

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.system` e `data.results`, cada resultado com `id`, `status` (`ok` ou `fail`), `output` e `expected` quando o item declara a versão esperada.

**Efeitos e permissões.** Só leitura. Executa o comando de verificação de cada item e não instala nem corrige nada.

**Recusas e limites.** Item desconhecido devolve exit code 2 (`USAGE`). Um item que falha faz o CLI sair com 10 (`PARTIAL`) e a tool marcar `isError`, mesmo com os resultados no `data`.

**Exemplos.**

- **Conferir a seleção:** `check {}` devolve um resultado por item selecionado.
- **Conferir um item:** `check { "items": ["node"] }` mostra a versão encontrada e a esperada.
- **Achar versão errada:** `check { "items": ["node", "uv"] }` devolve `status: "fail"` no item fora da versão.
- **Explicar a falha:** `check { "items": ["docker"] }` devolve `output` e `expected` para mostrar à pessoa o que difere.
- **Antes de atualizar:** `check { "items": ["node", "docker"] }` confirma o que está fora antes de `update`.

### Tool `bundles`

**Finalidade.** Lista os pacotes de instalação da edição (base, laravel, ai e outros) com instalados/total e o estado; com `id`, devolve um pacote com os itens na ordem e o status de cada um. Roda `{{bin}} bundle list` ou `{{bin}} bundle show <id>`.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp`, depois a salva, depois a nativa | Edição desta chamada: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server` |
| `id` | string | não | nenhum | Id do pacote, como `laravel`; sem ele, todos os pacotes |

**Saída.** Sem `id`, envelope com `data.bundles`: `id`, `name`, `description`, `icon`, `total`, `done`, `missing`, `outdated`, `failed` e `state` (`complete`, `partial`, `missing`, `attention` ou `unavailable`). Com `id`, `data.bundle` traz os mesmos campos, `details` (`purpose`, `whatItDoes`, `audience`, `included`, `configures` e `firstSteps`) e `items`.

**Efeitos e permissões.** Só leitura. Lê o inventário e a seleção; não exige sudo.

**Recusas e limites.** Pacote desconhecido devolve exit code 6 (`NOT_FOUND`) com `data.accepted`. Sistema sem suporte devolve 11. Windows e WSL não têm pacotes e não registram a tool.

**Exemplos.**

- **Ver todos os pacotes:** `bundles {}` devolve os pacotes da edição com o progresso.
- **Abrir um pacote:** `bundles { "id": "laravel" }` devolve os itens do Laravel com o status.
- **Achar o que falta:** `bundles {}` e o campo `missing` de cada pacote mostram o que instalar.
- **Pacote errado:** `bundles { "id": "java" }` devolve exit 6 com os ids aceitos em `data.accepted`.
- **Antes de instalar:** `bundles { "id": "ai" }` mostra os itens para a pessoa escolher o que tirar antes de `bundle_install`.

### Tool `bundle_install`

**Finalidade.** Instala os itens de um pacote que ainda faltam, pelo `install` do inventário, com plano por padrão. Roda `{{bin}} bundle install <id>`.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp`, depois a salva, depois a nativa | Edição desta chamada: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server` |
| `id` | string | sim | nenhum | Id do pacote, como `bundle list` mostra |
| `exclude` | array de string | não | nenhum | Itens do pacote que ficam de fora; vira `--exclude a,b` |
| `dry_run` | boolean | não | `true` | `true` devolve o plano; `false` instala |
| `force` | boolean | não | `false` | `true` reinstala itens que já passam no check |
| `confirm_security` | boolean | não | nenhum | A pessoa aprovou firewall e SSH do pacote Segurança; repassa `--confirm-security` |

**Saída.** Envelope de `install` (`data.dryRun` e `data.steps` no plano; `data.results` e `data.log` na execução) com `data.bundle`: `id`, `name`, `targets`, `excluded` e `state`. Pacote completo devolve `steps: []` e exit 0.

**Efeitos e permissões.** Com `dry_run: true`, nada muda. Com `false`, instala pelo método de cada item, pode usar `sudo` e rede, grava o log e atualiza `selection.json`.

**Recusas e limites.** Sem `init` devolve 3 (`CONFIG`). Item de `exclude` fora do pacote devolve 2 (`USAGE`); pacote desconhecido, 6 (`NOT_FOUND`); falha parcial, 10; sistema sem suporte, 11; `sudo` com senha, 13. Todos marcam `isError`. Itens desatualizados ficam para `update`.

**Exemplos.**

- **Planejar:** `bundle_install { "id": "laravel" }` devolve o plano do que falta, sem instalar.
- **Instalar:** `bundle_install { "id": "laravel", "dry_run": false }` instala e devolve `results`.
- **Tirar itens:** `bundle_install { "id": "ai", "exclude": ["kimi", "hermes"] }` planeja o pacote sem dois itens.
- **Reinstalar:** `bundle_install { "id": "base", "dry_run": false, "force": true }` refaz o pacote mesmo com o check passando.
- **Pacote completo:** `bundle_install { "id": "python" }` num pacote completo devolve `steps: []` e nada a instalar.

### Tool `install`

**Finalidade.** Instala itens do inventário e as dependências deles, com plano por padrão.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `items` | array de string | sim | nenhum | Um ou mais IDs do inventário |
| `dry_run` | boolean | não | `true` | `true` devolve o plano; `false` instala |
| `force` | boolean | não | `false` | `true` reinstala itens que já passam no check |
| `confirm_security` | boolean | não | – | Repassa `--confirm-security`. Só tem efeito na Server; na Omarchy é aceito e ignorado |

O `install` da Omarchy não tem `--external`, então a tool não tem o campo `external` com o servidor iniciado por `setupvibe omarchy mcp`; iniciado sem edição, `external` numa chamada da Omarchy devolve 2 antes de rodar o CLI.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.dryRun` e `data.steps` (id, description, commands, action) no plano, ou `data.results` e `data.log` na execução real. Sem `init`, devolve `data.init: false`.

**Efeitos e permissões.** Com `dry_run: true`, nenhum arquivo muda. Com `false`, instala no espaço do usuário, pode usar `sudo` e rede, grava o log e atualiza `selection.json`.

**Recusas e limites.** Sem `init` devolve exit code 3 (`CONFIG`). Id desconhecido devolve 2 (`USAGE`). `sudo` sem senha devolve 13 (`SUDO_PASSWORD`), item sem suporte devolve 11 e falha parcial devolve 10. Todos marcam `isError`.

**Exemplos.**

- **Planejar antes de instalar:** `install { "items": ["node"], "dry_run": true }` devolve os passos sem alterar a máquina.
- **Instalar dois itens:** `install { "items": ["node", "uv"], "dry_run": false }` instala e devolve `results`.
- **Reinstalar um item quebrado:** `install { "items": ["docker"], "dry_run": false, "force": true }` refaz mesmo com o check passando.
- **Descobrir o bloqueio:** `install { "items": ["node"], "dry_run": false }` antes do `init` devolve exit 3 com `data.init: false`.
- **Conferir o suporte da edição:** `install { "edition": "omarchy", "items": ["terraform"], "external": true }` com o servidor iniciado sem edição devolve 2.

### Tool `remove`

**Finalidade.** Remove itens instalados no espaço do usuário, com plano por padrão e confirmação obrigatória na execução real.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `items` | array de string | sim | nenhum | Um ou mais IDs do inventário |
| `dry_run` | boolean | não | `true` | `true` devolve o plano; `false` remove |
| `confirm` | boolean | não | `false` | A pessoa confirmou a remoção; obrigatório com `dry_run: false` |
| `include_native` | boolean | não | `false` | Também remove pacotes do gerenciador do sistema |
| `force` | boolean | não | `false` | Remove mesmo quando outro item selecionado exige o item, ou quando o `init` encontrou o item já instalado |

O `remove` da Omarchy não tem `--external`, então a tool não tem o campo `external` com o servidor iniciado por `setupvibe omarchy mcp`; iniciado sem edição, `external` numa chamada da Omarchy devolve 2 antes de rodar o CLI.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.steps` no plano ou `data.results` na execução real. A recusa local devolve `{ exitCode: 2, ok: false, error }`.

**Efeitos e permissões.** Com `dry_run: true`, nada muda. Com `false` e `confirm: true`, remove o que foi instalado pelo SetupVibe, atualiza `selection.json` e grava o log; com `force`, remove item adotado ou exigido por outro selecionado.

**Recusas e limites.** Sem `confirm` e com `dry_run: false`, a tool recusa antes de rodar o CLI, com exit code 2. Id desconhecido devolve 2, item exigido por outro selecionado ou adotado pelo `init` só sai com `force: true`, e a recusa sem força devolve 10 (`PARTIAL`).

**Exemplos.**

- **Ver o plano:** `remove { "items": ["node"], "dry_run": true }` devolve os passos sem remover nada.
- **Remover depois da confirmação:** `remove { "items": ["node"], "dry_run": false, "confirm": true }` remove e devolve `results`.
- **Testar a recusa:** `remove { "items": ["node"], "dry_run": false }` devolve exit 2 e a mensagem para pedir confirmação primeiro.
- **Incluir pacote do sistema:** `remove { "items": ["docker"], "dry_run": true, "include_native": true }` mostra o plano com o pacote nativo.
- **Conferir o suporte da edição:** `remove { "edition": "omarchy", "items": ["terraform"], "external": true }` com o servidor iniciado sem edição devolve 2.

### Tool `update`

**Finalidade.** Atualiza os itens selecionados cuja versão fixada mudou no inventário deste binário.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `dry_run` | boolean | não | `true` | `true` devolve o plano; `false` atualiza |
| `confirm_security` | boolean | não | – | Repassa `--confirm-security`. Só tem efeito na Server; na Omarchy é aceito e ignorado |

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.steps` no plano ou `data.results` na execução real, mais `data.outdated`, com `id`, `from` e `to` de cada item.

**Efeitos e permissões.** Com `dry_run: true`, nada muda. Com `false`, reinstala os itens desatualizados, grava o log e atualiza `selection.json`.

**Recusas e limites.** Sem `init` devolve 3 (`CONFIG`), falha parcial devolve 10, sistema sem suporte devolve 11 e `sudo` sem senha devolve 13. A tool não expõe `--external`.

**Exemplos.**

- **Planejar a atualização:** `update { "dry_run": true }` devolve `outdated` e os passos.
- **Aplicar:** `update { "dry_run": false }` reinstala o que mudou e devolve `results`.
- **Confirmar que está em dia:** `update {}` devolve `outdated: []` quando nada mudou.
- **Depois de um upgrade:** `update { "dry_run": true }` mostra o que o binário novo passou a fixar.
- **Ver uma falha parcial:** `update { "dry_run": false }` devolve exit 10 com os passos que falharam.

### Tool `upgrade`

**Finalidade.** Consulta o arquivo `SEMVER` na raiz da branch `v2` no GitHub (com `version.json` como reserva para `minimum` e `changelog`), mostra o plano de atualização em `dry_run` e substitui o binário compilado pela release `v<SEMVER>` conferida pelo `SHA256SUMS`.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `edition` | enum | não | edição do `mcp`, depois a salva, depois a nativa | Edição desta chamada: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. |
| `dry_run` | boolean | não | `true` | `true` devolve o plano (`--dry-run`) sem baixar nem alterar o binário; `false` executa a atualização mediante `confirm: true`. |
| `confirm` | boolean | não | `false` | Confirma a substituição do binário quando `dry_run` é `false`. |
| `check` | boolean | não | `false` | Repassa `--check` ao CLI e apenas informa se há versão mais nova no `SEMVER`. |
| `channel` | enum | não | nenhum | Canal de reserva em `version.json` (`stable` ou `beta`). |

**Saída.** Envelope com `data.current`, `data.latest`, `data.updateAvailable`, `data.source` e `data.steps` no plano ou `data.upgraded`, `data.path` e `data.signature` após substituir o binário.

**Efeitos e permissões.** Com `dry_run: true` ou `check: true`, apenas consulta a rede e grava o cache de atualização. Com `dry_run: false` e `confirm: true`, baixa o binário da release `v<SEMVER>`, valida `SHA256SUMS` (e Sigstore se `cosign` estiver instalado) e substitui o executável atomicamente; exige escrita no diretório do binário.

**Recusas e limites.** Sem `confirm: true` para `dry_run: false` devolve 2 (`USAGE`). Rodando a partir do código-fonte devolve 2 (`USAGE`). Falha de rede, checksum divergente ou assinatura inválida devolvem 5 (`NETWORK_OR_API`). Sem permissão de escrita devolve 7 (`PERMISSION`). Plataforma sem asset devolve 11 (`UNSUPPORTED_SYSTEM`).

**Exemplos.**

- **Conferir se há versão nova:** `upgrade { "check": true }` consulta `SEMVER` e devolve `current`, `latest` e `updateAvailable`.
- **Ver o plano sem alterar o binário:** `upgrade {}` roda com `dry_run: true` e devolve os passos de download, verificação e troca.
- **Aplicar a atualização confirmada:** `upgrade { "dry_run": false, "confirm": true }` baixa a release `v<SEMVER>`, valida `SHA256SUMS` e substitui o executável.
- **Testar recusa sem confirmação:** `upgrade { "dry_run": false }` devolve erro de uso pedindo `confirm: true`.
- **Usar canal beta como reserva:** `upgrade { "check": true, "channel": "beta" }` informa `--channel beta` para `version.json`.

### Tool `health`

**Finalidade.** Devolve só os achados do SetupVibe que o `doctor` mostra: pré-requisitos, itens, shell, restos do SetupVibe 1 e containers expostos.

**Entrada.**

Só o campo comum `edition`: texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** `ok` e `findings`, cada achado com `id`, `level` (`ok`, `warn` ou `fail`), `text`, `fix` quando existe, `safe` quando o `doctor --fix` aplica e `params` com os valores usados no texto.

**Efeitos e permissões.** Só leitura. Confere arquivos, PATH e containers; não aplica correção e não grava nada.

**Recusas e limites.** Não tem recusa própria e não marca `isError` por achado: `ok: false` aparece quando existe aviso ou problema.

**Exemplos.**

- **Ver o que falta antes do init:** `health {}` devolve o achado `init` com os pré-requisitos pendentes.
- **Depois de uma falha:** `health {}` mostra os itens que falham na verificação e o comando que resolve.
- **Achar o SetupVibe 1:** `health {}` devolve o achado `v1` com os traços encontrados.
- **Conferir containers expostos:** `health {}` devolve `docker-exposed` quando um container publica porta em todas as interfaces.
- **Comparar com o doctor:** `health {}` traz só os achados do SetupVibe; para o runtime e o terminal, use a tool `doctor`.

### Tool `doctor`

**Finalidade.** Roda o `doctor` do CLI: checagens de runtime, terminal e configuração mais os achados do SetupVibe, cada um com o comando que resolve.

**Entrada.**

Só o campo comum `edition`: texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.ok`, `data.runtime` (cada check com `name`, `status` e `detail`) e `data.findings`, como na tool `health`.

**Efeitos e permissões.** Só leitura. Não aplica correção; para isso use `{{bin}} doctor --fix` no terminal.

**Recusas e limites.** Com um achado de nível fail, o CLI devolve exit code 3 (`CONFIG`) e a tool marca `isError`, mesmo com os dados no envelope. Rodando pelo MCP, os checks de stdin e stdout avisam que não são um TTY, porque o subprocesso usa pipes.

**Exemplos.**

- **Diagnóstico completo:** `doctor {}` devolve runtime e achados na mesma chamada.
- **Antes de instalar:** `doctor {}` mostra init pendente e itens que falham, antes de um `install`.
- **Depois de uma falha:** `doctor {}` devolve o achado com o comando que resolve e `isError` quando há fail.
- **Conferir a configuração:** `doctor {}` mostra settings ausente, master key e origem do cofre.
- **Separar runtime de achados:** use `doctor {}` para o todo e `health {}` só para os achados do SetupVibe.

### Tool `report`

**Finalidade.** Monta o relatório da máquina em Markdown para anexar numa issue, sem segredos.

**Entrada.**

Só o campo comum `edition`: texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.markdown`, o mesmo texto de `{{bin}} report`: binário, sistema, init, doctor, itens selecionados, apps externos, última execução e os eventos finais do log.

**Efeitos e permissões.** Só leitura. Não grava arquivo; para gerar um, use `{{bin}} report --output arquivo.md`.

**Recusas e limites.** Nenhuma recusa própria. O CLI devolve 0 e a tool não marca `isError`.

**Exemplos.**

- **Abrir uma issue:** `report {}` devolve o Markdown para colar no formulário de bug.
- **Depois de uma falha:** `report {}` inclui os passos que falharam e o final do log.
- **Pedir apoio:** `report {}` traz sistema, versão e achados do doctor sem pedir comando à pessoa.
- **Comparar duas máquinas:** `report {}` em cada uma mostra diferenças de sistema e seleção.
- **Conferir o mascaramento:** `report {}` não traz valor de credencial nem despejo de ambiente.

### Tool `init`

**Finalidade.** Confere os requisitos e instala os pré-requisitos do SetupVibe (dependências de build e mise), com plano por padrão.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `dry_run` | boolean | não | `true` | `true` devolve o plano e as checagens; `false` instala |

Os campos `user`, `ssh_key` e `nopasswd` existem só no `init` da Remote. Com o servidor iniciado por `setupvibe omarchy mcp`, eles não aparecem no schema; iniciado sem edição, enviá-los numa chamada desta edição devolve 2 (`USAGE`) antes de rodar o CLI.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.checks` e `data.steps` no plano, ou `data.results` na execução real. O sucesso grava o registro do `init` em `config.json`.

**Efeitos e permissões.** Com `dry_run: true`, nada muda, mas as checagens de rede e relógio rodam. Com `false`, instala os itens `initOnly` e grava `config.json`.

**Recusas e limites.** Root sem `--user` devolve 12, a outra edição configurada devolve 2, disco curto devolve 14, rede ou relógio fora devolve 5, sistema sem suporte devolve 11, `sudo` sem senha devolve 13 e falha parcial devolve 10. A tool não expõe `--skip-network-check`.

**Exemplos.**

- **Conferir antes de instalar:** `init { "dry_run": true }` devolve as checagens e o plano dos pré-requisitos.
- **Instalar os pré-requisitos:** `init { "dry_run": false }` instala build deps e mise e grava o `init`.
- **Ver o bloqueio de disco:** `init { "dry_run": true }` devolve o check `disk` com `fail` e o exit code 14.
- **Conferir a edição:** `init { "dry_run": true }` mostra o check `edition` quando a outra edição já está configurada.
- **Depois de corrigir a rede:** `init { "dry_run": false }` repete as checagens e segue para o plano.

### Tool `migration_status`

**Finalidade.** Diz se a migração do SetupVibe 1 é possível nesta edição e o que ela mudaria. É a mesma leitura da tela Migração da TUI e da página `/migrate` da web, e de `GET /api/v1/migration`.

**Entrada.**

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** `ok`, `available` e `reason` (`available`, `not-found`, `migrated` ou `no-capability`), `edition`, `target` (a edição do SetupVibe 2 que assume a instalação), `v1` com `found`, `edition` e `traces`, `files` (caminho, ação e quantas linhas vão para o `.local`), `moved` com as linhas de `~/.zshrc` e `~/.tmux.conf` que vão para os `.local`, segredos como `****`, `duplicates` (o que `--remove-legacy` remove), `linuxbrew`, `migrated` com a data da migração anterior e `command`, o comando do terminal. Caminhos dentro do home saem como `~/`.

**Efeitos e permissões.** Só leitura. Não roda o `migrate` nem escreve arquivo.

**Recusas e limites.** Não recusa: esta edição não tem o command `migrate`, então devolve `available: false` e `reason: "no-capability"`. A migração do SetupVibe 1 é feita pelas edições Remote, macOS, Windows, Linux e Server. A execução fica com a tool `migrate`.

**Exemplos.**

- **Saber se há o que migrar:** `migration_status {}` devolve `available` e `reason`.
- **Ver as linhas que mudam de arquivo:** `migration_status {}` devolve `moved.zshrc` com `export GITHUB_TOKEN=****` mascarado.
- **Escolher as duplicatas:** `migration_status {}` lista em `duplicates` os ids aceitos por `remove_legacy` da tool `migrate`.
- **Conferir depois de migrar:** `migration_status {}` devolve `reason: "migrated"` e `migrated.at`.
- **Perguntar por outra edição:** `migration_status { "edition": "omarchy" }` devolve `reason: "no-capability"`.

### Tool `logs`

**Finalidade.** Lista as execuções gravadas em `~/.setupvibe/logs` e devolve os eventos de uma delas.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `run` | string | não | a execução mais nova | Nome do arquivo de log devolvido em `runs` |

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** `ok`, `runs` (mais nova primeiro), `run` (o escolhido ou `null`), `events` com `time`, `item`, `action`, `status` e `message`, e `failed`, a contagem de eventos com falha.

**Efeitos e permissões.** Só leitura. Não apaga nem escreve log.

**Recusas e limites.** Um nome fora de `runs` devolve `{ ok: false, error, runs }` e marca `isError`, sem rodar o CLI.

**Exemplos.**

- **Ver a última execução:** `logs {}` devolve os eventos da execução mais nova.
- **Abrir uma execução específica:** `logs { "run": "2026-11-13T...-auto.log" }` devolve os eventos daquele arquivo.
- **Contar falhas:** `logs {}` devolve `failed`, a contagem de eventos com status fail.
- **Máquina sem execução:** `logs {}` devolve `runs: []` e `run: null`.
- **Investigar um install:** `logs {}` mostra o evento do item com a mensagem de erro abaixo do passo.

### Tool `tailscale`

**Finalidade.** Lê o cliente local do Tailscale: estado desta máquina, tailnet, máquinas com o tipo de conexão, serviços publicados e avisos de saúde.

**Entrada.**

Só o campo comum `edition`: texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** `ok: true`, `installed`, `state`, `version`, `authUrl` quando precisa de login, `tailnet`, `self`, `health`, `peers`, `exitNodeInUse`, `serve` e `error` quando a leitura falha.

**Efeitos e permissões.** Só leitura. Chama o cliente local (`tailscale status` e `serve`), sem a API da Tailscale, e pode levar alguns segundos.

**Recusas e limites.** Nenhuma recusa própria: sem o cliente instalado, devolve `installed: false`. O teste de rede (`netcheck`) fica no módulo Tailscale da TUI.

**Exemplos.**

- **Ver se o cliente existe:** `tailscale {}` devolve `installed: false` quando o Tailscale não está na máquina.
- **Ler o estado:** `tailscale {}` devolve `state: "Running"` e o IP da máquina em `self.ips`.
- **Listar as máquinas:** `tailscale {}` devolve `peers` com `online`, `relay` e `lastSeen` de cada uma.
- **Conferir serviços:** `tailscale {}` devolve `serve` com o endereço publicado e o destino.
- **Ver o exit node:** `tailscale {}` devolve `exitNodeInUse` quando a máquina usa um exit node.

### Tool `machine`

**Finalidade.** Devolve uma leitura da máquina: host, kernel, tempo ligado, CPU, carga, memória, swap, discos, rede e os processos que mais usam CPU.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `processes` | inteiro | não | `8` | Quantos processos devolver, de 0 a 50 |

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** `ok: true`, `info` (hostname, kernel, arquitetura, modelo e núcleos de CPU, carga, memória, swap, tempo ligado, discos e interfaces) e `live` (cpu, perCore, memUsed, memTotal, swapUsed, swapTotal, load, net, disks, temps, processes, processCount e uptimeSec).

**Efeitos e permissões.** Só leitura. Espera cerca de um segundo entre duas leituras, porque CPU e rede são calculadas por diferença.

**Recusas e limites.** Nenhuma recusa própria. Um valor de `processes` fora de 0 a 50 é recusado pelo schema.

**Exemplos.**

- **Fotografia da máquina:** `machine {}` devolve `info` e `live` com os oito processos de maior CPU.
- **Ver mais processos:** `machine { "processes": 20 }` devolve vinte processos.
- **Só o resumo:** `machine { "processes": 0 }` devolve `live.processes: []` e mantém CPU, memória e discos.
- **Conferir memória e swap:** `machine {}` devolve `live.memUsed`, `memTotal`, `swapUsed` e `swapTotal`.
- **Conferir disco:** `machine {}` devolve `info.disks` com uso, espaço livre e percentual por ponto de montagem.

### Tools da edição

Toda operação que altera a máquina parte de `dry_run: true` e devolve o plano
do `--dry-run` do próprio comando. Para aplicar, mande `dry_run: false` com
`confirm: true`, depois de mostrar o plano à pessoa. Uma ação sem `--dry-run`
no CLI devolve, na prévia, um plano no mesmo formato
(`{ dryRun, provider, action, target, steps[] }`) sem executar nada. Edição
fora da tool, campo desconhecido ou valor inválido saem com `exitCode: 2`
antes de o CLI rodar; um host recusado, como o Windows Server, sai com 11.
Nenhuma dessas tools existe quando o servidor sobe com `linux` ou `server`.

### Tool `omarchy_qemu`

**Finalidade.** Administra o QEMU da Omarchy pelos commands `qemu`: KVM, programas, mídia Debian e VMs.

**Entrada.** `operation.action` e os campos de cada ação:

| Ação | Campos | Prévia |
| --- | --- | --- |
| `doctor`, `iso_list`, `vm_list` | nenhum | só leitura |
| `status` | `name` | só leitura |
| `init`, `iso_fetch` | `dry_run`, `confirm` | `--dry-run` |
| `create` | `name`, `iso`, `cpus`, `memory_mib`, `disk_gib`, `ssh_port` | `--dry-run` |
| `start`, `stop`, `eject` | `name` | `--dry-run` |
| `provision` | `name`, `user`, `host_key_file`, `identity_file` | `--dry-run` |
| `rekey` | `name`, `host_key_file`, `confirm_name` | `--dry-run` |
| `remove` | `name`, `confirm_name`, `delete_disk` | `--dry-run` |

| Campo | Tipo | Obrigatório | Padrão | Ações | Efeito |
| --- | --- | --- | --- | --- | --- |
| `name` | string, letra ou dígito seguido de letras, dígitos, `_` ou `-`, até 40 caracteres | sim | – | todas, menos `doctor`, `iso_list`, `vm_list`, `init` e `iso_fetch` | Nome da VM |
| `iso` | `debian` ou `debian-12`/`debian-13` com versão e `-amd64-netinst` | não | a mídia Debian mais nova do cache | `create` | Mídia de instalação |
| `cpus` | inteiro de 1 a 256 | não | `2` | `create` | CPUs virtuais |
| `memory_mib` | inteiro de 512 a 1048576 | não | `4096` (4G) | `create` | Memória em MiB |
| `disk_gib` | inteiro de 2 a 65536 | não | `30` | `create` | Disco em GiB |
| `ssh_port` | inteiro de 1024 a 65535 | não | primeira porta livre a partir de `2222` | `create` | Porta do SSH encaminhada no host |
| `user` | string, login Linux de até 32 caracteres | sim em `provision` | – | `provision` | Conta pessoal no convidado |
| `host_key_file` | caminho absoluto | não em `provision`, sim em `rekey` | – | `provision`, `rekey` | Chave pública de host lida no console da VM; em `rekey`, a nova chave |
| `identity_file` | caminho absoluto | não | – | `provision` | Chave privada usada para entrar na VM |
| `confirm_name` | string, mesmo formato de `name` | sim para aplicar `remove` e `rekey` | – | `remove`, `rekey` | Repete o nome para remover ou trocar a chave fixada |
| `delete_disk` | boolean | não | `false` | `remove` | Apaga também o disco |
| `dry_run` | boolean | não | `true` | escritas | `true` devolve o plano; `false` aplica |
| `confirm` | boolean | não | `false` | escritas | A pessoa viu o plano e confirmou |

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** `ok`, `edition`, `exitCode`, `dryRun` nas escritas e `data` com o plano (`{ dryRun, provider, action, target, steps[] }`) ou o resultado do CLI.

**Efeitos e permissões.** A prévia não grava nada nem toma a trava. Aplicar exige `dry_run: false` e `confirm: true`; `remove` e `rekey` aplicados exigem ainda `confirm_name` igual a `name`, e o disco fica, salvo com `delete_disk: true`.

**Recusas e limites.** Nome inválido ou campo desconhecido saem com 2 antes do CLI. Uma falha devolve a mensagem sem `details`, porque o diagnóstico do convidado pode trazer conteúdo privado. `vm console` precisa de terminal e fica fora do MCP.

**Exemplos.**

- **Conferir o host:** `omarchy_qemu { "operation": { "action": "doctor" } }` devolve KVM, programas, memória e disco.
- **Prévia da mídia:** `omarchy_qemu { "operation": { "action": "iso_fetch" } }` devolve os passos de download e de assinatura sem baixar nada.
- **Prévia da VM:** `omarchy_qemu { "operation": { "action": "create", "name": "dev", "memory_mib": 4096 } }` devolve os passos sem criar o disco.
- **Preparar a Remote:** `omarchy_qemu { "operation": { "action": "provision", "name": "dev", "user": "ana", "host_key_file": "/home/ana/dev_host.pub" } }` mostra a conferência da chave e do binário.
- **Trocar a chave fixada:** `omarchy_qemu { "operation": { "action": "rekey", "name": "dev", "host_key_file": "/home/ana/dev_host.pub" } }` mostra a impressão digital antiga e a nova antes de trocar (spec 0078).
- **Remover:** `omarchy_qemu { "operation": { "action": "remove", "name": "dev", "confirm_name": "dev", "dry_run": false, "confirm": true } }` remove a definição e mantém o disco.

### Tool `omarchy_pack`

**Finalidade.** Consulta e aplica componentes do pack Promovaweb pelos commands `pack`.

**Entrada.** `operation.action` `list` e `show` sem campos; `install` com `components` e `backup_existing`; `update` e `remove` com `components`. As escritas recebem `dry_run` e `confirm`.

| Campo | Tipo | Obrigatório | Padrão | Ações | Efeito |
| --- | --- | --- | --- | --- | --- |
| `components` | array de 1 a 6 entre `shortcuts`, `portal`, `theme`, `wallpaper`, `plugin`, `tmux` | não | todos | `install`, `update`, `remove` | Componentes do pack |
| `backup_existing` | boolean | não | – | `install` | Guarda e substitui arquivos que já existem no destino |
| `dry_run` | boolean | não | `true` | escritas | `true` devolve o plano; `false` aplica |
| `confirm` | boolean | não | `false` | escritas | A pessoa viu o plano e confirmou |

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** O plano do `pack --dry-run` ou o resultado. Uma seleção bloqueada volta com `ok: false` e o plano em `data`.

**Efeitos e permissões.** Grava só em `~/.config` e `~/.local/share` da conta, com recibo e backup. A remoção preserva arquivos alterados pela pessoa.

**Recusas e limites.** Componente fora do manifesto sai com 2. Aplicar sem `confirm: true` sai com 2.

**Exemplos.**

- **Ver o pack:** `omarchy_pack { "operation": { "action": "list" } }` devolve os componentes.
- **Ver autoria e licença:** `omarchy_pack { "operation": { "action": "show" } }` devolve arquivos, dependências e licenças.
- **Prévia do tema:** `omarchy_pack { "operation": { "action": "install", "components": ["theme"] } }` devolve o plano e os conflitos.
- **Substituir com backup:** `omarchy_pack { "operation": { "action": "install", "backup_existing": true, "dry_run": false, "confirm": true } }` guarda os arquivos existentes antes de gravar.
- **Remover um componente:** `omarchy_pack { "operation": { "action": "remove", "components": ["theme"] } }` mostra o que volta do backup.

### Tool `edition_skills`

**Finalidade.** Gerencia as skills do catálogo pelos commands `skill`, por agente e escopo.

**Entrada.** `operation.action` (`list`, `install`, `update`, `remove`), `id` (skill ou grupo `promovaweb`, `recommended`; obrigatório em `install` e `remove`), `agent` (`codex`, `claude-code`, `opencode`, `antigravity-cli`; padrão `codex`) e `scope` (`project` ou `user`; padrão `project`). As escritas recebem `dry_run` e `confirm`.

| Campo | Tipo | Obrigatório | Padrão | Ações | Efeito |
| --- | --- | --- | --- | --- | --- |
| `id` | `brandfy-setup`, `companify-setup`, `termfy-init`, `herdrfy`, `astrofy-setup`, `designfy`, `discordfy`, `ebookfy-01-organizar`, `inboundfy`, `mvpfy`, `pagespeedfy-otimizar-pagina`, `specsfy-setup`, `better-accessibility`, ou os grupos `promovaweb` e `recommended` | sim em `install` e `remove` | todas as gerenciadas | todas | Skill ou grupo |
| `agent` | `codex`, `claude-code`, `opencode`, `antigravity-cli` | não | `codex` | todas | Agente que lê a skill |
| `scope` | `project`, `user` | não | `project` | todas | Projeto atual ou conta da sessão |
| `dry_run` | boolean | não | `true` | escritas | `true` devolve o plano; `false` aplica |
| `confirm` | boolean | não | `false` | escritas | A pessoa viu o plano e confirmou |

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** A lista de skills com revisão e destino, ou o plano e o resultado da operação. Uma falha mantém o relatório em `data`.

**Efeitos e permissões.** `list` só lê. As escritas gravam na pasta de skills do agente, com recibo; uma cópia alterada fora do SetupVibe é preservada.

**Recusas e limites.** ID fora do catálogo sai com 2. Edições Linux e Server não têm esta tool.

**Exemplos.**

- **Listar:** `edition_skills { "operation": { "action": "list" } }` devolve as skills do Codex no projeto.
- **Prévia de um grupo:** `edition_skills { "operation": { "action": "install", "id": "promovaweb" } }` devolve o plano sem baixar.
- **Instalar para o Claude Code:** `edition_skills { "operation": { "action": "install", "id": "herdrfy", "agent": "claude-code", "dry_run": false, "confirm": true } }`.
- **Atualizar na conta:** `edition_skills { "operation": { "action": "update", "scope": "user" } }` mostra as skills que mudam de revisão.
- **Remover:** `edition_skills { "operation": { "action": "remove", "id": "recommended", "dry_run": false, "confirm": true } }` remove o grupo gerenciado.

### Tool `edition_ecosystem`

**Finalidade.** Consulta o catálogo Promovaweb da edição e instala um CLI dele.

**Entrada.** `operation.action` `list`, sem campos, ou `install` com o `id` de um CLI do catálogo e `dry_run`, `confirm`.

| Campo | Tipo | Obrigatório | Padrão | Ações | Efeito |
| --- | --- | --- | --- | --- | --- |
| `id` | `clickupfy`, `designfy`, `discordfy`, `inboundfy`, `pagespeedfy`, `specsfy`, `astrofy`, `ebookfy`, `mvpfy`, `stacksfy` | sim | – | `install` | CLI do catálogo |
| `dry_run` | boolean | não | `true` | `install` | `true` devolve o plano; `false` instala |
| `confirm` | boolean | não | `false` | `install` | A pessoa viu o plano e confirmou |

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** `list` devolve os itens da categoria `promovaweb`, as distribuições e os projetos classificados; `install` devolve o plano ou o resultado do `install`.

**Efeitos e permissões.** A instalação usa a versão exata do catálogo pelo mise da edição.

**Recusas e limites.** ID fora do catálogo sai com 2 antes do CLI; um CLI sem suporte ao sistema sai com 11.

**Exemplos.**

- **Ver o catálogo:** `edition_ecosystem { "operation": { "action": "list" } }`.
- **Prévia:** `edition_ecosystem { "operation": { "action": "install", "id": "specsfy" } }` devolve o plano do `install --dry-run`.
- **Instalar:** `edition_ecosystem { "operation": { "action": "install", "id": "clickupfy", "dry_run": false, "confirm": true } }`.
- **Edição explícita:** `edition_ecosystem { "edition": "omarchy", "operation": { "action": "list" } }` mantém o alvo visível.
- **ID desconhecido:** `edition_ecosystem { "operation": { "action": "install", "id": "go" } }` sai com 2; use a tool `install` para o inventário.

## Resources

Resources são leituras passivas, sem argumento além do URI. O esquema `<bin>://` evita colisão com outros servidores no mesmo cliente.

### Tool `tailscale_manage`

**Finalidade.** Gerencia o Tailscale da máquina pelos commands `tailscale` (spec 0049): serviços publicados com o Serve, Funnel, configurações do nó (`tailscale set`), a sessão (`up`, `down`, `logout` e a URL de login) e o Painel (spec 0054), o SetupVibe pelo nome da máquina na tailnet. Existe na Remote, na Server, na Linux e na Omarchy.

**Entrada.** `operation.action` e os campos de cada ação; campos que não se aplicam à ação são ignorados:

- Leituras: `serve_list`, `funnel_list`, `prefs` e `login_url` (a URL de login de `tailscale login --url-only`, nunca uma chave de autenticação).
- `serve_add`: `port` (inteiro de 1 a 65535, porta local em `127.0.0.1`), `path` (como `/` ou `/app`), `listen` (porta na tailnet; obrigatória com `tcp`), `http` (boolean, HTTP no lugar de HTTPS) e `tcp` (boolean, repassa a porta TCP inteira).
- `serve_remove`: `path`, `listen`, `http` e `tcp`, como no `serve_add` que criou o endereço.
- `funnel_on` e `funnel_off`: `listen` (443, 8443 ou 10000; padrão 443).
- Painel (spec 0054): `panel_status` lê se o SetupVibe está publicado pelo nome da máquina na tailnet, com endereço, destino, porta e impedimentos; `panel_on` publica em HTTPS 443 `/` (nunca com Funnel) e corrige o destino quando a porta do serviço mudou, com `replace` (boolean) para substituir outro destino já publicado no endereço; `panel_off` remove só a entrada do painel.
- `set`: `accept_routes`, `accept_dns`, `advertise_exit_node`, `exit_node` (nome ou IP; `off` para parar), `exit_node_allow_lan`, `ssh`, `shields_up`, `hostname`, `advertise_routes` (CIDRs separados por vírgula) e `auto_update`.
- `up`, `down` e `logout`: `after` (de 1 a 60 segundos em segundo plano, só em `down` e `logout`).
- Nas escritas: `dry_run` (boolean; padrão `true`), `confirm` (boolean; padrão `false`), `confirm_public` (Funnel), `confirm_sensitive` (exit node, shields up ou SSH desligado) e `confirm_disconnect` (`down` e `logout`) e `confirm_replace` (`panel_on` com `replace`).

Campo comum: `edition`, com `remote`, `server`, `linux` ou `omarchy`; sem ele, vale a edição da conexão.

**Saída.** `ok`, `edition`, `exitCode`, `dryRun` nas escritas e `data` do command: `services` e `routes` no `serve_list`, `available`, `ports` e `listeners` no `funnel_list`, `settings`, `sudoRequired` e `exitNodes` no `prefs`, o plano (`steps`, `argv`, `sudoRequired`) numa prévia e `changes` no `set`, e `enabled`, `url`, `target`, `port`, `aligned` e `impediments` no `panel_status`.

**Efeitos e permissões.** As leituras não gravam nada. Toda escrita parte do `--dry-run`; aplicar exige `dry_run: false` e `confirm: true`, e a ação sensível pede ainda a sua confirmação nomeada. A escrita tenta sem sudo e repete com sudo quando o `tailscaled` recusa; sem sudo disponível, sai com 13 e sugere `tailscale set --operator=$USER`.

**Recusas e limites.** Aplicar sem `confirm`, `confirm_public`, `confirm_sensitive`, `confirm_disconnect` ou `confirm_replace` quando a ação pede recusa antes de qualquer chamada ao Tailscale, com o motivo para mostrar à pessoa. Outra edição em `edition` ou campo fora da faixa sai com 2. `down` e `logout` derrubam o acesso pela tailnet a esta máquina: use `after` para a resposta chegar antes. Nenhuma chave aparece na resposta.

**Exemplos.**

- **Listar os serviços:** `tailscale_manage { "operation": { "action": "serve_list" } }` devolve `services` com URL, destino e Funnel de cada endereço.
- **Prévia de publicação:** `tailscale_manage { "operation": { "action": "serve_add", "port": 3000, "path": "/app" } }` devolve o plano sem publicar.
- **Abrir na internet:** `tailscale_manage { "operation": { "action": "funnel_on", "listen": 443, "dry_run": false, "confirm": true, "confirm_public": true } }` abre o endereço depois de a pessoa ver a URL e a porta.
- **Publicar o Painel:** `tailscale_manage { "operation": { "action": "panel_on", "dry_run": false, "confirm": true } }` publica o SetupVibe em `https://<máquina>.<tailnet>.ts.net`; com outro destino no endereço, a recusa nomeia o destino e pede `replace: true` com `confirm_replace: true`.
- **Aceitar rotas:** `tailscale_manage { "operation": { "action": "set", "accept_routes": true, "dry_run": false, "confirm": true } }` liga a opção e devolve `changes`.
- **Desconectar com atraso:** `tailscale_manage { "operation": { "action": "down", "after": 5, "dry_run": false, "confirm": true, "confirm_disconnect": true } }` agenda a desconexão e responde antes da queda.

### Tool `docker_info`

**Finalidade.** Lê a versão da Docker Engine, a contagem de containers e imagens, o estado do Swarm e o uso de disco medido pelo serviço.

**Entrada.**

Só o campo comum `edition`: texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data` trazendo `engine_version`, `api_version`, `os`, `architecture`, `containers`, `running`, `paused`, `stopped`, `images`, `swarm` e uso de disco.

**Efeitos e permissões.** Só leitura pelo socket local do Docker. Exige acesso ao socket e, quando há conta do serviço neste home, o acesso ao Docker ligado.

**Recusas e limites.** Acesso ao Docker desligado ou socket sem permissão devolvem `exitCode: 7`; Docker ausente devolve `6`; Engine sem resposta devolve `5`. Por HTTP, esta tool só aparece com o acesso ao Docker ligado.

**Exemplos.**

- **Conferir a versão da Engine:** `docker_info {}` devolve `engine_version` e `api_version`.
- **Ver se o Swarm está ativo:** `docker_info {}` traz o campo `swarm` do nó local.
- **Contar containers ativos:** `docker_info {}` mostra `running`, `paused` e `stopped`.
- **Checar o sistema do daemon:** `docker_info {}` informa `os` e `architecture`.
- **Escolher a edição:** `docker_info { "edition": "server" }` lê a Engine pela edição Server.

### Tool `docker_containers`

**Finalidade.** Lista os containers do Docker local com ID curto, imagem, estado, portas, CPU, memória e criação.

**Entrada.**

Só o campo comum `edition`: texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.containers`, lista de containers com `short_id`, `name`, `image`, `state`, `status`, `ports`, `cpu_percent`, `mem_bytes` e `created`.

**Efeitos e permissões.** Só leitura pelo socket local do Docker. Exige acesso ao socket e acesso ao Docker ligado no serviço quando há conta configurada.

**Recusas e limites.** Sem serviço rodando, `cpu_percent` e `mem_bytes` podem vir nulos. Acesso desligado devolve `exitCode: 7`; Docker ausente devolve `6`; erro da Engine devolve `5`.

**Exemplos.**

- **Listar todos os containers:** `docker_containers {}` devolve a coleção completa.
- **Encontrar containers parados:** filtre `state != "running"` na lista devolvida por `docker_containers {}`.
- **Conferir portas publicadas:** consulte o campo `ports` de cada item de `docker_containers {}`.
- **Pegar o ID curto antes de uma ação:** use `short_id` retornado por `docker_containers {}`.
- **Consultar em outra edição:** `docker_containers { "edition": "linux" }` executa na edição Linux.

### Tool `docker_services`

**Finalidade.** Lista os serviços do Docker Swarm com modo, réplicas e imagem.

**Entrada.**

Só o campo comum `edition`: texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.services`, lista de serviços com `id`, `name`, `mode`, `replicas` e `image`.

**Efeitos e permissões.** Só leitura pelo socket local do Docker. Exige acesso ao socket e acesso ao Docker ligado no serviço quando há conta configurada.

**Recusas e limites.** Fora de um nó manager do Swarm, a lista sai vazia. Acesso desligado devolve `exitCode: 7`; Docker ausente devolve `6`; erro da Engine devolve `5`.

**Exemplos.**

- **Listar serviços do Swarm:** `docker_services {}` devolve todos os serviços do cluster.
- **Identificar serviços globais:** verifique `mode: "global"` nos itens de `docker_services {}`.
- **Checar réplicas desejadas e ativas:** leia `replicas` antes de escalar um serviço.
- **Conferir a imagem em execução:** leia `image` de cada serviço retornado.
- **Consultar pela edição Server:** `docker_services { "edition": "server" }` consulta usando a edição Server.

### Tool `docker_networks`

**Finalidade.** Lista as redes do Docker local com driver, escopo e quantidade de containers conectados.

**Entrada.**

Só o campo comum `edition`: texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.networks`, lista de redes com `id`, `name`, `driver`, `scope` e `containers`.

**Efeitos e permissões.** Só leitura pelo socket local do Docker. Exige acesso ao socket e acesso ao Docker ligado no serviço quando há conta configurada.

**Recusas e limites.** Acesso desligado devolve `exitCode: 7`; Docker ausente devolve `6`; erro da Engine devolve `5`.

**Exemplos.**

- **Listar todas as redes:** `docker_networks {}` mostra drivers e escopos locais.
- **Encontrar redes overlay do Swarm:** filtre `driver == "overlay"` no resultado.
- **Achar redes sem containers:** filtre `containers == 0` antes de chamar `docker_network_remove`.
- **Conferir a rede pública do Swarm:** procure `network_swarm_public` na lista.
- **Consultar na edição Remote:** `docker_networks { "edition": "remote" }` consulta pela edição Remote.

### Tool `docker_volumes`

**Finalidade.** Lista os volumes do Docker local com driver, ponto de montagem e tamanho da última medição.

**Entrada.**

Só o campo comum `edition`: texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.volumes`, lista de volumes com `name`, `driver`, `mountpoint`, `size_bytes` e `size_measured_at`.

**Efeitos e permissões.** Só leitura pelo socket local do Docker e pelo banco local do coletor. Exige acesso ao Docker ligado no serviço quando há conta configurada.

**Recusas e limites.** Sem medição prévia do coletor, `size_bytes` vem nulo. Acesso desligado devolve `exitCode: 7`; Docker ausente devolve `6`; erro da Engine devolve `5`.

**Exemplos.**

- **Listar volumes locais:** `docker_volumes {}` devolve nomes, drivers e tamanhos.
- **Conferir o ponto de montagem:** leia `mountpoint` de um volume específico.
- **Identificar volumes maiores:** ordene o retorno por `size_bytes`.
- **Ver quando o tamanho foi medido:** confira `size_measured_at` em cada item.
- **Consultar na edição Omarchy:** `docker_volumes { "edition": "omarchy" }` lê na edição Omarchy.

### Tool `docker_images`

**Finalidade.** Lista as imagens do Docker local com tags, tamanho, data de criação e contagem de containers em uso.

**Entrada.**

Só o campo comum `edition`: texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.images`, lista de imagens com `id`, `tags`, `size_bytes`, `created` e `in_use`.

**Efeitos e permissões.** Só leitura pelo socket local do Docker. Exige acesso ao socket e acesso ao Docker ligado no serviço quando há conta configurada.

**Recusas e limites.** Acesso desligado devolve `exitCode: 7`; Docker ausente devolve `6`; erro da Engine devolve `5`.

**Exemplos.**

- **Listar imagens locais:** `docker_images {}` mostra todas as imagens e suas tags.
- **Achar imagens sem uso:** filtre `in_use == 0` antes de chamar `docker_image_remove`.
- **Calcular espaço ocupado:** some `size_bytes` dos itens retornados.
- **Encontrar imagens sem tag:** procure itens com `tags` vazio.
- **Consultar na edição Linux:** `docker_images { "edition": "linux" }` lê na edição Linux.

### Tool `docker_logs`

**Finalidade.** Lê as últimas linhas de log de um container ou de um serviço do Docker Swarm, sem fluxo contínuo.

**Entrada.**

- `kind`: string (`container` ou `service`); obrigatório: sim; padrão: nenhum. Tipo do alvo.
- `ref`: string; obrigatório: sim; padrão: nenhum. ID ou nome do container ou serviço.
- `tail`: inteiro maior ou igual a 1; obrigatório: não; padrão: `200`. Quantidade de linhas finais (limitada a 1000 no MCP).
- `since`: string; obrigatório: não; padrão: nenhum. Duração relativa (`10m`, `1h`), timestamp Unix ou data ISO 8601.
- `timestamps`: boolean; obrigatório: não; padrão: `true`. Inclui o horário de cada linha.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.kind`, `data.ref`, `data.lines` (objetos com `ts`, `stream`, `line` e, em serviços, `task` e `node`) e `data.truncated`.

**Efeitos e permissões.** Só leitura pelo socket local do Docker. Exige acesso ao socket e acesso ao Docker ligado no serviço quando há conta configurada.

**Recusas e limites.** No MCP, `tail` é limitado a 1000 linhas e cada linha é cortada em 16 KiB com marca de corte. Não abre fluxo contínuo. Acesso desligado devolve `exitCode: 7`; alvo inexistente devolve `6`; `since` inválido devolve `2`; Swarm inativo ou erro da Engine devolvem `5`.

**Exemplos.**

- **Últimas linhas de um container:** `docker_logs { "kind": "container", "ref": "web-1", "tail": 100 }` lê as últimas 100 linhas.
- **Filtrar por janela de tempo:** `docker_logs { "kind": "container", "ref": "web-1", "since": "10m" }` traz apenas os últimos 10 minutos.
- **Logs de um serviço do Swarm:** `docker_logs { "kind": "service", "ref": "app_web", "tail": 200 }` devolve linhas com `task` e `node`.
- **Omitir horários:** `docker_logs { "kind": "container", "ref": "web-1", "timestamps": false }` remove o timestamp das linhas.
- **Limite máximo no MCP:** `docker_logs { "kind": "service", "ref": "app_web", "tail": 5000 }` limita a resposta a 1000 linhas.

### Tool `docker_container_start`

**Finalidade.** Inicia um container parado, com plano por padrão e confirmação obrigatória para executar.

**Entrada.**

- `ref`: string; obrigatório: sim; padrão: nenhum. ID completo, ID curto ou nome do container.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.steps` no plano ou `data.state` e `data.log` na execução real. Sem `confirm: true`, devolve `{ exitCode: 2, ok: false, error }`.

**Efeitos e permissões.** Com `dry_run: true`, nada muda. Com `dry_run: false` e `confirm: true`, inicia o container e grava o registro em `~/.setupvibe/logs/`.

**Recusas e limites.** Sem `confirm: true` com `dry_run: false`, recusa com `exitCode: 2`. Acesso desligado devolve `7`; container inexistente devolve `6`; erro da Engine devolve `5`.

**Exemplos.**

- **Ver o plano:** `docker_container_start { "ref": "web-1" }` mostra o plano sem iniciar.
- **Executar após confirmação:** `docker_container_start { "ref": "web-1", "dry_run": false, "confirm": true }` inicia o container.
- **Usar ID curto:** `docker_container_start { "ref": "a1b2c3d4e5f6", "dry_run": true }` monta o plano pelo ID curto.
- **Testar a guarda de confirmação:** `docker_container_start { "ref": "web-1", "dry_run": false }` recusa com código 2.
- **Informar a edição:** `docker_container_start { "edition": "remote", "ref": "web-1", "dry_run": true }` monta o plano na Remote.

### Tool `docker_container_stop`

**Finalidade.** Para um container em execução, com plano por padrão e confirmação obrigatória para executar.

**Entrada.**

- `ref`: string; obrigatório: sim; padrão: nenhum. ID completo, ID curto ou nome do container.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.steps` no plano ou `data.state` e `data.log` na execução real. Sem `confirm: true`, devolve `{ exitCode: 2, ok: false, error }`.

**Efeitos e permissões.** Com `dry_run: true`, nada muda. Com `dry_run: false` e `confirm: true`, para o container e grava o registro em `~/.setupvibe/logs/`.

**Recusas e limites.** Sem `confirm: true` com `dry_run: false`, recusa com `exitCode: 2`. Acesso desligado devolve `7`; container inexistente devolve `6`; erro da Engine devolve `5`.

**Exemplos.**

- **Ver o plano:** `docker_container_stop { "ref": "web-1" }` mostra o plano sem parar.
- **Executar após confirmação:** `docker_container_stop { "ref": "web-1", "dry_run": false, "confirm": true }` para o container.
- **Usar ID curto:** `docker_container_stop { "ref": "a1b2c3d4e5f6", "dry_run": true }` monta o plano pelo ID curto.
- **Testar a guarda de confirmação:** `docker_container_stop { "ref": "web-1", "dry_run": false }` recusa com código 2.
- **Informar a edição:** `docker_container_stop { "edition": "server", "ref": "web-1", "dry_run": true }` monta o plano na Server.

### Tool `docker_container_restart`

**Finalidade.** Reinicia um container, com plano por padrão e confirmação obrigatória para executar.

**Entrada.**

- `ref`: string; obrigatório: sim; padrão: nenhum. ID completo, ID curto ou nome do container.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.steps` no plano ou `data.state` e `data.log` na execução real. Sem `confirm: true`, devolve `{ exitCode: 2, ok: false, error }`.

**Efeitos e permissões.** Com `dry_run: true`, nada muda. Com `dry_run: false` e `confirm: true`, reinicia o container e grava o registro em `~/.setupvibe/logs/`.

**Recusas e limites.** Sem `confirm: true` com `dry_run: false`, recusa com `exitCode: 2`. Acesso desligado devolve `7`; container inexistente devolve `6`; erro da Engine devolve `5`.

**Exemplos.**

- **Ver o plano:** `docker_container_restart { "ref": "web-1" }` mostra o plano sem reiniciar.
- **Executar após confirmação:** `docker_container_restart { "ref": "web-1", "dry_run": false, "confirm": true }` reinicia o container.
- **Usar ID curto:** `docker_container_restart { "ref": "a1b2c3d4e5f6", "dry_run": true }` monta o plano pelo ID curto.
- **Testar a guarda de confirmação:** `docker_container_restart { "ref": "web-1", "dry_run": false }` recusa com código 2.
- **Informar a edição:** `docker_container_restart { "edition": "linux", "ref": "web-1", "dry_run": true }` monta o plano na Linux.

### Tool `docker_container_remove`

**Finalidade.** Remove um container parado sem forçar, com plano por padrão e confirmação obrigatória para executar.

**Entrada.**

- `ref`: string; obrigatório: sim; padrão: nenhum. ID completo, ID curto ou nome do container.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` remove.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.steps` no plano ou `data.target`, `data.name` e `data.log` na execução real. Sem `confirm: true`, devolve `{ exitCode: 2, ok: false, error }`.

**Efeitos e permissões.** Com `dry_run: true`, nada muda. Com `dry_run: false` e `confirm: true`, remove o container parado e grava o registro em `~/.setupvibe/logs/`.

**Recusas e limites.** Nunca força: um container em execução é recusado pela Engine com `exitCode: 5`. Sem `confirm: true` com `dry_run: false`, recusa com `2`. Acesso desligado devolve `7`; container inexistente devolve `6`.

**Exemplos.**

- **Ver o plano:** `docker_container_remove { "ref": "web-1" }` mostra o plano sem remover.
- **Remover após confirmação:** `docker_container_remove { "ref": "web-1", "dry_run": false, "confirm": true }` remove o container parado.
- **Usar ID curto:** `docker_container_remove { "ref": "a1b2c3d4e5f6", "dry_run": true }` monta o plano pelo ID curto.
- **Testar a guarda de confirmação:** `docker_container_remove { "ref": "web-1", "dry_run": false }` recusa com código 2.
- **Informar a edição:** `docker_container_remove { "edition": "omarchy", "ref": "web-1", "dry_run": true }` monta o plano na Omarchy.

### Tool `docker_service_scale`

**Finalidade.** Escala um serviço replicado do Docker Swarm, com plano por padrão e confirmação obrigatória para executar.

**Entrada.**

- `ref`: string; obrigatório: sim; padrão: nenhum. ID ou nome do serviço do Swarm.
- `replicas`: inteiro de 0 a 100; obrigatório: sim; padrão: nenhum. Quantidade desejada de réplicas.
- `version`: inteiro maior ou igual a 0; obrigatório: não; padrão: nenhum. Índice de versão esperado do serviço lido no plano (`--service-version`).
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` escala.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.from`, `data.to`, `data.version` e `data.steps` no plano, ou `data.replicas`, `data.version` e `data.log` na execução real.

**Efeitos e permissões.** Com `dry_run: true`, nada muda. Com `dry_run: false` e `confirm: true`, atualiza as réplicas no Swarm e grava o registro em `~/.setupvibe/logs/`.

**Recusas e limites.** Recusa serviço global com `exitCode: 2`. Sem `confirm: true` com `dry_run: false`, recusa com `2`. Fora de um manager do Swarm ou em conflito de versão (`409`), devolve `5`. Acesso desligado devolve `7`; serviço inexistente devolve `6`.

**Exemplos.**

- **Ver o plano:** `docker_service_scale { "ref": "app_web", "replicas": 3 }` devolve o plano com a versão atual.
- **Escalar após confirmação:** `docker_service_scale { "ref": "app_web", "replicas": 3, "version": 10, "dry_run": false, "confirm": true }` aplica na versão 10.
- **Zerar réplicas no plano:** `docker_service_scale { "ref": "app_web", "replicas": 0, "dry_run": true }` mostra o plano para 0 réplicas.
- **Testar a guarda de confirmação:** `docker_service_scale { "ref": "app_web", "replicas": 2, "dry_run": false }` recusa com código 2.
- **Informar a edição:** `docker_service_scale { "edition": "server", "ref": "app_web", "replicas": 2, "dry_run": true }` monta o plano na Server.

### Tool `docker_service_restart`

**Finalidade.** Reinicia um serviço do Docker Swarm incrementando `TaskTemplate.ForceUpdate`, com plano por padrão e confirmação obrigatória para executar.

**Entrada.**

- `ref`: string; obrigatório: sim; padrão: nenhum. ID ou nome do serviço do Swarm.
- `version`: inteiro maior ou igual a 0; obrigatório: não; padrão: nenhum. Índice de versão esperado do serviço lido no plano (`--service-version`).
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` reinicia.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.forceUpdate`, `data.version` e `data.steps` no plano, ou `data.forceUpdate`, `data.version` e `data.log` na execução real.

**Efeitos e permissões.** Com `dry_run: true`, nada muda. Com `dry_run: false` e `confirm: true`, incrementa `ForceUpdate` no Swarm e grava o registro em `~/.setupvibe/logs/`.

**Recusas e limites.** Sem `confirm: true` com `dry_run: false`, recusa com `exitCode: 2`. Fora de um manager do Swarm ou em conflito de versão (`409`), devolve `5`. Acesso desligado devolve `7`; serviço inexistente devolve `6`.

**Exemplos.**

- **Ver o plano:** `docker_service_restart { "ref": "worker" }` devolve o plano com o novo `ForceUpdate` e a versão atual.
- **Reiniciar após confirmação:** `docker_service_restart { "ref": "worker", "version": 4, "dry_run": false, "confirm": true }` reinicia exigindo a versão 4.
- **Reiniciar sem fixar versão:** `docker_service_restart { "ref": "worker", "dry_run": false, "confirm": true }` usa a versão lida na hora.
- **Testar a guarda de confirmação:** `docker_service_restart { "ref": "worker", "dry_run": false }` recusa com código 2.
- **Informar a edição:** `docker_service_restart { "edition": "remote", "ref": "worker", "dry_run": true }` monta o plano na Remote.

### Tool `docker_service_remove`

**Finalidade.** Remove um serviço avulso do Docker Swarm (recusa serviços de stack), com plano por padrão e confirmação obrigatória para executar.

**Entrada.**

- `ref`: string; obrigatório: sim; padrão: nenhum. ID ou nome do serviço avulso do Swarm.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` remove.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.steps` no plano ou `data.target`, `data.name` e `data.log` na execução real. Sem `confirm: true`, devolve `{ exitCode: 2, ok: false, error }`.

**Efeitos e permissões.** Com `dry_run: true`, nada muda. Com `dry_run: false` e `confirm: true`, remove o serviço avulso e grava o registro em `~/.setupvibe/logs/`.

**Recusas e limites.** Serviço com o rótulo `com.docker.stack.namespace` é recusado com `exitCode: 2`. Sem `confirm: true` com `dry_run: false`, recusa com `2`. Fora de um manager do Swarm devolve `5`; acesso desligado devolve `7`; serviço inexistente devolve `6`.

**Exemplos.**

- **Ver o plano:** `docker_service_remove { "ref": "worker" }` mostra o plano sem remover.
- **Remover após confirmação:** `docker_service_remove { "ref": "worker", "dry_run": false, "confirm": true }` remove o serviço avulso.
- **Recusa em serviço de stack:** `docker_service_remove { "ref": "portainer_portainer", "dry_run": true }` recusa citando a stack.
- **Testar a guarda de confirmação:** `docker_service_remove { "ref": "worker", "dry_run": false }` recusa com código 2.
- **Informar a edição:** `docker_service_remove { "edition": "server", "ref": "worker", "dry_run": true }` monta o plano na Server.

### Tool `docker_image_remove`

**Finalidade.** Remove uma imagem sem uso sem forçar, com plano por padrão e confirmação obrigatória para executar.

**Entrada.**

- `ref`: string; obrigatório: sim; padrão: nenhum. ID ou referência `repositorio:tag` da imagem.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` remove.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.steps` no plano ou `data.target`, `data.name` e `data.log` na execução real. Sem `confirm: true`, devolve `{ exitCode: 2, ok: false, error }`.

**Efeitos e permissões.** Com `dry_run: true`, nada muda. Com `dry_run: false` e `confirm: true`, remove a imagem sem uso e grava o registro em `~/.setupvibe/logs/`.

**Recusas e limites.** Nunca força: imagem em uso por container é recusada pela Engine com `exitCode: 5`. Sem `confirm: true` com `dry_run: false`, recusa com `2`. Acesso desligado devolve `7`; imagem inexistente devolve `6`.

**Exemplos.**

- **Ver o plano:** `docker_image_remove { "ref": "nginx:1.27" }` mostra o plano sem remover.
- **Remover após confirmação:** `docker_image_remove { "ref": "nginx:1.27", "dry_run": false, "confirm": true }` remove a imagem sem uso.
- **Usar ID da imagem:** `docker_image_remove { "ref": "sha256:abc123", "dry_run": true }` monta o plano pelo ID.
- **Testar a guarda de confirmação:** `docker_image_remove { "ref": "nginx:1.27", "dry_run": false }` recusa com código 2.
- **Informar a edição:** `docker_image_remove { "edition": "linux", "ref": "nginx:1.27", "dry_run": true }` monta o plano na Linux.

### Tool `docker_volume_remove`

**Finalidade.** Remove um volume sem uso sem forçar, com plano por padrão e confirmação obrigatória para executar.

**Entrada.**

- `ref`: string; obrigatório: sim; padrão: nenhum. Nome do volume Docker.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` remove.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.steps` no plano ou `data.target`, `data.name` e `data.log` na execução real. Sem `confirm: true`, devolve `{ exitCode: 2, ok: false, error }`.

**Efeitos e permissões.** Com `dry_run: true`, nada muda. Com `dry_run: false` e `confirm: true`, remove o volume sem uso e grava o registro em `~/.setupvibe/logs/`.

**Recusas e limites.** Nunca força: volume montado em container é recusado pela Engine com `exitCode: 5`. Sem `confirm: true` com `dry_run: false`, recusa com `2`. Acesso desligado devolve `7`; volume inexistente devolve `6`.

**Exemplos.**

- **Ver o plano:** `docker_volume_remove { "ref": "pgdata" }` mostra o plano sem remover.
- **Remover após confirmação:** `docker_volume_remove { "ref": "pgdata", "dry_run": false, "confirm": true }` remove o volume sem uso.
- **Conferir antes com volumes:** use `docker_volumes {}` para confirmar o nome exato.
- **Testar a guarda de confirmação:** `docker_volume_remove { "ref": "pgdata", "dry_run": false }` recusa com código 2.
- **Informar a edição:** `docker_volume_remove { "edition": "remote", "ref": "pgdata", "dry_run": true }` monta o plano na Remote.

### Tool `docker_network_remove`

**Finalidade.** Remove uma rede sem containers conectados sem forçar, com plano por padrão e confirmação obrigatória para executar.

**Entrada.**

- `ref`: string; obrigatório: sim; padrão: nenhum. ID ou nome da rede Docker.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` remove.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.steps` no plano ou `data.target`, `data.name` e `data.log` na execução real. Sem `confirm: true`, devolve `{ exitCode: 2, ok: false, error }`.

**Efeitos e permissões.** Com `dry_run: true`, nada muda. Com `dry_run: false` e `confirm: true`, remove a rede sem containers e grava o registro em `~/.setupvibe/logs/`.

**Recusas e limites.** Nunca força: rede com containers conectados ou rede padrão do Docker é recusada pela Engine com `exitCode: 5`. Sem `confirm: true` com `dry_run: false`, recusa com `2`. Acesso desligado devolve `7`; rede inexistente devolve `6`.

**Exemplos.**

- **Ver o plano:** `docker_network_remove { "ref": "app-net" }` mostra o plano sem remover.
- **Remover após confirmação:** `docker_network_remove { "ref": "app-net", "dry_run": false, "confirm": true }` remove a rede livre.
- **Conferir antes com redes:** use `docker_networks {}` para checar se `containers` é zero.
- **Testar a guarda de confirmação:** `docker_network_remove { "ref": "app-net", "dry_run": false }` recusa com código 2.
- **Informar a edição:** `docker_network_remove { "edition": "server", "ref": "app-net", "dry_run": true }` monta o plano na Server.

### Tool `docker_stacks`

**Finalidade.** Lista as stacks do Docker Swarm (em execução e paradas registradas em `managed_stacks`), com serviços, réplicas, origem, caminho do arquivo fonte e data da última atualização.

**Entrada.**

Nenhum parâmetro obrigatório.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.stacks`: cada item traz `name`, `services`, `runningReplicas`, `desiredReplicas`, `origin` (`adopted`, `setupvibe`, `portainer` ou `none`), `status` (`running` ou `stopped`), `updatedAt` e `source` (`path`, `sha256`, `origin`, `missing`, `adoptedAt`, `deployedAt`, `deployedSha256` e `drift`).

**Efeitos e permissões.** Só leitura. Lê a Docker Engine API pelo socket local e a tabela `managed_stacks` de `~/.setupvibe/service.db`.

**Recusas e limites.** Acesso ao Docker desligado devolve `exitCode: 7`; Docker ausente devolve `6`; máquina fora de um manager do Swarm ou erro da Engine devolve `5`.

**Exemplos.**

- **Listar todas as stacks:** `docker_stacks {}` devolve as stacks em execução e as paradas registradas.
- **Conferir origem do arquivo fonte:** leia `source.path` e `origin` (`adopted`, `setupvibe`, `portainer` ou `none`) para saber se a stack já tem fonte vinculada.
- **Detectar drift ou réplicas degradadas:** confira `source.drift` e compare `runningReplicas` com `desiredReplicas` em cada item de `data.stacks`.
- **Listar na edição Server:** `docker_stacks { "edition": "server" }` consulta a edição Server.
- **Listar na edição Linux:** `docker_stacks { "edition": "linux" }` consulta a edição Linux.

### Tool `docker_stack_show`

**Finalidade.** Mostra o detalhe de uma stack do Docker Swarm: serviços, redes, configs, segredos e metadados do arquivo fonte registrado.

**Entrada.**

- `name`: string; obrigatório: sim; padrão: nenhum. Nome da stack do Swarm (minúsculas, números, hífen e sublinhado, até 63 caracteres).
- `yaml`: boolean; obrigatório: não; padrão: `false`. Quando `true`, devolve apenas o conteúdo do arquivo fonte registrado na saída textual.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.name`, `data.status`, `data.origin`, `data.source`, `data.services`, `data.networks`, `data.configs`, `data.secrets` e `data.file` (`{ origin, yaml, size, updatedAt, versions }` ou `null`).

**Efeitos e permissões.** Só leitura. Lê a Engine API pelo socket local e o arquivo fonte registrado, quando existir.

**Recusas e limites.** Stack inexistente ou `yaml: true` em stack sem arquivo fonte registrado (ou ausente no disco) devolve `exitCode: 6`. Nome inválido devolve `2`; acesso desligado devolve `7`; máquina fora de um manager devolve `5`.

**Exemplos.**

- **Ver detalhe completo:** `docker_stack_show { "name": "redis" }` mostra serviços, redes, configs, segredos e metadados da fonte.
- **Ler apenas o YAML fonte:** `docker_stack_show { "name": "portainer", "yaml": true }` devolve o conteúdo do arquivo fonte da stack `portainer`.
- **Inspecionar serviços antes de escalar:** leia `data.services` de `docker_stack_show { "name": "demo" }` para ver IDs, modos e réplicas.
- **Consultar na edição Server:** `docker_stack_show { "edition": "server", "name": "redis" }` lê o detalhe na Server.
- **Consultar na edição Remote:** `docker_stack_show { "edition": "remote", "name": "redis", "yaml": false }` lê o detalhe estruturado na Remote.

### Tool `docker_stack_candidates`

**Finalidade.** Varre as pastas configuradas em `docker.stackSearchPaths` atrás de arquivos `*.yml` e `*.yaml` com `services:` e devolve até 5 candidatos ranqueados por stack do Swarm.

**Entrada.**

- `name`: string; obrigatório: não; padrão: nenhum. Nome opcional de uma stack para filtrar a busca.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.stacks` (cada item com `name`, `managed`, `sourcePath` e `candidates` trazendo `path`, `score`, `common`, `missing`, `extraInFile` e `imageMatches`), `data.searchPaths` e `data.partial`.

**Efeitos e permissões.** Só leitura. Consulta a Engine API pelo socket local e lê os diretórios de `docker.stackSearchPaths` até 3 níveis de profundidade.

**Recusas e limites.** Stack filtrada inexistente ou Docker ausente devolve `exitCode: 6`. Nome inválido devolve `2`; acesso desligado devolve `7`; fora de um manager devolve `5`. Arquivos acima de 512 KiB, `node_modules`, `.git` e pastas ocultas são ignorados; a busca encerra em 5 s (`partial: true`).

**Exemplos.**

- **Buscar candidatos de todas as stacks:** `docker_stack_candidates {}` lista os melhores arquivos fonte para cada stack do servidor.
- **Filtrar por uma stack:** `docker_stack_candidates { "name": "redis" }` devolve os até 5 candidatos mais parecidos com `redis`.
- **Conferir serviços em comum antes de adotar:** leia `data.stacks[0].candidates[0].common` em `docker_stack_candidates { "name": "redis" }`.
- **Buscar na edição Server:** `docker_stack_candidates { "edition": "server", "name": "redis" }` varre os caminhos na Server.
- **Buscar na edição Linux:** `docker_stack_candidates { "edition": "linux" }` lista os candidatos na Linux.

### Tool `docker_stack_adopt`

**Finalidade.** Vincula uma stack do Docker Swarm ao seu arquivo Compose fonte na tabela `managed_stacks` do `service.db`, com plano por padrão e confirmação obrigatória para gravar.

**Entrada.**

- `name`: string; obrigatório: sim; padrão: nenhum. Nome da stack do Swarm (`^[a-z0-9][a-z0-9_-]{0,62}$`).
- `file`: string; obrigatório: sim; padrão: nenhum. Caminho do arquivo Compose fonte em disco.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano com a comparação arquivo × Swarm; `false` grava o vínculo no banco.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.name`, `data.path`, `data.sha256`, `data.comparison` (`common`, `onlyInFile`, `onlyInSwarm`, `imageMatches`), `data.steps` no plano ou `data.log` na execução. Sem `confirm: true`, devolve `{ exitCode: 2, ok: false, error }`.

**Efeitos e permissões.** Com `dry_run: true`, nada muda. Com `dry_run: false` e `confirm: true`, grava a linha em `managed_stacks` de `~/.setupvibe/service.db` com o caminho absoluto resolvido e `source_sha256`, e escreve o log em `~/.setupvibe/logs/`. Não altera o arquivo fonte nem o Swarm.

**Recusas e limites.** Sem `confirm: true` com `dry_run: false`, recusa com `exitCode: 2`. Arquivo inexistente devolve `6`; arquivo ilegível ou acesso desligado devolve `7`; arquivo acima de 512 KiB, sem `services:`, sem serviços em comum com stack em execução ou já vinculado a outra stack devolve `2`; fora de um manager devolve `5`.

**Exemplos.**

- **Ver o plano e a comparação:** `docker_stack_adopt { "name": "redis", "file": "~/stacks-internos/redis/redis.yaml" }` devolve o plano com `dry_run: true`.
- **Adotar após confirmação:** `docker_stack_adopt { "name": "redis", "file": "~/stacks-internos/redis/redis.yaml", "dry_run": false, "confirm": true }` grava o vínculo no `service.db`.
- **Testar a guarda de confirmação:** `docker_stack_adopt { "name": "redis", "file": "~/stacks-internos/redis/redis.yaml", "dry_run": false }` recusa com código 2.
- **Planejar na edição Server:** `docker_stack_adopt { "edition": "server", "name": "redis", "file": "/srv/redis/redis.yaml", "dry_run": true }` monta o plano na Server.
- **Planejar na edição Omarchy:** `docker_stack_adopt { "edition": "omarchy", "name": "redis", "file": "~/stacks-internos/redis/redis.yaml", "dry_run": true }` monta o plano na Omarchy.

### Tool `docker_stack_release`

**Finalidade.** Remove o vínculo de uma stack na tabela `managed_stacks` do `service.db` sem tocar no arquivo fonte nem no Swarm, com plano por padrão e confirmação obrigatória para executar.

**Entrada.**

- `name`: string; obrigatório: sim; padrão: nenhum. Nome da stack atualmente gerida.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` remove a linha do banco.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.name`, `data.released`, `data.sourcePath`, `data.steps` no plano ou `data.log` na execução. Sem `confirm: true`, devolve `{ exitCode: 2, ok: false, error }`.

**Efeitos e permissões.** Com `dry_run: true`, nada muda. Com `dry_run: false` e `confirm: true`, apaga apenas a linha em `managed_stacks` e registra o log em `~/.setupvibe/logs/`. O arquivo fonte e os serviços no Swarm permanecem intactos.

**Recusas e limites.** Sem `confirm: true` com `dry_run: false`, recusa com `exitCode: 2`. Stack não gerida devolve `6`; acesso desligado devolve `7`; erro da Engine devolve `5`.

**Exemplos.**

- **Ver o plano de liberação:** `docker_stack_release { "name": "redis" }` mostra o plano com `dry_run: true`.
- **Liberar após confirmação:** `docker_stack_release { "name": "redis", "dry_run": false, "confirm": true }` remove o vínculo sem apagar o arquivo.
- **Testar a guarda de confirmação:** `docker_stack_release { "name": "redis", "dry_run": false }` recusa com código 2.
- **Planejar na edição Server:** `docker_stack_release { "edition": "server", "name": "redis", "dry_run": true }` monta o plano na Server.
- **Planejar na edição Remote:** `docker_stack_release { "edition": "remote", "name": "redis", "dry_run": true }` monta o plano na Remote.

### Tool `docker_stack_graph`

**Finalidade.** Devolve o mapa topológico de uma stack do Docker Swarm (serviços, redes, volumes, segredos, configs e portas publicadas), suas arestas e as diferenças entre o arquivo fonte e o Swarm.

**Entrada.**

- `name`: string; obrigatório: sim; padrão: nenhum. Nome da stack do Swarm.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.name`, `data.source`, `data.nodes` (serviços com réplicas, estado e imagem; recursos com `external`; portas), `data.edges` (ligações serviço → recurso e serviço → porta) e `data.diff` (`ok`, `so-no-arquivo`, `so-no-swarm` ou `diferente`).

**Efeitos e permissões.** Só leitura. Lê a Engine API pelo socket local e, quando a stack é gerida, o arquivo fonte registrado.

**Recusas e limites.** Stack inexistente no Swarm e em `managed_stacks` ou Docker ausente devolve `exitCode: 6`. Nome inválido devolve `2`; acesso desligado devolve `7`; fora de um manager devolve `5`. Em stack sem arquivo fonte, monta o mapa só com os dados do Swarm.

**Exemplos.**

- **Ler o mapa da stack redis:** `docker_stack_graph { "name": "redis" }` devolve nós, arestas e diff.
- **Inspecionar divergências arquivo × Swarm:** leia `data.diff` em `docker_stack_graph { "name": "demo" }`.
- **Verificar recursos externos:** confira `external: true` nos nós de rede e volume de `docker_stack_graph { "name": "redis" }`.
- **Consultar na edição Server:** `docker_stack_graph { "edition": "server", "name": "redis" }` devolve o mapa na Server.
- **Consultar na edição Linux:** `docker_stack_graph { "edition": "linux", "name": "redis" }` devolve o mapa na Linux.

### Tool `docker_stack_save`

**Finalidade.** Valida um YAML de stack com `docker stack config -c -` (na pasta do arquivo fonte) e, com `dry_run: false`, grava no próprio arquivo fonte da stack gerida com trava por `base_sha256`, mantendo até 10 versões anteriores em `~/.setupvibe/stacks/<nome>/versions/`. Para uma stack nova, cria `~/.setupvibe/stacks/<nome>/stack.yml` e a registra em `managed_stacks`.

**Entrada.**

- `name`: string; obrigatório: sim; padrão: nenhum. Nome da stack (`^[a-z0-9][a-z0-9_-]{0,62}$`).
- `yaml`: string; obrigatório: sim; padrão: nenhum. Conteúdo YAML Compose, até 512 KiB.
- `base_sha256`: string; obrigatório: não (obrigatório em stacks geridas); padrão: nenhum. SHA-256 esperado do arquivo fonte atual; recusa gravar se o arquivo mudou por fora.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` só valida o YAML sem gravar; `false` grava o arquivo fonte e arquiva a versão anterior.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.saved`, `data.dryRun`, `data.path`, `data.origin`, `data.sha256`, `data.version` (quando uma versão anterior foi arquivada) e `data.log`. Em erro de validação ou conflito de `base_sha256`, devolve erro sem alterar o arquivo.

**Efeitos e permissões.** Com `dry_run: true`, apenas valida usando arquivo temporário `0600` em pasta `0700` apagado ao final. Com `dry_run: false`, arquiva o conteúdo anterior em `~/.setupvibe/stacks/<nome>/versions/<AAAAMMDD-HHMMSS>.yml` (`0600`, máximo 10 versões), grava o texto no arquivo fonte por troca atômica, atualiza `managed_stacks` e registra o log em `~/.setupvibe/logs/`. Exige o CLI `docker` 25 ou superior.

**Recusas e limites.** Nome inválido, stack em execução sem fonte adotada, `base_sha256` ausente ou divergente, YAML vazio, acima de 512 KiB ou recusado por `docker stack config` devolve `exitCode: 2` sem alterar o arquivo atual. CLI `docker` ausente ou arquivo fonte ausente devolve `6`; acesso desligado ou arquivo sem escrita devolve `7`; erro da Engine devolve `5`.

**Exemplos.**

- **Validar sem gravar:** `docker_stack_save { "name": "demo", "yaml": "services:\n  web:\n    image: nginx:alpine\n" }` valida com `dry_run: true`.
- **Criar e registrar stack nova:** `docker_stack_save { "name": "demo", "yaml": "services:\n  web:\n    image: nginx:alpine\n", "dry_run": false }` cria `~/.setupvibe/stacks/demo/stack.yml`.
- **Atualizar stack gerida com trava SHA-256:** `docker_stack_save { "name": "demo", "yaml": "services:\n  web:\n    image: nginx:1.27-alpine\n", "base_sha256": "<sha256-atual>", "dry_run": false }` grava no lugar e arquiva a versão anterior.
- **Validar na edição Server:** `docker_stack_save { "edition": "server", "name": "demo", "yaml": "services:\n  web:\n    image: nginx:alpine\n", "dry_run": true }` valida na Server.
- **Validar na edição Linux:** `docker_stack_save { "edition": "linux", "name": "demo", "yaml": "services:\n  web:\n    image: nginx:alpine\n", "dry_run": true }` valida na Linux.

### Tool `docker_stack_deploy`

**Finalidade.** Valida o arquivo fonte registrado na pasta dele e faz o deploy de uma stack do Swarm, com plano por padrão e confirmação obrigatória para executar.

**Entrada.**

- `name`: string; obrigatório: sim; padrão: nenhum. Nome da stack com arquivo fonte registrado em `managed_stacks`.
- `prune`: boolean; obrigatório: não; padrão: `false`. Quando `true`, remove serviços que não estão mais no arquivo fonte (`--prune`).
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano (criar, atualizar, remover e avisos); `false` executa o deploy.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.name`, `data.file`, `data.origin`, `data.prune`, `data.create`, `data.update`, `data.remove`, `data.warnings` e `data.steps` no plano, ou `data.log` e a saída do CLI na execução real. Sem `confirm: true`, devolve `{ exitCode: 2, ok: false, error }`.

**Efeitos e permissões.** Com `dry_run: true`, nada muda. Com `dry_run: false` e `confirm: true`, valida com `docker stack config`, roda `docker stack deploy --detach=true --with-registry-auth -c <arquivo-fonte> <nome>` na pasta do arquivo fonte, grava `deployed_at` e `deployed_sha256` em `managed_stacks` e registra o log em `~/.setupvibe/logs/`. Exige CLI `docker` 25 ou superior.

**Recusas e limites.** Sem `confirm: true` com `dry_run: false`, recusa com `exitCode: 2`. Stack sem arquivo fonte registrado, arquivo fonte ausente ou CLI `docker` ausente devolve `6`. Acesso desligado devolve `7`; fora de um manager ou erro do CLI devolve `5`. Na stack `portainer`, o plano inclui o aviso de que ela é gerida pelo item `portainer`.

**Exemplos.**

- **Ver o plano de deploy:** `docker_stack_deploy { "name": "demo" }` mostra os serviços a criar e atualizar.
- **Ver o plano com prune:** `docker_stack_deploy { "name": "demo", "prune": true, "dry_run": true }` lista também os serviços a remover.
- **Executar após confirmação:** `docker_stack_deploy { "name": "demo", "dry_run": false, "confirm": true }` aplica o arquivo fonte no Swarm.
- **Testar a guarda de confirmação:** `docker_stack_deploy { "name": "demo", "dry_run": false }` recusa com código 2.
- **Planejar na edição Server:** `docker_stack_deploy { "edition": "server", "name": "demo", "dry_run": true }` monta o plano na Server.

### Tool `docker_stack_remove`

**Finalidade.** Remove uma stack do Swarm e, opcionalmente, apaga a pasta gerida pelo SetupVibe e o histórico de versões, com plano por padrão e confirmação obrigatória para executar. Nunca apaga o arquivo fonte de uma stack adotada.

**Entrada.**

- `name`: string; obrigatório: sim; padrão: nenhum. Nome da stack do Swarm.
- `delete_file`: boolean; obrigatório: não; padrão: `false`. Quando `true`, apaga `~/.setupvibe/stacks/<nome>/` e `versions/` (`--delete-file`); nunca apaga arquivo fonte de stack adotada.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano (serviços, redes, configs, segredos e avisos); `false` remove.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.name`, `data.deleteFile`, `data.origin`, `data.services`, `data.networks`, `data.configs`, `data.secrets`, `data.warnings` e `data.steps` no plano, ou `data.log` na execução real. Sem `confirm: true`, devolve `{ exitCode: 2, ok: false, error }`.

**Efeitos e permissões.** Com `dry_run: true`, nada muda. Com `dry_run: false` e `confirm: true`, roda `docker stack rm <nome>`, apaga `~/.setupvibe/stacks/<nome>/` se `delete_file: true` (preservando sempre arquivos fonte de stacks adotadas) e grava o registro em `~/.setupvibe/logs/`. Exige CLI `docker` 25 ou superior.

**Recusas e limites.** Sem `confirm: true` com `dry_run: false`, recusa com `exitCode: 2`. Stack inexistente ou CLI `docker` ausente devolve `6`. Acesso desligado devolve `7`; fora de um manager ou erro do CLI devolve `5`. Na stack `portainer`, o plano inclui o aviso de que ela é gerida pelo item `portainer`.

**Exemplos.**

- **Ver o plano de remoção:** `docker_stack_remove { "name": "demo" }` mostra serviços, redes, configs e segredos que seriam removidos.
- **Remover mantendo o arquivo fonte:** `docker_stack_remove { "name": "demo", "dry_run": false, "confirm": true }` remove do Swarm e preserva o arquivo fonte.
- **Remover e apagar pasta do SetupVibe:** `docker_stack_remove { "name": "demo", "delete_file": true, "dry_run": false, "confirm": true }` remove do Swarm e apaga `~/.setupvibe/stacks/demo/`.
- **Testar a guarda de confirmação:** `docker_stack_remove { "name": "demo", "dry_run": false }` recusa com código 2.
- **Planejar na edição Remote:** `docker_stack_remove { "edition": "remote", "name": "demo", "dry_run": true }` monta o plano na Remote.

### Tool `docker_swarm`

**Finalidade.** Lê o Swarm desta máquina: nós, um nó, os passos de entrada de uma máquina nova, uma rede, um volume, os segredos, um segredo, as configs e uma config. Roda os mesmos commands de leitura do CLI, como `docker nodes` e `docker secret show`.

**Entrada.**

- `resource`: string; obrigatório: sim; padrão: nenhum. Um de `nodes`, `node`, `join`, `network`, `volume`, `secrets`, `secret`, `configs` e `config`.
- `ref`: string; obrigatório: com `node`, `network`, `volume`, `secret` e `config`; padrão: nenhum. Hostname, nome ou ID do item.
- `role`: string; obrigatório: não; padrão: `worker`. Só com `join`: o papel da máquina nova, `worker` ou `manager`.
- `content`: boolean; obrigatório: não; padrão: `false`. Com `config`, `true` traz o conteúdo da config; sem ele, a tool lê com `--no-content`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** O mesmo envelope do `--json` do command lido: `data.nodes` e `data.summary`, `data.node` com `data.quorum` e `data.tasks`, `data.steps` e `data.reveal_command` no `join`, ou o objeto do item. Fora de um manager, as listas vêm com `data.available: false`, `data.swarm_state`, `data.reason` e `data.managers`.

**Efeitos e permissões.** Só leitura. Não grava nada. Exige o acesso ao Docker ligado; pelo HTTP, a tool só aparece com ele ligado.

**Recusas e limites.** Nunca devolve o token de entrada: o `join` traz os passos e o command `--reveal`, que só uma pessoa roda num terminal. Nunca devolve o valor de um segredo. `resource` fora da lista ou `ref` ausente devolve `2`. Item inexistente devolve `6`. Acesso desligado devolve `7`. Fora de um manager, numa leitura de item, ou com a Engine fora do ar, devolve `5`.

**Exemplos.**

- **Listar os nós:** `docker_swarm { "resource": "nodes" }` devolve os nós e o quórum.
- **Ver um nó:** `docker_swarm { "resource": "node", "ref": "web-2" }` devolve o nó e as tarefas dele.
- **Passos de entrada:** `docker_swarm { "resource": "join", "role": "worker" }` devolve endereço, portas e passos, sem o token.
- **Quem usa um segredo:** `docker_swarm { "resource": "secret", "ref": "db_password" }` devolve os serviços, sem o valor.
- **Ler uma config:** `docker_swarm { "resource": "config", "ref": "nginx_conf", "content": true }` traz o conteúdo, que não tem criptografia.

### Tool `docker_swarm_action`

**Finalidade.** Muda o Swarm pelos mesmos commands do CLI: volta um nó para `active`, põe e tira etiquetas de nós, cria redes, volumes e configs. Faz o plano por padrão e só executa com `confirm: true`.

**Entrada.**

- `resource`: string; obrigatório: sim; padrão: nenhum. Um de `node`, `network`, `volume`, `config`, `secret` e `swarm`.
- `action`: string; obrigatório: sim; padrão: nenhum. Um de `availability`, `label_add`, `label_remove`, `create`, `promote`, `demote`, `remove` e `rotate`.
- `ref`: string; obrigatório: com `node`; padrão: nenhum. Hostname ou ID do nó.
- `availability`: string; obrigatório: com `availability`; padrão: nenhum. Só `active` é aceito.
- `key`: string; obrigatório: com `label_add` e `label_remove`; padrão: nenhum. Chave da etiqueta do nó.
- `value`: string; obrigatório: com `label_add`; padrão: nenhum. Valor da etiqueta, até 256 caracteres.
- `name`: string; obrigatório: com `create`; padrão: nenhum. Nome da rede, do volume ou da config.
- `driver`: string; obrigatório: não; padrão: `overlay` na rede e `local` no volume. Driver do item criado.
- `attachable`: boolean; obrigatório: não; padrão: `false`. Rede `overlay` que aceita containers avulsos.
- `internal`: boolean; obrigatório: não; padrão: `false`. Rede sem saída para fora.
- `subnet`: string; obrigatório: não; padrão: nenhum. Sub-rede em CIDR da rede.
- `labels`: objeto; obrigatório: não; padrão: nenhum. Etiquetas `chave: valor` da rede, do volume ou da config.
- `content`: string; obrigatório: com `config create`; padrão: nenhum. Conteúdo da config, de 1 byte a 500 KiB. Vai para um arquivo temporário com permissão 0600, apagado depois do command.
- `role`: string; obrigatório: não; padrão: nenhum. Com `swarm rotate`, o papel do token; a ação é recusada, porque uma pessoa troca o token.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** O envelope do `--json` do command: no plano, `data.dryRun: true`, `data.steps` e `data.warnings`; na execução, o resultado da ação e `data.log`. Na recusa, `{ exitCode: 2, ok: false, error }` com o motivo.

**Efeitos e permissões.** Com `dry_run: true`, nada muda. Com `dry_run: false` e `confirm: true`, roda o command do CLI, que grava o registro em `~/.setupvibe/logs/`. Exige o acesso ao Docker ligado e uma máquina manager.

**Recusas e limites.** Recusa com `2`, sem chamar o command: esvaziar ou pausar um nó (`drain` e `pause`), promover, rebaixar e remover nós, trocar o token de entrada (`swarm rotate`), criar e remover segredos e remover configs. Mudar onde os serviços rodam ou quem gerencia o Swarm é coisa que um agente não desfaz com segurança: uma pessoa faz pelo CLI, pela TUI ou pela web. Um token novo corta as entradas pendentes. Um segredo é um valor que o agente não deve ter nas mãos. Um serviço pode precisar da config depois que ela some. Sem `confirm: true` com `dry_run: false`, recusa com `2`. Os demais códigos são os do command: `5`, `6` e `7`.

**Exemplos.**

- **Voltar um nó ao trabalho:** `docker_swarm_action { "resource": "node", "action": "availability", "ref": "web-2", "availability": "active" }` mostra o plano.
- **Pôr uma etiqueta:** `docker_swarm_action { "resource": "node", "action": "label_add", "ref": "web-2", "key": "zone", "value": "sp", "dry_run": false, "confirm": true }` grava a etiqueta.
- **Criar uma rede:** `docker_swarm_action { "resource": "network", "action": "create", "name": "app", "attachable": true }` mostra o plano da rede `overlay`.
- **Criar uma config:** `docker_swarm_action { "resource": "config", "action": "create", "name": "nginx_conf_v2", "content": "worker_processes 2;" }` mostra o tamanho e os avisos.
- **Recusa esperada:** `docker_swarm_action { "resource": "node", "action": "availability", "ref": "web-2", "availability": "drain" }` recusa com `2` e diz quem faz.

### Tool `docker_log_history_sources`

**Finalidade.** Lista as fontes do histórico local de logs do Docker, ou mostra uma fonte com dias, linhas e lacunas. Roda `docker logs history sources` ou `docker logs history show`.

**Entrada.**

- `kind`: string; obrigatório: com `ref`; padrão: nenhum. `container` ou `service`.
- `ref`: string; obrigatório: com `kind`; padrão: nenhum. Nome ou ID do container, ou nome do serviço. Com `kind` e `ref`, a tool mostra a fonte.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Sem `kind` e `ref`: `data.sources`, `data.total_bytes`, `data.max_mb`, `data.max_bytes` e `data.sensitive_data_warning`. Com os dois: `data.source`, `data.days`, `data.gaps`, `data.max_mb` e `data.sensitive_data_warning`.

**Efeitos e permissões.** Só leitura de `~/.setupvibe/service.db`. Exige o acesso ao Docker ligado.

**Recusas e limites.** Só `kind` ou só `ref` devolve `2`. Fonte sem histórico devolve `6`. Acesso desligado devolve `7`. A tool não liga nem apaga nada.

**Exemplos.**

- **Listar as fontes:** `docker_log_history_sources {}` devolve fontes, espaço usado e teto.
- **Ver uma fonte:** `docker_log_history_sources { "kind": "service", "ref": "app_web" }` devolve dias e lacunas.
- **Ver um container:** `docker_log_history_sources { "kind": "container", "ref": "web-1" }` devolve os dias guardados.
- **Conferir o teto:** `docker_log_history_sources {}` traz `max_mb`, o valor de `service.docker_logs_max_mb`.
- **Informar a edição:** `docker_log_history_sources { "edition": "server" }` lista as fontes na Server.

### Tool `docker_log_history_read`

**Finalidade.** Lê as linhas guardadas de uma fonte do histórico, com filtro de período, texto e saída, em páginas. Roda `docker logs history read`. É a forma do MCP para os logs guardados: a exportação em arquivo fica no CLI e na web.

**Entrada.**

- `kind`: string; obrigatório: sim; padrão: nenhum. `container` ou `service`.
- `ref`: string; obrigatório: sim; padrão: nenhum. Nome ou ID do container, ou nome do serviço.
- `from`: string; obrigatório: não; padrão: início do histórico. ISO 8601, segundos Unix ou duração para trás (`1h`).
- `to`: string; obrigatório: não; padrão: agora. Fim do período, nas mesmas formas.
- `day`: string; obrigatório: não; padrão: nenhum. Um dia em UTC, `AAAA-MM-DD`.
- `query`: string; obrigatório: não; padrão: nenhum. Texto na linha ou no nome da tarefa.
- `stream`: string; obrigatório: não; padrão: todas. `stdout`, `stderr` ou `tty`.
- `limit`: número; obrigatório: não; padrão: `200`. Linhas por página, de 1 a 1000.
- `cursor`: string; obrigatório: não; padrão: nenhum. `next_cursor` da página anterior.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** `data.entries` (`ts`, `stream`, `line` e, em serviços, `task`, `task_id` e `node`), `data.next_cursor`, `data.gaps`, `data.corrupt_lines` e `data.sensitive_data_warning`.

**Efeitos e permissões.** Só leitura de `~/.setupvibe/service.db` e de `~/.setupvibe/docker-logs/`. Exige o acesso ao Docker ligado.

**Recusas e limites.** `limit` acima de 1000 ou filtro inválido devolve `2`. Fonte sem histórico devolve `6`. Acesso desligado devolve `7`. As linhas podem ter dados sensíveis; o aviso vem em toda resposta.

**Exemplos.**

- **Erros de um dia:** `docker_log_history_read { "kind": "service", "ref": "app_web", "day": "2026-12-28", "stream": "stderr" }` lê um dia em UTC.
- **Buscar um texto:** `docker_log_history_read { "kind": "service", "ref": "app_web", "query": "timeout", "limit": 50 }` traz 50 linhas.
- **Últimas duas horas:** `docker_log_history_read { "kind": "container", "ref": "web-1", "from": "2h" }` lê o período recente.
- **Próxima página:** `docker_log_history_read { "kind": "service", "ref": "app_web", "cursor": "eyJ0cyI6MX0" }` segue de onde a página parou.
- **Período exato:** `docker_log_history_read { "kind": "container", "ref": "web-1", "from": "2026-12-27T10:00:00Z", "to": "2026-12-27T12:00:00Z" }` lê duas horas.

### Tool `docker_log_history_enable`

**Finalidade.** Liga o histórico local de um container ou de um serviço, ou troca a retenção de uma fonte. Roda `docker logs history enable`, com plano por padrão. Desligar e apagar ficam fora do MCP: param ou apagam o histórico que uma pessoa usa para investigar uma falha, e o agente não traz de volta. Uma pessoa faz pelo CLI, pela TUI ou pela web.

**Entrada.**

- `kind`: string; obrigatório: sim; padrão: nenhum. `container` ou `service`.
- `ref`: string; obrigatório: sim; padrão: nenhum. Nome ou ID do container, ou nome do serviço.
- `retention_days`: número; obrigatório: não; padrão: `7`. Dias guardados, de 1 a 90.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` grava.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** No plano, `data.dryRun: true`, `data.source_key`, `data.retention_days`, `data.max_mb`, `data.sensitive_data_warning` e `data.steps`. Na execução, `data.source`, `data.max_mb`, `data.sensitive_data_warning` e `data.log`.

**Efeitos e permissões.** Com `dry_run: false` e `confirm: true`, grava a fonte em `~/.setupvibe/service.db` e o registro em `~/.setupvibe/logs/`. A guarda começa na próxima coleta do serviço; logs anteriores não entram.

**Recusas e limites.** Sem `confirm: true` com `dry_run: false`, ou `retention_days` fora de 1 a 90, devolve `2`. Alvo que a Engine não conhece devolve `6`. Acesso desligado devolve `7`. Swarm inativo ou Engine fora do ar devolve `5`. Não há tool para desligar nem para apagar.

**Exemplos.**

- **Plano com 14 dias:** `docker_log_history_enable { "kind": "service", "ref": "app_web", "retention_days": 14 }` mostra a retenção, o teto e o aviso.
- **Ligar:** `docker_log_history_enable { "kind": "container", "ref": "web-1", "dry_run": false, "confirm": true }` liga com 7 dias.
- **Trocar a retenção:** `docker_log_history_enable { "kind": "service", "ref": "app_web", "retention_days": 30, "dry_run": false, "confirm": true }` grava 30 dias.
- **Testar a guarda:** `docker_log_history_enable { "kind": "service", "ref": "app_web", "dry_run": false }` recusa com `2`.
- **Informar a edição:** `docker_log_history_enable { "edition": "server", "kind": "service", "ref": "app_web" }` monta o plano na Server.

### Tool `proxmox_connections`

**Finalidade.** Lista os servidores Proxmox cadastrados. Use antes das outras tools para saber os nomes das conexões.

**Entrada.**

Nenhum campo próprio.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.connections`: `name`, `mode`, `url`, `tokenId`, `tlsVerify`, `createdAt`, `testedAt`, `version` e, sem verificação de TLS, `warning`. O segredo nunca aparece.

**Efeitos e permissões.** Só leitura do cadastro em `~/.setupvibe/service.db`. Não chama os servidores.

**Recusas e limites.** Banco de estado ilegível devolve `3`. `version` e `testedAt` são do último teste.

**Exemplos.**

- **Listar os servidores:** `proxmox_connections {}` devolve as conexões cadastradas.
- **Descobrir os nomes:** `proxmox_connections {}` traz em `name` o valor que as outras tools recebem em `connection`.
- **Achar conexões sem TLS verificado:** `proxmox_connections {}` marca essas conexões com `warning`.
- **Ver quando foi o último teste:** `proxmox_connections {}` mostra a data em `testedAt`, ou `null` sem teste.
- **Listar na edição Server:** `proxmox_connections { "edition": "server" }` roda pela edição Server.

### Tool `proxmox_nodes`

**Finalidade.** Mostra os nós de um servidor Proxmox com estado e uso.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.connection` e `data.nodes`: `name`, `status`, `cpu` de 0 a 1, `cores`, `memUsedBytes`, `memTotalBytes`, `diskUsedBytes`, `diskTotalBytes`, `uptimeSeconds` e `console`, com `url`, `command` e `online`.

**Efeitos e permissões.** Só leitura. Na conexão por API, o token precisa de `VM.Audit`, `Datastore.Audit` e `Sys.Audit`. Na conexão local, o `pvesh` roda como root ou por uma regra de `sudo` sem senha.

**Recusas e limites.** Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`. Nó offline vem sem medidas.

**Exemplos.**

- **Ver os nós:** `proxmox_nodes {}` usa a única conexão cadastrada.
- **Escolher o servidor:** `proxmox_nodes { "connection": "casa" }` lê os nós de `casa`.
- **Procurar nó fora do ar:** `proxmox_nodes { "connection": "casa" }` mostra `status: "offline"` no nó que caiu.
- **Comparar a memória livre:** `proxmox_nodes { "connection": "casa" }` traz memória usada e total de cada nó.
- **Ler pela edição Remote:** `proxmox_nodes { "edition": "remote", "connection": "casa" }` roda pela edição Remote.

### Tool `proxmox_guests`

**Finalidade.** Lista VMs e containers LXC de um servidor, com filtros por nó, tipo e estado.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `node`: string; obrigatório: não; padrão: nenhum. Só este nó.
- `type`: `vm` ou `lxc`; obrigatório: não; padrão: nenhum. Só VMs ou só containers.
- `status`: `running`, `stopped`, `paused`, `suspended` ou `unknown`; obrigatório: não; padrão: nenhum. Só máquinas neste estado.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.connection` e `data.guests`: `vmid`, `name`, `type`, `node`, `status`, medidas de uso, `tags`, `template` e `thisMachine`, `true` na VM onde o SetupVibe roda, reconhecida pelo MAC das placas (nunca pelo nome).

**Efeitos e permissões.** Só leitura. Na conexão por API, o token precisa de `VM.Audit`, `Datastore.Audit` e `Sys.Audit`. Na conexão local, o `pvesh` roda como root ou por uma regra de `sudo` sem senha.

**Recusas e limites.** Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`. Máquina em nó offline vem como `unknown`. O disco de uma VM traz só o tamanho.

**Exemplos.**

- **Listar tudo:** `proxmox_guests {}` devolve VMs e containers da única conexão.
- **Ver containers parados:** `proxmox_guests { "type": "lxc", "status": "stopped" }` filtra por tipo e estado.
- **Ver um nó:** `proxmox_guests { "connection": "casa", "node": "pve1" }` traz só as máquinas de `pve1`.
- **Achar o número de uma VM:** `proxmox_guests { "type": "vm" }` traz `vmid` e `name` de cada VM.
- **Listar pela edição Linux:** `proxmox_guests { "edition": "linux", "status": "running" }` traz as máquinas ligadas.

### Tool `proxmox_guest`

**Finalidade.** Mostra uma VM ou um container por completo, com discos, redes e sistema.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `vmid`: integer; obrigatório: sim; padrão: nenhum. Número da VM ou do container, de 100 a 999999999.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.connection` e `data.guest`: os campos de `proxmox_guests` mais `os`, `onBoot`, `description`, `disks`, `networks`, `unusedDisks` (os volumes guardados sem uso), `bootDisk`, `bootOrder` (a ordem de boot: `null` num container e lista vazia quando vale a padrão do Proxmox), `bootDevices` (os dispositivos que podem entrar nela), `cloudInit` (os campos de `proxmox_guest_cloudinit`, ou `null` num container) e `console` (o de `proxmox_console`). Cada rede traz também `firewall` e `gateway`.

**Efeitos e permissões.** Só leitura. Na conexão por API, o token precisa de `VM.Audit`, `Datastore.Audit` e `Sys.Audit`. Na conexão local, o `pvesh` roda como root ou por uma regra de `sudo` sem senha.

**Recusas e limites.** Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`. Máquina inexistente devolve `6`; máquina em nó offline, `5`. IP recebido por DHCP numa VM não aparece.

**Exemplos.**

- **Ver uma VM:** `proxmox_guest { "vmid": 100 }` devolve estado, discos e redes da VM 100.
- **Ver um container:** `proxmox_guest { "vmid": 200 }` traz também o sistema e os pontos de montagem.
- **Escolher o servidor:** `proxmox_guest { "connection": "casa", "vmid": 100 }` lê a máquina em `casa`.
- **Conferir o estado antes de agir:** `proxmox_guest { "connection": "casa", "vmid": 100 }` mostra em `status` se a VM está ligada.
- **Ler pela edição Omarchy:** `proxmox_guest { "edition": "omarchy", "vmid": 100 }` roda pela edição Omarchy.

### Tool `proxmox_storage`

**Finalidade.** Mostra o armazenamento de cada nó com tipo, conteúdo, uso e estado.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `node`: string; obrigatório: não; padrão: nenhum. Só este nó.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.connection` e `data.storage`: `name`, `node`, `type`, `content`, `usedBytes`, `totalBytes`, `active` e `shared`.

**Efeitos e permissões.** Só leitura. Na conexão por API, o token precisa de `VM.Audit`, `Datastore.Audit` e `Sys.Audit`. Na conexão local, o `pvesh` roda como root ou por uma regra de `sudo` sem senha.

**Recusas e limites.** Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`. Armazenamento compartilhado aparece uma vez por nó. Para as definições, use `proxmox_storage_config`.

**Exemplos.**

- **Ver o armazenamento:** `proxmox_storage {}` traz todos os nós da única conexão.
- **Ver um nó:** `proxmox_storage { "node": "pve1" }` filtra por `pve1`.
- **Escolher o servidor:** `proxmox_storage { "connection": "casa" }` lê o armazenamento de `casa`.
- **Procurar pouco espaço:** `proxmox_storage { "connection": "casa" }` traz `usedBytes` e `totalBytes` para calcular o uso.
- **Ler pela edição Server:** `proxmox_storage { "edition": "server", "connection": "casa" }` roda pela edição Server.

### Tool `proxmox_connection_add`

**Finalidade.** Cadastra um servidor Proxmox. O agente nunca recebe nem pede o segredo: a pessoa o deixa numa variável de ambiente do processo do SetupVibe ou o grava antes com `{{bin}} credentials set proxmox.<name>`.

**Entrada.**

- `name`: string; obrigatório: sim; padrão: nenhum. Nome da conexão: letras minúsculas, números e hífens, até 32.
- `mode`: `api` ou `local`; obrigatório: sim; padrão: nenhum. `api` usa endereço e token; `local` usa o `pvesh` desta máquina.
- `url`: string; obrigatório: não; padrão: nenhum. Endereço `https://host[:porta]`; só com `api`.
- `token_id`: string; obrigatório: não; padrão: nenhum. Identificador `user@realm!id`, sem o segredo; só com `api`.
- `token_env`: string; obrigatório: não; padrão: nenhum. Nome da variável de ambiente que guarda o segredo; dispensável com a credencial `proxmox.<name>` já no cofre.
- `insecure`: boolean; obrigatório: não; padrão: `false`. Não verifica o certificado TLS.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.dryRun`, `data.connection` e `data.steps` no plano, ou `data.connection` e `data.log` na execução.

**Efeitos e permissões.** Com `dry_run: true`, nada muda. Na execução, grava a conexão em `~/.setupvibe/service.db`, o segredo cifrado no cofre e o registro em `~/.setupvibe/logs/`. O servidor não é acessado.

**Recusas e limites.** Sem `confirm: true` com `dry_run: false`, recusa com `exitCode: 2`. Nome repetido, endereço inválido ou segredo ausente devolve `2`. `local` numa máquina sem `pvesh` devolve `6`.

**Exemplos.**

- **Ver o plano:** `proxmox_connection_add { "name": "casa", "mode": "api", "url": "https://pve.example.com:8006", "token_id": "root@pam!setupvibe", "token_env": "PVE_TOKEN" }` mostra os passos sem gravar.
- **Cadastrar com a variável:** `proxmox_connection_add { "name": "casa", "mode": "api", "url": "https://pve.example.com:8006", "token_id": "root@pam!setupvibe", "token_env": "PVE_TOKEN", "dry_run": false, "confirm": true }` grava a conexão.
- **Usar o segredo do cofre:** `proxmox_connection_add { "name": "casa", "mode": "api", "url": "https://pve.example.com:8006", "token_id": "root@pam!setupvibe", "dry_run": false, "confirm": true }` lê a credencial `proxmox.casa`.
- **Usar o próprio nó:** `proxmox_connection_add { "name": "pve1", "mode": "local" }` mostra o plano da conexão pelo `pvesh`.
- **Testar a guarda de confirmação:** `proxmox_connection_add { "name": "pve1", "mode": "local", "dry_run": false }` recusa com código 2.

### Tool `proxmox_connection_edit`

**Finalidade.** Troca o token de uma conexão pela API ou volta a verificar o certificado TLS, testando os dados novos antes de gravar. Trocar o endereço ou desligar a verificação leva o token guardado para outro lugar: o agente pede que a pessoa faça isso pelo painel ou pela CLI (`{{bin}} proxmox connection edit <name> --url ...` ou `--insecure`).

**Entrada.**

- `name`: string; obrigatório: sim; padrão: nenhum. Nome da conexão, como em `proxmox_connections`. Não muda.
- `token_id`: string; obrigatório: não; padrão: nenhum. Identificador novo `user@realm!id`, sem o segredo.
- `token_env`: string; obrigatório: não; padrão: nenhum. Nome da variável de ambiente do processo do SetupVibe com o segredo novo; nunca o segredo.
- `verify`: `true`; obrigatório: não; padrão: nenhum. Volta a verificar o certificado TLS. Desligar a verificação não existe aqui.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão. Outro campo, como `url` ou `insecure`, é recusado pelo nome.

**Saída.** Envelope com `data.dryRun`, `data.changes`, `data.before`, `data.after` e `data.steps` no plano, ou `data.connection`, `data.changed`, `data.tested`, `data.changes` e `data.log` na execução. O segredo aparece só como `kept` ou `replaced`.

**Efeitos e permissões.** Com `dry_run: true`, nada muda. Na execução, testa os dados novos e grava a conexão e o segredo novo numa só transação, com o registro em `~/.setupvibe/logs/`. Teste que falha não grava nada. O servidor Proxmox não muda.

**Recusas e limites.** Sem `confirm: true` com `dry_run: false`, recusa com `exitCode: 2`. Conexão local ou identificador inválido devolve `2`; conexão inexistente, `6`; teste que falha, `5`, com `details.saved: false`. A tool não salva sem teste: para isso, a pessoa usa o painel ou a CLI com `--no-test`.

**Exemplos.**

- **Ver o plano do token novo:** `proxmox_connection_edit { "name": "casa", "token_id": "root@pam!setupvibe2", "token_env": "PVE_TOKEN" }` mostra o que muda sem gravar.
- **Gravar o token novo:** `proxmox_connection_edit { "name": "casa", "token_id": "root@pam!setupvibe2", "token_env": "PVE_TOKEN", "dry_run": false, "confirm": true }` testa e grava.
- **Só o segredo novo:** `proxmox_connection_edit { "name": "casa", "token_env": "PVE_TOKEN", "dry_run": false, "confirm": true }` troca o segredo guardado.
- **Voltar a verificar o certificado:** `proxmox_connection_edit { "name": "casa", "verify": true }` mostra o plano depois de renovar o certificado.
- **Testar a guarda de confirmação:** `proxmox_connection_edit { "name": "casa", "verify": true, "dry_run": false }` recusa com código 2.

### Tool `proxmox_connection_test`

**Finalidade.** Confere endereço, certificado e token de uma conexão.

**Entrada.**

- `name`: string; obrigatório: sim; padrão: nenhum. Nome da conexão, como em `proxmox_connections`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.connection`, `data.version`, `data.release`, `data.nodes`, `data.testedAt`, `data.state` (`connected`, `no-permission` ou `unreachable`) e `data.access`, lido das permissões do próprio token: `tokenId`, `user`, `privsep`, `canSeeGuests`, `canSeeNodes`, `canSeeStorage`, `canCreate`, `canPower`, `missing` e `userMissing`. Sem permissão, o texto traz o comando `pveum acl modify` com o ID do token e o papel (`PVEAuditor` para ver, `PVEAdmin` para gerenciar). O valor do token nunca aparece.

**Efeitos e permissões.** Grava a versão e a data no cadastro local. O servidor não muda, por isso a tool não tem `dry_run` nem `confirm`.

**Recusas e limites.** Conexão inexistente devolve `6`. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`. O teste não confere `VM.PowerMgmt`.

**Exemplos.**

- **Testar uma conexão:** `proxmox_connection_test { "name": "casa" }` devolve versão e quantidade de nós.
- **Testar logo após cadastrar:** `proxmox_connection_test { "name": "casa" }` confirma que o token vale.
- **Testar o nó local:** `proxmox_connection_test { "name": "pve1" }` usa o `pvesh` da máquina.
- **Diagnosticar uma falha:** `proxmox_connection_test { "name": "casa" }` traz em `error.message` a causa da recusa.
- **Testar pela edição Remote:** `proxmox_connection_test { "edition": "remote", "name": "casa" }` roda pela edição Remote.

### Tool `proxmox_connection_remove`

**Finalidade.** Remove uma conexão e o segredo do token. O Proxmox e as máquinas ficam como estão.

**Entrada.**

- `name`: string; obrigatório: sim; padrão: nenhum. Nome da conexão, como em `proxmox_connections`.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.dryRun`, `data.name` e `data.steps` no plano, ou `data.name`, `data.removed` e `data.log` na execução.

**Efeitos e permissões.** Com `dry_run: true`, nada muda. Na execução, apaga a conexão e a credencial `proxmox.<name>` e grava o registro em `~/.setupvibe/logs/`.

**Recusas e limites.** Sem `confirm: true` com `dry_run: false`, recusa com `exitCode: 2`. Conexão inexistente devolve `6`; cofre que não abre, `4`. O token continua valendo no Proxmox até ser apagado lá.

**Exemplos.**

- **Ver o plano:** `proxmox_connection_remove { "name": "casa" }` lista o que seria apagado.
- **Remover:** `proxmox_connection_remove { "name": "casa", "dry_run": false, "confirm": true }` apaga a conexão e o segredo.
- **Remover o nó local:** `proxmox_connection_remove { "name": "pve1", "dry_run": false, "confirm": true }` apaga só o cadastro, porque não há segredo.
- **Testar a guarda de confirmação:** `proxmox_connection_remove { "name": "casa", "dry_run": false }` recusa com código 2.
- **Planejar pela edição Server:** `proxmox_connection_remove { "edition": "server", "name": "casa" }` monta o plano pela Server.

### Tool `proxmox_guest_action`

**Finalidade.** Muda o estado de energia de uma VM ou de um container e acompanha a tarefa do Proxmox. Prefira `shutdown`: `stop` corta a energia na hora.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `vmid`: integer; obrigatório: sim; padrão: nenhum. Número da VM ou do container, de 100 a 999999999.
- `action`: `start`, `shutdown`, `stop`, `reboot`, `suspend` ou `resume`; obrigatório: sim; padrão: nenhum. Ação de energia; `suspend` e `resume` só para VMs.
- `timeout`: integer; obrigatório: não; padrão: nenhum. Segundos de espera pela tarefa, de 1 a 99999; sem ele, valem 120.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.
- `confirm_name`: string; obrigatório: não; padrão: nenhum. Só para `stop`: o `vmid` outra vez, digitado pela pessoa.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.dryRun`, `data.plan` e `data.steps` no plano, ou `data.plan`, `data.changed`, `data.upid`, `data.exitStatus`, `data.status` e `data.log` na execução.

**Efeitos e permissões.** Com `dry_run: true`, só lê o estado atual. Na execução, envia a ação ao Proxmox e grava o registro em `~/.setupvibe/logs/`. O token precisa de `VM.PowerMgmt`, além de `VM.Audit` e `Sys.Audit`.

**Recusas e limites.** A VM onde o SetupVibe roda é sempre recusada em `shutdown`, `stop`, `reboot` e `suspend`, com `exitCode: 2` e `details.reason` igual a `this-machine`: pelo MCP não há como confirmar esta máquina; faça pela web, pela CLI ou pela TUI, digitando o nome. Sem `confirm: true` com `dry_run: false`, recusa com `exitCode: 2`. `stop` também recusa sem `confirm_name` igual ao `vmid`. Ação incompatível com o estado, container em `suspend` ou `resume` e modelo devolvem `2`. Tarefa com erro ou tempo esgotado devolve `5`, com o UPID. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`.

**Exemplos.**

- **Ver o plano:** `proxmox_guest_action { "vmid": 100, "action": "shutdown" }` mostra nó, estado e pedido.
- **Ligar uma VM:** `proxmox_guest_action { "connection": "casa", "vmid": 100, "action": "start", "dry_run": false, "confirm": true }` liga e devolve o UPID.
- **Reiniciar um container com mais tempo:** `proxmox_guest_action { "vmid": 200, "action": "reboot", "timeout": 300, "dry_run": false, "confirm": true }` espera até cinco minutos.
- **Cortar a energia:** `proxmox_guest_action { "vmid": 100, "action": "stop", "dry_run": false, "confirm": true, "confirm_name": "100" }` para a VM na hora, com o número repetido pela pessoa.
- **Testar a guarda de confirmação:** `proxmox_guest_action { "vmid": 100, "action": "shutdown", "dry_run": false }` recusa com código 2.

### Tool `proxmox_snapshots`

**Finalidade.** Lista os snapshots de uma VM ou de um container, do mais novo para o mais antigo.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `vmid`: integer; obrigatório: sim; padrão: nenhum. Número da VM ou do container, de 100 a 999999999.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.connection`, `data.vmid` e `data.snapshots`, cada um com `name`, `description`, `createdAt`, `parent` e `vmstate`.

**Efeitos e permissões.** Só leitura. Na conexão por API, o token precisa de `VM.Audit` e `Sys.Audit`. Na conexão local, o `pvesh` roda como root ou por uma regra de `sudo` sem senha.

**Recusas e limites.** Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`. Máquina inexistente devolve `6`; máquina em nó offline, `5`. O estado atual não entra na lista.

**Exemplos.**

- **Ver os snapshots de uma VM:** `proxmox_snapshots { "vmid": 100 }` devolve a lista da VM 100.
- **Ver os de um container:** `proxmox_snapshots { "vmid": 200 }` devolve a lista do container 200.
- **Escolher o servidor:** `proxmox_snapshots { "connection": "casa", "vmid": 100 }` lê a máquina em `casa`.
- **Conferir o nome antes de voltar:** `proxmox_snapshots { "connection": "casa", "vmid": 100 }` traz em `name` o texto que a pessoa repete em `confirm_name`.
- **Ler pela edição Omarchy:** `proxmox_snapshots { "edition": "omarchy", "vmid": 100 }` roda pela edição Omarchy.

### Tool `proxmox_snapshot_action`

**Finalidade.** Cria um snapshot de uma VM ou de um container, volta a máquina a ele ou o apaga. `rollback` descarta tudo o que mudou depois do snapshot.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `vmid`: integer; obrigatório: sim; padrão: nenhum. Número da VM ou do container, de 100 a 999999999.
- `action`: `create`, `rollback` ou `remove`; obrigatório: sim; padrão: nenhum. Criar, voltar ao snapshot ou apagar.
- `name`: string; obrigatório: sim; padrão: nenhum. Nome do snapshot: começa com letra e usa letras, números, hífens e sublinhados, de 2 a 40.
- `description`: string; obrigatório: não; padrão: nenhum. Só para `create`: texto guardado com o snapshot.
- `vmstate`: boolean; obrigatório: não; padrão: nenhum. Só para `create`: guarda também a memória de uma VM ligada.
- `timeout`: integer; obrigatório: não; padrão: nenhum. Segundos de espera pela tarefa, de 1 a 99999; sem ele, valem 120.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.
- `confirm_name`: string; obrigatório: não; padrão: nenhum. Só para `rollback` e `remove`: o nome do snapshot outra vez, digitado pela pessoa.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.dryRun`, `data.plan` e `data.steps` no plano, ou `data.plan`, `data.changed`, `data.upid`, `data.exitStatus` e `data.log` na execução. `create` traz também `data.snapshot`, e `rollback` traz `data.status`.

**Efeitos e permissões.** Com `dry_run: true`, só lê o estado atual. Na execução, envia o pedido ao Proxmox e grava o registro em `~/.setupvibe/logs/`. O token precisa de `VM.Snapshot`; para `rollback`, basta `VM.Snapshot.Rollback`. Precisa também de `VM.Audit` e `Sys.Audit`.

**Recusas e limites.** Sem `confirm: true` com `dry_run: false`, recusa com `exitCode: 2`. `rollback` e `remove` também recusam sem `confirm_name` igual ao nome do snapshot. Nome inválido ou repetido, `description` ou `vmstate` fora de `create` e memória de container ou de VM desligada devolvem `2`. Snapshot inexistente devolve `6`, com os nomes que existem. Tarefa com erro ou tempo esgotado devolve `5`, com o UPID. Armazenamento sem suporte a snapshots também devolve `5`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`.

**Exemplos.**

- **Ver o plano:** `proxmox_snapshot_action { "vmid": 100, "action": "create", "name": "antes-upgrade" }` mostra nó, estado e pedido.
- **Criar um snapshot:** `proxmox_snapshot_action { "vmid": 100, "action": "create", "name": "antes-upgrade", "description": "PHP 8.5", "dry_run": false, "confirm": true }` cria e devolve o snapshot lido de volta.
- **Guardar a memória:** `proxmox_snapshot_action { "connection": "casa", "vmid": 100, "action": "create", "name": "com-memoria", "vmstate": true, "dry_run": false, "confirm": true }` guarda também a memória da VM ligada.
- **Voltar ao snapshot:** `proxmox_snapshot_action { "vmid": 100, "action": "rollback", "name": "antes-upgrade", "dry_run": false, "confirm": true, "confirm_name": "antes-upgrade" }` volta a VM, com o nome repetido pela pessoa.
- **Testar a guarda de confirmação:** `proxmox_snapshot_action { "vmid": 100, "action": "remove", "name": "antes-upgrade", "dry_run": false, "confirm": true }` recusa com código 2, porque falta `confirm_name`.

### Tool `proxmox_guest_clone`

**Finalidade.** Copia uma VM, um container ou um modelo para uma máquina nova e acompanha a tarefa do Proxmox.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `vmid`: integer; obrigatório: sim; padrão: nenhum. Número da máquina de origem, de 100 a 999999999.
- `name`: string; obrigatório: sim; padrão: nenhum. Nome da máquina nova: letras, números, hífens e pontos.
- `newid`: integer; obrigatório: não; padrão: nenhum. Número da máquina nova; sem ele, vale o próximo ID livre.
- `mode`: `full` ou `linked`; obrigatório: não; padrão: nenhum. `full` copia os discos; `linked` usa os discos de um modelo. Sem ele, vale `linked` para um modelo e `full` para o resto.
- `target`: string; obrigatório: não; padrão: nenhum. Nó da máquina nova; sem ele, vale o da origem.
- `storage`: string; obrigatório: não; padrão: nenhum. Armazenamento dos discos copiados; só com `full`.
- `timeout`: integer; obrigatório: não; padrão: nenhum. Segundos de espera pela tarefa, de 1 a 99999; sem ele, valem 600.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.dryRun`, `data.plan` e `data.steps` no plano, ou `data.plan`, `data.changed`, `data.upid`, `data.exitStatus`, `data.guest` e `data.log` na execução. `data.guest` descreve a máquina nova.

**Efeitos e permissões.** Com `dry_run: true`, só lê o estado atual e não reserva o ID mostrado. Na execução, envia o pedido ao Proxmox e grava o registro em `~/.setupvibe/logs/`. O token precisa de `VM.Clone`, `VM.Allocate` e `Datastore.AllocateSpace`, além de `VM.Audit` e `Sys.Audit`. A partir do Proxmox VE 8, precisa também de `SDN.Use` na rede da máquina.

**Recusas e limites.** Sem `confirm: true` com `dry_run: false`, recusa com `exitCode: 2`. Nome inválido, ID em uso, `linked` fora de um modelo e `storage` com `linked` devolvem `2`. Origem ou nó inexistente devolve `6`; nó offline, `5`. Tarefa com erro ou tempo esgotado devolve `5`, com o UPID. Com o tempo esgotado, o clone continua no Proxmox. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`.

**Exemplos.**

- **Ver o plano:** `proxmox_guest_clone { "vmid": 100, "name": "web-02" }` mostra o próximo ID livre, o nó e o tipo de clone.
- **Clonar por completo:** `proxmox_guest_clone { "vmid": 100, "name": "web-02", "newid": 120, "dry_run": false, "confirm": true }` cria a VM 120 e a devolve em `data.guest`.
- **Clonar um modelo:** `proxmox_guest_clone { "vmid": 9000, "name": "web-03", "mode": "linked", "dry_run": false, "confirm": true }` cria uma VM ligada aos discos do modelo.
- **Escolher nó e armazenamento:** `proxmox_guest_clone { "connection": "casa", "vmid": 100, "name": "web-04", "mode": "full", "target": "pve2", "storage": "local-lvm", "timeout": 3600, "dry_run": false, "confirm": true }` copia para `pve2` e espera até uma hora.
- **Testar a guarda de confirmação:** `proxmox_guest_clone { "vmid": 100, "name": "web-02", "dry_run": false }` recusa com código 2.

### Tool `proxmox_guest_remove`

**Finalidade.** Apaga uma VM ou um container desligado, com os discos e os snapshots. Não há como desfazer.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `vmid`: integer; obrigatório: sim; padrão: nenhum. Número da VM ou do container, de 100 a 999999999.
- `purge`: boolean; obrigatório: não; padrão: `false`. Limpa também os backups agendados, as réplicas e os discos soltos da máquina.
- `timeout`: integer; obrigatório: não; padrão: nenhum. Segundos de espera pela tarefa, de 1 a 99999; sem ele, valem 120.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.
- `confirm_name`: string; obrigatório: não; padrão: nenhum. O `vmid` outra vez, digitado pela pessoa; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.dryRun`, `data.plan` e `data.steps` no plano, com os discos em `data.plan.disks`, ou `data.plan`, `data.changed`, `data.removed`, `data.upid`, `data.exitStatus` e `data.log` na execução.

**Efeitos e permissões.** Com `dry_run: true`, só lê o estado atual. Na execução, envia o pedido ao Proxmox e grava o registro em `~/.setupvibe/logs/`. O token precisa de `VM.Allocate`, além de `VM.Audit` e `Sys.Audit`.

**Recusas e limites.** Sem `confirm: true` com `dry_run: false`, recusa com `exitCode: 2`. Também recusa sem `confirm_name` igual ao `vmid`. Máquina ligada, pausada ou suspensa devolve `2`: desligue antes com `proxmox_guest_action`. Máquina inexistente devolve `6`. Tarefa com erro ou tempo esgotado devolve `5`, com o UPID. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`.

**Exemplos.**

- **Ver o plano:** `proxmox_guest_remove { "vmid": 100 }` lista os discos que serão apagados.
- **Apagar uma VM:** `proxmox_guest_remove { "vmid": 100, "dry_run": false, "confirm": true, "confirm_name": "100" }` apaga a VM, com o número repetido pela pessoa.
- **Limpar as referências:** `proxmox_guest_remove { "vmid": 100, "purge": true, "dry_run": false, "confirm": true, "confirm_name": "100" }` tira a VM também dos backups agendados e das réplicas.
- **Escolher o servidor:** `proxmox_guest_remove { "connection": "casa", "vmid": 200, "dry_run": false, "confirm": true, "confirm_name": "200" }` apaga o container 200 em `casa`.
- **Testar a guarda de confirmação:** `proxmox_guest_remove { "vmid": 100, "dry_run": false, "confirm": true }` recusa com código 2, porque falta `confirm_name`.

### Tool `proxmox_backups`

**Finalidade.** Lista os backups de VMs e containers, do mais novo para o mais antigo, inclusive os de máquinas apagadas. O `volid` de cada um é o valor que as outras tools recebem em `volume`.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `vmid`: integer; obrigatório: não; padrão: nenhum. Só os backups desta máquina, de 100 a 999999999.
- `storage`: string; obrigatório: não; padrão: nenhum. Lê só este armazenamento.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.connection` e `data.backups`: `volid`, `storage`, `node`, `vmid`, `type` (`qemu` ou `lxc`), `createdAt` em UTC, `size` em bytes, `format`, `notes` e `protected`.

**Efeitos e permissões.** Só leitura. O token precisa de `VM.Backup` e `Datastore.AllocateSpace`, além de `Datastore.Audit` e `Sys.Audit`. Sem os dois primeiros, o Proxmox deixa os backups fora da lista e não devolve erro.

**Recusas e limites.** Armazenamento que não aceita backups devolve `2`; inexistente, `6`; inativo, `5`. Sem `storage`, armazenamento inativo e nó offline ficam fora da lista. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`.

**Exemplos.**

- **Ver todos os backups:** `proxmox_backups {}` devolve os backups da única conexão.
- **Ver os de uma VM:** `proxmox_backups { "vmid": 100 }` devolve os backups da VM 100.
- **Ver um armazenamento:** `proxmox_backups { "connection": "casa", "storage": "local" }` lê só o `local`.
- **Achar o volume para restaurar:** `proxmox_backups { "connection": "casa", "vmid": 200 }` traz em `volid` o texto que `proxmox_backup_restore` recebe em `volume`.
- **Ler pela edição Server:** `proxmox_backups { "edition": "server", "vmid": 100 }` roda pela edição Server.

### Tool `proxmox_backup_action`

**Finalidade.** Faz o backup de uma VM ou de um container, ou apaga um backup. Os backups antigos ficam ao criar um novo. Um backup apagado não volta.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `action`: `create` ou `remove`; obrigatório: sim; padrão: nenhum. Fazer o backup ou apagar um.
- `vmid`: integer; obrigatório: não; padrão: nenhum. Só para `create`, que exige o campo: número da máquina, de 100 a 999999999.
- `volume`: string; obrigatório: não; padrão: nenhum. Só para `remove`, que exige o campo: volume do backup, como em `proxmox_backups`.
- `storage`: string; obrigatório: não; padrão: nenhum. Só para `create`: armazenamento do backup; dispensável quando o nó só tem um para backups.
- `mode`: `snapshot`, `suspend` ou `stop`; obrigatório: não; padrão: nenhum. Só para `create`: copiar sem parar, congelar por um tempo ou desligar durante a cópia; sem ele, vale `snapshot`.
- `compress`: `zstd`, `gzip`, `lzo` ou `none`; obrigatório: não; padrão: nenhum. Só para `create`: compressão; sem ele, vale `zstd`. Um Proxmox Backup Server não a usa.
- `notes`: string; obrigatório: não; padrão: nenhum. Só para `create`: texto guardado com o backup.
- `protected`: boolean; obrigatório: não; padrão: nenhum. Só para `create`: protege o backup contra remoção.
- `timeout`: integer; obrigatório: não; padrão: nenhum. Segundos de espera pela tarefa, de 1 a 99999; sem ele, valem 1800 em `create` e 120 em `remove`.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.
- `confirm_name`: string; obrigatório: não; padrão: nenhum. Só para `remove`: o volume outra vez, digitado pela pessoa.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.dryRun`, `data.plan` e `data.steps` no plano, ou `data.plan`, `data.changed`, `data.upid`, `data.exitStatus` e `data.log` na execução. `create` traz também `data.backup`, com o backup lido de volta, e `remove` traz `data.removed`.

**Efeitos e permissões.** Com `dry_run: true`, só lê o estado atual. Na execução, envia o pedido ao Proxmox e grava o registro em `~/.setupvibe/logs/`. Com `mode: "stop"`, a máquina fica fora do ar durante a cópia. O token precisa de `VM.Backup` e `Datastore.AllocateSpace`, além de `VM.Audit`, `Datastore.Audit` e `Sys.Audit`.

**Recusas e limites.** Sem `confirm: true` com `dry_run: false`, recusa com `exitCode: 2`. `remove` também recusa sem `confirm_name` igual ao volume. Campo da outra ação, backup protegido, volume repetido em mais de um nó, armazenamento que não aceita backups e mais de um possível sem `storage` devolvem `2`. Máquina, backup ou armazenamento inexistente devolve `6`; nó offline ou armazenamento inativo, `5`. Tarefa com erro ou tempo esgotado devolve `5`, com o UPID. Com o tempo esgotado, o backup continua no Proxmox. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`.

**Exemplos.**

- **Ver o plano:** `proxmox_backup_action { "action": "create", "vmid": 100 }` mostra o armazenamento, o modo e a compressão.
- **Fazer o backup:** `proxmox_backup_action { "action": "create", "vmid": 100, "storage": "local", "notes": "antes do upgrade", "dry_run": false, "confirm": true }` copia a VM sem parar e devolve o backup.
- **Proteger a cópia de um container:** `proxmox_backup_action { "connection": "casa", "action": "create", "vmid": 200, "mode": "stop", "compress": "gzip", "protected": true, "timeout": 7200, "dry_run": false, "confirm": true }` desliga o container durante a cópia e espera até duas horas.
- **Apagar um backup:** `proxmox_backup_action { "action": "remove", "volume": "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst", "dry_run": false, "confirm": true, "confirm_name": "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst" }` apaga o backup, com o volume repetido pela pessoa.
- **Testar a guarda de confirmação:** `proxmox_backup_action { "action": "remove", "volume": "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst", "dry_run": false, "confirm": true }` recusa com código 2, porque falta `confirm_name`.

### Tool `proxmox_backup_restore`

**Finalidade.** Restaura um backup. Sem `force`, cria uma máquina com endereços MAC novos, e a original não muda. Com `force`, substitui uma máquina desligada, que perde os discos atuais.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `volume`: string; obrigatório: sim; padrão: nenhum. Volume do backup, como em `proxmox_backups`.
- `vmid`: integer; obrigatório: não; padrão: nenhum. Número da máquina restaurada, de 100 a 999999999; sem ele, vale o próximo ID livre. Obrigatório com `force`.
- `storage`: string; obrigatório: não; padrão: nenhum. Armazenamento dos discos; sem ele, vale o do backup para uma VM e o que o Proxmox escolher para um container, que pode não aceitar os discos.
- `force`: boolean; obrigatório: não; padrão: `false`. Substitui a máquina desligada que tem o `vmid`. Os discos atuais dela são apagados.
- `timeout`: integer; obrigatório: não; padrão: nenhum. Segundos de espera pela tarefa, de 1 a 99999; sem ele, valem 1800.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.
- `confirm_name`: string; obrigatório: não; padrão: nenhum. Só com `force`: o `vmid` outra vez, digitado pela pessoa.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.dryRun`, `data.plan` e `data.steps` no plano, ou `data.plan`, `data.changed`, `data.upid`, `data.exitStatus`, `data.guest` e `data.log` na execução. `data.guest` descreve a máquina restaurada, e `data.plan.replaces` traz a que será substituída.

**Efeitos e permissões.** Com `dry_run: true`, só lê o estado atual e não reserva o ID mostrado. Na execução, envia o pedido ao Proxmox e grava o registro em `~/.setupvibe/logs/`. O backup fica. O token precisa de `VM.Allocate`, `VM.Backup` e `Datastore.AllocateSpace`, além de `VM.Audit`, `Datastore.Audit` e `Sys.Audit`. A partir do Proxmox VE 8, precisa também de `SDN.Use` na rede da máquina.

**Recusas e limites.** Sem `confirm: true` com `dry_run: false`, recusa com `exitCode: 2`. Com `force`, também recusa sem `vmid` e sem `confirm_name` igual a ele; `confirm_name` sem `force` é recusado. ID em uso sem `force`, máquina que não está desligada, backup de outro tipo, volume repetido em mais de um nó e armazenamento que não aceita os discos devolvem `2`. Backup ou armazenamento inexistente devolve `6`; nó offline ou armazenamento inativo, `5`. Tarefa com erro ou tempo esgotado devolve `5`, com o UPID. Com o tempo esgotado, a restauração continua no Proxmox: não repita o pedido. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`.

**Exemplos.**

- **Ver o plano:** `proxmox_backup_restore { "volume": "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst" }` mostra o próximo ID livre, o nó e o armazenamento.
- **Restaurar numa VM nova:** `proxmox_backup_restore { "volume": "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst", "storage": "local-lvm", "dry_run": false, "confirm": true }` cria a VM e a devolve em `data.guest`.
- **Restaurar um container com ID escolhido:** `proxmox_backup_restore { "connection": "casa", "volume": "local:backup/vzdump-lxc-200-2026_12_19-03_00_00.tar.zst", "vmid": 210, "storage": "local-lvm", "timeout": 3600, "dry_run": false, "confirm": true }` cria o container 210 e espera até uma hora.
- **Substituir uma VM desligada:** `proxmox_backup_restore { "volume": "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst", "vmid": 100, "force": true, "dry_run": false, "confirm": true, "confirm_name": "100" }` volta a VM 100 ao que estava no backup, com o número repetido pela pessoa.
- **Testar a guarda de confirmação:** `proxmox_backup_restore { "volume": "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst", "vmid": 100, "force": true, "dry_run": false, "confirm": true }` recusa com código 2, porque falta `confirm_name`.

### Tool `proxmox_backup_jobs`

**Finalidade.** Lista os agendamentos de backup do cluster. Com `id`, devolve um agendamento e as máquinas que ele cobre hoje.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `id`: string; obrigatório: não; padrão: nenhum. ID de um agendamento, como `backup-1a2b3c4d-5e6f`; sem ele, vêm todos.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.connection` e `data.jobs`. Cada agendamento tem `id`, `schedule`, `enabled`, `storage`, `selection`, `node`, `mode`, `compress`, `retention`, `notesTemplate`, `comment` e `nextRun` em UTC. Com `id`, `data.job` traz esses campos e `guests`, com `vmid`, `name`, `type` e `node`. `retention` é `null` quando vale a do armazenamento.

**Efeitos e permissões.** Só lê o servidor. O token precisa de `Sys.Audit` em `/`. Com `id`, precisa também de `VM.Audit` e, num agendamento por pool, de `Pool.Audit`.

**Recusas e limites.** ID num formato impossível devolve `2`, e agendamento inexistente, `6`. Um agendamento desligado vem com `enabled: false` e `nextRun: null`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`.

**Exemplos.**

- **Listar os agendamentos:** `proxmox_backup_jobs {}` devolve todos, com a próxima execução.
- **Escolher o servidor:** `proxmox_backup_jobs { "connection": "casa" }` lê a conexão `casa`.
- **Ver um agendamento:** `proxmox_backup_jobs { "id": "backup-1a2b3c4d-5e6f" }` devolve os campos e as máquinas cobertas.
- **Ver as máquinas numa conexão escolhida:** `proxmox_backup_jobs { "connection": "casa", "id": "backup-1a2b3c4d-5e6f" }` junta os dois filtros.
- **Conferir um ID errado:** `proxmox_backup_jobs { "id": "backup-00000000-0000" }` devolve o código 6, porque o agendamento não existe.

### Tool `proxmox_backup_uncovered`

**Finalidade.** Lista as VMs e os containers que não estão em nenhum agendamento de backup.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.connection` e `data.guests`, cada um com `vmid`, `name` e `type` (`vm` ou `lxc`). A lista vem vazia quando toda máquina está num agendamento.

**Efeitos e permissões.** Só lê o servidor. O token precisa de `Sys.Audit` em `/` e de `VM.Audit` nas máquinas. Sem `VM.Audit` numa máquina, o Proxmox a deixa fora da lista e não devolve erro.

**Recusas e limites.** O Proxmox conta também os agendamentos desligados: a máquina que só está num deles não aparece aqui. Confira `enabled` em `proxmox_backup_jobs`. Os backups feitos à mão não contam. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`.

**Exemplos.**

- **Achar as máquinas esquecidas:** `proxmox_backup_uncovered {}` devolve as que estão fora de todo agendamento.
- **Escolher o servidor:** `proxmox_backup_uncovered { "connection": "casa" }` lê a conexão `casa`.
- **Pedir pela edição Linux:** `proxmox_backup_uncovered { "edition": "linux" }` usa a edição informada em vez da edição da conexão.
- **Pedir pela edição Server:** `proxmox_backup_uncovered { "connection": "casa", "edition": "server" }` lê a conexão `casa` pela edição `server`.
- **Conferir uma conexão errada:** `proxmox_backup_uncovered { "connection": "outra" }` devolve o código 6, porque a conexão não existe.

### Tool `proxmox_backup_job_action`

**Finalidade.** Cria, altera, roda agora ou apaga um agendamento de backup. Para ligar ou desligar, use `update` com `enabled`. Apagar mantém os backups já feitos.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `action`: `create`, `update`, `run` ou `remove`; obrigatório: sim; padrão: nenhum. Criar, alterar, rodar agora ou apagar.
- `id`: string; obrigatório: não; padrão: nenhum. Só para `update`, `run` e `remove`, que exigem o campo: ID do agendamento.
- `schedule`: string; obrigatório: não; padrão: nenhum. Quando roda, no formato de calendário do Proxmox, como `mon..fri 02:00`; obrigatório em `create`.
- `storage`: string; obrigatório: não; padrão: nenhum. Armazenamento dos backups; obrigatório em `create`.
- `vmid`: array de integer; obrigatório: não; padrão: nenhum. Números das máquinas. `create` exige um entre `vmid`, `all` e `pool`.
- `all`: boolean; obrigatório: não; padrão: nenhum. `true` copia todas as máquinas, inclusive as criadas depois.
- `exclude`: array de integer; obrigatório: não; padrão: nenhum. Exceções de `all`.
- `pool`: string; obrigatório: não; padrão: nenhum. Copia as máquinas deste pool do Proxmox.
- `node`: string; obrigatório: não; padrão: nenhum. Roda só neste nó; as máquinas dos outros ficam de fora. Em `run`, vale só para esta vez.
- `timeout`: integer; obrigatório: não; padrão: nenhum. Só para `run`: segundos de espera pelo backup de cada nó, de 1 a 99999; sem ele, valem 14400.
- `mode`: `snapshot`, `suspend` ou `stop`; obrigatório: não; padrão: nenhum. Como copiar; em `create`, sem ele, vale `snapshot`.
- `compress`: `zstd`, `gzip`, `lzo` ou `none`; obrigatório: não; padrão: nenhum. Compressão; em `create`, sem ele, vale `zstd`. Um Proxmox Backup Server não a usa.
- `keep_last`: integer; obrigatório: não; padrão: nenhum. Retenção, de 0 a 999999999: quantos dos backups mais novos de cada máquina guardar.
- `keep_hourly`: integer; obrigatório: não; padrão: nenhum. Retenção, de 0 a 999999999: de quantas horas guardar o backup mais novo.
- `keep_daily`: integer; obrigatório: não; padrão: nenhum. Retenção, de 0 a 999999999: de quantos dias guardar o backup mais novo.
- `keep_weekly`: integer; obrigatório: não; padrão: nenhum. Retenção, de 0 a 999999999: de quantas semanas guardar o backup mais novo.
- `keep_monthly`: integer; obrigatório: não; padrão: nenhum. Retenção, de 0 a 999999999: de quantos meses guardar o backup mais novo.
- `keep_yearly`: integer; obrigatório: não; padrão: nenhum. Retenção, de 0 a 999999999: de quantos anos guardar o backup mais novo.
- `keep_all`: boolean; obrigatório: não; padrão: nenhum. `true` guarda todos os backups; não combina com os outros `keep_*`.
- `notes_template`: string; obrigatório: não; padrão: nenhum. Notas de cada backup; o Proxmox preenche `{{guestname}}`, `{{node}}` e `{{vmid}}`.
- `comment`: string; obrigatório: não; padrão: nenhum. Texto guardado com o agendamento.
- `enabled`: boolean; obrigatório: não; padrão: nenhum. `true` liga e `false` desliga; `create` sem ele cria ligado.
- `clear`: array de `retention`, `comment`, `notes-template` ou `node`; obrigatório: não; padrão: nenhum. Só para `update`: opções a tirar do agendamento.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.
- `confirm_name`: string; obrigatório: não; padrão: nenhum. Só para `remove`: o ID outra vez, digitado pela pessoa.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.dryRun`, `data.plan` e `data.steps` no plano, ou `data.plan`, `data.changed`, `data.id` e `data.log` na execução. `create` e `update` trazem também `data.job`, com o agendamento lido de volta, e `remove` traz `data.removed` e `data.confirmed`. `run` traz `data.failed`, com quantos nós falharam, e `data.runs`, com `node`, `vmids`, `upid`, `ok`, `message` e `errorKind` de cada nó. Se um nó falha, a resposta vem com `isError: true` e os mesmos dados. Em `update`, `data.plan.changes` lista cada campo com o valor atual e o novo.

**Efeitos e permissões.** Com `dry_run: true`, só lê o estado atual. Na execução, envia o pedido ao Proxmox e grava o registro em `~/.setupvibe/logs/`. Só `run` faz backups na hora, um nó depois do outro, sem mudar o horário. A cada execução do agendamento, o Proxmox apaga os backups além da retenção, menos os protegidos. Em `create`, `update` e `remove`, o token precisa de `Sys.Modify` em `/` e, em `create` e `update`, de `Datastore.Allocate` no armazenamento, além de `VM.Audit`, `Datastore.Audit` e `Sys.Audit`. Com pool, precisa também de `Pool.Audit` e, em `create` e `update`, de `VM.Backup` no pool. Em `run`, precisa de `VM.Backup` nas máquinas, de `Datastore.AllocateSpace` no armazenamento e, com retenção própria, de `Datastore.Allocate` nele.

**Recusas e limites.** Sem `confirm: true` com `dry_run: false`, recusa com `exitCode: 2`. `remove` também recusa sem `confirm_name` igual ao ID. Campo de outra ação, falta de um campo obrigatório, mais de uma forma de escolher as máquinas, `keep_all` com outra retenção, armazenamento que não aceita backups e `update` sem nada a mudar devolvem `2`. Em `run`, só `node` e `timeout` acompanham `id`; um nó sem máquinas do agendamento devolve `2`, e uma falha num nó não para os seguintes: o código é o da primeira. Agendamento, máquina, armazenamento ou nó inexistente devolve `6`. O horário que o Proxmox não aceita devolve `5` na execução, com a mensagem dele; o plano não confere o horário. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`.

**Exemplos.**

- **Ver o plano:** `proxmox_backup_job_action { "action": "create", "schedule": "mon..fri 02:00", "storage": "pbs", "vmid": [100, 200] }` mostra as máquinas cobertas e o pedido, sem criar nada.
- **Criar com retenção:** `proxmox_backup_job_action { "action": "create", "schedule": "daily", "storage": "local", "all": true, "exclude": [200], "keep_daily": 7, "keep_weekly": 4, "dry_run": false, "confirm": true }` agenda todas as máquinas, menos a 200, e guarda 7 dias e 4 semanas.
- **Desligar um agendamento:** `proxmox_backup_job_action { "action": "update", "id": "backup-1a2b3c4d-5e6f", "enabled": false, "dry_run": false, "confirm": true }` mantém o agendamento guardado, sem rodar.
- **Voltar à retenção do armazenamento:** `proxmox_backup_job_action { "connection": "casa", "action": "update", "id": "backup-1a2b3c4d-5e6f", "schedule": "sat 03:00", "clear": ["retention"], "dry_run": false, "confirm": true }` muda o horário e tira a retenção própria.
- **Rodar agora:** `proxmox_backup_job_action { "action": "run", "id": "backup-1a2b3c4d-5e6f", "dry_run": false, "confirm": true }` faz os backups do agendamento e devolve o resultado de cada nó.
- **Apagar um agendamento:** `proxmox_backup_job_action { "action": "remove", "id": "backup-1a2b3c4d-5e6f", "dry_run": false, "confirm": true, "confirm_name": "backup-1a2b3c4d-5e6f" }` apaga o agendamento, com o ID repetido pela pessoa, e mantém os backups.

### Tool `proxmox_backup_update`

**Finalidade.** Muda as notas ou a proteção de um backup que já existe. A cópia continua igual.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `volume`: string; obrigatório: sim; padrão: nenhum. Volume do backup, como em `proxmox_backups`.
- `notes`: string; obrigatório: não; padrão: nenhum. Notas novas, no lugar das atuais; um texto vazio apaga as notas.
- `protected`: boolean; obrigatório: não; padrão: nenhum. `true` protege o backup contra remoção; `false` tira a proteção.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.
- `confirm_name`: string; obrigatório: não; padrão: nenhum. Só com `protected: false`: o volume outra vez, digitado pela pessoa.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.dryRun`, `data.plan` e `data.steps` no plano, ou `data.plan`, `data.changed`, `data.backup` e `data.log` na execução. `data.plan.changes` lista cada campo com o valor atual e o novo. `data.changed` é `false` quando o backup já está como pedido.

**Efeitos e permissões.** Com `dry_run: true`, só lê o estado atual. Na execução, envia o pedido ao Proxmox e grava o registro em `~/.setupvibe/logs/`. Sem a proteção, o backup pode ser apagado, inclusive pela retenção de um agendamento. O token precisa de `Datastore.Allocate` no armazenamento, ou de `VM.Backup` com `Datastore.AllocateSpace`, além de `Datastore.Audit` e `Sys.Audit`.

**Recusas e limites.** Sem `confirm: true` com `dry_run: false`, recusa com `exitCode: 2`. Tirar a proteção também recusa sem `confirm_name` igual ao volume, e `confirm_name` nos outros casos é recusado. Pedido sem `notes` e sem `protected`, volume inválido e volume repetido em mais de um nó devolvem `2`. Backup ou armazenamento inexistente devolve `6`; armazenamento inativo, `5`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`.

**Exemplos.**

- **Ver o plano:** `proxmox_backup_update { "volume": "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst", "notes": "antes da troca de disco" }` mostra a nota atual e a nova.
- **Proteger um backup:** `proxmox_backup_update { "volume": "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst", "protected": true, "dry_run": false, "confirm": true }` impede a remoção, também pela retenção.
- **Mudar nota e proteção de um container:** `proxmox_backup_update { "connection": "casa", "volume": "local:backup/vzdump-lxc-200-2026_12_19-03_00_00.tar.zst", "notes": "fechamento do mês", "protected": true, "dry_run": false, "confirm": true }` grava os dois de uma vez.
- **Tirar a proteção:** `proxmox_backup_update { "volume": "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst", "protected": false, "dry_run": false, "confirm": true, "confirm_name": "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst" }` tira a proteção, com o volume repetido pela pessoa.
- **Testar a guarda de confirmação:** `proxmox_backup_update { "volume": "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst", "protected": false, "dry_run": false, "confirm": true }` recusa com código 2, porque falta `confirm_name`.

### Tool `proxmox_guest_migrate`

**Finalidade.** Leva uma VM ou um container para outro nó do mesmo cluster. Uma VM ligada muda sem desligar. Um container ligado é desligado, movido e ligado de novo.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `vmid`: integer; obrigatório: sim; padrão: nenhum. Número da VM ou do container, de 100 a 999999999.
- `target`: string; obrigatório: sim; padrão: nenhum. Nó que recebe a máquina.
- `with_local_disks`: boolean; obrigatório: não; padrão: `false`. Copia os discos que só existem no nó atual; só para VMs.
- `target_storage`: string; obrigatório: não; padrão: nenhum. Armazenamento dos discos no nó novo; sem ele, vale o de mesmo nome.
- `timeout`: integer; obrigatório: não; padrão: nenhum. Segundos de espera pela tarefa, de 1 a 99999; sem ele, valem 1800.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.dryRun`, `data.plan` e `data.steps` no plano, ou `data.plan`, `data.changed`, `data.upid`, `data.exitStatus`, `data.node` e `data.log` na execução. `data.plan.mode` é `online`, `restart` ou `offline`, e `data.plan.localDisks` lista os discos locais de uma VM.

**Efeitos e permissões.** Com `dry_run: true`, só lê o estado atual. Na execução, envia o pedido ao Proxmox e grava o registro em `~/.setupvibe/logs/`. O token precisa de `VM.Migrate`, além de `VM.Audit`, `Datastore.Audit` e `Sys.Audit`. Com `target_storage`, precisa também de `Datastore.AllocateSpace` no destino e, numa VM, de `VM.Config.Disk`.

**Recusas e limites.** Sem `confirm: true` com `dry_run: false`, recusa com `exitCode: 2`. Servidor com um nó só, destino igual ao nó atual, VM com CD local, disco local sem `with_local_disks` e esse campo num container devolvem `2`. Máquina, nó ou armazenamento inexistente devolve `6`; nó offline ou armazenamento inativo, `5`. Tarefa com erro ou tempo esgotado devolve `5`, com o UPID. Com alta disponibilidade, `data.node` ainda pode ser o nó de origem quando a tarefa termina. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`.

**Exemplos.**

- **Ver o plano:** `proxmox_guest_migrate { "vmid": 100, "target": "pve2" }` mostra o modo e os discos locais.
- **Migrar uma VM ligada:** `proxmox_guest_migrate { "vmid": 100, "target": "pve2", "dry_run": false, "confirm": true }` move a VM sem desligar.
- **Copiar também os discos locais:** `proxmox_guest_migrate { "connection": "casa", "vmid": 100, "target": "pve2", "with_local_disks": true, "target_storage": "local-lvm", "timeout": 7200, "dry_run": false, "confirm": true }` copia os discos para `pve2` e espera até duas horas.
- **Migrar um container:** `proxmox_guest_migrate { "vmid": 200, "target": "pve2", "dry_run": false, "confirm": true }` move o container, com reinício se ele estiver ligado.
- **Testar a guarda de confirmação:** `proxmox_guest_migrate { "vmid": 100, "target": "pve2", "dry_run": false }` recusa com código 2.

### Tool `proxmox_images`

**Finalidade.** Lista as ISOs e os templates de container do armazenamento. O volume é o valor de `iso` ou de `template` em `proxmox_guest_create`.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `kind`: `iso` ou `template`; obrigatório: não; padrão: nenhum. Só as ISOs ou só os templates; sem ele, vêm os dois.
- `storage`: string; obrigatório: não; padrão: nenhum. Só as imagens deste armazenamento.
- `node`: string; obrigatório: não; padrão: nenhum. Só as imagens que este nó alcança.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.connection` e `data.images`: `volume`, `name`, `kind`, `storage`, `node` e `sizeBytes`.

**Efeitos e permissões.** Só leitura. Na conexão por API, o token precisa de `Datastore.Audit` e `Sys.Audit`. Na conexão local, o `pvesh` roda como root ou por uma regra de `sudo` sem senha.

**Recusas e limites.** Armazenamento que não aceita o tipo pedido devolve `2`. Nó ou armazenamento inexistente devolve `6`; nó offline ou armazenamento inativo, `5`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`. Armazenamento compartilhado é lido de um nó só. Para baixar ou apagar uma imagem, use `proxmox_image_manage`. As imagens de disco estão em `proxmox_files`.

**Exemplos.**

- **Ver tudo:** `proxmox_images {}` traz ISOs e templates da única conexão.
- **Achar uma ISO:** `proxmox_images { "kind": "iso", "node": "pve1" }` traz as ISOs que `pve1` alcança.
- **Achar um template:** `proxmox_images { "kind": "template", "storage": "local" }` traz os templates de `local`.
- **Escolher o servidor:** `proxmox_images { "connection": "casa" }` lê o armazenamento de `casa`.
- **Ler pela edição Server:** `proxmox_images { "edition": "server", "connection": "casa", "kind": "iso" }` roda pela edição Server.

### Tool `proxmox_bridges`

**Finalidade.** Lista as bridges de rede dos nós com estado, endereço e comentário. O nome é o valor de `bridge` em `proxmox_guest_create`.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `node`: string; obrigatório: não; padrão: nenhum. Só este nó.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.connection`, `data.bridges` (`name`, `node`, `active`, `address` e `comment`) e `data.offlineNodes`, com os nós que não foram lidos.

**Efeitos e permissões.** Só leitura. Na conexão por API, o token precisa de `Sys.Audit` e, a partir do Proxmox VE 8, de `SDN.Use` ou `SDN.Audit`: sem eles, a lista vem vazia. Na conexão local, o `pvesh` roda como root ou por uma regra de `sudo` sem senha.

**Recusas e limites.** Nó inexistente devolve `6`; nó offline em `node`, `5`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`. A tool não cria nem muda bridges: use `proxmox_network_action`.

**Exemplos.**

- **Ver as bridges:** `proxmox_bridges {}` traz os nós online da única conexão.
- **Ver um nó:** `proxmox_bridges { "node": "pve1" }` filtra por `pve1`.
- **Escolher o servidor:** `proxmox_bridges { "connection": "casa" }` lê os nós de `casa`.
- **Conferir antes de criar:** `proxmox_bridges { "connection": "casa", "node": "pve2" }` mostra o que `bridge` aceita em `pve2`.
- **Ler pela edição Server:** `proxmox_bridges { "edition": "server", "connection": "casa" }` roda pela edição Server.

### Tool `proxmox_guest_create`

**Finalidade.** Cria uma VM, com uma ISO para instalar o sistema, ou um container, a partir de um template, e acompanha a tarefa do Proxmox.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `kind`: `vm` ou `ct`; obrigatório: sim; padrão: nenhum. `vm` cria uma VM; `ct` cria um container.
- `node`: string; obrigatório: sim; padrão: nenhum. Nó da máquina nova. Precisa estar online.
- `name`: string; obrigatório: sim; padrão: nenhum. Nome da VM ou hostname do container: até 63 letras, números, hífens e pontos.
- `vmid`: integer; obrigatório: não; padrão: nenhum. Número da máquina nova, de 100 a 999999999; sem ele, vale o próximo ID livre.
- `cores`: integer; obrigatório: não; padrão: nenhum. Núcleos; sem ele, 2 numa VM e 1 num container.
- `memory`: integer; obrigatório: não; padrão: nenhum. Memória em MiB, a partir de 16; sem ele, 2048 numa VM e 512 num container.
- `storage`: string; obrigatório: sim; padrão: nenhum. Armazenamento do disco: com `images` no conteúdo para uma VM e `rootdir` para um container.
- `disk`: integer; obrigatório: sim; padrão: nenhum. Tamanho do disco em GiB.
- `bridge`: string; obrigatório: não; padrão: nenhum. Bridge do nó; sem ele, vale `vmbr0`.
- `onboot`: boolean; obrigatório: não; padrão: nenhum. Liga a máquina junto com o nó.
- `start`: boolean; obrigatório: não; padrão: nenhum. Liga a máquina assim que a criação terminar.
- `iso`: string; obrigatório: não; padrão: nenhum. Só com `vm`: volume da ISO de instalação; sem ele, a VM nasce sem mídia.
- `ostype`: `other`, `l24`, `l26`, `win7`, `win8`, `win10`, `win11` ou `solaris`; obrigatório: não; padrão: nenhum. Só com `vm`: sistema da máquina; sem ele, vale `l26`, o Linux atual.
- `bios`: `seabios` ou `ovmf`; obrigatório: não; padrão: nenhum. Só com `vm`: firmware; sem ele, vale `seabios`. `ovmf` é UEFI.
- `agent`: boolean; obrigatório: não; padrão: nenhum. Só com `vm`: liga o agente do QEMU, que é instalado à parte dentro dela.
- `description`: string; obrigatório: não; padrão: nenhum. Só com `vm`: texto guardado com ela.
- `template`: string; obrigatório: não; padrão: nenhum. Só com `ct`, que o exige: volume do template.
- `swap`: integer; obrigatório: não; padrão: nenhum. Só com `ct`: swap em MiB; sem ele, 512. `0` cria sem swap.
- `ip`: string; obrigatório: não; padrão: nenhum. Só com `ct`: `dhcp` ou um IPv4 fixo com a máscara; sem ele, vale `dhcp`.
- `gateway`: string; obrigatório: não; padrão: nenhum. Só com `ct`: IPv4 do roteador, junto de um endereço fixo.
- `ssh_public_key`: string; obrigatório: não; padrão: nenhum. Só com `ct`: chave pública do root, no formato OpenSSH. Nunca envie a chave privada.
- `privileged`: boolean; obrigatório: não; padrão: nenhum. Só com `ct`: o root do container passa a ser o root do nó.
- `nesting`: boolean; obrigatório: não; padrão: nenhum. Só com `ct`: permite containers dentro dele, como o Docker pede.
- `timeout`: integer; obrigatório: não; padrão: nenhum. Segundos de espera pela tarefa, de 1 a 99999; sem ele, valem 600.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.dryRun`, `data.plan` e `data.steps` no plano, ou `data.plan`, `data.changed`, `data.upid`, `data.exitStatus`, `data.guest` e `data.log` na execução. `data.guest` descreve a máquina nova. `data.plan.warning` avisa quando a VM não tem mídia ou o container não tem chave pública.

**Efeitos e permissões.** Com `dry_run: true`, só lê o servidor e não reserva o ID mostrado. Na execução, cria a máquina e o disco no Proxmox e grava o registro em `~/.setupvibe/logs/`. O token precisa de `VM.Allocate`, `VM.Config.Disk`, `VM.Config.CPU`, `VM.Config.Memory`, `VM.Config.Network`, `VM.Config.Options` e `Datastore.AllocateSpace`, além de `VM.Audit`, `Datastore.Audit` e `Sys.Audit`. Uma VM pede também `VM.Config.HWType`; `start`, `VM.PowerMgmt`; `privileged`, `Sys.Modify` em `/`. A partir do Proxmox VE 8, precisa de `SDN.Use` na bridge.

**Recusas e limites.** Sem `confirm: true` com `dry_run: false`, recusa com `exitCode: 2`. Campo do outro tipo devolve `2`, mesmo com `false` ou `0`. `ct` sem `template`, `gateway` sem endereço fixo, chave inválida, ID em uso e armazenamento que não aceita o disco devolvem `2`. Nó, armazenamento, ISO, template ou bridge inexistente devolve `6`; nó offline ou armazenamento inativo, `5`. Tarefa com erro ou tempo esgotado devolve `5`, com o UPID. Com o tempo esgotado, a criação continua no Proxmox: confira antes de repetir. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`. Nenhum campo recebe senha, e o agente não deve pedir uma: a entrada num container é pela chave pública ou pelo console do nó. O Proxmox não aceita `privileged` com `nesting` por token.

**Exemplos.**

- **Ver o plano de uma VM:** `proxmox_guest_create { "kind": "vm", "node": "pve1", "name": "web", "storage": "local-lvm", "disk": 32, "iso": "local:iso/debian-13.iso" }` mostra o próximo ID livre e os valores padrão.
- **Criar a VM:** `proxmox_guest_create { "kind": "vm", "node": "pve1", "name": "web", "storage": "local-lvm", "disk": 32, "iso": "local:iso/debian-13.iso", "cores": 4, "memory": 8192, "start": true, "dry_run": false, "confirm": true }` cria e liga a VM, devolvida em `data.guest`.
- **Criar um container:** `proxmox_guest_create { "kind": "ct", "node": "pve1", "name": "db", "template": "local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst", "storage": "local-lvm", "disk": 8, "dry_run": false, "confirm": true }` cria o container com endereço por DHCP.
- **Fixar o endereço:** `proxmox_guest_create { "connection": "casa", "kind": "ct", "node": "pve1", "name": "db", "template": "local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst", "storage": "local-lvm", "disk": 8, "vmid": 210, "ip": "192.168.1.50/24", "gateway": "192.168.1.1", "dry_run": false, "confirm": true }` cria o container 210 com IP fixo.
- **Testar a guarda de confirmação:** `proxmox_guest_create { "kind": "vm", "node": "pve1", "name": "web", "storage": "local-lvm", "disk": 32, "dry_run": false }` recusa com código 2.

### Tool `proxmox_guest_config`

**Finalidade.** Muda núcleos, memória, swap, nome, descrição ou início automático de uma máquina, ou aumenta um disco dela.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `action`: `set` ou `resize`; obrigatório: sim; padrão: nenhum. `set` muda a configuração; `resize` aumenta um disco.
- `vmid`: integer; obrigatório: sim; padrão: nenhum. Número da VM ou do container, de 100 a 999999999.
- `cores`: integer; obrigatório: não; padrão: nenhum. Só com `set`: núcleos; numa VM com mais de um soquete, por soquete.
- `memory`: integer; obrigatório: não; padrão: nenhum. Só com `set`: memória em MiB, a partir de 16.
- `swap`: integer; obrigatório: não; padrão: nenhum. Só com `set` e num container: swap em MiB; `0` tira o swap.
- `name`: string; obrigatório: não; padrão: nenhum. Só com `set`: nome da VM ou hostname do container.
- `description`: string; obrigatório: não; padrão: nenhum. Só com `set`: descrição; um texto vazio apaga a atual.
- `onboot`: boolean; obrigatório: não; padrão: nenhum. Só com `set`: diz se a máquina liga junto com o nó.
- `disk`: string; obrigatório: não; padrão: nenhum. Só com `resize`, que o exige: disco como aparece em `proxmox_guest`, por exemplo `scsi0` ou `rootfs`.
- `size`: string; obrigatório: não; padrão: nenhum. Só com `resize`, que o exige: tamanho final, como `50G`, ou quanto somar, como `+10G`.
- `timeout`: integer; obrigatório: não; padrão: nenhum. Só com `resize`: segundos de espera pela tarefa, de 1 a 99999; sem ele, valem 120.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.dryRun`, `data.plan` e `data.steps` no plano. Na execução de `set`, `data.plan`, `data.changed`, `data.config` e `data.log`. Na de `resize`, `data.plan`, `data.changed`, `data.disk` e `data.log`, com `data.upid` e `data.exitStatus` quando houve tarefa. `data.plan.changes` compara cada valor atual com o novo.

**Efeitos e permissões.** Com `dry_run: true`, só lê o estado atual. Na execução, muda a máquina no Proxmox e grava o registro em `~/.setupvibe/logs/`. O token precisa de `VM.Config.CPU`, `VM.Config.Memory`, `VM.Config.Options` ou `VM.Config.Network` (nome de container), conforme o campo. `resize` pede `VM.Config.Disk` e `Datastore.AllocateSpace`. As duas ações leem com `VM.Audit` e `Sys.Audit`.

**Recusas e limites.** Sem `confirm: true` com `dry_run: false`, recusa com `exitCode: 2`. Campo da outra ação, `set` sem nenhum campo, `resize` sem `disk` ou `size`, `swap` numa VM e tamanho igual ou menor que o atual devolvem `2`, assim como aumentar o disco de um modelo, um CD ou uma pasta do nó. Máquina ou disco inexistente devolve `6`; nó offline, tarefa com erro ou tempo esgotado, `5`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`. Quando nada muda, `data.changed` é `false`. Um disco não diminui depois. Numa VM, a partição de dentro é aumentada à parte. Núcleos e memória podem valer só depois de reiniciar.

**Exemplos.**

- **Ver o plano:** `proxmox_guest_config { "action": "set", "vmid": 100, "memory": 4096 }` compara a memória atual com a nova.
- **Mudar núcleos e memória:** `proxmox_guest_config { "action": "set", "vmid": 100, "cores": 4, "memory": 4096, "dry_run": false, "confirm": true }` envia só o que mudou.
- **Apagar a descrição:** `proxmox_guest_config { "action": "set", "vmid": 100, "description": "", "dry_run": false, "confirm": true }` deixa a VM sem descrição.
- **Aumentar um disco:** `proxmox_guest_config { "connection": "casa", "action": "resize", "vmid": 200, "disk": "rootfs", "size": "+10G", "dry_run": false, "confirm": true }` soma 10 GiB ao disco do container.
- **Testar a guarda de confirmação:** `proxmox_guest_config { "action": "resize", "vmid": 100, "disk": "scsi0", "size": "50G", "dry_run": false }` recusa com código 2.

### Tool `proxmox_image_catalog`

**Finalidade.** Lista os templates de container do catálogo do Proxmox. O nome é o valor de `template` em `proxmox_image_manage`.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `node`: string; obrigatório: não; padrão: nenhum. Nó de onde o catálogo é lido; sem ele, vale o primeiro nó online.
- `section`: string; obrigatório: não; padrão: nenhum. Só esta seção, como `system` ou `turnkeylinux`.
- `search`: string; obrigatório: não; padrão: nenhum. Só os templates com este texto no nome ou na descrição.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.connection`, `data.node`, `data.total` (o tamanho do catálogo antes dos filtros) e `data.templates`: `template`, `package`, `version`, `section`, `os`, `headline` e `volume`. `volume` é `null` quando o nó ainda não tem o template.

**Efeitos e permissões.** Só leitura. Na conexão por API, o token precisa de `Sys.Audit` e `Datastore.Audit`. Na conexão local, o `pvesh` roda como root ou por uma regra de `sudo` sem senha.

**Recusas e limites.** Nó inexistente devolve `6`; nó offline ou nenhum nó online, `5`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`. `data.total` igual a `0` diz que o nó nunca carregou o catálogo: a pessoa precisa rodar `pveam update` nele, como root. O catálogo não tem ISOs.

**Exemplos.**

- **Ver o catálogo:** `proxmox_image_catalog {}` lê o primeiro nó online da única conexão.
- **Ver os sistemas básicos:** `proxmox_image_catalog { "section": "system" }` traz só a seção `system`.
- **Procurar um sistema:** `proxmox_image_catalog { "node": "pve1", "search": "debian" }` traz os templates de Debian que `pve1` oferece.
- **Escolher o servidor:** `proxmox_image_catalog { "connection": "casa" }` lê o catálogo de `casa`.
- **Ler pela edição Server:** `proxmox_image_catalog { "edition": "server", "connection": "casa" }` roda pela edição Server.

### Tool `proxmox_image_manage`

**Finalidade.** Manda um nó baixar uma ISO ou um template de container, por endereço ou pelo catálogo, ou apaga uma dessas imagens.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `action`: `download` ou `remove`; obrigatório: sim; padrão: nenhum. `download` traz uma imagem; `remove` apaga uma.
- `node`: string; obrigatório: não; padrão: nenhum. Em `download`, que precisa dele, nó que baixa o arquivo. Em `remove`, nó da imagem, quando mais de um tem o mesmo volume.
- `storage`: string; obrigatório: não; padrão: nenhum. Só com `download`, que precisa dele: armazenamento que aceita ISOs ou templates.
- `url`: string; obrigatório: não; padrão: nenhum. Só com `download`: endereço `http://` ou `https://`, sem usuário nem senha. Envie `url` ou `template`.
- `template`: string; obrigatório: não; padrão: nenhum. Só com `download`: nome de um template de `proxmox_image_catalog`.
- `filename`: string; obrigatório: não; padrão: nenhum. Só com `url`: nome do arquivo; sem ele, vale o fim do endereço.
- `kind`: `iso` ou `template`; obrigatório: não; padrão: nenhum. Só com `url`: tipo da imagem, que precisa combinar com a extensão.
- `checksum`: string; obrigatório: não; padrão: nenhum. Só com `url`: soma que o arquivo precisa ter, junto com `checksum_algorithm`.
- `checksum_algorithm`: `md5`, `sha1`, `sha224`, `sha256`, `sha384` ou `sha512`; obrigatório: não; padrão: nenhum. Só com `url`: algoritmo da soma.
- `timeout`: integer; obrigatório: não; padrão: nenhum. Só com `download`: segundos de espera pela tarefa, de 1 a 99999; sem ele, valem 1800.
- `volume`: string; obrigatório: não; padrão: nenhum. Só com `remove`, que precisa dele: volume da imagem, como aparece em `proxmox_images`.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.
- `confirm_name`: string; obrigatório: não; padrão: nenhum. Só com `remove`: o volume de novo, digitado pela pessoa.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.dryRun`, `data.plan` e `data.steps` no plano. Na execução, `data.plan`, `data.changed`, `data.volume` e `data.log`, com `data.upid` e `data.exitStatus` quando houve tarefa; `remove` traz também `data.removed`. No plano de `remove`, `data.plan.usedBy` lista as VMs com a ISO no CD.

**Efeitos e permissões.** Com `dry_run: true`, só lê o servidor. Na execução, grava ou apaga o arquivo no Proxmox e registra o log em `~/.setupvibe/logs/`. O token precisa de `Datastore.AllocateTemplate` para baixar e de `Datastore.Allocate` para apagar, no armazenamento. Com `url`, precisa também de `Sys.AccessNetwork` no nó, ou de `Sys.Audit` e `Sys.Modify` em `/`. Para ler, usa `Datastore.Audit`, `Sys.Audit` e, em `remove`, `VM.Audit`.

**Recusas e limites.** Sem `confirm: true` com `dry_run: false`, recusa com `exitCode: 2`. `remove` também recusa sem `confirm_name` igual ao volume. Campo da outra ação, `url` junto com `template`, endereço com usuário ou senha, extensão que não é de ISO nem de template, armazenamento que não aceita o tipo e arquivo que já existe devolvem `2`. Nó, armazenamento, template ou imagem inexistente devolve `6`; nó offline, armazenamento inativo, tarefa com erro ou tempo esgotado, `5`. Com o tempo esgotado, o download continua no Proxmox: não repita. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`. Uma ISO em uso é avisada no plano, não recusada. Para enviar um arquivo da máquina do SetupVibe ou baixar uma imagem de disco, use `proxmox_files_action`.

**Exemplos.**

- **Ver o plano de uma ISO:** `proxmox_image_manage { "action": "download", "node": "pve1", "storage": "local", "url": "https://cdimage.debian.org/debian-cd/current/amd64/iso-cd/debian-13.1.0-amd64-netinst.iso" }` mostra o volume que ela vai ter.
- **Baixar a ISO:** `proxmox_image_manage { "action": "download", "node": "pve1", "storage": "local", "url": "https://cdimage.debian.org/debian-cd/current/amd64/iso-cd/debian-13.1.0-amd64-netinst.iso", "dry_run": false, "confirm": true }` baixa e devolve o volume para `iso` em `proxmox_guest_create`.
- **Baixar um template:** `proxmox_image_manage { "action": "download", "node": "pve1", "storage": "local", "template": "debian-13-standard_13.0-1_amd64.tar.zst", "dry_run": false, "confirm": true }` baixa pelo catálogo do Proxmox.
- **Apagar uma imagem:** `proxmox_image_manage { "connection": "casa", "action": "remove", "volume": "local:iso/debian-13.iso", "dry_run": false, "confirm": true, "confirm_name": "local:iso/debian-13.iso" }` apaga a ISO depois que a pessoa digitou o volume.
- **Testar a trava de confirmação:** `proxmox_image_manage { "action": "remove", "volume": "local:iso/debian-13.iso", "dry_run": false }` recusa com o código 2.

### Tool `proxmox_guest_disk`

**Finalidade.** Adiciona um disco a uma VM ou um ponto de montagem a um container, leva um disco para outro armazenamento do nó ou tira um da máquina.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `action`: `add`, `move` ou `remove`; obrigatório: sim; padrão: nenhum. `add` cria um disco; `move` leva um para outro armazenamento; `remove` tira um da máquina.
- `vmid`: integer; obrigatório: sim; padrão: nenhum. Número da VM ou do container, de 100 a 999999999.
- `storage`: string; obrigatório: não; padrão: nenhum. Só com `add` e `move`, que precisam dele: armazenamento que recebe o disco, com `images` no conteúdo para VM e `rootdir` para container.
- `size`: integer; obrigatório: não; padrão: nenhum. Só com `add`, que precisa dele: tamanho em GiB.
- `bus`: `scsi`, `virtio` ou `sata`; obrigatório: não; padrão: nenhum. Só com `add` numa VM: barramento; sem ele, vale `scsi`.
- `ssd`: boolean; obrigatório: não; padrão: nenhum. Só com `add` numa VM, em `scsi` ou `sata`: diz ao sistema que o disco é um SSD.
- `discard`: boolean; obrigatório: não; padrão: nenhum. Só com `add` numa VM: devolve ao armazenamento o espaço liberado.
- `path`: string; obrigatório: não; padrão: nenhum. Só com `add` num container, que precisa dele: pasta em que o disco é montado, como `/data`.
- `no_backup`: boolean; obrigatório: não; padrão: nenhum. Só com `add` num container: deixa o disco fora dos backups.
- `timeout`: integer; obrigatório: não; padrão: nenhum. Só com `add` e `move`: segundos de espera pela tarefa, de 1 a 99999; sem ele, valem 600 em `add` e 3600 em `move`.
- `disk`: string; obrigatório: não; padrão: nenhum. Só com `move` e `remove`, que precisam dele: disco como aparece em `proxmox_guest`, por exemplo `scsi1`, `mp0` ou, em `remove`, `unused0`.
- `delete_source`: boolean; obrigatório: não; padrão: nenhum. Só com `move`: apaga o volume antigo depois da cópia, sem volta.
- `format`: `raw`, `qcow2` ou `vmdk`; obrigatório: não; padrão: nenhum. Só com `move` numa VM: formato do volume novo; sem ele, o Proxmox escolhe.
- `destroy`: boolean; obrigatório: não; padrão: nenhum. Só com `remove`: apaga também o volume, sem volta.
- `confirm_name`: string; obrigatório: não; padrão: nenhum. Só com um `remove` que apaga o volume: o número da máquina de novo, digitado pela pessoa.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.dryRun`, `data.plan` e `data.steps` no plano. Na execução de `add`, `data.plan`, `data.changed`, `data.disk` e `data.log`. Na de `move`, `data.plan`, `data.changed`, `data.disk`, `data.unused` (a posição do volume antigo guardado) e `data.log`. Na de `remove`, `data.plan`, `data.changed`, `data.destroyed`, `data.unused`, `data.tasks` e `data.log`. As três trazem `data.upid` e `data.exitStatus` quando houve tarefa.

**Efeitos e permissões.** Com `dry_run: true`, só lê o estado atual. Na execução, muda a máquina no Proxmox e registra o log em `~/.setupvibe/logs/`. O token precisa de `VM.Config.Disk` na máquina e, para criar, mover ou apagar o volume, de `Datastore.AllocateSpace` no armazenamento, que em `move` é o de destino. As três ações leem com `VM.Audit`, `Datastore.Audit` e `Sys.Audit`.

**Recusas e limites.** Sem `confirm: true` com `dry_run: false`, recusa com `exitCode: 2`. Com `destroy` ou num disco `unused`, também recusa sem `confirm_name` igual a `vmid`; nos outros casos, `confirm_name` é recusado. Campo de outra ação, campo de VM num container ou o contrário, modelo, caminho já usado, `rootfs`, CD, disco de boot e `destroy` numa pasta do nó devolvem `2`. Em `move`, também devolvem `2` o destino igual ao atual ou que não aceita o disco, `format` num container e um container ligado. Máquina, disco ou armazenamento inexistente devolve `6`; nó offline, armazenamento inativo, tarefa com erro ou tempo esgotado, `5`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`. Numa máquina ligada, a mudança pode ficar pendente até reiniciar. Se `data.unused` vier `null` numa remoção sem `destroy`, o volume ainda não aparece como disco sem uso. O Proxmox recusa `delete_source` num disco com snapshots.

**Exemplos.**

- **Ver o plano:** `proxmox_guest_disk { "action": "add", "vmid": 100, "storage": "local-lvm", "size": 50 }` mostra a posição do disco novo.
- **Adicionar a uma VM:** `proxmox_guest_disk { "action": "add", "vmid": 100, "storage": "local-lvm", "size": 50, "ssd": true, "discard": true, "dry_run": false, "confirm": true }` cria o disco e o liga à VM.
- **Adicionar a um container:** `proxmox_guest_disk { "connection": "casa", "action": "add", "vmid": 200, "storage": "local-lvm", "size": 8, "path": "/data", "dry_run": false, "confirm": true }` monta o disco em `/data`.
- **Mover um disco:** `proxmox_guest_disk { "action": "move", "vmid": 100, "disk": "scsi1", "storage": "ssd", "dry_run": false, "confirm": true }` leva o disco para `ssd` e guarda o volume antigo.
- **Tirar e guardar o volume:** `proxmox_guest_disk { "action": "remove", "vmid": 100, "disk": "scsi1", "dry_run": false, "confirm": true }` devolve em `data.unused` a posição do volume guardado.
- **Apagar um disco sem uso:** `proxmox_guest_disk { "action": "remove", "vmid": 100, "disk": "unused0", "dry_run": false, "confirm": true, "confirm_name": "100" }` apaga o volume depois que a pessoa digitou o número.

### Tool `proxmox_guest_media`

**Finalidade.** Põe uma ISO no leitor de CD de uma VM ou deixa o leitor vazio. Se a VM não tem leitor, ele é criado.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `vmid`: integer; obrigatório: sim; padrão: nenhum. Número da VM, de 100 a 999999999.
- `iso`: string; obrigatório: não; padrão: nenhum. Volume da ISO, como aparece em `proxmox_images`, por exemplo `local:iso/debian-13.iso`. Envie este campo ou `eject: true`, um dos dois.
- `eject`: boolean; obrigatório: não; padrão: nenhum. `true` deixa o leitor vazio.
- `drive`: string; obrigatório: não; padrão: nenhum. Leitor a mudar, como `ide2`; sem ele, vale o primeiro da VM. Numa VM sem leitor, é a posição do leitor novo; sem ele, `ide2`.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.dryRun`, `data.plan` e `data.steps` no plano. `data.plan` diz o leitor em `drive`, a mídia atual em `current`, a nova em `next` e, em `creates`, se o leitor é novo. Na execução, `data.plan`, `data.changed` e `data.log`, com `data.upid` e `data.exitStatus` quando houve tarefa. `data.changed` vem `false` quando o leitor já estava assim.

**Efeitos e permissões.** Com `dry_run: true`, só lê o estado atual. Na execução, muda o leitor de CD da VM e registra o log em `~/.setupvibe/logs/`. A ISO continua no armazenamento. O token precisa de `VM.Config.CDROM` na VM e, para pôr uma ISO, de `Datastore.Audit` ou `Datastore.AllocateSpace` no armazenamento dela. Para ler, usa `VM.Audit`, `Datastore.Audit` e `Sys.Audit`.

**Recusas e limites.** Sem `confirm: true` com `dry_run: false`, recusa com `exitCode: 2`. Sem `iso` e sem `eject: true`, com os dois, container, `drive` que é um disco ou o leitor do cloud-init e posição inválida para um leitor novo devolvem `2`. VM inexistente, ISO que não está no nó da VM ou `drive` que ela não tem devolve `6`, com os que existem. Nó offline ou tarefa com erro devolve `5`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`. Numa VM ligada, um leitor novo pode aparecer só depois de reiniciar. A ordem de boot não muda: use `proxmox_guest_boot`.

**Exemplos.**

- **Ver o plano:** `proxmox_guest_media { "vmid": 100, "iso": "local:iso/debian-13.iso" }` mostra a mídia atual, a nova e o leitor.
- **Pôr uma ISO:** `proxmox_guest_media { "vmid": 100, "iso": "local:iso/debian-13.iso", "dry_run": false, "confirm": true }` põe a ISO no primeiro leitor da VM.
- **Tirar a ISO:** `proxmox_guest_media { "vmid": 100, "eject": true, "dry_run": false, "confirm": true }` deixa o leitor vazio.
- **Escolher o leitor:** `proxmox_guest_media { "vmid": 100, "iso": "local:iso/debian-13.iso", "drive": "sata1", "dry_run": false, "confirm": true }` muda só o leitor `sata1`.
- **Escolher a conexão:** `proxmox_guest_media { "connection": "casa", "vmid": 100, "eject": true }` mostra o plano no servidor `casa`.

### Tool `proxmox_guest_boot`

**Finalidade.** Mostra a ordem de boot de uma VM e, com `order`, muda essa ordem. Use sem `order` antes, para saber os dispositivos que a VM tem.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `vmid`: integer; obrigatório: sim; padrão: nenhum. Número da VM, de 100 a 999999999.
- `order`: array de string; obrigatório: não; padrão: nenhum. Ordem nova, do primeiro ao último, como `scsi0`, `ide2` e `net0`. O que não estiver na lista sai da ordem. Sem este campo, a tool só lê.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. Com `order`, `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `order` e `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Sem `order`, envelope com `data.connection`, `data.vmid`, `data.order` e `data.devices`, cada um com `id`, `kind` (`disk`, `cdrom`, `net`, `usb` ou `pci`) e `label`. `data.order` vazio quer dizer que a VM usa a ordem padrão do Proxmox. Com `order`, `data.dryRun`, `data.plan` e `data.steps` no plano, ou `data.plan`, `data.changed`, `data.order` e `data.log` na execução, com `data.upid` e `data.exitStatus` quando houve tarefa.

**Efeitos e permissões.** Sem `order` ou com `dry_run: true`, só lê o estado atual. Na execução, muda a ordem na configuração da VM e registra o log em `~/.setupvibe/logs/`. Para ler, o token precisa de `VM.Audit` e `Sys.Audit`. Para mudar, precisa também de `VM.Config.Disk` na VM.

**Recusas e limites.** Com `order`, sem `confirm: true` e com `dry_run: false`, recusa com `exitCode: 2`. Container, `order` vazia, dispositivo repetido e disco `unused` devolvem `2`. VM inexistente ou dispositivo que ela não tem devolve `6`, com os que existem. Nó offline ou tarefa com erro devolve `5`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`. Numa VM ligada, a ordem nova vale no próximo início. Sem nenhum disco na ordem, a VM pode não iniciar o sistema, e o plano avisa.

**Exemplos.**

- **Ver a ordem:** `proxmox_guest_boot { "vmid": 100 }` traz a ordem atual e os dispositivos que podem entrar nela.
- **Ver o plano:** `proxmox_guest_boot { "vmid": 100, "order": ["scsi0", "ide2"] }` mostra a ordem atual e a nova.
- **Iniciar pelo CD:** `proxmox_guest_boot { "vmid": 100, "order": ["ide2", "scsi0"], "dry_run": false, "confirm": true }` tenta o CD antes do disco, para instalar um sistema.
- **Deixar só o disco:** `proxmox_guest_boot { "vmid": 100, "order": ["scsi0"], "dry_run": false, "confirm": true }` tira o CD e a rede da ordem.
- **Escolher a conexão:** `proxmox_guest_boot { "connection": "casa", "vmid": 100 }` lê a VM do servidor `casa`.

### Tool `proxmox_console`

**Finalidade.** Mostra o endereço do console de uma VM ou de um container, ou do shell de um nó, e o command que uma pessoa roda no terminal para abrir a sessão. A tool não abre a sessão nem envia teclas.

**Entrada.** Envie `vmid` ou `node`, um dos dois.

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `vmid`: integer; obrigatório: não; padrão: nenhum. Número da VM ou do container, de 100 a 999999999, para o console dele.
- `node`: string; obrigatório: não; padrão: nenhum. Nome do nó, como em `proxmox_nodes`, para o shell dele.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Com `vmid`, envelope com `data.connection`, `data.vmid`, `data.name`, `data.node` e `data.console`: `kind` (`container`, `serial` ou `graphical`), `mode` (o `cmode` de um container: `tty` e `console` pedem login, `shell` não; `null` numa VM), `text` (se há console de texto agora), `reason` (`stopped`, `template`, `no-serial` ou `null`), `url` e `command`. Com `node`, `data.connection`, `data.node` e `data.console`, com `url`, `command` e `online`. `note` lembra que a sessão é aberta por uma pessoa. `command` vem `null` numa VM ligada sem porta serial, e `url`, numa conexão local que não informa o endereço do nó.

**Efeitos e permissões.** Só lê o servidor, com `VM.Audit`, `Datastore.Audit` e `Sys.Audit`. A sessão que a pessoa abre no terminal pede `VM.Console` na máquina ou `Sys.Console` no nó. O endereço abre a interface do Proxmox, que pede o login dela.

**Recusas e limites.** `vmid` junto de `node`, ou nenhum dos dois, devolve `2`. Um campo que a tool não conhece é recusado com o nome dele. Uma sessão pertence a uma pessoa num terminal, e a credencial dela não passa pela conversa com o agente: por isso não há campo para texto nem para teclas. Máquina ou nó inexistente devolve `6`; máquina num nó offline, `5`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`.

**Exemplos.**

- **Achar o console de um container:** `proxmox_console { "vmid": 200 }` traz o endereço e o command para a pessoa rodar.
- **Abrir o console gráfico de uma VM:** `proxmox_console { "vmid": 100 }` traz em `url` o endereço para o navegador.
- **Saber por que não há texto:** `proxmox_console { "vmid": 110 }` traz `reason` em `no-serial` numa VM sem porta serial.
- **Achar o shell de um nó:** `proxmox_console { "node": "pve1" }` traz o endereço, o command e se o nó está online.
- **Escolher a conexão:** `proxmox_console { "connection": "casa", "vmid": 200 }` lê o container do servidor `casa`.

### Tool `proxmox_guest_cloudinit`

**Finalidade.** Mostra o cloud-init de uma VM: unidade, usuário, chaves públicas, endereços, DNS e o que ainda não está na imagem. Com `dump`, mostra a configuração que o Proxmox gera com esses campos. Não altera nada.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `vmid`: integer; obrigatório: sim; padrão: nenhum. Número da VM, de 100 a 999999999.
- `dump`: `user`, `network` ou `meta`; obrigatório: não; padrão: nenhum. Parte da configuração gerada: usuário e chaves, rede ou metadados. Sem este campo, a tool lê os campos gravados.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Sem `dump`, envelope com `data.connection`, `data.vmid`, `data.drive` (`null` sem unidade), `data.user`, `data.passwordSet`, `data.sshKeys`, `data.networks`, `data.nameserver`, `data.searchdomain`, `data.upgrade`, `data.type`, `data.custom`, `data.pending` e `data.warning`. `data.pending` lista os campos que faltam na imagem, ou vem `null` quando o Proxmox não informa. Com `dump`, `data.connection`, `data.vmid`, `data.type` e `data.text`.

**Efeitos e permissões.** Só lê o servidor. O token precisa de `VM.Audit` e `Sys.Audit`. Com `dump` em `meta` numa VM que tem senha gravada, precisa também de `VM.Config.Cloudinit`.

**Recusas e limites.** Container devolve `2`. Um campo que a tool não conhece é recusado com o nome dele. VM inexistente devolve `6`; nó offline, `5`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`. A senha nunca aparece: `passwordSet` diz se há uma, e o texto gerado traz `password: (oculta)`. A troca de um endereço que já existia não aparece em `data.pending`. Os arquivos próprios de `cicustom` não entram no texto gerado.

**Exemplos.**

- **Ver o cloud-init:** `proxmox_guest_cloudinit { "vmid": 100 }` traz a unidade, o usuário, as chaves e os endereços.
- **Conferir o usuário e as chaves:** `proxmox_guest_cloudinit { "vmid": 100, "dump": "user" }` mostra o texto que a VM recebe, com a senha oculta.
- **Conferir a rede:** `proxmox_guest_cloudinit { "vmid": 100, "dump": "network" }` mostra os endereços e o DNS gerados.
- **Ver os metadados:** `proxmox_guest_cloudinit { "vmid": 100, "dump": "meta" }` mostra o identificador da instância.
- **Escolher a conexão:** `proxmox_guest_cloudinit { "connection": "casa", "vmid": 100 }` lê a VM do servidor `casa`.

### Tool `proxmox_guest_cloudinit_action`

**Finalidade.** Muda os campos do cloud-init de uma VM, adiciona ou remove a unidade que os leva ao sistema, ou refaz a imagem.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `vmid`: integer; obrigatório: sim; padrão: nenhum. Número da VM, de 100 a 999999999.
- `action`: `set`, `drive` ou `regenerate`; obrigatório: sim; padrão: nenhum. `set` muda os campos; `drive` adiciona ou remove a unidade; `regenerate` refaz a imagem.
- `user`: string; obrigatório: não; padrão: nenhum. Só em `set`: usuário que recebe as chaves; vazio volta ao padrão da imagem.
- `ssh_keys`: array de string; obrigatório: não; padrão: nenhum. Só em `set`: chaves públicas, cada uma o texto de um arquivo `.pub`. Juntas, trocam a lista inteira. Nunca envie uma chave privada.
- `no_ssh_keys`: boolean; obrigatório: não; padrão: nenhum. Só em `set`: tira todas as chaves.
- `ip`: array de string; obrigatório: não; padrão: nenhum. Só em `set`: IPv4 por placa, como `net0=dhcp` ou `net0=192.168.1.20/24,gw=192.168.1.1`; `net0=` tira o endereço.
- `ip6`: array de string; obrigatório: não; padrão: nenhum. Só em `set`: IPv6 por placa, como `net0=auto`, `net0=dhcp` ou `net0=2001:db8::5/64,gw=2001:db8::1`; `net0=` tira o endereço.
- `nameserver`: string; obrigatório: não; padrão: nenhum. Só em `set`: servidores de nomes, separados por vírgula ou espaço; vazio usa os do nó.
- `searchdomain`: string; obrigatório: não; padrão: nenhum. Só em `set`: domínio de busca; vazio usa o do nó.
- `upgrade`: boolean; obrigatório: não; padrão: nenhum. Só em `set`: se os pacotes são atualizados no primeiro início.
- `clear_password`: boolean; obrigatório: não; padrão: nenhum. Só em `set`: tira a senha gravada no Proxmox.
- `no_regenerate`: boolean; obrigatório: não; padrão: nenhum. Só em `set`: grava sem refazer a imagem.
- `storage`: string; obrigatório: não; padrão: nenhum. Só em `drive`: armazenamento da unidade nova, com `images` no conteúdo. Envie este campo ou `remove: true`, um dos dois.
- `drive`: string; obrigatório: não; padrão: nenhum. Só em `drive`, com `storage`: posição livre da unidade nova; sem ele, vale `ide2` ou a próxima livre.
- `remove`: boolean; obrigatório: não; padrão: nenhum. Só em `drive`: tira a unidade e apaga o volume dela; os campos ficam.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.dryRun`, `data.plan` e `data.steps` no plano. Em `set`, `data.plan.changes` lista cada campo com o valor atual e o novo. Na execução, `data.plan`, `data.changed` e `data.log`. `set` traz também `data.regenerated` e `data.cloudInit`, lido de novo; `drive`, `data.drive`, `data.destroyed` e `data.tasks`; `regenerate`, `data.hadPending`. `set` e `drive` trazem `data.upid` e `data.exitStatus` quando houve tarefa.

**Efeitos e permissões.** Com `dry_run: true`, só lê o estado atual. Na execução, muda a VM no Proxmox e registra o log em `~/.setupvibe/logs/`. `set` envia só o que mudou e refaz a imagem, a menos que `no_regenerate` seja `true`. O token precisa de `VM.Config.Cloudinit` na VM e, em `drive`, também de `VM.Config.CDROM`. Para ler, usa `VM.Audit`, `Datastore.Audit` e `Sys.Audit`.

**Recusas e limites.** Sem `confirm: true` com `dry_run: false`, recusa com `exitCode: 2`. Campo de outra ação, `set` sem nada para mudar, `ssh_keys` com `no_ssh_keys`, `drive` sem `storage` e sem `remove: true` ou com os dois, posição inválida ou ocupada, `regenerate` numa VM sem unidade, endereço inválido e container devolvem `2`. Não há campo de senha, e um campo que a tool não conhece é recusado com o nome dele: o acesso é por chave pública, então não peça senha à pessoa. VM, placa ou armazenamento inexistente devolve `6`; nó offline ou tarefa com erro, `5`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`. A VM lê a imagem no próximo início. Numa VM ligada, a unidade pode ficar pendente até ela parar.

**Exemplos.**

- **Ver o plano:** `proxmox_guest_cloudinit_action { "vmid": 100, "action": "set", "user": "deploy", "ip": ["net0=dhcp"] }` mostra cada campo antes e depois.
- **Dar um endereço fixo:** `proxmox_guest_cloudinit_action { "vmid": 100, "action": "set", "ip": ["net0=192.168.1.20/24,gw=192.168.1.1"], "nameserver": "1.1.1.1", "dry_run": false, "confirm": true }` grava o endereço e o DNS e refaz a imagem.
- **Adicionar a unidade:** `proxmox_guest_cloudinit_action { "vmid": 100, "action": "drive", "storage": "local-lvm", "dry_run": false, "confirm": true }` cria a unidade em `ide2` ou na próxima posição livre.
- **Tirar a unidade:** `proxmox_guest_cloudinit_action { "vmid": 100, "action": "drive", "remove": true }` mostra o volume que será apagado.
- **Refazer a imagem:** `proxmox_guest_cloudinit_action { "vmid": 100, "action": "regenerate", "dry_run": false, "confirm": true }` põe na imagem os campos gravados.
- **Tirar a senha gravada:** `proxmox_guest_cloudinit_action { "vmid": 100, "action": "set", "clear_password": true, "dry_run": false, "confirm": true }` deixa só o acesso por chave.

### Tool `proxmox_guest_nic`

**Finalidade.** Adiciona, altera ou remove uma placa de rede de uma VM ou de um container.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `action`: `add`, `set` ou `remove`; obrigatório: sim; padrão: nenhum. `add` cria uma placa; `set` altera uma; `remove` tira uma.
- `vmid`: integer; obrigatório: sim; padrão: nenhum. Número da VM ou do container, de 100 a 999999999.
- `nic`: string; obrigatório: não; padrão: nenhum. Só com `set` e `remove`, que precisam dele: placa como aparece em `proxmox_guest`, por exemplo `net0`.
- `bridge`: string; obrigatório: não; padrão: nenhum. Com `add`, que precisa dele, e `set`: bridge como aparece em `proxmox_bridges`.
- `vlan`: integer ou `none`; obrigatório: não; padrão: nenhum. Com `add` e `set`: VLAN, de 1 a 4094. `none` tira a atual, só com `set`.
- `firewall`: boolean; obrigatório: não; padrão: nenhum. Com `add` e `set`: usa o firewall do Proxmox na placa.
- `model`: `virtio`, `e1000`, `rtl8139` ou `vmxnet3`; obrigatório: não; padrão: nenhum. Com `add` e `set`, só numa VM: modelo da placa; numa placa nova, vale `virtio`.
- `ip`: string; obrigatório: não; padrão: nenhum. Com `add` e `set`, só num container: `dhcp` ou IPv4 fixo com máscara; numa placa nova, vale `dhcp`.
- `gateway`: string; obrigatório: não; padrão: nenhum. Com `add` e `set`, só num container com endereço fixo: IPv4 do roteador.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.dryRun`, `data.plan` e `data.steps` no plano. Na execução de `add` e `set`, `data.plan`, `data.changed`, `data.nic` e `data.log`. Na de `remove`, `data.plan`, `data.changed`, `data.removed` e `data.log`. No plano de `set`, `data.plan.changes` compara cada valor atual com o novo.

**Efeitos e permissões.** Com `dry_run: true`, só lê o estado atual. Na execução, muda a máquina no Proxmox, sem criar tarefa, e registra o log em `~/.setupvibe/logs/`. O token precisa de `VM.Config.Network` na máquina, de `VM.Audit` e `Sys.Audit` para ler e, a partir do Proxmox VE 8, de `SDN.Use` na bridge.

**Recusas e limites.** Sem `confirm: true` com `dry_run: false`, recusa com `exitCode: 2`. `add` sem `bridge` ou com `nic`, `set` e `remove` sem `nic`, `set` sem nenhum campo, `remove` com campo da placa, campo de VM num container ou o contrário e `gateway` sem endereço fixo devolvem `2`. Máquina, placa ou bridge inexistente devolve `6`; nó offline, `5`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`. Quando nada muda, `data.changed` é `false`. `set` mantém o MAC, e `ip: "dhcp"` tira também o gateway. Numa máquina ligada, a mudança pode derrubar o acesso a ela: avise a pessoa antes.

**Exemplos.**

- **Ver o plano:** `proxmox_guest_nic { "action": "add", "vmid": 100, "bridge": "vmbr1" }` mostra a posição da placa nova.
- **Adicionar com VLAN:** `proxmox_guest_nic { "action": "add", "vmid": 100, "bridge": "vmbr1", "vlan": 20, "firewall": true, "dry_run": false, "confirm": true }` põe a VM na VLAN 20.
- **Trocar a bridge:** `proxmox_guest_nic { "action": "set", "vmid": 100, "nic": "net0", "bridge": "vmbr1", "dry_run": false, "confirm": true }` muda a bridge e mantém o MAC.
- **Fixar o endereço:** `proxmox_guest_nic { "connection": "casa", "action": "set", "vmid": 200, "nic": "net0", "ip": "192.168.1.50/24", "gateway": "192.168.1.1", "dry_run": false, "confirm": true }` dá um IP fixo ao container.
- **Remover uma placa:** `proxmox_guest_nic { "action": "remove", "vmid": 100, "nic": "net1", "dry_run": false, "confirm": true }` tira a placa `net1`.

### Tool `proxmox_network`

**Finalidade.** Lista as interfaces de rede dos nós, as mudanças que ainda não foram aplicadas e a interface de gerência. Com `iface`, mostra uma interface e quem a usa.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `node`: string; obrigatório: não; padrão: nenhum. Só este nó. Com `iface`, dispensável quando a conexão só tem um.
- `type`: `eth`, `bridge`, `bond`, `vlan` ou `other`; obrigatório: não; padrão: nenhum. Só interfaces deste tipo, sem `iface`. `other` é o que só se lê, como Open vSwitch.
- `iface`: string; obrigatório: não; padrão: nenhum. Lê esta interface, com as máquinas, a bridge, o bond e as VLANs que a usam.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Sem `iface`, envelope com `data.connection`, `data.interfaces`, `data.nodes` (`node`, `pending`, `pendingKnown` e `management`) e `data.offlineNodes`. As interfaces já trazem os valores pendentes, e `pending` é a diferença para a rede em uso, ou `null`. Com `iface`, `data.connection` e `data.interface`, com os mesmos campos e `usedBy` (`guests`, `guestsNotRead`, `parent` e `vlans`).

**Efeitos e permissões.** Só leitura. O token precisa de `Sys.Audit` e, para ver as bridges a partir do Proxmox VE 8, de `SDN.Use` ou `SDN.Audit` em `/sdn/zones/localnetwork`. Sem eles, o Proxmox esconde as bridges e não dá erro. `VM.Audit` mostra as máquinas que usam a interface. Na conexão local, o `pvesh` roda como root ou por uma regra de `sudo` sem senha.

**Recusas e limites.** `type` junto de `iface` devolve `2`, e um campo que a tool não conhece é recusado com o nome dele. Nó ou interface inexistente devolve `6`; nó offline, `5`; `iface` sem `node` numa conexão com vários nós, `2`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`. Com `pendingKnown` em `false`, a conexão local não sabe o que está pendente em outro nó do cluster: não diga que não há nada.

**Exemplos.**

- **Ver a rede de um nó:** `proxmox_network { "node": "pve1" }` traz as interfaces e as pendências de `pve1`.
- **Ver só as bridges:** `proxmox_network { "node": "pve1", "type": "bridge" }` filtra pelo tipo.
- **Saber quem usa uma bridge:** `proxmox_network { "node": "pve1", "iface": "vmbr1" }` traz as máquinas em `usedBy.guests`.
- **Procurar pendências:** `proxmox_network { "connection": "casa" }` traz `pending` de cada nó de `casa`.
- **Achar a gerência:** `proxmox_network { "node": "pve2" }` traz em `management` as interfaces por onde o nó é alcançado.

### Tool `proxmox_network_action`

**Finalidade.** Cria, altera ou remove uma bridge, uma VLAN ou um bond de um nó, e aplica ou descarta as mudanças pendentes.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `node`: string; obrigatório: não; padrão: nenhum. Nó a mudar; dispensável quando a conexão só tem um.
- `action`: `create`, `set`, `remove`, `apply` ou `revert`; obrigatório: sim; padrão: nenhum. As três primeiras gravam a mudança de uma interface; `apply` põe em uso o que está pendente; `revert` descarta.
- `type`: `bridge`, `vlan` ou `bond`; obrigatório: não; padrão: nenhum. Só em `create`, que exige: tipo da interface nova.
- `name`: string; obrigatório: não; padrão: nenhum. Só em `create`, que exige: `vmbr1`, `bond1`, `vmbr0.30` ou `vlan30`.
- `iface`: string; obrigatório: não; padrão: nenhum. Só em `set` e `remove`, que exigem: interface, como em `proxmox_network`.
- `ports`: array de string; obrigatório: não; padrão: nenhum. Portas de uma bridge. Em `set`, substituem as atuais, e uma lista vazia tira todas.
- `members`: array de string; obrigatório: não; padrão: nenhum. Membros de um bond, dois ou mais. Em `set`, substituem os atuais.
- `vlan_aware`: boolean; obrigatório: não; padrão: nenhum. Diz se a bridge leva as VLANs das máquinas; numa nova, não leva.
- `bond_mode`: `balance-rr`, `active-backup`, `balance-xor`, `broadcast`, `802.3ad`, `balance-tlb` ou `balance-alb`; obrigatório: não; padrão: nenhum. Modo do bond; num novo, vale `balance-rr`.
- `bond_primary`: string; obrigatório: não; padrão: nenhum. Membro preferido, só em `active-backup`; vazio tira.
- `vlan_device`: string; obrigatório: não; padrão: nenhum. Interface que leva uma VLAN de nome próprio, como `vlan30`.
- `vlan_id`: integer; obrigatório: não; padrão: nenhum. Número de uma VLAN de nome próprio, de 1 a 4094.
- `address`: string; obrigatório: não; padrão: nenhum. IPv4 com máscara, como `10.0.1.1/24`; vazio tira.
- `gateway`: string; obrigatório: não; padrão: nenhum. Gateway IPv4, um por nó; vazio tira.
- `address6`: string; obrigatório: não; padrão: nenhum. IPv6 com tamanho, como `fd00::1/64`; vazio tira.
- `gateway6`: string; obrigatório: não; padrão: nenhum. Gateway IPv6, um por nó; vazio tira.
- `mtu`: integer ou texto vazio; obrigatório: não; padrão: nenhum. De 1280 a 65520; vazio tira.
- `autostart`: boolean; obrigatório: não; padrão: nenhum. Diz se a interface sobe com o nó; uma nova sobe.
- `comment`: string; obrigatório: não; padrão: nenhum. Comentário de uma linha; vazio tira.
- `allow_management`: boolean; obrigatório: não; padrão: nenhum. Só em `set` e `apply`: aceita uma mudança que toca a gerência. Envie só quando a pessoa leu o aviso do plano e aceitou.
- `expect`: string; obrigatório: não; padrão: nenhum. Só em `apply` e `revert`, que o exigem com `dry_run: false`: `pendingDigest` do plano que a pessoa leu.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa leu o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** No plano, envelope com `data.dryRun`, `data.plan` e `data.steps`. O plano de `apply` e `revert` traz `pending`, a diferença inteira, e `pendingDigest`. Na execução de `create`, `set` e `remove`, `data.plan`, `data.changed`, `data.pending`, `data.applyCommand` e `data.log`. Na de `apply`, `data.plan`, `data.changed`, `data.upid`, `data.exitStatus`, `data.network` e `data.log`. Na de `revert`, `data.plan`, `data.changed` e `data.log`.

**Efeitos e permissões.** Com `dry_run: true`, só lê. `create`, `set` e `remove` gravam a mudança como pendente: a rede em uso só muda com outra chamada, de `apply`, que recarrega a rede do nó com tudo o que está pendente nele, também o que foi mudado no Proxmox. `revert` descarta tudo. A execução grava log em `~/.setupvibe/logs/`. O token precisa de `Sys.Modify` e `Sys.Audit` em `/nodes/<nó>` e, a partir do Proxmox VE 8, de `SDN.Use` ou `SDN.Audit` para ver as bridges.

**Recusas e limites.** Sem `confirm: true` quando `dry_run: false`, recusa com `exitCode: 2`. Devolvem `2` também: campo de outra ação ou desconhecido, campo exigido que falta, `set` sem nada para mudar, `apply` e `revert` sem `expect` na execução, pendências diferentes das do plano e mudança da gerência sem `allow_management`. A gerência nunca é removida. Uma placa física só aceita `comment`, `mtu` e `autostart`, e uma interface com DHCP pede um endereço fixo. Nó ou interface inexistente devolve `6`; nó offline, falta de `ifupdown2` ou tarefa que falha, `5`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`. Um erro pode tirar o nó da rede: mostre o plano à pessoa antes de cada passo.

**Exemplos.**

- **Ver o plano de uma bridge:** `proxmox_network_action { "action": "create", "node": "pve1", "type": "bridge", "name": "vmbr1", "address": "10.0.1.1/24" }` mostra os valores e não grava nada.
- **Gravar a bridge:** `proxmox_network_action { "action": "create", "node": "pve1", "type": "bridge", "name": "vmbr1", "address": "10.0.1.1/24", "dry_run": false, "confirm": true }` deixa a mudança pendente.
- **Ler o que falta aplicar:** `proxmox_network_action { "action": "apply", "node": "pve1" }` traz a diferença e o `pendingDigest`.
- **Aplicar o que foi lido:** `proxmox_network_action { "action": "apply", "node": "pve1", "expect": "220412f3733cc933fbe2043169d54af0af7adcff7b96819e74f9c1fd2289d9a0", "dry_run": false, "confirm": true }` recarrega a rede se nada mudou desde o plano.
- **Tirar as portas de uma bridge:** `proxmox_network_action { "action": "set", "node": "pve1", "iface": "vmbr1", "ports": [], "dry_run": false, "confirm": true }` grava a bridge sem porta.

### Tool `proxmox_storage_config`

**Finalidade.** Lista os armazenamentos definidos no Proxmox, com tipo, conteúdo, nós, estado e uso, ou detalha um deles e quem o usa.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `storage`: string; obrigatório: não; padrão: nenhum. Só este armazenamento, com as máquinas e os agendamentos que o usam. Não combina com os três filtros abaixo.
- `type`: `dir`, `nfs`, `cifs`, `pbs`, `lvm`, `lvmthin`, `zfspool` ou `other`; obrigatório: não; padrão: nenhum. Só este tipo. `other` reúne o que é só leitura, como Ceph.
- `content`: `images`, `rootdir`, `iso`, `vztmpl`, `backup`, `snippets`, `import` ou `none`; obrigatório: não; padrão: nenhum. Só os que aceitam este conteúdo.
- `node`: string; obrigatório: não; padrão: nenhum. Só os que valem neste nó.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Na lista, envelope com `data.connection`, `data.storages`, `data.offlineNodes` e `data.nodesNotRead`. Com `storage`, `data.connection` e `data.storage`, que traz também `usedBy`, com `nodes`, `guests` e `jobs`. Cada armazenamento tem `fields`, com os campos do tipo, e `usage`, com o uso em cada nó. `hasPassword` e `hasEncryptionKey` só dizem se o segredo existe. `editable: false` marca o que é só leitura.

**Efeitos e permissões.** Só leitura. O token precisa de `Datastore.Audit` em `/storage`, `Sys.Audit` para os nós e agendamentos e `VM.Audit` para as máquinas. O Proxmox esconde, sem erro, o que o token não pode ver, e as contagens de `usedBy.nodes` só vêm completas com `Datastore.Allocate`. Na conexão local, o `pvesh` roda como root ou por uma regra de `sudo` sem senha.

**Recusas e limites.** `type`, `content` ou `node` junto de `storage` devolve `2`. Armazenamento ou nó inexistente devolve `6`; nó offline em `node`, `5`; nenhum armazenamento visível, `7`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`. A senha e a chave de criptografia nunca aparecem.

**Exemplos.**

- **Listar:** `proxmox_storage_config {}` mostra todos os armazenamentos definidos.
- **Achar destinos de backup:** `proxmox_storage_config { "content": "backup" }` traz só os que aceitam backup.
- **Filtrar por tipo:** `proxmox_storage_config { "type": "nfs" }` traz só os NFS.
- **Ver um nó:** `proxmox_storage_config { "connection": "casa", "node": "pve1" }` traz os que valem no nó.
- **Ver quem usa:** `proxmox_storage_config { "storage": "nas" }` traz as máquinas e os agendamentos ligados a ele.

### Tool `proxmox_storage_action`

**Finalidade.** Cria, altera ou remove a definição de um armazenamento sobre o que já existe. Não recebe senha.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `action`: `create`, `set` ou `remove`; obrigatório: sim; padrão: nenhum. `create` define um armazenamento; `set` altera, liga ou desliga; `remove` tira só a definição.
- `storage`: string; obrigatório: sim; padrão: nenhum. Nome do armazenamento: novo em `create`, ou como em `proxmox_storage_config`.
- `type`: `dir`, `nfs`, `cifs`, `pbs`, `lvm`, `lvmthin` ou `zfspool`; obrigatório: não; padrão: nenhum. Só em `create`, que exige. `pbs`, e `cifs` com `username`, precisam de senha e são recusados.
- `path`: string; obrigatório: não; padrão: nenhum. Só em `create`: caminho absoluto da pasta de um `dir`.
- `server`: string; obrigatório: não; padrão: nenhum. Só em `create`: endereço ou nome do servidor de um `nfs` ou `cifs`.
- `export`: string; obrigatório: não; padrão: nenhum. Só em `create`: caminho exportado pelo servidor de um `nfs`.
- `share`: string; obrigatório: não; padrão: nenhum. Só em `create`: compartilhamento de um `cifs`.
- `datastore`: string; obrigatório: não; padrão: nenhum. Só em `create`: datastore de um `pbs`, que esta tool não cria.
- `vgname`: string; obrigatório: não; padrão: nenhum. Só em `create`: grupo de volumes de um `lvm` ou `lvmthin`, que já precisa existir.
- `thinpool`: string; obrigatório: não; padrão: nenhum. Só em `create`: thin pool de um `lvmthin`, que já precisa existir.
- `pool`: string; obrigatório: não; padrão: nenhum. Só em `create`: pool ou dataset de um `zfspool`, que já precisa existir.
- `content`: array de `images`, `rootdir`, `iso`, `vztmpl`, `backup`, `snippets`, `import` ou `none`; obrigatório: não; padrão: nenhum. O que ele aceita. Em `set`, substitui o atual; em `create`, cada tipo tem o seu padrão.
- `nodes`: array de string; obrigatório: não; padrão: nenhum. Só estes nós; uma lista vazia vale para todos.
- `enabled`: boolean; obrigatório: não; padrão: nenhum. Diz se está ligado; um novo fica ligado.
- `mount_options`: string; obrigatório: não; padrão: nenhum. Opções de montagem de um `nfs` ou `cifs`, sem senha; vazio tira.
- `username`: string; obrigatório: não; padrão: nenhum. Só útil em `set`: usuário de um `pbs`, ou de um `cifs` que já tem um; a senha guardada fica.
- `domain`: string; obrigatório: não; padrão: nenhum. Domínio do usuário de um `cifs`; vazio tira.
- `smb_version`: `default`, `2.0`, `2.1`, `3`, `3.0` ou `3.11`; obrigatório: não; padrão: nenhum. Versão do protocolo SMB de um `cifs`.
- `namespace`: string; obrigatório: não; padrão: nenhum. Namespace do datastore de um `pbs`; vazio tira.
- `fingerprint`: string; obrigatório: não; padrão: nenhum. Impressão digital SHA-256 do certificado de um `pbs`; vazio tira.
- `prune_backups`: string; obrigatório: não; padrão: nenhum. Backups que ficam, como `keep-last=3,keep-daily=7`, ou `keep-all=1`; vazio tira.
- `force`: boolean; obrigatório: não; padrão: nenhum. Só em `set`: desliga, ou tira de um nó, com máquinas ligadas que têm disco nele. Envie só quando a pessoa leu o aviso do plano e aceitou.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa leu o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** No plano, envelope com `data.dryRun`, `data.plan` e `data.steps`. Na execução, `data.plan`, `data.changed` e `data.log`, e, em `remove`, `data.removed`. O plano de `set` traz `changes`, `needsForce` e `warning`; o de `remove`, o armazenamento e quem o usa.

**Efeitos e permissões.** Com `dry_run: true`, só lê. A execução muda a definição na hora, sem tarefa no Proxmox, e grava log em `~/.setupvibe/logs/`. Nada é formatado, e `remove` deixa os dados onde estão. O token precisa de `Datastore.Allocate` em `/storage`, além de `Datastore.Audit`, `Sys.Audit` e `VM.Audit` para ler: sem `VM.Audit`, a proteção das máquinas com disco nele não as enxerga.

**Recusas e limites.** Sem `confirm: true` quando `dry_run: false`, recusa com `exitCode: 2`. Devolvem `2` também: campo de outra ação ou desconhecido, campo exigido que falta, `set` sem nada para mudar, conteúdo que o tipo não aceita, nome repetido, senha em qualquer campo, `pbs` e `cifs` com usuário em `create`, tipo só leitura, `remove` com discos de máquinas e `set` que pede `force`. Uma pessoa cria os que têm senha pelo CLI, pela TUI ou pela web, onde a senha também é trocada: não peça a senha na conversa. `local` nunca é removido, desligado nem limitado a alguns nós. Armazenamento ou nó inexistente devolve `6`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`.

**Exemplos.**

- **Ver o plano de um NAS:** `proxmox_storage_action { "action": "create", "storage": "nas", "type": "nfs", "server": "10.0.0.5", "export": "/volume1/pve", "content": ["backup", "iso"] }` mostra os campos e não grava nada.
- **Criar o NAS:** `proxmox_storage_action { "action": "create", "storage": "nas", "type": "nfs", "server": "10.0.0.5", "export": "/volume1/pve", "content": ["backup", "iso"], "dry_run": false, "confirm": true }` cria a definição.
- **Limitar a um nó:** `proxmox_storage_action { "action": "set", "storage": "nas", "nodes": ["pve1"] }` mostra o plano e as máquinas afetadas.
- **Desligar:** `proxmox_storage_action { "action": "set", "storage": "nas", "enabled": false, "dry_run": false, "confirm": true }` desliga, se nenhuma máquina ligada o usa.
- **Remover a definição:** `proxmox_storage_action { "action": "remove", "storage": "nas", "dry_run": false, "confirm": true }` tira a definição e deixa os dados.

### Tool `proxmox_access`

**Finalidade.** Lê usuários, grupos, papéis, tokens de API, permissões e realms do Proxmox, ou o que vale de fato para alguém num caminho. Nunca traz um segredo.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `resource`: `users`, `groups`, `roles`, `tokens`, `acl`, `permissions` ou `realms`; obrigatório: sim; padrão: nenhum. O que ler: `acl` traz as permissões como foram dadas, e `permissions`, o que vale de fato.
- `id`: string; obrigatório: não; padrão: nenhum. Só em `users` e `roles`: lê este usuário, `usuario@realm`, ou este papel, com as permissões.
- `path`: string; obrigatório: não; padrão: nenhum. Só em `acl` e `permissions`: só este caminho, como `/vms/100`.
- `subject`: string; obrigatório: não; padrão: nenhum. Só em `acl` e `permissions`: `usuario@realm`, `usuario@realm!token` ou, em `acl`, `@grupo`. Sem ele, `permissions` traz o acesso da conexão.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.connection` e a lista pedida: `users`, `groups`, `roles` (com `privileges`), `tokens`, `acl`, `paths` (em `permissions`, com `subject`) ou `realms`. Com `id`, `data.user` ou `data.role`. `self` marca o que é do acesso da conexão. `complete: false` diz que o Proxmox pode ter escondido o que o token não vê.

**Efeitos e permissões.** Só leitura. Para ver tudo, o token precisa de `Sys.Audit` em `/access`, que também vale em `/access/groups` quando propaga. Os papéis e o acesso da própria conexão não pedem privilégio. Na conexão local, o `pvesh` roda como root ou por uma regra de `sudo` sem senha.

**Recusas e limites.** Um campo que o `resource` não aceita devolve `2`, assim como um grupo em `permissions`. Usuário ou papel inexistente em `id` devolve `6`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`.

**Exemplos.**

- **Ver os usuários:** `proxmox_access { "resource": "users" }` traz grupos, estado e validade.
- **Ver um usuário:** `proxmox_access { "resource": "users", "id": "ana@pve" }` traz também tokens e permissões.
- **Listar privilégios:** `proxmox_access { "resource": "roles", "connection": "casa" }` traz os papéis e os privilégios que o servidor conhece.
- **Ver quem alcança uma máquina:** `proxmox_access { "resource": "acl", "path": "/vms/100" }` traz as permissões dadas nesse caminho.
- **Conferir o que vale:** `proxmox_access { "resource": "permissions", "subject": "ana@pve", "path": "/vms/100" }` soma grupos, papéis e caminhos.

### Tool `proxmox_access_action`

**Finalidade.** Cria, altera ou remove usuários, grupos, papéis e tokens, e dá ou tira permissões. Não recebe senha nem segredo e não cria token.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `resource`: `user`, `group`, `role`, `token` ou `acl`; obrigatório: sim; padrão: nenhum. O que mudar; `acl` são as permissões.
- `action`: `create`, `set`, `remove`, `grant` ou `revoke`; obrigatório: sim; padrão: nenhum. `create`, `set` e `remove` valem para `user`, `group` e `role`; `token` aceita `set` e `remove`; `acl`, `grant` e `revoke`.
- `user`: string; obrigatório: não; padrão: nenhum. Usuário `usuario@realm`: o de `user` e `token`, ou quem recebe em `acl`.
- `group`: string; obrigatório: não; padrão: nenhum. Grupo: o de `group`, ou quem recebe em `acl`.
- `role`: string; obrigatório: não; padrão: nenhum. Papel: o de `role`, ou o que `acl` dá ou tira.
- `token`: string; obrigatório: não; padrão: nenhum. Em `token`, só o nome, a parte depois do `!`; em `acl`, `usuario@realm!token`. Nunca o segredo.
- `path`: string; obrigatório: não; padrão: nenhum. Só em `acl`: caminho da permissão, como `/vms/100`.
- `email`: string; obrigatório: não; padrão: nenhum. Só em `user`: e-mail; vazio tira.
- `firstname`: string; obrigatório: não; padrão: nenhum. Só em `user`: nome; vazio tira.
- `lastname`: string; obrigatório: não; padrão: nenhum. Só em `user`: sobrenome; vazio tira.
- `comment`: string; obrigatório: não; padrão: nenhum. Em `user`, `group` e `token`: comentário, sem senha; vazio tira.
- `groups`: lista de string; obrigatório: não; padrão: nenhum. Só em `user`: os grupos dele. Em `set`, substitui os atuais, e uma lista vazia tira de todos.
- `expire`: string; obrigatório: não; padrão: nenhum. Em `user` e `token`: data em que para de funcionar, `AAAA-MM-DD` em UTC, ou `never`.
- `enabled`: boolean; obrigatório: não; padrão: nenhum. Só em `user`: se está ligado; um novo nasce ligado.
- `privs`: lista de string; obrigatório: não; padrão: nenhum. Só em `role`: os privilégios. `create` exige; em `set`, substitui todos os atuais.
- `add_privs`: lista de string; obrigatório: não; padrão: nenhum. Só no `set` de `role`: privilégios que entram.
- `remove_privs`: lista de string; obrigatório: não; padrão: nenhum. Só no `set` de `role`: privilégios que saem.
- `privsep`: boolean; obrigatório: não; padrão: nenhum. Só em `token`: `true` deixa só o que for dado ao token; `false`, tudo o que o usuário pode.
- `propagate`: boolean; obrigatório: não; padrão: nenhum. Só no `grant`: se vale também abaixo do caminho; sem ele, vale.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. O usuário leu o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** No plano, envelope com `data.dryRun`, `data.plan` e `data.steps`. Na execução, `data.plan`, `data.changed` e `data.log` e, em `remove`, `data.removed`. `needsAllowSelf: true` no plano diz que a mudança pode tirar o acesso do SetupVibe ao servidor.

**Efeitos e permissões.** Com `dry_run: true`, só lê. A execução muda o Proxmox na hora, sem criar tarefa, e grava o log em `~/.setupvibe/logs/`. O token precisa de `User.Modify` em `/access/groups` para usuários e tokens, e de `Realm.AllocateUser` em `/access/realm/<realm>` para criar ou remover um usuário; de `Group.Allocate` em `/access/groups` para grupos; de `Sys.Modify` em `/access` para papéis; e de `Permissions.Modify` no caminho para permissões. Um token que fica com todos os privilégios do usuário pede também `Realm.AllocateUser` no realm e `Permissions.Modify` em `/`. Na conexão local, o `pvesh` roda como root ou por uma regra de `sudo` sem senha.

**Recusas e limites.** Sem `confirm: true` quando `dry_run: false`, recusa com `exitCode: 2`. Também devolvem `2`: senha ou segredo em qualquer campo, `create` de `token`, campo de outra ação, campo obrigatório que falta, `set` sem mudança, papel do Proxmox, papel em uso, e remover ou desligar o `root@pam` ou o usuário da conexão, e remover o token dela. A tool mostra o plano de uma mudança com `needsAllowSelf`, mas nunca a executa. Uma pessoa faz isso, cria tokens e cria usuários com senha pelo CLI, pela TUI ou pela web: não peça a senha nem o segredo na conversa. Nome inexistente devolve `6`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`.

**Exemplos.**

- **Ver o plano de um usuário:** `proxmox_access_action { "resource": "user", "action": "create", "user": "ana@pve", "groups": ["ops"] }` mostra os campos, sem criar.
- **Criar um papel:** `proxmox_access_action { "resource": "role", "action": "create", "role": "Operador", "privs": ["VM.Audit", "VM.PowerMgmt"], "dry_run": false, "confirm": true }` cria o papel.
- **Dar uma permissão:** `proxmox_access_action { "resource": "acl", "action": "grant", "path": "/vms/100", "role": "Operador", "user": "ana@pve", "dry_run": false, "confirm": true }` libera só a máquina 100.
- **Desligar um usuário:** `proxmox_access_action { "resource": "user", "action": "set", "user": "ana@pve", "enabled": false, "dry_run": false, "confirm": true }` desliga também os tokens dele.
- **Ver o que sai com um token:** `proxmox_access_action { "resource": "token", "action": "remove", "user": "ana@pve", "token": "painel" }` mostra as permissões do token.

### Tool `proxmox_firewall`

**Finalidade.** Lê o firewall do Proxmox, do datacenter, de um nó ou de uma máquina: estado e políticas, regras, grupos, aliases, conjuntos de IP, macros ou log.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `resource`: `summary`, `rules`, `groups`, `aliases`, `ipsets`, `macros` ou `log`; obrigatório: sim; padrão: nenhum. O que ler: `summary` traz o estado e as políticas, e `macros`, os serviços que uma regra pode citar.
- `name`: string; obrigatório: não; padrão: nenhum. Só em `groups` e `ipsets`: lê este grupo, com as regras, ou este conjunto, com as entradas.
- `node`: string; obrigatório: não; padrão: nenhum. Só em `summary`, `rules` e `log`: o firewall deste nó.
- `guest`: integer; obrigatório: não; padrão: nenhum. Só em `summary`, `rules`, `aliases`, `ipsets` e `log`: o firewall da máquina com este número.
- `group`: string; obrigatório: não; padrão: nenhum. Só em `rules`: as regras deste grupo de segurança.
- `lines`: inteiro de 1 a 999999; obrigatório: não; padrão: nenhum. Só em `log`: quantas das últimas linhas. Sem ele, 50.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.connection` e o que foi pedido: `firewall`, `level` com `rules` e `digest`, `groups` com `notRead`, `aliases`, `ipsets`, `macros` ou `level` com `lines`. Com `name`, `data.group` ou `data.ipset`. Em `firewall`, `effective: false` diz que as regras não valem, e `management`, se uma regra aceita com certeza a porta 8006. `pos` identifica a regra.

**Efeitos e permissões.** Só leitura. O token precisa de `Sys.Audit` em `/`, para o datacenter e os grupos, de `Sys.Audit` em `/nodes/<node>`, para um nó, ou de `VM.Audit` em `/vms/<vmid>`, para uma máquina. O log pede `Sys.Syslog` no nó ou `VM.Console` na máquina. As macros não pedem privilégio. Na conexão local, o `pvesh` roda como root ou por uma regra de `sudo` sem senha.

**Recusas e limites.** Um campo que o `resource` não aceita, mais de um nível ou `log` sem `node` nem `guest` devolve `2`. Um nó não tem aliases nem conjuntos. Nome, nó ou máquina inexistente devolve `6`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`.

**Exemplos.**

- **Ver o estado do datacenter:** `proxmox_firewall { "resource": "summary" }` diz se o firewall está ligado e se a gerência está coberta.
- **Ver as regras de uma máquina:** `proxmox_firewall { "resource": "rules", "guest": 100 }` traz as regras na ordem e o `digest`.
- **Ver um grupo:** `proxmox_firewall { "resource": "groups", "name": "web" }` traz as regras do grupo e onde ele é usado.
- **Ver um conjunto de IP:** `proxmox_firewall { "resource": "ipsets", "name": "gerencia", "connection": "casa" }` traz os endereços.
- **Ler o log de um nó:** `proxmox_firewall { "resource": "log", "node": "pve1", "lines": 100 }` traz as últimas 100 linhas.

### Tool `proxmox_firewall_action`

**Finalidade.** Cria, altera, move ou remove regras, muda grupos de segurança, aliases e conjuntos de IP, e liga ou desliga um firewall.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `resource`: `rule`, `group`, `alias`, `ipset`, `ipset_entry` ou `options`; obrigatório: sim; padrão: nenhum. O que mudar: `group` é um grupo de segurança, e `ipset_entry`, um endereço num conjunto de IP.
- `action`: `add`, `create`, `set`, `move`, `remove` ou `delete`; obrigatório: sim; padrão: nenhum. `rule` aceita `add`, `set`, `move` e `remove`; `group` e `alias`, `create`, `set` e `remove`; `ipset`, `create` e `remove`; `ipset_entry`, `add` e `delete`; `options`, `set`.
- `node`: string; obrigatório: não; padrão: nenhum. Em `rule` e `options`: o firewall deste nó, no lugar do datacenter.
- `guest`: integer; obrigatório: não; padrão: nenhum. Em tudo, menos em `group`: o firewall da máquina com este número.
- `group`: string; obrigatório: não; padrão: nenhum. Em `group`, o nome dele; em `rule`, muda as regras deste grupo.
- `pos`: inteiro de 0 a 999999; obrigatório: não; padrão: nenhum. Só em `rule`: a posição da regra, como em `proxmox_firewall`. Em `add`, onde a nova entra; sem ele, em primeiro.
- `to`: inteiro de 0 a 999999; obrigatório: não; padrão: nenhum. Só no `move` de `rule`: a posição final.
- `expect`: string; obrigatório: não; padrão: nenhum. Só em `set`, `move` e `remove` de `rule`: o `digest` da lista, do plano ou de `proxmox_firewall`. Envie sempre: a mudança é recusada se a lista já é outra.
- `direction`: `in` ou `out`; obrigatório: não; padrão: nenhum. Só em `rule`: o que entra ou o que sai.
- `rule_action`: `ACCEPT`, `DROP` ou `REJECT`; obrigatório: não; padrão: nenhum. Só em `rule`: o que fazer com o tráfego.
- `use_group`: string; obrigatório: não; padrão: nenhum. Só em `rule`: usa as regras deste grupo, no lugar de `direction` e `rule_action`.
- `macro`: string; obrigatório: não; padrão: nenhum. Só em `rule`: serviço que o Proxmox conhece, como `SSH`. Em `set`, um texto vazio tira o campo, como nos seguintes.
- `proto`: string; obrigatório: não; padrão: nenhum. Só em `rule`: protocolo, como `tcp` ou `udp`.
- `source`: string; obrigatório: não; padrão: nenhum. Só em `rule`: de onde vem, por endereço, rede, intervalo, lista, `+nome` de um conjunto ou nome de um alias. Sem ele, qualquer origem.
- `dest`: string; obrigatório: não; padrão: nenhum. Só em `rule`: para onde vai, nas mesmas formas.
- `sport`: string; obrigatório: não; padrão: nenhum. Só em `rule`: porta de origem.
- `dport`: string; obrigatório: não; padrão: nenhum. Só em `rule`: porta de destino, intervalo `8000:8100` ou lista. Pede `proto`.
- `iface`: string; obrigatório: não; padrão: nenhum. Só em `rule`: interface do nó ou placa da máquina, como `net0`. Não vale nas regras de um grupo.
- `log`: `emerg`, `alert`, `crit`, `err`, `warning`, `notice`, `info`, `debug`, `nolog` ou vazio; obrigatório: não; padrão: nenhum. Só em `rule`: nível de log.
- `comment`: string; obrigatório: não; padrão: nenhum. Em tudo, menos em `options`: comentário; em `set`, vazio tira.
- `enabled`: boolean; obrigatório: não; padrão: nenhum. Em `rule` e `options`: se fica ligado; uma regra nova nasce ligada.
- `name`: string; obrigatório: não; padrão: nenhum. Em `alias`, `ipset` e `ipset_entry`: nome do alias ou do conjunto.
- `cidr`: string; obrigatório: não; padrão: nenhum. Em `alias`, o endereço ou a rede; em `ipset_entry`, também o nome de um alias.
- `rename`: string; obrigatório: não; padrão: nenhum. Só no `set` de `group`: o nome novo. As regras que o usam acompanham.
- `nomatch`: boolean; obrigatório: não; padrão: nenhum. Só no `add` de `ipset_entry`: deixa este endereço de fora, dentro de uma rede maior do conjunto.
- `force`: boolean; obrigatório: não; padrão: nenhum. Só no `remove` de `ipset`: remove também as entradas.
- `policy_in`: `ACCEPT`, `DROP` ou `REJECT`; obrigatório: não; padrão: nenhum. Só em `options`, menos num nó: o que fazer com o que entra e nenhuma regra decide.
- `policy_out`: `ACCEPT`, `DROP` ou `REJECT`; obrigatório: não; padrão: nenhum. Só em `options`, menos num nó: o mesmo para o que sai.
- `dhcp`: boolean; obrigatório: não; padrão: nenhum. Só em `options` com `guest`: deixa a máquina receber endereço por DHCP.
- `ipfilter`: boolean; obrigatório: não; padrão: nenhum. Só em `options` com `guest`: só deixa a máquina usar os próprios endereços.
- `macfilter`: boolean; obrigatório: não; padrão: nenhum. Só em `options` com `guest`: só deixa a máquina usar o próprio MAC.
- `ndp`: boolean; obrigatório: não; padrão: nenhum. Só em `options` com `guest`: deixa a máquina achar os vizinhos por IPv6.
- `radv`: boolean; obrigatório: não; padrão: nenhum. Só em `options` com `guest`: deixa a máquina se anunciar como roteador IPv6.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. O usuário leu o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** No plano, envelope com `data.dryRun`, `data.plan` e `data.steps`. Na execução, `data.plan`, `data.changed` e `data.log`. Nas regras, `data.plan.digest` é o que vai em `expect`. `needsAllowLockout: true` no plano diz que a mudança pode fechar a porta 8006.

**Efeitos e permissões.** Com `dry_run: true`, só lê. A execução muda o Proxmox na hora, sem criar tarefa, e grava o log em `~/.setupvibe/logs/`. O token precisa de `Sys.Modify` em `/`, para o datacenter, os grupos, os aliases e os conjuntos; de `Sys.Modify` em `/nodes/<node>`, para um nó; ou de `VM.Config.Network` em `/vms/<vmid>`, para uma máquina, e dos privilégios de leitura. Na conexão local, o `pvesh` roda como root ou por uma regra de `sudo` sem senha.

**Recusas e limites.** Sem `confirm: true` quando `dry_run: false`, recusa com `exitCode: 2`. Também devolvem `2`: campo de outra ação, campo obrigatório que falta, `set` sem mudança, lista diferente de `expect`, porta sem protocolo, política num nó, e grupo, alias ou conjunto em uso. A tool mostra o plano de uma mudança com `needsAllowLockout`, mas nunca a executa: um agente que fecha a porta não consegue abri-la de volta. Crie antes a regra que aceita a 8006, ou deixe a mudança com uma pessoa, no CLI, na TUI ou na web. Regra, nome, nó ou máquina inexistente devolve `6`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`.

**Exemplos.**

- **Ver o plano de uma regra:** `proxmox_firewall_action { "resource": "rule", "action": "add", "direction": "in", "rule_action": "ACCEPT", "proto": "tcp", "dport": "443", "guest": 100 }` mostra a regra, sem criar.
- **Usar um grupo numa máquina:** `proxmox_firewall_action { "resource": "rule", "action": "add", "use_group": "web", "guest": 100, "dry_run": false, "confirm": true }` põe as regras do grupo na máquina 100.
- **Desligar uma regra:** `proxmox_firewall_action { "resource": "rule", "action": "set", "pos": 2, "enabled": false, "expect": "<digest>", "dry_run": false, "confirm": true }` só segue se a lista ainda é a mesma.
- **Pôr uma rede num conjunto:** `proxmox_firewall_action { "resource": "ipset_entry", "action": "add", "name": "gerencia", "cidr": "10.0.0.0/24", "dry_run": false, "confirm": true }` vale na hora nas regras que usam o conjunto.
- **Conferir antes de ligar:** `proxmox_firewall_action { "resource": "options", "action": "set", "enabled": true }` diz se a gerência está coberta.

### Tool `proxmox_cluster`

**Finalidade.** Lê o cluster do Proxmox: quórum, votos e nós, opções do datacenter, dados para outro nó entrar e a alta disponibilidade, com as máquinas e os grupos.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `resource`: `status`, `options`, `join_info`, `ha_status`, `ha_resources` ou `ha_groups`; obrigatório: sim; padrão: nenhum. O que ler: `status` traz o quórum, os votos e os nós; `options`, as opções do datacenter; `join_info`, o que outro nó precisa para entrar.
- `name`: inteiro a partir de 100 ou string; obrigatório: não; padrão: nenhum. Só em `ha_resources`, com o número da máquina, e em `ha_groups`, com o nome do grupo: lê um só.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.connection` e o que foi pedido: `cluster`, `options` com `other` e `complete`, `join`, `ha`, `resources` ou `groups` com `supported`. Com `name`, `data.resource` ou `data.group`. `quorate: false` diz que o Proxmox recusa mudanças. Em `ha_resources`, `state` é o estado pedido e `status`, o atual.

**Efeitos e permissões.** Só leitura. O token precisa de `Sys.Audit` em `/`, e de `VM.Audit` em `/vms` para ver o nome das máquinas. Sem `Sys.Audit`, `options` volta com `complete: false` e só uma parte das opções. Na conexão local, o `pvesh` roda como root ou por uma regra de `sudo` sem senha.

**Recusas e limites.** `name` fora de `ha_resources` e `ha_groups`, ou no formato errado, devolve `2`. `join_info` num servidor sem cluster, máquina fora da alta disponibilidade ou grupo inexistente devolve `6`. No Proxmox VE 9, `ha_groups` traz `supported: false`. Nenhuma senha passa por esta tool. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`.

**Exemplos.**

- **Ver o quórum:** `proxmox_cluster { "resource": "status" }` traz os votos e o estado de cada nó.
- **Ver as opções do datacenter:** `proxmox_cluster { "resource": "options", "connection": "casa" }` traz os valores e os padrões.
- **Ver os dados de entrada:** `proxmox_cluster { "resource": "join_info" }` traz o endereço e a impressão digital que o `pvecm add` usa.
- **Acompanhar uma máquina:** `proxmox_cluster { "resource": "ha_resources", "name": 100 }` traz o estado e o nó da VM 100.
- **Ver os grupos:** `proxmox_cluster { "resource": "ha_groups" }` traz os nós, as prioridades e quem usa cada grupo.

### Tool `proxmox_cluster_action`

**Finalidade.** Muda as opções do datacenter, põe, altera, move ou tira máquinas da alta disponibilidade e cuida dos grupos de nós.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `resource`: `options`, `ha_resource` ou `ha_group`; obrigatório: sim; padrão: nenhum. O que mudar: as opções do datacenter, uma máquina da alta disponibilidade ou um grupo de nós.
- `action`: `set`, `add`, `create`, `remove`, `migrate` ou `relocate`; obrigatório: sim; padrão: nenhum. `options` aceita `set`; `ha_resource`, `add`, `set`, `remove`, `migrate` e `relocate`; `ha_group`, `create`, `set` e `remove`.
- `keyboard`: string; obrigatório: não; padrão: nenhum. Só em `options`: teclado do console das VMs, como `pt-br`. Um texto vazio volta ao padrão, como nos seguintes.
- `language`: string; obrigatório: não; padrão: nenhum. Só em `options`: idioma da interface web do Proxmox, como `pt_BR`.
- `console`: `html5`, `vv`, `xtermjs` ou vazio; obrigatório: não; padrão: nenhum. Só em `options`: console que a interface do Proxmox abre.
- `migration_type`: `secure`, `insecure` ou vazio; obrigatório: não; padrão: nenhum. Só em `options`: como a máquina passa de um nó ao outro; `insecure` vai sem criptografia.
- `migration_network`: string; obrigatório: não; padrão: nenhum. Só em `options`: rede das migrações, como `10.10.0.0/24`.
- `bwlimit`: string; obrigatório: não; padrão: nenhum. Só em `options`: limites em KiB/s, como `migration=102400,restore=51200`. Eles substituem os atuais.
- `mac_prefix`: string; obrigatório: não; padrão: nenhum. Só em `options`: começo do MAC das placas novas, como `BC:24:11`.
- `email_from`: string; obrigatório: não; padrão: nenhum. Só em `options`: endereço de origem dos avisos.
- `http_proxy`: string; obrigatório: não; padrão: nenhum. Só em `options`: proxy dos downloads, `http://host:porta`, sem usuário nem senha.
- `ha_shutdown_policy`: `conditional`, `failover`, `freeze`, `migrate` ou vazio; obrigatório: não; padrão: nenhum. Só em `options`: o que a alta disponibilidade faz quando um nó é desligado.
- `description`: string; obrigatório: não; padrão: nenhum. Só em `options`: notas do datacenter, que substituem as atuais.
- `max_workers`: inteiro de 1 a 9999 ou vazio; obrigatório: não; padrão: nenhum. Só em `options`: quantas máquinas um nó liga, desliga ou move ao mesmo tempo.
- `vmid`: integer; obrigatório: não; padrão: nenhum. Só em `ha_resource`, e obrigatório nele: número da VM ou do container.
- `group`: string; obrigatório: não; padrão: nenhum. Em `ha_group`, o nome dele; no `add` e no `set` de `ha_resource`, o grupo em que a máquina roda. No `set`, vazio tira do grupo.
- `state`: `started`, `stopped`, `disabled` ou `ignored`; obrigatório: não; padrão: nenhum. Só no `add` e no `set` de `ha_resource`: o estado pedido. `stopped` e `disabled` desligam a máquina. Uma máquina nova fica com `started`.
- `max_restart`: inteiro de 0 a 999999; obrigatório: não; padrão: nenhum. Só no `add` e no `set` de `ha_resource`: tentativas no mesmo nó. Uma máquina nova fica com 1.
- `max_relocate`: inteiro de 0 a 999999; obrigatório: não; padrão: nenhum. Só no `add` e no `set` de `ha_resource`: tentativas em outros nós. Uma máquina nova fica com 1.
- `comment`: string; obrigatório: não; padrão: nenhum. Em `ha_resource` e `ha_group`: comentário; no `set`, vazio tira.
- `target`: string; obrigatório: não; padrão: nenhum. Só em `migrate` e `relocate`, e obrigatório neles: nó de destino.
- `nodes`: array de string; obrigatório: não; padrão: nenhum. Só em `ha_group`, e obrigatório no `create`: os nós, com prioridade opcional, como `pve1:2`. No `set`, substituem os atuais.
- `restricted`: boolean; obrigatório: não; padrão: nenhum. Só em `ha_group`: se as máquinas só rodam nos nós do grupo.
- `nofailback`: boolean; obrigatório: não; padrão: nenhum. Só em `ha_group`: se a máquina fica onde está quando o nó preferido volta.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. O usuário leu o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** No plano, envelope com `data.dryRun`, `data.plan` e `data.steps`. Na execução, `data.plan`, `data.changed` e `data.log`. Em `migrate` e `relocate`, também `data.comigrated`, com as máquinas que vão junto, e `data.blocking`.

**Efeitos e permissões.** Com `dry_run: true`, só lê. A execução muda o Proxmox sem criar tarefa e grava o log em `~/.setupvibe/logs/`. O token precisa de `Sys.Modify` em `/`, para as opções, ou de `Sys.Console` em `/`, para a alta disponibilidade, além de `Sys.Audit` em `/` e `VM.Audit` em `/vms`. `migrate` e `relocate` só entram na fila: acompanhe com `proxmox_cluster`. Na conexão local, o `pvesh` roda como root ou por uma regra de `sudo` sem senha.

**Recusas e limites.** Sem `confirm: true` quando `dry_run: false`, recusa com `exitCode: 2`. Também devolvem `2`: campo de outra ação, campo obrigatório que falta, `set` sem mudança, `http_proxy` com usuário e senha, grupo em uso, destino fora do grupo restrito e grupo num Proxmox VE 9. Criar um cluster, entrar em um e remover um nó ficam com uma pessoa, no nó, como root: a tool recusa e mostra o `pvecm create`, o `pvecm add` ou o `pvecm delnode`. Nenhuma senha passa por esta tool. Máquina, grupo ou nó inexistente devolve `6`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`.

**Exemplos.**

- **Ver o plano de vigiar uma máquina:** `proxmox_cluster_action { "resource": "ha_resource", "action": "add", "vmid": 100, "group": "principal" }` mostra os avisos, sem mudar nada.
- **Migrar uma máquina:** `proxmox_cluster_action { "resource": "ha_resource", "action": "migrate", "vmid": 100, "target": "pve2", "dry_run": false, "confirm": true }` põe a mudança na fila.
- **Sair do erro:** `proxmox_cluster_action { "resource": "ha_resource", "action": "set", "vmid": 100, "state": "disabled", "dry_run": false, "confirm": true }` é o primeiro passo antes de pedir `started` de novo.
- **Criar um grupo:** `proxmox_cluster_action { "resource": "ha_group", "action": "create", "group": "principal", "nodes": ["pve1:2", "pve2:1"], "dry_run": false, "confirm": true }` prefere o pve1.
- **Mudar a rede de migração:** `proxmox_cluster_action { "resource": "options", "action": "set", "migration_network": "10.10.0.0/24" }` mostra o valor atual e o novo.

### Tool `proxmox_files`

**Finalidade.** Lista as imagens dos armazenamentos, com as imagens de disco que viram modelo, os armazenamentos que recebem arquivos e os arquivos de cloud-init, com as VMs que usam cada um.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `resource`: `images`, `targets` ou `snippets`; obrigatório: sim; padrão: nenhum. O que ler: as imagens, os armazenamentos que recebem arquivos ou os arquivos de cloud-init.
- `kind`: `iso`, `template` ou `disk`; obrigatório: não; padrão: nenhum. Só em `images`: só as ISOs, só os templates de container ou só as imagens de disco.
- `storage`: string; obrigatório: não; padrão: nenhum. Só em `images` e `snippets`: só este armazenamento.
- `node`: string; obrigatório: não; padrão: nenhum. Só este nó.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.connection` e a lista. `images` traz `data.images`: `volume`, `name`, `kind`, `storage`, `node`, `sizeBytes` e `format`. `targets` traz `data.targets`: `node`, `storage`, `type`, `contents`, `folderBased`, `active`, `availableBytes` e `totalBytes`, com `data.offlineNodes` e `data.nodesNotRead`. `snippets` traz `data.snippets`: `volume`, `name`, `storage`, `node`, `sizeBytes` e `usedBy`, com `data.offlineNodes` e `data.unchecked`.

**Efeitos e permissões.** Só leitura. O token precisa de `Datastore.Audit` e `Sys.Audit`. Para ver os arquivos de cloud-init, precisa também de `Datastore.Allocate` no armazenamento, e sem ele a lista vem vazia, sem erro. Para saber quem usa cada um, usa `VM.Audit`. Na conexão local, o `pvesh` roda como root ou por uma regra de `sudo` sem senha.

**Recusas e limites.** Campo que o `resource` não aceita e armazenamento que não aceita o tipo pedido devolvem `2`. Nó ou armazenamento inexistente devolve `6`; nó offline ou armazenamento inativo, `5`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`. Só um armazenamento com `folderBased` em `true` recebe um arquivo da máquina do SetupVibe. O conteúdo de um arquivo de cloud-init não é lido por aqui, porque pode ter senhas: uma pessoa o vê com `proxmox snippet show`.

**Exemplos.**

- **Ver onde cabe um arquivo:** `proxmox_files { "resource": "targets", "node": "pve1" }` traz o espaço livre e o que cada armazenamento aceita.
- **Achar uma imagem de disco:** `proxmox_files { "resource": "images", "kind": "disk" }` traz as imagens que viram modelo.
- **Ver todas as imagens de um armazenamento:** `proxmox_files { "resource": "images", "storage": "local" }` traz ISOs, templates e discos de `local`.
- **Ver os arquivos de cloud-init:** `proxmox_files { "resource": "snippets" }` traz cada arquivo e as VMs que o usam.
- **Escolher o servidor:** `proxmox_files { "connection": "casa", "resource": "snippets", "node": "pve1" }` lê o `pve1` de `casa`.

### Tool `proxmox_files_action`

**Finalidade.** Envia, baixa ou apaga uma imagem, cria um modelo de VM a partir de uma imagem de disco, grava ou apaga um arquivo de cloud-init e escolhe os arquivos próprios de uma VM.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `resource`: `image`, `template`, `snippet` ou `cloudinit`; obrigatório: sim; padrão: nenhum. O que mudar: uma imagem, um modelo, um arquivo de cloud-init ou os arquivos que uma VM usa.
- `action`: `upload`, `download`, `create`, `write`, `remove` ou `set`; obrigatório: sim; padrão: nenhum. `image` aceita `upload`, `download` e `remove`; `template`, `create`; `snippet`, `write` e `remove`; `cloudinit`, `set`.
- `path`: string; obrigatório: não; padrão: nenhum. Só em `upload` e `write`, e obrigatório neles: caminho inteiro do arquivo na máquina em que o SetupVibe roda. O conteúdo nunca é enviado aqui.
- `url`: string; obrigatório: não; padrão: nenhum. Só em `download`, e obrigatório nele: endereço `http://` ou `https://`, sem usuário nem senha.
- `volume`: string; obrigatório: não; padrão: nenhum. Só em `create` e `remove`, e obrigatório neles: o volume da imagem ou do arquivo, como aparece em `proxmox_files`.
- `name`: string; obrigatório: não; padrão: nenhum. Em `create`, que precisa dele, nome do modelo. Em `write`, que precisa dele, nome do arquivo, terminado em `.yaml`, `.yml` ou `.json`.
- `node`: string; obrigatório: não; padrão: nenhum. Nó do armazenamento. Obrigatório em `upload` e `download`; em `create` e `remove`, só quando mais de um nó tem o volume.
- `storage`: string; obrigatório: não; padrão: nenhum. Obrigatório em `upload`, `download` e `write`, como armazenamento que recebe o arquivo, e em `create`, como o do disco do modelo.
- `filename`: string; obrigatório: não; padrão: nenhum. Só em `upload` e `download`: nome no armazenamento, com a extensão; sem ele, vale o do caminho ou do endereço.
- `kind`: `iso`, `template` ou `disk`; obrigatório: não; padrão: nenhum. Só em `upload` e `download`: tipo da imagem; sem ele, vale o da extensão. Um `.img` é ISO, a não ser que você envie `disk`.
- `checksum`: string; obrigatório: não; padrão: nenhum. Só em `upload` e `download`: soma que o arquivo precisa ter, junto com `checksum_algorithm`.
- `checksum_algorithm`: `md5`, `sha1`, `sha224`, `sha256`, `sha384` ou `sha512`; obrigatório: não; padrão: nenhum. Só em `upload` e `download`: algoritmo da soma.
- `timeout`: integer; obrigatório: não; padrão: nenhum. Só em `upload`, `download` e `create`: segundos de espera pelo Proxmox, de 1 a 99999. Sem ele, valem 1800 no envio e no download e 600 no modelo.
- `vmid`: integer; obrigatório: não; padrão: nenhum. Em `set`, que precisa dele, número da VM. Em `create`, ID do modelo; sem ele, vale o próximo livre.
- `memory`: integer; obrigatório: não; padrão: nenhum. Só em `create`: memória em MiB; sem ele, 2048.
- `cores`: integer; obrigatório: não; padrão: nenhum. Só em `create`: núcleos de CPU; sem ele, 2.
- `bridge`: string; obrigatório: não; padrão: nenhum. Só em `create`: bridge da placa de rede; sem ele, `vmbr0`.
- `disk_size`: integer; obrigatório: não; padrão: nenhum. Só em `create`: tamanho do disco em GiB, que só aumenta; sem ele, vale o da imagem.
- `no_agent`: boolean; obrigatório: não; padrão: nenhum. Só em `create`: deixa o agente do QEMU desligado.
- `no_template`: boolean; obrigatório: não; padrão: nenhum. Só em `create`: deixa como VM comum, sem converter em modelo.
- `custom_user`: string; obrigatório: não; padrão: nenhum. Só em `set`: arquivo com a parte `user`, como `local:snippets/base-user.yaml`. Troca o usuário, a senha e as chaves. Um texto vazio tira o arquivo, como nos seguintes.
- `custom_network`: string; obrigatório: não; padrão: nenhum. Só em `set`: arquivo com a parte `network`. Troca os endereços e o DNS.
- `custom_meta`: string; obrigatório: não; padrão: nenhum. Só em `set`: arquivo com a parte `meta`, a identificação da máquina.
- `custom_vendor`: string; obrigatório: não; padrão: nenhum. Só em `set`: arquivo com a parte `vendor`, que soma ao que os outros configuram.
- `no_regenerate`: boolean; obrigatório: não; padrão: nenhum. Só em `set`: grava sem refazer a imagem de cloud-init.
- `confirm_name`: string; obrigatório: não; padrão: nenhum. Só no `remove` de `image`: o volume de novo, digitado pela pessoa.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** No plano, envelope com `data.dryRun`, `data.plan` e `data.steps`. Na execução, `data.plan`, `data.changed` e `data.log`, com `data.volume` nas imagens e nos arquivos e `data.upid` e `data.exitStatus` quando houve tarefa. `create` traz `data.vmid`, `data.template`, `data.steps`, com o estado de cada etapa, e `data.failure`, com o que rodar para terminar ou apagar quando uma etapa falha. `set` traz `data.regenerated` e `data.cloudInit`. O plano de `write` tem o tamanho e o caminho, nunca o conteúdo.

**Efeitos e permissões.** Com `dry_run: true`, só lê. A execução muda o Proxmox e grava o log em `~/.setupvibe/logs/`. No armazenamento, o token precisa de `Datastore.AllocateTemplate` para enviar e baixar, com `Sys.AccessNetwork` no nó para baixar, e de `Datastore.Allocate` para apagar. `create` pede `VM.Allocate`, `VM.Config.*`, `Datastore.AllocateSpace` e `SDN.Use`. `set` pede `VM.Config.Cloudinit` e `Datastore.AllocateSpace`. `write` só funciona numa conexão local, no próprio nó, como root ou por uma regra de `sudo` sem senha.

**Recusas e limites.** Sem `confirm: true` quando `dry_run: false`, recusa com `exitCode: 2`. Também devolvem `2`: ação que o `resource` não aceita, campo de outra ação, campo obrigatório que falta, `path` que não é um caminho inteiro, `set` sem nenhum arquivo, `write` por token e o `remove` de uma imagem sem `confirm_name` igual ao volume. A tool não substitui um arquivo que existe, não apaga um arquivo de cloud-init em uso e não revela senhas: a recusa manda uma pessoa usar o CLI, a TUI ou a web. Não há campo para o conteúdo, então não peça à pessoa que o cole na conversa. Uma falha no meio de `create` deixa a VM criada e devolve `5`: não repita, siga `data.failure`. Volume, nó, armazenamento ou VM inexistente devolve `6`; nó offline, armazenamento inativo, tarefa com erro ou tempo esgotado, `5`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`.

**Exemplos.**

- **Ver o plano de um envio:** `proxmox_files_action { "resource": "image", "action": "upload", "path": "/home/ana/debian-13.iso", "node": "pve1", "storage": "local" }` confere o espaço livre e se o arquivo existe.
- **Baixar uma imagem de nuvem:** `proxmox_files_action { "resource": "image", "action": "download", "url": "https://cloud.debian.org/images/cloud/trixie/latest/debian-13-genericcloud-amd64.qcow2", "node": "pve1", "storage": "local", "dry_run": false, "confirm": true }` guarda a imagem em `local`.
- **Criar o modelo:** `proxmox_files_action { "resource": "template", "action": "create", "volume": "local:import/debian-13-genericcloud-amd64.qcow2", "name": "debian-13", "storage": "local-lvm", "vmid": 9000, "disk_size": 20, "dry_run": false, "confirm": true }` cria o modelo `9000`.
- **Gravar um arquivo de cloud-init:** `proxmox_files_action { "resource": "snippet", "action": "write", "name": "base-user.yaml", "path": "/root/base-user.yaml", "storage": "local", "dry_run": false, "confirm": true }` copia o arquivo na conexão local.
- **Usar o arquivo numa VM:** `proxmox_files_action { "resource": "cloudinit", "action": "set", "vmid": 110, "custom_user": "local:snippets/base-user.yaml" }` mostra o plano, com o aviso de que o usuário e as chaves são trocados.

### Tool `proxmox_disks`

**Finalidade.** Lê os discos físicos dos nós, um disco com o SMART, os pools sobre eles ou um pool.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `resource`: `disks`, `disk`, `pools` ou `pool`; obrigatório: sim; padrão: nenhum. O que ler: os discos, um disco com o SMART, os pools ou um pool.
- `node`: string; obrigatório: não; padrão: nenhum. Só este nó. Em `disk`, necessário quando a conexão tem mais de um, porque o mesmo caminho é outro disco em cada nó. Em `pool`, quando mais de um nó tem o nome.
- `unused`: boolean; obrigatório: não; padrão: nenhum. Só em `disks`: só os discos sem nenhum uso, que um pool novo aceita.
- `disk`: string; obrigatório: não; padrão: nenhum. Só em `disk`, e obrigatório nele: caminho do disco inteiro, como `/dev/sdb`.
- `kind`: `lvm`, `lvmthin`, `zfs` ou `directory`; obrigatório: não; padrão: nenhum. Só em `pools` e `pool`: tipo do pool.
- `name`: string; obrigatório: não; padrão: nenhum. Só em `pool`, e obrigatório nele: nome do pool.
- `volume_group`: string; obrigatório: não; padrão: nenhum. Só em `pool`: grupo de volumes de um pool LVM-thin, necessário quando dois grupos têm um com o nome.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.connection` e o que foi lido. `disks` traz `data.disks`, `data.offlineNodes`, `data.nodesNotRead` e `data.healthNotRead`, os nós em que o SMART demorou. Em cada disco, `unused: true` diz que um pool novo o aceita, `system: true`, que ele é do sistema, `wearoutUsedPercent`, a vida já gasta, e `attention`, o que está errado. `disk` traz `data.disk`, com `smart`. `pools` traz `data.pools` e `data.notes`. `pool` traz `data.pool`, com `zfs` num pool ZFS, e `data.notes`.

**Efeitos e permissões.** Só leitura. O token precisa de `Sys.Audit` em `/`. Para ver os armazenamentos sobre cada pool, usa `Datastore.Audit` em `/storage`. Na conexão local, o `pvesh` roda como root ou por uma regra de `sudo` sem senha.

**Recusas e limites.** Campo que o `resource` não aceita, campo obrigatório que falta, partição no lugar do disco e nome de pool repetido devolvem `2`. Disco, pool ou nó inexistente devolve `6`; nó offline, `5`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`. O caminho `/dev/sdX` pode ser de outro disco depois de um reinício: identifique cada um pelo número de série.

**Exemplos.**

- **Ver os discos livres:** `proxmox_disks { "resource": "disks", "node": "pve1", "unused": true }` traz os que um pool novo aceita.
- **Conferir a saúde de um disco:** `proxmox_disks { "resource": "disk", "disk": "/dev/sdb", "node": "pve1" }` traz as partições e o SMART.
- **Ver os pools:** `proxmox_disks { "resource": "pools" }` traz os pools de todos os nós e os armazenamentos sobre cada um.
- **Ver o estado de um ZFS:** `proxmox_disks { "resource": "pool", "name": "tank", "kind": "zfs" }` traz o estado e os erros de cada disco.
- **Escolher o servidor:** `proxmox_disks { "connection": "casa", "resource": "disks" }` lê os discos de `casa`.

### Tool `proxmox_disks_action`

**Finalidade.** Grava uma tabela GPT num disco sem uso ou cria um grupo LVM, um pool LVM-thin, um pool ZFS ou um diretório em discos sem uso.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `resource`: `disk` ou `pool`; obrigatório: sim; padrão: nenhum. O que preparar: um disco ou um pool sobre discos.
- `action`: `init` ou `create`; obrigatório: sim; padrão: nenhum. `disk` aceita `init`, e `pool`, `create`.
- `node`: string; obrigatório: não; padrão: nenhum. Nó do disco. Necessário quando a conexão tem mais de um.
- `disk`: string; obrigatório: não; padrão: nenhum. Só em `init`, e obrigatório nele: caminho do disco inteiro, como aparece em `proxmox_disks`.
- `name`: string; obrigatório: não; padrão: nenhum. Só em `create`, e obrigatório nele: nome do pool e do armazenamento dele. Começa com letra.
- `kind`: `lvm`, `lvmthin`, `zfs` ou `directory`; obrigatório: não; padrão: nenhum. Só em `create`, e obrigatório nele: tipo do pool.
- `device`: array; obrigatório: não; padrão: nenhum. Só em `create`, e obrigatório nele: caminhos de discos inteiros sem uso. Só `zfs` aceita mais de um.
- `no_storage`: boolean; obrigatório: não; padrão: nenhum. Só em `create`: não registra um armazenamento do Proxmox sobre o pool.
- `raid`: `single`, `mirror`, `raid10`, `raidz`, `raidz2` ou `raidz3`; obrigatório: não; padrão: nenhum. Só em `create` com `zfs`: como ele usa os discos. Com um disco, vale `single`; com dois ou mais, é preciso escolher.
- `ashift`: integer; obrigatório: não; padrão: nenhum. Só em `create` com `zfs`: tamanho do setor, em potência de 2, de 9 a 16; sem ele, 12.
- `compression`: `on`, `off`, `lz4`, `zstd`, `gzip`, `lzjb` ou `zle`; obrigatório: não; padrão: nenhum. Só em `create` com `zfs`: compressão; sem ele, `on`.
- `filesystem`: `ext4` ou `xfs`; obrigatório: não; padrão: nenhum. Só em `create` com `directory`: sistema de arquivos; sem ele, `ext4`.
- `expect_serial`: string ou array; obrigatório: não; padrão: nenhum. O `expectSerial` do plano que a pessoa revisou: o número de série do disco ou, em `create`, a lista na ordem de `device`. Deixe de fora só quando o plano traz `null`.
- `timeout`: integer; obrigatório: não; padrão: nenhum. Segundos de espera pela tarefa do Proxmox, de 1 a 99999; sem ele, 600.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** No plano, envelope com `data.dryRun`, `data.plan` e `data.steps`. O plano traz o disco ou os discos, com modelo, série e tamanho, e `expectSerial`. Em `create`, traz também `estimatedBytes`, a capacidade útil estimada de um ZFS, e `mountPoint`, num diretório. Na execução, `data.plan`, `data.changed`, `data.upid`, `data.exitStatus` e `data.log`.

**Efeitos e permissões.** Com `dry_run: true`, só lê. A execução formata os discos escolhidos e grava o log em `~/.setupvibe/logs/`. O token precisa de `Sys.Modify` em `/` e, para registrar o armazenamento, de `Datastore.Allocate` em `/storage`. Com `VM.Audit` em `/vms`, confere se um disco foi entregue inteiro a uma máquina.

**Recusas e limites.** Sem `confirm: true` quando `dry_run: false`, recusa com `exitCode: 2`. Também devolvem `2`: disco do sistema ou em uso, nome inválido ou já usado, discos a menos para o nível, campo da outra ação, campo obrigatório que falta e número de série diferente do esperado. A tool não limpa um disco, não remove um pool e não aceita `confirm_name`, `cleanup_disks`, `cleanup_config` nem `force`: a recusa manda uma pessoa usar o CLI, a TUI ou a web, porque os dados não voltam. Mostre à pessoa o modelo, a série e o tamanho de cada disco, não só o caminho. Disco ou nó inexistente devolve `6`; nó offline, tarefa com erro ou tempo esgotado, `5`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`.

**Exemplos.**

- **Ver o plano de um espelho:** `proxmox_disks_action { "resource": "pool", "action": "create", "name": "tank", "kind": "zfs", "device": ["/dev/sdb", "/dev/sdc"], "raid": "mirror", "node": "pve1" }` traz os discos, a capacidade e `expectSerial`.
- **Criar o espelho:** `proxmox_disks_action { "resource": "pool", "action": "create", "name": "tank", "kind": "zfs", "device": ["/dev/sdb", "/dev/sdc"], "raid": "mirror", "node": "pve1", "expect_serial": ["WD-WCC7K1111111", "WD-WCC7K2222222"], "dry_run": false, "confirm": true }` só cria se as séries forem as do plano.
- **Planejar um diretório para backups:** `proxmox_disks_action { "resource": "pool", "action": "create", "name": "backups", "kind": "directory", "device": ["/dev/nvme0n1"], "filesystem": "xfs", "node": "pve1" }` mostra o caminho em que ele será montado.
- **Planejar uma GPT:** `proxmox_disks_action { "resource": "disk", "action": "init", "disk": "/dev/sdb", "node": "pve1" }` mostra o disco. Um pool novo não precisa disso.
- **Planejar um grupo LVM sem armazenamento:** `proxmox_disks_action { "resource": "pool", "action": "create", "name": "vmdata", "kind": "lvm", "device": ["/dev/sdc"], "no_storage": true, "node": "pve1" }` cria só o grupo.

### Tool `proxmox_node`

**Finalidade.** Lê um nó: estado, serviços, atualizações, DNS, hora, certificados, registros do sistema e tarefas.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `resource`: `status`, `services`, `updates`, `changelog`, `plan`, `dns`, `time`, `certificates`, `log`, `tasks` ou `task`; obrigatório: sim; padrão: nenhum. O que ler. `changelog` são as notas de um pacote, e `plan`, o guia para uma pessoa instalar as atualizações.
- `node`: string; obrigatório: não; padrão: nenhum. Nome do nó. Necessário, menos em `task`, cujo `upid` já o traz.
- `package`: string; obrigatório: não; padrão: nenhum. Só em `changelog`, e obrigatório nele: nome de um pacote com atualização.
- `upid`: string; obrigatório: não; padrão: nenhum. Só em `task`, e obrigatório nele: identificador da tarefa, como em `tasks`.
- `lines`: integer; obrigatório: não; padrão: nenhum. Só em `log` e `task`: quantas das últimas linhas, de 1 a 5000; sem ele, 100.
- `since`: string; obrigatório: não; padrão: nenhum. Só em `log` e `tasks`: só o que é mais novo que isso, como `15m`, `2h` ou `1d`.
- `service`: string; obrigatório: não; padrão: nenhum. Só em `log`: só as linhas deste serviço. Sem `since`, procura nas últimas 5000 linhas do nó.
- `errors`: boolean; obrigatório: não; padrão: nenhum. Só em `tasks`: só as que falharam ou foram cortadas.
- `type`: string; obrigatório: não; padrão: nenhum. Só em `tasks`: só este tipo, como `vzdump` ou `qmstart`.
- `user`: string; obrigatório: não; padrão: nenhum. Só em `tasks`: só as dos usuários que têm este texto no nome.
- `limit`: integer; obrigatório: não; padrão: nenhum. Só em `tasks`: quantas, de 1 a 500; sem ele, 50.
- `vmid`: integer; obrigatório: não; padrão: nenhum. Só em `tasks`: só as desta VM ou deste container.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.connection` e o que foi lido. `status` traz `data.node`, em que `rebootPending: true` é um kernel à espera do reinício. `services` traz `data.services`, com `essential`. `updates` traz `data.updates` e `data.refreshedAt`. `changelog` traz `data.changelog`. `plan` traz `data.guide`, com o comando em `command`. `dns`, `time` e `certificates` trazem os campos de mesmo nome; um certificado em `expiring` tem menos de 30 dias. `log` traz `data.log`, com `lines`, `truncated` e `note`. `tasks` traz `data.tasks`, e `task`, `data.task`, com o registro em `log`.

**Efeitos e permissões.** Só leitura. O token precisa de `Sys.Audit` em `/nodes/<nó>`, de `Sys.Syslog` para `log` e de `Sys.Modify` para `changelog`. Em `plan`, usa `VM.Audit` em `/vms` para ver as máquinas ligadas. Na conexão local, o `pvesh` roda como root ou por uma regra de `sudo` sem senha.

**Recusas e limites.** Campo que o `resource` não aceita, campo obrigatório que falta e `node` diferente do nó do `upid` devolvem `2`. Nó ou pacote inexistente devolve `6`; nó offline, `5`. Os registros vêm como últimas linhas, com os segredos ocultos, nunca como fluxo: peça poucas linhas, com `since` e `service`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`.

**Exemplos.**

- **Ver o estado do nó:** `proxmox_node { "resource": "status", "node": "pve1" }` traz versão, uso, assinatura e reinício pendente.
- **Achar as tarefas que falharam:** `proxmox_node { "resource": "tasks", "node": "pve1", "errors": true, "limit": 20 }` traz o motivo em `status`.
- **Ler uma tarefa:** `proxmox_node { "resource": "task", "upid": "UPID:pve1:0001A2B3:0C0D0E0F:676E9A00:vzdump:100:root@pam:" }` traz as últimas linhas do registro dela.
- **Ler o registro de um serviço:** `proxmox_node { "resource": "log", "node": "pve1", "service": "postfix", "since": "1h", "lines": 50 }` traz até 50 linhas da última hora.
- **Ver como atualizar:** `proxmox_node { "resource": "plan", "node": "pve1" }` traz os pacotes, as máquinas ligadas e o comando para a pessoa rodar.

### Tool `proxmox_node_action`

**Finalidade.** Age sobre um serviço que não é essencial, lê de novo a lista de pacotes ou muda o DNS ou o fuso de um nó.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `resource`: `service`, `updates`, `dns` ou `time`; obrigatório: sim; padrão: nenhum. O que mudar: um serviço, a lista de pacotes, o DNS ou o fuso.
- `action`: `start`, `stop`, `restart`, `reload`, `refresh` ou `set`; obrigatório: sim; padrão: nenhum. `service` aceita as quatro primeiras; `updates`, `refresh`; `dns` e `time`, `set`.
- `node`: string; obrigatório: não; padrão: nenhum. Nome do nó. Necessário em todas as ações.
- `service`: string; obrigatório: não; padrão: nenhum. Só em `service`, e obrigatório nele: nome do serviço. Um essencial é recusado.
- `server`: array; obrigatório: não; padrão: nenhum. Só em `dns`: de um a três endereços, na ordem de uso. A lista troca a atual inteira.
- `search`: string; obrigatório: não; padrão: nenhum. Só em `dns`: domínio de busca, como `casa.lan`.
- `timezone`: string; obrigatório: não; padrão: nenhum. Só em `time`, e obrigatório nele: nome do fuso, como `America/Sao_Paulo` ou `UTC`.
- `timeout`: integer; obrigatório: não; padrão: nenhum. Só em `service` e `updates`: segundos de espera pela tarefa do Proxmox; sem ele, 120, e 600 em `updates`.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. `true` devolve o plano; `false` executa.
- `confirm`: boolean; obrigatório: não; padrão: `false`. A pessoa revisou o plano e confirmou; obrigatório com `dry_run: false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** No plano, envelope com `data.dryRun`, `data.plan` e `data.steps`. O plano de `dns` e de `time` traz o atual e o novo em `changes`, e o de um serviço, o estado dele. Na execução, `data.plan`, `data.changed` e, quando algo foi enviado, `data.log`. `service` e `updates` trazem também `data.upid` e `data.exitStatus`, e `updates`, `data.pending`, com quantos pacotes esperam.

**Efeitos e permissões.** Com `dry_run: true`, só lê. A execução muda o nó e grava o log em `~/.setupvibe/logs/`. `refresh` só lê os repositórios de novo e não instala nada. O fuso novo muda também a hora dos trabalhos agendados, como os backups. O token precisa de `Sys.Modify` e `Sys.Audit` em `/nodes/<nó>`.

**Recusas e limites.** Sem `confirm: true` quando `dry_run: false`, recusa com `exitCode: 2`. Também devolvem `2`: ação que o `resource` não aceita, campo de outro `resource`, campo obrigatório que falta, `dns` sem `server` nem `search`, endereço ou fuso inválido e `reload` num serviço parado. `pveproxy`, `pvedaemon`, `pve-cluster`, `corosync` e `sshd` são recusados em toda ação, também no plano. A tool não reinicia nem desliga um nó, não instala atualizações e não aceita `power`, `allow_essential`, `allow_quorum_loss` nem `confirm_name`: a recusa manda uma pessoa usar o CLI, a TUI ou a web. Nó ou serviço inexistente devolve `6`; nó offline, tarefa com erro ou tempo esgotado, `5`. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`.

**Exemplos.**

- **Ver o plano de um reinício de serviço:** `proxmox_node_action { "resource": "service", "action": "restart", "service": "postfix", "node": "pve1" }` mostra o estado atual e nada envia.
- **Reiniciar o serviço:** `proxmox_node_action { "resource": "service", "action": "restart", "service": "postfix", "node": "pve1", "dry_run": false, "confirm": true }` executa depois da aprovação.
- **Ler de novo a lista de pacotes:** `proxmox_node_action { "resource": "updates", "action": "refresh", "node": "pve1", "dry_run": false, "confirm": true }` devolve quantos pacotes esperam.
- **Planejar o DNS:** `proxmox_node_action { "resource": "dns", "action": "set", "node": "pve1", "server": ["1.1.1.1", "9.9.9.9"], "search": "casa.lan" }` mostra o atual e o novo.
- **Planejar o fuso:** `proxmox_node_action { "resource": "time", "action": "set", "node": "pve1", "timezone": "America/Sao_Paulo" }` avisa dos trabalhos agendados.

### Tool `proxmox_metrics`

**Finalidade.** Lê o histórico de uso que o Proxmox guarda: o de um nó, de uma máquina ou de um armazenamento, as máquinas que mais usaram e a previsão de quando cada armazenamento enche.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: nenhum. Nome da conexão; dispensável quando só há uma.
- `resource`: `node`, `guest`, `storage`, `top` ou `forecast`; obrigatório: sim; padrão: nenhum. O que ler: um nó, uma máquina, um armazenamento, os maiores consumidores ou a previsão.
- `node`: string; obrigatório: não; padrão: nenhum. Nome do nó. Obrigatório em `node`; em `storage`, necessário quando cada nó tem o seu com este nome; em `top` e `forecast`, só o que está neste nó.
- `vmid`: integer; obrigatório: não; padrão: nenhum. Só em `guest`, e obrigatório nele: número da VM ou do container.
- `storage`: string; obrigatório: não; padrão: nenhum. Só em `storage`, obrigatório nele, e em `forecast`: nome do armazenamento.
- `timeframe`: `hour`, `day`, `week`, `month` ou `year`; obrigatório: não; padrão: nenhum. Período; sem ele, `day`, e `month` em `forecast`.
- `cf`: `average` ou `max`; obrigatório: não; padrão: nenhum. Só em `node`, `guest` e `storage`: se cada ponto é a média ou o maior valor; sem ele, `average`.
- `metrics`: array; obrigatório: não; padrão: nenhum. Só em `node`, `guest` e `storage`: só estas métricas. `node` tem `cpu`, `iowait`, `load`, `memory`, `swap`, `rootfs`, `net-in` e `net-out`; `guest`, `cpu`, `memory`, `rootfs` (só container), `net-in`, `net-out`, `disk-read` e `disk-write`; `storage`, `usage`.
- `points`: integer; obrigatório: não; padrão: nenhum. Só em `node`, `guest` e `storage`: traz também a série, com até este número de pontos, de 1 a 120. Sem ele, só o resumo e a tendência.
- `metric`: `cpu`, `memory`, `network` ou `disk-io`; obrigatório: não; padrão: nenhum. Só em `top`: o que comparar; sem ele, `cpu`.
- `by`: `average` ou `max`; obrigatório: não; padrão: nenhum. Só em `top`: ordena pela média ou pelo maior ponto; sem ele, `average`.
- `limit`: integer; obrigatório: não; padrão: nenhum. Só em `top`: quantas máquinas, de 1 a 50; sem ele, 10.
- `threshold`: integer; obrigatório: não; padrão: nenhum. Só em `forecast`: porcentagem do tamanho que conta como cheio, de 1 a 100; sem ele, 100.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com `data.connection` e o que foi lido. `node`, `guest` e `storage` trazem `data.metrics`, com `target` e, em `series`, `metric`, `unit`, `total`, `summary`, `reason` e `trend` de cada métrica. Com `points`, vêm também `times`, `epochs`, `stepSeconds` e `values`, em que `null` é um trecho sem dado, nunca zero. `top` traz `data.top`, com `consumers`, e `forecast`, `data.forecast`, com `storages`. `ratio` vai de 0 a 1 sobre todos os núcleos do alvo, e rede e disco são bytes por segundo. `warnings` diz o que ficou de fora.

**Efeitos e permissões.** Só leitura. O token precisa de `Sys.Audit` em `/nodes/<nó>` para um nó, de `VM.Audit` em `/vms/<vmid>` para as máquinas e de `Datastore.Audit` em `/storage/<armazenamento>` para os armazenamentos. Na conexão local, o `pvesh` roda como root ou por uma regra de `sudo` sem senha.

**Recusas e limites.** Campo de outro `resource` ou campo obrigatório que falta devolve `2`. Também devolvem `2` uma métrica que o alvo não tem e um armazenamento que cada nó tem por conta própria, sem `node`. Alvo inexistente devolve `6`; nó offline, `5`. `top` lê até 200 máquinas e pode demorar numa conexão grande: escolha um `node`. `forecast` é uma linha reta sobre o histórico, uma estimativa que pode errar, e com menos de uma semana de dados vem `insufficient`, sem número. Conexão inexistente devolve `6`. Mais de uma conexão sem `connection` devolve `2`, com os nomes. Token recusado, TLS ou servidor sem resposta devolve `5`; falta de permissão, `7`; segredo ausente no cofre, `4`.

**Exemplos.**

- **Ver o dia de um nó:** `proxmox_metrics { "resource": "node", "node": "pve1" }` traz o resumo e a tendência de cada métrica.
- **Achar quem mais usou processador:** `proxmox_metrics { "resource": "top", "metric": "cpu", "timeframe": "week", "limit": 5 }` traz as cinco primeiras da semana.
- **Ver a semana de uma máquina:** `proxmox_metrics { "resource": "guest", "vmid": 100, "timeframe": "week", "metrics": ["cpu", "memory"], "points": 56 }` traz também a série.
- **Ver o espaço usado no mês:** `proxmox_metrics { "resource": "storage", "storage": "backups", "timeframe": "month" }` traz o uso com o total.
- **Prever quando enche:** `proxmox_metrics { "resource": "forecast", "storage": "backups", "threshold": 90 }` traz os dias até 90%, se ele cresce.

### Tool `proxmox_groups`

**Finalidade.** Lê os pools de recursos do Proxmox com membros e uso somado, as etiquetas em uso com as regras do datacenter e a seleção de máquinas que um grupo de critérios alcança (com o plano de qualquer ação em grupo, sem alterar nada).

**Entrada.**

- `connection`: string; obrigatório: não; padrão: única conexão cadastrada. Nome da conexão cadastrada.
- `resource`: `pools`, `pool`, `tags`, `tag` ou `selection`; obrigatório: sim; padrão: nenhum. O que ler.
- `pool`: string; obrigatório: sim em `pool`; padrão: nenhum. Em `pool`, o nome do pool de recursos; em `selection`, critério para filtrar só os guests desse pool.
- `tag`: string; obrigatório: sim em `tag`; padrão: nenhum. Só em `tag`: nome da etiqueta.
- `bulk_action`: `start`, `shutdown`, `stop`, `reboot` ou `suspend`; obrigatório: não; padrão: `start`. Só em `selection`: ação simulada no plano (sempre só leitura).
- `parallel`: integer de 1 a 8; obrigatório: não; padrão: `2`. Só em `selection`: limite de tarefas simultâneas exibido no plano.
- `tags`: array de strings; obrigatório: não; padrão: nenhum. Só em `selection`: etiquetas exigidas (interseção).
- `node`: string; obrigatório: não; padrão: nenhum. Só em `selection`: nome do nó.
- `type`: `vm` ou `lxc`; obrigatório: não; padrão: nenhum. Só em `selection`: restringe a VMs ou a containers.
- `vmids`: array de inteiros de 100 para cima; obrigatório: não; padrão: nenhum. Só em `selection`: lista de VMIDs; um VMID inexistente é recusado.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com o mesmo `data` dos commands: `pools` (`proxmox pool list`), `pool` (`proxmox pool show`), `tags` (`proxmox tag list`), `tag` (`proxmox tag show`) ou `selection` (`proxmox bulk plan`). Em `selection`, `plan.targets` traz cada máquina alcançada com `vmid`, `name`, `type`, `node` e `status`, e `plan.excluded` traz as que ficam de fora com o motivo (`template`, `already-in-state`, `locked`, `unsupported-type` ou `unreachable`). Modelos nunca entram. `warning` avisa quando o token pode não ver todas as máquinas.

**Efeitos e permissões.** Só leitura. Precisa de `Pool.Audit` em `/pool` para pools, `VM.Audit` em `/vms` para etiquetas e seleção e `Sys.Audit` em `/` para as regras do datacenter.

**Recusas e limites.** Campo de outro `resource`, campo obrigatório ausente ou `selection` sem nenhum critério devolve `2`. Pool, etiqueta ou VMID inexistente devolve `6`. Esta tool só lê; desligar, parar, reiniciar ou suspender um grupo, remover pool e agir sobre um nó inteiro não existem no MCP porque exigem confirmação digitada por uma pessoa na CLI, na TUI ou na web.

**Exemplos.**

- **Listar os pools:** `proxmox_groups { "resource": "pools" }` devolve os pools com comentário e contagens.
- **Ver os membros de um pool:** `proxmox_groups { "resource": "pool", "pool": "producao" }` traz VMs, containers, armazenamentos e uso somado.
- **Listar as etiquetas:** `proxmox_groups { "resource": "tags" }` traz as etiquetas em uso, cores e regras do datacenter.
- **Ver quem usa uma etiqueta:** `proxmox_groups { "resource": "tag", "tag": "web" }` lista as máquinas com `web`.
- **Simular uma seleção:** `proxmox_groups { "resource": "selection", "bulk_action": "shutdown", "tags": ["web"], "node": "pve1" }` mostra alvos e excluídas sem desligar nada.

### Tool `proxmox_groups_action`

**Finalidade.** Cria e edita o comentário de um pool, põe e tira membros de um pool, põe e tira etiquetas numa seleção de máquinas ou liga um grupo de máquinas. Devolve só o plano por padrão (`dry_run: true`) e exige `confirm: true` para executar.

**Entrada.**

- `connection`: string; obrigatório: não; padrão: única conexão cadastrada. Nome da conexão cadastrada.
- `resource`: `pool`, `tag` ou `group`; obrigatório: sim; padrão: nenhum. O que alterar.
- `action`: `create`, `set`, `add`, `drop`, `remove` ou `start`; obrigatório: sim; padrão: nenhum. Combinações aceitas: `pool` com `create`, `set`, `add` ou `drop`; `tag` com `add` ou `remove`; `group` com `start`.
- `pool`: string; obrigatório: sim em `pool`; padrão: nenhum. Em `pool`, o nome do pool; em `tag` e `group`, critério de seleção.
- `comment`: string (uma linha); obrigatório: sim em `pool set`; padrão: nenhum. Só em `pool create` e `pool set`: comentário do pool.
- `vmids`: array de inteiros de 100 para cima; obrigatório: não; padrão: nenhum. Em `pool add` e `pool drop`, os guests a pôr ou tirar; em `tag` e `group`, critério de seleção. VMID inexistente é recusado.
- `storages`: array de strings; obrigatório: não; padrão: nenhum. Só em `pool add` e `pool drop`: armazenamentos a pôr ou tirar.
- `move`: boolean; obrigatório: não; padrão: `false`. Só em `pool add`: permite mover um guest que já pertence a outro pool.
- `tag`: string; obrigatório: sim em `tag`; padrão: nenhum. Só em `tag`: etiqueta a pôr ou tirar.
- `tags`: array de strings; obrigatório: não; padrão: nenhum. Só em `tag` e `group`: filtro de etiquetas (interseção).
- `node`: string; obrigatório: não; padrão: nenhum. Só em `tag` e `group`: filtro por nó.
- `type`: `vm` ou `lxc`; obrigatório: não; padrão: nenhum. Só em `tag` e `group`: filtro por tipo.
- `parallel`: integer de 1 a 8; obrigatório: não; padrão: `2`. Só em `group start`: máximo de tarefas simultâneas.
- `stop_on_error`: boolean; obrigatório: não; padrão: `false`. Só em `group start`: não inicia novas máquinas após a primeira falha.
- `timeout`: integer positivo; obrigatório: não; padrão: `180`. Só em `group start`: segundos de espera por tarefa.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. Com `true`, devolve só o plano.
- `confirm`: boolean; obrigatório: não; padrão: `false`. Precisa ser `true` quando `dry_run` é `false`.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Com `dry_run: true`, devolve o plano com cada máquina alcançada (em `tag`, antes e depois; em `group start`, alvos e excluídas). Com `dry_run: false` e `confirm: true`, executa o command correspondente e devolve o resultado por máquina.

**Efeitos e permissões.** Altera pools (`Pool.Allocate`, e `VM.Allocate` para guests), etiquetas (`VM.Config.Options`) ou liga máquinas (`VM.PowerMgmt`). Máquinas pausadas não entram em `group start`.

**Recusas e limites.** Por segurança, esta tool **não** desliga (`shutdown`), não para à força (`stop`), não reinicia (`reboot`), não suspende (`suspend`) um grupo, **não** remove pools (`pool remove`) e **não** executa ações de nó inteiro (`node guests`). Essas ações derrubam várias máquinas ou apagam recursos e exigem confirmação digitada (quantidade de máquinas ou nome do pool ou do nó) feita por uma pessoa na CLI, na TUI ou na web. Qualquer tentativa é recusada com `2`. `dry_run: false` sem `confirm: true`, campo de outra ação ou seleção vazia também devolve `2`.

**Exemplos.**

- **Ver o plano de criar pool:** `proxmox_groups_action { "resource": "pool", "action": "create", "pool": "producao", "comment": "Clientes" }` devolve o plano sem gravar.
- **Pôr uma etiqueta num pool:** `proxmox_groups_action { "resource": "tag", "action": "add", "tag": "web", "pool": "producao", "dry_run": false, "confirm": true }` aplica a etiqueta nos guests do pool.
- **Ver o plano de ligar um grupo:** `proxmox_groups_action { "resource": "group", "action": "start", "tags": ["web"] }` lista alvos e excluídas.
- **Ligar um grupo:** `proxmox_groups_action { "resource": "group", "action": "start", "tags": ["web"], "parallel": 2, "dry_run": false, "confirm": true }` liga duas máquinas por vez e devolve o resultado por máquina.
- **Testar o limite de segurança:** `proxmox_groups_action { "resource": "pool", "action": "remove", "pool": "vazio" }` recusa e orienta a pessoa a usar a CLI, a TUI ou a web.

### Tool `ansible_projects`

**Finalidade.** Lê os projetos Ansible desta máquina: ambientes, grupos, máquinas, variáveis, nomes dos segredos, senhas abertas nos arquivos, estado das chaves, playbooks, histórico de execuções, roles e coleções, módulos, modelos prontos e diagnóstico. Nunca traz o valor de um segredo nem uma chave.

**Entrada.**

- `resource`: `projects`, `project`, `inventory`, `host`, `secrets`, `secret_scan`, `keys`, `doctor`, `playbooks`, `playbook`, `runs`, `run`, `galaxy`, `modules`, `module`, `templates` ou `template`; obrigatório: sim; padrão: nenhum. O que ler.
- `project`: string; obrigatório: não; padrão: nenhum. Nome do projeto; dispensável quando só há um, menos em `project`, que o exige. Não vale em `projects`, `run`, `templates` nem `template`.
- `environment`: string; obrigatório: não; padrão: nenhum. Só em `inventory`, `host`, `secrets` e `playbook`: ambiente do projeto; dispensável quando ele só tem um.
- `host`: string; obrigatório: não; padrão: nenhum. Só em `host`, e obrigatório nele, e em `secrets`: máquina do inventário.
- `group`: string; obrigatório: não; padrão: nenhum. Só em `secrets`: grupo dono dos segredos. Não combina com `host`.
- `file`: string; obrigatório: não; padrão: nenhum. Só em `playbook`, e obrigatório nele: caminho do playbook dentro do projeto.
- `status`: `running`, `succeeded`, `failed`, `cancelled`, `timed_out` ou `interrupted`; obrigatório: não; padrão: nenhum. Só em `runs`: filtra execuções pelo estado.
- `limit`: integer; obrigatório: não; padrão: `50`. Em `runs`, máximo de execuções devolvidas; em `modules`, módulos por página. De 1 a 200.
- `search`: string; obrigatório: não; padrão: nenhum. Só em `modules`: palavras do nome ou do resumo, em inglês.
- `page`: integer; obrigatório: não; padrão: `1`. Só em `modules`: página, a partir de 1.
- `module`: string; obrigatório: não; padrão: nenhum. Só em `module`, e obrigatório nele: nome completo, como `community.general.ufw`.
- `template`: string; obrigatório: não; padrão: nenhum. Só em `template`, e obrigatório nele: id obtido em `templates`.
- `execution`: string; obrigatório: não; padrão: nenhum. Só em `run`, e obrigatório nele: identificador da execução obtido em `runs`.
- `since`: string; obrigatório: não; padrão: nenhum. Só em `runs` e `run`: filtra por duração relativa (`15m`, `1h`, `1d`) ou data ISO-8601.
- `max_events`: integer; obrigatório: não; padrão: `100`. Só em `run`: máximo de eventos mais novos devolvidos, de 1 a 200.

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Envelope com o mesmo `data` do comando: `projects` (`ansible project list`), `project` (`project show`), `inventory` (`inventory show`), `host` (`host show`), `secrets` (`secret list`), `secret_scan` (`secret scan`), `keys` (`key list`), `doctor`, `playbooks` (`playbook list`), `playbook` (`playbook show`), `runs` (`history list`), `run` (`history show`), `galaxy` (`galaxy list`), `modules` (`module list`), `module` (`module show`), `templates` (`template list`) e `template` (`template show`). Em `run`, os eventos vêm dos mais novos até `max_events` (padrão 100, máximo 200) e com teto de 64 KiB; quando há corte, `eventsTruncated` fica `true`. No lugar do valor de um segredo vem `(secret)`.

**Efeitos e permissões.** Só leitura. Lê a pasta do projeto, o cofre e o histórico do SetupVibe pela conta que roda o servidor. `inventory`, `host`, `playbook`, `galaxy`, `modules` e `module` precisam do Ansible instalado; `playbooks` lê apenas os YAML, e `templates` e `template` vêm no binário. Não conecta nas máquinas nem usa a rede.

**Recusas e limites.** O valor de um segredo e a chave não passam por aqui porque o agente os veria, e a conversa poderia guardá-los. Para ver um valor, a pessoa usa `ansible secret show --reveal` no terminal. Campo de outro `resource`, campo obrigatório que falta, `since` inválido ou `group` com `host` devolve `2`. Nome curto em `module` devolve `2`. Projeto, ambiente, máquina, playbook, execução, módulo ou modelo que não existe, ou Ansible ausente, devolve `6`. A primeira busca em `modules` pode levar alguns segundos. `doctor` devolve `3` quando há um problema, com a lista completa.

**Exemplos.**

- **Listar os projetos:** `ansible_projects { "resource": "projects" }` traz o nome, a pasta e os ambientes de cada um.
- **Ver as máquinas:** `ansible_projects { "resource": "inventory", "project": "infra", "environment": "production" }` traz máquinas, grupos e nomes de segredos.
- **Ver uma máquina:** `ansible_projects { "resource": "host", "host": "web-01" }` traz as variáveis em uso e o arquivo de cada uma.
- **Listar os playbooks:** `ansible_projects { "resource": "playbooks", "project": "infra" }` lista os playbooks e os alvos sem chamar o Ansible.
- **Ver um playbook:** `ansible_projects { "resource": "playbook", "project": "infra", "environment": "production", "file": "playbooks/site.yml" }` traz tarefas, tags e máquinas alcançadas sem conectar.
- **Consultar o histórico:** `ansible_projects { "resource": "runs", "project": "infra", "status": "failed", "since": "24h" }` lista as execuções com falha das últimas 24 horas.
- **Ver eventos de uma execução:** `ansible_projects { "resource": "run", "execution": "0194b1a2-0000-7000-8000-000000000001", "max_events": 50 }` traz os 50 eventos mais novos mascarados.
- **Achar senhas abertas:** `ansible_projects { "resource": "secret_scan", "project": "infra" }` traz o arquivo, a linha e o motivo, sem o valor.
- **Conferir as chaves:** `ansible_projects { "resource": "keys", "project": "infra" }` diz se cada chave abre os arquivos e quando foi copiada.
- **Diagnosticar:** `ansible_projects { "resource": "doctor", "project": "infra" }` traz os problemas com a solução de cada um.
- **Ver o que falta instalar:** `ansible_projects { "resource": "galaxy", "project": "infra" }` traz as roles e as coleções, com `missing` no que foi pedido e não está instalado.
- **Procurar um módulo:** `ansible_projects { "resource": "modules", "project": "infra", "search": "firewall", "limit": 20 }` traz até 20 módulos com o resumo de cada um.
- **Ler as opções de um módulo:** `ansible_projects { "resource": "module", "module": "ansible.builtin.user" }` traz opções, padrões, valores aceitos e exemplos.
- **Conhecer um modelo:** `ansible_projects { "resource": "template", "template": "vps-setup" }` traz variáveis, nomes dos segredos, tarefas e avisos.

### Tool `ansible_action`

**Finalidade.** Registra ou cria um projeto Ansible, muda máquinas, grupos e variáveis abertas, gera um segredo que falta, cifra um valor aberto, testa a conexão, lê dados de uma máquina, confere sintaxe, simula, executa, repete ou cancela playbooks, executa comandos avulsos, instala, atualiza ou remove roles e coleções, confere e corrige os arquivos e aplica um modelo. Simula (devolve o plano) por padrão.

**Entrada.**

- `resource`: `project`, `host`, `group`, `variable`, `secret`, `connection`, `playbook`, `adhoc`, `galaxy`, `lint` ou `template`; obrigatório: sim; padrão: nenhum. O que mudar, alcançar ou executar.
- `action`: `add`, `init`, `set`, `remove`, `generate`, `protect`, `ping`, `facts`, `syntax`, `simulate`, `run`, `retry`, `cancel`, `install`, `upgrade`, `fix` ou `apply`; obrigatório: sim; padrão: nenhum. O que fazer: `add` ou `init` em `project`; `add`, `set` ou `remove` em `host`; `add` ou `remove` em `group`; `set` ou `remove` em `variable`; `generate` ou `protect` em `secret`; `ping` ou `facts` em `connection`; `syntax`, `simulate`, `run`, `retry` ou `cancel` em `playbook`; `run` em `adhoc`; `install`, `upgrade` ou `remove` em `galaxy`; `run` ou `fix` em `lint`; `apply` em `template`.
- `project`: string; obrigatório: não; padrão: nenhum. Nome do projeto; dispensável quando só há um. Não vale em `project`, que usa `name`.
- `environment`: string; obrigatório: não; padrão: nenhum. Ambiente do projeto; dispensável quando ele só tem um. Não vale em `project`, `playbook retry`, `playbook cancel`, `galaxy` nem `lint`.
- `host`: string; obrigatório: não; padrão: nenhum. Obrigatório em `host` e em `connection facts`: a máquina. Em `variable` e `secret`, a máquina dona do valor.
- `group`: string; obrigatório: não; padrão: nenhum. Obrigatório em `group`: o grupo. Em `variable` e `secret`, o grupo dono do valor. Não combina com `host`.
- `name`: string; obrigatório: não; padrão: nenhum. Nome da variável ou do segredo; obrigatório em `variable` e em `secret protect`. Em `project`, o nome do cadastro; sem ele, vale o da pasta. Obrigatório em `galaxy remove`: a role ou a coleção. `galaxy install` e `upgrade` não aceitam nome.
- `path`: string; obrigatório: não; padrão: nenhum. Só em `project`, e obrigatório nele: a pasta, começando com `/` ou `~/`.
- `environments`: array; obrigatório: não; padrão: nenhum. Só em `project init`: ambientes a criar; sem ele, `production`.
- `address`: string; obrigatório: não; padrão: nenhum. Só em `host add` e `host set`: IP ou nome de host.
- `user`: string; obrigatório: não; padrão: nenhum. Só em `host add` e `host set`: conta do SSH.
- `port`: integer; obrigatório: não; padrão: nenhum. Só em `host add` e `host set`: porta do SSH, de 1 a 65535.
- `groups`: array; obrigatório: não; padrão: nenhum. Só em `host add` e `host set`: grupos que já existem e recebem a máquina.
- `remove_groups`: array; obrigatório: não; padrão: nenhum. Só em `host set`: grupos de onde a máquina sai.
- `parent`: string; obrigatório: não; padrão: nenhum. Só em `group add`: grupo que passa a conter o novo.
- `value`: string; obrigatório: não; padrão: nenhum. Só em `variable set`, e obrigatório nele: um valor aberto, nunca um segredo.
- `as`: `become` ou `ssh`; obrigatório: não; padrão: nenhum. Só em `secret generate`, no lugar de `name`: a senha do sudo ou a do login.
- `length`: integer; obrigatório: não; padrão: nenhum. Só em `secret generate`: quantas letras e números, de 12 a 512; sem ele, 32.
- `file`: string; obrigatório: não; padrão: nenhum. Obrigatório em `secret protect` e em `playbook syntax`, `simulate` e `run`: caminho do arquivo dentro do projeto. Em `template apply`, nome do playbook a criar em `playbooks/`; sem ele, vale o id do modelo.
- `line`: integer; obrigatório: não; padrão: nenhum. Só em `secret protect`: linha do nome, quando ele se repete no arquivo.
- `to`: string; obrigatório: não; padrão: nenhum. Só em `secret protect`: nome do segredo; sem ele, vale o da variável.
- `limit`: string; obrigatório: não; padrão: nenhum. Só em `connection ping` e em `playbook simulate` e `run`: só estas máquinas ou grupos, como `web` ou `web:!web-02`.
- `expect`: string; obrigatório: não; padrão: nenhum. O `digest` do plano que a pessoa leu: recusa gravar se os arquivos mudaram desde então. Não vale em `project`, `connection`, `playbook`, `adhoc` nem `lint run`.
- `execution`: string; obrigatório: não; padrão: nenhum. Obrigatório em `playbook retry` e `playbook cancel`: identificador da execução obtido em `ansible_projects` com `resource: "runs"`.
- `tags`: array; obrigatório: não; padrão: nenhum. Só em `playbook simulate` e `run`: executa apenas tarefas com estas tags.
- `skip_tags`: array; obrigatório: não; padrão: nenhum. Só em `playbook simulate` e `run`: pula tarefas com estas tags.
- `vars`: array ou object; obrigatório: não; padrão: nenhum. Só em `playbook simulate` e `run`: variáveis extras como lista `name=value` ou mapa chave-valor. Recusa segredos.
- `start_at`: string; obrigatório: não; padrão: nenhum. Só em `playbook simulate` e `run`: começa na tarefa com este nome exato.
- `timeout`: integer; obrigatório: não; padrão: `3600`. Só em `playbook simulate`, `run`, `retry` e `adhoc run`: tempo limite em segundos, de 1 a 86400.
- `diff`: boolean; obrigatório: não; padrão: `false`. Só em `playbook run`: mostra diferenças de arquivo durante a execução.
- `target`: string; obrigatório: não; padrão: nenhum. Obrigatório em `adhoc run`: padrão de máquinas ou grupos, como `all`, `web` ou `web-01`. Em `template apply`, o grupo ou a máquina do playbook; dispensável quando o ambiente só tem um grupo.
- `module`: string; obrigatório: não; padrão: `command`. Só em `adhoc run`: módulo do Ansible a executar.
- `args`: string; obrigatório: não; padrão: nenhum. Só em `adhoc run`: argumentos do módulo. Recusa segredos.
- `kind`: `role` ou `collection`; obrigatório: não; padrão: nenhum. Só em `galaxy remove`, e obrigatório nele: o que remover.
- `folder`: string; obrigatório: não; padrão: nenhum. Só em `galaxy remove`: pasta que guarda o item, quando ele está em mais de uma.
- `rules`: array; obrigatório: não; padrão: todas. Só em `lint fix`: regras a corrigir. O YAML é sempre reformatado.
- `template`: string; obrigatório: não; padrão: nenhum. Só em `template apply`, e obrigatório nele: id obtido em `ansible_projects` com `resource: "templates"`.
- `variables`: object; obrigatório: não; padrão: nenhum. Só em `template apply`: variáveis do modelo, por nome, com listas como listas. Recusa segredos.
- `dry_run`: boolean; obrigatório: não; padrão: `true`. Quando `true` (padrão), devolve só o plano sem conectar nem mudar nada.
- `confirm`: boolean; obrigatório: não; padrão: `false`. Precisa ser `true` junto com `dry_run: false` para aplicar ou executar (exceto `playbook syntax` e `lint run`, que são só leitura).

Campo comum: `edition`, texto opcional com a edição do pedido; sem ele, vale a edição da conexão.

**Saída.** Com `dry_run: true` (padrão), devolve só o plano sem conectar nas máquinas: diferença de arquivos com `digest` (em edições locais) ou máquinas alcançadas, tarefas, tags, variáveis e avisos (em `playbook` e `adhoc`). Em `galaxy`, o plano traz os pedidos ou as pastas; em `lint fix` e `template apply`, a diferença de cada arquivo. `lint run` devolve sempre o resultado, com `ok: false` quando há o que corrigir. Depois de confirmar (`dry_run: false` e `confirm: true`), devolve o mesmo `data` do comando: resumo por máquina, `id` da execução gravada com autor `mcp` e eventos mascarados.

**Efeitos e permissões.** Ações locais (`project`, `host`, `group`, `variable`, `secret`) nunca conectam nas máquinas e alteram apenas os arquivos do projeto ou o cadastro do SetupVibe. `galaxy install` e `upgrade` usam a rede e gravam na pasta de roles e na de coleções; `galaxy remove` apaga uma pasta desta máquina. `lint fix` e `template apply` gravam só no projeto. `playbook syntax` e `lint run` são só leitura local e não precisam de `confirm`. `connection ping` e `facts` conectam por SSH sem mudar nada. `playbook simulate` conecta por SSH em `--check --diff` sem aplicar mudanças (salvo tarefas com `check_mode` desligado, avisadas no plano). `playbook run` e `retry` conectam por SSH e alteram as máquinas. `adhoc run` conecta por SSH e pode alterar as máquinas conforme o módulo. `playbook cancel` envia `SIGINT` ao processo local sem conectar por SSH e roda mesmo enquanto outra execução está ativa. Nada muda sem `dry_run: false` e `confirm: true`.

**Recusas e limites.** Gravar ou mostrar o valor de um segredo, trocar ou remover um segredo, remover um projeto e tudo sobre chaves ficam fora desta tool, porque o agente veria a senha ou a chave: a pessoa faz isso no CLI, na TUI ou na web. `galaxy install` e `upgrade` trazem só o que `requirements.yml` pede e recusam nome ou endereço: a pessoa acrescenta o pedido ao arquivo antes. `variable set`, `playbook` (`vars`), `template apply` (`variables`) e `adhoc` (`args`) recusam nomes ou valores que pareçam segredos sem repetir o valor, e `secret generate` recusa um segredo que já existe. Combinação que não existe, campo de outra ação, campo obrigatório que falta ou `dry_run: false` sem `confirm` devolve `2`. Projeto, máquina, grupo, playbook ou execução que não existe devolve `6`; arquivo que mudou desde o plano, `3`; ambiente sem a chave certa, `4`; máquina que não respondeu ou falhou, `5`. Em `galaxy`, sem rede devolve `5`, acesso recusado, `4`, e outra falha do Ansible, `1`. A confirmação só fica presa ao plano que a pessoa leu quando você envia o `digest` dele em `expect`.

**Exemplos.**

- **Criar um projeto:** `ansible_action { "resource": "project", "action": "init", "path": "~/infra", "environments": ["production"] }` mostra os arquivos que seriam criados.
- **Acrescentar uma máquina:** `ansible_action { "resource": "host", "action": "add", "host": "web-01", "address": "10.0.0.11", "user": "deploy", "groups": ["web"], "dry_run": false, "confirm": true }` grava a máquina no inventário.
- **Definir uma variável:** `ansible_action { "resource": "variable", "action": "set", "name": "http_port", "value": "8080", "group": "web" }` mostra a diferença no arquivo do grupo.
- **Gerar um segredo:** `ansible_action { "resource": "secret", "action": "generate", "name": "db_password", "length": 40, "dry_run": false, "confirm": true }` grava um valor aleatório sem mostrá-lo.
- **Cifrar um valor aberto:** `ansible_action { "resource": "secret", "action": "protect", "name": "smtp_password", "file": "inventory/production/group_vars/web/vars.yml" }` mostra o plano da mudança.
- **Testar a conexão:** `ansible_action { "resource": "connection", "action": "ping", "limit": "web", "dry_run": false, "confirm": true }` traz o resultado de cada máquina do grupo.
- **Planejar uma simulação:** `ansible_action { "resource": "playbook", "action": "simulate", "project": "infra", "environment": "production", "file": "playbooks/site.yml" }` devolve só o plano (padrão `dry_run: true`), sem conectar.
- **Executar um playbook:** `ansible_action { "resource": "playbook", "action": "run", "project": "infra", "environment": "production", "file": "playbooks/site.yml", "diff": true, "dry_run": false, "confirm": true }` aplica o playbook e grava a execução no histórico.
- **Cancelar uma execução:** `ansible_action { "resource": "playbook", "action": "cancel", "execution": "0194b1a2-0000-7000-8000-000000000001", "dry_run": false, "confirm": true }` encerra a execução em andamento nesta máquina.
- **Rodar comando avulso:** `ansible_action { "resource": "adhoc", "action": "run", "project": "infra", "environment": "production", "target": "web", "args": "uptime", "dry_run": false, "confirm": true }` executa `uptime` no grupo `web`.
- **Planejar a instalação das coleções:** `ansible_action { "resource": "galaxy", "action": "install", "project": "infra" }` mostra o que entraria, sem usar a rede.
- **Conferir um projeto:** `ansible_action { "resource": "lint", "action": "run", "project": "infra" }` traz os achados por arquivo, sem `confirm`.
- **Corrigir o plano lido:** `ansible_action { "resource": "lint", "action": "fix", "project": "infra", "rules": ["fqcn"], "expect": "<digest>", "dry_run": false, "confirm": true }` grava só se nada mudou desde o plano.
- **Planejar um modelo:** `ansible_action { "resource": "template", "action": "apply", "template": "server-check", "target": "web", "variables": { "disk_warn_percent": 70 } }` mostra o playbook que seria criado.

### Resource `setupvibe://inventory`

**Finalidade.** Entrega o inventário da edição como JSON: o mesmo registro que o binário usa para instalar, verificar e listar.

**Entrada.**

Nenhum parâmetro além do URI.

**Saída.** `schemaVersion`, `edition`, `systems`, `categories`, `repositories`, `profiles` e `items`; cada item traz `id`, `name`, `description`, `version`, `versionPolicy`, `install`, `verify`, `requires`, `plugins` e `flags`, quando existirem.

**Efeitos e permissões.** Só leitura. O conteúdo vem embutido no binário e não depende de rede nem de arquivo local.

**Recusas e limites.** Nenhuma recusa própria.

**Exemplos.**

- **Descobrir ids:** leia `setupvibe://inventory` antes de montar `install` ou `remove`.
- **Conferir a versão fixada:** procure o item e leia `version` e `versionPolicy`.
- **Ver os perfis:** `profiles` traz os perfis da edição, como `essencial`, com a lista de itens de cada um.
- **Conferir o método:** `install` mostra o método por sistema, como `mise`, `native` ou `installer`.
- **Auditar um item:** `verify` mostra o comando e o valor esperado usados por `check`.

### Resource `setupvibe://selection`

**Finalidade.** Entrega o `selection.json` desta máquina: os itens escolhidos, a versão instalada e o status do último check.

**Entrada.**

Nenhum parâmetro além do URI.

**Saída.** `schemaVersion`, `profile`, `items` com `id`, `version`, `status` (`ok` ou `fail`) e `adopted` quando o `init` encontrou o item já instalado. Sem o arquivo, devolve `items: []`.

**Efeitos e permissões.** Só leitura. Não cria nem altera a seleção.

**Recusas e limites.** Nenhuma recusa própria.

**Exemplos.**

- **Ver o que foi escolhido:** leia `setupvibe://selection` antes de sugerir `update`.
- **Achar item adotado:** `adopted: true` indica item que o `init` encontrou na máquina.
- **Ver falhas do check:** `status: "fail"` indica o item que precisa de `install --force` no CLI.
- **Conferir a versão instalada:** compare `version` com o inventário para achar o que está fora.
- **Máquina nova:** o resource devolve `items: []` antes do primeiro `init`.

### Resource `setupvibe://about`

**Finalidade.** Entrega a identidade e o runtime do binário em JSON, igual à tool `about`.

**Entrada.**

Nenhum parâmetro além do URI.

**Saída.** Os mesmos campos da tool `about`: `bin`, `title`, `version`, `edition`, `runtime`, `platform`, `system`, `pid`, `dataDir` e `credits`.

**Efeitos e permissões.** Só leitura. Não grava nem consulta a rede.

**Recusas e limites.** Nenhuma recusa própria.

**Exemplos.**

- **Conferir a versão:** leia `setupvibe://about` antes de citar um comportamento novo.
- **Conferir a edição:** `bin` e `title` mostram a edição da sessão.
- **Conferir a pasta:** `dataDir` mostra a pasta de dados efetiva.
- **Coletar créditos:** `credits` traz nome, papel e URL de cada projeto.
- **Conferir a plataforma:** `platform` mostra sistema e arquitetura do processo.

### Resource `setupvibe://exit-codes`

**Finalidade.** Entrega a tabela de exit codes em JSON, igual à tool `exit_codes`.

**Entrada.**

Nenhum parâmetro além do URI.

**Saída.** `codes`, com `code`, `name` e `description` de cada código.

**Efeitos e permissões.** Só leitura.

**Recusas e limites.** Nenhuma recusa própria.

**Exemplos.**

- **Montar o tratamento:** leia `setupvibe://exit-codes` para mapear os codes no agente.
- **Explicar o 10:** confirme `PARTIAL` e a mensagem antes de responder à pessoa.
- **Explicar o 13:** confirme `SUDO_PASSWORD` e a regra sem senha.
- **Explicar o 30:** confirme `LOCKED` e o lock de execução.
- **Explicar o 130:** confirme `INTERRUPTED` e que nada foi concluído.

### Resource `setupvibe://skill`

**Finalidade.** Entrega toda a documentação embutida em Markdown, como `{{bin}} --skill` sem tópico.

**Entrada.**

Nenhum parâmetro além do URI.

**Saída.** Markdown com o README, o CLI, a TUI, o MCP, a configuração, os exit codes, o troubleshooting, a migração e o inventário.

**Efeitos e permissões.** Só leitura. A resposta é longa e consome contexto.

**Recusas e limites.** Nenhuma recusa própria.

**Exemplos.**

- **Ler tudo antes de operar:** leia `setupvibe://skill` numa sessão sem conhecimento prévio.
- **Conferir a documentação de uma versão:** o texto vem do binário em execução, não do repositório.
- **Preparar um agente novo:** entregue o Markdown como instrução inicial.
- **Auditar a doc embutida:** compare o Markdown com os arquivos de `docs/`.
- **Evitar quando o contexto é curto:** prefira `setupvibe://skill/cli` para uma tarefa de CLI.

### Resource `setupvibe://skill/{topic}`

**Finalidade.** Entrega uma seção da documentação embutida.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `topic` | string no URI | sim | nenhum | `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory` ou `reference` |

**Saída.** Markdown da seção pedida. O template lista um resource por tópico.

**Efeitos e permissões.** Só leitura. O idioma segue `SETUPVIBE_LANG`.

**Recusas e limites.** Um tópico fora da lista devolve erro de leitura do resource, com a lista de tópicos aceitos.

**Exemplos.**

- **Aprender o CLI:** leia `setupvibe://skill/cli` antes de sugerir um command.
- **Conferir teclas:** leia `setupvibe://skill/tui` para orientar alguém na TUI.
- **Resolver uma falha:** leia `setupvibe://skill/troubleshooting`.
- **Migrar uma máquina:** leia `setupvibe://skill/migration` para trazer o ambiente do SetupVibe 1 para a Omarchy.
- **Achar itens:** leia `setupvibe://skill/inventory` para uma tabela por categoria.

### Tool `tailscale_network`

**Finalidade.** Lê a rede Tailscale pela credencial única que uma pessoa ligou nesta máquina, sem nunca trazer o valor dela: a credencial, as máquinas da rede, uma máquina, o plano da etiqueta `tag:setupvibe`, o plano de uma chave de entrada e o resultado da última entrada desta máquina.

**Entrada.**

- `resource`: `credential`, `devices`, `device`, `policy`, `key` ou `enroll`; obrigatório: sim; padrão: nenhum. O que ler.
- `device`: string; obrigatório: não; padrão: nenhum. Só em `device`, e obrigatório nele: nome ou ID da máquina na rede, como `devices` lista. Não pode começar com `-`.

Campo comum: `edition`, texto opcional com a edição do pedido (`remote`, `server`, `linux` ou `omarchy`); sem ele, vale a edição da conexão.

**Saída.** Envelope com o mesmo `data` do command: `credential` (`tailscale credential show`: tipo, rede, permissões e vencimento), `devices` (`tailscale devices`: etiquetas, dono, conexão, vencimento da chave, atualização e aprovação), `device` (`tailscale device show`: endereços, sistema e versão do cliente), `policy` (`tailscale network prepare --dry-run`: a diferença, nada gravado), `key` (`tailscale key create --dry-run`: o plano e o command do terminal, nenhuma chave criada) e `enroll` (o registro da última entrada por `tailscale enroll --after`, sem a chave). Sem credencial, a leitura responde `available: false` com o motivo.

**Efeitos e permissões.** Só leitura. Usa a credencial guardada no cofre desta máquina, pela conta que roda o servidor, e consulta a API do Tailscale. Nada é gravado na rede nem nesta máquina.

**Recusas e limites.** A credencial e as chaves de entrada não passam por aqui: o agente as veria e a conversa poderia guardá-las. Para ligar a credencial, a pessoa roda `tailscale credential connect` num terminal ou usa a web. `device` sem o campo `device`, ou nome que começa com `-`, devolve `2`. Máquina que não existe devolve `6`. Credencial recusada pelo Tailscale devolve `4`; falha da API, `5`. Edição sem o command `tailscale` recusa com o motivo.

**Exemplos.**

- **Ver a credencial:** `tailscale_network { "resource": "credential" }` traz o tipo, a rede, as permissões e o vencimento, sem o segredo.
- **Listar as máquinas:** `tailscale_network { "resource": "devices" }` mostra quem espera aprovação e quem tem a chave vencendo.
- **Ver uma máquina:** `tailscale_network { "resource": "device", "device": "web-1" }` traz endereços e versão do cliente.
- **Conferir a etiqueta:** `tailscale_network { "resource": "policy" }` mostra o que `tailscale network prepare` mudaria na política.
- **Acompanhar a entrada:** `tailscale_network { "resource": "enroll" }` diz se a última entrada em segundo plano deu certo.

### Tool `tailscale_network_action`

**Finalidade.** Aprova uma máquina da rede que espera aprovação, com a credencial única. É a única mudança na rede que um agente pode pedir.

**Entrada.**

- `action`: `approve`; obrigatório: sim; padrão: nenhum. A ação.
- `device`: string; obrigatório: sim; padrão: nenhum. Nome ou ID da máquina a aprovar.
- `confirm`: boolean; obrigatório: não; padrão: `false`. Sem ele, só o plano volta e nada é enviado; com `true`, roda `tailscale device approve <device> --yes`.

Campo comum: `edition`, texto opcional com a edição do pedido (`remote`, `server`, `linux` ou `omarchy`); sem ele, vale a edição da conexão.

**Saída.** Sem `confirm`, o envelope do plano (`--dry-run`) com a máquina e o que muda. Com `confirm: true`, o envelope de `tailscale device approve`, com a máquina aprovada ou o aviso de que ela já estava aprovada.

**Efeitos e permissões.** Com `confirm: true`, marca a máquina como aprovada na rede pela API do Tailscale. A credencial precisa da permissão `devices:core`.

**Recusas e limites.** Gravar a política, colocar esta máquina na rede, criar uma chave de entrada, mudar o vencimento da chave, remover uma máquina e remover a credencial não estão aqui: cada uma pode cortar o acesso à rede ou entregar um segredo ao contexto do agente, então uma pessoa faz pela CLI, pela TUI ou pela web. Sem `device` ou com `action` diferente de `approve`, devolve `2`. Máquina que não existe devolve `6`; credencial sem a permissão, `4`.

**Exemplos.**

- **Ver o plano:** `tailscale_network_action { "action": "approve", "device": "web-1" }` mostra o que muda, sem enviar nada.
- **Aprovar:** `tailscale_network_action { "action": "approve", "device": "web-1", "confirm": true }` aprova depois que a pessoa viu o plano.
- **Aprovar pelo ID:** `tailscale_network_action { "action": "approve", "device": "n1a2b3c4CNTRL", "confirm": true }` serve quando dois nomes se parecem.
- **Outra edição:** `tailscale_network_action { "edition": "server", "action": "approve", "device": "db-1" }` pede o plano na edição Server.
- **Antes, achar quem espera:** `tailscale_network { "resource": "devices" }` lista as máquinas com a aprovação pendente.

### Tool `machines`

**Finalidade.** Lê a lista de máquinas que você administra por SSH (lista, uma máquina com o command do terminal, chaves desta máquina e último estado guardado) ou o histórico de ações (`view: runs`, da mais nova para a mais antiga). Não abre SSH.

**Entrada.**

- `resource`: `list`, `show`, `keys` ou `status`; obrigatório: não (envie `resource` ou `view`, apenas um); padrão: nenhum. O que ler.
- `view`: `runs`; obrigatório: não (envie `resource` ou `view`, apenas um); padrão: nenhum. Lê o histórico de ações por máquina (`machines runs`), com resumo limpo e sem saída completa.
- `name`: string; obrigatório: não; padrão: nenhum. Só em `show` e `status`, e obrigatório neles: nome da máquina na lista.
- `tag`: string; obrigatório: não; padrão: nenhum. Só em `list`: filtra pela etiqueta.
- `machine`: string; obrigatório: não; padrão: nenhum. Só em `view: runs`: filtra pelas ações desta máquina.
- `since`: string ISO 8601; obrigatório: não; padrão: nenhum. Só em `view: runs`: ações iniciadas a partir desta data e hora (como `2026-12-29T10:00:00Z`).
- `limit`: inteiro de 1 a 5000; obrigatório: não; padrão: `200`. Só em `view: runs`: número máximo de registros.

Campo comum: `edition`, texto opcional com a edição do pedido (`remote`, `server`, `linux` ou `omarchy`); sem ele, vale a edição da conexão.

**Saída.** Envelope com o mesmo `data` do command: `list` (`machines list`, cada máquina com `nextStep`: `id`, `level` e `command`), `show` (`machines show`, com `nextStep` e o command do terminal), `keys` (`machines keys list`, sem o caminho da chave privada), `status` (o último estado guardado de `machines show`, com a hora da leitura) e `view: runs` (`machines runs`, com resumo limpo de até 4 KiB por linha). Exemplo do campo `nextStep` em `list` e `show`:

```json
{
  "nextStep": {
    "id": "identity-unknown",
    "level": "warn",
    "command": "{{bin}} machines trust vps-1"
  }
}
```

**Efeitos e permissões.** Só leitura do `service.db` e das chaves públicas de `~/.ssh`, pela conta que roda o servidor. Nenhuma conexão sai daqui.

**Recusas e limites.** Senha, chave privada, frase de proteção e command livre não entram em nenhuma tool. Enviar `resource` e `view` juntos, ou nenhum dos dois, devolve `2`. `show` ou `status` sem `name` devolve `2`. Máquina que não existe devolve `6`. Fora da Remote, da Server, da Linux e da Omarchy, recusa com o motivo. Para ler o estado agora, use `machines_action` com `status`.

**Exemplos.**

- **Listar:** `machines { "resource": "list" }` traz todas as máquinas com endereço, etiquetas e origens.
- **Filtrar:** `machines { "resource": "list", "tag": "staycloud" }` traz só as VPS dessa etiqueta.
- **Ver uma máquina:** `machines { "resource": "show", "name": "vps-1" }` traz a impressão digital confirmada, os vínculos e o command do terminal.
- **Ver as chaves:** `machines { "resource": "keys" }` lista tipo, impressão digital e quem usa cada chave.
- **Histórico de ações:** `machines { "view": "runs", "machine": "vps-1", "since": "2026-12-29T00:00:00Z", "limit": 20 }` devolve os registros mais novos da máquina.

### Tool `machines_action`

**Finalidade.** Lê o estado das máquinas agora, por SSH, instala o Tailscale ou atualiza pacotes (`update`) em máquinas Debian e Ubuntu da lista.

**Entrada.**

- `action`: `status`, `tailscale-install` ou `update`; obrigatório: sim; padrão: nenhum. A ação.
- `names`: lista de strings; obrigatório: não; padrão: nenhum. Nomes das máquinas.
- `tag`: string; obrigatório: não; padrão: nenhum. As máquinas com esta etiqueta.
- `all`: boolean; obrigatório: não; padrão: `false`. Todas as máquinas da lista.
- `confirm`: boolean; obrigatório: não; padrão: `false`. Em `tailscale-install` e `update`: sem ele, volta o plano (`--dry-run`); com `true`, executa com `--yes`.

Campo comum: `edition`, texto opcional com a edição do pedido (`remote`, `server`, `linux` ou `omarchy`); sem ele, vale a edição da conexão.

**Saída.** `status` devolve o envelope de `machines status`, com cada máquina, o estado e o próximo passo das que falharam. `tailscale-install` e `update` devolvem o plano por máquina ou o resultado de cada uma (incluindo quantos pacotes foram atualizados e se o sistema pede reinício).

**Efeitos e permissões.** `status` roda o script de leitura de `machines status`, sem sudo, e guarda o último estado. `tailscale-install` com `confirm: true` instala o pacote e coloca cada máquina na rede com uma chave de uso único. `update` com `confirm: true` roda `apt-get update` e `apt-get -y upgrade` não interativos sem remover pacotes e grava o resumo em `machine_runs`. A conta do servidor precisa de login por chave e da identidade confirmada de cada máquina; a instalação do Tailscale usa a credencial do Tailscale.

**Recusas e limites.** Sem `names`, `tag` ou `all`, devolve `2`. Máquina que pede a senha do sudo ou que ainda não tem a identidade confirmada é recusada com o command da CLI para a pessoa rodar no terminal. Terminal, comando livre, reiniciar, `remote init`, inventário do Ansible, adicionar, editar, remover, importar, confirmar identidade, cuidar de chaves e trocar o endereço ficam fora do MCP porque abrem acesso livre, derrubam serviços, criam contas ou gravam arquivos de projeto. Alguma máquina com falha ou recusa devolve `10`; sem credencial do Tailscale, `4`.

**Exemplos.**

- **Ler o estado de uma:** `machines_action { "action": "status", "names": ["vps-1"] }` conecta agora e traz a leitura.
- **Plano do Tailscale:** `machines_action { "action": "tailscale-install", "names": ["vps-1", "db-1"] }` mostra o que cada máquina receberia.
- **Instalar Tailscale:** `machines_action { "action": "tailscale-install", "tag": "staycloud", "confirm": true }` instala depois que a pessoa viu o plano.
- **Plano de atualização:** `machines_action { "action": "update", "tag": "staycloud" }` mostra o sistema, as atualizações pendentes e o sudo de cada máquina.
- **Atualizar pacotes:** `machines_action { "action": "update", "names": ["vps-1"], "confirm": true }` atualiza depois que a pessoa viu o plano.

## Prompts

### Prompt `operate`

**Finalidade.** Monta a instrução inicial de um agente para operar o binário: ler a documentação, rodar o CLI com `--json` e tratar o exit code.

**Entrada.**

| Campo | Tipo | Obrigatório | Padrão | Efeito |
| --- | --- | --- | --- | --- |
| `task` | string | sim | nenhum | O que a pessoa quer fazer com o binário |

**Saída.** Uma mensagem de usuário em `messages`, com o nome e a versão do binário, a ordem de leitura e a tarefa recebida.

**Efeitos e permissões.** Nenhum. O prompt não executa comando; ele prepara a conversa.

**Recusas e limites.** Sem `task`, o schema recusa a chamada.

**Exemplos.**

- **Começar uma sessão:** `operate { "task": "instalar o ambiente de desenvolvimento" }` devolve a instrução completa.
- **Diagnosticar:** `operate { "task": "descobrir por que o node está fora da versão" }` orienta a ler o CLI e rodar `check`.
- **Migrar:** `operate { "task": "migrar esta máquina do SetupVibe 1" }` orienta a ler `migration`, já que a Omarchy não tem a tool `migrate`.
- **Provisionar servidor:** `operate { "task": "preparar um VPS com Docker Swarm" }` orienta o fluxo do servidor.
- **Revisar configuração:** `operate { "task": "conferir o settings.json e o cofre" }` orienta a ler `config` e usar `config_list`.

## Configurar nos agentes

`{{bin}} mcp install` encontra os agentes no `PATH`, em `~/.local/bin` e nos shims do mise, e registra o servidor com o caminho absoluto do binário. No OpenCode, o arquivo é lido, o bloco `mcp` é mesclado e a cópia anterior fica em `opencode.json.setupvibe.bak`.

```bash
{{bin}} mcp install --dry-run
{{bin}} mcp install
{{bin}} mcp install --json
```

Agentes ausentes aparecem como `not installed` no stderr e em `data.skipped`. A execução é idempotente: `mcp get` evita registrar de novo.

## Como adicionar uma tool

1. Crie o arquivo em `shared/core/mcp/tools/<nome>.ts` (tool do framework) ou acrescente a tool em `shared/mcp/tools.ts` (operação do SetupVibe).
2. Declare `inputSchema` com Zod e descreva cada campo com `.describe()`; use `.default()` para o padrão que aparece no schema.
3. Devolva `content` em texto e `structuredContent` com o mesmo objeto. Marque `isError` quando a chamada falhar.
4. Registre no `catalog` (`tools`, `resources` ou `prompts`) para `mcp --list` enxergar o item.
5. Registre a função em `registerAll` de `shared/core/mcp/server.ts`.
6. Documente a tool neste arquivo, com as cinco situações de uso, e rode `bun test`.

Nomes de tools usam `snake_case`. A description diz quando usar e o que a tool devolve. Tool que grava precisa declarar isso e nunca ecoar segredo.

## Testar

```bash
npx @modelcontextprotocol/inspector {{bin}} mcp
{{bin}} mcp --list --json
bun test shared/tests/mcp-tools.test.ts shared/tests/docs-mcp-reference.test.ts
```

O Inspector abre uma página local para chamar tools, ler resources e acompanhar as mensagens JSON-RPC. O teste de documentação compara `mcp --list` com este arquivo nas duas línguas e nas duas edições.
