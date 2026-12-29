# Changelog

All notable changes to **SetupVibe** are documented in this file.
<!-- specsfy:changelog:start -->
## [Não lançado]

## [2.0.0-dev.130] - 2026-12-29

As telas das Máquinas mostram o uso, as pendências e o próximo passo de cada uma, e o cadastro entende o comando ssh colado.

### Alterado

- **Telas das Máquinas com mais informação e ajuda (spec 0122):** a lista mostra o estado, o sistema, o uso de CPU, memória e disco, as pendências e o próximo passo de cada máquina, com o botão que o resolve. O próximo passo é o mesmo na CLI, na API, no MCP, na web e na TUI. No cadastro, cole o comando `ssh` que o provedor mandou e os campos se preenchem, sem executar nada; a ajuda acompanha o campo e, ao salvar, a tela segue para confirmar a identidade. A lista vazia e a importação explicam por onde começar.

## [2.0.0-dev.129] - 2026-12-29

As Máquinas ganham terminal, comandos, atualização, reinício e histórico por SSH. Esta versão também entrega as novidades da dev.128.

### Adicionado

- **Ações nas Máquinas por SSH (spec 0119):** abra o terminal de uma máquina, rode um comando em uma ou em várias, atualize os pacotes, reinicie, prepare um servidor com o SetupVibe Remote e gere o inventário do Ansible. Cada ação mostra o plano antes e o resultado por máquina, e o histórico guarda o que foi feito, sem segredo. O reinício pede o nome de cada máquina, não derruba todos os managers do Docker Swarm e nunca reinicia a máquina onde o SetupVibe roda. O comando livre e o terminal ficam na CLI e na TUI; pela web e pela API, as demais ações; pelo MCP, um agente lê o histórico e atualiza os pacotes.

### Corrigido

- **Pacotes da dev.128:** a versão 2.0.0-dev.128 não teve pacote publicado, e as novidades dela chegam nesta versão.

## [2.0.0-dev.128] - 2026-12-29

O SetupVibe passa a cuidar das suas outras máquinas por SSH, configura o Tailscale com uma credencial só e simplifica o Proxmox.

### Adicionado

- **Tailscale com uma credencial só (spec 0117):** ligue um cliente OAuth ou um token de API uma vez e o SetupVibe prepara a etiqueta, põe esta máquina na rede sem navegador, aprova máquinas novas e cuida do vencimento das chaves. O valor fica cifrado no cofre e nunca volta para a tela. Vale na CLI, API, web e TUI; pelo MCP, um agente lê a rede e aprova uma máquina.
- **Máquinas por SSH (spec 0118):** guarde a lista das suas outras máquinas, à mão ou importada do SSH, do Tailscale, do Docker Swarm, do Ansible e do Proxmox. Confirme a identidade de cada uma, leia o estado de todas, cuide das chaves e instale o Tailscale em várias de uma vez, com uma chave de uso único para cada. O SetupVibe não guarda senha e para quando a identidade de um servidor muda. Vale na Remote, Server, Linux e Omarchy, na CLI, API, web e TUI; pelo MCP, um agente lê, atualiza o estado e instala o Tailscale.
- **Editar um servidor Proxmox (spec 0120):** mude o endereço, o token e a conferência do certificado de uma conexão, com teste antes de gravar.

### Alterado

- **Telas do Proxmox mais simples (spec 0121):** as máquinas aparecem primeiro, com o estado do token e o próximo passo. A VM onde o SetupVibe roda fica protegida contra desligar, reiniciar e apagar.
- **Menu lateral:** o item e o subitem abertos usam a cor do grupo, sem retângulo em volta.
- **Logs:** a lista não repete o nome do arquivo em cada linha e a tela explica o que mostra.

### Corrigido

- **Proxmox pelo nome do Tailscale:** a conexão encontra um servidor `.ts.net` mesmo quando o DNS do sistema falha.

## [2.0.0-dev.127] - 2026-12-29

O Docker ganha a gestão do Swarm e o histórico de logs na CLI, API, MCP, web e TUI, e a edição Windows ganha o ReviOS como item opcional.

### Adicionado

- **Nós, segredos e configs do Docker Swarm (spec 0114):** veja os nós do cluster, esvazie um nó antes de desligar a máquina, promova, rebaixe, etiquete e remova, crie redes, volumes, segredos e configs e siga os passos para pôr uma máquina nova. O valor de um segredo nunca volta, e o token de entrada só aparece no terminal. Vale na CLI, API, web e TUI; pelo MCP, um agente lê, põe etiquetas, volta um nó ao trabalho e cria redes, volumes e configs.
- **Histórico de logs do Docker (spec 0115):** guarde nesta máquina os logs de um container ou serviço, de 1 a 90 dias, com um limite total de espaço. Leia por dia, filtre por texto e saída, baixe o recorte e veja quando faltam linhas. Vem desligado; desligar preserva os arquivos e apagar pede o nome digitado. Vale na CLI, API, web e TUI; pelo MCP, um agente lista, lê e liga.
- **ReviOS no Windows (spec 0116):** o item opcional `revios` baixa o Playbook e o AME Wizard, confere o SHA-256 e abre o assistente, depois de um aviso e da palavra REVIOS digitada. O SetupVibe não aplica o Playbook, e o item não entra em kits, no `auto` nem na marcação em lote.

### Corrigido

- **Salvar arquivo de stack pela web:** a gravação falhava na versão anterior.
- **Logs ao vivo no celular:** os botões não ficam mais uns sobre os outros e cada linha usa a largura toda da tela.
- **Caminho da página no Docker:** a trilha das telas de stacks e de logs não fica mais cortada pelo cabeçalho.

## [2.0.0-dev.126] - 2026-12-29

O Proxmox ganha pools de recursos, etiquetas e ações em grupo na CLI, API, MCP, web e TUI.

### Adicionado

- **Pools, etiquetas e ações em grupo no Proxmox (spec 0108):** crie e edite pools de recursos, ponha e tire etiquetas de várias máquinas e ligue, desligue, pare, reinicie ou suspenda um grupo de uma vez, com o plano de quem recebe e de quem fica de fora, limite de máquinas ao mesmo tempo e resultado por máquina. Também liga, desliga e migra todas as máquinas de um nó. Tudo que não é ligar pede a quantidade ou o nome digitado. Vale na CLI, API, web e TUI; pelo MCP, um agente organiza e liga, sem desligar.

## [2.0.0-dev.125] - 2026-12-29

O Ansible executa playbooks pela CLI, API, MCP, web e TUI, com modelos prontos, Galaxy, documentação dos módulos e conferência; a web ganha endereços sem parâmetros e telas de entrada novas.

### Adicionado

- **Ansible executa playbooks (spec 0110):** CLI, API, MCP, web e TUI mostram o plano, simulam e executam um playbook ou um comando avulso, com o andamento por máquina, cancelamento, repetição só nas máquinas que falharam e histórico com o autor de cada execução. A saída nunca mostra o valor de um segredo. Pelo MCP, a execução simula por padrão.
- **Modelos de playbook (spec 0113):** sete modelos prontos: preparar uma VPS nova, servidor com Docker, publicar uma aplicação com Compose, backup para fora do servidor, atualizar os servidores, acesso da equipe e conferência geral. O da VPS cria o administrador, liga firewall, fail2ban e atualizações automáticas e só fecha a entrada do root depois de provar o acesso novo.
- **Galaxy, módulos e conferência do Ansible (spec 0113):** o SetupVibe instala, atualiza e remove as roles e coleções que o projeto pede, mostra a documentação dos módulos sem sair do sistema e confere os arquivos com o ansible-lint, com correção automática mostrada antes de gravar. O inventário ganhou o item opcional `ansible-lint`.

### Alterado

- **Endereços da web sem parâmetros (spec 0111):** cada aba, filtro, máquina, segredo, container e servidor tem página e endereço próprios, sem `?` no endereço.
- **Entrada e primeira execução da web (spec 0112):** as duas telas seguem o modelo Terminal, com uma foto de fundo sorteada sob uma camada preta de 75%.

### Corrigido

- **Ansible que não abre:** instalar de novo refaz a instalação, e o Ansible fica preso ao Python 3.14.

## [2.0.0-dev.124] - 2026-12-28

Web com barra lateral em grupos coloridos, kits com capa, cabeçalho na cor do grupo e dados em duas colunas no celular e no tablet.

### Alterado

- **Barra lateral da web:** um pouco mais larga e com grupos que abrem e fecham. O navegador guarda o estado de cada grupo; na primeira visita só o primeiro fica aberto. Um grupo fechado continua mostrando a soma das pendências.
- **Pílulas em telas estreitas:** as abas e os seletores da web quebram linha e ficam centralizados quando não cabem na largura, em vez de rolar para o lado.
- **Grupos da barra lateral:** cada grupo da web tem ícone, borda discreta e cor própria, e os itens ficam recuados sob o nome dele. As cores acompanham a paleta escolhida.
- **Barra lateral reorganizada:** Sistema, Tailscale e Docker viram grupos próprios, com as telas de cada um dentro. Painel e Migração ficam no topo e Sobre fica no fim. A barra ficou um pouco mais larga. As teclas não mudam. As telas também ganharam mais respiro nas bordas.
- **Kits com capa:** cada kit do Inventário tem uma imagem com os símbolos das tecnologias dele, e os botões ocupam a largura do cartão. A lista de ferramentas fica na página do kit.
- **Inventário mais limpo:** a tabela não repete o botão Instalar em cada linha (instale pela página do item ou marcando as linhas) e as abas com zero itens não aparecem.
- **Cabeçalho das páginas:** cada página da web abre com uma faixa pontilhada na cor do grupo dela na barra lateral, com ícone maior e título. Os botões ficam logo abaixo.
- **Container sem tradução:** a web, a TUI, a CLI e os manuais em português passam a usar "container" e "containers".

### Corrigido

- **Faixa de números em celular e tablet:** os dados ficam em duas colunas, e um valor longo, como o e-mail da tailnet, não encosta mais no número ao lado.

## [2.0.0-dev.123] - 2026-12-28

O Carbon volta a instalar, na versão 3.17.0, que corrige duas falhas de segurança.

### Corrigido

- **Carbon 3.17.0:** o Composer recusava a versão 3.16.0, que tem duas falhas de segurança publicadas, e a instalação parava com erro. A 3.17.0 corrige as duas.

## [2.0.0-dev.122] - 2026-12-28

O SetupVibe cuida de projetos Ansible: máquinas, variáveis, segredos cifrados e chaves, na CLI, na API, no MCP, na web e na TUI.

### Adicionado

- **Patrocínio da StayCloud:** o README da v2 mostra o banner da StayCloud, patrocinadora do SetupVibe, com o aviso de link de afiliado.
- **Ansible: projetos, máquinas e segredos (spec 0109):** o módulo novo existe na CLI (`ansible`), na API, no MCP (`ansible_projects` e `ansible_action`), na web e na TUI, em todas as edições menos `windows`. Ele registra ou cria projetos, edita máquinas, grupos e variáveis nos arquivos do próprio Ansible sem perder comentários, testa a conexão por SSH, lê informações das máquinas e traz um diagnóstico com a solução de cada problema.
- **Segredos do Ansible:** cada valor fica cifrado no projeto pelo Ansible Vault, e a chave de cada ambiente fica no cofre do SetupVibe. Dá para gerar, trocar e procurar senhas em texto aberto, exportar uma cópia cifrada da chave e trocá-la sem deixar arquivos pela metade. O MCP nunca vê um valor. O `ansible-playbook` abre os segredos pelo programa `setupvibe-<edição>-client`; executar playbooks pelo SetupVibe vem numa próxima versão.
- **Ansible na Omarchy:** o inventário ganhou o item `ansible`, opcional, instalado pelo mise.

### Alterado

- **Letras menores na web:** o painel usa a escala de letras do Agentfy, com 14 px em botões e tabelas e 22 px no título da página. No celular, os campos seguem em 16 px para a página não ampliar sozinha.

### Corrigido

- **Carbon numa máquina nova:** a instalação global pelo Composer agora encontra o PHP instalado na mesma execução. Antes parava com "env: php: No such file or directory".

## [2.0.0-dev.121] - 2026-12-27

O Proxmox mostra o histórico de uso em gráficos, com os maiores consumidores e a previsão de quando um armazenamento enche.

### Adicionado

- **Proxmox: histórico de uso e gráficos (spec 0107):** `proxmox metrics node`, `guest` e `storage` leem o processador, a memória, a rede, o disco e o espaço da última hora, dia, semana, mês ou ano, com mínimo, média, máximo e tendência; `metrics top` mostra os maiores consumidores e `metrics forecast` estima quando um armazenamento enche. Só leitura. Rotas `metrics/` na API, tool `proxmox_metrics` no MCP, gráficos no nó, no guest e no armazenamento da web e tela do histórico na TUI (tecla `%`).

## [2.0.0-dev.120] - 2026-12-27

Proxmox: administração do nó (spec 0106)

### Adicionado

- Proxmox: administração do nó, com o estado detalhado, os serviços, as atualizações pendentes e o guia de instalação, DNS e fuso, certificados, registros do sistema, tarefas e energia, pela CLI, API, MCP, web e TUI. Parar um serviço essencial é recusado, reiniciar ou desligar o nó pede o nome digitado, e o MCP não tem energia.

## [2.0.0-dev.119] - 2026-12-27

Proxmox: discos do nó, SMART e pools de armazenamento (spec 0105)

### Adicionado

- Proxmox: discos físicos do nó com saúde SMART e desgaste, inicializar com GPT, limpar pela conexão local com o caminho digitado, e criar e remover grupos LVM, pools LVM-thin, pools ZFS e diretórios já registrados como armazenamento, pela CLI, API, MCP, web e TUI. O disco do sistema nunca é tocado e o MCP não limpa disco nem remove pool.

## [2.0.0-dev.118] - 2026-12-27

Proxmox: envio de arquivos em fluxo, modelo a partir de imagem de nuvem e arquivos próprios de cloud-init.

### Adicionado

- Proxmox: enviar ISO, modelo de contêiner e imagem de disco do computador em fluxo, com progresso e cancelamento; baixar imagem de disco por URL; criar um modelo de máquina a partir de uma imagem de nuvem com um command (`proxmox image template`); e arquivos próprios de cloud-init (`proxmox snippet` e as opções `--custom-*` de `guest cloudinit set`), na CLI, na API, no MCP (95 tools), na web e na TUI.

## [2.0.0-dev.117] - 2026-12-27

Cluster e alta disponibilidade do Proxmox, com o guia de entrada pelo pvecm (spec 0103).

### Adicionado

- Proxmox: cluster e alta disponibilidade, com quórum, nós, opções do datacenter, recursos e grupos, em `proxmox cluster` e `proxmox ha`, na API, nas tools `proxmox_cluster` e `proxmox_cluster_action`, na seção Cluster da web e na tecla `]` da TUI. Criar cluster e remover nó valem pela conexão local, e entrar num cluster é um guia com o plano e o `pvecm add`, porque o Proxmox só aceita root@pam nessas rotas.

## [2.0.0-dev.116] - 2026-12-27

Firewall do Proxmox nos três níveis, com proteção contra trancar a gerência (spec 0102).

### Adicionado

- Proxmox: firewall do datacenter, do nó e da máquina, com regras, grupos de segurança, aliases, conjuntos de IP, opções, macros e log, em `proxmox firewall`, na API, nas tools `proxmox_firewall` e `proxmox_firewall_action`, na seção Firewall da web e na tecla `[` da TUI. Ligar o firewall, endurecer a política de entrada ou tirar a regra que cobre a porta 8006 só passam com `--allow-lockout`.

## [2.0.0-dev.115] - 2026-12-27

Proxmox: usuários, grupos, papéis, tokens e permissões (spec 0101)

### Adicionado

- Proxmox: usuários, grupos, papéis, tokens de API e permissões com `proxmox access` (22 commands), permissões efetivas, o segredo de um token novo mostrado uma vez ou guardado como conexão, e a proteção do acesso da própria conexão com `--allow-self`; tools `proxmox_access` e `proxmox_access_action` (89), seção Acesso na web e tecla - na TUI.

### Corrigido

- Testes: o caso do `doctor --fix` na web espera o botão ficar ligado antes de clicar, e o caso de textos longos dos armazenamentos na TUI tem limite de 20 s.

## [2.0.0-dev.114] - 2026-12-26

Proxmox: armazenamentos

### Adicionado

- Proxmox: ler os armazenamentos definidos, com os campos de cada tipo, o uso por nó e quem usa cada um, com proxmox storage list e show, na web (seção Armazenamento) e na TUI (tecla igual).
- Proxmox: criar, alterar e remover armazenamento de pasta, NFS, CIFS, Proxmox Backup Server, LVM, LVM thin e ZFS com proxmox storage create, set e remove.
- Proxmox: a senha de um armazenamento entra só por --password-stdin ou --password-env, por campo escondido na TUI e na web e por rota própria na API; a rota de operações e o MCP não a recebem.
- Proxmox: remover tira só a definição; o armazenamento do sistema e um com discos de máquinas não são removidos, e um token que não vê as máquinas não remove armazenamento com discos.
- MCP: tools proxmox_storage_config e proxmox_storage_action (87 tools).

### Corrigido

- CLI: a mensagem de argumentos a mais não repete o que foi digitado, para não mostrar um segredo escrito depois de uma flag.

## [2.0.0-dev.113] - 2026-12-26

Proxmox: redes do nó

### Adicionado

- Proxmox: ler as interfaces de rede de cada nó (física, bridge, bond e VLAN), as mudanças pendentes e quem usa cada bridge, com proxmox network list e show, na web (seção Rede) e na TUI (tecla ponto e vírgula).
- Proxmox: criar, alterar e remover bridge, VLAN e bond com proxmox network create, set e remove; a mudança fica pendente até aplicar.
- Proxmox: aplicar e descartar as mudanças pendentes com proxmox network apply e revert, com a diferença no plano e a conferência de que ela não mudou (--expect).
- Proxmox: a interface pela qual o nó é alcançado não é removida e só muda com --allow-management.
- MCP: tools proxmox_network e proxmox_network_action (85 tools).

## [2.0.0-dev.112] - 2026-12-26

Proxmox: console das máquinas e dos nós

### Adicionado

- Proxmox: entrar no console de texto de um contêiner ou de uma VM com porta serial pelo terminal, com proxmox guest console, pela API do Proxmox e no próprio nó.
- Proxmox: abrir o shell de um nó com proxmox node console.
- Proxmox: endereço do console na interface do Proxmox, com --link, no detalhe da máquina, nos nós, na web (Abrir console e Abrir shell) e na TUI (tecla ponto).
- MCP: tool proxmox_console, de leitura (83 tools); API, MCP e web não abrem sessão de terminal.

### Alterado

- API: um command que pede terminal, como qemu vm console, responde 400 na rota de operações, com a explicação; antes era 403.

## [2.0.0-dev.111] - 2026-12-26

Proxmox: cloud-init das VMs

### Adicionado

- Proxmox: ler o cloud-init de uma VM (unidade, usuário, chaves SSH, rede de cada placa, DNS e mudanças pendentes), com proxmox guest cloudinit, na web e na TUI.
- Proxmox: gravar usuário, chaves públicas de SSH, endereço de cada placa e DNS no cloud-init, com proxmox guest cloudinit set; a senha não passa por nenhuma superfície.
- Proxmox: criar e remover a unidade de cloud-init, regenerar a imagem e ver a configuração gerada, com a senha mascarada.
- CLI: uma opção pode ser repetida quando o command declara, como --ssh-key, --ip e --ip6.
- MCP: tools proxmox_guest_cloudinit e proxmox_guest_cloudinit_action (82 tools).

### Corrigido

- A cobertura dos manuais passa a ler tools do MCP com esquema estrito.

## [2.0.0-dev.110] - 2026-12-26

Proxmox: mídia de CD, ordem de boot, mover disco e rodar agendamento agora

### Adicionado

- Proxmox: trocar ou tirar a mídia do leitor de CD de uma VM, com proxmox guest media, na web e na TUI.
- Proxmox: ler e mudar a ordem de boot de uma VM, com proxmox guest boot, na web e na TUI.
- Proxmox: mover um disco de VM ou um volume de contêiner para outro armazenamento do nó, com proxmox guest disk move.
- Proxmox: rodar agora um agendamento de backup, com proxmox backup job run, o resultado por nó e as opções do agendamento.
- MCP: tools proxmox_guest_media e proxmox_guest_boot, ação move em proxmox_guest_disk e ação run em proxmox_backup_job_action (80 tools).

## [2.0.0-dev.109] - 2026-12-26

Proxmox: catálogo, download e remoção de imagens, discos e placas de rede na CLI, API, MCP, web e TUI.

### Adicionado

- Proxmox: `proxmox image catalog` lista os templates do catálogo do Proxmox, `proxmox image download` baixa uma ISO ou um template por URL, ou um template do catálogo, pelo próprio nó, e `proxmox image remove` apaga a imagem com o volume digitado (spec 0095). Endereço com usuário e senha é recusado.
- Proxmox: `proxmox guest disk add` cria um disco de VM ou um ponto de montagem de contêiner e `proxmox guest disk remove` destaca o disco, que fica guardado como disco sem uso, ou apaga o volume com o ID digitado. O disco de boot, o `rootfs` e o leitor de CD não saem.
- Proxmox: `proxmox guest nic add`, `nic set` e `nic remove` acrescentam, alteram e removem placas de rede, com bridge, VLAN, firewall, modelo e endereço; a alteração envia só o que mudou e mantém o MAC.
- API e MCP: rota `GET /api/v1/proxmox/:connection/image-catalog`, sete operações novas e quatro tools, `proxmox_image_catalog`, `proxmox_image_manage`, `proxmox_guest_disk` e `proxmox_guest_nic` (78 no total). A leitura do guest traz o firewall e o gateway de cada placa, os discos sem uso e o disco de boot.
- Web: seção Imagens na página do Proxmox, com Baixar imagem e Apagar, e no detalhe da máquina Adicionar disco, Remover, Adicionar placa, Editar e Remover. TUI: teclas `y` (Imagens), `b` (Discos) e `w` (Placas) na aba Proxmox.

### Alterado

- TUI: a tecla `r` da aba Proxmox passa a se chamar Aumentar disco. `proxmox guest show` lista também os discos sem uso.

### Corrigido

- Web: ao fechar um diálogo, o foco volta ao botão que o abriu.

## [2.0.0-dev.108] - 2026-12-26

Proxmox: criar VM e contêiner, alterar recursos e aumentar disco na CLI, API, MCP, web e TUI.

### Adicionado

- Proxmox: `proxmox vm create` e `proxmox ct create` criam VM e contêiner com nó, nome, ID, núcleos, memória, disco, ISO ou template, bridge e início automático, na CLI, na API, no MCP, na web e na TUI (spec 0094). Nenhuma superfície pede senha: o contêiner entra por chave pública ou pelo console do nó.
- Proxmox: `proxmox guest set` altera núcleos, memória, swap, nome, descrição e início automático, e `proxmox guest resize` aumenta um disco com `+N` ou tamanho final em GiB.
- Proxmox: `proxmox image list` lista ISOs e templates de contêiner de um nó e `proxmox bridges` lista as bridges, também por `GET /api/v1/proxmox/:connection/images` e `/bridges`.
- MCP: quatro tools novas do Proxmox, `proxmox_images`, `proxmox_bridges`, `proxmox_guest_create` e `proxmox_guest_config`.
- Web: botões Nova VM e Novo contêiner na página do Proxmox e, no detalhe da máquina, Editar e Aumentar disco, sempre com plano, confirmação, andamento e resultado. TUI: teclas `M`, `i` e `r` na aba Proxmox.
- Proxmox: o plano de um contêiner privilegiado avisa que o token precisa de `Sys.Modify` em `/` e que privilegiado com aninhamento só é aceito do próprio `root@pam`.

### Alterado

- Web: as páginas do Proxmox carregam na primeira visita, fora do primeiro carregamento, que segue abaixo de 400 KB com gzip.

## [2.0.0-dev.107] - 2026-12-26

Proxmox: agendamentos de backup, retenção, proteção e anotações na CLI, API, MCP, web e TUI.

### Adicionado

- Proxmox: agendamentos de backup do cluster com `proxmox backup job list|show|create|update|remove`, na CLI, na API, no MCP, na web e na TUI (spec 0093), com horário, máquinas, armazenamento, retenção e ligar ou desligar.
- Proxmox: `proxmox backup uncovered` lista as VMs e os contêineres que nenhum agendamento cobre, e a web e a TUI avisam na tela dos agendamentos.
- Proxmox: `proxmox backup update` altera as anotações e a proteção de um backup; a web edita no detalhe do backup e a TUI pela tecla `i`.
- API: três rotas de leitura em `/api/v1/proxmox/:connection/backup-jobs` e quatro operações novas; MCP com quatro tools novas do Proxmox.

### Alterado

- Apagar um agendamento e tirar a proteção de um backup pedem a confirmação digitada (ID do agendamento ou volume).
- A recusa ao apagar um backup protegido passa a indicar a alteração da proteção pelo próprio SetupVibe, e as dicas de permissão citam `Sys.Audit`, `Sys.Modify` e `Datastore.Allocate` para os agendamentos.

## [2.0.0-dev.106] - 2026-12-26

Proxmox: backups, restauração e migração de VMs e contêineres na CLI, API, MCP, web e TUI.

### Adicionado

- Proxmox: backups de VMs e contêineres com `proxmox backup list|create|remove|restore`, na CLI, na API, no MCP, na web e na TUI (spec 0092). A restauração vai para um ID novo por padrão, com endereços MAC novos.
- Proxmox: migração entre nós do cluster com `proxmox guest migrate`, online para VM ligada e com reinício para contêiner ligado.
- API: rota `GET /api/v1/proxmox/:connection/backups` e quatro operações novas; MCP com quatro tools novas do Proxmox.

### Alterado

- Apagar backup e restaurar por cima de uma máquina pedem a confirmação digitada (volume ou ID); criar um backup não apaga backups antigos pela retenção do armazenamento.
- Dicas de permissão do Proxmox na TUI e na web citam os papéis que snapshots, clone, backups e migração pedem, e o estado vazio dos backups avisa quando o token pode estar escondendo backups.

## [2.0.0-dev.105] - 2026-12-25

Proxmox: snapshots, clone e remoção de VMs e contêineres na CLI, API, MCP, web e TUI.

### Adicionado

- Proxmox: snapshots de VMs e contêineres com `proxmox snapshot list|create|rollback|remove`, na CLI, na API, no MCP, na web e na TUI (spec 0091).
- Proxmox: clone com `proxmox guest clone` (próximo ID livre, completo ou ligado, nó e armazenamento de destino) e remoção com `proxmox guest remove`, só com a máquina desligada.
- API: rota `GET /api/v1/proxmox/:connection/guests/:vmid/snapshots` e cinco operações novas; MCP com quatro tools novas do Proxmox.

### Alterado

- Voltar a um snapshot, apagar snapshot, remover máquina e parar à força pedem a confirmação digitada (nome ou ID); pela API a execução sem ela é recusada com 400 antes de consumir o plano.
- TUI do Proxmox: PgUp e PgDn rolam o plano enquanto a confirmação é digitada, e a dica de permissão cita o papel PVESDNUser para clonar no Proxmox VE 8 ou mais novo.

## [2.0.0-dev.104] - 2026-12-25

Proxmox VE na CLI, API, MCP, web e TUI

### Adicionado

- Proxmox VE: conexões por API com token ou locais por pvesh, nós, VMs, contêineres e armazenamento, com ligar, desligar, reiniciar e parar pela CLI, API, MCP, web e TUI (spec 0090)

### Alterado

- Web: rótulos em caixa normal no fluxo de logs e no mapa da stack, fonte mono só na saída dos programas e dados do Proxmox em peças separadas, pela revisão com o Hallmark
- TUI: com onze módulos o Proxmox fica sem tecla numérica; nas edições linux, server e remote o Docker passa à tecla 9 e Configurações à tecla 0

## [2.0.0-dev.103] - 2026-12-25

Teste instável da tela de stacks corrigido e log completo na verificação de cobertura

### Corrigido

- O teste da tela de stacks esperava o título e conferia os botões antes de o detalhe chegar, o que derrubava a verificação de cobertura de vez em quando e deixou a v2.0.0-dev.102 sem binários por dois dias; a verificação de cobertura agora entrega o log inteiro quando um teste falha.

## [2.0.0-dev.102] - 2026-12-23

