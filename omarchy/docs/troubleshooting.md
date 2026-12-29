# Troubleshooting

O `{{bin}} doctor` é o primeiro comando em qualquer falha: ele confere o
runtime, o `init`, os itens, o PATH, o bloco do shell, o estado do Windows e os
restos do SetupVibe 1, e mostra o comando que resolve cada achado. O que segue
são as situações que o código trata, com o sintoma, a causa, o comando e o exit
code envolvido.

| Sintoma | Vá para |
| --- | --- |
| `sudo asks for a password` ou nada acontece sem terminal | [Sudo sem senha](#sudo-sem-senha) |
| `Another SetupVibe run is in progress` | [Outra execução em andamento](#outra-execução-em-andamento) |
| download falha atrás de proxy ou CA corporativa | [Proxy e CA](#proxy-e-ca) |
| `github.com unreachable` ou relógio fora | [Rede e relógio](#rede-e-relógio) |
| `10 GB needed` ou `5 GB needed` | [Disco](#disco) |
| ferramenta com status `other` e versão diferente | [Ferramenta de outro gerenciador](#ferramenta-de-outro-gerenciador) |
| item passa no check mas o comando não responde pelo nome, ou achado `omarchy-path-<id>` | [Comando fora do PATH](#comando-fora-do-path) |
| `php-build-deps` falha no check da Omarchy | [Check de php-build-deps](#check-de-php-build-deps) |
| `N of M steps failed` | [Falha parcial](#falha-parcial) |
| `SetupVibe 1 found` | [SetupVibe 1 na máquina](#setupvibe-1-no-omarchy) |
| `! Restart needed` no fim do `auto` | [Reinício pendente](#reinício-pendente) |
| `containers publish ports on every interface` | [Container publicado em todas as interfaces](#container-publicado-em-todas-as-interfaces) |
| `aliases not defined because a command has the same name` | [Aliases que não foram criados](#aliases-que-não-foram-criados) |
| `settings.json does not contain valid JSON` | [settings.json inválido](#settingsjson-inválido) |
| `Run: <bin> upgrade` ao ler um arquivo de estado | [Estado de versão mais nova](#estado-de-versão-mais-nova) |
| ferramenta MCP com `isError: true` | [Ferramenta MCP devolve isError](#ferramenta-mcp-devolve-iserror) |
| comando em pipe imprime a ajuda e sai com 2 | [Sem terminal](#sem-terminal) |
| `Wrong PIN.`, HTTP 429 ou HTTP 423 na entrada do serviço | [PIN do serviço esquecido ou entrada travada](#pin-do-serviço-esquecido-ou-entrada-travada) |
| a primeira tela do serviço pede um código de configuração | [Código de configuração do serviço](#código-de-configuração-do-serviço) |
| `refused the API token`, `is not trusted` ou `cannot run pvesh as root` no `proxmox` | [Servidor Proxmox recusado](#servidor-proxmox-recusado) |
| `has no permission to see what is there` no `proxmox`, ou um servidor `! sem permissão` | [Servidor conectado sem permissão](#servidor-conectado-sem-permissão) |
| `is the VM where SetupVibe runs` no `proxmox` | [Ação recusada nesta máquina](#ação-recusada-nesta-máquina) |
| `snapshot feature is not available` no `proxmox` | [Snapshot recusado pelo armazenamento](#snapshot-recusado-pelo-armazenamento) |
| `The clone did not finish` no `proxmox` | [Clone que passa do tempo](#clone-que-passa-do-tempo) |
| `shut it down before removing it` no `proxmox` | [Remoção recusada com a máquina ligada](#remoção-recusada-com-a-máquina-ligada) |
| `The Proxmox task failed: job errors` no `proxmox backup create` | [Backup recusado pelo armazenamento](#backup-recusado-pelo-armazenamento) |
| `exists on more than one node` no `proxmox backup` | [Backup com o mesmo volume em dois nós](#backup-com-o-mesmo-volume-em-dois-nós) |
| `The backup did not finish` ou `The restore did not finish` no `proxmox` | [Backup ou restauração que passa do tempo](#backup-ou-restauração-que-passa-do-tempo) |
| `invalid calendar event` no `proxmox backup job` | [Horário de agendamento recusado](#horário-de-agendamento-recusado) |
| um agendamento de backup do `proxmox` não faz o backup | [Agendamento de backup que não roda](#agendamento-de-backup-que-não-roda) |
| um backup do `proxmox` sumiu, ou os antigos se acumulam | [Backup apagado ou mantido pela retenção](#backup-apagado-ou-mantido-pela-retenção) |
| `proxmox backup uncovered` não mostra uma máquina sem backup | [Máquina sem backup fora da lista](#máquina-sem-backup-fora-da-lista) |
| `has local disks`, `has the local CD` ou `has one node only` no `proxmox guest migrate` | [Migração recusada](#migração-recusada) |
| `There is no ISO` ou `There is no template` no `proxmox`, ou lista de imagens vazia | [ISO ou template que não aparece](#iso-ou-template-que-não-aparece) |
| `does not take` no `proxmox vm create` ou `ct create` | [Armazenamento que não aceita o disco](#armazenamento-que-não-aceita-o-disco) |
| `is already in use` no `proxmox` | [ID de máquina em uso](#id-de-máquina-em-uso) |
| `No bridge` no `proxmox`, ou lista de bridges vazia | [Bridge inexistente no nó](#bridge-inexistente-no-nó) |
| `The creation did not finish` no `proxmox` | [Criação que falha ou passa do tempo](#criação-que-falha-ou-passa-do-tempo) |
| um container novo do `proxmox` não aceita login | [Container sem chave pública](#container-sem-chave-pública) |
| núcleos ou memória novos do `proxmox guest set` não aparecem na máquina | [Núcleos ou memória que não mudam](#núcleos-ou-memória-que-não-mudam) |
| o disco do `proxmox guest resize` cresceu, mas a VM não tem mais espaço | [Disco aumentado sem espaço novo na VM](#disco-aumentado-sem-espaço-novo-na-vm) |
| `The catalog of node ... is empty` no `proxmox image catalog` | [Catálogo de templates vazio](#catálogo-de-templates-vazio) |
| `The download did not finish` ou `The Proxmox task failed` no `proxmox image download` | [Download de imagem que falha ou passa do tempo](#download-de-imagem-que-falha-ou-passa-do-tempo) |
| `already exists on node` no `proxmox image download` ou `upload` | [Imagem que já existe no nó](#imagem-que-já-existe-no-nó) |
| `does not take` no `proxmox image download` ou `upload` | [Armazenamento que não aceita a imagem](#armazenamento-que-não-aceita-a-imagem) |
| uma VM não liga depois do `proxmox image remove` | [Imagem em uso por uma VM](#imagem-em-uso-por-uma-vm) |
| `is the boot disk of`, `is a CD drive` ou `is the main disk` no `proxmox guest disk remove` | [Disco que não pode ser removido](#disco-que-não-pode-ser-removido) |
| um disco removido pelo `proxmox guest disk remove` ainda ocupa espaço | [Volume que ficou como disco sem uso](#volume-que-ficou-como-disco-sem-uso) |
| um disco novo do `proxmox guest disk` não aparece na máquina, ou `it does not show as an unused disk` | [Disco ou placa que só vale depois de reiniciar](#disco-ou-placa-que-só-vale-depois-de-reiniciar) |
| uma máquina perde o acesso depois do `proxmox guest nic` | [Máquina sem rede depois de mudar a placa](#máquina-sem-rede-depois-de-mudar-a-placa) |
| `There is no ISO` no `proxmox guest media` | [ISO que está em outro nó](#iso-que-está-em-outro-nó) |
| uma VM volta ao instalador depois de instalar o sistema | [VM que volta ao instalador](#vm-que-volta-ao-instalador) |
| a ordem nova do `proxmox guest boot` não vale | [Ordem de boot que ainda não vale](#ordem-de-boot-que-ainda-não-vale) |
| `does not take`, `is already on` ou `container that is on` no `proxmox guest disk move`, ou uma recusa por snapshot ou proteção | [Disco que não muda de armazenamento](#disco-que-não-muda-de-armazenamento) |
| um disco movido pelo `proxmox guest disk move` ainda ocupa espaço na origem | [Volume antigo de um disco movido](#volume-antigo-de-um-disco-movido) |
| `The backup job ... failed on` no `proxmox backup job run` | [Agendamento que falhou num nó](#agendamento-que-falhou-num-nó) |
| `The backup did not finish` no `proxmox backup job run` | [Agendamento que passa do prazo](#agendamento-que-passa-do-prazo) |
| a VM liga, mas recusa a chave gravada com `proxmox guest cloudinit set` | [VM que não aceita a chave pública](#vm-que-não-aceita-a-chave-pública) |
| o cloud-init mudou, mas a VM segue com os valores antigos | [Mudança de cloud-init que não chegou](#mudança-de-cloud-init-que-não-chegou) |
| `The configuration was saved, but the image was not regenerated` no `proxmox guest cloudinit set` | [Imagem de cloud-init que não foi refeita](#imagem-de-cloud-init-que-não-foi-refeita) |
| uma VM com cloud-init liga sem endereço de rede | [VM sem endereço de rede](#vm-sem-endereço-de-rede) |
| `the size of the network goes from 8 to 32` no `proxmox guest cloudinit set` | [Endereço de cloud-init recusado](#endereço-de-cloud-init-recusado) |
| a unidade de `proxmox guest cloudinit drive` não aparece na VM ou não sai dela | [Unidade de cloud-init que não aparece ou não sai](#unidade-de-cloud-init-que-não-aparece-ou-não-sai) |
| o texto de `proxmox guest cloudinit dump` não bate com o que a VM recebeu | [Configuração gerada diferente da VM](#configuração-gerada-diferente-da-vm) |
| `Older versions of Proxmox VE refuse a console opened with an API token` no `proxmox` | [Sessão de console recusada](#sessão-de-console-recusada) |
| `has no text console` no `proxmox guest console` | [VM sem console de texto](#vm-sem-console-de-texto) |
| o console do `proxmox` abre preto ou sem prompt | [Console preto ou sem prompt](#console-preto-ou-sem-prompt) |
| o console do `proxmox` pede um login que você não tem | [Console que pede login](#console-que-pede-login) |
| `The console needs an interactive terminal` no `proxmox` | [Console sem terminal](#console-sem-terminal) |
| `only opens the consoles of` ou `needs a connection through the API` no `proxmox` | [Console em outro nó](#console-em-outro-nó) |
| `There is no address` com `--link` no `proxmox` | [Console sem endereço](#console-sem-endereço) |
| a rede do nó não mudou depois de `proxmox network create`, `set` ou `remove` | [Mudança de rede que não valeu](#mudança-de-rede-que-não-valeu) |
| `you need ifupdown2` no `proxmox network apply` | [Nó sem ifupdown2](#nó-sem-ifupdown2) |
| `changed since the plan` ou `no longer the ones shown` no `proxmox network` | [Pendências que mudaram desde o plano](#pendências-que-mudaram-desde-o-plano) |
| `Pass --allow-management to go on` ou `is not removed: node` no `proxmox network` | [Mudança que toca a gerência](#mudança-que-toca-a-gerência) |
| `gets its IPv4 address by DHCP` no `proxmox network set` | [Interface com DHCP](#interface-com-dhcp) |
| `cannot be read through this connection` no `proxmox network` | [Pendências desconhecidas na conexão local](#pendências-desconhecidas-na-conexão-local) |
| uma bridge do nó não aparece no `proxmox network list` | [Bridge que não aparece na rede](#bridge-que-não-aparece-na-rede) |
| `is already in` ou `already has the gateway` no `proxmox network` | [Porta ou gateway já em uso](#porta-ou-gateway-já-em-uso) |
| `proxmox network create`, `set`, `remove`, `apply` ou `revert` sai com `7` | [Token que não muda a rede](#token-que-não-muda-a-rede) |
| `inactive` no `proxmox storage list` ou `show` | [Armazenamento inativo](#armazenamento-inativo) |
| `does not take a password` ou `needs the password` no `proxmox storage` | [Senha de armazenamento fora do lugar](#senha-de-armazenamento-fora-do-lugar) |
| `This connection is local` no `proxmox storage` | [Senha recusada na conexão local](#senha-recusada-na-conexão-local) |
| `never goes through this tool` no `proxmox_storage_action` | [Proxmox Backup Server recusado pelo MCP](#proxmox-backup-server-recusado-pelo-mcp) |
| `Invalid --fingerprint` no `proxmox storage` | [Impressão digital inválida](#impressão-digital-inválida) |
| `does not change` no `proxmox storage set` | [Campo de armazenamento que não muda](#campo-de-armazenamento-que-não-muda) |
| `these machines have disks in it` ou `pass --force` no `proxmox storage` | [Armazenamento com discos de máquinas](#armazenamento-com-discos-de-máquinas) |
| `does not take` no `proxmox storage create` ou `set` | [Conteúdo que o armazenamento não aceita](#conteúdo-que-o-armazenamento-não-aceita) |
| `proxmox storage create`, `set` ou `remove` sai com `7`, ou a lista vem incompleta | [Token que não muda os armazenamentos](#token-que-não-muda-os-armazenamentos) |
| `does not take the change of a password` no `proxmox access user set` | [Senha de usuário do Proxmox que não muda](#senha-de-usuário-do-proxmox-que-não-muda) |
| `does not keep the password in Proxmox`, `The password must have` ou `pvesh only takes the password as an argument` no `proxmox access user create` | [Usuário do Proxmox que não nasce com senha](#usuário-do-proxmox-que-não-nasce-com-senha) |
| `A new token has a secret` numa tool, ou `An operation does not create a token` na API | [Token que o agente não cria](#token-que-o-agente-não-cria) |
| o segredo de um token do Proxmox se perdeu | [Segredo do token perdido](#segredo-do-token-perdido) |
| um token novo do Proxmox não vê nem faz nada | [Token novo que não pode nada](#token-novo-que-não-pode-nada) |
| `pass --allow-self`, `of this connection: it is not removed` ou `it is never` no `proxmox access` | [Mudança no acesso da própria conexão](#mudança-no-acesso-da-própria-conexão) |
| `comes with Proxmox` no `proxmox access role` | [Papel do Proxmox que não muda](#papel-do-proxmox-que-não-muda) |
| `it is in use on` ou `does not see every permission` no `proxmox access role remove` | [Papel em uso](#papel-em-uso) |
| `These may not be all` no `proxmox access` | [Lista de acesso incompleta](#lista-de-acesso-incompleta) |
| mudar `root@pam` ou um token dele sai com `7` | [root@pam que um token não muda](#rootpam-que-um-token-não-muda) |
| `proxmox access` sai com `7` ao mudar algo | [Token que não muda o acesso](#token-que-não-muda-o-acesso) |
| `may become unreachable` ou `pass --allow-lockout` no `proxmox firewall` | [Firewall que não liga sem regra de gerência](#firewall-que-não-liga-sem-regra-de-gerência) |
| uma regra do `proxmox firewall` não vale | [Regra do firewall que não vale](#regra-do-firewall-que-não-vale) |
| `changed since they were read` ou `detected modified configuration` no `proxmox firewall` | [Lista de regras que mudou](#lista-de-regras-que-mudou) |
| `needs --proto`, `has no ports` ou `already define in macro` no `proxmox firewall rule` | [Porta ou macro que a regra não aceita](#porta-ou-macro-que-a-regra-não-aceita) |
| `is in use:` ou `could not be read, and may use it` no `proxmox firewall` | [Grupo, alias ou conjunto em uso](#grupo-alias-ou-conjunto-em-uso) |
| `To remove it with them, pass --force` no `proxmox firewall ipset remove` | [Conjunto de IP com entradas](#conjunto-de-ip-com-entradas) |
| `a node has no policy of its own` no `proxmox firewall options set` | [Nó sem políticas próprias](#nó-sem-políticas-próprias) |
| `this tool never runs it` no `proxmox_firewall_action` | [Mudança de firewall recusada pelo MCP](#mudança-de-firewall-recusada-pelo-mcp) |
| o servidor não responde mais depois de mudar o `proxmox firewall` | [Perdi o acesso depois de mudar o firewall](#perdi-o-acesso-depois-de-mudar-o-firewall) |
| `proxmox firewall` sai com `7` | [Token que não alcança o firewall](#token-que-não-alcança-o-firewall) |
| `Proxmox lets only root@pam itself` no `proxmox cluster create` ou `node remove` | [Cluster que um token não cria nem altera](#cluster-que-um-token-não-cria-nem-altera) |
| `proxmox cluster join` sempre termina com `2` e um `pvecm add` | [Entrada em cluster que não é enviada](#entrada-em-cluster-que-não-é-enviada) |
| `The cluster has no quorum` no `proxmox cluster status` ou `ha status` | [Cluster sem quórum](#cluster-sem-quórum) |
| `is online: turn it off first`, `is the node of this connection` ou `would have no quorum` no `proxmox cluster node remove` | [Nó que não sai do cluster](#nó-que-não-sai-do-cluster) |
| `no longer has groups in the high availability` no `proxmox ha` | [Grupos que o servidor não tem mais](#grupos-que-o-servidor-não-tem-mais) |
| `error` como estado atual no `proxmox ha resource list` | [Máquina em erro na alta disponibilidade](#máquina-em-erro-na-alta-disponibilidade) |
| a máquina desligou depois de um `proxmox ha resource set` ou `relocate` | [Máquina que a alta disponibilidade desligou](#máquina-que-a-alta-disponibilidade-desligou) |
| `Take them out of it first` no `proxmox ha group remove` | [Grupo da alta disponibilidade em uso](#grupo-da-alta-disponibilidade-em-uso) |
| `which is restricted to its nodes` no `proxmox ha resource migrate` ou `relocate` | [Destino fora do grupo restrito](#destino-fora-do-grupo-restrito) |
| `Proxmox only gave some of the options` no `proxmox cluster options` | [Opções do datacenter incompletas](#opções-do-datacenter-incompletas) |
| `This tool creates no cluster`, `joins no cluster` ou `removes no node` no `proxmox_cluster_action` | [Mudança de cluster recusada pelo MCP](#mudança-de-cluster-recusada-pelo-mcp) |
| `proxmox cluster` ou `proxmox ha` sai com `7` | [Token que não alcança o cluster](#token-que-não-alcança-o-cluster) |
| `There is not enough free space` no `proxmox image upload` | [Envio que não cabe no armazenamento](#envio-que-não-cabe-no-armazenamento) |
| `was created, but is not a template` no `proxmox image template` | [Modelo que parou no meio](#modelo-que-parou-no-meio) |
| `proxmox snippet list` vem vazio por token | [Arquivos de cloud-init que não aparecem](#arquivos-de-cloud-init-que-não-aparecem) |
| `The API of Proxmox does not take snippets` ou `does not give the content` no `proxmox snippet` | [Conteúdo de cloud-init que a API não entrega](#conteúdo-de-cloud-init-que-a-api-não-entrega) |
| a VM ignora o usuário e as chaves do `proxmox guest cloudinit set` | [Usuário e chaves trocados por um arquivo próprio](#usuário-e-chaves-trocados-por-um-arquivo-próprio) |
| `is in use by` no `proxmox snippet remove` | [Arquivo de cloud-init em uso](#arquivo-de-cloud-init-em-uso) |
| `which the files of the node need` numa conexão local | [Conexão local sem permissão para os arquivos](#conexão-local-sem-permissão-para-os-arquivos) |
| `Replacing a file that exists` no `proxmox_files_action` | [Troca de arquivo recusada pelo MCP](#troca-de-arquivo-recusada-pelo-mcp) |
| `is in use` ou `is a disk of the system` no `proxmox disk` | [Disco físico em uso](#disco-físico-em-uso) |
| `Proxmox lets only root@pam itself wipe a disk` no `proxmox disk wipe` | [Limpeza de disco recusada por token](#limpeza-de-disco-recusada-por-token) |
| `is not the disk of the plan` ou `changed after the plan` no `proxmox disk` | [Disco diferente do plano](#disco-diferente-do-plano) |
| `does not report a serial number` no `proxmox disk` | [Disco sem número de série](#disco-sem-número-de-série) |
| `The name is already in use` ou `ZFS keeps the names` no `proxmox disk pool create` | [Nome de pool recusado](#nome-de-pool-recusado) |
| `these machines have disks in it` no `proxmox disk pool remove` | [Pool com discos de máquinas](#pool-com-discos-de-máquinas) |
| `does not see every storage` ou `Give the token VM.Audit` no `proxmox disk pool remove` | [Remoção de pool sem permissão de ver tudo](#remoção-de-pool-sem-permissão-de-ver-tudo) |
| `SMART took too long` no `proxmox disk list` | [Disco sem saúde nem desgaste](#disco-sem-saúde-nem-desgaste) |
| `This tool erases no data` no `proxmox_disks_action` | [Limpeza ou remoção recusada pelo MCP](#limpeza-ou-remoção-recusada-pelo-mcp) |
| `SetupVibe never stops` ou `pass --allow-essential` no `proxmox node service` | [Serviço essencial do nó](#serviço-essencial-do-nó) |
| `its task could not be followed` no `proxmox node service` | [Reinício de serviço sem resultado](#reinício-de-serviço-sem-resultado) |
| `An enterprise repository is on without an active subscription` no `proxmox node update refresh` | [Lista de pacotes que não atualiza](#lista-de-pacotes-que-não-atualiza) |
| `the cluster would be without quorum` no `proxmox node power` | [Energia do nó recusada pelo quórum](#energia-do-nó-recusada-pelo-quórum) |
| `To go on, pass --confirm-name` no `proxmox node power` | [Energia do nó sem o nome digitado](#energia-do-nó-sem-o-nome-digitado) |
| `Restart` diz `yes, for the kernel` no `proxmox node show` | [Reinício pendente que não some](#reinício-pendente-que-não-some) |
| `Only the last 5000 lines` ou `No line to show` no `proxmox node log` | [Registros do nó sem as linhas de um serviço](#registros-do-nó-sem-as-linhas-de-um-serviço) |
| `This needs the privilege` no `proxmox node` | [Administração do nó sem permissão](#administração-do-nó-sem-permissão) |
| `This tool does not restart or turn off a node` no `proxmox_node_action` | [Ação do nó recusada pelo MCP](#ação-do-nó-recusada-pelo-mcp) |
| `There is no data in the period` no `proxmox metrics` | [Histórico de uso sem dado](#histórico-de-uso-sem-dado) |
| `not enough history` no `proxmox metrics forecast` | [Previsão sem número](#previsão-sem-número) |
| `left out` ou `Only the first 200` no `proxmox metrics top` | [Máquinas que faltam nos maiores consumidores](#máquinas-que-faltam-nos-maiores-consumidores) |
| `Each node has its own` no `proxmox metrics storage` | [Armazenamento com o mesmo nome em mais de um nó](#armazenamento-com-o-mesmo-nome-em-mais-de-um-nó) |
| `This needs the privilege` no `proxmox metrics` | [Histórico de uso sem permissão](#histórico-de-uso-sem-permissão) |
| `Ansible is not installed` | [Ansible que não está instalado](#ansible-que-não-está-instalado) |
| `has no key in the vault` ou `does not open` no `ansible` | [Chave do Ansible ausente ou errada](#chave-do-ansible-ausente-ou-errada) |
| `refused`, `down` ou `failed` no `ansible ping` | [Máquina do Ansible que não responde](#máquina-do-ansible-que-não-responde) |
| `is not the known one`, `is not known yet` ou `! refused` em `machines` | [Máquina com identidade SSH trocada](#máquina-com-identidade-ssh-trocada) |

## Sudo sem senha

**Sintoma.** O `auto` para com `sudo asks for a password. auto needs
passwordless sudo` mesmo num terminal. `init`, `migrate` e `shell apply` param
com `sudo asks for a password and there is no terminal to type it` quando não
há terminal para digitar a senha.

**Causa.** Todo passo privilegiado roda com `sudo -n`. O `auto` exige a regra
sem senha desde o começo e não abre prompt. `init`, `migrate` e `shell apply`
pedem a senha uma vez num terminal e seguem com as credenciais em cache; sem
terminal, param antes de alterar a máquina.

**Comando.** Crie a regra do SetupVibe para o usuário de trabalho. Num
terminal, `sudo -v` antes mantém a credencial em cache, e o `sudo -n` da
execução seguinte passa:

```bash
{{bin}} user nopasswd deploy
sudo -v && {{bin}} auto --user deploy
{{bin}} auto --user deploy --keep-nopasswd
```

Para retirar a regra depois:

```bash
{{bin}} user nopasswd deploy --remove
```

**Exit code.** 13 (`SUDO_PASSWORD`). O `auto` com `--keep-nopasswd` mantém a
regra temporária que ele mesmo criou.

## Outra execução em andamento

**Sintoma.** `✗ Another SetupVibe run is in progress.`

**Causa.** O `auto` grava o PID em `~/.setupvibe/run.lock` e só uma execução
altera a máquina por vez. Um lock de processo que já morreu é assumido
automaticamente; um lock de processo vivo recusa a segunda execução.

**Comando.** Confira o PID e espere, ou remova o lock quando o dono não existe
mais:

```bash
cat ~/.setupvibe/run.lock
ps -p "$(cat ~/.setupvibe/run.lock)"
rm ~/.setupvibe/run.lock
```

**Exit code.** 30 (`LOCKED`).

## Proxy e CA

**Sintoma.** Download, `apt`, `mise`, `npm` ou `pip` falham com erro de TLS ou
de certificado, e o mesmo endereço abre no navegador.

**Causa.** A rede corporativa exige proxy, uma CA própria ou as duas coisas. O
binário repassa `HTTPS_PROXY`, `HTTP_PROXY`, `NO_PROXY` e `ALL_PROXY` aos
comandos, inclusive os que rodam com `sudo`, e exporta `SETUPVIBE_CA_FILE` para
Node, Bun, curl, Git, Python e pip.

**Comando.** Passe a CA e o proxy na execução, ou grave os dois no
`~/.setupvibe/config.json` para valer sempre:

```bash
{{bin}} auto --ca-file /etc/ssl/certs/corp.pem --cache-dir /srv/setupvibe-cache
HTTPS_PROXY=http://proxy.company:3128 {{bin}} install node
cat ~/.setupvibe/config.json
$EDITOR ~/.setupvibe/config.json
```

O bloco do `config.json` fica assim:

```json
{ "network": { "caFile": "/etc/ssl/certs/corp.pem", "cacheDir": "/srv/setupvibe-cache" } }
```

**Exit code.** 5 (`NETWORK_OR_API`) quando a falha de TLS vira falha de
download. Uma CA aceita só por uma ferramenta costuma aparecer como falha de
passo, com 10 (`PARTIAL`).

## Rede e relógio

**Sintoma.** `✗ github.com unreachable` no `auto`, ou uma checagem que avisa
que o relógio está mais de cinco minutos fora.

**Causa.** Todo download do SetupVibe vem do GitHub. Sem rede, o `init` e o
`auto` param na checagem. Com relógio fora, TLS e soma de verificação falham
mesmo com rede boa.

**Comando.** Confira DNS, proxy e relógio, e use o cache quando a máquina não
tem saída:

```bash
{{bin}} system
{{bin}} auto --skip-network-check --cache-dir /srv/setupvibe-cache
sudo timedatectl set-ntp true
```

Com o cache quente, um download fixado no inventário instala sem rede. O
`--skip-network-check` pula só a checagem de rede e relógio, não os downloads.

**Exit code.** 5 (`NETWORK_OR_API`) para a rede, 1 (`GENERIC_ERROR`) para o
relógio fora da tolerância.

## Disco

**Sintoma.** `✗ 3.2 GB free, 10 GB needed`.

**Causa.** O `init` e o `auto` exigem 10 GB livres na pasta do usuário. É o espaço para os runtimes, os
caches e os downloads.

**Comando.** Libere espaço e rode de novo. Para ver o que ocupa a pasta:

```bash
df -h ~
du -sh ~/* | sort -h | tail
{{bin}} auto --cache-dir /other/disk/setupvibe-cache
```

**Exit code.** 14 (`DISK_SPACE`). Mover o cache para outro disco reduz a
necessidade de espaço na pasta do usuário.

## Ferramenta de outro gerenciador

**Sintoma.** Um item aparece com status `other` no `list` e na TUI, e a versão
instalada não é a fixada. O `doctor` mostra
`the command in PATH comes from /usr/bin/... not from mise`.

**Causa.** O SetupVibe instala pelo mise nas pastas dele e não sobrescreve uma
ferramenta que veio do APT, Homebrew, npm ou do instalador do fornecedor. Ele
mostra de onde vem a cópia atual e instala a dele ao lado.

**Comando.** Escolha uma das saídas: remover a outra cópia, ou pôr os shims do
mise na frente no PATH.

```bash
{{bin}} list --check
command -v node
{{bin}} install node
{{bin}} doctor
```

**Exit code.** 0 quando a instalação ao lado termina. Uma falha de item aparece
como 10 (`PARTIAL`), e `doctor` com achado fail devolve 3 (`CONFIG`).

## Falha parcial

**Sintoma.** `✗ 3 of 42 steps failed. Log: ~/.setupvibe/logs/...`

**Causa.** Um passo que falha não interrompe os outros. O resultado fica no log
da execução e em `~/.setupvibe/last-run.json`, com status por item.

**Comando.** Leia a falha no log, corrija a causa e repita só o que faltou:

```bash
{{bin}} doctor
{{bin}} install node python --force
{{bin}} check
tail -n 40 "$(ls -t ~/.setupvibe/logs/*.log | head -1)"
```

**Exit code.** 10 (`PARTIAL`). O resto do plano ficou aplicado; não é preciso
recomeçar do zero. A TUI mostra os mesmos eventos no módulo Logs.

## SetupVibe 1 no Omarchy

Use as [notas de migração](migration.md) para acrescentar a integração do Bash.

## Reinício pendente

**Sintoma.** O `auto` termina com `! Restart needed` e exit code 20.

**Causa.** O Linux cria `/var/run/reboot-required` quando um pacote exige
reinício. O `auto` não reinicia sozinho sem `--reboot`.

**Comando.** Reinicie e rode de novo, ou peça a retomada automática:

```bash
test -f /var/run/reboot-required && echo "restart pending"
{{bin}} auto --reboot
```

**Exit code.** 20 (`REBOOT_PENDING`). Com `--reboot`, o `auto` instala uma
unidade systemd de execução única que retoma o plano depois do reinício.

## Container publicado em todas as interfaces

**Sintoma.** O `doctor` avisa
`containers publish ports on every interface: portainer 0.0.0.0:9443->9443/tcp`.

**Causa.** O Docker escreve as próprias regras de iptables e não passa pelo
UFW. Um `-p 9443:9443` fica aberto para a internet, mesmo com o firewall
ligado.

**Comando.** Publique na interface local e alcance o serviço por SSH ou
Tailscale:

```bash
docker ps --format '{{.Names}}  {{.Ports}}'
docker run -d --name app -p 127.0.0.1:8080:8080 my/image
```

**Exit code.** 0 no `doctor` quando é o único achado, porque é aviso; 3
(`CONFIG`) quando há um achado de nível fail junto.

## Aliases que não foram criados

**Sintoma.** O `doctor` avisa
`aliases not defined because a command has the same name: dc (/usr/bin/dc)`.

**Causa.** Cada alias passa por `_sv_alias`, que só define o nome quando nenhum
alias, função ou comando instalado responde por ele. A sua configuração e os
programas reais têm prioridade.

**Comando.** Confira quem responde ao nome e escolha outro no arquivo `.local`:

```bash
type dc
{{bin}} doctor
echo 'alias dcx="docker compose"' >> ~/.zshrc.local
exec $SHELL -l
```

**Exit code.** 0, porque o achado é aviso.

## PHP sem JPEG ou WebP no GD

**Sintoma.** `imagejpeg()` ou `imagewebp()` não existem, o `check php` falha
com `GD without JPEG, WebP` e o `doctor` avisa
`PHP 8.6.0 was built without JPEG, WebP in GD`.

**Causa.** O PHP foi compilado antes de o SetupVibe passar
`PHP_EXTRA_CONFIGURE_OPTIONS="--with-jpeg --with-webp --with-freetype"` ao
mise no Linux. O `update` não recompila uma versão já instalada.

**Comando.** O `doctor --fix` recompila a versão instalada com as três opções,
o que leva alguns minutos, e grava de novo `memory_limit = 2G` no
`conf.d/php.ini` da instalação. Uma linha `memory_limit` escrita por você
nesse arquivo continua valendo.

```bash
{{bin}} doctor --fix --dry-run
{{bin}} doctor --fix
"$HOME/.setupvibe/omarchy/mise/installs/php/8.6.0/bin/php" -r 'var_dump(function_exists("imagejpeg"), function_exists("imagewebp"));'
```

**Exit code.** 10 (`PARTIAL`) no `check php` enquanto o GD estiver incompleto;
0 no `doctor`, porque o achado é aviso.

## settings.json inválido

**Sintoma.** `✗ ~/.setupvibe/settings.json does not contain valid JSON.` ou
`✗ "tui.theme" accepts only: night, day; got "dusk".`

**Causa.** O arquivo é JSON com dois espaços de indentação, e os valores de
enum e boolean passam pela conversão do schema antes de serem gravados.

**Comando.** Leia o arquivo, corrija o valor ou volte ao padrão:

```bash
{{bin}} config list
{{bin}} config schema
{{bin}} config unset tui.theme
{{bin}} config set tui.theme night
```

**Exit code.** 3 (`CONFIG`). Um erro de permissão no arquivo devolve 7
(`PERMISSION`).

## Estado de versão mais nova

**Sintoma.** `config.json uses schema 2, newer than this SetupVibe (1). Run:
{{bin}} upgrade`, com o nome do binário em execução.

**Causa.** Um binário mais novo gravou o arquivo de estado. O binário antigo
recusa ler um formato que não conhece, em vez de corromper o arquivo.

**Comando.** Atualize o binário; os arquivos de estado continuam válidos.

```bash
{{bin}} upgrade --check
{{bin}} upgrade
```

**Exit code.** A recusa acontece no início de qualquer command e aparece no
stderr; o `upgrade` devolve 0 quando conclui.

## Ferramenta MCP devolve isError

**Sintoma.** Uma tool MCP devolve `isError: true` e o agente não sabe se a
operação rodou.

**Causa.** `isError` aparece quando o exit code do CLI não é zero ou quando a
tool recusa a chamada. `doctor` com achado fail devolve 3, `check` com item fora
da versão devolve 10, `install` sem `init` devolve 3, e `remove` e `migrate` sem
`confirm` devolvem 2 sem rodar nada.

**Comando.** Leia `exitCode` e `data` antes de `isError`, confira o log da
execução e use o CLI quando a correção exige confirmação no terminal:

```bash
{{bin}} mcp --list
{{bin}} doctor
{{bin}} tui --tab logs
```

**Exit code.** O mesmo da operação: 2 na recusa local, 3 em configuração ou
`doctor` com fail, 10 em falha parcial e 13 quando o `sudo` pede senha. A tool
não altera o code.

## Sem terminal

**Sintoma.** Um script roda `{{bin}}` sem argumentos e recebe a ajuda com exit
code 2. O `tui` num pipe devolve 8.

**Causa.** Sem argumentos, o binário abre a TUI apenas num terminal
interativo. Num pipe, ele imprime a ajuda e sai com 2 para não travar. O
command `tui` exige stdin e stdout em TTY e devolve 8 fora disso.

**Comando.** Use o CLI com `--json`, que é o caminho para scripts e agentes:

```bash
{{bin}} system --json
{{bin}} list --json
```

**Exit code.** 2 (`USAGE`) para o binário sem argumentos num pipe; 8
(`NO_TTY`) para `tui`.

## Edição ausente ou incompatível

Execute `setupvibe <edition> <command>` para escolher a edição naquela
execução. Sem o prefixo, o CLI usa a edição salva e a informa em stderr.
Sem edição explícita ou salva, os comandos da edição saem com código 15
(`EDITION_REQUIRED`). Sem edição salva, o Windows usa a edição `windows` e o macOS usa a `macos`. Rode `setupvibe edition set <edition>` para gravar a
escolha. Na TUI, use `E` para abrir o menu de edições. Omarchy exige Omarchy e Server exige Linux.

## Comando fora do PATH

**Sintoma.** Um item passa no `check`, mas o comando não responde pelo nome num
terminal novo. O `doctor` mostra o achado `omarchy-path-<id>`, de nível aviso,
com a correção `{{bin}} install <id>`.

**Causa.** Na Omarchy, o mise do SetupVibe grava os itens em
`~/.setupvibe/omarchy/mise`, fora do `PATH`. Os CLIs da categoria `promovaweb`
e o `pnpm` respondem pelos links criados em `~/.local/bin`, que o bloco do
`~/.bashrc` põe na frente do `PATH`. `php`, `composer` e `laravel` só ganham
link quando `omarchy.exposePhp` está ligada (padrão `true`). Um arquivo comum
em `~/.local/bin` não é sobrescrito: o passo avisa e mantém o arquivo.

**Comando.** Refaça os links do item, ligue a preferência nos três itens do PHP
e abra um shell novo:

```bash
{{bin}} doctor
{{bin}} install clickupfy
{{bin}} config set omarchy.exposePhp true
{{bin}} install php
{{bin}} install laravel-installer
exec $SHELL -l
```

Para preservar outro PHP, desligue a preferência e use o PHP do SetupVibe pelo
`mise exec`:

```bash
{{bin}} config set omarchy.exposePhp false
{{bin}} install php
MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" mise exec php@8.6.0 -- php --version
```

**Exit code.** 0 quando o link é criado ou o item passa; 10 (`PARTIAL`) quando
um passo falha.

## Check de `php-build-deps`

**Sintoma.** `{{bin}} check php-build-deps` falha no Omarchy e a saída cita os
pacotes ausentes, como `re2c`.

**Causa.** O check do item usa `pacman -T` com a lista de pacotes de
compilação do PHP. Os pacotes faltantes são nomeados na saída; os instalados
não aparecem.

**Comando.** Confira a lista do item, instale os pacotes citados com
`omarchy pkg add` ou repita o item pelo SetupVibe e rode o `doctor`:

```bash
{{bin}} show php-build-deps
{{bin}} check php-build-deps
{{bin}} install php-build-deps
{{bin}} doctor
```

**Exit code.** 10 (`PARTIAL`) no `check` enquanto faltar pacote; 0 quando todos
os pacotes estão instalados.

## PATH e bloco do shell

**Sintoma.** `! ~/.local/bin is not in this shell's PATH yet`, ou
`! the SetupVibe shell block is missing`. Um comando instalado não é
encontrado. Dentro da unit do systemd, a mensagem é
`! ~/.local/bin is not in the service unit's PATH`.

**Causa.** O bloco do shell é gravado entre `# >>> setupvibe >>>` e
`# <<< setupvibe <<<` e só passa a valer num shell novo. O `doctor --fix`
converte os arquivos do SetupVibe 1 e recria o bloco e a pasta. Dentro do
serviço, o PATH vem do `Environment=PATH=` da unit, e uma unit gravada por
versão anterior não tem `~/.local/bin` nem os shims do mise.

**Comando.** Aplique o bloco e abra um shell novo:

```bash
{{bin}} doctor --fix
{{bin}} shell apply
exec $SHELL -l
```

Dentro do serviço, regrave a unit para o PATH novo valer:

```bash
{{bin}} service install --yes
{{bin}} service status
```

**Exit code.** 0 quando o bloco é reaplicado; 10 (`PARTIAL`) quando algum passo
do plano falha.

## PIN do serviço esquecido ou entrada travada

**Sintoma.** A tela de entrada do serviço responde `Wrong PIN.`; depois de 5 tentativas do mesmo endereço em 15 minutos, `Too many failed attempts from this address` (HTTP 429); depois de 20 PINs errados em uma hora vindos de qualquer endereço, `login_locked` (HTTP 423) para todos.

**Causa.** O PIN não confere, ou um dos limites foi atingido. O limite do endereço conta juntas as falhas de login, de código de configuração e de PIN atual, e libera quando a falha mais antiga sai da janela de 15 minutos. A trava global dura 15 minutos e aparece em `{{bin}} service status` (linha `Entry`, campo `loginLock`).

**Comando.** No terminal da máquina, como o usuário que roda o serviço (root na edição Server), defina um PIN novo de 6 dígitos. Todas as sessões são encerradas e a entrada é destravada; estatísticas, configurações, a chave da API e a URL do MCP continuam:

```bash
{{bin}} service reset-pin
printf '%s\n' "$NOVO_PIN" | {{bin}} service reset-pin --pin-stdin
```

**Exit code.** 6 (`NOT_FOUND`) sem conta criada, 2 (`USAGE`) sem terminal e
sem `--pin-stdin`, com PINs diferentes, PIN sem 6 dígitos ou PIN fraco, 7 (`PERMISSION`) sem
permissão de escrita em `service.db`.

## Código de configuração do serviço

**Sintoma.** A primeira tela do serviço pede um código de configuração, ou a
API responde 409 `setup_required`.

**Causa.** A conta ainda não foi criada. O código é mostrado só no terminal da
máquina, para que ninguém na rede crie a conta antes de você.

**Comando.** Leia o código na saída de `service run` (ou no journal da unit) ou
peça de novo:

```bash
{{bin}} service status
{{bin}} service status --json | jq -r .data.setupCode
```

**Exit code.** Nenhum: `service status` sai com 0. Um código errado na tela
conta no limite de 5 tentativas por endereço em 15 minutos.

## Pacote npm barrado pela política do mise (aube)

**Sintoma.** A instalação de um item `npm:` falha com `refusing to add ...`
(menos de 1000 downloads semanais), `trust downgrade for ...`
(`trustPolicy=no-downgrade`) ou `aube install failed: ...`, ou `mise ls` marca
um item como `missing` depois de misturar execuções com e sem opções.

**Causa.** O instalador `aube` do mise exige `allow_low_downloads=true` para
pacotes com poucos downloads e `trust_policy_excludes=<pacote>@<versão>` quando
uma versão recente não traz o atestado de origem de versões antigas. Os itens
`@promovaweb/*` do inventário já enviam essas opções de forma idêntica no
`install`, no `update`, no `check` e no `remove`, e o log, a TUI e o painel web
mostram a causa real e a orientação informadas pelo mise.

**Comando.** Reinstale o item pelo SetupVibe para alinhar o diretório do mise
com as opções do inventário:

```bash
{{bin}} install specsfy --force
{{bin}} check specsfy
```

**Exit code.** 0 quando o item passa na conferência; 10 (`PARTIAL`) quando
algum passo falha.

## Servidor conectado sem permissão

**Sintoma.** `proxmox connection test` começa com `!` e diz `but the token has no permission to see what is there`; a web e a TUI mostram o servidor **Sem permissão**, e a lista de VMs vem vazia.

**Causa.** O token entra, mas não tem papel em `/`. Um token com separação de privilégios só tem o que recebeu ele mesmo; sem separação, ele tem o que o usuário dono tem. O SetupVibe lê isso das permissões do próprio token, sem pedir nada a mais.

**Comando.** A saída já traz o comando com o ID do token, para rodar no shell do Proxmox. `PVEAuditor` só deixa ver; `PVEAdmin` deixa ver e gerenciar as máquinas, mas não desliga o nó nem muda a rede dele, os usuários ou as permissões. Pelo painel: **Datacenter → Permissões → Adicionar → Permissão de token de API**, caminho `/`.

```bash
pveum acl modify / --tokens 'panel@pve!setupvibe' --roles PVEAuditor
{{bin}} proxmox connection test home
```

Quando o próprio usuário também não tem o papel, a saída traz uma segunda linha com `--users`. O valor do token nunca aparece.

**Exit code.** 0: a conexão funciona, só falta a permissão.

## Ação recusada nesta máquina

**Sintoma.** Desligar, parar, reiniciar, suspender, voltar um snapshot com a VM ligada ou migrar com reinício sai com `is the VM where SetupVibe runs`. Num lote ou numa ação no nó, ela fica de fora com o motivo **esta máquina**.

**Causa.** O MAC de uma placa da VM é o de uma placa desta máquina: o SetupVibe roda nela. Se ela parar, o painel cai e, desligada, só volta pelo Proxmox.

**Comando.** Faça sozinha, pela web, pela CLI ou pela TUI, digitando o nome dela. Pelo MCP e pelos lotes não há como.

```bash
{{bin}} proxmox guest shutdown 100 --this-machine panel-vm --dry-run
```

**Exit code.** 2 (`USAGE`), com `details.reason` igual a `this-machine`.

## Servidor Proxmox recusado

**Sintoma.** Um command `proxmox` sai com `refused the API token`, `lacks permission`, `is not trusted`, `expired` ou `This user cannot run pvesh as root`.

**Causa.** Nessa ordem: o token foi apagado ou o segredo mudou; falta um privilégio ao token; o servidor usa o certificado que o Proxmox cria sozinho, ou o certificado venceu; ou, no modo local, o usuário não é root e não tem regra de sudo para o `pvesh`.

**Comando.** Teste a conexão para ver a causa. No caso do token, confira no Proxmox se ele existe e tem os privilégios `VM.Audit`, `VM.PowerMgmt`, `Datastore.Audit` e `Sys.Audit`. Snapshots, clone, remoção, backups e migração pedem também `VM.Snapshot`, `VM.Clone`, `VM.Allocate`, `VM.Backup`, `VM.Migrate`, `Datastore.AllocateSpace` e, no clone e na restauração a partir do Proxmox VE 8, `SDN.Use`. Criar máquinas, mudar a configuração e adicionar, aumentar ou remover discos pedem ainda `VM.Config.Disk`, `VM.Config.CPU`, `VM.Config.Memory`, `VM.Config.Network`, `VM.Config.HWType` e `VM.Config.Options`. Placas de rede pedem `VM.Config.Network` e, a partir do Proxmox VE 8, `SDN.Use`. Abrir o console de uma máquina pede `VM.Console` nela, e abrir o shell de um nó, `Sys.Console` no nó. Mudar, aplicar ou descartar a rede de um nó pede `Sys.Modify` em `/nodes/<nó>`. Criar, alterar e remover armazenamentos pedem `Datastore.Allocate` em `/storage`, e `VM.Audit` mostra as máquinas que os usam. Mudar usuários e tokens pede `User.Modify` em `/access/groups`, criar ou remover usuário pede também `Realm.AllocateUser` em `/access/realm/<realm>`, mudar grupos, `Group.Allocate` em `/access/groups`, mudar papéis, `Sys.Modify` em `/access`, e dar ou tirar permissão, `Permissions.Modify` no caminho. Ler o firewall do datacenter pede `Sys.Audit` em `/`, e mudá-lo, `Sys.Modify` em `/`; num nó, os mesmos em `/nodes/<nó>`, com `Sys.Syslog` para o log; numa máquina, `VM.Audit` para ler, `VM.Config.Network` para mudar e `VM.Console` para o log. Ler o cluster e a alta disponibilidade pede `Sys.Audit` em `/`; mudar as opções do datacenter, também `Sys.Modify` em `/`, e mudar a alta disponibilidade, `Sys.Console` em `/`. Trocar a mídia de CD pede `VM.Config.CDROM`. Mudar o cloud-init e refazer a imagem pedem `VM.Config.Cloudinit`, e adicionar ou remover a unidade pede também `VM.Config.CDROM`. Mudar a ordem de boot e mover discos pedem `VM.Config.Disk`, e mover pede também `Datastore.AllocateSpace` no destino. Baixar imagens pede `Datastore.AllocateTemplate` e, por endereço, também `Sys.AccessNetwork` no nó; apagar imagens e ver ou apagar arquivos de cloud-init pedem `Datastore.Allocate`. Enviar uma imagem pede `Datastore.AllocateTemplate`. Criar um modelo pede `VM.Allocate`, `VM.Config.*`, `Datastore.AllocateSpace` e `SDN.Use`, e escolher os arquivos próprios de uma VM, `VM.Config.Cloudinit` e `Datastore.AllocateSpace` no armazenamento deles. Ver os discos, o SMART e os pools de um nó pede `Sys.Audit` em `/`. Inicializar um disco, criar e remover um pool pedem também `Sys.Modify` em `/`, e registrar ou tirar o armazenamento dele, `Datastore.Allocate` em `/storage`. Limpar um disco não funciona por token. Ler um nó, com os serviços, as atualizações e as tarefas, pede `Sys.Audit` em `/nodes/<nó>`; os registros do sistema, `Sys.Syslog`; agir sobre um serviço, a lista e as notas de pacotes, o DNS e o fuso, `Sys.Modify`; reiniciar e desligar o nó, `Sys.PowerMgmt`. Criar, alterar e apagar agendamentos de backup pedem `Sys.Modify` em `/`; criar e alterar pedem também `Datastore.Allocate` no armazenamento. Rodar um agendamento pede `VM.Backup` e `Datastore.AllocateSpace` e, quando ele tem retenção própria, também `Datastore.Allocate`. Sem `VM.Backup` e `Datastore.AllocateSpace`, a lista de backups vem vazia, sem erro. Quando o segredo mudou, ou para aceitar o certificado numa rede de confiança, edite a conexão. Os dados novos são testados antes de gravar, e o nome, o histórico e as rotas continuam os mesmos:

```bash
{{bin}} proxmox connection test casa
{{bin}} proxmox connection edit casa --token-env PVE_TOKEN
{{bin}} proxmox connection edit casa --insecure
```

No modo local, rode como root ou libere o `pvesh` no sudoers com `<user> ALL=(root) NOPASSWD: /usr/bin/pvesh`.

**Exit code.** 5 (`NETWORK_OR_API`) para token recusado, certificado ou rede; 7 (`PERMISSION`) sem permissão; 4 (`CREDENTIALS`) quando o segredo não está mais no cofre.

## Snapshot recusado pelo armazenamento

**Sintoma.** `proxmox snapshot create` termina com `snapshot feature is not available`.

**Causa.** Um disco da máquina está num armazenamento que não aceita snapshots, como o LVM comum ou um disco `raw` numa pasta.

**Comando.** Veja em que armazenamento está cada disco e o tipo dele:

```bash
{{bin}} proxmox guest show 100
{{bin}} proxmox storage
```

Mova o disco para um armazenamento que aceite snapshots, como LVM-thin ou ZFS, com `{{bin}} proxmox guest disk move 100 --disk scsi0 --storage ssd`, e repita. Numa pasta, use `--format qcow2`. Se não der para mover, faça um backup antes da mudança com `{{bin}} proxmox backup create 100`.

**Exit code.** `5`.

## Clone que passa do tempo

**Sintoma.** `proxmox guest clone` termina com `The clone did not finish in 600 s, but it continues in Proxmox`.

**Causa.** A cópia dos discos demorou mais do que `--timeout`. A tarefa não foi cancelada.

**Comando.** Não repita o clone, para não criar uma segunda cópia. Acompanhe no Proxmox a tarefa com o UPID da mensagem e depois confira a máquina nova:

```bash
{{bin}} proxmox guests
```

No próximo clone de um disco grande, aumente a espera, como em `--timeout 3600`.

**Exit code.** `5`.

## Remoção recusada com a máquina ligada

**Sintoma.** `proxmox guest remove` termina com `shut it down before removing it`.

**Causa.** Só uma máquina desligada pode ser removida. Uma VM pausada ou suspensa também é recusada.

**Comando.** Desligue a máquina, veja no plano os discos que serão apagados e remova:

```bash
{{bin}} proxmox guest shutdown 100 --yes
{{bin}} proxmox guest remove 100 --dry-run
{{bin}} proxmox guest remove 100 --confirm 100
```

**Exit code.** `2`.

## Backup recusado pelo armazenamento

**Sintoma.** `proxmox backup create` termina com `The Proxmox task failed: job errors`.

**Causa.** O motivo fica no log da tarefa, no Proxmox. Os mais comuns são falta de espaço e o limite de backups do armazenamento, que aparece como `There is a max backup limit`. O SetupVibe não apaga backups antigos para abrir lugar.

**Comando.** Abra no Proxmox a tarefa com o UPID da mensagem. Depois veja o espaço livre e apague um backup que não serve mais:

```bash
{{bin}} proxmox storage
{{bin}} proxmox backup list --vmid 100
{{bin}} proxmox backup remove local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --dry-run
{{bin}} proxmox backup remove local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --confirm local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst
```

Você também pode escolher outro armazenamento com `--storage` ou aumentar o limite no Proxmox.

**Exit code.** `5`.

## Backup com o mesmo volume em dois nós

**Sintoma.** `proxmox backup restore` ou `proxmox backup remove` termina com `exists on more than one node`.

**Causa.** Dois nós têm um armazenamento local com o mesmo nome e um backup com o mesmo volume. O pedido não diz qual dos dois usar.

**Comando.** Veja os nós na coluna `NODE` e restaure ou apague pelo Proxmox, no nó certo:

```bash
{{bin}} proxmox backup list --storage local
```

**Exit code.** `2`.

## Backup ou restauração que passa do tempo

**Sintoma.** O command termina com `The backup did not finish in 1800 s, but it continues in Proxmox` ou `The restore did not finish in 1800 s, but it continues in Proxmox`.

**Causa.** A cópia dos discos demorou mais do que `--timeout`. A tarefa não foi cancelada.

**Comando.** Não repita o pedido: uma segunda restauração criaria outra máquina. Acompanhe no Proxmox a tarefa com o UPID da mensagem e depois confira o resultado:

```bash
{{bin}} proxmox backup list --vmid 100
{{bin}} proxmox guests
```

Na próxima cópia de um disco grande, aumente a espera, como em `--timeout 7200`.

**Exit code.** `5`.

## Horário de agendamento recusado

**Sintoma.** `proxmox backup job create` ou `update` termina com uma mensagem do Proxmox sobre o horário, como `invalid calendar event`.

**Causa.** O horário vai para o Proxmox como você escreveu, e o plano não o confere. Use o formato de calendário dele, com os dias em inglês: `mon..fri 02:00`, `sat 03:00` ou `daily`.

**Comando.** Repita com aspas em volta do horário:

```bash
{{bin}} proxmox backup job update backup-1a2b3c4d-5e6f --schedule 'mon..fri 02:00' --dry-run
{{bin}} proxmox backup job update backup-1a2b3c4d-5e6f --schedule 'mon..fri 02:00' --yes
```

Nada foi gravado na tentativa recusada.

**Exit code.** `5`.

## Agendamento de backup que não roda

**Sintoma.** Passou do horário e não apareceu backup novo.

**Causa.** O agendamento está desligado, está preso a um nó que não tem as máquinas, ou a tarefa rodou e falhou.

**Comando.** Veja o estado, o nó e as máquinas cobertas. Ligue o agendamento ou tire o nó:

```bash
{{bin}} proxmox backup job show backup-1a2b3c4d-5e6f
{{bin}} proxmox backup job update backup-1a2b3c4d-5e6f --enable --yes
{{bin}} proxmox backup job update backup-1a2b3c4d-5e6f --clear node --yes
```

Se o estado e as máquinas estão certos, abra no Proxmox a tarefa daquele horário: o log diz o motivo da falha. O horário segue o relógio do servidor, e a próxima execução aparece em UTC.

**Exit code.** nenhum; os commands saem com `0`.

## Backup apagado ou mantido pela retenção

**Sintoma.** Um backup antigo sumiu depois de uma execução, ou os antigos continuam lá mesmo com uma retenção curta.

**Causa.** A cada execução, o Proxmox apaga os backups da máquina que passam da retenção do agendamento ou, sem ela, da retenção do armazenamento. Os backups protegidos nunca são apagados por ela.

**Comando.** Veja a retenção, proteja o backup que precisa ficar ou aumente a quantidade. Para liberar um protegido, tire a proteção:

```bash
{{bin}} proxmox backup job show backup-1a2b3c4d-5e6f
{{bin}} proxmox backup update local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --protected true --yes
{{bin}} proxmox backup job update backup-1a2b3c4d-5e6f --keep-daily 14 --dry-run
{{bin}} proxmox backup update local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --protected false --confirm local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst
```

Um backup já apagado não volta.

**Exit code.** nenhum; os commands saem com `0`.

## Máquina sem backup fora da lista

**Sintoma.** Uma máquina não recebe backup automático e não aparece em `proxmox backup uncovered`.

**Causa.** O Proxmox conta também os agendamentos desligados. A máquina que só está num deles não entra na lista. Uma máquina que o token não pode ler com `VM.Audit` também fica de fora.

**Comando.** Procure os agendamentos desligados e ligue o que cobre a máquina:

```bash
{{bin}} proxmox backup uncovered
{{bin}} proxmox backup job list
{{bin}} proxmox backup job update backup-1a2b3c4d-5e6f --enable --yes
```

**Exit code.** nenhum; os commands saem com `0`.

## Migração recusada

**Sintoma.** `proxmox guest migrate` termina com `has local disks`, `has the local CD` ou `has one node only`.

**Causa.** Nessa ordem: a VM tem discos que só existem no nó atual; a VM tem uma imagem de CD num armazenamento local; ou o servidor não faz parte de um cluster com outro nó.

**Comando.** Veja os nós e os discos no plano. Com discos locais, aceite a cópia deles:

```bash
{{bin}} proxmox nodes
{{bin}} proxmox guest migrate 100 --target pve2 --dry-run
{{bin}} proxmox guest migrate 100 --target pve2 --with-local-disks --yes
```

Com um CD local, tire a imagem com `{{bin}} proxmox guest media 100 --eject` e repita. Com um nó só, faça o backup da máquina e restaure no outro servidor.

**Exit code.** `2`.

## ISO ou template que não aparece

**Sintoma.** `proxmox image list` não mostra a imagem, ou a criação termina com `There is no ISO` ou `There is no template`.

**Causa.** A imagem não está num armazenamento ativo do nó, o armazenamento não aceita esse conteúdo, ou o token não tem `Datastore.Audit` nele.

**Comando.** Veja o que o nó alcança e a coluna `CONTENT` do armazenamento, que precisa ter `iso` para ISOs ou `vztmpl` para templates:

```bash
{{bin}} proxmox image list --node pve1
{{bin}} proxmox storage --node pve1
```

Se a imagem não existe, baixe com `{{bin}} proxmox image download`. Para enviar um arquivo do seu computador, use `{{bin}} proxmox image upload`. Passe o volume inteiro, como `local:iso/debian-13.iso`.

**Exit code.** `6` na criação; a lista vazia sai com `0`.

## Armazenamento que não aceita o disco

**Sintoma.** `proxmox vm create` ou `proxmox ct create` termina com `does not take`.

**Causa.** O armazenamento não guarda esse tipo de disco. Uma VM precisa de `images` no conteúdo, e um container, de `rootdir`. O `local` costuma guardar só ISOs, templates e backups.

**Comando.** Escolha um armazenamento com o conteúdo certo. A mensagem cita os que servem:

```bash
{{bin}} proxmox storage --node pve1
{{bin}} proxmox vm create --node pve1 --name web --storage local-lvm --disk 32 --dry-run
```

Você também pode liberar o conteúdo no Proxmox, em **Datacenter** e **Storage**.

**Exit code.** `2`.

## ID de máquina em uso

**Sintoma.** A criação termina com `is already in use`.

**Causa.** O número de `--vmid` é de outra máquina. Num cluster, o ID vale para todos os nós.

**Comando.** Veja os números usados e escolha outro, ou deixe `--vmid` de fora para usar o próximo livre:

```bash
{{bin}} proxmox guests
{{bin}} proxmox vm create --node pve1 --name web --storage local-lvm --disk 32 --dry-run
```

**Exit code.** `2`.

## Bridge inexistente no nó

**Sintoma.** A criação termina com `No bridge`, ou `proxmox bridges` vem vazio.

**Causa.** O nó não tem uma bridge com esse nome: sem `--bridge`, vale `vmbr0`. A partir do Proxmox VE 8, a lista também vem vazia quando o token não tem `SDN.Use` nem `SDN.Audit`.

**Comando.** Veja as bridges do nó e use uma delas:

```bash
{{bin}} proxmox bridges --node pve1
{{bin}} proxmox vm create --node pve1 --name web --storage local-lvm --disk 32 --bridge vmbr1 --dry-run
```

Se o nó não tem nenhuma, crie uma com `{{bin}} proxmox network create` e aplique com `{{bin}} proxmox network apply`.

**Exit code.** `6` na criação; a lista vazia sai com `0`.

## Criação que falha ou passa do tempo

**Sintoma.** A criação termina com `The Proxmox task failed` ou `The creation did not finish in 600 s, but it continues in Proxmox`.

**Causa.** No primeiro caso, o Proxmox recusou a criação durante a tarefa, quase sempre por falta de espaço. No segundo, ela demorou mais do que `--timeout` e não foi cancelada.

**Comando.** Abra no Proxmox a tarefa com o UPID da mensagem. Antes de repetir, confira se a máquina já existe, para não criar duas:

```bash
{{bin}} proxmox guests
{{bin}} proxmox storage --node pve1
```

Num armazenamento lento, aumente a espera, como em `--timeout 1800`.

**Exit code.** `5`.

## Container sem chave pública

**Sintoma.** O container foi criado e liga, mas não há senha nem acesso por SSH.

**Causa.** O SetupVibe não define senha. Sem `--ssh-public-key`, a entrada é só pelo console do nó, e o plano avisa.

**Comando.** No terminal do nó do Proxmox, que `{{bin}} proxmox node console pve1` também abre, entre no container como root. Lá dentro, crie uma senha com `passwd` ou grave a sua chave pública em `/root/.ssh/authorized_keys`:

```bash
pct enter 200
```

Na próxima criação, passe `--ssh-public-key "$(cat ~/.ssh/id_ed25519.pub)"`. Use sempre a chave pública, a do arquivo `.pub`.

**Exit code.** nenhum; a criação sai com `0`.

## Núcleos ou memória que não mudam

**Sintoma.** `proxmox guest set` termina bem, mas o sistema da máquina ainda mostra os valores antigos.

**Causa.** A máquina estava ligada. O Proxmox grava a configuração na hora, mas parte dela só vale depois de reiniciar.

**Comando.** Reinicie quando puder e confira:

```bash
{{bin}} proxmox guest reboot 100 --yes
{{bin}} proxmox guest show 100
```

Se os valores continuam antigos, desligue com `guest shutdown` e ligue com `guest start`. Numa VM com mais de um soquete, `--cores` é por soquete, e o total mostrado é maior.

**Exit code.** nenhum; o command sai com `0`.

## Disco aumentado sem espaço novo na VM

**Sintoma.** `proxmox guest show` mostra o tamanho novo, mas o sistema da VM continua com o espaço antigo.

**Causa.** O Proxmox aumenta o disco, não a partição nem o sistema de arquivos de dentro da VM. Num container, ele aumenta tudo.

**Comando.** Dentro da VM, veja os nomes com `lsblk`. Num Linux com ext4 na primeira partição de `/dev/sda`, aumente a partição e depois o sistema de arquivos:

```bash
lsblk
sudo growpart /dev/sda 1
sudo resize2fs /dev/sda1
```

Com LVM, XFS ou outra ordem de partições, os comandos mudam. No Windows, use o Gerenciamento de Disco. Faça um backup antes de mexer em partições.

**Exit code.** nenhum; o command sai com `0`.

## Catálogo de templates vazio

**Sintoma.** `proxmox image catalog` responde `The catalog of node pve1 is empty`, ou um template que existe sai com `is not in the catalog`.

**Causa.** O nó nunca carregou a lista de templates, ou ela está antiga. O SetupVibe só lê a lista.

**Comando.** No terminal do nó, rode `pveam update` como root. Depois confira:

```bash
{{bin}} proxmox image catalog --node pve1
```

Se o `pveam update` falhar, o nó está sem acesso à internet ou sem DNS.

**Exit code.** `0` no catálogo vazio; `6` no download de um template que não está nele.

## Download de imagem que falha ou passa do tempo

**Sintoma.** `proxmox image download` termina com `The Proxmox task failed` ou `The download did not finish in 1800 s, but it continues in Proxmox`.

**Causa.** Quem baixa é o nó. A tarefa falha quando ele não tem internet, quando o endereço não existe mais ou quando a soma do arquivo não bate. No segundo caso, o arquivo é grande ou a rede é lenta, e o download não foi cancelado.

**Comando.** Abra no Proxmox a tarefa com o UPID da mensagem: o log diz o motivo. Antes de repetir, veja se a imagem já chegou. Para um arquivo grande, aumente `--timeout`:

```bash
{{bin}} proxmox image list --node pve1
{{bin}} proxmox image download --node pve1 --storage local --url https://cdimage.debian.org/debian-cd/current/amd64/iso-cd/debian-13.1.0-amd64-netinst.iso --timeout 7200 --yes
```

Com soma diferente, confira o valor e o algoritmo no site da imagem. Um endereço que pede usuário e senha não é aceito.

**Exit code.** `5`.

## Imagem que já existe no nó

**Sintoma.** `proxmox image download` ou `proxmox image upload` termina com `already exists on node`.

**Causa.** O armazenamento já tem um arquivo com esse nome, e o SetupVibe não o substitui sem você pedir.

**Comando.** Use a imagem que está lá. Para baixar de novo, apague a antiga ou escolha outro nome com `--filename`. No `upload`, `--overwrite` substitui o arquivo:

```bash
{{bin}} proxmox image remove local:iso/debian-13.iso --confirm local:iso/debian-13.iso
{{bin}} proxmox image download --node pve1 --storage local --url https://cdimage.debian.org/debian-cd/current/amd64/iso-cd/debian-13.1.0-amd64-netinst.iso --filename debian-13.iso --yes
```

**Exit code.** `2`.

## Armazenamento que não aceita a imagem

**Sintoma.** `proxmox image download` ou `proxmox image upload` termina com `does not take ISOs`, `does not take container templates` ou `does not take disk images`.

**Causa.** O armazenamento não tem `iso`, `vztmpl` ou, para uma imagem de disco, `import` no conteúdo. O `local-lvm`, por exemplo, só guarda discos.

**Comando.** Veja a coluna `CONTENT` e escolha um armazenamento com o conteúdo certo. A mensagem cita os que servem:

```bash
{{bin}} proxmox storage --node pve1
{{bin}} proxmox image download --node pve1 --storage local --template debian-13-standard_13.0-1_amd64.tar.zst --dry-run
```

Você também pode ligar o conteúdo num armazenamento de arquivos, com `{{bin}} proxmox storage set local --content` e a lista inteira. O conteúdo `import` não existe em versões antigas do Proxmox VE.

**Exit code.** `2`.

## Imagem em uso por uma VM

**Sintoma.** O plano de `proxmox image remove` mostra `In use`, ou uma VM não liga depois que a ISO foi apagada.

**Causa.** A ISO está no CD da VM. O SetupVibe avisa no plano, mas não recusa.

**Comando.** Veja no plano quais VMs usam a imagem. Tire a ISO do CD de cada uma e depois apague:

```bash
{{bin}} proxmox guest media 100 --eject --yes
{{bin}} proxmox image remove local:iso/debian-13.iso --dry-run
{{bin}} proxmox image remove local:iso/debian-13.iso --confirm local:iso/debian-13.iso
```

Se a ISO já foi apagada, tire-a do CD da VM com `{{bin}} proxmox guest media 100 --eject` e ligue de novo.

**Exit code.** `0` na remoção.

## Disco que não pode ser removido

**Sintoma.** `proxmox guest disk remove` termina com `is the boot disk of`, `is a CD drive`, `rootfs is the main disk of the container` ou com `protection mode enabled`, que vem do Proxmox.

**Causa.** A máquina liga por esse disco, ele não é um disco, ou a proteção da máquina está ligada no Proxmox.

**Comando.** Confira o nome do disco e veja o plano:

```bash
{{bin}} proxmox guest show 100
{{bin}} proxmox guest disk remove 100 --disk scsi1 --dry-run
```

Para tirar o disco de boot de uma VM, mude antes a ordem, sem ele, com `{{bin}} proxmox guest boot 100 --order scsi1`. A proteção fica em **Options** e **Protection**, no Proxmox. O `rootfs` só sai junto com o container.

**Exit code.** `2`; `5` quando a recusa vem do Proxmox.

## Volume que ficou como disco sem uso

**Sintoma.** O disco saiu da máquina, mas o armazenamento não ganhou espaço.

**Causa.** Sem `--destroy`, o volume fica guardado como disco sem uso, por exemplo `unused0`, para você não perder os dados.

**Comando.** Veja os discos sem uso. Se não precisa mais dos dados, confira o plano e apague:

```bash
{{bin}} proxmox guest show 100 --json | jq '.data.guest.unusedDisks'
{{bin}} proxmox guest disk remove 100 --disk unused0 --dry-run
{{bin}} proxmox guest disk remove 100 --disk unused0 --confirm 100
```

Para usar o disco de novo, ligue-o pelo Proxmox, em **Hardware** ou **Resources**.

**Exit code.** nenhum; a remoção sai com `0`.

## Disco ou placa que só vale depois de reiniciar

**Sintoma.** O disco ou a placa não aparece no sistema da máquina, ou `proxmox guest disk remove --destroy` termina com `it does not show as an unused disk`.

**Causa.** A máquina estava ligada. O Proxmox aceitou a mudança, mas ela ficou pendente.

**Comando.** Reinicie quando puder e confira:

```bash
{{bin}} proxmox guest reboot 100 --yes
{{bin}} proxmox guest show 100
```

Se você pediu `--destroy`, o volume não foi apagado: depois de reiniciar, remova o disco sem uso. Numa VM, um disco novo também precisa de partição e sistema de arquivos.

**Exit code.** `0` quando a mudança fica pendente; `5` no `--destroy` que não apagou o volume.

## Máquina sem rede depois de mudar a placa

**Sintoma.** Depois de `proxmox guest nic set` ou `remove`, a máquina não responde mais pela rede.

**Causa.** A bridge, a VLAN ou o endereço novo não é o da sua rede, ou a placa removida era a que você usava.

**Comando.** O SetupVibe continua falando com o Proxmox, então dá para desfazer. Veja como a placa está e volte aos valores antigos:

```bash
{{bin}} proxmox guest show 100
{{bin}} proxmox guest nic set 100 --nic net0 --bridge vmbr0 --vlan none --dry-run
{{bin}} proxmox guest nic set 100 --nic net0 --bridge vmbr0 --vlan none --yes
```

Se nada funcionar, entre pelo console do Proxmox. Uma placa criada de novo tem outro MAC: confira a reserva de endereço no seu roteador.

**Exit code.** nenhum; a mudança sai com `0`.

## ISO que está em outro nó

**Sintoma.** `proxmox guest media` termina com `There is no ISO`, mas a imagem aparece em `proxmox image list`.

**Causa.** A ISO está num armazenamento que só outro nó alcança. A VM usa apenas as ISOs do nó dela.

**Comando.** Veja o nó da VM e as ISOs que ele tem. Se faltar, baixe a imagem nesse nó:

```bash
{{bin}} proxmox guest show 100
{{bin}} proxmox image list --kind iso --node pve1
{{bin}} proxmox image download --node pve1 --storage local --url https://example.com/debian-13.iso --dry-run
```

Num armazenamento compartilhado, a mesma ISO serve a todos os nós.

**Exit code.** `6`.

## VM que volta ao instalador

**Sintoma.** O sistema foi instalado, mas a VM abre o instalador de novo a cada início.

**Causa.** A ISO continua no leitor, e o CD vem antes do disco na ordem de boot.

**Comando.** Tire a ISO ou deixe o disco em primeiro lugar:

```bash
{{bin}} proxmox guest boot 100
{{bin}} proxmox guest media 100 --eject --yes
{{bin}} proxmox guest boot 100 --order scsi0,ide2 --yes
```

Depois, reinicie a VM.

**Exit code.** nenhum; as mudanças saem com `0`.

## Ordem de boot que ainda não vale

**Sintoma.** A ordem mudou, mas a VM continua iniciando como antes.

**Causa.** A VM estava ligada. A ordem nova vale no próximo início.

**Comando.** Confira a ordem, desligue e ligue de novo:

```bash
{{bin}} proxmox guest boot 100
{{bin}} proxmox guest shutdown 100 --yes
{{bin}} proxmox guest start 100 --yes
```

Se a VM não iniciar o sistema, veja se o disco dele está na ordem.

**Exit code.** nenhum; a mudança sai com `0`.

## Disco que não muda de armazenamento

**Sintoma.** `proxmox guest disk move` é recusado, ou a tarefa termina com `with snapshots and delete the source` ou `protected container`.

**Causa.** O container está ligado ou protegido, o destino não aceita discos dessa máquina ou é o atual, ou o disco tem snapshots e você pediu `--delete-source`.

**Comando.** Veja a coluna `CONTENT` do destino, desligue o container e repita sem `--delete-source`:

```bash
{{bin}} proxmox storage --node pve1
{{bin}} proxmox guest shutdown 200 --yes
{{bin}} proxmox guest disk move 200 --disk rootfs --storage ssd --dry-run
```

Uma VM precisa de `images` no conteúdo, e um container, de `rootdir`. A proteção fica em **Options** e **Protection**, no Proxmox. Os snapshots ficam no volume antigo.

**Exit code.** `2` na recusa do SetupVibe; `5` quando ela vem do Proxmox.

## Volume antigo de um disco movido

**Sintoma.** O disco mudou de armazenamento, mas o de origem não ganhou espaço.

**Causa.** Sem `--delete-source`, o volume antigo fica guardado como disco sem uso.

**Comando.** Confira se a máquina funciona no destino. Depois apague o volume antigo:

```bash
{{bin}} proxmox guest show 100
{{bin}} proxmox guest disk remove 100 --disk unused0 --dry-run
{{bin}} proxmox guest disk remove 100 --disk unused0 --confirm 100
```

Se você pediu `--delete-source` e o volume ainda está lá, leia o log da tarefa no Proxmox.

**Exit code.** nenhum; a mudança sai com `0`.

## Agendamento que falhou num nó

**Sintoma.** `proxmox backup job run` termina com `The backup job backup-1a2b3c4d-5e6f failed on 1 of 2 nodes`.

**Causa.** Um nó falhou e os outros terminaram. Quase sempre falta espaço no armazenamento ou privilégio ao token.

**Comando.** Leia a mensagem do nó, corrija a causa e rode só nele:

```bash
{{bin}} proxmox storage --node pve2
{{bin}} proxmox backup job run backup-1a2b3c4d-5e6f --node pve2 --dry-run
{{bin}} proxmox backup job run backup-1a2b3c4d-5e6f --node pve2 --yes
```

Os backups dos outros nós estão prontos e não precisam ser refeitos. O log da tarefa, no Proxmox, diz qual máquina falhou.

**Exit code.** o da primeira falha: `5`, ou `7` por falta de permissão.

## Agendamento que passa do prazo

**Sintoma.** `proxmox backup job run` termina com `The backup did not finish in 14400 s`.

**Causa.** O backup de um nó passou de `--timeout`. A tarefa continua no Proxmox, e o SetupVibe segue para o próximo nó.

**Comando.** Não repita o agendamento. Acompanhe a tarefa pelo UPID e confira os backups:

```bash
{{bin}} proxmox backup list --vmid 100
```

Na próxima vez, use um prazo maior, como `{{bin}} proxmox backup job run backup-1a2b3c4d-5e6f --timeout 28800`.

**Exit code.** `5`.

## VM que não aceita a chave pública

**Sintoma.** A chave está em `proxmox guest cloudinit`, mas o SSH da VM a recusa.

**Causa.** A imagem não foi refeita, a VM não tem a unidade de cloud-init, não foi reiniciada depois da mudança ou o sistema dela não tem o cloud-init instalado. O usuário do SSH também pode ser outro.

**Comando.** Veja `Drive`, `User` e `Pending`. Sem unidade, crie uma; com pendência, refaça a imagem. Depois reinicie:

```bash
{{bin}} proxmox guest cloudinit 100
{{bin}} proxmox guest cloudinit drive 100 --storage local-lvm --yes
{{bin}} proxmox guest cloudinit regenerate 100 --yes
{{bin}} proxmox guest reboot 100 --yes
```

**Exit code.** nenhum; as mudanças saem com `0`.

## Mudança de cloud-init que não chegou

**Sintoma.** O endereço, o DNS ou o usuário novo aparece no Proxmox, mas não dentro da VM.

**Causa.** O sistema da VM só lê a imagem quando inicia. Com `--no-regenerate`, a imagem ainda tem os valores antigos.

**Comando.** Refaça a imagem e reinicie a VM:

```bash
{{bin}} proxmox guest cloudinit regenerate 100 --yes
{{bin}} proxmox guest reboot 100 --yes
```

**Exit code.** nenhum; a mudança sai com `0`.

## Imagem de cloud-init que não foi refeita

**Sintoma.** `proxmox guest cloudinit set` termina com `The configuration was saved, but the image was not regenerated`.

**Causa.** Os campos foram gravados, mas o Proxmox não refez a imagem. A mensagem traz a causa, como um armazenamento inativo.

**Comando.** Corrija a causa e refaça só a imagem, sem repetir a mudança:

```bash
{{bin}} proxmox guest cloudinit regenerate 100 --yes
```

**Exit code.** o da causa: em geral `5`, ou `7` por falta de permissão.

## VM sem endereço de rede

**Sintoma.** A VM liga, mas não recebe endereço.

**Causa.** A placa não tem configuração de cloud-init: a coluna `ADDRESS` está vazia.

**Comando.** Dê DHCP ou um endereço fixo à placa e confira a rede gerada:

```bash
{{bin}} proxmox guest cloudinit set 100 --ip net0=dhcp --yes
{{bin}} proxmox guest cloudinit dump 100 --type network
{{bin}} proxmox guest reboot 100 --yes
```

**Exit code.** nenhum; a mudança sai com `0`.

## Endereço de cloud-init recusado

**Sintoma.** `proxmox guest cloudinit set` recusa o valor de `--ip` ou de `--ip6`.

**Causa.** Falta o tamanho da rede, ele é menor que `/8`, ou há um gateway junto de `dhcp` ou `auto`.

**Comando.** Escreva o endereço com o tamanho da rede, como `/24`, e confira o plano:

```bash
{{bin}} proxmox guest cloudinit set 100 --ip net0=192.168.1.20/24,gw=192.168.1.1 --dry-run
```

**Exit code.** `2`.

## Unidade de cloud-init que não aparece ou não sai

**Sintoma.** Depois de `proxmox guest cloudinit drive`, a VM segue sem a unidade ou ainda a mostra, e `destroyed` vem `false`.

**Causa.** A VM estava ligada. Uma unidade em `ide` ou `sata` só entra ou sai quando ela para.

**Comando.** Desligue, ligue e confira:

```bash
{{bin}} proxmox guest shutdown 100 --yes
{{bin}} proxmox guest start 100 --yes
{{bin}} proxmox guest cloudinit 100
```

**Exit code.** nenhum; a mudança sai com `0`.

## Configuração gerada diferente da VM

**Sintoma.** `proxmox guest cloudinit dump` mostra um texto, e a VM recebeu outro.

**Causa.** A linha `Own file` aparece: a VM usa arquivos próprios de `cicustom`, que não entram no texto gerado. Ou a imagem ainda não foi refeita.

**Comando.** Veja `Own file` e `Pending`:

```bash
{{bin}} proxmox guest cloudinit 100
{{bin}} proxmox guest cloudinit dump 100
```

Para ler um arquivo próprio, use `{{bin}} proxmox snippet show <volume>`, no nó. Para trocar ou tirar, use as options `--custom-*` de `{{bin}} proxmox guest cloudinit set`.

**Exit code.** nenhum; a leitura sai com `0`.

## Sessão de console recusada

**Sintoma.** `proxmox guest console` ou `proxmox node console` termina com `Older versions of Proxmox VE refuse a console opened with an API token`.

**Causa.** O Proxmox do nó é anterior às versões que aceitam a sessão por token: `pve-manager` 9.0.13 e `libpve-access-control` 9.0.4.

**Comando.** Atualize o nó. Até lá, abra o console no navegador pelo endereço:

```bash
{{bin}} proxmox guest console 200 --link
{{bin}} proxmox node console pve1 --link
```

Se o SetupVibe roda no próprio nó, uma conexão local abre o console sem token. Quando a mensagem é `lacks permission`, falta `VM.Console` na máquina ou `Sys.Console` no nó, e o command sai com `7`.

**Exit code.** `5`; `7` por falta de permissão.

## VM sem console de texto

**Sintoma.** `proxmox guest console` termina com `has no text console, because it has no serial port`.

**Causa.** O console de texto de uma VM passa por uma porta serial, que o Proxmox não cria sozinho.

**Comando.** Use o console gráfico, que não precisa dela, ou crie a porta no nó, como root:

```bash
{{bin}} proxmox guest console 100 --link
qm set 100 --serial0 socket
```

Depois, ponha `console=ttyS0` nos parâmetros do kernel, dentro da VM, desligue e ligue de novo. Reiniciar por dentro não basta.

**Exit code.** `2`.

## Console preto ou sem prompt

**Sintoma.** A sessão abre, mas a tela fica vazia.

**Causa.** O sistema já tinha escrito o prompt antes de você entrar, ou não tem um terminal na porta serial.

**Comando.** Aperte `Enter`. Se nada aparece, saia com `Ctrl+]` e abra o console gráfico:

```bash
{{bin}} proxmox guest console 100 --link
```

Dentro da VM, `console=ttyS0` nos parâmetros do kernel liga o terminal serial nos sistemas com systemd. Em outros, ative um login em `ttyS0`.

**Exit code.** nenhum; a sessão sai com `0`.

## Console que pede login

**Sintoma.** O console de um container ou o shell de um nó mostra `login:` e não aceita nenhuma conta.

**Causa.** O console entra pelo login da máquina, e o SetupVibe não define senha para um container. No shell do nó, um token leva ao login do nó: só o usuário `root@pam` entra direto.

**Comando.** No shell do nó, use um usuário e uma senha do nó. Para o container, crie a senha a partir do nó, com `pct enter 200` e `passwd`:

```bash
{{bin}} proxmox node console pve1
{{bin}} proxmox guest console 200
```

**Exit code.** nenhum; a sessão sai com `0`.

## Console sem terminal

**Sintoma.** `proxmox guest console` ou `proxmox node console` termina com `The console needs an interactive terminal`.

**Causa.** A entrada ou a saída não é um terminal, como num script, num pipe ou num SSH que roda um comando só.

**Comando.** Rode direto num terminal. Por SSH, use `ssh -t`. Num script, peça só o endereço:

```bash
{{bin}} proxmox guest console 200 --link --json
```

**Exit code.** `2`.

## Console em outro nó

**Sintoma.** Numa conexão local, o command termina com `only opens the consoles of` ou `needs a connection through the API`.

**Causa.** `qm` e `pct` só alcançam as máquinas do nó em que rodam.

**Comando.** Veja o nó da máquina e rode o SetupVibe nele, ou cadastre uma conexão por token:

```bash
{{bin}} proxmox guest show 200
{{bin}} proxmox connection add casa --url https://pve.example.com:8006 --token-id 'root@pam!setupvibe' --token-env PVE_TOKEN
```

**Exit code.** `2`.

## Console sem endereço

**Sintoma.** `--link` mostra `Address -` e `There is no address`.

**Causa.** A conexão é local, e o Proxmox não informou o IP do nó.

**Comando.** Abra a interface do Proxmox pelo endereço que você já usa, na porta 8006. O console de texto continua disponível:

```bash
{{bin}} proxmox guest console 200
```

**Exit code.** nenhum; a leitura sai com `0`.

## Mudança de rede que não valeu

**Sintoma.** `proxmox network create`, `set` ou `remove` termina com `✓`, mas a rede do nó segue como antes.

**Causa.** A mudança só foi gravada. Ela fica pendente até ser aplicada ou até o nó reiniciar.

**Comando.** Leia a diferença e aplique, ou descarte tudo com `revert`:

```bash
{{bin}} proxmox network apply --node pve1 --dry-run
{{bin}} proxmox network apply --node pve1
```

**Exit code.** nenhum; a gravação sai com `0`.

## Nó sem ifupdown2

**Sintoma.** `proxmox network apply` termina com `you need ifupdown2 to reload network configuration`.

**Causa.** O nó não tem o pacote que recarrega a rede sem reiniciar. As mudanças continuam gravadas.

**Comando.** No nó, como root, instale o pacote e aplique de novo:

```bash
apt install ifupdown2
{{bin}} proxmox network apply --node pve1
```

Sem o pacote, as mudanças valem quando o nó reiniciar. Confira a diferença antes de reiniciar.

**Exit code.** `5`.

## Pendências que mudaram desde o plano

**Sintoma.** `apply` ou `revert` termina com `changed since the plan, so nothing was sent` ou `are no longer the ones shown`.

**Causa.** Alguém gravou ou descartou uma mudança de rede no nó depois do plano, pelo SetupVibe ou pelo Proxmox.

**Comando.** Leia o plano de novo e use o `pendingDigest` novo em `--expect`:

```bash
{{bin}} proxmox network apply --node pve1 --dry-run --json
```

Na web, use **Ler de novo**.

**Exit code.** `2`.

## Mudança que toca a gerência

**Sintoma.** A mudança termina com `Pass --allow-management to go on`, ou a remoção com `is not removed: node pve1 is reached through it`.

**Causa.** A mudança toca a interface por onde o nó é alcançado, ou essa interface não foi identificada. Um erro nela pode tirar o nó da rede.

**Comando.** Leia o plano e tenha o console do próprio nó à mão. Depois, aceite a mudança:

```bash
{{bin}} proxmox network apply --node pve1 --dry-run
{{bin}} proxmox network apply --node pve1 --allow-management
```

A gerência nunca é removida pelo SetupVibe, nem com essa opção.

**Exit code.** `2`.

## Interface com DHCP

**Sintoma.** `proxmox network set` termina com `gets its IPv4 address by DHCP, and any change through the API of Proxmox turns that off`.

**Causa.** A API do Proxmox não grava DHCP nem endereço automático: qualquer mudança os desliga.

**Comando.** Informe um endereço fixo na mesma mudança, ou mude `/etc/network/interfaces` no nó:

```bash
{{bin}} proxmox network set vmbr1 --node pve1 --address 10.0.1.1/24 --dry-run
```

Uma placa física com DHCP só muda pelo arquivo do nó.

**Exit code.** `2`.

## Pendências desconhecidas na conexão local

**Sintoma.** A lista avisa `what is pending cannot be read through this connection`, e `apply` e `revert` recusam.

**Causa.** A conexão é local, e o nó é outro do cluster. O `pvesh` não entrega a diferença, e o SetupVibe só lê os arquivos do nó em que roda.

**Comando.** Rode o SetupVibe naquele nó ou use uma conexão pela API:

```bash
{{bin}} proxmox connection add casa --url https://pve.example.com:8006 --token-id 'root@pam!setupvibe' --token-env PVE_TOKEN
{{bin}} proxmox network list --connection casa --node pve2
```

**Exit code.** `2` em `apply` e `revert`; a leitura sai com `0`.

## Bridge que não aparece na rede

**Sintoma.** `proxmox network list` mostra as placas, mas não as bridges, e não dá erro.

**Causa.** A partir do Proxmox VE 8, uma bridge só aparece para quem tem `SDN.Use` ou `SDN.Audit` nela.

**Comando.** No Proxmox, dê ao token o papel `PVEAuditor` em `/sdn/zones/localnetwork` e leia de novo:

```bash
pveum acl modify /sdn/zones/localnetwork --tokens 'root@pam!setupvibe' --roles PVEAuditor
{{bin}} proxmox network list --node pve1 --type bridge
```

Um papel dado nesse caminho substitui, nele, o que vem de `/`. Se o token também cria máquinas, use `PVESDNUser`, que tem `SDN.Use` e `SDN.Audit`.

**Exit code.** nenhum; a leitura sai com `0`.

## Porta ou gateway já em uso

**Sintoma.** A mudança termina com `eno2 is already in vmbr1` ou `vmbr0 already has the gateway`.

**Causa.** Uma interface fica em uma bridge ou um bond só, e o nó tem um gateway IPv4 e um IPv6.

**Comando.** Veja quem usa a porta e escolha outra, ou tire o que está em uso antes. Numa rede interna, deixe o gateway de fora:

```bash
{{bin}} proxmox network show eno2 --node pve1
{{bin}} proxmox network create --node pve1 --type bridge --name vmbr2 --address 10.0.2.1/24 --dry-run
```

**Exit code.** `2`.

## Token que não muda a rede

**Sintoma.** A lista aparece, mas a mudança termina com falta de permissão.

**Causa.** `create`, `set`, `remove`, `apply` e `revert` pedem `Sys.Modify` no nó. O papel `PVEAuditor` só lê.

**Comando.** No Proxmox, crie um papel só para isso e dê ao token no nó. Repita `Sys.Audit`, porque o papel dado no caminho substitui o de `/`:

```bash
pveum role add SetupVibeRede --privs "Sys.Audit Sys.Modify"
pveum acl modify /nodes/pve1 --tokens 'root@pam!setupvibe' --roles SetupVibeRede
```

Se o token já tem outro papel no nó, acrescente `Sys.Modify` a ele.

**Exit code.** `7`.

## Armazenamento inativo

**Sintoma.** `proxmox storage show` traz `inactive` em um ou mais nós.

**Causa.** O nó não alcança o servidor, ou o grupo de volumes, o thin pool ou o pool não existe nele. Um armazenamento criado para todos os nós fica inativo nos que não têm o disco.

**Comando.** Veja em quais nós ele falha. Se só alguns têm o disco, limite o armazenamento a eles:

```bash
{{bin}} proxmox storage show thin1
{{bin}} proxmox storage set thin1 --nodes pve1 --dry-run
```

Num NFS, CIFS ou Proxmox Backup Server, confira no nó se o servidor responde e se ele libera o endereço do nó. No nó, `pvesm status` mostra o erro.

**Exit code.** nenhum; a leitura sai com `0`.

## Senha de armazenamento fora do lugar

**Sintoma.** A mudança termina com `needs the password of its user`, `--mount-options does not take a password` ou `Too many arguments`.

**Causa.** Nenhuma opção recebe a senha como valor, porque ela ficaria no histórico do shell. `--password-stdin` não leva texto depois, e `--password-env` recebe o nome da variável.

**Comando.** Leia a senha numa variável e envie pela entrada padrão:

```bash
read -rs PBS_PASSWORD
printf '%s' "$PBS_PASSWORD" | {{bin}} proxmox storage set pbs --password-stdin --yes
```

Se a senha foi digitada no comando, troque-a no servidor e apague a linha do histórico.

**Exit code.** `2`.

## Senha recusada na conexão local

**Sintoma.** Criar um `pbs`, um `cifs` com usuário ou trocar a senha termina com `This connection is local, and pvesh only takes the password as an argument`.

**Causa.** O `pvesh` recebe a senha como argumento, e outros usuários do nó podem ler os argumentos de um processo.

**Comando.** Cadastre uma conexão pela API e repita por ela:

```bash
{{bin}} proxmox connection add casa --url https://pve.example.com:8006 --token-id 'root@pam!setupvibe' --token-env PVE_TOKEN
printf '%s' "$PBS_PASSWORD" | {{bin}} proxmox storage set pbs --connection casa --password-stdin --yes
```

Um `cifs` sem usuário não tem senha e funciona na conexão local.

**Exit code.** `2`.

## Proxmox Backup Server recusado pelo MCP

**Sintoma.** A tool `proxmox_storage_action` recusa um `pbs`, ou um `cifs` com `username`, com `The password of a storage never goes through this tool`.

**Causa.** O agente veria a senha. Por isso, nenhuma tool a recebe.

**Comando.** Crie o armazenamento você mesmo, pelo CLI, pela TUI ou pela web. Depois, o agente pode ler e alterar os outros campos:

```bash
printf '%s' "$PBS_PASSWORD" | {{bin}} proxmox storage create pbs --type pbs --server 10.0.0.9 --datastore main --username backup@pbs --fingerprint "$PBS_FINGERPRINT" --password-stdin --yes
```

Não escreva a senha na conversa com o agente.

**Exit code.** `2`.

## Impressão digital inválida

**Sintoma.** A criação ou a mudança de um `pbs` termina com `Invalid --fingerprint`.

**Causa.** A impressão digital é a SHA-256 do certificado, com 32 pares hexadecimais separados por dois-pontos. Uma SHA-1 ou um texto cortado não serve.

**Comando.** Rode `proxmox-backup-manager cert info` no Proxmox Backup Server, copie o valor de `Fingerprint (sha256)` e grave:

```bash
read -r PBS_FINGERPRINT
{{bin}} proxmox storage set pbs --fingerprint "$PBS_FINGERPRINT" --dry-run
```

Se o certificado mudou, a impressão digital antiga deixa o armazenamento inativo. Grave a nova do mesmo jeito.

**Exit code.** `2`.

## Campo de armazenamento que não muda

**Sintoma.** `proxmox storage set` termina com `Proxmox does not change --server of a storage after it is created`, ou com outra opção no lugar.

**Causa.** Tipo, pasta, servidor, exportação, compartilhamento, datastore, grupo de volumes, thin pool e pool são fixos.

**Comando.** Remova a definição, que deixa os dados onde estão, e crie outra com o valor novo:

```bash
{{bin}} proxmox storage remove nas --dry-run
{{bin}} proxmox storage remove nas --yes
{{bin}} proxmox storage create nas --type nfs --server 10.0.0.6 --export /volume1/pve --content backup --yes
```

Se há discos de máquinas nele, a remoção é recusada. Crie o novo com outro nome e mova os discos antes.

**Exit code.** `2`.

## Armazenamento com discos de máquinas

**Sintoma.** `proxmox storage remove` termina com `is not removed: these machines have disks in it`, ou `set` pede `--force`.

**Causa.** Sem o armazenamento, essas máquinas não ligam. Discos desconectados também contam.

**Comando.** Veja quem usa, mova cada disco e remova a definição:

```bash
{{bin}} proxmox storage show nas
{{bin}} proxmox guest disk move 100 --disk scsi0 --storage local-lvm --yes
{{bin}} proxmox storage remove nas --dry-run
```

Se a mensagem diz que uma configuração não pôde ser lida, espere o nó dela voltar. Para só desligar o armazenamento, use `--force` depois de ler o aviso.

**Exit code.** `2`.

## Conteúdo que o armazenamento não aceita

**Sintoma.** A mudança termina com uma mensagem como `A storage of the type lvmthin does not take backup`.

**Causa.** `lvm`, `lvmthin` e `zfspool` guardam só discos (`images` e `rootdir`), e `pbs`, só backups.

**Comando.** Para backups, ISOs e templates, use um tipo de arquivos, como `dir` ou `nfs`:

```bash
{{bin}} proxmox storage list --content backup
{{bin}} proxmox storage create dados --type dir --path /mnt/dados --content backup,iso,vztmpl --dry-run
```

**Exit code.** `2`.

## Token que não muda os armazenamentos

**Sintoma.** A lista aparece, mas a mudança termina com falta de permissão. Ou faltam armazenamentos na lista.

**Causa.** Ler pede `Datastore.Audit`. Criar, alterar e remover pedem `Datastore.Allocate` em `/storage`: um papel dado só em `/storage/<nome>` não basta. Os agendamentos pedem `Sys.Audit`, e as máquinas, `VM.Audit`.

**Comando.** No Proxmox, dê ao token o papel `PVEDatastoreAdmin` em `/storage` e leia de novo:

```bash
pveum acl modify /storage --tokens 'root@pam!setupvibe' --roles PVEDatastoreAdmin
{{bin}} proxmox storage list
```

O Proxmox esconde sem erro o que o token não pode ver. Sem `VM.Audit`, o SetupVibe não sabe quais máquinas têm disco no armazenamento.

**Exit code.** `7`; a lista incompleta sai com `0`.

## Senha de usuário do Proxmox que não muda

**Sintoma.** `proxmox access user set` com `--password-stdin` termina com `Proxmox does not take the change of a password from an API token`.

**Causa.** O Proxmox só aceita a troca de senha de quem entrou com usuário e senha. O SetupVibe recusa antes de enviar.

**Comando.** Troque na interface do Proxmox ou, no nó, como root:

```bash
pveum passwd ana@pve
```

**Exit code.** `2`.

## Usuário do Proxmox que não nasce com senha

**Sintoma.** `proxmox access user create` recusa a senha, ou diz que `--password-stdin` não recebe valor.

**Causa.** A senha não é valor de nenhuma opção e tem de 8 a 64 caracteres. Só o realm `pve` guarda senha no Proxmox. Numa conexão local, o `pvesh` a receberia como argumento, que outros usuários do nó podem ler.

**Comando.** Envie a senha pela entrada padrão, a partir de uma variável. Numa conexão local, crie o usuário sem senha e a defina no nó:

```bash
printf '%s' "$ANA_PASSWORD" | {{bin}} proxmox access user create ana@pve --password-stdin --yes
{{bin}} proxmox access user create ana@pve --yes
pveum passwd ana@pve
```

No realm `pam`, a senha é a do usuário do sistema, que precisa existir em cada nó.

**Exit code.** `2`.

## Token que o agente não cria

**Sintoma.** `proxmox_access_action` ou `POST /api/v1/operations` recusa criar um token.

**Causa.** A resposta traz o segredo. O agente o leria, e as operações ficam gravadas.

**Comando.** Crie o token você mesmo, pelo CLI, pela TUI ou pela web. Pela API, use a rota `POST /api/v1/proxmox/:connection/access/tokens`, com a sessão da web:

```bash
{{bin}} proxmox access token create ana@pve painel --yes
```

**Exit code.** `2` na tool; `400 invalid_argument` na API.

## Segredo do token perdido

**Sintoma.** O token existe, mas ninguém guardou o segredo, ou a criação passou do tempo.

**Causa.** O Proxmox mostra o segredo uma única vez, e o SetupVibe só o grava com `--save-connection`.

**Comando.** Remova o token e crie outro. As permissões dele saem junto, então anote-as antes e dê de novo:

```bash
{{bin}} proxmox access acl list --subject 'ana@pve!painel'
{{bin}} proxmox access token remove ana@pve painel --yes
{{bin}} proxmox access token create ana@pve painel --yes
```

**Exit code.** Nenhum; o tempo esgotado sai com `5`.

## Token novo que não pode nada

**Sintoma.** O token entra, mas as listas vêm vazias ou tudo termina com falta de permissão.

**Causa.** Com privilégios separados, o token só pode o que foi dado a ele e que o usuário dele também pode.

**Comando.** Dê o papel ao usuário e ao token, no mesmo caminho, e confira o que vale:

```bash
{{bin}} proxmox access acl grant --path /vms --role Operador --user ana@pve --yes
{{bin}} proxmox access acl grant --path /vms --role Operador --token 'ana@pve!painel' --yes
{{bin}} proxmox access permissions --subject 'ana@pve!painel' --path /vms
```

**Exit code.** `7` no que falta permissão; as listas vazias saem com `0`.

## Mudança no acesso da própria conexão

**Sintoma.** A mudança termina com `SetupVibe may lose its access to this server. To go on, pass --allow-self`, ou diz que o usuário ou o token é o da conexão.

**Causa.** O SetupVibe entra no servidor com esse usuário, token, grupo ou papel, ou não consegue ver se entra.

**Comando.** Leia o plano. Se outra conexão com acesso de administrador funciona, siga com `--allow-self`:

```bash
{{bin}} proxmox access permissions
{{bin}} proxmox access group remove ops --dry-run
{{bin}} proxmox access group remove ops --allow-self
```

Remover ou desligar o usuário ou o token da conexão é recusado também com `--allow-self`. Use outra conexão. Se o acesso se perdeu, refaça a permissão na interface do Proxmox.

**Exit code.** `2`.

## Papel do Proxmox que não muda

**Sintoma.** `proxmox access role set` ou `remove` termina com `comes with Proxmox: it is neither changed nor removed`.

**Causa.** `Administrator`, `NoAccess` e os papéis que começam com `PVE` são do próprio Proxmox.

**Comando.** Veja os privilégios dele e crie um papel seu, com outro nome:

```bash
{{bin}} proxmox access role show PVEVMUser
{{bin}} proxmox access role create Operador --privs VM.Audit,VM.PowerMgmt --dry-run
```

**Exit code.** `2`.

## Papel em uso

**Sintoma.** `proxmox access role remove` termina com `is not removed: it is in use on`, ou diz que o token não vê todas as permissões.

**Causa.** Alguém tem o papel em um caminho. O Proxmox tiraria essa permissão sem avisar.

**Comando.** Veja onde ele é usado, tire cada permissão e remova:

```bash
{{bin}} proxmox access role show Operador
{{bin}} proxmox access acl revoke --path /vms/100 --role Operador --user ana@pve --yes
{{bin}} proxmox access role remove Operador --yes
```

Se o token não vê tudo, dê a ele `Sys.Audit` em `/access`, como faz o papel `PVEAuditor`.

**Exit code.** `2`.

## Lista de acesso incompleta

**Sintoma.** A lista avisa `These may not be all: Proxmox only lists what this token can see`.

**Causa.** O Proxmox esconde sem erro o que o token não pode ver.

**Comando.** Dê `Sys.Audit` em `/access` ao token, na interface do Proxmox ou no nó, e leia de novo:

```bash
pveum acl modify /access --tokens 'root@pam!setupvibe' --roles PVEAuditor
{{bin}} proxmox access user list
```

Um papel dado em `/access` vale ali no lugar do que vem de `/`. Se o token também muda o acesso, dê a ele em `/access` um papel com todos os privilégios de que precisa.

**Exit code.** `0`.

## root@pam que um token não muda

**Sintoma.** Alterar o `root@pam`, ou criar, alterar ou remover um token dele, termina com falta de permissão, mesmo com um token do próprio `root@pam`.

**Causa.** O Proxmox reserva essas mudanças a quem entrou como `root@pam`. Um token não conta como o usuário dele.

**Comando.** Faça no nó, como root, ou use tokens de outro usuário para as outras ferramentas:

```bash
pveum user token list root@pam
{{bin}} proxmox access token create ana@pve painel --dry-run
```

**Exit code.** `7`.

## Token que não muda o acesso

**Sintoma.** A lista aparece, mas criar, alterar ou remover termina com falta de permissão, com o nome do privilégio.

**Causa.** Usuários e tokens pedem `User.Modify` em `/access/groups`, e criar ou remover um usuário pede também `Realm.AllocateUser` em `/access/realm/<realm>`. Grupos pedem `Group.Allocate` em `/access/groups`; papéis, `Sys.Modify` em `/access`; permissões, `Permissions.Modify` no caminho. Um token com todos os privilégios do usuário pede ainda `Realm.AllocateUser` no realm e `Permissions.Modify` em `/`.

**Comando.** Veja o que a conexão pode e acrescente o que falta, na interface do Proxmox ou no nó:

```bash
{{bin}} proxmox access permissions --path /access/groups
pveum role add SetupVibeAcesso --privs "Sys.Audit Sys.Modify User.Modify Group.Allocate Realm.AllocateUser"
pveum acl modify /access --tokens 'root@pam!setupvibe' --roles SetupVibeAcesso
```

Quem tem `Permissions.Modify` em `/` pode dar qualquer permissão, inclusive a si mesmo. Prefira dar só nos caminhos que você vai liberar.

**Exit code.** `7`.

## Firewall que não liga sem regra de gerência

**Sintoma.** Ligar o firewall, ou mudar uma regra, um alias ou um conjunto, termina com `SetupVibe and the web interface of Proxmox may become unreachable`.

**Causa.** Nenhuma regra aceita com certeza a porta 8006 vinda do SetupVibe. O Proxmox a aceita sozinho do conjunto `management` e da rede local do nó, mas quem chega por outra rede, como a da Tailscale, precisa de uma regra.

**Comando.** Crie a regra, confira a linha `Port 8006` e só então ligue:

```bash
{{bin}} proxmox firewall rule add --direction in --action ACCEPT --proto tcp --dport 8006 --source 10.0.0.0/24 --yes
{{bin}} proxmox firewall show
{{bin}} proxmox firewall options set --enable --yes
```

Quando a mensagem diz que o endereço de onde o SetupVibe chega não é conhecido, confira você mesmo se a origem da regra contém esse endereço e siga com `--allow-lockout`. Tenha o console do nó à mão.

**Exit code.** `2`.

## Regra do firewall que não vale

**Sintoma.** A regra aparece na lista, mas a porta continua aberta ou fechada.

**Causa.** O firewall do datacenter, do nó ou da máquina está desligado; a placa da máquina não tem a opção `firewall`; a regra está `off`; ou outra regra, mais acima, casa primeiro.

**Comando.** Leia os avisos com `!`, confira a ordem e o estado das regras e ligue o que falta:

```bash
{{bin}} proxmox firewall show --guest 100
{{bin}} proxmox firewall rule list --guest 100
{{bin}} proxmox guest nic set 100 --nic net0 --firewall true --yes
{{bin}} proxmox firewall options set --guest 100 --enable --yes
```

O firewall do datacenter liga todos os níveis. Antes de o ligar, cubra a gerência.

**Exit code.** Nenhum: o `show` sai com `0`.

## Lista de regras que mudou

**Sintoma.** `rule set`, `move` ou `remove` termina com `changed since they were read, so nothing was sent`.

**Causa.** A posição é o que identifica a regra. Alguém mudou a lista depois da sua leitura, e o número pode ser de outra regra. O `digest` identifica a lista, e `--expect` diz qual você leu.

**Comando.** Leia de novo, ache a posição atual e repita com o `digest` novo:

```bash
{{bin}} proxmox firewall rule list --json
{{bin}} proxmox firewall rule remove 3 --expect <digest> --yes
```

**Exit code.** `2`.

## Porta ou macro que a regra não aceita

**Sintoma.** A regra termina com `--dport needs --proto`, `which has no ports` ou `already define in macro`.

**Causa.** Uma porta só existe num protocolo como `tcp` ou `udp`. Uma macro já traz protocolo e portas, e o Proxmox recusa outro valor para eles.

**Comando.** Use o protocolo com a porta, ou só a macro. Para trocar a macro de uma regra, tire-a no mesmo command:

```bash
{{bin}} proxmox firewall rule add --direction in --action ACCEPT --proto tcp --dport 443 --dry-run
{{bin}} proxmox firewall rule add --direction in --action ACCEPT --macro HTTPS --dry-run
{{bin}} proxmox firewall rule set 2 --macro= --proto tcp --dport 8443 --dry-run
```

Um intervalo usa dois-pontos, `8000:8100`, e uma regra aceita até 15 portas.

**Exit code.** `2`, quando o SetupVibe recusa; `5`, quando é o Proxmox.

## Grupo, alias ou conjunto em uso

**Sintoma.** `group remove`, `alias remove` ou `ipset remove` termina com `is in use`, ou diz que um lugar não pôde ser lido.

**Causa.** Uma regra ou um conjunto ainda cita esse nome, ou um nó fora do ar pode citar.

**Comando.** Veja os lugares, mude ou remova cada regra e tente de novo:

```bash
{{bin}} proxmox firewall group list
{{bin}} proxmox firewall rule list --guest 100
{{bin}} proxmox firewall rule remove 0 --guest 100 --yes
{{bin}} proxmox firewall group remove web --yes
```

Se um nó não foi lido, espere ele voltar. Nenhuma opção força essa remoção.

**Exit code.** `2`.

## Conjunto de IP com entradas

**Sintoma.** `ipset remove` termina com `has 2 entries. To remove it with them, pass --force`.

**Causa.** O conjunto ainda tem endereços, e o Proxmox só remove um conjunto vazio sem confirmação.

**Comando.** Confira os endereços e remova com `--force`:

```bash
{{bin}} proxmox firewall ipset show gerencia
{{bin}} proxmox firewall ipset remove gerencia --force --yes
```

**Exit code.** `2`.

## Nó sem políticas próprias

**Sintoma.** `options set` com `--node` e `--policy-in` ou `--policy-out` termina com `a node has no policy of its own`.

**Causa.** O Proxmox usa num nó as políticas do datacenter.

**Comando.** Mude a política no datacenter, ou crie uma regra no nó:

```bash
{{bin}} proxmox firewall options set --policy-in DROP --dry-run
{{bin}} proxmox firewall rule add --node pve1 --direction in --action DROP --source 203.0.113.0/24 --dry-run
```

**Exit code.** `2`.

## Mudança de firewall recusada pelo MCP

**Sintoma.** O agente mostra o plano, mas a tool não executa a mudança.

**Causa.** A mudança pode fechar a porta 8006. Um agente que perde o acesso não consegue reabri-la, por isso a tool não tem o campo que libera.

**Comando.** Peça ao agente a regra de gerência antes, ou faça a mudança você mesmo:

```bash
{{bin}} proxmox firewall show
{{bin}} proxmox firewall options set --enable --dry-run
```

**Exit code.** `2`.

## Perdi o acesso depois de mudar o firewall

**Sintoma.** O SetupVibe e a interface do Proxmox pararam de responder logo depois da mudança.

**Causa.** O firewall está ligado e nenhuma regra aceita o seu endereço na porta 8006.

**Comando.** Entre no console do nó, pelo teclado e monitor dele ou pelo acesso remoto do provedor, e pare o firewall como root:

```bash
pve-firewall stop
```

Isso tira as regras do nó até o serviço iniciar de novo. Antes disso, abra `/etc/pve/firewall/cluster.fw` e ponha `enable: 0` na seção `[OPTIONS]`, o que desliga o firewall no cluster inteiro. Rode `pve-firewall start`, crie a regra de gerência e ligue de novo com `proxmox firewall options set --enable`.

**Exit code.** `5` nos commands que não alcançam o servidor.

## Token que não alcança o firewall

**Sintoma.** Ler ou mudar o firewall termina com falta de permissão, com o nome do privilégio.

**Causa.** O datacenter, os grupos, os aliases e os conjuntos pedem `Sys.Audit` em `/` para ler e `Sys.Modify` em `/` para mudar. Um nó pede os mesmos em `/nodes/<node>`, e o log dele, `Sys.Syslog`. Uma máquina pede `VM.Audit` para ler, `VM.Config.Network` para mudar e `VM.Console` para o log, em `/vms/<vmid>`.

**Comando.** Veja o que a conexão pode e acrescente o que falta ao papel do token, no nó:

```bash
{{bin}} proxmox access permissions --path /
pveum role modify SetupVibe --append 1 --privs "Sys.Modify Sys.Syslog VM.Console"
```

Este exemplo usa o papel `SetupVibe` da página de conceito. `Sys.Modify` em `/` também permite mudar a rede dos nós e os agendamentos de backup.

**Exit code.** `7`.

## Cluster que um token não cria nem altera

**Sintoma.** Criar um cluster ou remover um nó termina com `refuses every API token`, e a mensagem traz um `pvecm`.

**Causa.** O Proxmox só aceita essas duas operações do usuário `root@pam` em pessoa. Um token de `root@pam` também é recusado, e nenhum privilégio muda isso.

**Comando.** Rode o `pvecm` da mensagem no nó, como root, ou instale o SetupVibe no nó e use uma conexão local:

```bash
{{bin}} proxmox cluster create lab --dry-run
{{bin}} proxmox connection add pve1 --local
{{bin}} proxmox cluster create lab --connection pve1
```

**Exit code.** `2`.

## Entrada em cluster que não é enviada

**Sintoma.** `proxmox cluster join` recusa e mostra um `pvecm add`, mesmo numa conexão local.

**Causa.** A entrada pede a senha de `root` do outro nó, e o `pvesh` só a recebe como argumento, que qualquer usuário da máquina lê. O SetupVibe não a pede nem a envia.

**Comando.** Leia os dados na conexão que já está no cluster, confira os avisos com `--dry-run` na conexão que vai entrar e rode o `pvecm add` no terminal desse nó, como root:

```bash
{{bin}} proxmox cluster join-info --connection casa
{{bin}} proxmox cluster join --help
```

**Exit code.** `2`.

## Cluster sem quórum

**Sintoma.** As leituras avisam `The cluster has no quorum`, e qualquer mudança no Proxmox falha.

**Causa.** Menos da metade mais um dos votos está presente. O Proxmox deixa a configuração só para leitura, para que duas partes separadas não mudem coisas diferentes, e a alta disponibilidade para. As máquinas que já rodam seguem ligadas nos nós que não usam a alta disponibilidade. Um nó com máquinas dela pode reiniciar sozinho.

**Comando.** Veja quais nós faltam, ligue-os e confira a rede entre eles. O corosync usa as portas UDP 5405 a 5412:

```bash
{{bin}} proxmox cluster status
{{bin}} proxmox ha status
```

Num cluster de dois nós, a falta de um já tira o quórum.

**Exit code.** `0` nas leituras.

## Nó que não sai do cluster

**Sintoma.** A remoção termina com `is online: turn it off first`, `a node does not remove itself` ou `the cluster would have no quorum`.

**Causa.** O nó está ligado, é o próprio nó da conexão, ou os que ficam não teriam votos suficientes.

**Comando.** Faça o backup das máquinas do nó, desligue-o e use uma conexão local num nó que fica. Se faltarem votos, ligue antes os outros nós:

```bash
{{bin}} proxmox cluster status
{{bin}} proxmox cluster node remove pve2 --dry-run
```

Depois da remoção, nunca mais ligue esse nó na mesma rede com a instalação atual.

**Exit code.** `2`.

## Grupos que o servidor não tem mais

**Sintoma.** Criar um grupo ou usar `--group` termina com `This server no longer has groups in the high availability`.

**Causa.** O Proxmox VE 9 trocou os grupos por regras de afinidade, que o SetupVibe não altera.

**Comando.** Ponha a máquina sem `--group` e crie a regra na interface do Proxmox, em Datacenter, HA, Affinity Rules:

```bash
{{bin}} proxmox ha group list
{{bin}} proxmox ha resource add 100 --dry-run
```

**Exit code.** `2` nas mudanças, `0` na lista.

## Máquina em erro na alta disponibilidade

**Sintoma.** O estado atual da máquina é `error`, e ela não liga nem muda de nó.

**Causa.** As tentativas de ligar acabaram, no nó dela e nos outros. O Proxmox deixa de mexer na máquina até alguém pedir `disabled`.

**Comando.** Peça `disabled`, corrija a causa, que costuma ser um disco ou uma ISO que só existe num nó, e peça `started` de novo:

```bash
{{bin}} proxmox ha resource set 100 --state disabled
{{bin}} proxmox ha resource show 100
{{bin}} proxmox ha resource set 100 --state started
```

**Exit code.** `0` na leitura.

## Máquina que a alta disponibilidade desligou

**Sintoma.** A máquina parou logo depois de uma mudança na alta disponibilidade.

**Causa.** `--state stopped` e `--state disabled` são pedidos de desligar. `relocate` desliga e liga no outro nó, e um container passa pelo mesmo no `migrate`.

**Comando.** Peça `started` para ligá-la. Para só deixar de vigiar, sem desligar, use `ignored` ou tire a máquina da alta disponibilidade:

```bash
{{bin}} proxmox ha resource set 100 --state started
{{bin}} proxmox ha resource set 100 --state ignored --dry-run
{{bin}} proxmox ha resource remove 100 --dry-run
```

**Exit code.** `0`.

## Grupo da alta disponibilidade em uso

**Sintoma.** A remoção do grupo termina com `is used by`, e a lista das máquinas.

**Causa.** O Proxmox não remove um grupo que uma máquina usa.

**Comando.** Tire cada máquina do grupo e repita:

```bash
{{bin}} proxmox ha resource set 100 --group=
{{bin}} proxmox ha group remove principal
```

**Exit code.** `2`.

## Destino fora do grupo restrito

**Sintoma.** Migrar ou realocar termina com `which is restricted to its nodes`.

**Causa.** O grupo da máquina é restrito, e o destino não está nele.

**Comando.** Escolha um nó do grupo, ou acrescente o destino à lista de nós. A lista nova substitui a atual:

```bash
{{bin}} proxmox ha group show principal
{{bin}} proxmox ha group set principal --nodes pve1:2,pve2:1 --dry-run
```

**Exit code.** `2`.

## Opções do datacenter incompletas

**Sintoma.** A leitura avisa `Proxmox only gave some of the options`, e `options set` termina com `did not give the present options`.

**Causa.** Sem `Sys.Audit` em `/`, o Proxmox corta a lista sem acusar erro. O SetupVibe recusa a mudança para não gravar por cima do que não viu.

**Comando.** Dê `Sys.Audit` em `/` ao token e leia de novo:

```bash
{{bin}} proxmox access permissions --path /
{{bin}} proxmox cluster options show
```

**Exit code.** `0` na leitura, `7` na mudança.

## Mudança de cluster recusada pelo MCP

**Sintoma.** O agente responde com `This tool creates no cluster`, `This tool joins no cluster` ou `This tool removes no node`.

**Causa.** As três operações não têm volta, e o Proxmox só as aceita do `root@pam` em pessoa. A tool também não recebe senha.

**Comando.** Rode você mesmo o `pvecm` que a tool mostrou, no nó, como root. Antes, veja o plano no CLI, na TUI ou na web:

```bash
{{bin}} proxmox cluster create lab --dry-run
{{bin}} proxmox cluster node remove pve2 --dry-run
```

**Exit code.** `2`.

## Token que não alcança o cluster

**Sintoma.** Ler o cluster, mudar as opções ou mudar a alta disponibilidade termina com `This needs the privilege`.

**Causa.** Ler pede `Sys.Audit` em `/`. Mudar as opções do datacenter pede também `Sys.Modify` em `/`, e mudar a alta disponibilidade, `Sys.Console` em `/`. `VM.Audit` em `/vms` mostra as máquinas.

**Comando.** Veja o que a conexão pode e acrescente o que falta ao papel do token, no nó:

```bash
{{bin}} proxmox access permissions --path /
pveum role modify SetupVibe --append 1 --privs "Sys.Modify Sys.Console"
```

`Sys.Console` em `/` também abre o shell dos nós, e `Sys.Modify`, a rede e o firewall. Dê os dois só ao token que vai usá-los.

**Exit code.** `7`.

## Envio que não cabe no armazenamento

**Sintoma.** `proxmox image upload` termina com `There is not enough free space on storage`.

**Causa.** O arquivo é maior que o espaço livre do armazenamento. O SetupVibe confere isso antes de enviar.

**Comando.** Veja o espaço de cada armazenamento, escolha outro ou apague uma imagem sem uso:

```bash
{{bin}} proxmox image targets --node pve1
{{bin}} proxmox image list --storage local
```

Pela API, o Proxmox guarda o arquivo primeiro em `/var/tmp` do nó, que também precisa de espaço e não é conferido.

**Exit code.** `2`.

## Modelo que parou no meio

**Sintoma.** `proxmox image template` termina com `VM 9000 was created, but is not a template`.

**Causa.** A VM foi criada, e uma etapa seguinte, o aumento do disco ou a conversão, falhou.

**Comando.** Não repita o comando: ele criaria outra VM. Rode o que a mensagem traz em `To finish`, no nó, como root, ou apague a VM:

```bash
qm template 9000
{{bin}} proxmox guest remove 9000 --confirm 9000
```

Se a etapa que falhou foi o aumento do disco, a mensagem traz antes um `proxmox guest resize`.

**Exit code.** `5`.

## Arquivos de cloud-init que não aparecem

**Sintoma.** `proxmox snippet list` não mostra arquivos que existem no nó.

**Causa.** O token não tem `Datastore.Allocate` no armazenamento. O Proxmox esconde os arquivos e não acusa erro. Ou nenhum armazenamento aceita o conteúdo `snippets`.

**Comando.** Veja se há um armazenamento com `snippets` e o que o token pode nele:

```bash
{{bin}} proxmox image targets
{{bin}} proxmox access permissions --path /storage/local
```

Para ligar o conteúdo, use `proxmox storage set local --content`, com a lista inteira e `snippets` no fim.

**Exit code.** `0`.

## Conteúdo de cloud-init que a API não entrega

**Sintoma.** `proxmox snippet show` ou `write` termina com `The API of Proxmox does not give the content of a snippet` ou `does not take snippets`.

**Causa.** A conexão usa um token, e a API do Proxmox não lê nem grava o conteúdo desses arquivos.

**Comando.** Rode o SetupVibe no próprio nó, com uma conexão local:

```bash
{{bin}} proxmox connection add pve1 --local
{{bin}} proxmox snippet write base-user.yaml --storage local --from ./base-user.yaml --connection pve1 --dry-run
```

Você também pode gravar o arquivo no nó, no caminho que a mensagem mostra. Listar, remover e usar numa VM funcionam por token.

**Exit code.** `2`.

## Usuário e chaves trocados por um arquivo próprio

**Sintoma.** A VM não aceita o usuário ou a chave gravados com `--user` e `--ssh-key`.

**Causa.** Um arquivo próprio na parte `user` troca o usuário, a senha e as chaves que o Proxmox gera.

**Comando.** Veja a linha `Own file`. Ponha o usuário e as chaves no arquivo ou tire o arquivo da VM:

```bash
{{bin}} proxmox guest cloudinit 100
{{bin}} proxmox guest cloudinit set 100 --custom-user= --yes
```

O conteúdo novo só chega à VM depois de refazer a imagem de cloud-init e reiniciar.

**Exit code.** nenhum; a mudança sai com `0`.

## Arquivo de cloud-init em uso

**Sintoma.** `proxmox snippet remove` termina com `is in use by`, e a lista das VMs.

**Causa.** Uma VM usa o arquivo. Sem ele, a imagem de cloud-init dela não é feita, e ela pode não ligar.

**Comando.** Tire o arquivo de cada VM e depois apague:

```bash
{{bin}} proxmox guest cloudinit set 100 --custom-user= --yes
{{bin}} proxmox snippet remove local:snippets/base-user.yaml --yes
```

`--force` apaga mesmo em uso.

**Exit code.** `2`.

## Conexão local sem permissão para os arquivos

**Sintoma.** `proxmox image upload` ou `proxmox snippet` termina com `This user cannot run install as root, which the files of the node need`.

**Causa.** A regra de `sudo` do SetupVibe libera só o `pvesh`. Os arquivos do nó pedem também `mkdir`, `install`, `mv` e `rm`, com `cat` para ler um arquivo de cloud-init e `dd` para receber pela web.

**Comando.** Prefira rodar a edição Server como root no nó, porque as outras recusam o root, ou, para enviar imagens, usar uma conexão por token. A outra saída é ampliar a regra em `/etc/sudoers.d/`. Confira os caminhos no nó:

```bash
command -v pvesh mkdir install mv rm cat dd
{{bin}} proxmox connection test pve1
```

Essa regra equivale a dar root ao usuário, porque esses programas gravam em qualquer pasta.

**Exit code.** `7`.

## Troca de arquivo recusada pelo MCP

**Sintoma.** O agente responde que não substitui um arquivo que existe nem apaga um arquivo de cloud-init em uso.

**Causa.** A tool não tem campo para isso, para que uma pessoa confira o que será perdido.

**Comando.** Rode você mesmo no CLI, na TUI ou na web, e leia o plano antes:

```bash
{{bin}} proxmox image upload ~/Downloads/debian-13.iso --node pve1 --storage local --overwrite --dry-run
{{bin}} proxmox snippet remove local:snippets/base-user.yaml --force --dry-run
```

**Exit code.** `2`.

## Disco físico em uso

**Sintoma.** `disk init` ou `disk pool create` termina com `is in use` ou com `is a disk of the system`.

**Causa.** O disco tem dados, um dono ou o próprio sistema do nó. Só um disco sem nenhum uso é aceito, e o do sistema nunca é alterado.

**Comando.** Veja o que há nele e quais estão livres:

```bash
{{bin}} proxmox disk show /dev/sdb --node pve1
{{bin}} proxmox disk list --node pve1 --unused
```

Se o disco só tem restos de um uso antigo, limpe com `disk wipe`, numa conexão local. Se ele é de um pool, remova o pool antes.

**Exit code.** `2`.

## Limpeza de disco recusada por token

**Sintoma.** `disk wipe` mostra o plano, mas a execução termina com `Proxmox lets only root@pam itself wipe a disk`.

**Causa.** O Proxmox recusa a limpeza por qualquer token de API, inclusive os do `root@pam`.

**Comando.** Rode o SetupVibe no nó, como root, com uma conexão local:

```bash
{{bin}} proxmox connection add pve1 --local
{{bin}} proxmox disk wipe /dev/sdb --node pve1 --connection pve1 --dry-run
```

Depois do plano, repita com `--confirm /dev/sdb`. A interface do Proxmox também limpa o disco, em **Disks** e **Wipe Disk**.

**Exit code.** `2`.

## Disco diferente do plano

**Sintoma.** A execução termina com `is not the disk of the plan` ou com `changed after the plan`. Nada foi enviado.

**Causa.** O caminho `/dev/sdX` agora é de outro disco. Isso acontece quando o nó reinicia ou quando um disco é trocado.

**Comando.** Ache o disco pelo número de série e faça o plano de novo:

```bash
{{bin}} proxmox disk list --node pve1
{{bin}} proxmox disk pool create tank --kind zfs --device /dev/sdb --device /dev/sdc --raid mirror --node pve1 --dry-run
```

Repita na execução os números que o plano traz em `expectSerial`, na mesma ordem dos discos.

**Exit code.** `2`.

## Disco sem número de série

**Sintoma.** Com `--expect-serial`, o comando termina com `does not report a serial number`.

**Causa.** O disco não informa a série, como acontece com discos virtuais e algumas controladoras. Não há o que comparar.

**Comando.** Confira o modelo, o tamanho e as partições:

```bash
{{bin}} proxmox disk show /dev/sdb --node pve1
```

Deixe `--expect-serial` de fora só se tiver certeza de que é o disco certo.

**Exit code.** `2`.

## Nome de pool recusado

**Sintoma.** `disk pool create` termina com `The name is already in use` ou com `ZFS keeps the names`.

**Causa.** Um pool do nó ou um armazenamento do servidor, mesmo de outro nó, já tem o nome. O ZFS também reserva os que começam com `mirror`, `raidz`, `draid` ou `spare`, e o nome `log`.

**Comando.** Veja os nomes em uso e escolha outro:

```bash
{{bin}} proxmox disk pool list --node pve1
{{bin}} proxmox storage list
```

**Exit code.** `2`.

## Pool com discos de máquinas

**Sintoma.** `disk pool remove` termina com `is not removed: these machines have disks in it`, e a lista das máquinas.

**Causa.** Uma máquina tem disco no pool, mesmo desligada ou só num snapshot. Nenhuma option passa por cima disso.

**Comando.** Mova ou remova os discos de cada máquina e veja o plano de novo:

```bash
{{bin}} proxmox guest disk move 100 --disk scsi0 --storage local-lvm --delete-source --dry-run
{{bin}} proxmox disk pool remove tank --kind zfs --node pve1 --dry-run
```

Apague também os snapshots que têm disco nele, com `proxmox snapshot remove`.

**Exit code.** `2`.

## Remoção de pool sem permissão de ver tudo

**Sintoma.** `disk pool remove` diz que o token não vê todos os armazenamentos ou todas as máquinas.

**Causa.** O Proxmox esconde o que o token não pode ver. Sem essa leitura, o SetupVibe não sabe quem usa o pool e recusa.

**Comando.** No Proxmox, dê ao token `Datastore.Audit` em `/storage` e `VM.Audit` em `/vms`. Confira e repita o plano:

```bash
{{bin}} proxmox access permissions --path /storage
{{bin}} proxmox disk pool remove tank --kind zfs --node pve1 --dry-run
```

**Exit code.** `2`.

## Disco sem saúde nem desgaste

**Sintoma.** `disk list` traz `SMART took too long`, e a saúde e o desgaste vêm vazios.

**Causa.** Um disco do nó demora a responder ao SMART, às vezes porque está parado ou com defeito. A lista foi lida de novo sem esses dados.

**Comando.** Leia um disco por vez para achar o que demora:

```bash
{{bin}} proxmox disk show /dev/sdb --node pve1
```

**Exit code.** `0`.

## Limpeza ou remoção recusada pelo MCP

**Sintoma.** O agente responde que não limpa um disco nem remove um pool.

**Causa.** Os dados não voltam. A tool não tem essas ações, para que uma pessoa confira o que será perdido.

**Comando.** Rode você mesmo no CLI, na TUI ou na web, e leia o plano antes:

```bash
{{bin}} proxmox disk wipe /dev/sdb --node pve1 --dry-run
{{bin}} proxmox disk pool remove tank --kind zfs --node pve1 --dry-run
```

**Exit code.** `2`.

## Serviço essencial do nó

**Sintoma.** `node service` termina com `SetupVibe never stops` ou com `To restart it anyway, pass --allow-essential`.

**Causa.** A conexão ou o cluster depende de `pveproxy`, `pvedaemon`, `pve-cluster`, `corosync` e `sshd`. Pará-los é recusado sempre, e reiniciá-los pode derrubar a conexão por alguns segundos.

**Comando.** Para reiniciar, veja o plano e aceite a queda:

```bash
{{bin}} proxmox node service restart pveproxy --node pve1 --allow-essential --dry-run
{{bin}} proxmox node service restart pveproxy --node pve1 --allow-essential --yes
```

Se você precisa mesmo parar um deles, use o shell do nó, com `proxmox node console`.

**Exit code.** `2`.

## Reinício de serviço sem resultado

**Sintoma.** O reinício de um serviço essencial termina com `The connection dropped and its task could not be followed`.

**Causa.** O serviço que reiniciou é o que responde ao SetupVibe. O pedido foi enviado, mas a resposta não voltou.

**Comando.** Espere alguns segundos e confira o estado:

```bash
{{bin}} proxmox node service list pve1
```

Se o nó não responde mais, entre por SSH ou pelo console físico e veja `systemctl status pveproxy`.

**Exit code.** `0`.

## Lista de pacotes que não atualiza

**Sintoma.** `node update refresh` falha e cita o repositório enterprise.

**Causa.** O repositório enterprise só responde a nós com assinatura, e ele vem ligado na instalação do Proxmox.

**Comando.** Na interface do Proxmox, abra o nó, **Updates** e **Repositories**. Desative o enterprise com **Disable** e adicione o **No-Subscription** com **Add**. Depois, leia a lista de novo:

```bash
{{bin}} proxmox node show pve1
{{bin}} proxmox node update refresh pve1 --yes
```

Um repositório próprio do Ceph pode ter o mesmo problema: troque-o do mesmo jeito.

**Exit code.** `5`.

## Energia do nó recusada pelo quórum

**Sintoma.** `node power` termina com `the cluster would be without quorum`.

**Causa.** Sem esse nó, sobram menos votos do que o cluster precisa. A configuração trava, e nós com alta disponibilidade podem reiniciar sozinhos.

**Comando.** Veja quem está fora, ligue esses nós antes e refaça o plano:

```bash
{{bin}} proxmox cluster status
{{bin}} proxmox node power reboot pve2 --dry-run
```

Num cluster de dois nós sem um voto a mais, reiniciar um tira o quórum. Se é isso que você quer, acrescente `--allow-quorum-loss`.

**Exit code.** `2`.

## Energia do nó sem o nome digitado

**Sintoma.** `node power` termina com `To go on, pass --confirm-name pve1`, mesmo com `--yes`.

**Causa.** Todas as máquinas do nó caem com ele, então o nome precisa ser digitado de novo.

**Comando.** Leia o plano e repita com o nome:

```bash
{{bin}} proxmox node power reboot pve1 --dry-run
{{bin}} proxmox node power reboot pve1 --confirm-name pve1
```

O comando não espera o nó voltar. Acompanhe com `proxmox nodes`.

**Exit code.** `2`.

## Reinício pendente que não some

**Sintoma.** `node show` continua com o reinício pendente depois de o nó reiniciar.

**Causa.** O nó iniciou com um kernel mais antigo que o mais novo instalado. Isso acontece quando um kernel foi fixado, e a API não informa a fixação.

**Comando.** Compare o kernel em uso com o mais novo:

```bash
{{bin}} proxmox node show pve1 --json
```

No shell do nó, `proxmox-boot-tool kernel list` mostra se há um fixado. Se foi de propósito, ignore o aviso.

**Exit code.** `0`.

## Registros do nó sem as linhas de um serviço

**Sintoma.** `node log --service` traz poucas linhas ou nenhuma, com `Only the last 5000 lines of the node were searched`.

**Causa.** Sem `--since`, a busca olha só as últimas 5000 linhas do nó. Num nó movimentado, elas cobrem pouco tempo.

**Comando.** Diga até quando voltar:

```bash
{{bin}} proxmox node log pve1 --service postfix --since 1d
```

Confira também o nome do serviço com `proxmox node service list`.

**Exit code.** `0`.

## Administração do nó sem permissão

**Sintoma.** Um comando de `proxmox node` termina com `This needs the privilege`, o nome do privilégio e o caminho. Ou `node task list` traz só as tarefas do próprio token.

**Causa.** Ler pede `Sys.Audit` em `/nodes/<nó>`, e os registros, `Sys.Syslog`. Serviços, lista e notas de pacotes, DNS e fuso pedem `Sys.Modify`. A energia pede `Sys.PowerMgmt` no nó e `Sys.Audit` em `/`.

**Comando.** No Proxmox, dê ao token um papel só para isso, no nó:

```bash
pveum role add SetupVibeNo --privs "Sys.Audit Sys.Syslog Sys.Modify Sys.PowerMgmt Sys.Console"
pveum acl modify /nodes/pve1 --tokens 'root@pam!setupvibe' --roles SetupVibeNo
```

Tire do papel os privilégios que você não vai usar. `Sys.Console` serve para abrir o shell do nó.

**Exit code.** `7`.

## Ação do nó recusada pelo MCP

**Sintoma.** O agente responde que não reinicia um nó, não o desliga ou não mexe num serviço.

**Causa.** As máquinas caem com o nó, e a conexão do próprio agente pode cair junto. A tool não tem essas ações nem as opções que as liberam.

**Comando.** Rode você mesmo no CLI, na TUI ou na web, e leia o plano antes:

```bash
{{bin}} proxmox node power reboot pve1 --dry-run
{{bin}} proxmox node service restart pveproxy --node pve1 --allow-essential --dry-run
```

Instalar atualizações também fica com você, pelo guia de `proxmox node update plan`.

**Exit code.** `2`.

## Histórico de uso sem dado

**Sintoma.** `metrics` mostra `There is no data in the period` ou um espaço no meio do gráfico.

**Causa.** O Proxmox não grava o uso de uma máquina desligada nem de um nó fora do ar. O que acabou de ser criado também ainda não tem histórico.

**Comando.** Veja um período maior, que alcance quando ela esteve ligada:

```bash
{{bin}} proxmox metrics guest 100 --timeframe month
```

O trecho vazio não conta como zero no resumo.

**Exit code.** `0`.

## Previsão sem número

**Sintoma.** `metrics forecast` mostra `not enough history`, sem data.

**Causa.** A previsão pede uma semana de dados. Um armazenamento novo ainda não a tem, e `--timeframe hour` e `day` nunca a alcançam.

**Comando.** Use o período padrão, de um mês, ou veja o uso até agora:

```bash
{{bin}} proxmox metrics forecast --storage backups --timeframe month
{{bin}} proxmox metrics storage backups --timeframe month
```

Se o armazenamento é novo, repita depois de uma semana.

**Exit code.** `0`.

## Máquinas que faltam nos maiores consumidores

**Sintoma.** Uma máquina não aparece em `metrics top`, e um aviso com `!` fala em `left out`, `Only the first 200` ou `did not answer`.

**Causa.** Ficou de fora a máquina sem dado no período, a de um nó que não respondeu ou a que passou do teto de 200 leituras.

**Comando.** Leia um nó por vez ou aumente a lista:

```bash
{{bin}} proxmox metrics top --node pve1 --limit 50
```

Uma máquina que não aparece nem em `proxmox guests` pede `VM.Audit` para o token.

**Exit code.** `0`.

## Armazenamento com o mesmo nome em mais de um nó

**Sintoma.** `metrics storage` termina com `Each node has its own` e os nomes dos nós.

**Causa.** `local` e `local-lvm` existem em cada nó, com espaços diferentes.

**Comando.** Diga de qual nó ler:

```bash
{{bin}} proxmox metrics storage local-lvm --node pve1
```

**Exit code.** `2`.

## Histórico de uso sem permissão

**Sintoma.** `proxmox metrics` termina com `This needs the privilege`, o nome do privilégio e o caminho.

**Causa.** O nó pede `Sys.Audit` em `/nodes/<nó>`, a máquina, `VM.Audit` em `/vms/<vmid>`, e o armazenamento, `Datastore.Audit` em `/storage/<armazenamento>`.

**Comando.** No Proxmox, dê ao token os três privilégios de leitura:

```bash
pveum role modify SetupVibe --append 1 --privs "Sys.Audit VM.Audit Datastore.Audit"
```

**Exit code.** `7`.

## Pools, etiquetas e ações em grupo do Proxmox recusadas

**Sintoma.** `proxmox pool remove` recusa com a lista de membros; `proxmox bulk` recusa com `Selection changed` ou código `409` (`plan_mismatch`) na API; `proxmox node guests start` não liga todas as máquinas; ou `proxmox bulk start` deixa máquinas pausadas de fora.

**Causa.** Um pool só pode ser removido quando está vazio. Nas ações em grupo (`bulk`) e na edição de etiquetas (`tag`), a API, a web e a TUI agem só sobre as máquinas do plano, e a API recusa quando a lista mudou. A CLI refaz a seleção na execução e, em `bulk`, recusa quando a quantidade é diferente da digitada em `--confirm-count`. Em `proxmox node guests start`, o Proxmox liga apenas máquinas com início automático (`onboot`), a menos que `--force` seja passado. Máquinas pausadas (`paused`) não entram em `start` (use `proxmox guest resume`), e qualquer `--vmid` inexistente é recusado antes de enviar.

**Comando.**

```bash
{{bin}} proxmox pool drop producao --vmid 100 --yes
{{bin}} proxmox bulk plan shutdown --pool producao
{{bin}} proxmox node guests start pve1 --force --dry-run
```

**Exit code.** `2` para confirmação ou seleção divergente, `6` para pool ou VMID inexistente e `7` quando falta `Pool.Audit`, `Pool.Allocate`, `VM.Config.Options`, `VM.PowerMgmt` ou `VM.Migrate`.

## Ansible que não está instalado

**Sintoma.** `Ansible is not installed: the program ... was not found`.

**Causa.** O Ansible não foi instalado, ou o terminal ainda não tem `~/.local/bin` no `PATH`.

**O que fazer.** Rode o comando de instalação que a mensagem traz e abra outro terminal.

```bash
{{bin}} install ansible
{{bin}} ansible doctor
```

**Exit code.** `6`.

## Chave do Ansible ausente ou errada

**Sintoma.** `has no key in the vault` ou `does not open`, ao gravar um segredo ou cadastrar uma chave. No `ansible ping`, `Attempting to decrypt but no vault secrets found`.

**Causa.** A chave do ambiente não está nesta máquina, ou é de outro ambiente ou de antes de uma troca. Nada é mudado.

**O que fazer.** Veja o estado, importe a cópia atual ou cadastre a chave que a equipe usa. Sem nenhuma cópia, os segredos não abrem mais.

```bash
{{bin}} ansible key list
{{bin}} ansible key import ~/production.svkey
```

**Exit code.** `4`; no `ping`, `5`.

## Máquina do Ansible que não responde

**Sintoma.** O `ansible ping` mostra `refused`, `down` ou `failed` e termina com erro, com o resultado de todas as máquinas.

**Causa.** `refused`: a conta ou a chave SSH não foi aceita, falta a senha do sudo, ou a identidade SSH mudou ou não é conhecida. `down`: máquina desligada, endereço errado ou porta fechada. `failed`: falta o Python 3 ou a pasta temporária não pôde ser criada.

**O que fazer.** Leia a solução ao lado da máquina. Teste com `ssh`, corrija a conta ou o endereço, e grave a senha do sudo como segredo. Se a identidade mudou, confirme com quem cuida do servidor antes de esquecer a antiga: outro pode estar no lugar dele.

```bash
{{bin}} ansible ping --limit web-01
{{bin}} ansible host set web-01 --address 10.0.0.15 --user deploy
{{bin}} ansible secret set --as become --host web-01
```

**Exit code.** `5`.

## Swarm que só responde num manager

**Sintoma.** `docker nodes`, `docker secrets` ou `docker configs` mostra `available: false`, ou `docker node show` sai com a mensagem de que a máquina não é manager.

**Causa.** Só um manager do Swarm lê e muda nós, segredos e configs. Numa máquina worker ou fora do Swarm, as listas saem vazias com os endereços dos managers, e a leitura de um item recusa.

**Comando.** Rode o mesmo command num dos managers listados:

```bash
{{bin}} docker nodes --json
```

**Exit code.** `0` nas listas; `5` na leitura de um item.

## Token de entrada que não aparece

**Sintoma.** `docker swarm join worker --reveal` sai com erro de uso, ou o JSON não traz o token.

**Causa.** O token só aparece num terminal interativo, sem `--json`. Nenhuma outra saída mostra o token, nem a TUI, a web, a API ou o MCP.

**Comando.** Abra um terminal no manager e rode:

```bash
{{bin}} docker swarm join worker --reveal
```

Se o token pode ter vazado, troque-o com `{{bin}} docker swarm rotate worker --yes`.

**Exit code.** `2`.

## Histórico de logs vazio ou com lacuna

**Sintoma.** `docker logs history read` mostra `No saved log lines match this filter.`, ou `docker logs history show` lista uma lacuna.

**Causa.** O histórico só guarda linhas a partir do momento em que a fonte foi ligada, e só com o serviço do SetupVibe rodando. Quando a Engine descarta linhas antes da coleta, por exemplo com o serviço parado, o período vira lacuna. O dia de `--day` é em UTC.

**Comando.** Confira a fonte, o estado do serviço e o dia em UTC:

```bash
{{bin}} docker logs history show service app_web
{{bin}} service status
```

**Exit code.** `0`; `6` quando a fonte não tem histórico.

## Máquina com identidade SSH trocada

**Sintoma.** `machines trust`, `machines status`, `machines keys install` ou `machines tailscale use-address` param com `The SSH identity of <máquina> is not the known one` (5), ou a máquina aparece `! refused` com `is not known yet`. **Causa.** A chave de host que a máquina apresenta não é a do seu `~/.ssh/known_hosts`, ou ainda não foi confirmada. Pode ser uma reinstalação, um endereço que agora aponta para outra máquina ou alguém no meio do caminho. Não há opção para ignorar: todo `ssh` do módulo usa `StrictHostKeyChecking=yes`. **Comando.** Confirme a impressão digital com quem administra a máquina, por outro canal. Se a troca é esperada, tire a linha antiga e confirme de novo.

```bash
ssh-keygen -R 192.0.2.10
{{bin}} machines trust vps-1 --dry-run
{{bin}} machines trust vps-1
```

Login só por senha também deixa a máquina `! refused` no `machines status`: o SetupVibe não guarda senha. Instale uma chave e leia de novo.

```bash
{{bin}} machines keys install vps-1 --key ~/.ssh/deploy.pub
{{bin}} machines status vps-1
```