Stacks com mapa visual, seleção gravada no banco e edição pelo arquivo fonte

### Adicionado

- Stacks do Swarm: tela Selecionar stacks do servidor, com o arquivo fonte de cada stack gravado no banco do serviço, e Mapa da stack com serviços, redes, volumes, segredos, configs, portas e as diferenças entre o arquivo e o Swarm, na web, na TUI, na CLI e no MCP.

### Alterado

- A edição e o deploy de uma stack partem do arquivo fonte dela, gravado no lugar com trava contra mudança feita por fora e versões anteriores guardadas; a geração de YAML a partir dos serviços em execução saiu do produto.

## [2.0.0-dev.101] - 2026-12-23

Gestão de stacks do Docker Swarm na TUI, na web, na API e no MCP (spec 0088)

### Adicionado

- Gestão de stacks do Docker Swarm na TUI, na web, na API e no MCP: listar, ver o detalhe com serviços, redes, configs e segredos, criar, editar o YAML com validação, fazer deploy com plano e remover com o nome digitado.
- Arquivo de cada stack em ~/.setupvibe/stacks/<nome>/stack.yml, com permissão 0600 e as 10 versões anteriores guardadas; a stack portainer usa o arquivo do item portainer.
- YAML gerado a partir dos serviços em execução para stacks criadas fora do SetupVibe (docker stack export), com aviso de revisão antes de salvar.
- Seis tools de stack no MCP por stdio e por HTTP: docker_stacks, docker_stack_show, docker_stack_export, docker_stack_save, docker_stack_deploy e docker_stack_remove.

### Corrigido

- O teste da web das correções seguras do doctor ganhou mais tempo de espera e deixou de falhar em máquinas lentas da integração contínua.

## [2.0.0-dev.100] - 2026-12-22

Correção da instalação do PHP com extensão PECL que não compila e do teste em contêiner da edição Linux (spec 0086)

### Corrigido

- Uma extensão PECL que não compila na versão do PHP, como o xdebug no PHP 8.6, vira aviso e fica fora do php.ini, sem derrubar a instalação do PHP; o teste em contêiner da edição Linux instala o PHP antes de conferir GD e php.ini.

## [2.0.0-dev.99] - 2026-12-22

Logs ao vivo e ações de serviço do Swarm na TUI, na web, na API e no MCP (spec 0087)

### Adicionado

- Logs ao vivo de contêineres e serviços do Swarm na TUI (tecla l), na web (/docker/logs/:kind/:ref) e na API, com pausa, filtro e as últimas linhas no MCP.
- Escalar, reiniciar e remover serviços do Swarm pela TUI, pela web, pelo CLI (docker service scale|restart|remove) e pelo MCP, com plano e confirmação; serviço global não escala e serviço de stack não é removido sozinho.
- Dezessete tools de Docker no MCP por stdio, com as mesmas leituras e ações da web; por HTTP, elas somem com o acesso ao Docker desligado.

## [2.0.0-dev.98] - 2026-12-22

Kits Laravel para PHP, Go e Rust com o essencial revisto (spec 0085), dezesseis itens novos e o kit Astro Sites (spec 0086)

### Adicionado

- Kits laravel-php, laravel-go e laravel-rust, cada um com a linguagem do kit, o Laravel e as ferramentas de apoio.
- Dezesseis itens novos no catálogo das edições Linux, Omarchy e Server, entre eles Astro, Cloudflare CLI, n8n CLI, lazydb, pipx, socat, swaptop e diskwatch, com manual em pt-BR e en.
- Kit astro-sites com Node 24, pnpm, Astro, Cloudflare CLI e Playwright Chromium.

### Alterado

- O perfil essencial passa a instalar Node, Go, Python, uv, Tailscale e Docker com Swarm em todas as edições, e o PHP sai do essencial.

### Corrigido

- Recompilar o PHP reinstala as extensões (xdebug, redis, mongodb, imagick e yaml) fora do Windows, em vez de deixá-las de fora.

## [2.0.0-dev.97] - 2026-12-19

Docker Swarm obrigatório com o Portainer como stack, acessível só pela Tailscale nas VPS (spec 0084), e documentação completa no GitHub, com uma página por item, kit, edição e conceito (spec 0083)

### Adicionado

- Documentação completa para ler no GitHub: começar, conceitos (mise, kits, perfis, canais, métodos, shell, configuração, serviço web), guias passo a passo das sete edições, uma página para cada um dos 99 itens, tutoriais dos 13 kits e o índice de todos os commands, em pt-BR e en.

### Alterado

- Nas edições Linux, Remote e Server, instalar o Docker agora inicia o Docker Swarm e cria a rede overlay network_swarm_public. Na Server, o --join continua entrando num cluster existente.
- O Portainer sobe como stack do Swarm (agent global e Portainer no manager, volume portainer_data), pelo docker stack deploy. O contêiner do compose e os dados do SetupVibe 1 migram para o volume sozinhos, e nenhum passo roda docker compose.
- O bun run docs:catalog gera os blocos de fatos das páginas de item e kit a partir do inventário, e o bun run docs:coverage passa a exigir 100% também nas docs do GitHub.

### Segurança

- Na Remote e na Server, a porta 9443 do Portainer só aceita conexões pela Tailscale: uma regra no DOCKER-USER (iptables e ip6tables), reaplicada por uma unidade systemd, descarta o resto. O doctor avisa quando a regra some ou quando o Swarm está parado.

## [2.0.0-dev.96] - 2026-12-18

Storybook dos 45 componentes e mockup das 15 telas da web pelo Specsfy v2 (spec 0082)

### Adicionado

- Storybook da interface web: uma história para cada um dos 45 componentes, nos temas night, day e terminal e em pt-BR e en, com build estático por bun run storybook:build.
- Mockup das 15 telas da web com dados falsos e as variantes default, empty e error, servido por specsfy serve junto do painel e do Storybook.

### Alterado

- O CHANGELOG.md passa a ser gerado do .specsfy/changelog.json pelo Specsfy v2, e a release extrai as notas nos dois formatos de título.

### Corrigido

- Os registros de evidência das specs concluídas foram completados e o specsfy verify passa sem falhas.

## [2.0.0-dev.95] - 2026-12-18

O Laravel CLI 0.5.5 substitui o instalador pelo Composer (spec 0081), a Omarchy liga os programas do mise isolado no `~/.local/bin` (spec 0080), e a bateria completa em contêiner (Debian 13, Ubuntu 24.04 e Arch na edição `linux`, `server` como root) e o inventário completo do macOS passam sem falhas.

### Adicionado

- **Laravel CLI (spec 0081):** o item `laravel-installer` passa a instalar o Laravel CLI 0.5.5 pelo mise (`github:laravel/cli-releases`), com checksum e atestação de origem do GitHub conferidos e registrados no `mise.lock`. Não precisa mais do PHP nem do Composer. Na migração, o pacote global `laravel/installer` do Composer é removido. Na Omarchy, o programa é ligado do mise isolado.
- **Omarchy (spec 0080, issues #78 e #79):** os programas do mise isolado da Omarchy são ligados em `~/.local/bin`, e a preferência `omarchy.exposePhp` controla o PHP. O inventário da Omarchy ganha pnpm, Composer e Laravel CLI, e o kit Laravel passa a ter seis itens. O doctor aponta programa fora do PATH, e o check de `php-build-deps` diz qual pacote falta.

### Corrigido

- **Portainer e itens Compose:** os itens instalados por Docker Compose entram no plano depois do grupo `docker` e do `daemon.json`. O check deles repete com `sudo` quando a sessão ainda não tem o grupo `docker`. Antes, numa instalação nova, o Portainer aparecia reprovado no check do primeiro `auto`.
- **Calibre no Arch:** os 20 executáveis do calibre usam `#!/usr/bin/env python3` e quebravam com o Python do mise na frente do PATH. Agora o SetupVibe grava wrappers marcados em `~/.local/bin` que usam o Python do sistema. Ele não toca em arquivo que não seja dele e apaga os wrappers junto com o item.
- **Seleção:** um item que depende de outro indisponível é pulado com o motivo (`requires X`), por exemplo o Portainer no macOS sem Docker.
- **Check do mise:** o `verify` dos itens do mise roda com `MISE_LOCKFILE=false` e não reprova mais cronboard e agentlytics quando há `mise.lock`.
- **CI:** a tecla `V` foi documentada nos manuais da TUI, o teste das telas ficou isolado do sistema da máquina, e as capturas da Omarchy deixam de depender do PATH de quem as gera. O inventário completo do macOS passa a rodar na `v2` e no Apple Silicon.
- **Canal stable:** o `version.json` apontava o canal `stable`, padrão do `install.sh`, para a `2.0.0-dev.88`, que ficou sem release (o CI da tag falhou), e a instalação padrão terminava em 404. O canal passa para a `2.0.0-dev.95`.
- **Teste em contêiner:** o Docker aninhado usa `vfs` sem o snapshotter do containerd, configurado só no `container-test` (DEBIAN.md).

## [2.0.0-dev.94] - 2026-12-14

Bluefin, Aurora e Bazzite entram na edição `linux` pelo Homebrew, sem mexer na imagem (spec 0079, PR #14). A tag `v2.0.0-dev.93` ficou sem release: um teste estourou o tempo no CI. As mudanças dela saem nesta.

### Adicionado

- **Imagens Universal Blue na edição `linux` (spec 0079):** o Bluefin, o Aurora e o Bazzite (`ID` do `/etc/os-release`), em x64, são o sistema `bluefin`. Por ser imutável, o SetupVibe nunca usa `rpm-ostree install`: as ferramentas vêm do Homebrew que a imagem traz (`brew install`, e `brew uninstall` no remove) e do mise. O zsh, o Tailscale, o OpenSSH e o Docker das imagens DX aparecem como já instalados, com a nota de como ativar (nas imagens sem DX, `ujust devmode`). O Calibre vem do Flathub, e ufw, fail2ban e unattended-upgrades ficam indisponíveis com o motivo. As edições `server`, `remote` e `omarchy` recusam essas imagens e indicam `setupvibe linux`, também no `install.sh`. O Fedora comum segue sem suporte.

### Corrigido

- **CI:** o teste de contas do CLI, que abre o binário várias vezes, ganhou 30 segundos de limite; com 5 segundos ele estourou no runner e segurou a release da dev.93.

## [2.0.0-dev.93] - 2026-12-14

Sem release: as mudanças saem na dev.94. A troca da chave SSH fixada das VMs e as recusas da mídia Debian fecham as pendências do QEMU da spec 0023 (spec 0078), e o CI da release passa a instalar no macOS Apple Silicon. As tags `v2.0.0-dev.90`, `v2.0.0-dev.91` e `v2.0.0-dev.92` ficaram sem release: o job de macOS Intel travava em compilações do Homebrew. As mudanças dessas versões saem nesta.

### Adicionado

- **`qemu vm rekey` (spec 0078):** troca a chave SSH de host fixada de uma VM da Omarchy, por exemplo depois de reinstalar o convidado. A pessoa lê a chave nova no console da VM e passa com `--host-key` (texto ou arquivo `.pub`) e o nome em `--confirm`; o `--dry-run` mostra as impressões digitais `SHA256:` antiga e nova, e a chave igual não muda nada. Nada é aceito na primeira conexão. A ação **Trocar a chave do host SSH** entra no menu da VM na TUI e na página QEMU da web, a operação entra na API e a tool `omarchy_qemu` ganha a ação `rekey`, que aplica só com `confirm_name`.

### Corrigido

- **Mídia Debian (spec 0078):** a recusa da assinatura de `SHA256SUMS` traz o motivo em `details.reason` (`expired-key`, `revoked-key`, `expired-signature`, `bad-signature`, `unverifiable`, `other-key`), decidido pelas linhas de status do gpg; uma chave Debian CD expirada não passa mais, mesmo com `VALIDSIG` e saída 0 do gpg. Download que falha sai com `NETWORK_OR_API` (5), a URL e o diagnóstico do curl, e não mais com 3; curl ausente sai com 6.
- **CI da release:** o job `macos` de `.github/workflows/v2.yml` roda em `macos-15` (Apple Silicon), com limite de 60 minutos. No Intel, o Homebrew compila do código-fonte e o `auto` passava horas em `cmake` e nas dependências do PHP. O Intel segue em `v2-edicoes.yml` e no `v2-full.yml` semanal; `v2-macos-arm64.yml` sai, porque o job principal já cobre o Apple Silicon.
- **Manuais do MCP:** as contagens de tools da introdução de `mcp.md` passam a contar as tools de linguagens da spec 0077 (23 no `linux` e no `server`, 24 no `macos` e 26 na `omarchy`).
- **`ecosystem.test.ts`** registra todas as edições e passa rodado sozinho.

## [2.0.0-dev.92] - 2026-12-14

Sem release: as mudanças saem na dev.93. Cada linguagem instalada pelo mise passa a aceitar uma escolha de versão: a recomendada, a mais nova, uma linha ou uma versão exata (spec 0077, PR #1).

### Adicionado

- **Escolha da versão das linguagens (spec 0077, PR #1):** Node.js, Python, Go, Ruby, PHP, Rust, .NET e as demais linguagens da categoria `languages` instaladas pelo mise aceitam `recommended` (a versão fixada e testada, padrão), `latest` (a estável mais nova; no Node.js, a LTS mais nova), `line:<linha>` (`line:22`, `line:3.12`) ou `exact:<versão>`. A escolha fica em `settings.json`, na chave `languages.<edição>.<item>`, e vale para `install`, `update`, `check`, `show`, a TUI e a web. Fora de `recommended`, o plano avisa que a versão não tem hash fixado. A edição `windows`, que usa o WinGet, fica de fora.
- **Comando `languages`:** `languages list` mostra a escolha, a versão efetiva e a recomendada de cada linguagem; `languages versions <item> [--limit <n>]` lista as linhas estáveis que o mise conhece, da mais nova para a mais antiga; `languages set <item> <choice>` confere a escolha no mise, grava e diz o `install` ou o `update` que traz a versão. Pré-lançamentos (rc, beta, nightly) ficam fora; o Node.js e o .NET agrupam pela versão maior, as demais por maior.menor.
- **TUI, web, API e MCP:** a tecla `V` na tela do item e o painel **Versão** na página `/inventory/<id>` da web rodam o mesmo `languages set`, pelo diálogo de operação. A API ganha `GET /api/v1/languages` e `GET /api/v1/languages/:id` (404 fora das linguagens, 503 quando o mise falha), e o MCP ganha as tools `languages`, `language_versions` e `language_set`. Manuais `cli.md` e `mcp.md` das cinco edições com mise, mapa de comandos e capítulo 12 atualizados.

## [2.0.0-dev.91] - 2026-12-14

O SDK do .NET entra como item opcional e o plugin `tmux-sessionx`, apagado do GitHub, sai dos plugins do tmux (specs 0066 e 0076). A tag `v2.0.0-dev.90` ficou sem release: os testes em contêiner do CI pararam no clone do `tmux-sessionx`. As mudanças da dev.90 saem nesta versão.

### Adicionado

- **.NET SDK opcional (spec 0066, PR #19):** item `dotnet` na categoria de linguagens das edições `linux`, `remote`, `server`, `omarchy`, `macos` e `windows`, fora de todo perfil. O SDK `10.0.405`, o mais novo da linha LTS 10.0, vem do mise (`dotnet@10.0.405`) no Linux, no macOS, no WSL e na família Arch, do mise com o diretório do SetupVibe na Omarchy e do WinGet (`Microsoft.DotNet.SDK.10`, com Chocolatey de reserva) no Windows. Antes do mise, o Debian, o Ubuntu e o WSL recebem a `libicu-dev` e o Arch, o `icu`, sem os quais o `dotnet` não abre. O `check` roda `dotnet --version`; no Windows aceita qualquer patch da linha 10.0, que o WinGet atualiza.

### Corrigido

- **Plugin tmux-sessionx (spec 0076):** o repositório `omerxx/tmux-sessionx` saiu do GitHub e o clone do item `tpm` falhava com exit 10 no `auto` das edições `linux` e `server`. O plugin sai dos pins de `linux/inventory.json` e `server/inventory.json` e o `@plugin` e o `@sessionx-bind` saem dos `tmux.conf` gerenciados. A pasta já clonada em `~/.tmux/plugins/tmux-sessionx` fica, sem carregamento; o seletor de sessões do tmux continua em `prefix + s`.

## [2.0.0-dev.90] - 2026-12-14

### Adicionado

- A edição `linux` passa a rodar no Arch Linux e nos derivados com pacman, e o LMDE é reconhecido como derivado do Debian (specs 0075 e 0065).
- **Família Arch na edição linux (spec 0075, PRs #17 e #50):** `shared/system/detect.ts` classifica como sistema `arch` o `ID=arch` e todo `ID_LIKE` com o token `arch` (Arch, CachyOS, EndeavourOS, Manjaro, BigLinux, Garuda), em x64 e sem versão mínima. A Omarchy, com `/usr/share/omarchy`, continua com a edição própria. `shared/install/methods.ts` instala com `pacman -S --needed --noconfirm`, abre o plano com `pacman -Syu --noconfirm` (descrito antes da confirmação, porque o Arch não aceita atualização parcial) e `shared/ops/inventory-ops.ts` remove com `pacman -R --noconfirm`. Não há AUR.
- **Inventário no Arch (spec 0075):** `linux/inventory.json` lista `arch` e ganha uma entrada `arch` em cada item com `debian-family`, com os nomes oficiais (`base-devel`, `pandoc-cli`, `python-weasyprint`, `libxml2`, `openssh`, `docker`, `docker-compose`, `docker-buildx`, `bind`, `mtr`). Os campos novos `services` e `systemPackages` de `shared/inventory.schema.json` habilitam `docker.service`, `tailscaled.service`, `sshd.service` e `cronie.service` com `systemctl enable --now` e instalam o `cronie` antes do `cronboard`. `unattended-upgrades` fica indisponível no Arch, com o motivo. O Chromium do Playwright vem do pacman, sem `--with-deps`.
- **LMDE como Debian (spec 0065, PR #48):** `/etc/os-release` com `ID=linuxmint` sem `UBUNTU_CODENAME` vira o sistema `debian`, com os repositórios APT e a versão do Debian do codinome base (LMDE 6 → 12, LMDE 7 → 13) e o nome "LMDE 7 (Debian trixie)" na TUI, na web e no `doctor`. O LMDE 5 continua recusado pela mínima do Debian, e o Mint baseado em Ubuntu segue igual.
- **Contêiner Arch no teste de integração (spec 0075):** `scripts/container-test.ts` aceita imagens `archlinux` com `tests/containers/Dockerfile.arch` e ganha `--light` (pula as fases que pedem o perfil inteiro e confere sistema, pacotes, serviços e ausência de APT) e `--home-tmpfs <tamanho>` (home do usuário de teste em tmpfs, para máquinas abaixo do mínimo de disco do preflight).

### Alterado

- **Edições na família Arch (spec 0075):** `server`, `remote` e `omarchy` recusam o Arch e os derivados com o código 11 e a mensagem que indica `setupvibe linux`, e a primeira execução sugere a edição `linux`, com sessão gráfica ou sem ela. A mensagem antiga "Arch Linux without Omarchy is not supported." saiu.
- **`install.sh` (spec 0075):** recusa `server`, `remote` e `omarchy` na família Arch com a saída 11 e lê `SETUPVIBE_OS_RELEASE`, caminho de outro `os-release` usado nos testes do instalador.
- **Manuais:** a família Arch e o LMDE 6+ entram nas tabelas de sistemas de `docs/` e `linux/docs/`, em pt-BR e en, e `SETUPVIBE_OS_RELEASE` entra nas configurações de todas as edições. O LMDE aparece com as edições `linux` e `server`.

### Corrigido

- **Verificação do cronboard (spec 0075):** o cronboard 1.2.1 não tem a opção `--version` e abre a TUI, e a verificação `cronboard --version` do `linux/inventory.json` ficava parada no `check` e no `auto`. A verificação passa a ser `mise where pipx:cronboard`, que devolve o caminho com a versão instalada e falha quando o item não está instalado. O defeito apareceu no teste em contêiner do Arch e valia para todos os sistemas.

## [2.0.0-dev.89] - 2026-12-10

O canal estável passa a apontar para a versão mais recente da v2.

### Alterado

- **Canal estável na dev.88:** o canal `stable` de `version.json` passa de `2.0.0-dev.34` para `2.0.0-dev.88`, e o `beta` segue na `2.0.0-dev.89`. O `setupvibe update` sem `--channel` deixa de oferecer a `dev.34` e passa a oferecer a `dev.88`.

## [2.0.0-dev.88] - 2026-12-10

### Adicionado

- As abas e os filtros ganham trilho com borda fina de 1 px e contorno de baixo contraste nas opções inativas, e a legenda de status do Inventário passa para um botão no cabeçalho, com a TUI mantendo as faixas de uma linha (specs 0071 e 0074).
- **Token `--color-rule-soft` (spec 0071):** `web/src/styles/app.css` declara o token no `@theme` (Marinho escuro `#1A253A`) e em `:root[data-theme="light"]` (Marinho claro `#E3E7EE`), nos 42 registros `--pal-<id>-<mode>-rule-soft` de `:root` e nos 42 blocos de paleta `[data-palette="<id>"]`, o que cobre os 21 temas nos modos escuro e claro. A cor é uma mistura de 60% `rule` com 40% `paper`, com contraste de 1,14 a 1,36 sobre `paper` e de 1,09 a 1,33 sobre `raised`, sempre abaixo de `--color-rule` e bem abaixo de `--color-focus` (pelo menos 3:1), e nenhum hex aparece fora dos blocos de token.
- **Botão da legenda no cabeçalho do Inventário (spec 0074):** `StatusLegendPopover` (`web/src/modules/inventory/StatusLegend.tsx`) entra em `PageHeader.actions`, ao lado de **Ler de novo**, com `Button` `variant="ghost"`, `conceptIcon("legend")` (`CircleHelp`) e o texto **O que cada status quer dizer**. No desktop a legenda abre em popover ancorado à direita (`sm:absolute sm:top-full sm:right-0 sm:mt-2`) e no celular em painel lateral direito abaixo da `TopBar` (`max-sm:fixed max-sm:top-(--topbar) max-sm:right-0 max-sm:bottom-0`), com `bg-scrim` no fundo. A superfície usa só `bg-raised`, `border-rule` e `shadow-overlay`, com `aria-expanded`, `aria-controls` e `role="region"` nomeado, começa fechada e fecha por `Escape`, clique fora, o `X` interno e um novo clique no botão gatilho, devolvendo o foco ao gatilho.

### Alterado

- A legenda deixa de ocupar a faixa de resumo do Inventário, que não empurra mais as abas, e o trilho de abas e filtros passa a desenhar bordas em vez de fundo (specs 0071 e 0074).
- **Abas com borda de 1 px (spec 0071):** o `Tabs` (`web/src/components/ui/tabs.tsx`) desenha o `[role="tablist"]` com `border border-rule`, `rounded-full`, fundo transparente, `p-1` e `gap-1.5`, e o indicador `.tab-ink` acompanha com `top-1 bottom-1`. As abas inativas ficam sem fundo, com `border-rule-soft` e hover `hover:border-rule hover:text-ink`, e a aba ativa usa `border-accent-fill` sobre `bg-accent-fill`, com o contador em `bg-secondary text-secondary-ink`. Continuam a largura total (`w-full`, `flex-1 justify-center`), os ícones semânticos, o movimento do indicador só em `transform` e `opacity` com parada em `prefers-reduced-motion: reduce`, o foco visível e a rolagem horizontal em 390 px.
- **Filtros com borda de 1 px (spec 0071):** o `Segmented` (`web/src/components/ui/misc.tsx`) usa `border border-rule rounded-full p-1 gap-1.5` com fundo transparente e `<fieldset>` em `max-w-full`, as opções inativas levam `border-rule-soft` e a ativa acompanha `bg-accent-fill` com `has-checked:border-accent-fill`, mantendo `has-focus-visible:outline-focus`. O `max-w-full` saiu da revisão visual, quando o trilho de métricas encostava na borda direita do cartão em `/machine/cpu` a 390 px.
- **Faixa de resumo sem legenda (spec 0074):** o `aside` do `SummaryStrip` (`web/src/modules/inventory/InventoryPage.tsx`) fica só com o `InventoryIntro` e o chip do sistema, sem `LegendToggle` e sem `after`. A medição em 390 e 1366 px, nos modos escuro e claro, mostra 0 px de deslocamento na posição e na altura da faixa de resumo e das abas logo abaixo, com e sem a legenda aberta, e nenhum estouro horizontal.
- **TUI sem alteração (specs 0071 e 0074):** as faixas de abas de `shared/tui/docker.ts`, `shared/tui/tailscale.ts` e `shared/tui/machine.ts` seguem em uma linha (`height: 1`), porque uma moldura em caixa pediria 3 linhas e não cabe em 80×24, e a legenda continua na tecla `e` de `shared/tui/screens.ts`, com a suíte `shared/tests/tui-inventory-guide.test.ts` verde.
- **Documentação e validação:** `INTERFACE.md` registra `rule-soft`, `secondary` e `secondary-ink` na tabela de tokens e o contrato novo de `Tabs` e `Segmented`, e `DESIGNSYSTEM.MD`, `docs/user/12-servico-web-api-e-mcp.md` e o viewspec `viewspec/0006-web-inventory/VIEWSPEC.md` acompanham a legenda. `bun run typecheck` fecha com 0 erros, `bun test --timeout 30000` fecha com 1702 testes passando, 9 ignorados e 0 falhas, `bun run docs:coverage` fica em 100% nas 7 edições e nos 2 idiomas, `bun run screenshots` gera 390 quadros (362 renderizados e 28 inalterados) e `bun run build` compila o `dist/setupvibe`.

## [2.0.0-dev.87] - 2026-12-10

### Adicionado

- A edição vira pill no começo do breadcrumb, com o ícone do sistema operacional ou da distribuição e o caminho para Configurações > Edição, na web e no cabeçalho da TUI (spec 0073).
- **Pill da edição no breadcrumb (spec 0073):** o `TopBar` (`web/src/components/shell/TopBar.tsx`) exibe a edição como pill clicável (`[data-edition-pill]`) no início do `<ol>` do breadcrumb, antes de `hostname / <tela>`, com destino a **Configurações > Edição** (`/settings/edition`), `aria-label` bilíngue (`Edição: <edição>` e `Edition: <edition>`) e `title` com o nome legível do sistema ou da distribuição. O foco visível aparece na hora pelo `:focus-visible`, o `span.sr-only` duplicado da edição saiu da barra superior, e em 390 px a pill usa `shrink-0` para continuar visível sem estourar a barra de 56 px, enquanto o nome da tela atual usa `min-w-0 truncate` e nenhuma barra `/` fica pendurada quando a tela atual está vazia. O contraste fica em pelo menos 4,5:1 nas 42 combinações (21 paletas e os dois modos de brilho), com mínimo medido de 8,66:1 em `ink` sobre `well` e 7,24:1 em `ink-2` sobre `well`, pelos tokens `bg-well`, `border-rule`, `text-ink` e `text-ink-2`.
- **Componente `OsIcon`:** `web/src/components/brand/OsIcon.tsx` desenha SVGs monocromáticos em `currentColor`, com `aria-hidden="true"` e `data-os-icon`, e `resolveOsIcon(edition, os?)` escolhe o ícone, com `linux` (Tux) como reserva para `linux`, `server` e `wsl`, as distribuições `debian`, `ubuntu`, `zorin`, `mint`, `lmde` e `arch`, e os ícones de `macos`, `windows`, `omarchy` e `remote`. O mapa central `OS_ICON_MAP` fica em `web/src/lib/icons.ts`, e o `web/dev/preview.ts` aceita `--edition <id>` e `--os <name>` para revisão visual por edição e por distribuição.
- **TUI:** `shared/tui/icons.ts` e `shared/core/tui/index.ts` ganharam os glifos Nerd Font `osLinux`, `osDebian`, `osUbuntu`, `osMint`, `osZorin`, `osArch`, `osMacos`, `osWindows` e `osRemote`, com reserva em texto em `PLAIN` e `ASCII`. `osIconKey(edition, os?)` escolhe o glifo, que aparece antes de `[<edition>]` no cabeçalho, e o clique continua abrindo o seletor de edição.

### Alterado

- A barra lateral fica só com a marca, o módulo Máquina passa a se chamar Sistema (System em inglês) e os rótulos de sistema operacional viram SO e OS (spec 0073).
- **Barra lateral sem edição (spec 0073):** o `AppSidebar` (`web/src/components/shell/AppSidebar.tsx`) deixa de exibir `system.edition` sob a marca **SetupVibe**, que fica centralizada verticalmente na faixa superior e mantém apenas o símbolo quando recolhida.
- **Máquina passa a Sistema (spec 0073):** `shared/tui/i18n.ts`, `web/src/i18n/web-messages.ts` e `web/src/i18n/messages.gen.json` trazem `tab.machine` e `overview.machine` como **Sistema** e **System**, `dash.sec.machine` como **Sistema e recursos** e **System and resources**, `top.machine` como **Sistema** e **System**, e `sub.machine` como **SO, CPU, memória, discos e rede, ao vivo** e **OS, CPU, memory, disks and network, live**. Os endereços `/machine`, `/machine/cpu` e os demais, assim como o id interno `machine`, continuam intactos.
- **Rótulos de sistema operacional:** `about.system` vira **SO** e **OS**, `mc.system` vira **SO e host** e **OS and host**, e `guide.system` vira **SO: {system}** e **OS: {system}**, o que separa o campo do sistema operacional do nome do módulo.
- **Documentação:** `docs/user/12-servico-web-api-e-mcp.md`, `docs/user/04-a-tui.md`, `docs/user/01-instalacao-e-primeiro-uso.md`, `docs/guias/wsl.md`, `docs/en/guides/wsl.md`, os manuais das 7 edições em português e inglês, `INTERFACE.md` e `viewspec/0003-web-shell/VIEWSPEC.md` acompanham a pill, o ícone e o nome Sistema. O `bun run docs:coverage` fica em 100% nas 7 edições e nos 2 idiomas, o `bun run screenshots` gera 390 capturas (362 renderizadas e 28 inalteradas) e o `bun run validate` fecha com 1695 testes passando, 9 ignorados, 0 falhas e o `dist/setupvibe` compilado.

## [2.0.0-dev.86] - 2026-12-09

### Adicionado

- Ícones do mapa central nas telas do Inventário, dos kits, da ferramenta e do Painel, com o token de cor secundária nos 21 temas para as abas em destaque (spec 0071).
- **Mapa central de ícones (spec 0071):** `web/src/lib/icons.ts` cobre agora Inventário, kits, filtros, ações, guias, legenda e próximo passo, com o mesmo ícone para o mesmo conceito (`installed` = `ok`, `failed` = `error`, `problems` = `warn`, `devops` = `docker`). Em `shared/tui/icons.ts`, 9 conceitos novos (`legend`, `guide`, `tips`, `nextStep`, `install`, `remove`, `filter`, `outdated` e `available`), com paridade de 100% entre Nerd Font, Plain e ASCII (`TERM=dumb`) e todos os glifos validados na Nerd Font instalada.
- **Inventário (web):** `categoryIcon.tsx`, `bundles.ts`, `InventoryPage.tsx`, `BundleBento.tsx`, `BundlePage.tsx`, `ToolPage.tsx`, `SelectionBar.tsx`, `StatusLegend.tsx`, `InventoryIntro.tsx` e `RowActions.tsx` mostram os ícones de categoria, filtros, ações, estado e legenda, e todos os decorativos levam `aria-hidden="true"`.
- **Painel (web):** `homeSections.ts`, `HomeSections.tsx`, `SectionCards.tsx`, `LiveGauges.tsx`, `NextStepBanner.tsx` e `ModuleBento.tsx` trazem o ícone semântico ao lado de cada título `<h2>` (`[data-section-icon]`), os cabeçalhos por `conceptIcon` e as métricas com ícone no `MetricLabel`.
- **TUI:** `shared/tui/bundles.ts` usa `detailIcon()` nas seis seções do guia do kit, `shared/tui/screens.ts` mostra ícones nos cabeçalhos do guia da ficha do item e o ícone `legend` na legenda do Inventário, e `shared/tui/home.ts` usa `icon("nextStep")` no banner de próximo passo. `INTERFACE.md` lista todos os consumidores do mapa central.
- **Cor secundária (spec 0071):** `web/src/styles/app.css` declara `--color-secondary: var(--color-accent-ink)` e `--color-secondary-ink: var(--color-accent-fill)` no `@theme`, herdados de forma dinâmica nos 21 temas, escuro e claro, com 42 conjuntos e contraste WCAG 2.2 AA de pelo menos 4,5:1 comprovado em `web/tests/color-themes.test.tsx`.

### Alterado

- **Aba ativa em destaque (spec 0071):** `web/src/components/ui/tabs.tsx` desenha o indicador deslizante `[data-tab-ink][data-tab-pill]` em `bg-accent-fill`, com texto e ícone ativos em `text-accent-ink` e `font-semibold`, `aria-selected="true"` e o contador `[data-tab-count]` em `bg-secondary text-secondary-ink`. O indicador desliza só por `transform` e `opacity` (com `ResizeObserver`) e fica parado em `prefers-reduced-motion: reduce`. No `Segmented` de `web/src/components/ui/misc.tsx`, a opção ativa usa `bg-accent-fill` com texto e ícone em `text-accent-ink` e `font-semibold`.
- **Abas de página na largura total:** o `Tabs` usa `w-full` no trilho e `flex-1 justify-center` em cada pill, para dividir a largura disponível em partes iguais com os rótulos centralizados. Em 390 px, `min-w-max` e `overflow-x-auto` deixam a rolagem horizontal sem estouro da página. O `Segmented`, usado nos filtros pequenos dentro de cards como em Máquina/CPU, mantém a largura pelo conteúdo.
- **Trilho e abas inativas sem fundo:** saíram `bg-well` e `border-rule`/`border-rule-strong` do trilho de `Tabs` e de `Segmented`, e as abas e opções inativas ficam sem fundo, só com texto e ícone neutros em `text-ink-2` e o hover sutil `hover:text-ink`.
- **Chip ativo da TUI:** `shared/tui/docker.ts`, `shared/tui/tailscale.ts` e `shared/tui/machine.ts` destacam o chip ativo com `bold(bg(theme.keyBackground)(fg(theme.keyText)(...)))`, com alto contraste nos temas escuro, claro e `terminal`, validado em `tui-matrix.test.ts`. Só o chip ativo recebe fundo e os inativos seguem sem fundo, em `fg(theme.textDim)`.
- **Legenda do Painel:** a legenda segue sem citar o histórico, conferida em `web/src/i18n/web-messages.ts` (`dash.sub` em pt-BR: "A máquina ao vivo, o próximo passo e o estado dos módulos", e em inglês: "The machine live, the next step and module status") e na TUI (`shared/tui/home.ts`: "Bento grid with one card per module").
- **Documentação e validação:** `bun run docs:coverage` fica em 100% nas 7 edições e nos 2 idiomas, `bun run screenshots` gera 390 quadros (52 renderizados e 338 inalterados), e `bun run validate` fecha com 1692 testes passando, 9 ignorados, 0 falhas e o `dist/setupvibe` compilado. Os testes `AC-010` a `AC-015` marcam `SPECSFY:` em `web/tests/semantic-icons.test.tsx`, `web/tests/color-themes.test.tsx` e `shared/tests/tui-semantic-icons.test.ts`, e as verificações da spec 0071 passaram, com a spec fechada em `specs/completed/0071-semantic-screen-icons/spec.md`.

## [2.0.0-dev.85] - 2026-12-09

### Adicionado

- Cada ferramenta do Inventário ganha página própria em `/inventory/<id>`, com guia de uso em português e inglês embutido no binário e os mesmos textos na web, na TUI, na API e no MCP, além dos ícones semânticos das telas (specs 0072 e 0071).
- **Página da ferramenta (spec 0072):** `/inventory/<id>` substitui o drawer e é desenhada por `ToolPage.tsx`, despachado por `ItemPage.tsx` ao lado de `/inventory/kit-<id>`. O cabeçalho traz ícone, nome, categoria, ID, estado, versão instalada, método, o botão **Voltar** (para a lista ou o kit de origem pelo `?from=`, aceito só para caminhos `/inventory`) e as ações Instalar, Atualizar e Remover pelo `OperationDialog`. A grade fluida (`data-layout="fluid"`) deixa a coluna principal com **Para que serve**, **O que faz**, **Guia rápido de primeiro uso** (passos numerados com `CopyCommand`), **Como usar** e **Dicas**, e a lateral com a **Ficha técnica** (versões, instalação, método, binário, verificação, kits, relações com link para `/inventory/<id>`, comando copiável e **Ver o plano**) e os **Links** com `rel="noopener noreferrer"`. Sem guia, a página cai em `description`, `details` e `homepage`.
- **Guias das 84 ferramentas:** `shared/guides/*.json` guarda o guia de cada ferramenta em `pt-BR` e `en`, importado de forma estática em `shared/guides.ts` e embutido em `dist/setupvibe`, sem rede nem leitura em disco em tempo de execução. `shared/guides.schema.json` e `guideProblems()` validam todos os arquivos contra o contrato e falham quando um `id` não existe em `linux`, `server` ou `omarchy`, e `guideOf(id)` devolve `undefined` quando o guia falta.
- **Guia na API, no CLI e no MCP:** `ItemInfo` ganhou `verify` e `guide`, e `setupvibe <edição> show <id>` mostra a verificação e as seções do guia em texto e em JSON. `GET /api/v1/inventory/:id` devolve `item.guide` e `item.verify`, documentados no OpenAPI, e a tool MCP `item` traz o resumo e a descrição atualizados.
- **Ficha na TUI:** `shared/tui/screens.ts` e `shared/tui/i18n.ts` exibem a verificação e todas as seções do guia nos dois idiomas, com rolagem por `j` e `k`, barra de ações sempre visível e recuo limpo sem guia em 80×24, 100×30 e 130×40.
- **Ícones semânticos (spec 0071):** um mapa único de conceitos em `web/src/lib/icons.ts` (`CONCEPT_ICONS` e `conceptIcon()`, com reserva `Box`) e em `shared/tui/icons.ts` (glifos Nerd Font, Plain e ASCII com `TERM=dumb`) cobre módulos, hardware, Docker, Tailscale, usuários, Doctor, Logs, QEMU, configuração, migração, Sobre e API. Na web, os ícones aparecem no `PageHeader`, na barra lateral, nas abas de visão, no `SummaryStrip`, no `DetailPanel`, no `MeterRow` e nas telas de Máquina, Usuários, Doctor, Logs, Tailscale, Docker, QEMU, Migração, Configurações, API e Sobre. Na TUI, 22 conceitos novos com paridade entre Nerd Font e Plain e reserva ASCII.

### Alterado

- **Abas e filtros em pill (spec 0071):** o `Tabs` usa trilho `bg-well border-rule p-1` e aba `h-10 px-4`, com ícone de 16 px do mapa central e contador em pílula. O indicador ativo (`data-tab-ink` e `data-tab-pill`) desliza por `transform` e `opacity` (`.tab-ink`), sem `transition: all`, e o `TabPanel` entra com `.tab-panel-in`. O `Segmented` dos filtros e dos seletores de métrica e período também vira pill (`rounded-full`, `h-9`, `px-3.5`). Em 390 px as pills rolam na horizontal dentro do contêiner, sem estouro da página, e com `prefers-reduced-motion: reduce` o indicador e a entrada do painel ficam parados. Na TUI, abas de coleções do Docker, visões do Tailscale e seções da Máquina viram chips com ícone, no formato `[ <ícone> Rótulo ]`, com reserva Plain e ASCII e ajuste em 80×24.
- **Divisor abaixo do título (spec 0071):** o `PageHeader` desenha uma linha de borda a borda com o token `--color-rule` dos 21 temas, entre o título e as abas ou o conteúdo, e a TUI mostra a mesma linha abaixo da barra de módulo, sem consumir altura extra em 80×24.
- **Barra lateral (spec 0071):** `--sidebar` passa de 15,5rem (248 px) para 17rem (272 px), com `--sidebar-collapsed` intacto. O teste de tipografia da barra lateral acompanha a medida, e a conferência em 1024, 1366 e 1920 px mostra 272 px exatos, com rótulos, contadores, o selo `desabilitado` do Docker e o rodapé de versão numa linha.
- **Links antigos:** `/inventory?item=<id>` leva à página nova de detalhes com `replace`, e linhas, nomes e botões de detalhes (`InventoryGrid`, `RowActions` e `BundlePage`) navegam para `/inventory/<id>`.
- **Documentação e validação:** `INTERFACE.md`, `DESIGNSYSTEM.MD`, os manuais `mcp.md` e `en/mcp.md` nas 6 edições, `tui.md` e `en/tui.md` nas 5 edições e os capítulos 03, 04, 11 e 12 de `docs/user/` descrevem a página, a ficha da TUI e os campos da API e do MCP. `bun run docs:coverage` fica em 100% nas 7 edições e nos 2 idiomas, `bun run screenshots` gera 390 quadros e `bun run validate` fecha com 1682 testes passando, 9 ignorados, 0 falhas e o `dist/setupvibe` compilado.

## [2.0.0-dev.84] - 2026-12-09

### Alterado

- O Painel passa a mostrar só a Visão geral, sem abas, e o histórico com projeção segue na Máquina (spec 0057).
- **Painel sem abas (spec 0057):** `DashboardPage` (`web/src/features/dashboard/DashboardPage.tsx`) renderiza `PageHeader` e `HomeSections` direto, com as seis seções da Visão geral, e deixa de usar `Tabs`, `TabPanel`, `useTabsId`, `useUrlState` e `useId`. As chaves de i18n exclusivas das abas e do gráfico saíram de `pt-BR` e `en`, e `dash.sub` deixou de citar o histórico no subtítulo.
- **Endereço antigo:** `/?tab=history` abre o mesmo Painel, sem abas e com as seis seções, sem erro.
- **Histórico na Máquina:** `HistoryChart` (`web/src/features/dashboard/HistoryChart.tsx`) saiu por não ter outros consumidores, e o histórico completo com projeção de 48 h continua em `ForecastChart` (`web/src/modules/machine/ForecastChart.tsx`), em `/machine`.
- **Testes e documentação:** `home-sections`, `dashboard`, `views`, `redesign`, `refine` e o teste de ponta a ponta do Painel passam a cobrir o contrato sem abas. `bun test web/tests/` fechou sem falha, a regressão nos sete arquivos ajustados somou 131 testes passando e `bunx tsc --noEmit` ficou com 0 erros. `INTERFACE.md`, o viewspec do Painel e `docs/user/12-servico-web-api-e-mcp.md` descrevem a visão única, e a Home da TUI segue como visão única, sem alteração.

### Corrigido

- Omarchy 4.6+ com `ID=omarchy` no `/etc/os-release` é detectado, e o Arch puro segue sem suporte ([#77](https://github.com/promovaweb/setupvibe/issues/77), spec 0070).
- **Leitura do `/etc/os-release` ([#77](https://github.com/promovaweb/setupvibe/issues/77), spec 0070):** `isArchOsRelease` (`shared/system/detect.ts`) responde `true` para `ID=omarchy`, para `ID=arch` e para `ID_LIKE` com o token `arch`, comparado por token e sem confundir `march`. `linuxSystemFromOsRelease` reconhece `omarchy` com `/usr/share/omarchy` presente, e a detecção cobre o Omarchy 4.6.1 da issue (`ID=omarchy`, `ID_LIKE=arch`), o Omarchy anterior (`ID=arch`) e derivados com `ID_LIKE` contendo `arch`.
- **Arch puro:** sem `/usr/share/omarchy`, `linuxUnsupportedReason` devolve `Arch Linux without Omarchy is not supported.` para `ID=arch`, `ID=omarchy` e `ID_LIKE` com `arch`, e `editionRefusal("omarchy", ...)` passa a exigir `/usr/share/omarchy`. Ubuntu e Debian continuam isolados mesmo com a pasta `/usr/share/omarchy` no disco.
- **Validação:** 3 testes TDD com os `/etc/os-release` reais, observados em falha antes da implementação; `bun test shared/tests/system.test.ts` fechou com 16 testes passando e as suítes de sistema, edição, remoto e documentação somaram 95. Os manuais da edição Omarchy e a documentação de detecção de sistema, em português e inglês, descrevem a regra.

## [2.0.0-dev.83] - 2026-12-09

### Corrigido

- Pontos de dados em cada gráfico de série da Máquina e da Home, com interação por mouse e teclado na web e resumo por item na TUI (spec 0059).
- **Marcadores por série (spec 0059):** `SeriesPoints` (`web/src/components/viz/SeriesPoints.tsx`) é uma camada nova de pontos posicionados por porcentagem sobre o `<svg preserveAspectRatio="none">`, sem distorção elíptica em 390, 1366 e 1920 px. O histórico usa marcador sólido (`data-point-kind="history"`, `data-point-style="solid"`) e a projeção de 48 h usa marcador vazado (`data-point-kind="forecast"`, `data-point-style="hollow"`), distinguível sem depender só de cor, e a legenda passa a mostrar os mesmos símbolos. A camada cobre CPU, load 1/5/15 min, memória, swap, cada montagem de disco, cada interface de rede RX/TX e cada contêiner Docker CPU/memória em `ForecastChart` (`web/src/modules/machine/ForecastChart.tsx`), `HistoryChart` (`web/src/features/dashboard/HistoryChart.tsx`) e `Sparkline` (`web/src/components/viz/Sparkline.tsx`).
- **Densidade:** acima de 60 amostras por série, o gráfico exibe até 48 marcadores estáticos, e até 24 na projeção, com primeiro, último, mínimo e máximo sempre presentes e `data-chart-sampling="sampled"` na série reduzida, o que mantém 24 h, 48 h, 72 h, Semana e 6 h legíveis sem mancha. Todas as amostras continuam alcançáveis por mouse e teclado.
- **Interação e acessibilidade:** ponteiro (`onPointerMove`/`onPointerDown`) e teclado (`ArrowLeft`, `ArrowRight`, `PageUp`, `PageDown`, `Home`, `End` e `Escape`) andam entre os pontos, com foco visível (`outline-focus`), linha guia vertical (`data-chart-guide`), anel no ponto ativo (`data-chart-active-point`) e tooltip (`role="tooltip"`, `data-chart-tooltip`) com item, valor e unidade, faixa de mínimo e máximo ou de incerteza e horário. Uma região `aria-live="polite"` anuncia o ponto ativo, as cores saem só dos tokens dos 21 temas nos dois modos de brilho, e o movimento respeita `prefers-reduced-motion`.
- **Sparkline:** os marcadores aparecem por amostra exibida, com amostragem acima de 20 pontos e destaque no último, nos cards da Home e da Máquina.
- **TUI (spec 0059):** `formatSeriesStats`, `formatPointBar` e `formatSeriesRangeText` (`shared/tui/machine.ts`, `shared/tui/i18n.ts`) mostram `últ ... · mín ... · máx ...` por item em CPU, Load, RAM, Disco, Rede e Contêineres, acrescentam a contagem de amostras a partir de 95 colunas e marcam `•` no histórico e `◦` na projeção. Os gráficos de caracteres seguem inteiros em 80×24, 100×30 e 130×40.
- **Validação:** 7 testes novos falharam antes da implementação e passaram depois, em `web/tests/modules/machine-history.test.tsx`, `web/tests/dashboard.test.tsx` e `shared/tests/machine-history-forecast.test.ts`; `bun run validate` fechou com 1662 testes passando, 9 ignorados, 0 falhas e o `dist/setupvibe` compilado; `bun run screenshots` gerou 390 quadros; `bun run docs:coverage` ficou em 100% nas sete edições, em português e inglês. `INTERFACE.md`, `docs/user/12-servico-web-api-e-mcp.md` e os manuais TUI das edições Linux, Server, Omarchy e Remote descrevem os pontos e o resumo.

## [2.0.0-dev.82] - 2026-12-09

### Corrigido

- Instalação do kit Promovaweb pelo `mise` com as opções de confiança do backend npm e a causa real das falhas do `mise`/`aube` no log, na web e na TUI ([#76](https://github.com/promovaweb/setupvibe/issues/76), spec 0069).
- **Opções do backend npm do mise ([#76](https://github.com/promovaweb/setupvibe/issues/76), spec 0069):** `InstallEntry` ganhou `miseOptions` em `shared/inventory.ts` e `shared/inventory.schema.json`, com a validação `miseOptionsProblems`. Os 10 itens `@promovaweb/*` do catálogo (`clickupfy`, `designfy`, `discordfy`, `inboundfy`, `pagespeedfy`, `specsfy`, `astrofy`, `ebookfy`, `mvpfy` e `stacksfy`) declaram `allow_low_downloads: true` e `trust_policy_excludes: "@promovaweb/<id>@{version}"`, o que libera pacotes abaixo de 1000 downloads semanais e versões publicadas sem atestado de proveniência.
- **Mesma especificação em install, check, upgrade e remoção:** `miseToolSpec` (`shared/install/methods.ts`) monta a especificação com opções para `mise use` e `mise install` no install e no upgrade, `mise exec` e `mise where` no check do Omarchy e `mise unuse` / `mise uninstall` na remoção, com o ponto de extensão para a versão resolvida da spec 0061. Antes, a operação sem as opções marcava o item como `missing` no `mise ls`. O `bumpTool` de `scripts/inventory-bump.ts` passou a devolver `npm:@promovaweb/<id>` sem o bloco de opções nem o sufixo de versão.
- **Causa real das falhas do `mise`/`aube`:** `failureOutput` e `runSteps` (`shared/exec/runner.ts`) leem `stderr` e `stdout` juntos e priorizam `refusing to add ...`, `trust downgrade for ...` e `aube install failed: ...`, com a orientação de `help:` ou de `trust_policy_excludes`, antes do rodapé genérico. A mensagem chega igual ao CLI, ao log, à TUI e ao painel web, sem `MISE_VERBOSE=1`.
- **Validação:** 9 testes TDD em `shared/tests/mise-npm-trust.test.ts` com as saídas reais da issue, `bun run validate` com 1655 testes passando, `bun run docs:coverage` em 100% nas sete edições e nos dois idiomas, e prova real com `mise 2026.11.6` em diretório isolado instalando, listando sem `missing`, consultando com `mise where` e removendo `specsfy@0.41.4` e `inboundfy@1.0.0`. Os manuais das edições Remote, macOS, Omarchy e Linux, em português e inglês, e `docs/user/` descrevem as opções e o diagnóstico.

## [2.0.0-dev.81] - 2026-12-09

### Adicionado

- Atualização do próprio binário pelo arquivo `SEMVER` da raiz, com plano em `upgrade --dry-run`, aviso na web, na TUI e no MCP (spec 0068).
- **Arquivo `SEMVER`:** a raiz do repositório ganhou `SEMVER` com uma única linha e a versão mais recente publicada, sem o prefixo `v`. O teste `AC-001` falha na hora se `SEMVER`, a versão de `package.json` e o canal `beta` de `version.json` divergirem.
- **Verificação:** `shared/repo.ts` exporta `SEMVER_URL` (`https://raw.githubusercontent.com/promovaweb/setupvibe/v2/SEMVER`) e `CHANGELOG_URL`. O `checkForUpdate` lê `SEMVER` e `version.json` em paralelo, usa o `SEMVER` para `latest` e valida o conteúdo com rigidez (texto vazio, com mais de uma linha ou fora do SemVer nunca vira atualização disponível). O `version.json` continua com `minimum`, `changelog` e a reserva quando o `SEMVER` falha. O cache de seis horas em `~/.setupvibe/state/update-check.json` aceita o formato anterior e o novo com `semver`, e sem rede a verificação segue adiante.
- **`upgrade --dry-run`:** a opção devolve o plano com `steps`, `asset`, `target`, `releaseTag`, `current` e `latest`, sem baixar nem trocar o binário. A execução emite eventos NDJSON para o diálogo de operação e a API, baixa o asset da release `v<SEMVER>`, confere o `SHA256SUMS` e a assinatura Sigstore quando o `cosign` está instalado e substitui o binário de forma atômica. Checksum divergente é recusado, e a execução a partir do código-fonte continua recusada. O `--check` só informa.
- **Aviso na web:** o banner mostra `v<atual> → v<SEMVER>` e o botão **Atualizar agora** abre o `OperationDialog` para `["upgrade"]`.
- **Na TUI:** o cartão Sobre na Home mostra `v<atual> → v<nova> · atualizar agora`, e a tela Sobre mostra o estado da atualização, com `U` para o plano `upgrade --dry-run --json`, confirmação por `s` e execução de `upgrade --json`, além de `u` para refazer a verificação.
- **MCP:** a tool `upgrade` roda como prévia por padrão (`dry_run: true`), exige `confirm: true` para trocar o binário e aceita `check` e `channel`.
- **Operação registrada:** `shared/parity.ts` e o catálogo de operações incluem `upgrade` em `MACHINE_COMMANDS`, liberando `POST /api/v1/operations` com plano, confirmação, progresso e resultado. Ao concluir, a operação aciona `refreshInstalled` e reconhece o binário novo em disco.

### Alterado

- **Aviso de versão no serviço:** `GET /api/v1/system` deixa de prender o estado em `offline`. O `loadUpdate()` relê o cache em disco sem rede quando o estado falta ou está `offline`, o `refreshUpdate()` usa timeout de 5 s e preserva um estado válido em falha transitória, e o serviço tenta de novo a cada 5 minutos enquanto estiver `offline`, mantendo a renovação de 6 horas com `force: true`. Some o "Versão não conferida" no serviço em `http://100.118.167.113:7373`.
- **Manuais:** `cli.md` (`--dry-run` e `SEMVER`), `mcp.md` (tool `upgrade` com exemplos e campos) e `tui.md` (teclas `U` e `u` na tela Sobre) nas sete edições, em português e inglês, além de `docs/user/06-manutencao.md` com o fluxo do `SEMVER` e a paridade entre web, TUI e MCP. Os quadros de `docs/images/` foram atualizados e o `bun run docs:coverage` fica em 100%.

## [2.0.0-dev.80] - 2026-12-09

### Adicionado

- Texto completo dos kits no Inventário, com o guia de seis seções na web, na TUI, na API e no MCP (spec 0067).
- **Texto dos 13 kits:** cada kit de `shared/bundles.json` (`base`, `laravel`, `javascript`, `python`, `go`, `rust`, `ruby`, `ai`, `devops`, `network`, `security`, `documents` e `promovaweb`) ganhou o campo `details` em português e inglês com seis seções: para que serve (`purpose`), o que faz na máquina (`whatItDoes`), para quem é (`audience`), o que vem incluído por papel (`included`), o que o SetupVibe configura (`configures`) e primeiros passos (`firstSteps`). O texto sai dos itens reais de `linux/inventory.json`, `server/inventory.json`, `omarchy/inventory.json` e `shared/ecosystem/catalog.ts`, sem versão ou recurso inventado.
- **Validação:** `details` é obrigatório em `shared/bundles.schema.json` e a `bundleProblems()` acusa o kit que ficar sem as seis seções em `pt-BR` ou `en`.
- **Painel Sobre este kit:** `/inventory/kit-<id>` mostra as seis seções acima da tabela de ferramentas, em duas colunas a partir de `xl`, com comandos em monoespaçada e uma coluna no celular. Kit sem `details` esconde o painel e mantém a tabela.
- **Ficha na TUI:** `Enter` abre o kit e a tecla `d` alterna entre a tabela de ferramentas e o guia completo, com rolagem por `j` e `k`. As teclas `i` e `U` continuam instalando e atualizando.
- **API, CLI e MCP:** `GET /api/v1/bundles/:id` devolve `details` nos dois idiomas, o OpenAPI documenta os seis campos em `GET /api/v1/bundles/{id}`, `bundle show` traz `details` no JSON e no texto, e a tool MCP `bundles` devolve e documenta o mesmo conteúdo.

### Alterado

- **Cartão de kit clicável:** o cartão inteiro de `/inventory` abre `/inventory/kit-<id>` por mouse e teclado, com link principal de área estendida e sem link dentro de link. **Detalhes** vai ao mesmo endereço. **Instalar** e **Atualizar** ficam numa camada acima (`z-10`), com `stopPropagation`, e abrem o `OperationDialog` sem navegar.
- **Foco e hover:** o link do cartão e o próprio cartão mostram foco visível imediato, e o hover muda a borda e desloca o cartão em 2 px quando o sistema permite movimento.
- **Manuais:** `INTERFACE.md`, os manuais `tui.md` e `mcp.md` e as versões em inglês das cinco edições com kits (`linux`, `server`, `remote`, `omarchy` e `platforms/macos`) descrevem o cartão clicável, o guia do kit na ficha da TUI e os campos `details` na API e no MCP. O `bun run docs:coverage` fica em 100%.

## [2.0.0-dev.79] - 2026-12-09

### Corrigido

- Sete correções relatadas nas issues #69 a #75, com as specs 0062 a 0064.
- **`ansible` fora do PATH ([#69](https://github.com/promovaweb/setupvibe/issues/69), spec 0062):** depois da instalação pelo mise, o passo novo `ansible:env` instala `docker[ssh]` e `requests` no ambiente do Ansible e cria os links de `ansible*` em `~/.local/bin`. Antes, os comandos ficavam só na pasta da instalação e o `check` não encontrava o `ansible`.
- **`rustscan` instalado sem extrair ([#70](https://github.com/promovaweb/setupvibe/issues/70), spec 0062):** o passo `rustscan:extract` reconhece o `.tar.gz` que fica dentro do arquivo da release, extrai o binário com permissão de execução e cria `~/.local/bin/rustscan`. Antes, o `check` falhava porque o arquivo baixado continuava compactado.
- **`agentlytics` sem o módulo nativo e check interativo ([#71](https://github.com/promovaweb/setupvibe/issues/71), spec 0062):** o passo `agentlytics:native` garante o `better_sqlite3.node` do `better-sqlite3` com `prebuild-install` quando o arquivo falta, e a verificação passa a ler o `package.json` instalado em vez de abrir o painel com `--version`.
- **`antigravity` com HTTP 404 no manifesto ([#72](https://github.com/promovaweb/setupvibe/issues/72), spec 0062):** `resolveInstallerUrl` substitui `{os}` e `{arch}` no endereço do manifesto, o método `installer` implementa o fluxo `manifest-sha512`, que baixa o manifesto, confere o SHA-512 do pacote e instala `~/.local/bin/agy`, e um teste da lista de itens falha se sobrar `{` em qualquer URL de instalador.
- **Fontes APT duplicadas com `Signed-By` em conflito ([#73](https://github.com/promovaweb/setupvibe/issues/73), spec 0063):** o `install` inspeciona `/etc/apt/sources.list` e `/etc/apt/sources.list.d/*.{list,sources}` antes de gravar `setupvibe-*.list` e reaproveita uma fonte ativa que já cubra a URL e a suíte. O `doctor` detecta o conflito com o achado `apt-conflicts`, e o `doctor --fix` remove só o arquivo do SetupVibe, preserva o seu e roda `apt-get update`.
- **Serviço sem `~/.local/bin` no PATH ([#74](https://github.com/promovaweb/setupvibe/issues/74), spec 0064):** `service install` grava `Environment=PATH=` na unit, sem repetição, com `~/.local/bin`, os shims do mise e os diretórios do sistema. Quando o `doctor` roda dentro da unit, o achado `path` orienta `service install --yes` em vez de pedir um shell novo.
- **Estado `"fail"` preso no `selection.json` ([#75](https://github.com/promovaweb/setupvibe/issues/75), spec 0064):** `check`, `install` e `doctor` reconciliam o status quando o item volta a passar, de `"fail"` para `"ok"`, sem sugerir `--force`. O `doctor` recheca ao vivo os itens em `fail` antes de listar os achados.
- **Documentação:** os manuais das edições Remote, macOS, Windows, Omarchy, Linux e Server, em português e inglês, e o guia do usuário registram a unit com `Environment=PATH=`, os achados `apt-conflicts` e `path`, a sincronização do `selection.json` e o passo extra de `ansible`, `rustscan`, `agentlytics` e `antigravity`.

## [2.0.0-dev.78] - 2026-12-09

### Adicionado

- Temas de cor, Home em seções, kits, histórico da máquina com projeção, Usuários e tutoriais (specs 0055 a 0060), na web e na TUI.
- **Vinte e um temas de cor (spec 0055):** Marinho passa a ser o padrão, Petróleo continua como segunda opção e o tema de ID `marca` aparece como **SetupVibe**. Os dez temas novos são Promovaweb, Tokyo Night, Índigo, Ametista, Carmim, Brasa, Farol, Fúcsia, Jade e Linho, somados a Marinho, Petróleo, SetupVibe, Monocromo, Âmbar, Fósforo, Floresta, Oceano, Ameixa, Vinho e Cobre.
- **Tema na web:** a visão **Aparência** de Configurações (`/settings/appearance`) mostra os 21 temas em grade, com amostra, nome e descrição. O modo de brilho (escuro, claro ou do sistema) continua separado do tema.
- **Tema na TUI:** `P` abre o seletor em qualquer tela e `c` abre na tela Serviço. Nos terminais menores, como 80×24, a lista rola com indicador de posição, setas e roda do mouse.
- **Tema na máquina:** a escolha fica em `tui.palette` no `~/.setupvibe/settings.json`, sem alterar `tui.theme`, e vale para a TUI e para a web. O CLI grava com `setupvibe <edição> config set tui.palette <id>`, e a API lê e grava pela rota `/api/v1/settings` (`GET` e `PATCH`) e por `GET /api/v1/system`.
- **Contraste:** os 42 pares de tema e modo atendem à WCAG 2.2 AA, com teste automatizado.
- **Home em seções (spec 0057):** o Painel troca o bento por seis seções: Máquina e recursos, Ferramentas e itens instalados, Saúde e manutenção, Contêineres e virtualização, Rede e acesso, e Serviço e sistema.
- **Cards novos:** disco por ponto de montagem, atualizações e pendências com a versão de cada item, achados do Doctor com o comando de correção, últimas execuções, contêineres por estado, máquinas virtuais, Tailscale com os pares online, e serviço e segurança com API, socket do Docker, chave e MCP.
- **Grade da Home:** uma coluna no celular, duas em telas médias como 1366 px e três nas largas, nunca mais que três. Seção com um único card vira uma faixa compacta, sem espaço vazio.
- **Estados da Home:** cada card tem carregando, vazio, erro e completo, e a falha de um card não derruba os outros. As seções sem módulos na edição ativa não aparecem.
- **Kits do Inventário (spec 0058):** a aba **Kits** mostra os 13 kits numa grade uniforme de uma, duas ou três colunas, cada cartão com ícone próprio, nome, descrição curta, até cinco ferramentas e a ação Instalar ou Atualizar.
- **Página do kit:** `/inventory/kit-<id>`, como `/inventory/kit-laravel`, traz o estado, o filtro, a tabela com Ferramenta, Instalada, Estado e Método, a chave para deixar itens de fora e o diálogo de operação. O endereço antigo `/inventory?bundle=<id>` redireciona.
- **Descrições e ícones:** os 13 kits ganharam descrição curta em português e inglês e 13 ícones distintos. A tela não cita versão fixada: mostra a versão instalada de cada ferramenta.
- **Histórico da máquina (spec 0059):** o serviço coleta as métricas a cada minuto e guarda 7 dias, com índices novos para disco, rede e contêineres (migration 0005). Com 10 contêineres ativos, o banco fica em torno de 5 MB por dia.
- **Projeção de 48 h:** `GET /api/v1/stats/forecast` projeta de 1 a 72 h com regressão robusta e sazonalidade diária, faixa de incerteza e a data estimada para o disco encher. Com menos de 6 h de histórico, responde `insufficient_data` com as horas disponíveis, sem inventar números.
- **Rotas e MCP:** `GET /api/v1/stats/history` aceita `period=24h|48h|72h|7d`, `GET /api/v1/stats/items` lista montagens, interfaces e contêineres, e o MCP ganhou `stats_forecast` e `stats_items`, além de `period` em `stats_history`.
- **Máquina na web e na TUI:** sete visões (Visão geral, CPU e load, Memória, Disco, Rede, Contêineres e Processos) em submenus próprios. O gráfico tem seletor de 24 h, 48 h, 72 h e Semana, divisor "Agora", projeção tracejada sobre a faixa de incerteza e atualização ao vivo. Na TUI, `[` e `]` andam entre as visões e `p` troca o período.
- **Usuários (spec 0060):** `/users` abre com uma faixa de resumo (contas, administradores, grupo Docker ou shells interativos, pendências) e a grade de cartões com iniciais, nome, `@login`, UID, selos, grupos e diretório pessoal.
- **Página do usuário:** `/users/<login>` mostra identidade e acesso, permissões de sudo e senha, e as ações da conta (`user sudo`, `user nopasswd` e a remoção), com plano, confirmação e resultado. A remoção avisa o arquivo afetado, `/etc/sudoers.d/90-setupvibe-<login>`, e a conta `root` fica protegida.
- **Novo usuário:** `/users/new` põe o formulário à esquerda e as perguntas frequentes à direita, valida os campos, leva o foco ao primeiro erro e envia a senha só por `stdin_secret`. Ao concluir, abre a página da conta nova. `/users?new=1` e `/users?item=<login>` redirecionam.
- **Na TUI:** a tela de Usuários ganha a faixa Resumo, a ficha da conta tem `s` para atribuir sudo e `r` para remover a senha do sudo, e o diálogo de criar conta mostra a ajuda ao lado em terminais largos e abaixo em 80×24.
- **Tutoriais:** quatro roteiros novos em `docs/tutoriais/` e `docs/en/tutorials/`: conhecer o sistema, instalar, atualizar e iniciar. Cada um traz o comando de cada passo, a saída esperada e o que fazer quando algo sai diferente.

### Alterado

- **Barra lateral e tipografia (spec 0056):** o item ativo deixa a barra de 2 px e passa a marcar o ícone numa cápsula preenchida, com o rótulo realçado e losango no subitem ativo. A barra lateral vai para 248 px.
- **Fontes:** Space Grotesk nos títulos e na marca, Inter no texto e JetBrains Mono em números, IDs, versões, teclas e comandos. As três ficam embutidas no binário, com a licença registrada no repositório.
- **Escala de leitura:** o texto base sobe de 16 para 17 px e a escala inteira sobe um degrau, sem alterar as cores dos temas.
- **Vocabulário:** os pacotes passam a se chamar **kits** na web e na TUI. O CLI continua com `bundle list`, `bundle show` e `bundle install`.

### Corrigido

- **Card do Inventário na Home:** ele mostrava os números de `/api/v1/overview` enquanto a barra de distribuição e o card de pendências liam `/api/v1/inventory`. Quando os dois endpoints divergiam, o card dizia "em ordem" acima de uma barra com itens desatualizados e com falha. Agora contagens, barra e estado saem todos de `/api/v1/inventory`.

## [2.0.0-dev.77] - 2026-12-08

### Adicionado

- Painel na tailnet (spec 0054): o SetupVibe passa a abrir pelo nome da máquina na rede do Tailscale.
- **Visão Painel no Tailscale**, na web e na TUI: um toggle "Publicar o painel na tailnet" liga o Tailscale Serve de `https://<máquina>.<tailnet>.ts.net` para a porta local do serviço do SetupVibe. Só dentro da tailnet, nunca com Funnel.
- **O que a visão mostra:** ligado ou desligado, o endereço com copiar e abrir, o destino, a porta local e o que impede ligar, com o próximo passo: Tailscale não instalado ou desconectado, HTTPS da tailnet desligado, serviço parado, Funnel aberto no mesmo endereço ou endereço já usado por outro destino.
- **Sem sobrescrever:** quando o endereço já atende outro destino, ligar exige confirmar a substituição. Desligar remove só a entrada do painel.
- **CLI:** `tailscale panel status`, `on` e `off`, com `--dry-run`, `--json` e `--replace`, nas edições Remote, Server, Linux e Omarchy.
- **API e MCP:** rota `GET /api/v1/tailscale/panel` e as ações `panel_status`, `panel_on` e `panel_off` na tool `tailscale_manage`.

### Alterado

- **Serviço atrás do proxy:** o login grava o cookie como `Secure` quando o acesso chega por HTTPS, e o canal ao vivo e o MCP por HTTP passam a aceitar a origem da tailnet.
- **`service url` e `service mcp-url`:** com o Painel ligado, o endereço da tailnet aparece primeiro.

### Corrigido

- **Testes da TUI:** quatro arquivos substituíam funções internas sem restaurar, o que fez o CI da branch falhar na dev.76 conforme a ordem dos arquivos. O produto não muda.

## [2.0.0-dev.76] - 2026-12-08

### Alterado

- Inventário mais limpo (spec 0053): os pacotes mostram o que trazem, e o topo mostra números.
- **Cartões dos pacotes:** saem o medidor, a contagem, o selo "Parcial" e a lista do que falta. Cada cartão mostra ícone, nome, descrição, as ferramentas que compõem o pacote e a ação. Os selos "Completo", "Não instalado" e "Requer atenção" continuam.
- **Botão do pacote:** "Instalar" ou "Atualizar", no cartão e no detalhe. O comportamento não muda: instalar um pacote instala só o que ainda não está na máquina.
- **Grade dos pacotes:** o tamanho de cada cartão vem da quantidade de ferramentas, sem buraco de 390 a 2560 px.
- **Topo do Inventário:** a barra de progresso colorida saiu. No lugar ficam seis números, cada um com link para o filtro: Instalados, Desatualizados, Com falha, Disponíveis, Outro gerenciador e Pacotes. Vale em todas as abas.
- **TUI:** os cartões da visão Pacotes e o cabeçalho do Inventário seguem a mesma regra.
- **Detalhe do pacote:** continua com o estado de cada item, o toggle e a contagem.

## [2.0.0-dev.75] - 2026-12-08

### Alterado

- Conferência da documentação contra o produto real, depois das specs 0044 a 0052: 599 commands, 878 options, 47 rotas da API e 30 endereços da web nas sete edições. As quinze lacunas encontradas foram fechadas.
- **Guia do usuário:** seção nova sobre gerenciar o Tailscale pelo SetupVibe (Serve, Funnel, configurações do nó e sessão), com a saída real dos planos. O capítulo da interface web passa a dizer que o Inventário abre em Pacotes, traz o endereço de cada módulo e inclui a tela API, a Migração, o QEMU e as telas de entrada. O capítulo da TUI cobre a visão Pacotes, a tecla `v`, a tecla `M`, a ficha do item e as seis visões do Tailscale.
- **Glossário:** ficha do item, Swagger UI e visão.
- **Guias por edição**, em português e inglês: pacotes e ficha (`bundle`, `show`) e, nas quatro edições com Tailscale gerenciado, Tailscale e interface web (`tailscale serve add`, `funnel on`, `set`, `service install`, `service openapi`).
- **README:** pacotes, ficha do item, Tailscale, Migração, tema escuro, tela API e `service openapi`.
- **Capturas da web:** Painel, Configurações e Inventário regerados com a navegação e o tema atuais, e duas capturas novas dos pacotes.
- **Medidor:** um teste novo exige que cada página e visão da interface web apareça no guia.

## [2.0.0-dev.74] - 2026-12-08

### Adicionado

- Ficha da ferramenta no Inventário (spec 0052): mais informação sobre cada item, na web num painel lateral, sem trocar de página.
- **Web:** clicar no nome de uma ferramenta, na linha, em "Ver detalhes" ou num item de um pacote abre um painel lateral por cima da lista. Filtro, aba, seleção e rolagem ficam como estavam. O item aberto vai para o endereço (`?item=<id>`), então recarregar ou compartilhar o link reabre o painel; `Esc` e o voltar do navegador fecham. No celular o painel ocupa a tela.
- **Conteúdo da ficha:** o que a ferramenta é e para que serve, estado, versão fixada e instalada, quando foi instalada, método de instalação, caminho do binário, site e documentação, do que depende, quem depende dela, pacotes de que faz parte, o comando equivalente e as ações de instalar, atualizar e remover.
- **Catálogo:** descrição longa em português e inglês nos 84 itens, e link de documentação em 43 deles.
- **CLI:** `show <item>` mostra a mesma ficha, e `list --json` traz os campos novos.
- **TUI:** a tela do item ganhou Instalado em, Binário, Documentação, Depende de, Usado por, Pacotes e Comando.
- **API e MCP:** rota `GET /api/v1/inventory/:id` e tool `item`, só leitura.

### Alterado

- **Página do item na web:** `/inventory/<id>` redireciona para a lista com o painel aberto.
- **Data de instalação:** instalar e atualizar passam a gravar quando aconteceu. Itens instalados antes desta versão aparecem como "não registrado".

## [2.0.0-dev.73] - 2026-12-08

### Adicionado

- Pacotes de instalação no Inventário: grupos de ferramentas que se instalam juntos (spec 0051), nas edições Linux, Remote, macOS, Omarchy e Server.
- **Treze pacotes:** Base, Laravel, Node e JavaScript, Python, Go, Rust, Ruby e Rails, IA, Docker e DevOps, Rede, Segurança, Documentos e Ecossistema Promovaweb. Cada edição mostra só os pacotes e os itens que ela tem.
- **Web:** o Inventário abre na aba **Pacotes**, em bento. Cada pacote mostra ícone, descrição, estado e quantos itens já estão instalados; o pacote com itens faltando ganha célula maior com a lista do que falta. O detalhe do pacote abre ao lado, em `?bundle=<id>`, com um toggle por item e os botões "Instalar o que falta" e "Atualizar".
- **CLI:** `bundle list`, `bundle show <id>` e `bundle install <id>`, com `--exclude` para tirar itens, `--dry-run` e `--json`. Pacote completo sai com 0 sem instalar nada.
- **TUI:** o módulo Inventário abre na visão Pacotes, com cartões e medidor. A tecla `v` alterna com a lista de ferramentas.
- **API e MCP:** rotas `GET /api/v1/bundles` e `/bundles/:id`, operação `bundle install` e tools `bundles` e `bundle_install`.
- A instalação de um pacote roda o `install` da própria edição: valem as mesmas regras, confirmações e exit codes de instalar os itens um a um.

### Alterado

- **Endereço do Inventário na web:** `/inventory` sem parâmetros abre a aba Pacotes. A lista completa passa a `/inventory?status=all`. Os endereços com `?item=` e `?category=` continuam abrindo a lista.

## [2.0.0-dev.72] - 2026-12-08

### Adicionado

- Tela para explorar a API do serviço, com o Swagger UI embutido no binário (spec 0050).
- **Tela API:** item "API" no grupo Serviço da interface web, em `/api-docs`. Mostra a versão, o endereço base, o link para baixar o `openapi.json` e como autenticar, e abaixo o Swagger UI com todas as rotas.
- **Sem dependência externa:** o Swagger UI (`swagger-ui-dist`, Apache-2.0) vai dentro do binário e é servido pelo próprio serviço, sem CDN nem validador externo. Ele só é baixado quando a tela abre.
- **Experimentar:** as chamadas usam a sessão do navegador. O botão Authorize aceita a chave de API, que vale só naquela visita. Rotas que escrevem pedem confirmação antes de sair, e plano, PIN e sudo continuam exigidos pelo serviço.
- **Tema:** o Swagger UI segue a paleta Petróleo, no escuro e no claro.
- **Documento OpenAPI completo:** dez grupos com descrição, resumo e descrição em cada rota, corpos, respostas, envelope de erro e a regra de acesso de cada rota. Entraram as rotas de configuração inicial, sessão, configurações, MCP e saúde do serviço. Toda rota que altera a máquina leva a marca `x-setupvibe-writes`.
- **CLI e TUI:** `service url` mostra também o endereço da tela da API e do documento. O command novo `service openapi` imprime o documento, mesmo com o serviço parado. O módulo Serviço da TUI ganhou as duas linhas.
- O binário cresce cerca de 2 MB. O carregamento inicial da web passa de 257,5 para 260,6 KB comprimido.

## [2.0.0-dev.71] - 2026-12-08

### Adicionado

- O módulo Tailscale passa a gerenciar a máquina na tailnet, na CLI, na TUI, na web e no MCP (spec 0049), nas edições Remote, Server, Linux e Omarchy.
- **Serviços (Serve):** listar, publicar e remover o que a máquina publica na tailnet, em HTTP, HTTPS ou TCP, com `tailscale serve list|add|remove`.
- **Funnel:** ver o que está aberto na internet, abrir e fechar, com `tailscale funnel list|on|off`. Abrir exige `--confirm-public`, e a confirmação nomeia a URL e a porta que ficam públicas. A tela avisa quando a tailnet não permite o Funnel.
- **Configurações do nó:** dez preferências com `tailscale prefs` e `tailscale set`: aceitar rotas, DNS da tailnet, oferecer e usar exit node, rede local com exit node, Tailscale SSH, shields up, atualização automática, rotas anunciadas e nome da máquina. As sensíveis exigem `--confirm-sensitive`.
- **Sessão:** `tailscale up`, `down` e `logout`, com `--confirm-disconnect` e o aviso de que o acesso pela tailnet cai. Na web, desconectar roda com atraso para a tela avisar antes.
- **TUI:** seis visões trocadas por `Tab` (Esta máquina, Serviços, Funnel, Configurações, Máquinas e Diagnóstico), com plano, confirmação e resultado em cada ação.
- **Web:** visões Serviços, Funnel e Configurações no submenu do Tailscale, com formulário de publicar, toggles nas preferências e diálogo de confirmação próprio nas ações sensíveis.
- **API e MCP:** rota `GET /api/v1/tailscale/prefs` e tool `tailscale_manage`.
- Toda escrita aceita `--dry-run`. Quando o usuário não é operador do Tailscale, o command sai com o código 13 e a dica `sudo tailscale set --operator=$USER`. Chaves de autenticação não aparecem em plano, log ou tela.

## [2.0.0-dev.70] - 2026-12-08

### Adicionado

- Tela de Migração do SetupVibe 1 para o SetupVibe 2, na TUI e na interface web (spec 0048).
- **Só aparece quando há o que migrar:** a edição precisa ter a migração, o SetupVibe 1 precisa ter sido encontrado e a migração ainda não pode ter sido feita. Fora disso o item não existe na navegação.
- **Web:** item "Migração" logo abaixo do Painel, com marca de pendência e a tecla `M`. A tela `/migrate` mostra o que foi encontrado, o que muda (com as linhas que vão para os arquivos `.local`, segredos mascarados) e o plano. Cada duplicata da v1 tem um toggle, que começa em "manter".
- **TUI:** tela aberta pela tecla `M`, com os mesmos três painéis. A tecla `m` mostra o plano, pede confirmação e roda a migração com progresso vivo.
- **Execução:** as duas telas rodam o command `migrate` registrado, com plano, confirmação, progresso e resultado. Na web, pelo mesmo diálogo de operação dos outros módulos.
- **Depois de migrar:** o item some da navegação sem reiniciar nem recarregar, e o resultado fica nos Logs.
- **API e MCP:** rota de leitura `GET /api/v1/migration` e tool `migration_status` em todas as edições.

### Corrigido

- **Diálogo de operação:** um evento que chegava antes de o diálogo assinar o socket só aparecia na leitura seguinte, até 1 segundo depois. Agora ele é lido na hora. Era a causa de um teste que falhava por tempo no CI.

## [2.0.0-dev.69] - 2026-12-08

### Alterado

- Nova paleta, tipografia e ajustes do design system da interface web (spec 0047), na direção Petróleo: tech, terminal moderno, limpo e escuro.
- **Tema escuro como padrão:** quem nunca escolheu um tema abre a web no escuro. O seletor de tema (escuro, claro e sistema) continua, e a escolha salva é respeitada.
- **Paleta:** fundo preto esverdeado, acento menta e estados (em ordem, atenção, falha, desligado) afastados do acento para não se confundirem. Os gráficos ganharam cores próprias para fundo escuro.
- **Tema claro:** segue disponível, derivado da mesma paleta. O texto secundário, que não passava no contraste mínimo, agora passa.
- **Tipografia:** Inter no texto e JetBrains Mono em números, IDs, versões, teclas e comandos, com algarismos tabulares. As duas vêm do Google Fonts e ficam embutidas no binário: a web não busca nada em servidor externo.
- **Cantos e bordas:** raios de 6, 8 e 12 px e borda de controle com contraste de 3:1.
- **Telas de entrada:** `/login` e `/setup` receberam a paleta e as fontes, sem mudar de layout.
- **Home:** o bento dos módulos não deixa mais buraco na grade em tela larga nem corta os rótulos das células pequenas em 1366 px.
- **Guia:** as capturas da interface web passaram para o tema escuro.
- A TUI não mudou: ela segue as cores do terminal.

## [2.0.0-dev.68] - 2026-12-08

### Alterado

- Nova organização das telas da interface web (spec 0046): um assunto por tela, com menos colunas e cartões.
- **Submenus na barra lateral:** Máquina (Resumo, CPU e memória, Armazenamento, Rede, Processos), Docker (Contêineres, Serviços, Redes, Volumes, Imagens), Tailscale (Esta máquina, Máquinas, Diagnóstico) e Configurações (Acesso, Segredos, Edição). O grupo abre no módulo ativo, e cada visão tem endereço próprio. A barra rola quando o grupo não cabe na altura e leva o item ativo à vista.
- **Abas na página:** Painel (Visão geral e Histórico), Inventário (por status, com contagem), Usuários (Conferência e Contas), Doctor (A corrigir e Em ordem) e QEMU (Máquinas virtuais e Host). A aba fica no endereço, e as teclas `[` e `]` andam entre as visões e as abas.
- **Uma faixa e um conteúdo por visão:** cada tela abre com no máximo uma faixa de resumo, distribuída na largura, e um conteúdo principal.
- **Tabelas com até seis colunas:** o que não cabe fica no detalhe da linha, que abre ao lado. No Docker, ID, situação e criação passam a aparecer no detalhe em qualquer largura.
- **Home em bento:** o Painel mostra os módulos numa grade assimétrica, com ícone, estado, tecla e os fatos de cada um. O módulo com pendência ganha célula maior com a lista do que resolver. O gráfico de histórico foi para a aba própria, na largura inteira.
- **Inventário:** as categorias viraram um seletor no cabeçalho da tabela.
- **Endereços antigos:** `/docker?tab=<coleção>` e as âncoras de Segredos e Edição de Configurações redirecionam para as visões novas.

## [2.0.0-dev.67] - 2026-12-07

### Alterado

- Refino de toda a interface web depois da entrada (spec 0045), com o Hallmark, sobre o redesenho da dev.66:
- **Diagramação:** uma grade de 12 colunas e um só espaçamento entre cartões e seções em todas as telas. Cartões da mesma linha têm a mesma altura, e toda tabela fica dentro de um cartão, com o filtro no cabeçalho.
- **Telas largas:** Configurações virou linhas de ajuste que ocupam a largura; Doctor, Sobre, Usuários, Tailscale, Máquina, QEMU e Logs foram recompostos para 1920 e 2560 px.
- **Tabelas:** nenhuma rola de lado. Datas e números ficam numa linha, e as colunas de ID, situação e criação do Docker entram só em tela larga.
- **Telas limpas:** cabeçalho de cartão sem régua e sem selo colorido, um destaque de cor por região e textos de apoio mais curtos. O Inventário tem um resumo só, com a legenda dos status atrás de um botão, e a faixa repetida de Logs saiu.
- **Seleção:** "Marcar visíveis" virou a chave do cabeçalho da tabela. A tecla `a` continua valendo.
- **Celular:** todas as telas revistas em 390 px, com alvo de toque de 44 px e ação secundária em ícone.
- **Movimento:** troca de módulo com a barra lateral e o topo parados, entrada das seções e das linhas em sequência, números que contam até o valor, gráficos e medidores que se desenham, esqueleto no formato da tela e painel de detalhe que desliza. Durações por tokens, nenhuma acima de 400 ms, tudo parado com movimento reduzido.
- **Operações:** o trilho de fases mostra o progresso vivo, marca o passo atual e responde à conclusão e à falha.

### Corrigido

- O diálogo de operação mostrava "Tente de novo em 3 min." por um instante quando o limite de senhas do sudo era de 2 minutos. O tempo restante agora parte do momento em que o limite chega.
- Numa operação recusada, o trilho de fases marcava como feitas etapas que não aconteceram.

## [2.0.0-dev.66] - 2026-12-07

### Alterado

- Redesenho completo da interface web depois da entrada (spec 0044), com o Hallmark:
- **Layout fluido:** o conteúdo ocupa toda a largura entre a barra lateral e a borda da janela, de 1366 a 2560 px. Saiu o container centralizado, e as páginas ganham colunas em tela larga.
- **Chave no lugar de checkbox:** toda escolha de ligar e desligar usa chave, inclusive a seleção de linhas das tabelas. O "selecionar todos" mostra o contador "n de m".
- **Casca nova:** barra lateral escura com a marca, módulos em grupos (Ambiente, Diagnóstico, Esta máquina, Virtualização, Serviço), ícone e contador de pendências por item, versão e estado no rodapé. Barra superior com trilha, indicador "Ao vivo", idioma, tema e conta. As teclas dos módulos seguem as da TUI.
- **Superfícies:** fundo claro azulado com cartões brancos de borda fina, cabeçalho de página com título, descrição e ações, pílulas de estado coloridas e botões com ícone, nos temas claro e escuro.
- **Painel:** faixa de leituras com anel de progresso e série recente, histórico em gráfico de área, próximo passo e estado dos módulos em barra.
- **Módulos:** Inventário com distribuição dos estados e categorias com progresso; Máquina com anéis, barras por núcleo e uso do armazenamento; Doctor em colunas de problemas, avisos e itens em ordem; Docker com resumo da lista; Usuários, Logs, Tailscale, QEMU, Sobre e Configurações no mesmo sistema.
- **Operações:** o diálogo de operação mostra as fases num trilho.
- **Vazios:** cada estado vazio diz o motivo e oferece a próxima ação.
- **Movimento:** entrada das seções, medidores animados e resposta a hover, foco e clique, tudo parado com movimento reduzido.
- As telas de entrada (`/login` e `/setup`) não mudaram. O redesenho é visual: nenhum dado, ação, rota ou comando novo.

## [2.0.0-dev.65] - 2026-12-07

### Corrigido

- Spec 0043, com os erros achados ao documentar o serviço:
- **Endereço em uso:** `service status`, `service url` e `service mcp-url` mostram o endereço em que o serviço escuta, inclusive quando ele sobe com `--host` ou `--port`. O serviço grava host e porta no `service.lock`. A linha `Address` termina com `(in use)` ou `(settings; the service is not running)`, e a tela Serviço da TUI traz a mesma nota. Um serviço iniciado por versão anterior pede reinício.
- **Exemplos da ajuda:** nenhum exemplo repete ou troca a edição (`setupvibe linux linux service install` virou `setupvibe linux service install`), no `--help` e no `--skill` das sete edições.
- **PIN:** o subtítulo de Configurações na web e o índice de problemas dos manuais falam em PIN. Saíram textos e um componente de senha sem uso.
- **Descrições do inventário:** o comando citado numa descrição aparece em fonte de código na web e com destaque na TUI, sem as crases.
- **Aviso de versão:** uma versão de pré-lançamento consulta o canal `beta` quando o `config.json` não define canal. Antes consultava `stable` e mostrava uma versão mais antiga que a instalada.
- **API:** cada entrada de `GET /api/v1/modules` traz o campo `access` (`session-or-key` ou `session`), para a chave da API saber quais módulos ela lê.
- **Config antiga:** um `config.json` com `edition: "desktop"` é lido como a edição que a substituiu (`linux`, `macos` ou `windows`), sem aviso a cada comando.
- **Atalhos da web:** uma tecla pressionada no instante em que a tela aparece age na tela certa.

## [2.0.0-dev.64] - 2026-12-07

### Adicionado

- Guia do usuário: capítulo novo **Serviço, interface web, API e MCP por HTTP** (spec 0035), com a instalação do serviço, a primeira execução com código e PIN, os módulos da web, todas as rotas de `/api/v1` com exemplos `curl`, o MCP por HTTP, a segurança e os problemas comuns. Traz seis capturas da web e entra no ebook.
- README: seção **Interface web**, com a captura do Painel e o link do capítulo.
- Glossário do guia: serviço, código de configuração, PIN, chave da API e hash do MCP.
- Teste que falha quando uma rota de `/api/v1` ou um subcommand de `service` não aparece no capítulo.

### Alterado

- Inventário, na TUI e na web: com um filtro sem itens, a mensagem fala da lista em vez da máquina inteira. "Nenhum item instalado ainda." virou "Nenhum item instalado nesta lista.", e a de problemas virou "Nesta lista, nada falhou nem está desatualizado.".

### Corrigido

- Manuais embutidos das edições Remote, Linux, Omarchy e Server: o grupo `service` lista os nove subcommands, o manual do MCP explica o MCP por HTTP do serviço, e a tecla `p` do módulo Serviço fala em PIN de 6 dígitos.

## [2.0.0-dev.63] - 2026-12-07

### Alterado

- Inventário na web (spec 0042, acabamento, spec concluída):
- **Celular:** os botões da linha têm 44 px de toque e a mesma largura, os filtros de status viram uma lista de escolha, a legenda começa fechada e nenhuma coluna fica cortada.
- **Detalhe lateral aberto:** as categorias viram uma lista de escolha em telas menores, para o nome do item não ficar espremido.
- **Tela do item:** categoria, id e status ficam numa linha acima das ações, e o status aparece uma vez só.
- Os botões de ordenar da tabela ficaram maiores, e as caixas de marcar ocupam a célula inteira.
- O módulo QEMU tem ícone próprio no menu e no mapa das telas de entrada.
- Na primeira execução, o comando `setupvibe service status` da ajuda aparece em fonte de código.

### Corrigido

- O teste que procura referências ao formato antigo de specs deixou de ler os ebooks e as imagens, que faziam a validação da branch `v2` estourar o tempo no CI.

## [2.0.0-dev.62] - 2026-12-07

### Adicionado

- Inventário (spec 0042, etapas 4 e 5 de 5):
- **Tela do item na web:** cada item tem a sua página em `/inventory/<id>`, com trilha, status explicado, método de instalação, versões, site e as ações permitidas. Chega-se a ela pelo botão Ver detalhes da linha e pelo link Abrir tela do item do detalhe lateral.
- **O que a ação faz:** um botão pede o plano em dry-run e lista os passos antes de instalar, atualizar ou remover. Pedir o plano não muda nada na máquina.
- **Detalhe do item na TUI:** `Enter` abre o detalhe do item na área da lista, com o plano, e `Esc` volta.
- Os manuais das edições explicam a legenda, os botões e a tela do item, em português e inglês.
- Telas de entrada (spec 0041, etapas 6 e 7 de 7):
- **Entrada em sequência:** marca, frase, mapa, terminal e formulário sobem um depois do outro ao abrir a tela.
- **Pausa da animação:** um botão no painel pausa os laços; eles também param com a aba oculta e ficam parados em movimento reduzido.

### Alterado

- O foco de teclado do PIN contorna a linha inteira das seis caixas.
- O mapa do painel perdeu a órbita tracejada, e os ícones das permissões perderam a moldura.
- A partir de 80rem, a coluna do painel da marca fica centrada.
- O item Inventário do menu fica ativo também na tela de um item.

## [2.0.0-dev.61] - 2026-12-07

### Alterado

- Telas de entrada (spec 0041, etapa 5 de 7), com microinterações do formulário:
- **PIN:** cada dígito entra com um pequeno salto; as seis caixas respondem quando o PIN se completa e tremem quando o PIN está errado.
- **Botão:** mostra os estados de envio e de sucesso, com o visto por 450 ms antes de seguir.
- **Permissões:** cada uma tem ícone, e o interruptor mostra um visto quando ligado.
- **Passos e foco:** o trilho dos passos da primeira execução enche conforme o preenchimento, e o foco ganha brilho.
- Tudo fica parado em movimento reduzido.
- Biblioteca `motion` (versão mínima, `motion/react-mini`) embutida, com o `bun.lock` que faltava na v2.0.0-dev.60.

## [2.0.0-dev.60] - 2026-12-07

### Alterado

- Inventário (spec 0042, etapa 3 de 5):
- Cada linha tem o botão da ação possível e Ver detalhes.
- Marcar visíveis e uma barra de lote com a contagem ("3 marcados"), Instalar (n), Remover (n), o motivo de cada botão desabilitado e Limpar seleção. Tudo passa pelo diálogo de operação.
- Filtros sem rolagem lateral no celular.
- Na TUI, o detalhe mostra só as ações permitidas para o item, com as teclas Marcar visíveis e Filtro.
- Web e TUI usam a mesma regra de ações (`actionsFor`).

## [2.0.0-dev.59] - 2026-12-07

### Alterado

- Telas de entrada (spec 0041, etapa 4 de 7): o terminal do painel digita o comando caractere a caractere. Em `/setup` digita `setupvibe service status`, com a resposta e um novo prompt; em `/login`, `setupvibe service reset-pin`. Termina num cursor de bloco piscando. O texto inteiro está no HTML, e o movimento reduzido mostra tudo parado.

## [2.0.0-dev.58] - 2026-12-07

### Alterado

- Inventário (spec 0042, etapa 2 de 5), na web e na TUI:
- explicação curta no cabeçalho do que é a lista;
- legenda dos status com ícone, cor, palavra e contagem (na web, recolhível; na TUI, na tecla `e`);
- método de instalação explicado no detalhe do item;
- estado vazio que diz o motivo e oferece Mostrar todos.
- Os textos vêm de uma fonte só, `shared/tui/i18n.ts`. Manuais das sete edições, guia e capturas da TUI atualizados.

## [2.0.0-dev.57] - 2026-12-07

### Alterado

- Telas de entrada (spec 0041, etapa 3 de 7): o painel da marca ganhou o mapa vivo dos oito módulos reais (Máquina, Inventário, Usuários, Docker, Tailscale, QEMU, Logs e Doctor) em volta do `setupvibe service`, com os ícones do menu, pulsos percorrendo cada ligação, anel de chegada e linha de sinal. Nenhum número nem dado da máquina; parado em movimento reduzido.

## [2.0.0-dev.56] - 2026-12-07

### Alterado

- Telas de entrada (spec 0041, etapa 2 de 7): grade fina atrás do formulário, varredura e faixa de luz no painel da marca, com os tokens `grid`, `glow`, `veil-grid` e `veil-signal` nos temas claro e escuro. Tudo parado em movimento reduzido.

## [2.0.0-dev.55] - 2026-12-07

### Adicionado

- Spec 0041 (telas de entrada vivas, redesenho com Hallmark) escrita, validada e planejada, com 17 casos de teste em RED. Primeira de sete etapas; as telas ainda não mudam.
- Spec 0042 (inventário mais fácil: explicação, legenda de status, botões visíveis e tela por item, na web e na TUI) escrita e validada. Primeira de cinco etapas; o inventário ainda não muda.

## [2.0.0-dev.54] - 2026-12-06

### Adicionado

- shadcn/ui oficial na web (`web/components.json`), com as primitives `label`, `input`, `input-otp`, `switch`, `button`, `card` e `alert` adaptadas aos tokens do SetupVibe, e composições gratuitas do ReUI nas telas de entrada. Dependências novas: `radix-ui` e `input-otp`, embutidas no binário, sem CDN e sem violar a política de segurança da página.

### Alterado

- Telas de entrada e de primeira execução da web mais compactas (spec 0040): `/login` e `/setup` cabem sem rolagem em 1280x720, 1366x768 e 1440x900 e no celular; formulário num cartão centrado de cerca de 400 px, painel da foto com 40% da largura, título de 22,8 px, caixas do PIN quadradas na largura do campo, campos e botão de 40 px, ajuda numa linha, permissões em linhas com o interruptor à direita e erro junto do campo.
- Cor de destaque só no botão principal e no foco, com contraste AA nos temas claro e escuro.

## [2.0.0-dev.53] - 2026-12-06

Mesmo conteúdo da `v2.0.0-dev.52`, que saiu sem binários: o CI parou num teste instável.

### Corrigido

- Teste da edição incompatível: o sistema esperado passa a ser lido num processo novo, como o do CLI. Antes, o processo do `bun test` podia herdar a detecção simulada de outro arquivo de teste, e o CI falhava às vezes desde a `v2.0.0-dev.50`.

## [2.0.0-dev.52] - 2026-12-06

Entrada por PIN, telas de entrada redesenhadas e aviso de versão nova na web (specs 0037, 0038 e 0039).

### Adicionado

- Trava global da entrada: com 20 PINs errados em 1 hora, somando todos os IPs, a entrada trava por 15 minutos (`423 login_locked`), além do limite de 5 erros por IP em 15 minutos. `service status` mostra a trava e `service reset-pin` destrava.
- Aviso de versão nova na web (spec 0038), numa faixa no topo das telas: versão publicada, com o changelog e o command do instalador; binário novo no disco, com o command para reiniciar o serviço; e aba aberta com a interface antiga, com o botão Recarregar. O módulo Serviço da TUI mostra o aviso de reinício.
- `service status --json` e `GET /api/v1/system` trazem `update.installed` (versão em disco e se o serviço precisa reiniciar).

### Alterado

- A conta única do serviço deixa de ter usuário e senha e passa a ter um PIN de 6 dígitos, guardado em hash argon2id (spec 0039). PIN fraco é recusado: seis dígitos iguais, sequências e PINs comuns.
- `service reset-password` virou `service reset-pin [--pin-stdin]`: troca o PIN pelo terminal, encerra as sessões e destrava a entrada. Na TUI, a tecla `p` do módulo Serviço faz o mesmo.
- Nas configurações da web, a troca de senha virou troca de PIN (`POST /api/v1/settings/pin`); `/settings/password` deixa de existir.
- Telas de entrada e de primeira execução redesenhadas em tela dividida (spec 0037): painel da marca com uma foto de infraestrutura sorteada a cada carregamento, embutida no binário, com crédito ao autor no Unsplash, e o formulário ao lado, com o PIN em seis caixas. A primeira execução tem três passos: código do terminal, PIN e permissões. No celular, o painel vira uma faixa no topo. Antes da entrada a tela não mostra o nome da máquina nem dado do servidor.
- Na primeira subida desta versão, uma instalação que tinha usuário e senha volta à primeira execução, com um código de configuração novo no terminal (`setupvibe <edição> service status`), para criar o PIN. A chave da API, a URL do MCP, as permissões e as métricas são mantidas.

## [2.0.0-dev.51] - 2026-12-06

Correções da versão web encontradas no CI da `v2.0.0-dev.50`, que saiu sem o binário do Windows.

### Corrigido

- Build no Windows: o script que gera a interface web calculava a raiz do projeto pelo `pathname` da URL (`/D:/...`) e falhava; agora usa `fileURLToPath`, como o harness dos testes no navegador.
- API: o ator de uma operação feita com chave registra `key:<prefixo>` também quando o prefixo tem `-` ou `_`, que fazem parte do alfabeto base64url da chave; antes ficava só `key`.
- Teste do `edition set --dry-run` escolhe uma edição que o host executa, para rodar no macOS e no Windows.

## [2.0.0-dev.50] - 2026-12-06

O SetupVibe ganha a versão web: modo serviço com painel em tempo real, API, MCP por HTTP e todas as telas da TUI no navegador. O projeto passa a ser especificado pelo Specsfy (specs 0028 a 0036).

### Adicionado

- `service run|install|uninstall|status`: modo serviço com servidor HTTP, unit do systemd e coleta de métricas a cada minuto num SQLite com sete dias de histórico (CPU, memória, disco, rede, Docker e tamanhos de volumes e pastas) (spec 0029).
- Primeira execução pela web com o código de configuração mostrado no terminal: conta com usuário e senha (argon2id), sessão por cookie e as permissões de API e de socket do Docker escolhidas na criação. `service reset-password`, `service settings --api on|off` e `--docker on|off` mudam isso depois (spec 0030).
- API `/api/v1` com sessão ou chave (`service api-key create|revoke`): estado ao vivo por WebSocket e SSE, histórico, Docker (serviços, contêineres, redes, volumes e imagens com tamanhos), OpenAPI e operações com plano, confirmação e resultado, num catálogo derivado da tabela de paridade (spec 0031).
- MCP por HTTP numa URL com hash (`service mcp-url --rotate|--revoke`), com as mesmas tools do MCP stdio da edição (spec 0032).
- Interface web em React e Tailwind embutida no binário: painel ao vivo com histórico de 6 horas e 7 dias, primeira execução, entrada, configurações e uma tela por módulo da TUI (inventário, usuários, doctor, logs, Tailscale, máquina, Sobre, QEMU e Docker), com diálogo de operação, tema claro e escuro e português e inglês (specs 0033 e 0034).
- Senha do sudo na tela: quando a operação precisa de root e o sudo do usuário do serviço pede senha, a web pede a senha e a entrega ao sudo por um canal próprio, sem gravar, com `sudo -k` no fim e aviso quando a conexão não é segura (spec 0036).
- Módulo Docker na TUI (tecla 8) e módulo Serviço (tecla 9; na Omarchy, 9 e 0).
- `docker` com 18 commands de leitura e as ações de iniciar, parar, reiniciar e remover contêiner e remover imagem, volume e rede.
- `edition set --dry-run`.

### Alterado

- Specsfy v2 no lugar do `CLISPEC.md` e das skills `termfy-spec` e `termfy-clispec`: specs retroativas 0001 a 0027 com todos os gates, marcadores `SPECSFY:` nos testes e o `AGENTS.md` com a regra de paridade entre TUI e web (spec 0028).

### Segurança

- A senha do usuário novo (`stdin_secret`) e a senha do sudo (`sudo_secret`) só passam com sessão do navegador, ficam só em memória e nunca vão para banco, log, auditoria, evento ou resposta.
- `--ssh-key` pela API aceita só o texto da chave pública, nunca um caminho no servidor.
- Limitadores separados para entrada, chave da API, MCP e senha do sudo; cabeçalhos CSP, `X-Frame-Options: DENY` e `Referrer-Policy: no-referrer`.

## [2.0.0-dev.49] - 2026-12-06

Cada edição só mostra o que executa: saem as sobras da época em que macOS, Windows e WSL eram montadas a partir da Desktop (spec 0027).

### Alterado

- TUI da WSL com cinco módulos: Logs, Tailscale, Máquina, Sobre e WSL. `tui --tab` e `tui.initialTab` aceitam só essas telas na edição.
- `auto --skip-network-check` passa a ser option pública.
- Manuais das sete edições, mapa, guias, guia do usuário, `CLISPEC.md` e prints alinhados à superfície nova; os avisos que descreviam os defeitos saíram.

### Removido

- `macos auto`: options de Swarm e de conta, que não tinham efeito (`--manager`, `--join`, `--advertise-addr`, `--encrypted-network`, `--user`, `--password-stdin`, `--ssh-key`, `--keep-nopasswd`).
- `--yes` em `init` e `doctor` do macOS e em `init`, `doctor`, `install` e `auto` do Windows, que nunca liam a option.
- `windows list --check`: o `list` do Windows já confere o estado de cada item.

### Corrigido

- MCP: cada edição registra só as tools cujo command existe nela, com os campos que o command aceita. A WSL deixa de ter `install`, `remove`, `update` e `migrate`; a Omarchy deixa de ter `migrate`; `user`, `ssh_key` e `nopasswd` do `init` ficam só na Remote. Sem edição na partida, a chamada é conferida contra a edição resolvida e recusada com 2.
- Elevação no Windows e no macOS: as tools `install` e `init` ganham o campo `confirm`. Sem ele devolvem o plano com o aviso de elevação; com `confirm: true` repassam `--allow-elevation`. Na TUI, a segunda tecla do Inventário e do Doctor confirma.
- `windows self uninstall` remove `%LOCALAPPDATA%\Programs\SetupVibe` e a entrada no `Path` do usuário, e apaga o estado sem depender de `rm`.
- `mcp install` grava o servidor com a edição ativa nos argumentos.
- Exit codes 11 e 12 declarados em todo command que pode devolvê-los; o `list` de Remote, macOS e Omarchy deixa de declarar 3 e 6.
- Exemplos da ajuda da raiz do Windows usam categoria e itens do catálogo da edição.

## [2.0.0-dev.48] - 2026-12-06

A edição `desktop` sai e dá lugar à `linux`: uma edição por tipo de máquina (spec 0026).

### Alterado

- Edição `linux` no lugar da `desktop`, para Linux com interface gráfica: Debian, Ubuntu, Linux Mint e Zorin. A árvore de commands, o catálogo, as telas e as tools são os que a `desktop` tinha no Linux.
- A `linux` recusa macOS, Windows e Omarchy com o exit code 11 e indica `macos`, `windows` ou `omarchy`.
- Ordem das edições: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux`, `server`.
- Remote, macOS, Windows e WSL deixam de ser montadas a partir da Desktop: a base comum de desenvolvimento fica em `platforms/base.ts` e a pasta `desktop/` vira `linux/`.
- `install.ps1` aceita só `windows` e `wsl` e confere o Windows cliente em toda instalação.
- CI: instalação real com `linux` nos contêineres Debian, Ubuntu e Mint e com `macos` nos runners de macOS. No runner de Windows, que é Windows Server, o trabalho confere a recusa 11, o instalador e a completion.
- Manual da edição em `linux/docs/`, guias `docs/guias/linux.md` e `docs/en/guides/linux.md`, mapa de commands, guia do usuário e prints `linux-*` regenerados.
- Letras das edições nas tabelas: `R`, `M`, `W`, `WS`, `O`, `L`, `S`. A WSL passa de `L` para `WS` e a `linux` fica com `L`.

### Removido

- Edição `desktop`, sem alias e sem migração: `setupvibe desktop`, `edition set desktop`, `SETUPVIBE_EDITION=desktop` e `--edition desktop` nos instaladores são recusados como edição desconhecida. Um `edition.json` salvo com `desktop` vale como sem edição salva.
- Campo `successor` de `setupvibe edition`.

## [2.0.0-dev.47] - 2026-12-06

Documentação oficial das sete edições, com cobertura de 100% (spec 0025).

### Alterado

- Referência completa de `macos`, `windows` e `wsl` em `platforms/<edição>/docs/`, com os oito tópicos em pt-BR e em inglês, embutida no binário: `setupvibe <edição> --skill [topic]` e `docs` passam a imprimir os manuais inteiros, no lugar de um parágrafo.
- Manuais de `remote`, `omarchy`, `desktop` e `server` revisados command por command: tabelas de parâmetros com as sete edições, exit codes com nome e número em cada recusa, uma seção por tool do MCP com cada campo de entrada, e as variáveis `SETUPVIBE_*`.
- `docs/README.md` é a porta de entrada: a gramática `setupvibe [edição] <command> [subcommand] [argumentos] [options]`, como a edição é resolvida quando omitida e onde está cada parte.
- Mapa `docs/comandos.md` com a disponibilidade dos 105 caminhos de command nas sete edições, `docs/edicoes.md` e um guia por edição, incluindo macOS, Windows e WSL.
- Guia do usuário atualizado para as sete edições.
- 358 prints gerados por `bun run screenshots`: as telas da TUI das sete edições nos dois idiomas, inseridas nos manuais, nos guias e no guia do usuário.
- `bun run docs:coverage` mede a cobertura por edição e idioma (commands, argumentos, options, exit codes, chaves, variáveis, tools, telas, teclas e paridade entre idiomas) e sai com 1 abaixo de 100%.
- `screenshots-fresh.test.ts` falha quando uma tela muda e o print não é regenerado.
- Skill `setupvibe-docs`, com a arquitetura, o modelo de seção e o fluxo de atualização.
- Cobertura de 100% nas sete edições e nos dois idiomas. Os manuais descrevem o comportamento atual, inclusive o que as edições nativas herdam da Desktop sem efeito; a correção fica para a spec 0026.

### Corrigido

- A mensagem do exit code 15 cita as sete edições.
- A descrição de `tailscale` na Remote está em inglês, como o resto do CLI.
- A descrição de `completion` cita o PowerShell.

## [2.0.0-dev.46] - 2026-12-06

Lotes 4b, 5 e 6 do pull request #65 (spec 0023). Com eles, todo o conteúdo da branch `feat/edicoes-nativas` está na `v2`.

### Alterado

- Tela `wsl` nas edições `windows` e `wsl` e tela `qemu` na Omarchy: lista de distros ou máquinas, detalhes, ações, plano com confirmação, progresso e resultado. O plano mostrado é o `--dry-run` real da ação.
- A Home ganha o cartão 8 com o resumo das distros ou das máquinas. `tui --tab` e `tui.initialTab` aceitam `wsl` e `qemu` nas edições que têm a tela.
- A barra de teclas acompanha o modo da tela. Com a ajuda aberta, só `?`, `Esc`, `Backspace` e `q` agem.
- `init` e `doctor` próprios nas edições `macos` e `windows`, que conferem e reparam o kit de cada sistema. No Windows o kit traz PowerShell, OpenSSH Client, Git, Node.js LTS, TypeScript e Tailscale, por WinGet ou Chocolatey.
- No Windows, `install`, `list`, `auto` e `check` usam o catálogo nativo. `update` e `remove` recusam com 11.
- `ssh key list`, `ssh key create`, `ssh copy-id` e `ssh test` nas duas edições.
- Pastas e arquivos privados do SetupVibe recebem ACL restrita no Windows.
- Seis tools por edição: `remote_tailscale`, `wsl_distro`, `omarchy_qemu`, `omarchy_pack`, `edition_skills` e `edition_ecosystem`. Toda escrita parte de `dry_run: true`; aplicar exige `dry_run: false` e `confirm: true`; remover distro ou máquina exige `confirm_name`. Elas não aparecem com as edições `desktop` e `server`.
- `health` na edição `wsl` roda o `doctor` do host, e `setupvibe://selection` lê o estado da edição do servidor.
- `bun run validate` com 780 testes aprovados; `scripts/container-test.ts --system debian:13` aprovado; scripts PowerShell conferidos num contêiner. Windows 11 com WSL 2, macOS e Omarchy com KVM seguem sem homologação em máquina real.

### Segurança

- O binário enviado à distro WSL ou à máquina QEMU é conferido pelo hash de um `SHA256SUMS` validado no host com `cosign`, pela identidade da tag exata. Um binário já presente no convidado passa pela mesma conferência.
- A mídia Debian é recusada quando a chave ou a assinatura está expirada.

## [2.0.0-dev.45] - 2026-12-06

Lotes 2, 3 e 4a do pull request #65 (spec 0023), trazidos para a `v2` sem merge.

### Alterado

- O binário registra sete edições: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` e `server`. Cada uma mostra só os commands das suas capacidades.
- Sem edição salva, o Windows usa a edição `windows` e o macOS usa a `macos`. Antes, os dois usavam a `desktop`. O `install.ps1` passa a repassar `windows auto`.
- Uma edição chamada fora do seu sistema sai com 11 e informa edição, sistema, versão e arquitetura. As edições `windows` e `wsl` são recusadas no Windows Server.
- `setupvibe edition` com a Desktop salva sugere a edição sucessora. Nada migra sozinho, e a Desktop e a Server continuam funcionando.
- A Remote deixa de listar itens de interface gráfica e o módulo de segurança, que seguem na Desktop e na Server. Ela exige Debian 12 ou Ubuntu 24.04, ou mais novos.
- Na edição `wsl`, `auto`, `install`, `update`, `remove`, `skill`, `shell` e `user` saem com 2 e indicam `setupvibe remote <comando>` dentro da distro. O estado da WSL fica em `~/.setupvibe/editions/wsl/`.
- `install.sh` e `install.ps1` aceitam as sete edições e recusam com 11 a edição que não roda no sistema.
- `list --category promovaweb` e `install` oferecem dez CLIs `@promovaweb/*` em versão fixa, na Remote, no macOS e na Omarchy. O `auto` não instala essa categoria.
- `skill list`, `skill install`, `skill update` e `skill remove` administram treze skills fixadas por commit e SHA-256, por agente (`codex`, `claude-code`, `opencode` e `antigravity-cli`) e por escopo (`project` ou `user`). `skill -- <args>` continua repassando ao Vercel Skills.
- Na Omarchy, `pack list`, `show`, `install`, `update` e `remove` aplicam o pack Promovaweb (tema, wallpaper, plugin de relógio, atalhos e painéis do tmux) com recibo e backup. A remoção preserva o arquivo que a pessoa alterou.
- Na edição `wsl`: `doctor`, `init`, `list`, `check` e `distro list|install|status|start|stop|shell|provision|export|import|remove` administram o WSL 2 pelo executável do Windows.
- Na Omarchy: `qemu doctor`, `qemu init`, `qemu iso list|fetch` e `qemu vm list|status|create|start|stop|eject|console|provision|remove` administram máquinas com KVM. A mídia Debian é conferida por assinatura GPG e SHA-256, e a chave SSH do convidado é fixada por máquina.
- Toda ação de escrita de WSL e de QEMU aceita `--dry-run`, que mostra os passos do mesmo plano da execução sem gravar nada.
- Essas operações ainda não foram homologadas em Windows 11 com WSL 2 nem em Omarchy com KVM. As telas da TUI e as tools do MCP chegam nos próximos lotes.
- `bun run validate` com 659 testes aprovados; `--help` e `--opencli` nas sete edições; `scripts/container-test.ts --system debian:13` aprovado; `install.ps1` conferido num contêiner com PowerShell.

### Corrigido

- A saída do CLI lida por pipe não é mais cortada em 64 KiB. O `--opencli` das edições maiores chegava incompleto em parte das leituras.

## [2.0.0-dev.44] - 2026-12-06

Primeiro lote do pull request #65 (spec 0023), trazido para a `v2` sem merge.

### Alterado

- `install.sh`, `install.ps1` e `setupvibe upgrade` conferem a assinatura Sigstore contra a tag exata que está sendo instalada. Com o `cosign` presente, uma tag assinada sem o arquivo `SHA256SUMS.sigstore.json` é recusada. As tags `v2.0.0-dev.1` a `v2.0.0-dev.12`, anteriores à assinatura, seguem só com o SHA-256.
- O `install.ps1` devolve o exit code certo quando a arquitetura não é x64 (11) e quando o manifesto não traz a versão (5).
- O executor de comandos lê a saída aos poucos, mantém o que já foi lido quando o prazo estoura e não fica preso quando o programa termina e deixa um filho com a saída aberta.
- No macOS, o estado do Tailscale é consultado pelo executável do aplicativo em modo CLI, e só com o aplicativo já aberto, sem abrir a interface. Uma consulta que falha aparece como erro na tela e no `remote tailscale status`.
- A tela do Tailscale descarta respostas atrasadas e recarrega uma vez ao fim do pareamento.
- `remote init`: o `doctor` da fase do usuário que sai com 3 e traz achados volta como resultado, e não como falha da fase.
- A remoção de itens do mise e de gems usa o mise da edição. O `mcp install` procura os agentes com o separador de PATH do sistema.
- Workflows com as actions fixadas por SHA e `persist-credentials: false` em todo checkout.
- `.gitattributes` fixa fim de linha LF nos scripts `.sh`.
- Spec 0023 detalhada a partir do diff da branch, com os seis lotes.
- `AGENTS.md` e a skill `setupvibe-v2-dev` registram que o orquestrador pode chamar subagentes Claude Opus 5.5, Codex e Antigravity, todos assíncronos.
- Validação: `bun run validate` e `scripts/container-test.ts --system debian:13` aprovados; `install.ps1` conferido num contêiner com PowerShell (sintaxe e prévia); assinatura da `v2.0.0-dev.43` aceita pelo `cosign` com a identidade da tag exata.

## [2.0.0-dev.43] - 2026-12-05

### Alterado

- O `init` confere o binário do mise 2026.11.6 contra os seis hashes oficiais embutidos em `shared/install/mise-sha256.json`, um por alvo. Quando o catálogo não traz o hash de uma versão, a conferência usa a lista de checksums da própria release. A lista e o digest são baixados com repetição.
- O teste em contêiner imprime as últimas linhas de stdout e de stderr do passo que falha.
- Entra na `v2` pelo merge do pull request #67.
- Validação: `bun run validate` com 544 testes aprovados e `scripts/container-test.ts --system debian:13` aprovado.

## [2.0.0-dev.42] - 2026-12-05

### Alterado

- O PHP do Linux passa a ser compilado com JPEG, WebP e FreeType no GD ([issue #68](https://github.com/promovaweb/setupvibe/issues/68)). Antes, `imagejpeg()` e `imagewebp()` não existiam e o item aparecia como instalado. A entrada `install` do inventário ganha o campo `env`, repassado ao mise, e o item `php` usa `PHP_EXTRA_CONFIGURE_OPTIONS` no Debian, Ubuntu, Mint, Zorin, WSL e Omarchy. A edição Remote usa o mesmo item.
- O passo `php:ini` grava `memory_limit = 2G` no `conf.d/php.ini` da instalação, para a linha de comando e o FPM. Uma linha `memory_limit` escrita pela pessoa é mantida.
- `check php` falha quando o GD não tem JPEG, WebP ou FreeType. Numa máquina que já tem o PHP sem essas opções, o `doctor` mostra o achado `php-gd` e `doctor --fix` recompila o PHP, o que leva alguns minutos. O `update` não recompila sozinho.
- O teste em contêiner confere o GD e o `memory_limit` do PHP instalado.
- Validação: `bun run validate` com 542 testes aprovados e `scripts/container-test.ts --system debian:13` aprovado, com o PHP compilado.

## [2.0.0-dev.41] - 2026-12-05

### Alterado

- O repositório adota o mecanismo de especificação do Termfy: `CLISPEC.md` na raiz, com os públicos, os limites e a superfície entregue (53 commands, 8 screens, 20 tools, 6 resources, 1 prompt e 9 settings das quatro edições), e uma spec por evolução em `specs/`. As skills `termfy-clispec` e `termfy-spec` entram em `.agents/skills/`, com os links do Claude e do Codex.
- Specs 0001 a 0021 escritas de forma retroativa, uma por capacidade entregue entre a `v2.0.0-dev.2` e a `v2.0.0-dev.40`, com as versões, os testes e a tarefa do ClickUp de cada entrega. As specs 0022 (PHP com GD completo, issue #68), 0023 (edições nativas, pull request #65) e 0024 (mise na CI, pull request #67) registram o trabalho aberto.
- `AGENTS.md`, `V2.md`, `CONTRIBUTING.md` e a skill `setupvibe-v2-dev` passam a exigir a spec antes do código. O `AGENTS.md` registra que o desenvolvimento usa subagentes Claude Opus 5.5 abertos pela skill `herdrfy`.
- Sem mudança no binário. Validação: `bun run validate` com 527 testes aprovados.

## [2.0.0-dev.40] - 2026-12-05

### Alterado

- As 10 skills do projeto passam a ter uma fonte única em `.agents/skills/`, lida pelo Codex e pelo Antigravity, com links relativos em `.claude/skills/` e `.codex/skills/`. As cópias divergentes do Claude e do Codex foram juntadas num texto único, sem ferramenta exclusiva de um agente, e as skills chamam umas às outras pelo nome.
- `CLAUDE.md` vira link para `AGENTS.md`, que recebe a única regra que só existia no Claude (usar a skill `markdown-format`) e a regra de paridade entre os três agentes.
- Plugin do Antigravity em `.agents/plugins/setupvibe/` com o MCP `setupvibe` do ClickUpfy, espelho do `.mcp.json`, do `.codex/config.toml` e do `opencode.json`.
- O exemplo de `skill -- add` na ajuda, nos manuais `cli.md` e no guia de manutenção instala nos quatro agentes (`-a claude-code -a codex -a antigravity-cli -a opencode`).

## [2.0.0-dev.39] - 2026-12-02

### Alterado

- As options declaram `required`. O parser recusa com 2 a execução sem a option obrigatória, e a ajuda, `--skill reference` e `--opencli` marcam a exigência. Na Remote, `tailscale serve add` exige `--port` e `serve remove` exige `--path`.
- Os subcomandos de `tailscale` declaram todos os exit codes que retornam, inclusive 5 quando `netcheck` falha e 6 quando falta o cliente. `init`, `remote init`, `install`, `remove`, `update`, `config import`, `shell apply`, `security`, `self uninstall`, `doctor` e `credentials` passam a declarar os códigos de sudo, permissão, sistema incompatível e cancelamento que já podiam retornar.
- A Omarchy deixa de registrar `--external` em `install` e `remove`: o mise global pertence à distribuição, e a option sempre terminava com 2. Desktop, Server e Remote seguem com ela.
- `doctor --fix --dry-run` só mostra o plano do reparo (em texto ou em `data.steps` com `--json`) e não grava nada, nem a migração de esquema dos arquivos de estado nem o cache de atualização.
- Manuais `cli.md` e `exit-codes.md` das quatro edições, mapa de comandos e guias por edição atualizados em português e inglês.
- Validação: `bun run validate` com 529 testes aprovados e cobertura de 92,41% das linhas e 91,84% das funções.

## [2.0.0-dev.38] - 2026-12-01

### Alterado

- Acrescenta prints reais das telas à documentação: 63 quadros da TUI e 21 saídas do CLI das quatro edições, em `docs/images/`, com dados de exemplo fixos e as cores do terminal.
- Os guias por edição, os capítulos do guia do usuário (e o ebook), o README e as seções `tui`, `doctor` e `user` do mapa de comandos mostram as telas ao lado de cada passo, com texto alternativo em português e inglês.
- `bun run screenshots` regera os prints de forma determinística pelo renderizador de teste do OpenTUI, em SVG e PNG de paleta indexada (3,9 MiB no total). O ebook copia as imagens citadas.
- Um teste confere que cada imagem citada nos Markdown de `docs/` existe e que o manifesto lista exatamente os PNGs da pasta.
- Validação: `bun run validate` com 523 testes aprovados.

## [2.0.0-dev.37] - 2026-12-01

### Alterado

- Acrescenta `docs/comandos.md` (e `docs/en/commands.md`), o mapa de todos os comandos das quatro edições: opções globais, matriz de disponibilidade por edição e, para cada comando e subcomando, sintaxe, argumentos e options com alias, tipo, padrão, obrigatoriedade e edições, exit codes e exemplo.
- Acrescenta os guias por edição em `docs/guias/` (Desktop, Server, Omarchy e Remote) e em `docs/en/guides/`, da instalação pela branch `v2` ao uso diário, com a tabela de comandos de cada edição.
- Completa os manuais embutidos `cli.md` das quatro edições, em português e inglês, com todos os comandos e options registrados. O manual da Remote passa ao formato por comando e marca as opções aceitas pelo parser que não têm efeito na edição.
- Corrige os manuais: `edition set` aceita `remote`, grupos sem subcomando saem com 2, e `user create --ssh-key` e `--confirm-security` passam a constar.
- O teste `docs-cli-reference` falha quando um comando ou option registrado fica sem documentação em alguma edição ou idioma.
- Validação: `bun run validate` com 520 testes aprovados.

## [2.0.0-dev.36] - 2026-12-01

### Alterado

- Acrescenta a gestão de contas Linux no CLI e na TUI das edições Desktop, Server, Omarchy e Remote. `user list` enumera todas as contas, inclusive root e contas de serviço, e `user list NOME` mostra a ficha com UID, GID, grupos, home, shell, regras sudo e estado da senha.
- `user create NOME` cria uma conta comum por padrão. `--sudo` concede sudo e `--nopasswd` concede sudo sem senha. A senha local é obrigatória, digitada de modo oculto ou lida por `--password-stdin`, e uma senha rejeitada pelo Linux desfaz a criação antes de qualquer permissão.
- `user sudo NOME [--nopasswd]` concede ou troca o modo de sudo de uma conta existente, preservando arquivos, senha e grupos. O `auto --user` distingue criação de adoção e remove a regra temporária ao terminar, salvo com `--keep-nopasswd`.
- A TUI ganha o painel de contas com ficha (Enter ou duplo clique), formulário de criação com chave pública opcional, progresso e nova tentativa, em 80×24 a 200×60.
- Atualiza o Bun para 1.4.5 e o OpenTUI para 0.9.9, com ajustes de contraste e de cores da paleta do terminal.
- Acrescenta `docs/teste-gestao-usuarios.md`, roteiro de teste da gestão de contas numa VPS ou num contêiner, com os endereços da branch `v2`.
- Validação: `bun run validate` com 515 testes aprovados e cobertura de 91,51% das linhas e 90,66% das funções.

## [2.0.0-dev.35] - 2026-11-30

### Alterado

- Implementa `remote init` no Debian e Ubuntu, com conta de trabalho, acesso por chave, Git, Zsh, mise, Starship, OpenSSH, Tailscale e diagnóstico da instalação. A execução seguinte confere os pacotes e preserva as credenciais da conta.
- O `doctor` reconhece ferramentas instaladas pelo gerenciador nativo. A edição Remote informa o estado do daemon e do pareamento e oferece login com QR e gerenciamento de rotas privadas do Tailscale Serve.
- A ajuda embutida da Remote documenta a VPS em português e inglês. A árvore da edição mostra os comandos de desenvolvimento remoto.
- Acrescenta o roteiro da primeira instalação e o plano das cinco edições. A matriz da Remote verifica Debian 12, Debian 13 e Ubuntu 24.04 em x64 e ARM64 antes da publicação da pré-release.

## [2.0.0-dev.34] - 2026-11-23

### Alterado

- Corrige as duas verificações do perfil essencial que falhavam no Windows. O `cmd` recebe o comando de conferência literal, sem os escapes de aspas do Bun que quebravam o teste do Chromium do Playwright. O Poppler é conferido por `pdftocairo` e `pdfunite`, que o `pdftotext` do Xpdf trazido pelo Git for Windows não substitui.
- Usa a Desktop quando um comando chega sem edição no Windows e no macOS, no CLI e no MCP. O `install.ps1 ... auto` de uma máquina nova terminava com o código 15.
- Grava o preset padrão do Starship também em sistemas de arquivos sem hard link.
- A GitHub Release só é publicada depois que os testes reais de macOS e Windows passam.
- Documenta no guia, no README e no ebook as ferramentas de ebooks, PDFs e imagens do perfil essencial, os comandos de instalação de cada sistema e a edição padrão no Windows e no macOS.

## [2.0.0-dev.33] - 2026-11-23

### Alterado

- Permite escolher o preset do Starship com `shell apply --preset <nome>` e preservar o arquivo pessoal.
- Ajusta os separadores do Gruvbox Rainbow por edição, recupera os plugins de Zsh por plataforma e carrega o destaque de sintaxe por último.
- Direciona o README e as instruções de contribuição para a v2 e corrige a descrição do shell da edição Omarchy.
- Atualiza o guia em PDF e EPUB e os manuais das três edições. Validação com `bun run validate` e `bun run ebook:verify`.

## [2.0.0-dev.32] - 2026-11-22

### Alterado

- Atualiza a identidade visual do SetupVibe.
- Inclui ferramentas de produção de ebooks e recorte de fotos no perfil essencial de Desktop, Server e Omarchy.
- Configura o MCP do ClickUpfy para a lista SetupVibe v2 em Claude Code, Codex e OpenCode e documenta o registro de trabalho.
- Validações locais: build, suíte de testes, ebook em PDF e EPUB, geração de MOBI e recortes de 1200 × 800 e 1200 × 500.

## [2.0.0-dev.31] - 2026-11-22

### Alterado

- Documenta a atualização das tarefas do ClickUp para pronto após o commit e publicado após o push.

## [2.0.0-dev.30] - 2026-11-21

### Adicionado

- The TUI suggests an edition on first launch and shows the active edition in its header. Press `E` or use `setupvibe edition set <edition>` to change the saved preference.
- Omarchy has its own additive inventory. PHP 8.6.0 is installed by mise in a SetupVibe directory, with build dependencies installed through Omarchy’s package manager.
- Server asks for confirmation before changing UFW, fail2ban and SSH on machines with a graphical session. Scripted runs can pass `--confirm-security` after reviewing the plan.

### Alterado

- One `setupvibe` binary ships Desktop, Server and Omarchy. Use `setupvibe <edition> <command>` or save a default. Edition commands return code 15 when the edition is missing. MCP tools accept an optional `edition` field.
- The Server installer creates a `setupvibe-server` compatibility link. Linux release assets keep the legacy names so existing Server binaries can upgrade.
- The embedded manuals and the user guide cover edition selection and invocation. The portable guide is available as PDF and EPUB.

### Removido

- Support and container coverage for plain Arch Linux. CI validates the Omarchy inventory and additive plan through fixtures.

## [2.0.0-dev.29] - 2026-11-21

### Corrigido

- PHP did not build on macOS: `php-build-deps` missed Homebrew formulas the mise PHP plugin looks for, such as `curl` (macOS ships libcurl without a pkg-config file), `krb5`, `libedit`, `sqlite`, `libiconv`, `gettext`, `jpeg-turbo` and `gd`. The macOS jobs of v2.0.0-dev.28 failed on PHP and Composer for this reason; the release of v2.0.0-dev.28 is published, and Linux was not affected.
- A failed command keeps the line that names the real error in the log and the summary. Build tools such as mise end with a generic footer, and only the last three lines were kept, so the `configure: error` of a PHP build never showed.

## [2.0.0-dev.28] - 2026-11-21

### Alterado

- PHP moves to mise and to PHP 8.6.0, released on November 19, 2026. mise compiles it from the official source with the extensions Laravel needs (mbstring, intl, gd, zip, curl, bcmath, openssl, sodium, pdo_mysql, pdo_pgsql, SQLite and XML) and the FPM, on Debian, Ubuntu, Mint, Zorin, WSL, Omarchy and macOS. The version is pinned with `exact` like the other runtimes, and `inventory:bump` now follows it.
- New item `php-build-deps` with the libraries the PHP build needs, installed before PHP: APT packages on the Debian family, pacman packages on Omarchy and Homebrew formulas on macOS.
- The first PHP install compiles from source and takes several minutes; package installs took seconds.
- `~/.config/mise/mise.lock` lists only the platform of the machine (`mise lock --global --platform linux-x64`, for example) and is rebuilt on each run. With seven platforms, every later `mise use`, `mise install` or `mise lock` resolved each tool for all of them and failed on PHP, which has no Windows build. Lockfiles written by older versions are repaired on the next run, and the mise installs run with `MISE_LOCKFILE=false` so an old lockfile does not stop them first.

### Removido

- The Sury repository (Debian) and the Ondřej PPA (Ubuntu, Mint, Zorin and WSL), used only by PHP, with their keys.
- The optional PHP packages `imagick`, `redis`, `mongodb`, `yaml` and `xdebug` on Ubuntu; install them with `pecl` when a project needs them.

### Corrigido

- PHP failed on Debian 13: the Sury CDN answers 404 when APT 3 asks for the PHP 8.5 packages with `+` encoded as `%2b`. This also blocked the CI of v2.0.0-dev.27, which therefore has no GitHub Release; its fixes ship in this version.
- Installers that run with an interpreter installed by mise in the same run (Composer with `php`) find it: the interpreter is resolved with `~/.local/bin` and the mise shims first in `PATH`.

## [2.0.0-dev.27] - 2026-11-21

### Corrigido

- Portainer from SetupVibe 1 counted as installed. The check ran `docker inspect portainer`, which also passed for the SetupVibe 1 container, so SetupVibe 2 wrote no stack, kept the old image and port, and the `portainer-*` aliases pointed at a missing file. The check now requires the pinned image and the SetupVibe 2 Compose project. Before starting its stack, SetupVibe 2 stops and removes a `portainer` container from another project and copies `~/.setupvibe/portainer_data` into the new data folder while that folder is empty, so the Portainer user and settings carry over. The old data folder is kept.
- The SetupVibe 1 migration emptied `~/.zshrc` and `~/.tmux.conf` and wrote the new block in a later step, so a stop between the two left an empty shell file. The migration now writes the SetupVibe 2 block in place of the old file through a temporary file and a rename.

### Segurança

- Ruby updated to 3.4.13 in the Desktop inventory. Ruby 3.4.0 to 3.4.12 carry CVE-2026-132825 (Ruby2Shell), a heap overflow in string case conversion that can lead to remote code execution, plus six other regexp and case-conversion memory flaws fixed in the same release. Ruby is not in the `essencial` profile, so it reached machines that installed the whole inventory or ran `install ruby` or `install rails`.
- Lines moved from a SetupVibe 1 `~/.zshrc` or `~/.tmux.conf` go to the `.local` file with mode 0600, because they can hold tokens. They were written with mode 0644.

## [2.0.0-dev.26] - 2026-11-14

### Corrigido

- Revisada a redação do guia do usuário em `docs/user/`, com explicações mais precisas e correções de linguagem.
- Atualizados os formatos portáteis da documentação a partir das fontes revisadas.

## [2.0.0-dev.25] - 2026-11-13

### Adicionado

- TUI light theme: `T` or the moon and sun switch in the header toggle between the dark (`night`) and light (`day`) palettes, saved in `tui.theme`.
- Inventory status filter (`s`: all, to install, installed, with problems) and mark all (`a`).
- Live progress of Install and Remove in the Inventory details panel, read from the run log: bar, finished and total steps, elapsed time, the last steps and the error of each failure.
- The help (`?`) lists the keys of the open module first, including the ones that do not fit the bottom bar.
- Home cards: Logs shows one mark per recent run (green without failures, red with any); About shows whether a newer version exists and how many items are outdated; `u` re-reads the state.
- MCP tools `report`, `init` and `migrate` (dry run by default; a real migrate needs `confirm: true`), `logs`, `tailscale` and `machine`; resources `setupvibe://inventory` and `setupvibe://selection`. The `doctor` tool now runs `setupvibe doctor`; `health` keeps only the SetupVibe findings.
- User guide in `docs/user/` (Portuguese, in chapters from the first run to servers, MCP, Windows and migration) and its ebook, `ebook/SetupVibe-Guia-v2.0.0-dev.25.pdf` and `.epub`, built by `bun run ebook` and checked by `bun run ebook:verify`; the appendices are generated from the CLI, configuration, exit codes and MCP references.
- MCP `install` takes `external` (a mise tool, `tool@version` included) and `remove` takes `force` and `external`.
- Embedded topics `troubleshooting` and `migration`; `--skill` accepts the same topics as `docs` and MCP, `inventory` included.
- Documentation: the CLI manual documents every command and subcommand of both editions (options, output, effects, permissions, exit codes and five examples each); configuration, exit codes and TUI references rewritten; new troubleshooting and migration guides; tests fail when a command, setting or exit code has no documentation.
- Tests: every TUI screen at four sizes, in both languages and palettes, with layout, text key and contrast rules; timers stop when the TUI closes; Nerd Font glyph check; a smoke test of the compiled binary in a real terminal in CI; a weekly workflow installs the whole inventory on macOS and Windows. Coverage minimum raised to 90% of lines and 87% of functions.

### Alterado

- The Home redraws only the Machine card every two seconds; the rest is read when the Home opens, after an action or with `u`. Before, it re-read everything and ran `sudo -n true` every two seconds.
- The Home Doctor card counts the same findings as the Doctor module, which also feed the MCP `health` tool.
- Doctor findings, the Tailscale state and the About texts follow the TUI language; commands stay as they are.
- `--help` examples show real use (`auto --profile essencial --dry-run`, `install docker node`, `doctor --fix`, `migrate --dry-run`); the `tui` command describes the Home and its seven modules.
- Secondary text of both palettes is darker or lighter for contrast.
- `bun run validate` with 404 tests, coverage 90.36% of lines and 88.09% of functions, the TUI smoke test of both binaries, `ebook:verify` and markdownlint on 59 files.

### Corrigido

- `auto --config` accepts the file written by `config export` (`profile: "none"`).
- `wsl` is a valid system in `config.json`, so WSL no longer warns at every start.
- `doctor --fix` converts SetupVibe 1 shell files before writing the new block, like `auto` and `shell apply`.
- `doctor` says the mode of `~/.setupvibe` when it is not 0700 and that `doctor --fix` sets it.
- `config` and `credentials` help show `~/.setupvibe/` in the server edition too; the newer-state message names the running binary.
- `install` and `remove` declare `NOT_FOUND` (6); `upgrade` declares `UNSUPPORTED_SYSTEM` (11).
- Text without a color took the terminal default, unreadable on the light palette (Tailscale, Machine and Home cards).
- Home cards no longer draw past their border; long Doctor findings show their head only; the About credits keep the role on its own line.

## [2.0.0-dev.24] - 2026-11-12

### Alterado

- Inventory tool list redesigned: a check box instead of the circle marker, the status as quiet colored text on the right (only outdated and failed keep a filled tag), a left edge in the status color for installed, outdated and failed, and two-line blocks without the empty row between them, on alternating bands, so a whole category usually fits. The version sits under the status, aligned to it.
- The selection of the active list (tools and categories) is a soft accent tint with an accent left edge, replacing the full blue bar.
- A line above the tools shows the counts of the category and how many items are marked.
- `bun run validate` with 373 tests; the list checked as PNG images at 130 × 40 and 100 × 24.

### Corrigido

- On short terminals a long path in the details (another copy) no longer wraps into the counts line.

## [2.0.0-dev.23] - 2026-11-12

### Alterado

- Header band at the top of every screen: the `▲ SetupVibe` badge (a click goes to the Home), the version, where you are with the module icon, the detected system, the `PT · EN` switch and a clock refreshed every 15 seconds. The separator rule below it is gone.
- Nerd Font icons across the TUI: modules, Home cards, Inventory categories, panel titles, Doctor groups, User checklist groups and states. `tui.icons` (default `true`) or `SETUPVIBE_ICONS=0` switch to plain symbols every font has.
- The bottom bar shows the module keys, a `│` and the global keys; when the width is short the last ones drop out, but `?` and `q` always stay.
- Home cards wrap long text by word instead of cutting it; the Machine card puts load and network on separate lines. The Doctor summary shows only the counts, since the system is in the header. Tailscale column headers are all uppercase and each served address shows its target on the line below.
- `bun run validate` with 373 tests, including the icon maps (every plain symbol has a Nerd Font glyph) and the bottom bar width rule; every screen checked as a PNG image.

### Corrigido

- On short terminals the Inventory **Install** and **Remove** buttons no longer overlap the counts line: they move under the description.
- Quiet status labels (from init, system, unavailable) stay readable on the selected item bar.

## [2.0.0-dev.22] - 2026-11-12

### Alterado

- Machine module, live every second: total CPU with a 60-second history, load, temperature when there is a sensor and one bar per core; RAM and swap with history; network per interface in bytes per second; disk reads and writes per second; the processes using the most CPU. Readings come from `/proc` and `ps` through a sampler that keeps the previous counters.
- Home cards refresh on their own while the Home is shown: Machine every 2 seconds (CPU, RAM, disk, load, network and CPU history), Tailscale every 15 seconds.
- One progress bar for the whole TUI: a thin solid track with the done part in the state color, replacing the dotted bars. Inventory tools show the status as a colored pill and the version on the right; the second line keeps only the description; the duplicated legend is gone.
- `bun run validate` with 368 tests (live readings and parsers included); the screens checked as PNG images with their real colors.

## [2.0.0-dev.21] - 2026-11-12

### Alterado

- Inventory panels have keys: `c` selects the categories, `f` the tools and `Tab` switches; `j`/`k` move in the active panel, whose border takes the accent color and whose title shows the key.
- Tools are two-line blocks with an empty row between them: marker, status and the name in bold with the status on the right; below, the description and the pinned and installed versions. Categories show the name in bold, the count and a progress bar. The selection of the active panel is a full accent bar; in the other panel it stays subtle.
- `bun run validate` with 366 tests, the panel keys included.

## [2.0.0-dev.20] - 2026-11-12

### Adicionado

- Tailscale module: this machine (state, name, DNS, IPs, tailnet, MagicDNS, version, key expiry, exit node, tags, routes, capabilities), services published with serve and Funnel, health warnings, a network check on `n` (UDP, IPv4/IPv6, UPnP, NAT-PMP, PCP, hard NAT, captive portal, latency per named relay), the tailnet machines with direct or relayed connection and last contact, and the details of the chosen one. Read from the local client only.
- Machine module: system, kernel, virtualization, uptime, user, shell, time zone and locale; live CPU, load, memory and swap; disks; network interfaces with container bridges counted apart.

### Alterado

- The TUI has no tabs: it opens on a Home bento grid with one card per module (Inventory, User, Doctor, Logs, Tailscale, Machine, About), each summing up its module, plus the next step above them. Arrows or h/j/k/l move, Enter, a click or the number opens a module full screen; inside it, a header with a **← Back** button, the module name and what it shows, and `SetupVibe › module` in the top bar. Esc or Backspace go back.
- `bun run validate` with 365 tests and `bun run coverage` above the minimum; TUI frames checked on this machine with its real Tailscale (16 machines, 8 published services, netcheck through São Paulo at 25 ms).

### Corrigido

- The open module stops its timers when the TUI closes or rebuilds for a language switch.
- A module without a subtitle text no longer breaks the interface text lookup.

## [2.0.0-dev.19] - 2026-11-12

### Alterado

- Aliases never hide your setup or a real program: each one goes through `_sv_alias`, which skips the alias when an alias, a shell function or an installed command already answers to that name (`df` wraps its own command on purpose). Before, only existing aliases were checked, so `cc` hid the C compiler and `gs` hid Ghostscript.
- Renamed aliases: `cc` → `cco` (Claude Code without prompts), `gs` → `gstat`, `ci` → `cin`, `ts` → `tsv`, `dc` → `dco`, `gofmt` → `gofmtw` (it replaced what the real `gofmt` does).
- New agent aliases `cxo` (`codex --yolo`) and `oco` (`opencode --auto`); `cx` and `oc` stay.
- `doctor` lists the aliases skipped because an installed command has the same name; `pn` and `pnx` are skipped quietly when pnpm ships them.
- `bun run validate` with 355 tests, the aliases checked in real bash and zsh (your alias kept, a same-named command wins, `df` wraps, the helper removed).

### Corrigido

- `setupvibe config set shell.agentAliases false` works: the key exists in settings.json and every command reads it (the older `config.json` value still turns the aliases off). Before, the documented command wrote a key nothing read.

## [2.0.0-dev.18] - 2026-11-12

### Adicionado

- Unit test coverage from 81.7% to 89.8% of lines and from 75.5% to 87.5% of functions: commands run in-process with a simulated context (system, list, doctor, install, remove, update, check, auto, init, security, shell, user, self uninstall, config, report, ssh, migrate, about, credentials, mcp install), the MCP tool handlers with a replaceable CLI runner, plan execution with a simulated runner, the init prompts and the coverage report reader.
- `bun run coverage` (`scripts/coverage-check.ts`) and a CI step that fails when the whole suite falls below 88% of lines or 85% of functions. The built-in Bun threshold applies per file, so the script checks the total.

### Alterado

- `bun run validate` with 350 tests and `bun run coverage` above the minimum.

### Corrigido

- SetupVibe respects a changed `HOME` (USERPROFILE on Windows): Bun caches `os.homedir()`, which ignored `sudo -H`, CI and test homes.
- The Git identity of `init` runs `git config` with the current environment; `Bun.spawnSync` without `env` used the environment the process started with.

## [2.0.0-dev.17] - 2026-11-12

### Alterado

- The SetupVibe 1 files moved to `legacy/` on the `v2` branch: `desktop.sh`, `desktop.ps1`, `server.sh`, `omarchy.sh`, `conf/`, `bin/`, `utils/`, `docs/` and `WINDOWS.md`, with `legacy/README.md` describing the launch steps. Each installer prints a notice about SetupVibe 2 and `setupvibe migrate`. `main` and the public addresses still serve SetupVibe 1; the scripts download their files from their own `v0.41.x` tags, so nothing breaks.
- Relative links in the root README, CONTRIBUTING and the legacy docs point at the new places (34 links).
- `bun run validate` with 315 tests; `bash -n` on the three shell installers and the PowerShell parser on `desktop.ps1` with 0 errors.

## [2.0.0-dev.16] - 2026-11-12

### Adicionado

- Windows health (spec section 14.6): `doctor` and `init` run the quick `DISM /Online /Cleanup-Image /CheckHealth` and report a healthy, repairable or broken component store; `doctor --repair-windows` runs `DISM /RestoreHealth` and then `sfc /scannow` in an elevated PowerShell. SetupVibe 1 ran them around every install; SetupVibe 2 keeps the check quick and the repair explicit.

### Alterado

- `bun run validate` with 315 tests; the Windows CI job runs the real check on Windows Server 2025.

## [2.0.0-dev.15] - 2026-11-12

### Adicionado

- Mouse in the TUI (`tui.mouse`, on by default): click tabs, categories, items and the `◻` marker; **Install** and **Remove** buttons with the same plan-then-run flow as the keys; **Apply safe fixes** on the Doctor tab; click a run on Logs; click the next step on Home to open its tab; every key in the bottom bar is a button; the wheel scrolls the lists; a click outside closes the help.
- Language switch in the TUI: Portuguese by default, `L` or the `PT · EN` switch in the header changes it, saved in `tui.language`; `SETUPVIBE_LANG` pins it.
- SetupVibe 1 compatibility: `system`, `doctor` and the Home tab detect SetupVibe 1 (zshrc, tmux.conf, Omarchy block, ssh_copy_id, Portainer, Windows state); `migrate` converts its files keeping the personal lines in the `.local` files, replaces the Omarchy block, keeps `ssh_copy_id` as a shortcut to `ssh copy-id` and removes the duplicates the person confirms (`--remove-legacy` without a terminal). `auto`, `install` and `shell apply` convert the old `.zshrc` and `.tmux.conf` before writing the new blocks.
- `install-server.sh`: one-line installer with the server edition chosen, for the SetupVibe 1 server address at the launch.

### Alterado

- `bun run validate` with 310 tests, mouse and language tests included (clicks on tabs, the PT · EN switch, categories, the marker, a status bar key and outside the help).
- Debian 13 desktop container on a SetupVibe 1 footprint: `auto` converted the old `.zshrc` keeping the personal alias (it still works in zsh), `doctor` and `system` reported SetupVibe 1, `migrate --remove-legacy go` removed `~/.local/go` and kept `ssh_copy_id` as the shortcut; second run with 0 failures and every other phase green.
- `migrate --dry-run` on a real SetupVibe 1 machine: 26 personal lines listed for `~/.zshrc.local`, secrets masked, an older 0.41.x `.tmux.conf` recognized.

### Corrigido

- The release job creates the GitHub pre-release from the CHANGELOG entry when it does not exist; dev.14 needed a manual release.
- Secrets in the lines that `migrate` moves are masked in the plan.
- `doctor --fix` checks the runtime again after fixing, and `init`, `auto` and `migrate` set `~/.setupvibe` to mode 700 when it already exists (SetupVibe 1 created it with 755); before, `doctor --fix` exited with 3 on those machines.

## [2.0.0-dev.14] - 2026-11-12

### Adicionado

- Start-up checks on every command: refusal to run as root outside `user`, `auto --user`, `security` and read-only commands (exit 12); the TUI exits with 11 on an unsupported system; config.json, selection.json and external.json are checked against their schemas; a newer release of the configured channel is announced on stderr.
- JSON Schemas of the state files in `shared/schemas/`, generated from `shared/state/schemas.ts` (`bun run state:schemas`). config.json accepts `network.caFile` and `network.cacheDir` as defaults for `--ca-file` and `--cache-dir`.
- `security remove`: the module records the previous state in `~/.setupvibe/state/security.json` and the command undoes only what SetupVibe changed.
- `setupvibe-server swarm token [worker|manager]` with `--rotate`.
- `auto --tailscale-ssh`. Desktops reachable from outside get `"ip": "127.0.0.1"` in the Docker `daemon.json`.
- Status `other` in `list` and the TUI for tools found outside the mise folders; `install` warns about them and `doctor` names the path.
- `doctor` reports the variant, both editions installed and containers publishing ports on every interface (remote variants).
- TUI redesign: a Home tab first (machine, state, items with a progress bar, last run, next step and keys); numbered tabs; interface text in Portuguese or English from `SETUPVIBE_LANG` or `LANG`; the Inventory with category counts, item columns (status, pinned and installed version), a symbol legend, a details panel beside the facts, the plan before install or remove (press the key again to run) and a status summary; the User checklist grouped with the agent aliases warning; the Doctor with the same findings as the CLI, grouped, with `f` for the safe fixes; Logs with readable run names; system and variant in the header and on About; spacing between panels, wrapped text aligned with its line and a layout that adapts to small terminals.
- Commands that need sudo check it once before the plan: in a terminal `sudo -v` asks for the password; without a terminal they stop with SUDO_PASSWORD (13) instead of failing step by step.
- `init` asks for the Git identity once and adopts items that already pass their check; `user create` asks for the name when it is missing.
- `--verbose` streams every command; each command has a 30-minute limit; APT waits up to 10 minutes for the dpkg lock.
- WSL: Docker Desktop integration and services are skipped when systemd is off; aliases never replace ones the user already has; the shell blocks load the completion.
- PowerShell completion, checked in the Windows CI job.
- Windows restart: pending restarts are read from the registry and `--reboot` resumes through a self-deleting logon task.
- `upgrade` checks the Sigstore signature of `SHA256SUMS` when cosign is installed.
- `docs inventory` (and `--skill`) generated from the embedded inventory.
- `inventory:bump` also updates release archives and their checksums.
- Agent skills `setupvibe` and `setupvibe-server` for operating the binaries, a `setupvibe-v2-dev` skill for development and a bug form that asks for `setupvibe report`.

### Alterado

- `bun run validate` with 294 tests.
- Container tests: Debian 13 desktop (two runs with 0 failures, inventory commands, shell, MCP, ssh copy-id, self uninstall) and Ubuntu 24.04 server from root (security record, `security remove` stopping with 13 without sudo and undoing the module with it, `security apply` again, `swarm token`).
- PowerShell completion checked in a real PowerShell 7 container; the release signature of v2.0.0-dev.13 verified by `upgrade` with cosign, and a tampered file refused.
- TUI frames captured at 120×36 and 90×28 in both languages; the compiled binary opened in a pseudo-terminal.

### Corrigido

- The PowerShell completion read `"$state:$token"` as a scoped variable; option values are now offered only after their option.

## [2.0.0-dev.13] - 2026-11-12

### Adicionado

- Corporate networks: proxy variables reach every command, including those run through sudo, which used to drop them; `--ca-file` adds a CA bundle for Node, Bun, curl, Git and Python tools.
- `--cache-dir` shares mise, npm, uv, Homebrew and SetupVibe downloads across runs and machines; pinned downloads already in the cache install offline.
- `auto` writes `~/.config/mise/mise.lock` with the tools' checksums, merges log rotation into Docker's `daemon.json` (with `live-restore` on the desktop only, since dockerd refuses it in Swarm mode), and accepts `--encrypted-network` and `--pm2-autostart`.
- Embedded documentation in English and Portuguese, chosen by `SETUPVIBE_LANG`, then `LANG`; `docs --lang` picks one.
- `inventory:bump` (newer versions, `--write`, `--pr`), `inventory:health` (keys, archives and installers) and a daily health workflow.
- A CycloneDX SBOM and a keyless Sigstore signature of `SHA256SUMS` in each release built by CI; `install.sh` checks the signature when cosign is installed.
- Mint 22 in the container matrix. Provisioning examples for cloud-init, Ansible, Dockerfile, GitHub Actions and Vagrant.

### Alterado

- `bun run validate` with 265 tests.
- Container tests on Debian 13 and Mint 22 (desktop, `mise.lock` checked) and Ubuntu 24.04 (server from root, `daemon.json` with log rotation and without `live-restore`).
- `inventory:health` against the real sources: every key fingerprint, archive checksum and installer URL matched.

## [2.0.0-dev.12] - 2026-11-12

### Alterado

- CI uses `actions/checkout@v7`, which runs on Node 24. GitHub had flagged `actions/checkout@v4` because Node 20 is deprecated on its runners.
- CI of `v2.0.0-dev.11`: the `v2` branch, the tag (with the release job publishing the binaries) and the macOS arm64 workflow passed, the real `auto` and `check` on Windows included.
- `bun run validate` with 252 tests.

## [2.0.0-dev.11] - 2026-11-12

### Alterado

- CI of `v2.0.0-dev.10`: the `v2` branch run passed every job; the tag run published the release binaries through the release job, and its Windows job hit the Neovim failure fixed here.
- `bun run validate` with 252 tests.

### Corrigido

- Neovim installs from its release binary (`aqua:neovim/neovim`, same pinned 0.12.6). The registry default was a vfox plugin fetched at install time, which failed on the Windows runner of the `v2.0.0-dev.10` tag.
- CI passes the GitHub token to the real `auto` runs, so mise does not hit the anonymous GitHub API limit.

## [2.0.0-dev.10] - 2026-11-12

### Alterado

- CI of `v2.0.0-dev.9` on the `v2` branch: every job passed, the real `auto` and `check` on Windows included; the macOS arm64 workflow passed too.
- `bun run validate` with 252 tests.

### Corrigido

- The `skill` command test uses a fake skills CLI in the user's `~/.local/bin` instead of the npx fallback, which downloaded the package and timed out on the CI of the `v2.0.0-dev.9` tag.

## [2.0.0-dev.9] - 2026-11-12

### Alterado

- CI of `v2.0.0-dev.8`: macOS arm64 ran the real `auto` and `check` and passed; on Windows every step passed and the only failed check was the Codex version fixed here.
- `bun run validate` with 252 tests.

### Corrigido

- Codex installs through mise on Windows too (`npm:@openai/codex`, pinned). The official Windows installer always took the latest release, so the check found 0.167.2 where the inventory pins 0.167.1.

## [2.0.0-dev.8] - 2026-11-12

### Alterado

- CI of `v2.0.0-dev.7` on Windows: every install step passed, Claude Code included; one check failed without saying which, which this version shows and addresses.
- `bun run validate` with 252 tests.

### Corrigido

- Checks on Windows also read the user and machine PATH from the registry, where installers such as Codex's add their folder; the running process does not see it until a new session.
- `auto` prints failed checks in the terminal, not only in the run log.

## [2.0.0-dev.7] - 2026-11-12

### Alterado

- First real `auto` on Windows (CI of `v2.0.0-dev.6`): mise, Node, Python, uv, pnpm, the terminal tools, gh, Codex, OpenCode and the skills CLI installed; the two failures above are fixed here.
- `bun run validate` with 252 tests.

### Corrigido

- Windows installers (Claude Code, Codex, Antigravity) run from a downloaded `.ps1` with `-File`, through `pwsh` when it exists. Inline `irm | iex` lost its quoting, and Windows PowerShell started from pwsh inherited pwsh's `PSModulePath` and could not find `Get-FileHash`; that variable is now removed for the installer.
- Single-package WinGet items are skipped when their own check passes. Git installed outside WinGet, as on GitHub runners, is not in `winget list`, and `winget install` then failed with code 43.

## [2.0.0-dev.6] - 2026-11-12

### Adicionado

- Environment configuration: a managed block in `~/.zshrc` (or `~/.bashrc` on Omarchy) and `~/.tmux.conf`, a backup before the first change, aliases in `~/.setupvibe/shell/` with the agent aliases optional, the Starship preset, the tmux settings and ZSH as the login shell. `auto` applies it; `shell apply` and `shell remove` run it on demand.
- `doctor --fix` with SetupVibe findings and SetupVibe 1 leftovers; `config export` and `config import`; `upgrade` with SHA256SUMS; `report`; `self uninstall`, which keeps backups and Portainer data; `ssh copy-id`; `skill` as the Vercel skills CLI wrapper.
- Windows: mise from the release `.exe` in `~/.local/bin`, checks through `cmd`, and the WSL 2 base. CI runs the real `auto` on Windows.
- A separate macOS arm64 workflow: GitHub reported "The job was not acquired by Runner of type hosted even after multiple attempts" for arm64 runners, a capacity limit, so it runs on tags and on demand.

### Alterado

- The embedded documentation command is now `docs`; `--skill` stays.
- The `openssh-server` check uses the service state, and SetupVibe enables the service after installing it.
- `bun run validate` with 249 tests.
- Container tests on Debian 13 and Arch: `auto`, second run, inventory commands, the shell block loaded by a real ZSH, tmux settings, ZSH as login shell, `mcp install`, `doctor --fix`, `report`, `config export` and `import`, `ssh copy-id` with a password and a key login, and `self uninstall` keeping the user's own lines.

### Corrigido

- The user name comes from `id -un`. Bun reported "unknown" under `docker exec --user`, so `chsh` targeted a user that did not exist.

## [2.0.0-dev.5] - 2026-11-12

### Alterado

- `bun run validate` with 217 tests.

### Corrigido

- Network commands retry with a growing wait (2, 4 and 8 seconds): Git clones and fetches, `mise use`, APT, pacman and Homebrew installs, and verified downloads. The first real `auto` on macOS (CI of `v2.0.0-dev.4`) lost TPM and three tmux plugins to a momentary DNS failure; every other item, PHP and Composer through Homebrew included, installed and passed its check.

## [2.0.0-dev.4] - 2026-11-12

### Adicionado

- `list`, `install`, `remove` and `update`. `install` is idempotent (`--force` reinstalls) and `install --external` pins a mise tool outside the inventory in `external.json`. `remove` covers what SetupVibe installs in the user's space, removes system packages only with `--include-native`, refuses items other selected items require unless `--force`, and asks for confirmation or `--yes`.
- TUI screens: Inventory (categories, items with status and pinned version, details; mark with space, install with `i`, remove with `r`), User (working user and the permissions checklist), Doctor and Logs. The TUI opens on Inventory.
- MCP tools `system`, `list`, `check`, `install`, `remove`, `update` and `health`. Changes default to dry runs and a real removal needs `confirm: true`.
- `mcp install` registers the server in Claude Code, Codex and OpenCode. It finds the agents in `~/.local/bin` and the mise shims too, so it works before the shell loads the new PATH; the first container run had skipped Claude Code for that reason.

### Alterado

- CI runs the real macOS `auto` on `macos-15-intel`; Apple Silicon jobs were cancelled before getting a runner.
- `bun run validate` with 214 tests.
- Container test on Debian 13: `auto`, second run, `install go`, `check go`, `update`, `install --external hyperfine`, `remove --external hyperfine`, `remove go`, `mcp install` twice and `claude mcp get setupvibe`.

## [2.0.0-dev.3] - 2026-11-12

### Alterado

- GitHub Actions run of `v2.0.0-dev.2`: unit tests and the six container jobs passed (Debian 12 and 13, Ubuntu 24.04 and Arch on desktop; Ubuntu 24.04 and Debian 12 on server through the root flow).

### Corrigido

- CI runs the Windows job on `windows-2025` (build 26100). The `windows-2022` runner is build 20348, below the supported minimum 22621, so `setupvibe system` rightly refused it.
- CI runs the macOS jobs on `macos-15` and `macos-15-intel`; the `macos-13` label no longer gets a runner.

## [2.0.0-dev.2] - 2026-11-12

Pre-release of SetupVibe 2 on the `v2` branch, rebuilt from the approved specification. It replaces the earlier `v2.0.0-dev.1` attempt, whose branch was removed. The SetupVibe 1 scripts on `main` are not affected.

### Adicionado

- Two Bun binaries on the Termfy core, `setupvibe` (desktop: macOS, Ubuntu, Debian, Mint, Zorin, Arch, Omarchy, Windows and WSL) and `setupvibe-server` (Ubuntu and Debian), each with TUI, CLI and MCP in the same executable. Both keep their state in `~/.setupvibe/`.
- The inventory: `desktop/inventory.json` (74 items) and `server/inventory.json` (35 items) with pinned versions, per-system install methods, GUI, service and port flags, and the `essencial` and `remoto` profiles, validated by a JSON Schema and tests.
- System detection with WSL, headless and public IP flags, and the `system` command.
- `init`: requirement checks and the prerequisites (build dependencies and mise, verified against the release checksums).
- `auto`: unattended installation for headless machines and automation. As root, `--user` creates the working user and auto continues as it. Answers come from options, `SETUPVIBE_*` variables or `--config`. NDJSON events, `last-run.json`, a run lock, and restart handling with `--reboot`.
- `check`, `user create`, `user nopasswd` and `security apply` (UFW, fail2ban, automatic updates, key-only SSH validated by `sshd -t`, time sync). Every command that changes the machine accepts `--dry-run`.
- One-line installers `install.sh` and `install.ps1` that read `version.json` on the `v2` branch and verify the release binary with `SHA256SUMS`.
- CI: unit tests, `auto` in systemd containers run twice for idempotency, macOS and Windows runners, and release assets on `v2.*` tags.

### Alterado

- `bun run validate`: typecheck, the whole test suite and both builds.
- `bun run scripts/container-test.ts --system debian:13`: real `auto` run, second run and `check` in a systemd container.

## [0.41.20] - 2026-11-12

### Adicionado

- `~/.tmux.conf.local` for personal tmux settings, in the Desktop and Server editions. SetupVibe creates it empty, loads it from `~/.tmux.conf` before TPM so plugin options set there take effect, and never overwrites it (#54).
- The tmux plugins are installed during setup instead of waiting for `prefix + I`, in the Desktop and Server editions. TPM runs on a private tmux server, so running sessions are not touched (#30).

### Corrigido

- Clones managed by SetupVibe (rbenv, ruby-build, TPM and the Oh My Zsh plugins) follow upstream even when upstream rewrites a file that differs locally. A plain `git pull` aborted there and left Ruby and TPM outdated. The local state is kept in `git stash` before the clone is reset (#36).
- The Desktop Network step reports that `cargo` is missing because the Rust install in step 5 did not finish, instead of failing with `cargo: command not found` (#59).
- The Desktop Network step looks for the `trip` command installed by the `trippy` crate, so reruns no longer try to install it again.

## [0.41.19] - 2026-11-12

### Corrigido

- The Ansible PPA is added with `add-apt-repository -y` followed by an explicit package index refresh, in the Desktop and Server editions. Linux Mint ships its own `add-apt-repository`, which has no `--update` option, so the DevOps step failed there (#31, #37). When Launchpad does not answer, Ansible is installed from the Ubuntu archive instead of failing the step.
- The Desktop edition validates the `ctop` and Starship binaries that are really installed. When either one already existed outside `~/.local/bin`, the download was skipped and the step then ran the missing `~/.local/bin` path, failing the Network and Shell steps (#32, #45).
- The Desktop edition keeps an existing container named `portainer` that was not created by SetupVibe, prints how to switch to the SetupVibe stack, and no longer fails the DevOps step with a Docker name conflict (#33).

## [0.41.18] - 2026-11-11

### Adicionado

- Aliases `cx` (`codex --yolo`) and `oc` (`opencode --auto`) in the Desktop (Linux and macOS) and Server shell profiles, next to `cc`, so the three AI CLIs installed by SetupVibe start without confirmations. Documented in `docs/*/ALIAS.md` and in the alias tables of the Desktop and Server guides, in the four languages.

## [0.41.17] - 2026-11-10

### Alterado

- PM2 starts the installed `agentlytics` binary instead of `npx agentlytics`, which resolved the package again on every restart without a pinned version. The ecosystem file looks in `~/.npm-global/bin` first, because the sudo `secure_path` drops it from the PATH that PM2 sees.
- Cronboard is installed from PyPI instead of the HEAD of its Git repository, and the Rust network tools are installed with `cargo install --locked`.
- Updated Nerd Fonts to 3.5.1, with the SHA-256 of each archive pinned.

### Corrigido

- Fixed the Linux cleanup step deleting every `*.zip` and `*.tar.gz` file in `/tmp` as root, including other users' files. Go and Nerd Fonts now download into a private directory under `~/.setupvibe/tmp`, and the cleanup removes only that directory.

### Segurança

- APT repository keys are checked against pinned primary fingerprints before they are installed, in the Desktop (Charm, Sury, NodeSource, Docker, GitHub CLI) and Server (NodeSource, Docker, GitHub CLI) editions. GitHub CLI and Docker publish their fingerprints; the Charm, Sury and NodeSource ones were read from their HTTPS key URLs on 2026-11-10. A rotated or substituted key now fails the step instead of being trusted. The Desktop GitHub CLI key no longer comes from an unchecked `wget | tee`, which could also write an empty keyring.
- Herdr is checked against the SHA-256 that `herdr.dev/latest.json` publishes for each platform, in the Desktop and Server editions.
- The Linux Composer installer is checked against the SHA-384 published at `composer.github.io/installer.sig` before it runs, as the official instructions require.
- Downloads into the user's home are written by the user, not by root, in the Desktop and Server editions, so a symlink the user swaps in cannot redirect a root write. The Server edition also creates `~/.setupvibe` and `~/.local/bin` as the user instead of with a root `install -d`, which would change the owner of a symlink target. The root `chown` that followed the downloads of `.zshrc`, `.tmux.conf` and `ecosystem.config.js` is gone: without `-h` it followed a symlink the user could put in place of the file.
- Root downloads its own `/root/.tmux.conf` instead of copying the user's file.
- The Unix editions download their `conf/` and `bin/` files, and the Windows edition its utilities, from the release tag of the running version instead of `main` or the stale `windows` branch, so every file matches the installer that is running.

## [0.41.16] - 2026-11-10

### Adicionado

- Installed [Hermes Agent](https://github.com/NousResearch/hermes-agent) on the Unix Desktop and Omarchy editions with the official Nous Research installer and `--skip-setup`. SetupVibe does not run `hermes setup` or `hermes gateway install`: provider, model, keys and gateway stay with the user. An existing `hermes` is only validated, and updates belong to `hermes update`. The Desktop edition installs `libatomic1` first, because the Node.js runtime Hermes stages needs it and the installer only tries a non-interactive `sudo`.

### Alterado

- The published install commands, the `setupvibe` aliases and the agent skills now use `curl --proto '=https' --tlsv1.2 -fsSL https://…`. The previous `curl -sSL desktop.setupvibe.dev` started over plain HTTP, and the redirect to HTTPS carries no HSTS, so anyone on the network path could replace the script that runs with `sudo`.
- Updated Go to 1.26.11 (security fixes in 1.26.6, 1.26.9, 1.26.10 and 1.26.11) with the checksums published on go.dev, and Ruby to 3.4.12 (Onigmo and `resolv` security fixes). On macOS, `ruby-build` is upgraded so it knows the new Ruby.
- The Server edition installs zoxide from the distribution archive instead of running the upstream `install.sh` from an unpinned branch, which ran as root on the usual VPS run.
- The Windows edition no longer installs Wget. The newest `JernejSimoncic.Wget` in WinGet is 1.21.4, which the vendor flags for loading `wgetrc` from a user-writable path and which is affected by CVE-2024-38428; installs and uninstalls now remove it, and the installer keeps using the System32 `curl.exe`.
- The elevated Windows session downloads `desktop.ps1` from the release tag of the same version on GitHub instead of the public install alias, so the administrator session runs the code the user started.

### Corrigido

- Fixed a local privilege escalation when the Desktop or Server edition runs as root for another user: `/root/.tmux/plugins/tpm` was a symlink into that user's home, so the user could change code that root's tmux runs. Root now gets its own TPM clone.
- Fixed the Desktop APT conflict handling from v0.41.15 deleting `.sources` files that belong to the user or to another manager, such as the `docker.sources` written by Docker's own guide. It now removes only the SetupVibe `.list` copy, and commented lines and `.save` files no longer count as a configured repository.
- Fixed the macOS Ruby step recompiling an installed Ruby and failing about half of the time: `grep -q` closed the pipe early, `rbenv` died with `SIGPIPE` and `pipefail` reported the version as missing ([#52](https://github.com/promovaweb/setupvibe/issues/52)).
- Fixed the Windows OpenSSH and Node.js MSI repairs failing with error 1603: the empty `REMOVE=` argument was joined as `REMOVE=REINSTALL=ALL` ([#63](https://github.com/promovaweb/setupvibe/issues/63)).
- Fixed the Windows readiness step failing when the Windows Update policy key exists without the `UseWUServer` value ([#46](https://github.com/promovaweb/setupvibe/issues/46)).

## [0.41.15] - 2026-11-10

### Corrigido

- Fixed the Shell step aborting on current starship releases, which removed `--force` from `starship preset` and reject it as an unexpected argument. In the Desktop edition the step died on that line before `.zshrc` was written, leaving the user with no shell configuration at all. `desktop.sh` and `omarchy.sh` no longer pass the flag, and the Desktop and Server editions preserve an existing `~/.config/starship.toml` before clearing it, so the step also succeeds on older starship, which refused to overwrite an existing file ([#43](https://github.com/promovaweb/setupvibe/issues/43)).
- Fixed the Desktop edition adding `ppa:ondrej/php` on Ubuntu releases the PPA does not publish, such as 26.04 (resolute). The unusable source made every later `apt-get update` exit non-zero, marking unrelated steps as failed and leaving the machine with a broken APT source after the run. `desktop.sh` now probes the PPA for the running codename and falls back to the Ubuntu archive when it is absent ([#40](https://github.com/promovaweb/setupvibe/issues/40)).
- Fixed the Server edition destroying a hand-written `~/.config/starship.toml` without a backup, and aborting the whole run on starship releases that refused to overwrite it.
- Fixed `desktop.sh` failing with `E: Conflicting values set for option Signed-By` on machines that already had the Docker, NodeSource, Charm, Sury or GitHub CLI repository configured. The Desktop edition now skips a repository whose URI is already registered, removes a DEB822 `.sources` file that duplicates a SetupVibe `.list` file, and prints APT diagnostics when `apt-get update` fails ([#39](https://github.com/promovaweb/setupvibe/issues/39)).
- Fixed step 1 of `desktop.sh` failing on Ubuntu 24.04 (noble), Linux Mint 22 and newer releases, where `libncurses5-dev` has no installation candidate. The step now installs `libncurses-dev`, which also unblocks the Ruby and Tmux steps that depended on it ([#49](https://github.com/promovaweb/setupvibe/issues/49)).
- Fixed `desktop.sh` step 6 (`JavaScript`) aborting with `EEXIST` when npm was provided by the Node distribution instead of npm: npm refuses to overwrite a binary it does not own, so `npm install -g pnpm npm@latest` died on `npm` itself before `pnpm`/`PM2` were verified. The step now installs only `pnpm` (and `pm2` separately); upgrading npm is not the installer's job ([#53](https://github.com/promovaweb/setupvibe/issues/53)).
- Fixed `desktop.sh` step 13 (`AI CLI Tools`) aborting on the first failing package: one collision (e.g. `EEXIST` on `claude` from the native installer) silently skipped every later package. The loop now attempts all seven tools, collects failures, still installs Herdr/Antigravity/Spec-Kit, and reports the failed tools at the end ([#53](https://github.com/promovaweb/setupvibe/issues/53)).
- Fixed `desktop.sh` step 13 (`AI CLI Tools`) fighting native installers: when a binary was already provided by another manager (e.g. `claude`/`codex` from their official installers in npm's global bin dir), `npm install -g` died with `EEXIST`. The step now detects the foreign owner via `npm ls` (using the bare package name — `npm ls -g skills@latest` will never match) and skips with a warning instead of replacing the user's install; a foreign binary that does not run is reported as a failure ([#53](https://github.com/promovaweb/setupvibe/issues/53)).

## [0.41.14] - 2026-11-09

### Corrigido

- Restored the v0.41.12 entry in this changelog, which the v0.41.13 release had renamed by mistake, and recorded the v0.41.13 changes under their own heading.

## [0.41.13] - 2026-11-09

### Adicionado

- `.gitignore` at the repository root, ignoring `dist/`, `node_modules/`, log files and `.DS_Store`, so local builds and installs no longer show up as untracked files in the repository or in the Hub submodule status.

## [0.41.12] - 2026-11-09

### Removido

- Removed Portainer from the Server edition. `server.sh` no longer downloads `portainer-compose.yml` or starts the Portainer container, and `zshrc-server.zsh` no longer defines the `portainer-*` aliases. Portainer stays in the Desktop and Omarchy editions.

### Corrigido

- Synchronized the `omarchy.sh` version with the other installers.

## [0.41.11] - 2026-08-21

### Adicionado

- Added OpenCode CLI (`opencode-ai`) to the AI CLI Tools step in Desktop, Server, and Windows editions.
- Added Moonshot AI's Kimi Code CLI (`@moonshot-ai/kimi-code`) to the Unix Desktop edition's AI CLI Tools step, installed and validated globally via npm alongside Claude Code, Codex, and Copilot CLI.
- Enabled tmux extended keys (`extended-keys on` and `terminal-features '*:extkeys'`) in both `tmux-desktop.conf` and `tmux-server.conf`, so modifier+key combinations like `Shift+Enter` and `Ctrl+Arrow` reach TUI apps such as Claude Code, Codex, Kimi Code, and Neovim instead of being swallowed by tmux.

## [0.41.10] - 2026-08-03

### Corrigido

- Fixed the Unix Desktop edition's Antigravity CLI install failing with `unknown parameter --skip-aliases`: the official Unix bootstrapper (`antigravity.google/cli/install.sh`) only accepts `-d`/`--dir` and does not forward `--skip-aliases`/`--skip-path` to its bundled `agy install` step, unlike the Windows PowerShell installer. `desktop.sh` now resolves and SHA-512-verifies the same versioned release manifest the bootstrapper uses, places the `agy` binary directly, and runs `agy install --skip-aliases --skip-path` itself.

## [0.41.9] - 2026-08-03

### Adicionado

- Added [Herdr](https://github.com/herdrdev/herdr) to the Desktop and Server editions, with architecture-aware installation from its official release manifest and post-install command validation.
- Added Google's Antigravity CLI to the Unix Desktop edition, installed as `agy` through its official Unix installer, downloaded to a file and run with `--skip-aliases --skip-path` so the installer's own final setup step keeps a real stdin instead of an exhausted `curl`-to-`bash` pipe, and so shell profiles stay untouched.

### Alterado

- Renamed the macOS and Linux SSH key-copy helper from `sshcopykey` to `ssh_copy_id`, matching the name already used by the Windows utility so the same command works across every SetupVibe edition. `desktop.sh` and `server.sh` remove the old `~/.setupvibe/bin/sshcopykey` file on reinstall.

### Removido

- Removed n8n from the Unix Desktop edition's JavaScript step; it is no longer installed by `desktop.sh`.

### Corrigido

- Fixed Windows `ssh_copy_id` failing to copy a key to a server it had never connected to before: the key-copy command piped the public key over stdin without accepting the new host key, so the interactive host-key prompt consumed that piped input instead of the user's confirmation. `StrictHostKeyChecking=accept-new` is now applied consistently across the copy, verification, and connection steps.
- Fixed Herdr installation failing on every platform after the project's GitHub organization migration: `desktop.sh` and `server.sh` still trusted release assets under the retired `ogulcancelik/herdr` path, while the official manifest now publishes them under `herdrdev/herdr`.

## [0.41.8] - 2026-07-21

### Adicionado

- Added the PyPI `qrcode` package as a user-global pip installation on macOS and Linux Desktop, with import validation and the `qr` command exposed in the managed shell `PATH`.

## [0.41.7] - 2026-07-21

### Corrigido

- Fixed Linux Desktop reruns skipping Homebrew installation when a previous failed attempt left only the prefix directory, and resolved both supported Linuxbrew prefixes before adding or invoking `brew` from `PATH`.

## [0.41.6] - 2026-07-21

### Adicionado

- Added `desktop.ps1`, an idempotent native Windows 11 22H2+ Beta installer for Microsoft Win32-OpenSSH Client and Server, WSL 2 base components, WinGet, Chocolatey, modern CLI tools, network utilities, and fonts, with automatic UAC elevation, restart handling, and transcript logs. Linux distributions remain managed separately by `desktop.sh`.
- Added `-Uninstall` to remove all Windows utilities and configurations managed by SetupVibe and clean language ecosystems left by earlier Beta versions while preserving WinGet, Chocolatey, and logs.
- Added managed Windows helper installation in `%USERPROFILE%\.setupvibe\bin`, including a persistent user `PATH` entry, local or `windows` branch sources, state tracking, and safe removal through `-Uninstall`.
- Added a Windows servicing and installer preflight with competing-operation detection, pending-restart detection, required-service startup, `sfc.exe /scannow`, WSUS warnings, component-store validation, and dedicated DISM logs.
- Added the WSL base without a Linux distribution, set WSL 2 as the default, and configured mirrored VPN/LAN networking, DNS tunneling, Windows proxy integration, Hyper-V firewall inbound access, automatic memory reclaim, and sparse VHDs for software development.
- Added Windows Edition (Beta) documentation in English, Portuguese, French, and Spanish.
- Added `utils/windows/ssh_copy_id/ssh_copy_id.ps1`, a minimal `ssh_copy_id.cmd` compatibility launcher, and their usage guide for creating or detecting an SSH key, copying it to a remote server, selecting a port, and optionally opening the SSH session.
- Added Python 3.14 from the official signed `python.org` standalone installer and Node.js 24 LTS from the official signed `nodejs.org` MSI, with Node.js SHA-256 verification, machine `PATH` normalization, and validation of `python`, `pip`, `node`, `npm`, and `npx` for Claude and Codex.
- Added Claude Code through Anthropic's checksum-verifying native Windows installer, Codex CLI through OpenAI's official checksum-verifying standalone Windows installer, and Google Antigravity CLI through its checksum-verifying native installer as `agy`.
- Added Server Edition `--yes` and `--advertise-addr` options for unattended setup and explicit Docker Swarm routing.
- Added SHA-256 verification for Server Edition ctop binaries and one-time `.pre-setupvibe` backups for shell and tmux configuration files.
- Added the Vercel Labs `skills` CLI to Desktop, Windows, and Server editions, with post-install validation on every platform and execution-policy-safe installation and managed removal on Windows.
- Added `DEBIAN.md` as the required Linux engineering context, including privilege boundaries, safe downloads, systemd-in-container integration tests, nested Docker constraints, and regression findings.
- New Python and `uv` aliases in Server Edition: `py`, `pyv`, `uvi`, `uvs`, `venv`, and `activate`.
- Automatic addition of `$HOME/.local/bin` to `.bashrc` in both Desktop and Server editions to ensure tool accessibility in Bash sessions.
- New `bin/sshcopykey` helper script, installed to `~/.setupvibe/bin/sshcopykey`, to copy the local public SSH key to a remote server with `--host`, `--user`, and optional `--pass` or hidden password prompt.
- New executable helper documentation in `docs/*/EXECUTABLES.md`.

### Alterado

- Switched the canonical Windows installer, elevation handoff, restart, and uninstall URL to `https://windows.setupvibe.dev`.
- Added explicit post-install validation for GitHub CLI and Windows Terminal so SetupVibe confirms that `gh.exe` and the `wt.exe` app execution alias are available in the refreshed Windows environment without changing the Terminal default profile.
- Kept direct Windows-specific SetupVibe repository URLs, including `ssh_copy_id`, on the `windows` development branch until the Windows work is merged.
- Expanded the Windows Edition (Beta) guides with one-command remote installation, local installation, execution stages, verification commands, logs, rerun behavior, restart options, and scope limitations.
- Focused the Windows Edition on native utilities, Python and Node.js as its only programming runtimes, and the selected Claude Code, Codex, and Antigravity AI CLIs; complete language ecosystems and the broader AI toolkit remain available through `desktop.sh` on macOS, Linux, and WSL.
- Raised the Windows Edition minimum to Windows 11 22H2 build 22621 so mirrored WSL networking and Hyper-V firewall controls are consistently available.
- Excluded `lazydocker` and `ctop` from the native Windows installer because the Windows edition intentionally provides no local Docker engine.
- Changed the Windows servicing preflight to ask before stopping competing installer processes, try normal termination before a forced fallback, and run `sfc.exe /scannow` after accepted termination attempts. Declining waits for ENTER and exits without adding another servicing operation.
- Kept Python and Node.js outside WinGet and Chocolatey; those package managers remain responsible only for the Windows utility lists.
- Updated AI context synchronization to cover only `AGENTS.md` and `CLAUDE.md`.
- Split agent skills into platform-specific `.codex/skills` and `.claude/skills` folders.
- Reworked persistent Windows `PATH` updates to normalize and deduplicate entries, refresh the running process, notify other Windows applications, and verify that AI CLI commands resolve to the intended executable.
- Expanded Windows package validation to execute the installed WinGet and Chocolatey CLI commands from the refreshed `PATH`, with isolated failures included in the final summary.
- Hardened `server.sh` with strict mode, preflight validation, bounded APT lock waits, APT retries, fail-fast step execution, current deb822 Docker and NodeSource repositories, and post-install command validation.
- Updated Server Edition GitHub Copilot CLI from the deprecated `@githubnext/github-copilot-cli` package to `@github/copilot`.
- Updated Portainer CE to the `lts` channel with HTTPS-only port `9443`, and aligned the server ZSH configuration with tools the edition actually installs.
- Updated Server Edition reruns to refresh zoxide, ctop, Tailscale, Oh My Zsh, Starship, Portainer, Git repositories, Node.js, and AI CLI packages instead of leaving managed installations stale.
- Changed Docker Swarm address detection to use the local routing table instead of external public-IP services.
- Removed Server Edition's explicit Python, uv, Cronboard, build-library, Homebrew, Bun, and PM2 setup to match its lean, no-language-ecosystem scope.
- Updated the Skills CLI shell aliases to use the globally installed `skills` executable directly instead of invoking it through `npx`.
- Updated the Desktop Edition to PHP 8.5, Ruby 3.4.10, Go 1.26.5, Python 3.14 on macOS, and Nerd Fonts 3.4.0.
- Replaced the deprecated `@githubnext/github-copilot-cli` package with `@github/copilot` in the Desktop and Server editions.
- Replaced the beta n8n client package `@n8n/cli` with the full `n8n` workflow automation package.
- Restricted Linux Desktop root SSH access to public-key authentication and moved SetupVibe settings to an `sshd_config.d` drop-in.
- Limited macOS cleanup to Homebrew and SetupVibe-owned temporary files instead of deleting user caches and Trash contents.
- Improved Composer installation with explicit directory/filename flags and robust PATH handling for global packages.
- Enhanced Ruby compilation process using a local `TMPDIR` to bypass `noexec` restrictions on `/tmp`.
- Optimized Rust/rustup installation and update logic with improved PATH management.
- Refined post-installation instructions to suggest `exec zsh` for immediate shell synchronization.

### Removido

- Removed Gemini context and skill files.
- Removed Gemini CLI from AI tool installation, shell aliases, Spec-Kit aliases, and current documentation.
- Removed all UAC policy management from `desktop.ps1`; the Windows Edition now uses only the standard elevation prompt and never changes `EnableLUA` during installation or removal.
- Removed the Batch implementation of `ssh_copy_id`; PowerShell now contains all SSH logic and the CMD file only launches it.
- Removed Starship and all automatic PowerShell profile customization from the Windows Edition; ZSH remains Unix-only, zoxide stays available as an uninitialized CLI utility, and the original Windows shell policy and profile are preserved.
- Removed PHP, Composer, Laravel Installer, Ruby, Bundler, Rails, uv, Spec-Kit, Go, Rustup, Cargo, Bun, PNPM, PM2, n8n, legacy AI CLI packages, and mise from Windows installation.
- Removed the SetupVibe `codex.cmd` launcher and the `ssh_copy_id` fallback to Windows Features on Demand; Codex now uses its native executable and `ssh_copy_id` requires the signed OpenSSH installation managed by SetupVibe.
- Removed RustScan from the Windows Edition; its Chocolatey shim is blocked by Windows Smart App Control on machines that enforce it, and this cannot be worked around from an installer script.

### Corrigido

- Fixed Windows `ssh_copy_id` reporting success after only writing a public-key file while the following connection still requested the server password. It now selects only matching public/private key pairs, supports an explicit `-IdentityFile`, normalizes Windows line endings, verifies public-key authentication without password fallback, and uses that exact identity for the final session.
- Fixed the PM2 ecosystem forcing Agentlytics' first-run UI build into production dependency mode, which omitted Vite and caused an endless restart loop.
- Fixed macOS reruns upgrading unrelated Homebrew packages and existing Docker Desktop or Tailscale casks, using elevated Docker commands that lose the user's Docker Desktop context, requesting administrator privileges for user-owned downloads, and failing to install PM2's launchd startup agent without unnecessary root access.
- Fixed Desktop Edition installs through `sudo` using the system npm prefix for the target user, which caused JavaScript and AI CLI steps to fail with `EACCES`.
- Fixed Desktop Edition `ctop`, Starship, Skills CLI, and PM2 commands failing because root-owned temporary files or `sudo`'s restricted `PATH` hid user-installed executables.
- Fixed current npm releases blocking Agentlytics' required `better-sqlite3` native install script, and replaced its unsupported `--version` probe with a native SQLite load test.
- Fixed current npm releases blocking n8n's remote SheetJS dependency and required native install scripts, as well as post-install scripts used by the managed AI CLIs.
- Fixed Linux PM2 auto-start configuration running without the privileges required to create its systemd unit, and ensured Tailscale is enabled and active after installation.
- Fixed Desktop Edition reruns failing to overwrite the managed Starship preset and repeatedly duplicating managed directories in the installation process `PATH`.
- Fixed transient Desktop Edition downloads failing without retries, and normalized inherited duplicate `PATH` entries in the effective PM2 systemd service environment.
- Replaced Homebrew's disabled `tldr` formula with the maintained `tlrc` implementation while preserving the `tldr` command.
- Fixed `desktop.sh` spinning indefinitely while prompting for Git identity when no interactive terminal is available.
- Fixed the Node.js MSI silently completing without `node.exe`, `npm.cmd`, or `npx.cmd` by installing and repairing it through a dedicated `msiexec.exe` process instead of running it as a direct child of the already-elevated session, avoiding a Windows Installer SecureRepair validation failure specific to nested elevation.
- Fixed `7-Zip` and `btop4win` post-install validation crashing on an empty `Test-Path` argument by making the shared property-lookup helper read values from Hashtable-based command definitions instead of always returning `$null`, and added `btop4win`'s stable WinGet package path as a fallback.
- Fixed OpenSSH Client validation treating `ssh -V`'s normal stderr version output as a terminating error under strict mode by capturing it with error action temporarily relaxed.
- Fixed a false "competing installer" failure immediately after `sfc.exe /scannow` by giving TrustedInstaller's own worker process a short grace period to exit before re-checking for active installer processes.
- Fixed OpenSSH MSI installations that completed without a discoverable `ssh.exe` by using the MSI's documented default Client and Server selection, forcing all features only as a recovery pass, and resolving the installation directory from the native x64 Program Files directory, MSI `InstallLocation`, and the `sshd` service.
- Fixed strict-mode failures while scanning Windows uninstall Registry entries that do not define `DisplayName`, including OpenSSH repair detection and the OpenSSH, Node.js, and Python removal paths.
- Replaced the unreliable OpenSSH Feature on Demand operation with the latest official Microsoft Win32-OpenSSH MSI, installing and validating the Client and Server features, prioritizing the binaries in the machine `PATH`, validating `ssh.exe -V`, starting `sshd` automatically, and enabling inbound TCP/22.
- Fixed OpenSSH release resolution by removing the GitHub releases-list API dependency, resolving `releases/latest` and its expanded assets directly, accepting only the x64 `OpenSSH-Win64-*.msi`, and validating its Authenticode signature.
- Fixed Windows Terminal startup errors caused by a restricted PowerShell execution policy by removing SetupVibe's PowerShell profile initialization instead of weakening the policy.
- Fixed HTTP 400 responses from the Node.js release-index request by resolving the x64 MSI directly through the official `latest-v24.x` channel and downloading `SHASUMS256.txt` and the MSI with Windows `curl.exe`, HTTPS-only redirects, retries, SHA-256 validation, and Authenticode validation.
- Fixed `desktop.ps1` UAC elevation for remote `irm ... | iex` execution by handing off a temporary script to the elevated process.
- Added Windows Server, non-x64 Windows, and minimum-build preflight checks to avoid unsupported installations; Windows on ARM and 32-bit editions are rejected.
- Corrected broken contribution, license, Tmux, and PM2 links in the existing documentation indexes and localized guides.
- Fixed UAC elevation with alternate administrator credentials by rejecting a changed user SID before any user-scoped installation can target the wrong Windows profile.
- Fixed OpenSSH installation and removal by explicitly installing and force-repairing `Client,Server` in one signed MSI transaction, checking the `ssh.exe -V` exit code, and backing up and restoring the previous TCP/22 firewall-rule state.
- Fixed WSL removal by serializing optional-feature states as names and safely decoding state files created by earlier Beta versions with numeric enum values.
- Fixed legacy PowerShell-profile cleanup so unrelated files remain byte-for-byte unchanged, only recognized SetupVibe blocks are removed without changing encoding, and user-owned Starship configuration is preserved.
- Fixed Antigravity validation to execute `agy.exe --version`, and fixed stale legacy toolchain cleanup so active user-managed `PATH` directories are preserved.
- Fixed restricted-policy execution of `npm` and `npx` by removing their redundant PowerShell shims after the official Node.js MSI is installed and validating the commands exactly as users invoke them.
- Fixed extensionless `ssh_copy_id` resolution by installing its PowerShell core under a distinct name and validating that the command resolves to the execution-policy-safe CMD launcher.
- Preserved the existing SSH authentication policy instead of enabling root and password login, and stopped creating demonstration cron jobs in the Server Edition.
- Fixed npm global installation for a non-root target user when `server.sh` itself runs as root through `sudo`.
- Fixed false-success summaries, unsafe broad APT repository deletion, unverified ctop downloads, Debian 13 Docker repository fallback, and root-owned temporary download failures.
- Fixed Server Edition Node.js 24 enforcement with newer preinstalled versions, safe root TPM and Portainer data ownership handling, shell `PATH` appends without a trailing newline, and HTTPS-only public IP lookup.
- Preserved installed packages, journal history, and user caches during Server Edition cleanup.
- Fixed macOS Ruby compilation by evaluating `MAKE_OPTS` inside the target user shell.
- Added SHA-256 verification and version-aware replacement for the Go Linux archive.
- Hardened APT key downloads and repository cleanup so failed pipelines cannot create empty keyrings or delete user-managed source files.
- Restored native Debian 13 (`trixie`) repositories for PHP and Docker instead of falling back to Debian 12.
- Fixed downloads performed as root so artifacts placed in the real user's home retain the correct ownership.
- Removed the temporary unrestricted `NOPASSWD:ALL` sudoers rule previously used by the Linux Homebrew installation.

## [0.41.5] - 2026-04-02

### Adicionado

- Added GSD 2 (`@gsd-build/cli`) to the AI CLI Tools step in both Desktop and Server editions.
- Added ZSH aliases for GSD 2: `gsdn` (new), `gsds` (status), `gsdm` (map), and `gsdi` (init).

## [0.41.4] - 2026-04-01

### Adicionado

- Automated `cron` service activation and configuration for macOS and Linux
- Pre-configured example cron tasks (hourly heartbeat and daily disk usage snapshot)
- Robust `cron_ensure` helper function in both Desktop and Server editions

## [0.41.3] - 2026-04-01

### Adicionado

- `Cronboard` (Cron TUI) added to both Desktop and Server editions
- New `cronb` alias to quickly open the Cronboard dashboard
- Comprehensive documentation for Cronboard in all supported languages

## [0.41.2] - 2026-03-31

### Adicionado

- New `setupvibe` alias in all ZSH configuration files to easily reinstall or update the environment
- Documentation for the `setupvibe` alias in all supported languages

## [0.41.1] - 2026-03-31

### Adicionado

- Portainer installation added to Server Edition (Step 2)
- Consistency: Both Desktop and Server editions now deploy Portainer via `~/.setupvibe/portainer-compose.yml`

### Corrigido

- Docker service is now explicitly enabled and started (`systemctl enable --now docker`) on Linux in both editions
- Portainer startup process hardened using `sys_do` to bypass group membership delays during installation
- Docker status verification improved with `sys_do docker info` for better reliability during setup

## [0.41.0] - 2026-03-31

### Adicionado

- Portainer installation added to Desktop Edition (Step 7)
- Docker Compose for Portainer created in `conf/portainer-compose.yml`
- Automated deployment of Portainer in `~/.setupvibe/` directory

## [0.40.0] - 2026-03-31

### Adicionado

- `ffmpeg` and `imagemagick` added to Desktop Edition (macOS via Homebrew, Linux via APT)
- Documentation updated to reflect the new media tools

### Corrigido

- Duplicate `jq` package removed from `step_8` in `desktop.sh`

## [0.39.0] - 2026-03-31

### Adicionado

- Automation for version bumping and consistency across documentation and scripts
- New `npx skills` aliases (`skl`, `skf`, `ska`, `sku`, `skun`, `skc`) in all ZSH configuration files
- Documentation updated to include the new Skills CLI aliases

## [0.38.0] - 2026-03-29

### Adicionado

- `CHANGELOG.md` introduced to track all notable changes across releases

## [0.37.0] - 2026-03-27

### Adicionado

- New `gemini` and `claude` shell aliases in all zsh configuration files (`zshrc-macos.zsh`, `zshrc-linux.zsh`, `zshrc-server.zsh`)
- README updated to document the new AI CLI aliases

### Alterado

- Tmux configuration files for desktop and server environments fully revised
- Legacy `tmux.conf` removed in favor of `tmux-desktop.conf` and `tmux-server.conf`

## [0.36.0] - 2026-03-25

### Adicionado

- Docker Swarm Manager setup option in `desktop.sh`
- `zoxide` installation added to `server.sh` for smarter directory navigation
- Documentation updated for Docker Swarm Manager usage

### Corrigido

- Contact email corrected from `contact@promovaweb.com` to `contato@promovaweb.com` across all files

## [0.35.0] - 2026-03-25

### Adicionado

- Dedicated tmux configuration files for desktop (`tmux-desktop.conf`) and server (`tmux-server.conf`) editions in `conf/`
- `tmux-desktop.conf` ships with 20+ plugins, onedark theme, mouse support, and session persistence
- Server tmux configuration tailored for lean server environments

### Alterado

- PM2 guide section titles and table formatting improved
- README tables reformatted for clarity
- PM2 installation removed from setup script; documentation updated accordingly
- Tmux guide added in Portuguese (`docs/desktop/pt/tmux.md`)
- Server edition documentation added in both English and Portuguese
- `GEMINI.md` added with Gemini CLI instructions and project context
- Markdown formatting guidelines added to `CLAUDE.md`, `GEMINI.md`, and `AGENTS.md`
- Markdown tables standardized across README and PM2 docs
- `server.sh`: Homebrew installation steps removed; Node.js installation clarified via NodeSource APT
- `server.sh` steps renumbered and reorganized after Homebrew removal

### Corrigido

- Installation URLs updated across documentation and scripts to use the new `setupvibe.dev` domain

## [0.34.0] - 2026-03-21

### Adicionado

- n8n installation included in `desktop.sh` AI CLI Tools step
- PM2 `ecosystem.config.js` configuration file added to `conf/` and downloaded by setup scripts
- Base tmux settings for window and pane management added to configuration
- Homebrew upgrade step added to both `desktop.sh` and `server.sh`

### Alterado

- `server.sh` refactored to use helper functions for user and system commands
- Enhanced Linux distribution detection for PHP and Docker configurations (Ubuntu 24.04, Debian 12, Zorin OS 18)
- APT keyring management streamlined; legacy entries cleaned before re-adding
- Base tools installation improved with better GPG key handling and non-interactive updates
- GPG detection enhanced; compatibility with both `gpg` and `gpg2` commands ensured
- README updated with new features and improvements summary

## [0.33.0] - 2026-03-18

### Corrigido

- Homebrew installation process hardened with proper permission handling and temporary sudoers rule cleanup
- GPG handling improved across both scripts for compatibility in varied environments

## [0.32.1] - 2026-03-18

### Corrigido

- Environment variable export corrected in setup scripts
- Base tools installation ensured to run before dependent steps

## [0.32.0] - 2026-03-18

### Adicionado

- Comprehensive PM2 guide documentation (`docs/desktop/en/pm2.md`) covering commands, configuration, and log management
- PM2 configuration enhanced in setup scripts with ecosystem file support

### Alterado

- Tmux keybindings revised to avoid conflicts and improve usability
- Tmux configuration documentation and keybinding reference updated

## [0.31.0] - 2026-03-18

### Adicionado

- Tmux Plugin Manager (TPM) installation added to both `desktop.sh` and `server.sh`
- `jaclu/tmux-menus` plugin added to tmux configuration
- AI CLI Tools installation step added to both scripts (Claude Code, Gemini CLI, etc.)
- `sshpass` added to installation scripts for both desktop and server setups
- Root user support for tmux configuration installation

### Corrigido

- macOS: script now blocks execution as root and provides correct usage instructions
- Cleanup procedures improved for both macOS and Linux server scripts
- Documentation generation suppressed for gem installs in Rails setup
- Bruno installation command improved with graceful error handling
- Homebrew environment loading corrected to use `sudo` for user context
- APT keyring cleanup and user detection improved across scripts
- APT lock handling enhanced (important for cloud VMs with unattended-upgrades at boot)
- ZSH configuration files deployment added via safe download function

## [0.30.0] - 2026-03-18

### Alterado

- Server setup steps updated to include Tmux and plugins as a dedicated step
- `server.sh` step `step_9` renamed to `step_10`; `run_section` calls updated accordingly
- README installation steps updated to reflect finalization and cleanup step

## [0.29.1] - 2026-03-18

### Corrigido

- User detection improved for Homebrew commands in both scripts (`SUDO_USER` vs `whoami`)
- APT keyring cleanup logic improved and user detection made more robust
- APT lock polling added before running apt commands (needed for cloud VMs)

## [0.1.0] - 2026-02-22

### Adicionado

- Initial `desktop.sh` for macOS and Linux desktop environments
- Initial `server.sh` for lean Linux server environments
- Support for `x86_64` and `arm64/aarch64` architectures
- Docker and Docker Compose installation
- Sudoers handling for non-interactive privilege escalation
- i18n groundwork for multi-language documentation
- Initial README documentation
<!-- specsfy:changelog:end -->
