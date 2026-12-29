# Proxmox

O módulo Proxmox liga o SetupVibe a um ou mais servidores Proxmox VE. Ele mostra os nós, as VMs, os containers LXC e o armazenamento, baixa e envia ISOs, templates e imagens de disco, cria modelos, VMs e containers, muda os recursos, os discos, a mídia de CD, a ordem de boot, o cloud-init e as placas de rede, cuida das bridges, VLANs e bonds dos nós, define armazenamentos, mostra os discos dos nós e cria pools sobre eles, cuida dos serviços, das atualizações e da energia de cada nó, mostra o uso ao longo do tempo e prevê quando um armazenamento enche, cuida de usuários, papéis, tokens e permissões, cuida do firewall, monta clusters e cuida da alta disponibilidade, controla a energia de cada máquina, cria snapshots, faz, agenda e restaura backups, clona, migra, remove e leva você ao console, pelo CLI, pela TUI, pela interface web, pela API e pelo MCP.

O módulo existe nas edições `remote`, `omarchy`, `linux` e `server`. As edições `macos`, `windows` e `wsl` não registram o grupo `proxmox`.

## O que o módulo faz

| Assunto | O que você vê ou faz | Command |
| --- | --- | --- |
| Conexões | cadastra, lista, edita, testa e remove servidores | `proxmox connection` |
| Nós | estado, CPU, memória, disco e tempo ligado | `proxmox nodes` |
| Administração do nó | mostra o estado, os certificados, os registros e as tarefas, controla os serviços, lê de novo a lista de pacotes, mostra como atualizar, muda o DNS e o fuso, reinicia e desliga | `proxmox node show`, `service`, `update`, `dns`, `time`, `certificate`, `log`, `task` e `power` |
| Histórico de uso | mostra o uso de um nó, de uma máquina ou de um armazenamento por hora, dia, semana, mês ou ano, acha quem mais consome e prevê quando um armazenamento enche | `proxmox metrics node`, `guest`, `storage`, `top` e `forecast` |
| VMs e containers | lista com filtros e os dados completos de uma máquina | `proxmox guests` e `proxmox guest show` |
| Armazenamento | uso e estado em cada nó | `proxmox storage` |
| Definição dos armazenamentos | lista, cria, altera, liga, desliga e remove | `proxmox storage list`, `show`, `create`, `set` e `remove` |
| Acesso | lista, cria, altera e remove usuários, grupos, papéis e tokens de API, dá e tira permissões e mostra o que vale de fato | `proxmox access user`, `group`, `role`, `token`, `acl` e `permissions` |
| Firewall | mostra o estado, lista, cria, altera, move e remove regras, cuida de grupos, aliases e conjuntos de IP, liga, desliga e lê o log | `proxmox firewall show`, `rule`, `group`, `alias`, `ipset`, `options`, `macros` e `log` |
| Cluster | mostra o quórum, os votos e os nós, muda as opções do datacenter, cria um cluster, mostra como entrar em um e remove um nó | `proxmox cluster status`, `options`, `create`, `join-info`, `join` e `node remove` |
| Discos físicos | mostra uso, saúde, desgaste e SMART, grava uma GPT e limpa um disco | `proxmox disk list`, `show`, `init` e `wipe` |
| Pools | mostra, cria e remove grupos LVM, pools LVM-thin, pools ZFS e diretórios | `proxmox disk pool list`, `show`, `create` e `remove` |
| Alta disponibilidade | mostra o estado, põe, altera, migra, realoca e tira máquinas, e cuida dos grupos de nós | `proxmox ha status`, `resource` e `group` |
| Imagens | lista, baixa, envia e apaga ISOs, templates de container e imagens de disco, e mostra onde cada uma cabe | `proxmox image list`, `targets`, `catalog`, `download`, `upload` e `remove` |
| Modelos de VM | cria um modelo a partir de uma imagem de disco | `proxmox image template` |
| Arquivos de cloud-init | lista, mostra, grava e remove os arquivos próprios | `proxmox snippet list`, `show`, `write` e `remove` |
| Bridges | lista as redes de cada nó | `proxmox bridges` |
| Rede do nó | lista, cria, altera e remove bridges, VLANs e bonds, e aplica ou descarta o que está pendente | `proxmox network list`, `show`, `create`, `set`, `remove`, `apply` e `revert` |
| Criação | cria uma VM ou um container | `proxmox vm create` e `proxmox ct create` |
| Recursos | muda núcleos, memória, swap, nome, descrição e início automático | `proxmox guest set` |
| Discos | aumenta, adiciona, move para outro armazenamento e remove | `proxmox guest resize`, `proxmox guest disk add`, `move` e `remove` |
| Mídia e ordem de boot | põe ou tira uma ISO do CD de uma VM e muda por onde ela inicia | `proxmox guest media` e `proxmox guest boot` |
| Cloud-init | muda o usuário, as chaves, os endereços e o DNS de uma VM, escolhe os arquivos próprios, cuida da unidade e mostra a configuração gerada | `proxmox guest cloudinit`, `set`, `drive`, `regenerate` e `dump` |
| Placas de rede | adiciona, altera e remove | `proxmox guest nic add`, `set` e `remove` |
| Energia | liga, desliga, reinicia, suspende, retoma e para à força | `proxmox guest start`, `shutdown`, `reboot`, `suspend`, `resume` e `stop` |
| Console | entra no console de texto de uma máquina ou no shell de um nó, ou mostra o endereço deles | `proxmox guest console` e `proxmox node console` |
| Snapshots | lista, cria, volta a um snapshot e apaga | `proxmox snapshot list`, `create`, `rollback` e `remove` |
| Backups | lista, faz, muda notas e proteção, restaura e apaga | `proxmox backup list`, `create`, `update`, `restore` e `remove` |
| Agendamentos de backup | lista, cria, altera, liga, desliga, roda agora e apaga | `proxmox backup job list`, `show`, `create`, `update`, `run` e `remove` |
| Máquinas sem backup | mostra as que estão fora de todo agendamento | `proxmox backup uncovered` |
| Clone | copia uma máquina ou um modelo para uma máquina nova | `proxmox guest clone` |
| Migração | leva uma máquina para outro nó do cluster | `proxmox guest migrate` |
| Remoção | apaga uma máquina desligada, com os discos | `proxmox guest remove` |

Suspender, retomar, trocar a mídia, mudar a ordem de boot e usar o cloud-init valem só para VMs. Um modelo de VM ou de container aparece na lista e não tem ação de energia nem mudança de discos, mas pode ser clonado, alterado e removido.

O console não muda a configuração de nada e, por isso, não tem plano. Toda ação mostra um plano com `--dry-run`, pede confirmação e acompanha a tarefa no Proxmox até o fim. O resultado traz o UPID, o identificador da tarefa. Mudar um agendamento, a definição de um armazenamento, as notas e a proteção de um backup, os recursos ou as placas de rede de uma máquina termina na hora, sem tarefa. A mudança da rede de um nó também, mas fica pendente até ser aplicada. A energia de um nó também não tem tarefa: o resultado só diz que o pedido foi enviado. Parar à força corta a energia na hora e, por isso, exige o número da máquina em `--confirm`. As ações que apagam dados seguem a mesma regra: voltar a um snapshot e apagar um snapshot exigem o nome dele, apagar um backup ou tirar a proteção dele exige o volume, apagar um agendamento exige o ID, apagar uma imagem exige o volume dela, e remover uma máquina ou restaurar por cima dela exige o número. `--yes` não substitui essa confirmação.

## Imagens

Uma ISO instala o sistema de uma VM, e um container nasce de um template. Uma imagem de disco vira um modelo de VM. O nó baixa as três direto da internet, sem passar pelo seu computador, ou você envia o arquivo que já tem.

| Origem | O que traz | O que informar |
| --- | --- | --- |
| Catálogo do Proxmox | templates de container | `--template`, com um nome de `proxmox image catalog` |
| Endereço | ISOs, templates e imagens de disco | `--url`, com um link `http` ou `https` |
| Seu computador | ISOs, templates e imagens de disco | o caminho do arquivo, em `proxmox image upload` |

O catálogo é uma lista guardada em cada nó. Se ela vem vazia ou antiga, rode `pveam update` no terminal do nó, como root. Para baixar um template:

```bash
setupvibe linux proxmox image catalog --node pve1 --section system
setupvibe linux proxmox image download --node pve1 --storage local --template debian-13-standard_13.0-1_amd64.tar.zst --yes
```

Para baixar uma ISO, copie o link direto do arquivo no site do sistema. Confira o plano antes:

```bash
setupvibe linux proxmox image download --node pve1 --storage local --url https://cdimage.debian.org/debian-cd/current/amd64/iso-cd/debian-13.1.0-amd64-netinst.iso --dry-run
setupvibe linux proxmox image download --node pve1 --storage local --url https://cdimage.debian.org/debian-cd/current/amd64/iso-cd/debian-13.1.0-amd64-netinst.iso --yes
```

O armazenamento precisa ter `iso`, `vztmpl` ou, para uma imagem de disco, `import` na coluna `CONTENT`. `proxmox image targets` mostra o que cada um aceita e o espaço livre. Quando o site publica a soma do arquivo, passe `--checksum` e `--checksum-algorithm`: o Proxmox recusa um arquivo diferente. Não use um endereço com usuário ou senha, porque ele ficaria no registro da tarefa. O SetupVibe recusa esses endereços.

O SetupVibe espera 1800 segundos pelo download. Depois disso, ele continua no Proxmox: acompanhe a tarefa pelo UPID em vez de repetir o pedido.

Apagar uma imagem não afeta as máquinas já criadas a partir dela. O plano mostra as VMs que ainda têm a ISO no CD: [tire a ISO](#trocar-a-mídia-de-cd) delas antes, ou elas podem não ligar.

```bash
setupvibe linux proxmox image remove local:iso/debian-13.1.0-amd64-netinst.iso --dry-run
setupvibe linux proxmox image remove local:iso/debian-13.1.0-amd64-netinst.iso --confirm local:iso/debian-13.1.0-amd64-netinst.iso
```

### Enviar um arquivo do seu computador

`proxmox image upload` leva uma ISO, um template ou uma imagem de disco do seu computador ao armazenamento. O arquivo é lido aos poucos, então o tamanho dele não ocupa a memória. O andamento aparece em percentual, e Ctrl+C cancela.

```bash
setupvibe linux proxmox image upload ~/Downloads/debian-13.iso --node pve1 --storage local --dry-run
setupvibe linux proxmox image upload ~/Downloads/debian-13.iso --node pve1 --storage local --yes
```

A extensão diz o tipo:

| Tipo | Extensões | Conteúdo do armazenamento |
| --- | --- | --- |
| ISO | `.iso` e `.img` | `iso` |
| Template de container | `.tar.gz`, `.tar.xz` e `.tar.zst` | `vztmpl` |
| Imagem de disco | `.qcow2`, `.raw` e `.vmdk` | `import` |

Um `.img` pode ser uma ISO ou um disco. Para dizer que é disco, passe `--kind disk`: o SetupVibe lê o começo do arquivo e o guarda com a extensão do formato real.

O Proxmox troca um arquivo de mesmo nome sem avisar. Por isso, o plano confere se ele já existe e se o arquivo cabe no espaço livre, e só `--overwrite` substitui. Com `--checksum` e `--checksum-algorithm`, um arquivo diferente é recusado.

Pela API, o Proxmox guarda o arquivo primeiro em `/var/tmp` do nó, que também precisa de espaço. Numa conexão local, o arquivo é copiado no próprio nó, sem mostrar o andamento e sem como cancelar pela TUI.

### Imagens de disco e modelos

Uma imagem de disco é um disco pronto, com o sistema já instalado. Uma imagem de nuvem é uma imagem de disco que traz o cloud-init, como as do Debian e do Ubuntu. O conteúdo `import` do armazenamento é a pasta em que o Proxmox guarda essas imagens. Um modelo é uma máquina que não liga e serve para ser clonada.

`proxmox image template` transforma a imagem em modelo, em até três etapas:

1. Cria a VM, com o disco importado da imagem, a unidade de cloud-init, o console serial e uma placa de rede.
2. Aumenta o disco, quando você passa `--disk-size`.
3. Converte a VM em modelo.

Se uma etapa falha depois da criação, a VM fica no Proxmox. A mensagem traz o que rodar para terminar e o `proxmox guest remove` que a apaga. Não repita o `image template`, porque ele criaria outra VM. O modelo tem o próprio disco: apagar a imagem depois não o afeta.

Um modelo não volta a ser uma VM. Para ficar com uma VM comum, use `--no-template`. Para criar máquinas, [clone o modelo](#clone). Arquivos OVA e OVF não são aceitos.

### Do download à primeira máquina

Este exemplo vai de uma imagem de nuvem do Debian até uma máquina pronta para entrar por SSH. O nó é o `pve1`, o modelo recebe o ID `9000` e a máquina, o `110`.

**Etapa 1.** Veja se o `local` aceita `import` e `snippets`. Se faltar algum, ligue o conteúdo com a lista inteira, porque ela substitui a atual:

```bash
setupvibe linux proxmox image targets --node pve1
setupvibe linux proxmox storage set local --content iso,vztmpl,backup,import,snippets --dry-run
setupvibe linux proxmox storage set local --content iso,vztmpl,backup,import,snippets --yes
```

**Etapa 2.** Faça o nó baixar a imagem. Se ela já está no seu computador, envie o arquivo com `image upload`, a segunda linha:

```bash
setupvibe linux proxmox image download --node pve1 --storage local --url https://cloud.debian.org/images/cloud/trixie/latest/debian-13-genericcloud-amd64.qcow2 --yes
setupvibe linux proxmox image upload ~/Downloads/debian-13-genericcloud-amd64.qcow2 --node pve1 --storage local --yes
```

**Etapa 3.** Crie o modelo, com um disco de 20 GiB:

```bash
setupvibe linux proxmox image template local:import/debian-13-genericcloud-amd64.qcow2 --name debian-13 --storage local-lvm --vmid 9000 --disk-size 20 --dry-run
setupvibe linux proxmox image template local:import/debian-13-genericcloud-amd64.qcow2 --name debian-13 --storage local-lvm --vmid 9000 --disk-size 20 --yes
```

**Etapa 4.** Escreva o `base-user.yaml`. Ele cria o usuário `deploy`, com a sua chave pública, e instala o agente do QEMU:

```yaml
#cloud-config
users:
  - name: deploy
    groups: sudo
    shell: /bin/bash
    sudo: "ALL=(ALL) NOPASSWD:ALL"
    ssh_authorized_keys:
      - <conteúdo do seu id_ed25519.pub>
package_update: true
packages:
  - qemu-guest-agent
runcmd:
  - systemctl enable --now qemu-guest-agent
```

**Etapa 5.** Grave o arquivo no nó. Esta etapa pede uma conexão local, então rode o SetupVibe no `pve1`:

```bash
setupvibe linux proxmox snippet write base-user.yaml --storage local --from ./base-user.yaml --yes
```

Com uma conexão por token, copie o arquivo por SSH para a pasta do armazenamento e siga do seu computador:

```bash
scp base-user.yaml root@pve1:/var/lib/vz/snippets/base-user.yaml
```

**Etapa 6.** Clone o modelo, aponte o cloud-init para o arquivo e ligue a máquina:

```bash
setupvibe linux proxmox guest clone 9000 --newid 110 --name web --yes
setupvibe linux proxmox guest cloudinit set 110 --custom-user local:snippets/base-user.yaml --ip net0=192.168.1.20/24,gw=192.168.1.1 --yes
setupvibe linux proxmox guest cloudinit 110
setupvibe linux proxmox guest start 110 --yes
```

O endereço vem da option `--ip`, porque só a parte `user` foi trocada. Depois do primeiro início, entre com `ssh deploy@192.168.1.20`. Para a máquina seguinte, repita só a etapa 6, com outro ID e outro endereço.

## Criar uma VM

A criação precisa de cinco informações: o nó, o nome, o armazenamento, o tamanho do disco e, para instalar um sistema, uma ISO que já esteja no Proxmox. Se ela ainda não está lá, [baixe a imagem](#imagens). Veja o que o servidor oferece:

```bash
setupvibe linux proxmox storage --node pve1
setupvibe linux proxmox image list --kind iso --node pve1
setupvibe linux proxmox bridges --node pve1
```

O armazenamento precisa ter `images` na coluna `CONTENT`. Confira o plano e crie:

```bash
setupvibe linux proxmox vm create --node pve1 --name web --storage local-lvm --disk 32 --iso local:iso/debian-13.iso --dry-run
setupvibe linux proxmox vm create --node pve1 --name web --storage local-lvm --disk 32 --iso local:iso/debian-13.iso --yes
```

Sem outras opções, a VM tem 2 núcleos, 2048 MiB de memória, a bridge `vmbr0`, o próximo ID livre e fica desligada. Ligue com `proxmox guest start` e instale o sistema pelo [console gráfico](#abrir-o-console-gráfico-de-uma-vm). Para o Windows 11, use `--ostype win11 --bios ovmf`.

Sem `--iso`, a VM nasce sem mídia de instalação, e o plano avisa. Se nenhuma ISO aparece, baixe uma com `proxmox image download`.

## Criar um container

Um container nasce de um template, com o sistema pronto. O armazenamento precisa ter `rootdir` na coluna `CONTENT`.

```bash
setupvibe linux proxmox image list --kind template --node pve1
setupvibe linux proxmox ct create --node pve1 --hostname db --template local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst --storage local-lvm --disk 8 --ssh-public-key "$(cat ~/.ssh/id_ed25519.pub)" --dry-run
setupvibe linux proxmox ct create --node pve1 --hostname db --template local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst --storage local-lvm --disk 8 --ssh-public-key "$(cat ~/.ssh/id_ed25519.pub)" --start --yes
```

Sem outras opções, o container tem 1 núcleo, 512 MiB de memória, 512 MiB de swap e endereço por DHCP. Para um endereço fixo, use `--ip 192.168.1.50/24 --gateway 192.168.1.1`. Se nenhum template aparece, baixe um do [catálogo](#imagens).

O SetupVibe não define senha em nenhuma tela ou command. O acesso é pela chave pública do root ou pelo console do nó, com `pct enter <vmid>`, como em [Entrar num container sem chave de SSH](#entrar-num-container-sem-chave-de-ssh). Use só a chave pública, a do arquivo `.pub`.

O container nasce não privilegiado: o root dele não tem poder sobre o nó. `--privileged` muda isso e só serve quando o programa exige. Para rodar Docker dentro do container, use `--nesting`.

O SetupVibe espera 600 segundos pela criação. Depois disso, ela continua no Proxmox: acompanhe a tarefa pelo UPID em vez de repetir o pedido.

## Recursos e disco

`guest set` envia só o que mudou, e o plano mostra o valor atual e o novo:

```bash
setupvibe linux proxmox guest set 100 --cores 4 --memory 4096 --dry-run
setupvibe linux proxmox guest set 100 --cores 4 --memory 4096 --yes
setupvibe linux proxmox guest set 200 --swap 0 --onboot true --yes
```

Numa máquina ligada, núcleos e memória novos podem valer só depois de reiniciar. Numa VM com mais de um soquete, `--cores` é por soquete. O swap existe só em container.

Para aumentar um disco, veja o nome dele em `guest show` e diga quanto somar ou o tamanho final:

```bash
setupvibe linux proxmox guest show 100
setupvibe linux proxmox guest resize 100 --disk scsi0 --size +10G --dry-run
setupvibe linux proxmox guest resize 100 --disk scsi0 --size +10G --yes
```

Um disco não diminui depois. Num container, o sistema de arquivos cresce junto. Numa VM, aumente também a partição e o sistema de arquivos, dentro dela.

## Adicionar e remover discos

Numa VM, o disco novo chega vazio, e você cria a partição e o sistema de arquivos dentro dela. Num container, informe em `--path` a pasta em que ele aparece, já pronto para uso:

```bash
setupvibe linux proxmox guest disk add 100 --storage local-lvm --size 50 --dry-run
setupvibe linux proxmox guest disk add 100 --storage local-lvm --size 50 --yes
setupvibe linux proxmox guest disk add 200 --storage local-lvm --size 8 --path /data --yes
```

O disco entra na primeira posição livre, como `scsi1` ou `mp0`. Numa máquina ligada, ele pode aparecer só depois de reiniciar, e o plano avisa.

Remover tem duas formas:

| Forma | O que acontece com os dados | O que pede |
| --- | --- | --- |
| Sem `--destroy` | o volume fica guardado como disco sem uso, por exemplo `unused0`, e continua ocupando espaço | confirmação |
| Com `--destroy`, ou num disco sem uso | o volume é apagado, sem volta | o número da máquina em `--confirm` |

```bash
setupvibe linux proxmox guest disk remove 100 --disk scsi1 --yes
setupvibe linux proxmox guest disk remove 100 --disk unused0 --confirm 100
```

O disco de boot de uma VM só sai depois de sair da [ordem de boot](#ordem-de-boot), e o disco principal de um container só sai junto com ele. Uma máquina com a proteção do Proxmox ligada não aceita a remoção de discos.

### Mover um disco para outro armazenamento

Mova um disco quando o armazenamento atual está cheio ou é lento. A máquina continua no mesmo nó:

```bash
setupvibe linux proxmox guest disk move 100 --disk scsi1 --storage ssd --dry-run
setupvibe linux proxmox guest disk move 100 --disk scsi1 --storage ssd --yes
setupvibe linux proxmox guest disk move 200 --disk rootfs --storage ssd --yes
```

Uma VM pode ficar ligada, e a cópia é feita com o disco em uso. Um container precisa estar desligado. O volume antigo fica guardado como disco sem uso até você apagá-lo:

```bash
setupvibe linux proxmox guest disk remove 100 --disk unused0 --confirm 100
```

Com `--delete-source`, o Proxmox apaga o volume antigo no fim da cópia. Ele recusa isso quando o disco tem snapshots, que não vão para o destino. Numa VM, `--format` escolhe entre `raw`, `qcow2` e `vmdk`.

O SetupVibe espera 3600 segundos pela cópia. Depois disso, ela continua no Proxmox: acompanhe a tarefa pelo UPID em vez de repetir o pedido.

## Trocar a mídia de CD

Ponha uma ISO no leitor de uma VM para instalar ou recuperar um sistema, e tire quando terminar:

```bash
setupvibe linux proxmox image list --kind iso --node pve1
setupvibe linux proxmox guest media 100 --iso local:iso/debian-13.iso --yes
setupvibe linux proxmox guest media 100 --eject --yes
```

A ISO precisa estar num armazenamento que o nó da VM alcança. Sem `--drive`, vale o primeiro leitor. Se a VM não tem leitor, ele é criado em `ide2` e, com a VM ligada, pode aparecer só depois de reiniciar.

## Ordem de boot

A ordem de boot diz por onde a VM tenta iniciar. Veja a atual e mude:

```bash
setupvibe linux proxmox guest boot 100
setupvibe linux proxmox guest boot 100 --order ide2,scsi0 --dry-run
setupvibe linux proxmox guest boot 100 --order scsi0,ide2 --yes
```

Para instalar por uma ISO, ponha o CD antes do disco. Depois da instalação, deixe o disco em primeiro. O que não está na lista sai da ordem, e sem nenhum disco nela a VM pode não iniciar o sistema. Numa VM ligada, a ordem nova vale no próximo início. Um container inicia sempre do disco principal e não tem essa ordem.

## Cloud-init

O cloud-init configura uma VM no primeiro início, sem instalador: cria o usuário, grava as chaves públicas, define o endereço e o DNS e atualiza os pacotes. As imagens de nuvem já vêm com ele. O Proxmox guarda esses campos na configuração da VM e os grava numa imagem pequena, a unidade de cloud-init, que o sistema lê quando inicia.

| Campo | O que define | Option de `cloudinit set` |
| --- | --- | --- |
| Usuário | quem recebe as chaves; vazio usa o padrão da imagem | `--user` |
| Chaves públicas | quem entra por SSH; as chaves enviadas trocam a lista inteira | `--ssh-key` e `--no-ssh-keys` |
| Endereço de cada placa | DHCP, IPv6 automático ou endereço fixo com gateway | `--ip` e `--ip6` |
| DNS | servidores de nomes e domínio de busca; vazio usa os do nó | `--nameserver` e `--searchdomain` |
| Pacotes | se são atualizados no primeiro início | `--upgrade` |

O SetupVibe não recebe a senha do cloud-init em nenhum lugar. Ela ficaria no histórico do shell, nos registros ou na conversa com um agente, e a chave pública resolve o acesso. Se a VM já tem uma senha gravada, o SetupVibe diz que ela existe, sem mostrar, e `--clear-password` a tira.

### Preparar uma VM a partir de um modelo

O modelo precisa ter um sistema com cloud-init, como o que `proxmox image template` cria de [uma imagem de nuvem](#imagens-de-disco-e-modelos). Neste exemplo, `100` é o modelo, e a máquina nova recebe o ID `110`:

```bash
setupvibe linux proxmox guest clone 100 --newid 110 --name web --yes
setupvibe linux proxmox guest cloudinit 110
setupvibe linux proxmox guest cloudinit drive 110 --storage local-lvm --yes
setupvibe linux proxmox guest cloudinit set 110 --user deploy --ssh-key "$(cat ~/.ssh/id_ed25519.pub)" --ip net0=192.168.1.20/24,gw=192.168.1.1 --dry-run
setupvibe linux proxmox guest cloudinit set 110 --user deploy --ssh-key "$(cat ~/.ssh/id_ed25519.pub)" --ip net0=192.168.1.20/24,gw=192.168.1.1 --yes
setupvibe linux proxmox guest cloudinit dump 110
setupvibe linux proxmox guest cloudinit dump 110 --type network
setupvibe linux proxmox guest start 110 --yes
```

Pule a linha de `cloudinit drive` se a consulta já mostra uma unidade em `Drive`. O `dump` mostra o texto que a VM vai receber, com a senha oculta. Depois do início, entre com `ssh deploy@192.168.1.20`.

### A unidade e a imagem

Sem a unidade, os campos ficam gravados, mas não chegam à VM. `cloudinit drive --storage` cria a unidade em `ide2` ou na próxima posição livre, e `--drive` escolhe outra. `cloudinit drive --remove` tira a unidade e apaga o volume dela, sem mexer nos campos. Numa VM ligada, a mudança pode esperar até ela parar.

Depois de gravar os campos, `cloudinit set` refaz a imagem. Com `--no-regenerate`, ela fica como está, e `cloudinit regenerate` a refaz depois. Use `regenerate` também quando você muda os campos na interface do Proxmox. A VM lê a imagem nova no próximo início.

A linha `Pending` lista os campos que ainda não estão na imagem. A troca de um endereço que já existia não aparece ali, só a entrada ou a saída da configuração de uma placa. Na dúvida, refaça a imagem.

Uma VM pode usar arquivos próprios de cloud-init, o `cicustom` do Proxmox. A consulta mostra quais são, na linha `Own file`, e o `dump` não os inclui.

### Arquivos próprios de cloud-init

Os campos do cloud-init cobrem o usuário, as chaves e a rede. Para instalar pacotes, criar arquivos ou rodar comandos no primeiro início, use um arquivo próprio, que o Proxmox chama de snippet. Cada arquivo entra em uma de quatro partes, o `cicustom` do Proxmox:

| Parte | O que leva | O que acontece com os campos do Proxmox | Option |
| --- | --- | --- | --- |
| `user` | usuários, pacotes, arquivos e comandos | o usuário, a senha e as chaves deixam de valer | `--custom-user` |
| `network` | endereços, rotas e DNS | os endereços e o DNS deixam de valer | `--custom-network` |
| `meta` | a identificação da máquina | os metadados gerados deixam de valer | `--custom-meta` |
| `vendor` | ajustes de quem fornece a imagem | nada é trocado: ele soma ao que os outros configuram | `--custom-vendor` |

O arquivo `user` precisa trazer tudo o que você quer da parte `user`, inclusive a sua chave pública. Se você só quer acrescentar pacotes ou comandos e manter o usuário e as chaves do Proxmox, use a parte `vendor`.

```bash
setupvibe linux proxmox snippet list
setupvibe linux proxmox snippet write base-user.yaml --storage local --from ./base-user.yaml --dry-run
setupvibe linux proxmox snippet show local:snippets/base-user.yaml
setupvibe linux proxmox guest cloudinit set 110 --custom-user local:snippets/base-user.yaml --yes
setupvibe linux proxmox guest cloudinit set 110 --custom-user= --yes
```

A última linha tira o arquivo da VM. Mudar o conteúdo de um arquivo em uso não chega sozinho às máquinas: rode `proxmox guest cloudinit regenerate` em cada uma e reinicie.

O conteúdo pode ter senhas e chaves, então ele tem mais cuidados:

- A API do Proxmox não lê nem grava o conteúdo. `snippet show` e `snippet write` pedem uma conexão local, no próprio nó. Listar, remover e usar um arquivo numa VM funcionam por token.
- O arquivo é gravado com o modo `0600`: só o root lê. O limite é de 1 MiB.
- A leitura troca as senhas por `(oculta)` e esconde as chaves privadas. A máscara só conhece os campos de senha: um segredo solto dentro de um comando de `runcmd` aparece.
- `--reveal` mostra tudo e só existe no CLI, num terminal. A TUI, a web e a API não revelam, e o MCP não lê o conteúdo.
- Um arquivo em uso só é removido com `--force`. Sem ele, a imagem de cloud-init da VM não é feita, e ela pode não ligar.

Uma lista vazia por token não quer dizer que não há arquivos: sem `Datastore.Allocate` no armazenamento, o Proxmox os esconde e não acusa erro.

### Quando algo não chega à VM

| O que acontece | Causa | O que fazer |
| --- | --- | --- |
| a VM recusa a chave | não há unidade, a imagem não foi refeita ou o sistema não tem cloud-init | confira `Drive` e `Pending`, crie a unidade ou rode `cloudinit regenerate` e reinicie |
| um valor novo não aparece na VM | ela só lê a imagem quando inicia | `proxmox guest reboot` |
| a VM fica sem endereço | a placa não tem configuração | `cloudinit set --ip net0=dhcp` |
| a unidade não aparece ou não sai | a VM está ligada, e a unidade é `ide` ou `sata` | desligue e ligue de novo |
| o `dump` não bate com a VM | ela usa arquivos próprios de `cicustom` | leia o arquivo com `proxmox snippet show`, no nó |
| a VM ignora o usuário e as chaves de `cloudinit set` | um arquivo próprio na parte `user` os troca | ponha a chave no arquivo ou tire-o com `--custom-user=` |
| o endereço é recusado | falta o tamanho da rede, ou ele é menor que `/8` | escreva o tamanho, como `/24` |

## Placas de rede

Cada placa liga a máquina a uma bridge do nó. Veja as bridges com `proxmox bridges` e as placas com `proxmox guest show`:

```bash
setupvibe linux proxmox guest nic add 100 --bridge vmbr1 --vlan 20 --yes
setupvibe linux proxmox guest nic set 100 --nic net0 --bridge vmbr1 --dry-run
setupvibe linux proxmox guest nic remove 100 --nic net1 --yes
```

`guest nic set` muda só o que você citar e mantém o endereço MAC. `--vlan none` tira a VLAN. Num container, `--ip` e `--gateway` mudam o endereço, e `--ip dhcp` tira também o gateway. Numa VM, o endereço IP é configurado dentro do sistema dela.

Numa máquina ligada, a mudança pode derrubar o acesso pela rede. O SetupVibe fala com o Proxmox, não com a máquina, então dá para voltar aos valores antigos com outro `guest nic set`. Uma placa removida e criada de novo recebe outro MAC.

## Rede do nó

A rede do nó é o que liga as máquinas entre si e ao mundo de fora. Há quatro tipos de interface que o SetupVibe muda:

| Tipo | O que é | Nome |
| --- | --- | --- |
| Física | a placa do nó. Não é criada nem removida: mudam só comentário, MTU e início | o do nó, como `eno1` |
| Bridge | um switch virtual em que as máquinas entram | `vmbr` e um número, como `vmbr1` |
| Bond | duas ou mais placas físicas usadas como uma | `bond` e um número, como `bond1` |
| VLAN | uma rede numerada sobre outra interface | `vmbr0.30`, ou um nome próprio, como `vlan30` |

Uma bridge com porta leva as máquinas à rede daquela placa. Sem porta, ela só liga as máquinas do nó, o que serve para uma rede interna. Com `--vlan-aware`, a bridge leva também as VLANs das máquinas, definidas na placa de cada uma. Open vSwitch e SDN aparecem na lista como somente leitura.

Num bond, `active-backup` usa um membro e troca quando ele cai, e `balance-tlb` e `balance-alb` dividem a carga. Os três funcionam com qualquer switch. `802.3ad` pede LACP no switch, e `balance-rr`, o padrão, e `balance-xor` pedem as portas agrupadas nele. `broadcast` envia tudo por todos os membros.

### Nada vale até aplicar

Criar, alterar e remover só gravam a mudança no nó. Ela fica **pendente** até você aplicar ou até o nó reiniciar. `proxmox network apply` recarrega a rede, e `proxmox network revert` joga fora o que está pendente.

As duas ações valem para o nó inteiro e incluem o que foi mudado na interface do Proxmox. Por isso, o plano mostra a diferença completa, a mesma que o Proxmox calcula. Aplicar sem reiniciar pede o pacote `ifupdown2` no nó. Sem ele, as mudanças ficam gravadas e valem no próximo início.

O plano traz também um código dessa diferença, o `pendingDigest`. Com `--expect` e esse código, a execução para se alguém mudou a rede depois da sua leitura. A TUI e a web fazem isso sozinhas, e o MCP o exige.

### Criar uma rede interna

Este exemplo cria uma bridge sem porta, confere a diferença, aplica e põe a VM `100` nela:

```bash
setupvibe linux proxmox network create --node pve1 --type bridge --name vmbr1 --address 10.0.1.1/24 --yes
setupvibe linux proxmox network apply --node pve1 --dry-run
setupvibe linux proxmox network apply --node pve1
setupvibe linux proxmox guest nic add 100 --bridge vmbr1 --yes
```

O endereço é o do nó nessa rede. A bridge não distribui endereços nem dá saída para a internet: configure um IP dentro de cada máquina, como `10.0.1.10/24`.

### A interface de gerência

A interface por onde o nó é alcançado é a de **gerência**, quase sempre a `vmbr0`. O SetupVibe a procura pelo endereço da conexão, depois pelo endereço que o cluster informa e, por fim, pelo gateway padrão. As portas e os membros dela, e a interface de baixo de uma VLAN, contam como gerência também.

Ela nunca é removida. Alterar a gerência, ou aplicar uma diferença que toca nela, pede `--allow-management`. Quando ela não é identificada, toda alteração e toda aplicação pedem a mesma confirmação. Não há volta automática: se o nó ficar inalcançável, só o console dele recupera a rede. Tenha esse acesso à mão antes de seguir.

### Limites da rede do nó

- O nó aceita um gateway IPv4 e um IPv6, e cada interface fica em uma bridge ou um bond só.
- Uma interface com DHCP ou endereço automático perde isso em qualquer mudança pela API. O SetupVibe pede um endereço fixo antes de continuar. Para manter o DHCP, mude o arquivo de rede do nó.
- Numa conexão local, só as pendências do próprio nó são conhecidas. Para outro nó do cluster, aplicar e descartar são recusados: use uma conexão pela API ou rode naquele nó.
- Sem `SDN.Use` nem `SDN.Audit`, o Proxmox esconde as bridges a partir da versão 8 e não dá erro.

## Armazenamentos

Um armazenamento é o lugar em que o Proxmox guarda discos, imagens e backups. A **definição** diz o tipo, o endereço ou a pasta, o que ele aceita e em quais nós vale. O SetupVibe cria, altera e remove essa definição sobre algo que já existe: não particiona, não formata e não instala servidor nenhum.

`proxmox storage` mostra o uso em cada nó. `proxmox storage list` e `show` mostram as definições. São sete os tipos que o SetupVibe muda:

| Tipo | O que é | Campos obrigatórios | Aceita | Padrão |
| --- | --- | --- | --- | --- |
| `dir` | uma pasta do próprio nó | `--path` | tudo | `images` e `rootdir` |
| `nfs` | uma exportação de um servidor NFS, como um NAS | `--server` e `--export` | tudo, menos `none` | `images` |
| `cifs` | um compartilhamento do Windows ou do Samba | `--server` e `--share` | tudo, menos `none` | `images` |
| `pbs` | um datastore de um Proxmox Backup Server | `--server`, `--datastore` e a senha | `backup` ou `none` | `backup` |
| `lvm` | um grupo de volumes, sem snapshot | `--vgname` | `images` e `rootdir` | `images` |
| `lvmthin` | um thin pool, com snapshot e espaço sob demanda | `--vgname` e `--thinpool` | `images` e `rootdir` | `images` e `rootdir` |
| `zfspool` | um pool ou dataset ZFS, com snapshot | `--pool` | `images` e `rootdir` | `images` e `rootdir` |

Os conteúdos são discos de VM (`images`), discos de container (`rootdir`), ISOs (`iso`), templates (`vztmpl`), backups (`backup`), arquivos de configuração (`snippets`) e imagens para importar (`import`). `none` não guarda nada e é usado sozinho.

O nome, o tipo e os campos que dizem onde ficam os dados não mudam depois da criação. Para trocar um deles, remova a definição e crie outra: os dados ficam onde estão. Ceph, iSCSI e os outros tipos aparecem como somente leitura.

### A senha nunca é um argumento

Um `pbs` e um `cifs` com usuário precisam de senha. Ela entra pela entrada padrão, com `--password-stdin`, ou por uma variável, com `--password-env`, para não ficar no histórico do shell. Na TUI e na web, há um campo próprio. O SetupVibe a envia ao Proxmox e não a guarda no cofre, no plano nem no log.

- **Conexão local:** não aceita senha. O `pvesh` só a recebe como argumento, que outros usuários do nó podem ler. Use uma conexão pela API. Um `cifs` sem usuário, que entra como convidado, funciona.
- **MCP:** nenhuma tool recebe a senha, porque o agente a veria. Uma pessoa cria esses armazenamentos pelo CLI, pela TUI ou pela web.
- **API:** as rotas próprias recebem a senha só com a sessão da web. A chave da API e as operações gravadas não a aceitam.

O Proxmox não devolve a senha. Por isso, o SetupVibe diz só que ela existe.

### O que o SetupVibe protege

- `local` é o armazenamento do sistema: não é removido, desligado nem limitado a alguns nós.
- Um armazenamento com disco de alguma máquina não é removido, mesmo com ela desligada. Mova ou remova os discos antes.
- Desligar, ou tirar de um nó, com máquinas ligadas que têm disco nele pede `--force`. A TUI pede o nome digitado, e a web, uma chave própria.
- O plano avisa quando backups e imagens deixam de aparecer e quando um agendamento fica sem destino.

Essas proteções dependem de ver as máquinas. Dê `VM.Audit` ao token em `/vms`: sem ele, o Proxmox esconde as máquinas e não devolve erro.

### Ligar um NAS para os backups

Este exemplo liga uma exportação NFS, confere se os nós a alcançam e agenda um backup nela:

```bash
setupvibe linux proxmox storage create nas --type nfs --server 10.0.0.5 --export /volume1/pve --content backup --dry-run
setupvibe linux proxmox storage create nas --type nfs --server 10.0.0.5 --export /volume1/pve --content backup --yes
setupvibe linux proxmox storage show nas
setupvibe linux proxmox backup job create --schedule "mon..fri 02:00" --storage nas --vmid 100,200 --keep-daily 7 --yes
```

No NAS, libere a exportação para o endereço de cada nó. Em `show`, a parte `Usage` traz o espaço de cada nó que alcança o NAS e `inactive` nos outros. Crie o agendamento só depois de ver todos os nós ativos.

### Ligar um Proxmox Backup Server

No Proxmox Backup Server, crie um usuário com o papel `DatastoreBackup` no datastore e informe esse usuário em `--username`, no formato `usuário@realm`. A impressão digital do certificado aparece no painel dele ou com `proxmox-backup-manager cert info`. Ela só é dispensável quando o certificado é de uma autoridade reconhecida.

```bash
read -rs PBS_PASSWORD
read -r PBS_FINGERPRINT
printf '%s' "$PBS_PASSWORD" | setupvibe linux proxmox storage create pbs --type pbs --server 10.0.0.9 --datastore main --username backup@pbs --fingerprint "$PBS_FINGERPRINT" --password-stdin --yes
unset PBS_PASSWORD
setupvibe linux proxmox storage show pbs
```

A primeira linha lê a senha sem mostrá-la, e a segunda, a impressão digital. Para trocar a senha depois, use `proxmox storage set pbs --password-stdin`. O SetupVibe não cria chave de criptografia: se você ligar a criptografia no Proxmox, guarde uma cópia da chave fora do nó.

### Limites dos armazenamentos

- `proxmox storage create` não cria grupo de volumes, thin pool nem pool ZFS: para isso, use [`proxmox disk pool create`](#discos-e-pools-do-nó). Uma exportação e um datastore precisam existir antes.
- Num `dir` que é ponto de montagem, monte o disco antes. O Proxmox cria a pasta que falta no disco do sistema.
- Se o Proxmox não consegue ativar o armazenamento novo, ele recusa a criação e mostra o motivo.
- Um armazenamento inativo segue na lista. Confira o servidor, a rede ou o grupo de volumes naquele nó.

## Discos e pools do nó

Um armazenamento de máquinas precisa de um lugar no nó. Esta parte vai do disco instalado no servidor até esse lugar, sem abrir o terminal do Proxmox. O módulo só foi testado contra um servidor simulado, não contra um Proxmox real: na primeira vez, comece por um disco sem dados e leia o plano.

```bash
setupvibe linux proxmox disk list
setupvibe linux proxmox disk list --node pve1 --unused
setupvibe linux proxmox disk show /dev/sdb --node pve1
setupvibe linux proxmox disk pool list
setupvibe linux proxmox disk pool show tank --kind zfs --node pve1
```

### O que é cada coisa

| Termo | O que é |
| --- | --- |
| Disco físico | a peça instalada no servidor, como `/dev/sdb` ou `/dev/nvme0n1` |
| Partição | um pedaço do disco, como `/dev/sdb1` |
| GPT | o índice que diz onde começa e termina cada partição |
| SMART | o relatório que o disco faz das próprias falhas e do próprio uso |
| Saúde | o resumo do SMART: se o disco se considera bom |
| Desgaste | quanto da vida de um SSD já foi gasto; em 90%, troque o disco |
| Pool | o espaço que o nó monta sobre um ou mais discos |
| Grupo de volumes LVM | um disco dividido em volumes, um para cada disco de máquina |
| Pool LVM-thin | um LVM em que cada volume só ocupa o que foi gravado |
| Pool ZFS | um ou mais discos com verificação dos dados e, conforme o nível, cópia contra falhas |
| Diretório | um disco formatado e montado como pasta, em `/mnt/pve/<nome>` |
| `ashift` | o tamanho do setor que o ZFS usa; `12`, o padrão, são 4 KiB, e não muda depois |
| Compressão | o ZFS grava os dados comprimidos e os abre na leitura; vem ligada |

O pool e o armazenamento são coisas diferentes. O pool é o espaço no disco. O armazenamento é o registro que diz ao Proxmox para usar esse espaço. `disk pool create` faz os dois, com o mesmo nome. Com `--no-storage`, faz só o pool.

### Qual pool escolher

| Tipo | Bom para | O que guarda | Snapshots | Segue com um disco a menos |
| --- | --- | --- | --- | --- |
| `lvmthin` | máquinas num só disco | discos de máquinas | sim | não |
| `zfs` | máquinas em dois discos ou mais | discos de máquinas | sim | sim, menos em `single` |
| `directory` | backups, ISOs e templates | arquivos e discos de máquinas | só em discos `qcow2` de VM | não |
| `lvm` | máquinas com o espaço todo reservado | discos de máquinas | não | não |

Na dúvida, use `lvmthin` com um disco e `zfs` em `mirror` com dois. Nenhum deles substitui o backup.

### Níveis do ZFS

| Nível | Mínimo de discos | Quantos podem falhar | Capacidade útil |
| --- | --- | --- | --- |
| `single` | 1 | nenhum | o disco inteiro |
| `mirror` | 2 | todos menos um | a do menor disco |
| `raid10` | 4, em número par | um de cada par | metade do total |
| `raidz` | 3 | um | o total menos um disco |
| `raidz2` | 4 | dois | o total menos dois discos |
| `raidz3` | 5 | três | o total menos três discos |

O nível não muda depois. No `raid10`, os pares seguem a ordem de `--device`. Com discos de tamanhos diferentes, conta o menor de cada grupo. O plano mostra a capacidade estimada.

### O que o SetupVibe protege nos discos

| Proteção | Motivo |
| --- | --- |
| O disco e o pool do sistema nunca são alterados. | Sem eles, o nó não inicia. |
| Só um disco sem nenhum uso vira pool ou recebe uma GPT. | Criar o pool apaga tudo o que há nele. |
| Um disco entregue inteiro a uma máquina é recusado. | O Proxmox o mostra como livre, mas os dados são dela. |
| `--expect-serial` confere o número de série antes de gravar. | `/dev/sdb` pode ser outro disco depois de um reinício. |
| Um pool com disco de máquina não é removido, mesmo com ela desligada ou com o disco só num snapshot. | A máquina perderia os dados. |
| Sem permissão para ver os armazenamentos ou as máquinas, a remoção pode ser recusada. | O SetupVibe não saberia quem usa o pool. |
| Limpar pede o caminho digitado, e remover, o nome. `--yes` não os substitui. | Os dados não voltam. |

O plano traz em `expectSerial` o número de cada disco. Repita-o na execução, na ordem dos discos. Um disco que não informa a série não pode ser conferido: olhe o modelo e o tamanho. Dois discos que informam a mesma série também não se distinguem.

### Preparar, limpar e remover

```bash
setupvibe linux proxmox disk init /dev/sdb --node pve1 --dry-run
setupvibe linux proxmox disk wipe /dev/sdd --node pve1 --dry-run
setupvibe linux proxmox disk wipe /dev/sdd --node pve1 --confirm /dev/sdd
setupvibe linux proxmox disk pool remove dados --kind lvmthin --node pve1 --dry-run
setupvibe linux proxmox disk pool remove dados --kind lvmthin --node pve1 --cleanup-config --cleanup-disks --confirm-name dados
```

Um pool novo não precisa de `disk init`. `disk wipe` apaga o que um uso antigo deixou, para o disco voltar a ficar livre.

A limpeza só funciona numa conexão local, no próprio nó. O Proxmox a aceita apenas do `root@pam` e recusa todo token, inclusive os dele. Com uma conexão por token, você vê o plano, o aviso e o comando para rodar no nó.

Em `disk pool remove`, `--cleanup-config` tira também o armazenamento, e `--cleanup-disks` libera os discos. Sem a segunda, os dados de um diretório ficam no disco.

### Dos discos livres aos pools

Este exemplo usa três discos sem uso do nó `pve1`. Dois viram um ZFS em espelho para as máquinas, e o terceiro, um diretório para os backups.

**Etapa 1.** Veja os discos sem uso e anote o caminho, o tamanho e o número de série de cada um:

```bash
setupvibe linux proxmox disk list --node pve1 --unused
```

**Etapa 2.** Veja o plano do espelho e, se os discos são os certos, execute. Os números de série vão na mesma ordem dos discos:

```bash
setupvibe linux proxmox disk pool create tank --kind zfs --device /dev/sdb --device /dev/sdc --raid mirror --expect-serial WD-WCC7K1111111 --expect-serial WD-WCC7K2222222 --node pve1 --dry-run
setupvibe linux proxmox disk pool create tank --kind zfs --device /dev/sdb --device /dev/sdc --raid mirror --expect-serial WD-WCC7K1111111 --expect-serial WD-WCC7K2222222 --node pve1 --yes
```

**Etapa 3.** Confira o pool, que deve estar `ONLINE`, e o armazenamento registrado sobre ele:

```bash
setupvibe linux proxmox disk pool show tank --kind zfs --node pve1
setupvibe linux proxmox storage show tank
```

**Etapa 4.** Crie o diretório no terceiro disco e confira o armazenamento dele:

```bash
setupvibe linux proxmox disk pool create backups --kind directory --device /dev/nvme0n1 --expect-serial S7DNNJ0W900001 --node pve1 --dry-run
setupvibe linux proxmox disk pool create backups --kind directory --device /dev/nvme0n1 --expect-serial S7DNNJ0W900001 --node pve1 --yes
setupvibe linux proxmox storage show backups
```

**Etapa 5.** Use os dois. O disco novo da VM `100` vai para o espelho, e o backup dela, para o diretório:

```bash
setupvibe linux proxmox guest disk add 100 --storage tank --size 32 --dry-run
setupvibe linux proxmox backup create 100 --storage backups --dry-run
```

Os backups ficam em outro disco, mas no mesmo servidor. Guarde uma cópia fora dele.

### Privilégios para os discos

| O que fazer | Privilégio | Caminho |
| --- | --- | --- |
| listar os discos | `Sys.Audit` | `/` ou `/nodes/<nó>` |
| ler o SMART e os pools | `Sys.Audit` | `/` |
| gravar uma GPT, criar e remover um pool | `Sys.Modify` | `/` |
| registrar ou tirar o armazenamento do pool | `Datastore.Allocate` | `/storage` |
| ver os armazenamentos sobre o pool | `Datastore.Audit` | `/storage` |
| conferir as máquinas que usam o disco ou o pool | `VM.Audit` | `/vms` |
| limpar um disco | só o `root@pam`, sem token | – |

`Sys.Modify` em `/` também muda a rede e o firewall dos nós. Crie um papel à parte, dê ao token e retire quando terminar:

```bash
pveum role add SetupVibeDiscos --privs "Sys.Audit Sys.Modify Datastore.Audit Datastore.Allocate VM.Audit"
pveum acl modify / --tokens 'root@pam!setupvibe' --roles SetupVibeDiscos
pveum acl delete / --tokens 'root@pam!setupvibe' --roles SetupVibeDiscos
```

### Pela TUI, pela web e por agentes

Na TUI, a tecla `'` abre os **Discos**. Na web, a seção **Discos** de `/proxmox` tem **Novo pool**, **Inicializar**, **Limpar** e **Remover**. As duas pedem o mesmo texto digitado que o CLI.

No MCP, `proxmox_disks` lê, e `proxmox_disks_action` inicializa um disco vazio e cria pools. Um agente não limpa um disco nem remove um pool: ele mostra o comando, e uma pessoa decide.

### Limites dos discos

- Ficam de fora dRAID, cache e log do ZFS, trocar um disco, ampliar um pool, iniciar um scrub e rodar testes de SMART.
- Discos do Ceph e armazenamentos iSCSI não são preparados aqui.
- O Proxmox não informa em que disco está um diretório. O SetupVibe só o mostra quando um único disco serve.
- `--cleanup-config` só tira o armazenamento do pool inteiro. Um sobre uma parte dele, como `tank/vm`, sai com `proxmox storage remove`.

## Administração do nó

`proxmox node` cuida do próprio servidor: diz o que precisa de atenção, controla os serviços, mantém a lista de pacotes em dia, muda o DNS e o fuso, lê registros e tarefas e reinicia ou desliga o nó. O módulo só foi testado contra um servidor simulado, não contra um Proxmox real: na primeira vez, comece pelas leituras e pelos planos.

```bash
setupvibe linux proxmox node show pve1
setupvibe linux proxmox node service list pve1
setupvibe linux proxmox node update list pve1
setupvibe linux proxmox node certificate list pve1
setupvibe linux proxmox node log pve1 --since 1h
setupvibe linux proxmox node task list pve1 --errors
```

### O que é cada parte do nó

| Termo | O que é |
| --- | --- |
| Serviço | um programa que o nó mantém rodando |
| Serviço essencial | um serviço de que a conexão ou o cluster depende |
| Assinatura | o contrato de suporte com a Proxmox; o nó funciona sem ela |
| Repositório enterprise | a fonte de pacotes de quem tem assinatura; sem ela, recusa o nó |
| Repositório no-subscription | a fonte aberta a todos, com pacotes menos testados |
| Reinício pendente | há um kernel mais novo instalado, mas o nó ainda roda o antigo |
| Certificado do nó | o arquivo que prova, na porta 8006, que você fala com o nó certo |
| Registro do sistema | as linhas que os serviços do nó escrevem sobre o que fazem |
| Tarefa | um trabalho que o Proxmox faz em segundo plano, como um backup |
| UPID | o identificador de uma tarefa; traz o nó, o tipo, o alvo e quem pediu |
| Quórum | a maioria dos votos de que o cluster precisa para aceitar mudanças |

Estes são os serviços essenciais:

| Serviço | Para que serve |
| --- | --- |
| `pveproxy` | atende a API e a interface web, na porta 8006 |
| `pvedaemon` | executa os pedidos que chegam pela API |
| `pve-cluster` | guarda a configuração do Proxmox e a copia entre os nós |
| `corosync` | liga os nós do cluster e conta os votos |
| `sshd` | é a entrada por SSH, para consertar o resto |

A lista traz outros, como `chrony`, que acerta o relógio, `cron`, que roda trabalhos agendados, e `postfix`, que envia os emails do nó.

### O que o SetupVibe protege no nó

| Proteção | Motivo |
| --- | --- |
| Parar um serviço essencial é sempre recusado. | O SetupVibe perderia o nó e não teria como desfazer. |
| Reiniciar ou recarregar um essencial pede `--allow-essential`. | A conexão pode cair por alguns segundos. |
| A energia pede `--confirm-name` com o nome do nó. `--yes` não o substitui. | Todas as máquinas do nó caem com ele. |
| O plano da energia mostra as máquinas ligadas, o que acontece com elas e se a conexão passa pelo nó. | Você sabe o que cai antes de confirmar. |
| Perder o quórum pede `--allow-quorum-loss`. | A configuração do cluster trava, e nós com alta disponibilidade podem reiniciar sozinhos. |
| Se o quórum não puder ser lido, a energia é recusada. | Não daria para saber o efeito no cluster. |
| O guia de atualização nunca instala. | A instalação faz perguntas e pede uma pessoa no shell do nó. |
| Os registros saem com os segredos ocultos e com limite de linhas. | Um serviço pode escrever uma senha no registro. |

A máscara reconhece senhas, tokens e chaves privadas pelo formato ou pelo nome ao lado. Um segredo solto, sem nome, pode passar: leia antes de compartilhar um registro.

### Serviços, DNS e fuso

```bash
setupvibe linux proxmox node service restart postfix --node pve1 --dry-run
setupvibe linux proxmox node service restart postfix --node pve1 --yes
setupvibe linux proxmox node service restart pveproxy --node pve1 --allow-essential --dry-run
setupvibe linux proxmox node dns set pve1 --server 1.1.1.1 --server 9.9.9.9 --dry-run
setupvibe linux proxmox node time set pve1 --timezone America/Sao_Paulo --dry-run
```

O próprio Proxmox impõe algumas regras:

- **Recarregar:** um serviço que não sabe recarregar é reiniciado. Num serviço parado, o Proxmox não faz nada, então o SetupVibe recusa e manda usar `start`.
- **DNS:** o Proxmox grava a lista inteira de servidores. Para acrescentar um, repita os que ficam. O domínio de busca que você não passa continua como está.
- **Fuso:** só o fuso muda. O relógio é acertado pelo `chrony`, pela rede. Os trabalhos agendados passam a seguir a hora local nova.

### Instalar as atualizações

O SetupVibe prepara, e você instala:

```bash
setupvibe linux proxmox node update refresh pve1 --yes
setupvibe linux proxmox node update list pve1
setupvibe linux proxmox node update changelog pve-manager --node pve1
setupvibe linux proxmox node update plan pve1
setupvibe linux proxmox node console pve1
```

No shell do nó, rode o comando do guia:

```bash
apt update && apt dist-upgrade
```

Não use `apt upgrade`, que pode deixar o nó atualizado pela metade. Num cluster, atualize um nó por vez.

Se `update refresh` falha com `An enterprise repository is on without an active subscription`, o repositório enterprise está ligado sem assinatura. Na interface do Proxmox, abra o nó, depois **Updates** e **Repositories**. Selecione o repositório enterprise, clique em **Disable**, depois em **Add** e escolha **No-Subscription**. Repita a leitura da lista. O SetupVibe avisa desse caso, mas não muda os repositórios.

Um kernel novo só vale depois do reinício. Se você fixou um kernel antigo de propósito, o aviso de reinício pendente continua, porque a API não informa que ele está fixado.

### Registros e tarefas

`node log` traz as últimas linhas, 100 por padrão e 5000 no máximo. Não há acompanhamento ao vivo. O filtro por serviço é feito no SetupVibe: sem `--since`, ele procura só nas últimas 5000 linhas e avisa quando isso pode não bastar.

`node task list --errors` traz as tarefas com erro e as de fim desconhecido, como as cortadas por uma queda de energia. As que terminaram com avisos ficam de fora. O UPID vai entre aspas simples, porque o de uma tarefa pedida por token tem um `!`, que o bash interpreta.

### Reiniciar e desligar

```bash
setupvibe linux proxmox node power reboot pve1 --dry-run
setupvibe linux proxmox node power reboot pve1 --confirm-name pve1
setupvibe linux proxmox node power shutdown pve2 --dry-run
```

O Proxmox pede a cada máquina que desligue e corta a energia da que passa do tempo dela, 180 segundos quando não há outro configurado. No reinício, só voltam sozinhas as que iniciam com o nó. As que estão em [alta disponibilidade](#cluster-e-alta-disponibilidade) seguem a política do datacenter: mudam de nó, ligam em outro ou esperam este voltar.

O Proxmox não cria uma tarefa para a energia do nó. O comando diz só que o pedido foi enviado, em qualquer nó. Veja quando ele volta com `proxmox nodes`. Um nó desligado só liga de novo no local ou pelo gerenciamento remoto da máquina.

### Do resumo ao reinício do nó

Este exemplo parte do resumo do nó `pve1`, acha um backup que falhou, conserta um serviço e termina com o nó atualizado e reiniciado.

**Etapa 1.** Veja o resumo. Os avisos ficam no fim, com `!`:

```bash
setupvibe linux proxmox node show pve1
```

**Etapa 2.** Ache a tarefa que falhou e leia o registro dela. O UPID está na coluna `TASK` e vai entre aspas simples:

```bash
setupvibe linux proxmox node task list pve1 --errors --limit 20
setupvibe linux proxmox node task show 'UPID:pve1:0001A2B3:0C0D0E0F:676E9A00:vzdump:100:root@pam:'
```

```text
Task        UPID:pve1:0001A2B3:0C0D0E0F:676E9A00:vzdump:100:root@pam:
Node        pve1
Type        vzdump
Target      100
User        root@pam
Start       2026-12-27 11:50:00 UTC
State       failed: job errors
Log
  INFO: starting new backup job: vzdump 100 --storage backups
  ERROR: Backup of VM 100 failed - no space left on device
  TASK ERROR: job errors
```

Aqui, o armazenamento do backup ficou sem espaço. Libere espaço e repita o backup antes de atualizar o nó.

**Etapa 3.** Procure um serviço com falha, veja o motivo no registro do sistema e reinicie-o:

```bash
setupvibe linux proxmox node service list pve1
setupvibe linux proxmox node log pve1 --service postfix --since 1h
setupvibe linux proxmox node service restart postfix --node pve1 --dry-run
setupvibe linux proxmox node service restart postfix --node pve1 --yes
```

**Etapa 4.** Leia de novo a lista de pacotes e veja o que mudou:

```bash
setupvibe linux proxmox node update refresh pve1 --yes
setupvibe linux proxmox node update list pve1
```

**Etapa 5.** Leia o guia. Ele não instala nada:

```bash
setupvibe linux proxmox node update plan pve1
```

```text
2 updates wait on pve1. List refreshed at 2026-12-27 11:01:40 UTC.
  PACKAGE             INSTALLED  NEW        ORIGIN   RESTART
  proxmox-kernel-6.8  6.8.12-4   6.8.12-11  Proxmox  yes
  pve-manager         8.3.2      8.3.3      Proxmox  no
Kernel      6.8.12-11
Restart     needed after the update
Machines on vm 100 (web), lxc 200 (db)
```

**Etapa 6.** Confira que os backups são recentes, abra o shell do nó e rode o comando do guia. `Ctrl+]` sai do shell:

```bash
setupvibe linux proxmox node console pve1
```

```bash
apt update && apt dist-upgrade
```

**Etapa 7.** Veja o plano do reinício. Ele mostra as máquinas ligadas, o que acontece com elas e o quórum. Se está tudo certo, repita com o nome do nó:

```bash
setupvibe linux proxmox node power reboot pve1 --dry-run
setupvibe linux proxmox node power reboot pve1 --confirm-name pve1
```

**Etapa 8.** Espere alguns minutos e confira se o nó voltou e se `Restart` diz `no`:

```bash
setupvibe linux proxmox nodes
setupvibe linux proxmox node show pve1
```

### Privilégios para o nó

| O que fazer | Privilégio | Caminho |
| --- | --- | --- |
| ler o estado, os serviços, as atualizações, o DNS, a hora, os certificados e as tarefas | `Sys.Audit` | `/nodes/<nó>` |
| ler os registros do sistema | `Sys.Syslog` | `/nodes/<nó>` |
| agir sobre um serviço, ler de novo a lista de pacotes, ler as notas de um pacote e mudar o DNS e o fuso | `Sys.Modify` | `/nodes/<nó>` |
| reiniciar e desligar o nó | `Sys.PowerMgmt` | `/nodes/<nó>` |
| conferir o quórum antes da energia | `Sys.Audit` | `/` |
| ver as máquinas ligadas, no guia e na energia | `VM.Audit` | `/vms` |
| abrir o shell para instalar | `Sys.Console` | `/nodes/<nó>` |

As notas de um pacote pedem `Sys.Modify`, embora sejam só leitura: é o que o Proxmox confere. O `Sys.Audit` em `/` e o `VM.Audit` já estão no papel `SetupVibe`. Dê o resto só no nó, com um papel à parte:

```bash
pveum role add SetupVibeNo --privs "Sys.Audit Sys.Syslog Sys.Modify Sys.PowerMgmt Sys.Console"
pveum acl modify /nodes/pve1 --tokens 'root@pam!setupvibe' --roles SetupVibeNo
```

O papel dado num caminho substitui, para ele, o que vem de `/`, e por isso repete o `Sys.Audit`. Tire `Sys.PowerMgmt` e `Sys.Console` se não for usar a energia nem o shell.

### O nó pela TUI, pela web e por agentes

Na TUI, a tecla `` ` `` abre o nó. Na web, clique no nome dele em `/proxmox`: a página fica em `/proxmox/:connection/node/:node`. A web tem também a aba **Histórico**, que na TUI fica na tecla `%`. As outras sete partes são as mesmas: **Resumo**, **Serviços**, **Atualizações**, **Rede e hora**, **Certificados**, **Registros** e **Tarefas**. A energia pede o nome do nó digitado.

No MCP, `proxmox_node` lê tudo, e `proxmox_node_action` age sobre um serviço que não é essencial, lê de novo a lista de pacotes e muda o DNS e o fuso. Um agente não reinicia nem desliga um nó e não toca em serviço essencial: ele mostra o comando, e uma pessoa decide.

### Limites da administração do nó

- O SetupVibe não instala atualizações, não muda repositórios e não registra a assinatura.
- Certificados são só leitura: enviar um próprio, usar o ACME e renovar ficam na interface do Proxmox.
- Editar o arquivo de hosts, gerar o relatório do sistema, ligar o nó pela rede e acertar a hora à mão ficam de fora.
- Parar ou ligar todas as máquinas do nó de uma vez também fica de fora.
- As notas de um pacote vêm pela rede do nó, em até 10 segundos. Num repositório lento, a leitura pode falhar.

## Histórico de uso

O Proxmox guarda o uso de cada nó, máquina e armazenamento por até cerca de um ano. `proxmox metrics` lê esse histórico: mostra se um uso alto é de sempre ou só de agora, quem mais consome e quando um armazenamento enche. O módulo só foi testado contra um servidor simulado, não contra um Proxmox real.

```bash
setupvibe linux proxmox metrics node pve1
setupvibe linux proxmox metrics guest 100 --timeframe week
setupvibe linux proxmox metrics storage backups --timeframe month
setupvibe linux proxmox metrics top
setupvibe linux proxmox metrics forecast
```

Tudo aqui só lê: não há plano, confirmação nem tarefa no Proxmox.

### Os períodos e o intervalo dos pontos

Escolha o período com `--timeframe`. O padrão é `day`, e em `forecast`, `month`. Quanto maior o período, mais espaçados são os pontos:

| Período | No Proxmox 8 | No Proxmox 9 |
| --- | --- | --- |
| `hour` | um ponto por minuto, 70 pontos | um ponto por minuto, 60 pontos |
| `day` | a cada 30 minutos, 70 pontos | um ponto por minuto, 1440 pontos |
| `week` | a cada 3 horas, 70 pontos | a cada 30 minutos, 336 pontos |
| `month` | a cada 12 horas, 70 pontos | a cada 30 minutos, 1440 pontos |
| `year` | a cada 7 dias, 70 pontos | a cada 6 horas, 1440 pontos |

Depois da atualização para a versão 9, a mesma resposta pode misturar pontos antigos, mais espaçados, com os novos. Por isso as médias têm peso por tempo: um ponto de 12 horas conta mais que um de 30 minutos.

Cada ponto resume o intervalo dele. Com `--cf average`, o padrão, ele é a média. Com `--cf max`, é o maior valor. Num período longo, a média esconde um pico curto, e o máximo o mostra.

### O que cada métrica mede

| Métrica | O que é | Unidade | Onde existe |
| --- | --- | --- | --- |
| `cpu` | uso do processador | fração de todos os núcleos do alvo; no texto, em % | nó e máquina |
| `iowait` | tempo parado à espera do disco | fração; no texto, em % | nó |
| `load` | carga média: quantos processos querem rodar | número | nó |
| `memory` | memória em uso | bytes, com o total | nó e máquina |
| `swap` | memória que foi para o disco | bytes, com o total | nó |
| `rootfs` | disco do sistema | bytes, com o total | nó e container |
| `net-in` e `net-out` | rede que entra e que sai | bytes por segundo | nó e máquina |
| `disk-read` e `disk-write` | leitura e escrita de disco | bytes por segundo | máquina |
| `usage` | espaço usado | bytes, com o total | armazenamento |

O Proxmox não mede a leitura e a escrita de disco de um nó nem o uso por dentro do disco de uma VM. As métricas de pressão, novas na versão 9, ficam fora.

### Como ler a saída

- **Gráfico:** cada bloco é um ponto, e o bloco cheio é o maior valor do período, não 100%.
- **Lacuna:** um espaço no gráfico é um trecho sem dado. O nó estava fora do ar, a máquina estava desligada ou o histórico ainda não existia. Ela não conta como zero.
- **Resumo:** `min`, `average`, `max` com a hora e `last`. Rede e disco trazem também quanto passou no período.
- **Cobertura:** `data in 91.7% of the period` diz que falta dado no resto. Com pouca cobertura, desconfie da média.
- **Tendência:** `rising`, `falling` ou `stable`, com a mudança por dia. Até 5% da média no período é `stable`. Com menos de quatro pontos, ela não é calculada.

O texto usa a largura do terminal. Para receber mais pontos, use `--json` com `--points`, de até 500. O resumo e a tendência não mudam com isso.

### Os maiores consumidores

`metrics top` compara as máquinas por `cpu`, `memory`, `network` (entrada mais saída) ou `disk-io` (leitura mais escrita). A ordem é a da média do período. Com `--by max`, é a do maior ponto, para achar quem deu um pico. `--node` fica num nó, e `--limit` muda o tamanho da lista, de 1 a 50.

O processador é a fração dos núcleos de cada máquina: 50% em 8 núcleos pesa mais no nó que 80% em 2. A coluna `CORES` ajuda a comparar.

Cada máquina é uma leitura no servidor. O SetupVibe faz quatro por vez e lê até 200, com as ligadas na frente. O que passa disso, os nós sem resposta e as máquinas sem dado aparecem em avisos com `!`.

### A previsão dos armazenamentos

`metrics forecast` traça uma linha reta sobre o histórico, com peso por tempo, e a segue a partir do uso de agora até o limite. O limite é 100% do tamanho, e `--threshold 90` o muda para 90%. **É uma estimativa e pode errar:** ela não sabe de uma limpeza marcada nem de uma máquina nova.

| Estado | Quando aparece | Traz data? |
| --- | --- | --- |
| `filling` | cresceu pelo menos 0,5% do tamanho no período, ou enche em até 90 dias | sim, menos quando faltam mais de dez anos |
| `stable` | quase não mudou | não |
| `shrinking` | diminuiu | não |
| `insufficient` | há menos de uma semana de dados | não |

Um armazenamento que já passou do limite aparece como `already at`. Os períodos `hour` e `day` nunca chegam a uma semana de dados. Um armazenamento compartilhado aparece uma vez, e o inativo fica de fora, com aviso.

### Do uso do nó à previsão

Do começo ao fim, este exemplo vai do uso de um nó à data em que o armazenamento dos backups enche. Primeiro, veja o dia do nó:

```bash
setupvibe linux proxmox metrics node pve1 --metric cpu --metric memory
```

```text
Node pve1: last day, averages of 30 min, from 2026-12-26 12:00:00 to 2026-12-27 11:30:00 UTC
cpu  ↑ rising, +12.0% a day
  |▂▂▂▂▂▂▂▃▃    ▄▅▅▆▆▆▇▇▇████████████▇▇▇▆▆▅▅▅▄▄▄▃▃▃|
  min 8.0%, average 23.8%, max 38.0% at 2026-12-27 01:30:00, last 10.3%, data in 91.7% of the period
memory  ↑ rising, +983 MB a day
  |█████████    ███████████████████████████████████|
  min 9.0 GB (56.3%), average 9.5 GB (59.3%), max 9.9 GB (62.1%) at 2026-12-27 11:30:00, last 9.9 GB (62.1%), total 16 GB, data in 91.7% of the period
```

O espaço no gráfico é um trecho sem dado: o nó ficou desligado por duas horas. O processador chegou a 38% de madrugada. Ache a máquina que mais o usou na semana:

```bash
setupvibe linux proxmox metrics top --timeframe week
```

```text
cpu, last week, by the average
VMID  NAME  TYPE  NODE  CORES  AVERAGE  MAX    USE
100   web   vm    pve1  4      51.1%    78.1%  ████████████████████
200   db    lxc   pve2  2      8.5%     11.0%  ███
! 1 guest left out: no data in the period.
```

A primeira é a VM `100`, `web`. Abra o histórico dela, para saber se o uso é constante ou vem em picos:

```bash
setupvibe linux proxmox metrics guest 100 --timeframe week --metric cpu
```

```text
VM 100 web on pve1, running: last week, averages of 3 h 0 min, from 2026-12-20 12:00:00 to 2026-12-27 09:00:00 UTC
cpu  → stable
  |    ██▇▅▃▃▄▇██▇▅▃▃▄▇██▇▅▃▃▄▇██▇▅▃▃▄▇██▇▅▃▃▄▇██▇▅▃▃▄▇██▇▅|
  min 21.9%, average 51.1%, max 78.1% at 2026-12-21 03:00:00, last 39.5%, data in 92.9% of the period
```

O uso sobe e desce todo dia, sem crescer de um dia para o outro. Por fim, veja quando o armazenamento dos backups enche:

```bash
setupvibe linux proxmox metrics forecast --storage backups
```

```text
STORAGE  NODE  USE                     GROWTH        FORECAST
backups  pve2  900 GB / 1000 GB (90%)  +10 GB a day  ! 10 days to 100%, about 2027-01-06
This is an estimate from a straight line over the history, and it may be wrong.
```

Faltam cerca de dez dias, se o ritmo continuar. Apague backups antigos com `proxmox backup remove` ou guarde menos cópias, com a retenção de `proxmox backup job update`.

### Privilégios para o histórico

| O que ler | Privilégio | Caminho |
| --- | --- | --- |
| um nó | `Sys.Audit` | `/nodes/<nó>` |
| uma máquina e os maiores consumidores | `VM.Audit` | `/vms/<vmid>` |
| um armazenamento e a previsão | `Datastore.Audit` ou `Datastore.AllocateSpace` | `/storage/<armazenamento>` |

O papel `SetupVibe`, de [Criar o token com a permissão mínima](#criar-o-token-com-a-permissão-mínima), já tem os três. Para só consultar, bastam `Sys.Audit`, `VM.Audit` e `Datastore.Audit` em `/`.

### O histórico pela TUI, pela web, pela API e por agentes

Na TUI, a tecla `%` abre o histórico do que está selecionado, com as partes **Uso**, **Maiores consumidores** e **Previsão**. Na web, ele está em três lugares: na aba **Histórico** da página do nó, em **Uso ao longo do tempo** na página da máquina e na seção de armazenamentos de `/proxmox`, com a previsão. A API tem cinco leituras em `/api/v1/proxmox/:connection/metrics/`.

No MCP, `proxmox_metrics` traz só o resumo e a tendência, para não encher a conversa. O agente pede os pontos com `points`, até 120.

### Limites do histórico

- O histórico é só o do Proxmox. O SetupVibe não guarda um próprio, e o que o servidor já apagou não volta.
- Enviar as métricas para um servidor externo, como InfluxDB ou Graphite, fica na interface do Proxmox.
- Não há alertas nem notificações: consulte a previsão quando quiser saber.
- Exportar o histórico para um arquivo e comparar dois períodos ficam de fora. `--json` traz os pontos para outra ferramenta.
- Um nó offline não é lido, nem as máquinas dele.

## Pools, etiquetas e ações em grupo

Quando o servidor cresce, operar uma máquina por vez cansa e aumenta a chance de erro. O Proxmox oferece duas formas de agrupar VMs e containers: **pools de recursos** e **etiquetas**.

| Recurso | Como funciona | Quando usar |
| --- | --- | --- |
| pool de recursos | cada máquina pertence a um único pool por vez; um pool também reúne armazenamentos e soma CPU, memória e disco | separar clientes, projetos ou ambientes e aplicar permissões em `/pool/<nome>` |
| etiqueta (`tag`) | uma máquina pode ter várias etiquetas ao mesmo tempo (`web`, `db`, `staging`), com cores opcionais do datacenter | cruzar grupos por função, filtrar com `proxmox guests --tag` e agir sobre conjuntos flexíveis |

### Roteiro seguro: simular, conferir, executar

Antes de agir sobre várias máquinas, siga sempre três passos:

1. **Simule com `--dry-run` ou `proxmox bulk plan`.** Nada muda no servidor. O plano lista cada máquina alvo (em ordem de boot, depois por VMID), avisos de proteção ou HA e todas as máquinas excluídas com o motivo.
2. **Confira a lista e a contagem.** Verifique se não há máquinas extras nem falta nenhuma. Em ações destrutivas (`shutdown`, `stop`, `reboot`, `suspend`), anote o total de alvos do plano.
3. **Execute com a confirmação exigida.** Para ligar um grupo, passe `--yes`. Para desligar, parar, reiniciar ou suspender em grupo, passe `--confirm-count <quantidade>`. Para remover um pool vazio ou desligar/migrar um nó inteiro, passe `--confirm-name <nome>`.

```bash
setupvibe linux proxmox bulk plan shutdown --tag teste
setupvibe linux proxmox bulk shutdown --tag teste --dry-run
setupvibe linux proxmox bulk shutdown --tag teste --confirm-count 3
```

### Regras importantes de seleção e execução

- **`proxmox node guests start` só liga máquinas com início automático (`onboot`)**, a menos que você passe `--force`. Sem `--force`, o Proxmox ignora máquinas sem `onboot` ligado.
- **Máquina pausada (`paused`) não entra em `start`.** Em `proxmox bulk start`, máquinas pausadas ficam fora do plano; para retomá-las, use `proxmox guest resume`.
- **VMID que não existe é recusado.** Passar um número inexistente em `--vmid` interrompe o comando antes de enviar qualquer escrita.
- **Na TUI, na web e na API, a execução trata só das máquinas do plano.** Se a lista mudou, a API recusa com HTTP `409` (`plan_mismatch`) e você gera o plano de novo. Na CLI, cada comando refaz a seleção: as ações que desligam recusam quando a quantidade é diferente da digitada (código `2`), e repetir `--vmid` com cada máquina garante que só elas entram. Modelos nunca entram em ações em grupo.

### Privilégios para pools, etiquetas e ações em grupo

| Operação | Privilégio | Caminho |
| --- | --- | --- |
| listar e detalhar pools | `Pool.Audit` | `/pool` ou `/pool/<pool>` |
| criar, editar comentário, pôr/tirar membros e remover pool | `Pool.Allocate` (e `VM.Allocate` para guests) | `/pool/<pool>` |
| listar etiquetas, seleção e máquinas | `VM.Audit` e `Sys.Audit` | `/vms` e `/` |
| pôr e tirar etiquetas | `VM.Config.Options` (e `Sys.Modify` em `/` se o datacenter restringir etiquetas livres) | `/vms/<vmid>` |
| ações em grupo e ligar/desligar nó inteiro | `VM.PowerMgmt` | `/vms/<vmid>` ou `/` |
| migrar todas as máquinas de um nó | `VM.Migrate` (e `Datastore.AllocateSpace` com `--with-local-disks`) | `/` |

### Grupos pela TUI, pela web, pela API e por agentes

Na TUI, `#` abre o painel **Grupos** (Pools e Etiquetas), `Space` e `*` fazem seleção múltipla na lista de máquinas, `@` edita etiquetas e `S`, `s`, `x`, `R`, `z` executam ações em grupo; na aba **Resumo** do nó, `S`, `x` e `m` agem sobre o nó inteiro. Na web, a seção **Grupos** em `/proxmox` e a seleção múltipla da lista de máquinas oferecem as mesmas ações. A API expõe cinco rotas de leitura (`/api/v1/proxmox/:connection/{pools,pools/detail,tags,tags/detail,bulk/selection}`) e quinze operações em `/api/v1/operations`.

No MCP, `proxmox_groups` faz leituras e `proxmox_groups_action` cria/edita pools, gerencia membros, edita etiquetas e liga grupos (sempre em `dry_run: true` por padrão). Desligar, parar, reiniciar ou suspender em grupo, remover pool e ações de nó inteiro ficam fora do MCP: exigem confirmação digitada por uma pessoa na CLI, na TUI ou na web.

## Acesso

O Proxmox decide quem entra e o que cada um pode. `proxmox access` lê e muda esse controle, para você criar o acesso de uma pessoa ou de outra ferramenta sem abrir a interface dele.

| Palavra | O que é |
| --- | --- |
| usuário | uma pessoa ou um programa com conta, escrito com o realm: `ana@pve` |
| realm | de onde vem a conta. `pve` guarda a senha no Proxmox, `pam` usa os usuários do sistema de cada nó, e os outros usam um servidor externo |
| grupo | um conjunto de usuários, que recebe a permissão uma vez: `ops` |
| privilégio | uma ação que o Proxmox permite, como `VM.PowerMgmt` |
| papel | um conjunto de privilégios com nome, como `PVEAuditor` ou o seu `Operador` |
| token | o acesso de um programa em nome de um usuário, sem a senha dele: `ana@pve!painel` |
| permissão | um papel, num caminho, para um usuário, grupo ou token |
| permissão efetiva | o que vale de fato num caminho, depois de somar tudo |

Usuário e token novos não podem nada. É a permissão que libera, e o caminho diz onde: `/` é o servidor inteiro, `/vms/100`, uma máquina, e `/storage/local`, um armazenamento. Ela vale também abaixo do caminho, a menos que você use `--no-propagate`.

Três regras do Proxmox explicam quase toda surpresa:

- Um caminho mais fundo vale no lugar do de cima. Um papel em `/vms/100` substitui ali o que a mesma pessoa tem em `/vms`.
- No mesmo caminho, o que é dado ao usuário vale no lugar do que vem dos grupos dele.
- Um token com privilégios separados só pode o que foi dado a ele **e** que o usuário dele também pode.

Por isso `proxmox access acl list` mostra o que foi dado, e `proxmox access permissions`, o que vale.

### Dar acesso a outra ferramenta

Um painel de casa precisa ver as máquinas e ligá-las. Crie um papel só com isso e um usuário sem senha, que serve apenas ao token:

```bash
setupvibe linux proxmox access role create Operador --privs VM.Audit,VM.PowerMgmt --yes
setupvibe linux proxmox access user create ana@pve --comment Painel --yes
setupvibe linux proxmox access token create ana@pve painel --yes
```

O terceiro command mostra `<segredo mostrado uma vez>`. Copie na hora para a configuração da ferramenta. Quando o token é para o próprio SetupVibe, use `--save-connection casa2`: o segredo vai direto para o cofre e não aparece.

Agora dê o papel ao usuário e ao token em `/vms`. Os dois precisam dele, porque os privilégios do token são separados:

```bash
setupvibe linux proxmox access acl grant --path /vms --role Operador --user ana@pve --yes
setupvibe linux proxmox access acl grant --path /vms --role Operador --token 'ana@pve!painel' --yes
setupvibe linux proxmox access permissions --subject 'ana@pve!painel' --path /vms
```

As aspas simples evitam que o shell interprete o `!`.

### Dar acesso a uma pessoa

Ana vai cuidar só da máquina 100. Ponha a senha numa variável, sem escrevê-la no command, crie o usuário e dê o papel nesse caminho:

```bash
read -rs ANA_PASSWORD
printf '%s' "$ANA_PASSWORD" | setupvibe linux proxmox access user create ana@pve --firstname Ana --password-stdin --yes
unset ANA_PASSWORD
setupvibe linux proxmox access acl grant --path /vms/100 --role Operador --user ana@pve --yes
setupvibe linux proxmox access permissions --subject ana@pve --path /vms/100
```

A última linha precisa mostrar `VM.Audit` e `VM.PowerMgmt`. Para um acesso temporário, acrescente `--expire 2027-12-31` na criação. Para suspender, use `proxmox access user set ana@pve --disable`, que desliga também os tokens.

### Senhas e segredos

- A senha entra pela entrada padrão ou por uma variável, só na criação e só no realm `pve`. Ela vai para o Proxmox e não fica em log, plano nem resposta.
- O Proxmox não aceita a troca de senha vinda de um token. Use a interface dele ou `pveum passwd` no nó.
- Numa conexão local, a senha é recusada: ela apareceria na lista de processos do nó.
- O segredo de um token aparece uma única vez. Perdido, só resta remover o token e criar outro.
- O agente não vê nada disso. O MCP não recebe senha e não cria token. Na API, os dois pedem a sessão da web e não passam pelo histórico de operações.

### O que o SetupVibe protege

- O usuário e o token da conexão nunca são removidos nem desligados, e o `root@pam` também não.
- Uma mudança que pode tirar o acesso do SetupVibe ao servidor pede `--allow-self`, o nome da conexão digitado na TUI ou uma chave na web. O MCP nunca a executa.
- Um papel em uso não sai, e os que vêm com o Proxmox não mudam.
- Quando o token não enxerga tudo, a lista avisa que pode estar incompleta.

### Privilégios para mudar o acesso

O papel do dia a dia, da seção [Criar o token com a permissão mínima](#criar-o-token-com-a-permissão-mínima), lê o acesso, mas não o muda. Cada operação pede:

| Operação | Privilégio | Caminho |
| --- | --- | --- |
| ver todos os usuários, grupos e tokens | `Sys.Audit` | `/access/groups` |
| ver todas as permissões e as efetivas de outra pessoa | `Sys.Audit` | `/access` |
| ver papéis e o acesso da própria conexão | nenhum | – |
| criar ou remover um usuário | `Realm.AllocateUser` e `User.Modify` | `/access/realm/<realm>` e `/access/groups` |
| alterar um usuário | `User.Modify` | `/access/groups` |
| criar, alterar ou remover um grupo | `Group.Allocate` | `/access/groups` |
| criar, alterar ou remover um papel | `Sys.Modify` | `/access` |
| criar, alterar ou remover um token | `User.Modify` | `/access/groups` |
| deixar um token com todos os privilégios do usuário | também `Realm.AllocateUser` e `Permissions.Modify` | `/access/realm/<realm>` e `/` |
| dar ou tirar uma permissão | `Permissions.Modify` | o caminho da permissão |

Quem pode dar permissões em `/` pode tudo, inclusive para si. Prefira uma conexão separada, usada só para isso. No nó, como root, crie um token `acesso` e guarde-o como outra conexão:

```bash
pveum role add SetupVibeAcesso --privs "Sys.Audit Sys.Modify User.Modify Group.Allocate Realm.AllocateUser Permissions.Modify"
pveum user token add root@pam acesso
pveum acl modify /access --tokens 'root@pam!acesso' --roles SetupVibeAcesso
pveum acl modify /vms --tokens 'root@pam!acesso' --roles SetupVibeAcesso
```

Com `/vms`, essa conexão dá permissões só nas máquinas. Um token do `root@pam` não muda o próprio `root@pam` nem os tokens dele: o Proxmox guarda isso para quem entrou como `root@pam`.

### Limites do acesso

Mudar senhas, cadastrar realms, exigir o segundo fator e trocar o segredo de um token que já existe ficam na interface do Proxmox. O Proxmox não confere se a máquina de um caminho existe, então confira o número antes de dar a permissão.

## Firewall

O Proxmox tem um firewall próprio, que decide o que entra e o que sai de cada nó e de cada máquina. `proxmox firewall` lê e muda esse firewall sem abrir a interface dele.

### Os três níveis

| Nível | O que protege | Como escolher |
| --- | --- | --- |
| datacenter | todos os nós, com as mesmas regras, e guarda o que os outros níveis usam | sem opção |
| nó | só aquele nó, com regras lidas antes das do datacenter | `--node pve1` |
| máquina | só aquela VM ou container, com regras e políticas próprias | `--guest 100` |

O firewall do datacenter é a chave geral: desligado, nenhuma regra vale em nenhum nível. Ligado, cada nó e cada máquina ainda tem a própria chave. Num Proxmox recém-instalado, a do nó vem ligada, e as do datacenter e das máquinas, desligadas. As regras do datacenter protegem os nós, e não o que chega às máquinas.

### As palavras do firewall

| Palavra | O que é |
| --- | --- |
| regra | diz o sentido (`in` ou `out`), a ação (`ACCEPT` aceita, `DROP` descarta sem avisar, `REJECT` recusa e avisa) e o que ela casa |
| ordem | o Proxmox lê de cima para baixo, e a primeira regra que casa decide |
| política | o que acontece com o que nenhuma regra decide. O padrão é `DROP` na entrada e `ACCEPT` na saída. O nó usa as do datacenter |
| macro | um serviço com as portas prontas, como `SSH` ou `HTTPS` |
| grupo de segurança | regras com um nome, usadas em vários lugares: `web` |
| alias | um nome para um endereço ou uma rede |
| conjunto de IP | vários endereços sob um nome, escrito com `+` na regra: `+gerencia` |
| opção `firewall` da placa | sem ela, as regras da máquina não alcançam aquela placa de rede |

Uma máquina tem ainda cinco opções: `dhcp` a deixa receber endereço, `ipfilter` e `macfilter` só deixam sair com os endereços IP e MAC dela, `ndp` libera a descoberta de vizinhos do IPv6, e `radv`, o anúncio de roteador IPv6.

### As duas proteções

**Gerência coberta.** O SetupVibe e a interface do Proxmox usam a porta 8006. Se ela fecha, só o console do servidor a reabre. Por isso o SetupVibe procura uma regra de entrada ligada que aceite essa porta com certeza, no datacenter ou no nó:

- ela vem antes de qualquer regra que barre a porta;
- ela não limita interface, destino nem porta de origem;
- ela não tem origem, ou a origem contém o endereço de onde o SetupVibe chega.

O Proxmox aceita sozinho as portas 8006 e 22 de quem está no conjunto `management` e na rede local do nó. O SetupVibe não conta com isso: quem chega pela Tailscale, por exemplo, está em outra rede e fica de fora. Crie a regra.

Sem ela, a mudança que pode fechar a porta é recusada, com o command da regra que falta. Isso vale para ligar o firewall, mudar a política de entrada e mexer nas regras, nos aliases e nos conjuntos que sustentam a gerência. Quem sabe o que faz segue com `--allow-lockout`, com o nome da conexão digitado na TUI ou com uma chave na web. O MCP só mostra o plano: um agente que se tranca do lado de fora não consegue voltar. Na conexão local, que não usa a porta, a recusa vira aviso.

O SetupVibe só conhece o próprio endereço quando a conexão usa um IP de uma rede desta máquina. Fora disso, uma regra com origem aparece como não coberta. Confira você mesmo se a rede está certa antes de usar `--allow-lockout`.

**Lista que mudou.** Uma regra não tem nome, só posição. Se alguém insere outra enquanto você lê, a de número 3 já não é a mesma. `rule list --json` traz o `digest`, um código da lista inteira. Passe esse código em `--expect`, e o SetupVibe recusa a mudança quando a lista já é outra. A TUI, a web e o agente fazem isso por você.

### Ligar o firewall do datacenter com segurança

Este exemplo libera a gerência para a rede `10.0.0.0/24`. Troque pela rede de onde o SetupVibe chega e deixe o console do nó à mão.

```bash
setupvibe linux proxmox firewall ipset create gerencia --yes
setupvibe linux proxmox firewall ipset add gerencia 10.0.0.0/24 --yes
setupvibe linux proxmox firewall rule add --direction in --action ACCEPT --proto tcp --dport 8006 --source +gerencia --yes
setupvibe linux proxmox firewall rule add --direction in --action ACCEPT --macro SSH --source +gerencia --yes
setupvibe linux proxmox firewall show
```

A linha `Port 8006` precisa dizer que a porta está coberta, e `Port 22` mostra o mesmo para o SSH. Se o motivo mostrado é só que o endereço do SetupVibe não é conhecido, confira a rede e acrescente `--allow-lockout` ao ligar. Agora ligue:

```bash
setupvibe linux proxmox firewall options set --enable --dry-run
setupvibe linux proxmox firewall options set --enable --yes
```

### Abrir só a porta 443 de uma máquina

Crie o grupo, ponha a regra nele e use o grupo na VM `100`:

```bash
setupvibe linux proxmox firewall group create web --yes
setupvibe linux proxmox firewall rule add --group web --direction in --action ACCEPT --proto tcp --dport 443 --yes
setupvibe linux proxmox firewall rule add --use-group web --guest 100 --yes
```

Agora ligue o firewall da máquina. A política de entrada dela passa a valer e fecha o resto, inclusive o SSH: se você entra por ele, crie antes a regra com `--macro SSH`.

```bash
setupvibe linux proxmox firewall options set --guest 100 --enable --yes
setupvibe linux proxmox firewall show --guest 100
setupvibe linux proxmox guest nic set 100 --nic net0 --firewall true --yes
```

O `show` avisa se o firewall do datacenter está desligado e quais placas não têm a opção `firewall`. O último command só é preciso para uma placa citada nesse aviso. Para abrir a 443 em outra máquina, basta usar o mesmo grupo nela.

### Perder o acesso e voltar

Entre no console do nó, como root, e pare o firewall:

```bash
pve-firewall stop
```

O serviço põe as regras de volta quando inicia. Antes disso, escreva `enable: 0` na seção `[OPTIONS]` de `/etc/pve/firewall/cluster.fw`, que desliga o firewall no cluster inteiro. Rode `pve-firewall start`, crie a regra de gerência e ligue de novo.

### Privilégios para o firewall

| Operação | Privilégio | Caminho |
| --- | --- | --- |
| ler o datacenter, os aliases e os conjuntos, e as regras de um grupo | `Sys.Audit` | `/` |
| listar os grupos e as macros | nenhum | – |
| mudar o datacenter, os grupos, os aliases e os conjuntos | `Sys.Modify` | `/` |
| ler um nó | `Sys.Audit` | `/nodes/<nó>` |
| mudar um nó | `Sys.Modify` | `/nodes/<nó>` |
| ler o log de um nó | `Sys.Syslog` | `/nodes/<nó>` |
| ler uma máquina, com os aliases e os conjuntos dela | `VM.Audit` | `/vms/<vmid>` |
| mudar uma máquina, com os aliases e os conjuntos dela | `VM.Config.Network` | `/vms/<vmid>` |
| ler o log de uma máquina | `VM.Console` | `/vms/<vmid>` |

Para mudar, dê também o privilégio de ler. O papel do dia a dia já lê os três níveis e muda o firewall das máquinas. `Sys.Modify` em `/` alcança mais do que o firewall, como a rede dos nós, então prefira um token só para isso, guardado como outra conexão:

```bash
pveum role add SetupVibeFirewall --privs "Sys.Audit Sys.Modify Sys.Syslog VM.Audit VM.Config.Network VM.Console"
pveum user token add root@pam firewall
pveum acl modify / --tokens 'root@pam!firewall' --roles SetupVibeFirewall
```

O Proxmox esconde do token as máquinas que ele não pode ver. Ao remover um grupo, um alias ou um conjunto, use um token que enxergue todas, ou o uso numa máquina escondida não aparece no plano.

## Cluster e alta disponibilidade

Um cluster junta vários servidores Proxmox numa configuração só. Cada servidor é um nó. Eles dividem usuários, armazenamentos, agendamentos e firewall, e uma máquina pode passar de um nó para outro. A alta disponibilidade usa o cluster para religar uma máquina em outro nó quando o dela falha.

```bash
setupvibe linux proxmox cluster status
setupvibe linux proxmox cluster options show
setupvibe linux proxmox ha resource list
```

### Quórum, votos e enlaces

Cada nó tem um voto. O cluster só aceita mudanças com mais da metade dos votos presentes: é o quórum. Ele impede que duas partes separadas da rede mudem coisas diferentes ao mesmo tempo.

| Nós | Votos necessários | Quantos podem faltar |
| --- | --- | --- |
| 2 | 2 | 0 |
| 3 | 2 | 1 |
| 4 | 3 | 1 |
| 5 | 3 | 2 |

Sem quórum, a configuração fica só para leitura e a alta disponibilidade para. As leituras do SetupVibe continuam e trazem um aviso. Um nó sem quórum que tem máquinas da alta disponibilidade pode reiniciar sozinho, para que elas não rodem em dois lugares.

Os nós conversam pelo corosync, e cada caminho de rede entre eles é um enlace. O primeiro é o `--link0`. Um segundo, em outra rede, assume quando o primeiro falha: é o `--link1`. O corosync usa as portas UDP 5405 a 5412 e precisa de uma rede com pouca latência.

### O que só o root faz

O Proxmox só deixa o usuário `root@pam` em pessoa criar um cluster, entrar em um e remover um nó. Um token é sempre recusado, mesmo o de `root@pam`, e nenhum privilégio muda isso.

| Operação | Conexão local | Conexão por token | MCP |
| --- | --- | --- | --- |
| criar um cluster | executa, com o nome digitado | mostra o `pvecm create` | recusa e mostra o `pvecm create` |
| entrar num cluster | mostra o `pvecm add` | mostra o `pvecm add` | recusa e mostra o `pvecm add` |
| remover um nó | executa, com o nome digitado | mostra o `pvecm delnode` | recusa e mostra o `pvecm delnode` |

A entrada nunca é enviada pelo SetupVibe. Ela pede a senha de `root` do outro nó, e o `pvesh` só a recebe como argumento, que qualquer usuário da máquina consegue ler. O `pvecm add` pede a senha no terminal. Nenhuma tela, rota da API ou tool tem um campo para ela.

### Montar um cluster de dois servidores

O exemplo junta `pve1`, que já tem máquinas, e `pve2`, recém-instalado. Confira antes:

- O nome e o endereço dos dois servidores são os definitivos, porque não mudam depois de o cluster existir.
- Os relógios estão certos, e os dois usam a mesma versão principal do Proxmox VE.
- Eles se alcançam pelas portas UDP 5405 a 5412 e pelas portas TCP 22 e 8006.
- O `pve2` não tem nenhuma VM nem container. Se tiver, faça o backup e remova antes: um nó com máquinas não entra.

1. No terminal do `pve1`, como root, cadastre o próprio nó, veja o plano e crie o cluster:

   ```bash
   setupvibe server proxmox connection add pve1 --local
   setupvibe server proxmox cluster create lab --connection pve1 --link0 10.10.0.11 --dry-run
   setupvibe server proxmox cluster create lab --connection pve1 --link0 10.10.0.11
   ```

2. Leia os dados de entrada. A resposta traz o `pvecm add` pronto, com o endereço e a impressão digital do `pve1`:

   ```bash
   setupvibe server proxmox cluster join-info --connection pve1
   ```

3. No terminal do `pve2`, como root, rode o `pvecm add` que apareceu. Ele pede a senha de `root` do `pve1`. A impressão digital abaixo é só um exemplo:

   ```bash
   pvecm add 10.10.0.11 --fingerprint AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB --link0 10.10.0.12
   ```

   A configuração do `pve2`, com armazenamentos, usuários e tokens, é trocada pela do cluster. Uma conexão por token que você tinha com ele pode parar de valer.

4. De volta ao `pve1`, confira os dois nós e o quórum:

   ```bash
   setupvibe server proxmox cluster status --connection pve1
   ```

Com dois nós, os dois votos são necessários. Se um servidor desliga, o outro continua com as máquinas dele ligadas, mas não aceita mudanças até o primeiro voltar. Para tolerar a falta de um, use três nós ou acrescente um voto externo, o QDevice, pelo terminal do Proxmox.

### Remover um nó

Leve as máquinas para outro nó ou faça o backup delas, desligue o servidor e rode, por uma conexão local num nó que fica:

```bash
setupvibe server proxmox cluster node remove pve2 --connection pve1 --dry-run
setupvibe server proxmox cluster node remove pve2 --connection pve1
```

O SetupVibe recusa o nó da própria conexão, um nó online e uma remoção sem votos suficientes. Num cluster de dois nós, desligar um já tira o quórum, e a remoção só segue pelo terminal, com `pvecm expected 1` antes do `pvecm delnode`. Nunca mais ligue o nó removido na mesma rede com a instalação antiga. Para usá-lo de novo, reinstale o Proxmox.

### Opções do datacenter

Valem para todos os nós: teclado, idioma, console, tipo e rede da migração, limites de banda, prefixo de MAC, endereço de origem dos avisos, proxy, o que fazer ao desligar um nó, notas e tarefas ao mesmo tempo. `proxmox cluster options show` separa o que foi definido do que está no padrão, e um valor vazio volta ao padrão:

```bash
setupvibe linux proxmox cluster options set --migration-network 10.10.0.0/24 --dry-run
setupvibe linux proxmox cluster options set --migration-network= --yes
```

A migração segura criptografa a memória da máquina no caminho. Com `--migration-type insecure` ela vai aberta: use só numa rede sua. O proxy não aceita usuário e senha, porque todos os que leem as opções os veriam.

### Como a alta disponibilidade age

O Proxmox chama de recurso cada máquina vigiada. Ela tem um estado pedido, que você escolhe, e um estado atual, que o Proxmox informa.

| Estado pedido | A máquina | Quando o nó dela falha |
| --- | --- | --- |
| `started` | fica ligada | é ligada em outro nó |
| `stopped` | é desligada | vai para outro nó, desligada |
| `disabled` | é desligada | fica no mesmo nó |
| `ignored` | fica como está | nada acontece |

`--max-restart` diz quantas vezes tentar no mesmo nó, e `--max-relocate`, em outros. Quando as tentativas acabam, o estado atual passa a `error`, e a máquina só sai dele quando você pede `disabled`, corrige a causa e pede `started` de novo.

Para outro nó ligar a máquina, ele precisa alcançar os discos dela, num armazenamento compartilhado. O Proxmox recomenda ao menos três nós: num cluster de dois, a falta de um tira o quórum, e a máquina não é religada.

### Pôr uma máquina na alta disponibilidade

1. Confira o quórum e veja onde estão os discos da VM 100:

   ```bash
   setupvibe linux proxmox cluster status
   setupvibe linux proxmox guest show 100
   ```

2. No Proxmox VE 8 ou anterior, crie um grupo se você tem um nó preferido:

   ```bash
   setupvibe linux proxmox ha group create principal --nodes pve1:2,pve2:1 --dry-run
   setupvibe linux proxmox ha group create principal --nodes pve1:2,pve2:1
   ```

3. Veja o plano e ponha a máquina. Sem grupo, tire o `--group`:

   ```bash
   setupvibe linux proxmox ha resource add 100 --group principal --dry-run
   setupvibe linux proxmox ha resource add 100 --group principal
   ```

4. Acompanhe até o estado atual ficar igual ao pedido:

   ```bash
   setupvibe linux proxmox ha resource show 100
   ```

O pedido padrão é `started`: se a VM estava desligada, ela liga. O plano avisa.

### Grupos de nós

| Campo | O que faz |
| --- | --- |
| nós | onde as máquinas do grupo devem rodar |
| prioridade | o número depois dos dois-pontos; o maior é o preferido |
| restrito | as máquinas só rodam nos nós do grupo e param quando nenhum está online |
| não volta | a máquina fica onde está quando o nó preferido volta |

O Proxmox VE 9 trocou os grupos por regras de afinidade. Nele, `proxmox ha group list` avisa isso, e as regras ficam na interface do Proxmox, em **Datacenter**, **HA**, **Affinity Rules**.

### Migrar ou realocar

| Command | VM ligada | Container ligado |
| --- | --- | --- |
| `proxmox ha resource migrate` | muda sem desligar | desliga e liga no outro nó |
| `proxmox ha resource relocate` | desliga e liga no outro nó | desliga e liga no outro nó |

Os dois só põem o pedido na fila da alta disponibilidade, sem tarefa para acompanhar. Leia a máquina de novo com `proxmox ha resource show` para saber quando terminou. O destino precisa estar online e, com um grupo restrito, dentro dele.

### Privilégios para o cluster

| Operação | Privilégio | Caminho |
| --- | --- | --- |
| ler o cluster, os dados de entrada e a alta disponibilidade | `Sys.Audit` | `/` |
| ler todas as opções do datacenter | `Sys.Audit` | `/` |
| mudar as opções do datacenter | `Sys.Modify` e `Sys.Audit` | `/` |
| pôr, alterar, tirar, migrar e realocar máquinas, e mudar grupos | `Sys.Console` e `Sys.Audit` | `/` |
| ver o nome e o estado das máquinas | `VM.Audit` | `/vms` |
| criar um cluster, entrar em um e remover um nó | só `root@pam` em pessoa | – |

Sem `Sys.Audit`, o Proxmox entrega só uma parte das opções do datacenter e não acusa erro. A leitura avisa, e a mudança é recusada.

`Sys.Console` em `/` abre também o shell de todos os nós, e `Sys.Modify` muda a rede e o firewall. Use um token só para isso, guardado como outra conexão:

```bash
pveum role add SetupVibeCluster --privs "Sys.Audit Sys.Modify Sys.Console VM.Audit"
pveum user token add root@pam cluster
pveum acl modify / --tokens 'root@pam!cluster' --roles SetupVibeCluster
```

## Console

O console leva você a uma máquina que não responde pela rede. Há dois tipos:

- **De texto:** abre no seu terminal, pela CLI ou pela TUI.
- **Gráfico:** abre no navegador, na interface do Proxmox, que pede o login dela. O SetupVibe mostra o endereço.

| Onde | Console de texto | Endereço no navegador |
| --- | --- | --- |
| Container | sim | console de texto |
| VM com porta serial | sim | console gráfico |
| VM sem porta serial | não | console gráfico |
| Nó | shell do nó | shell do nó |

A máquina precisa estar ligada, e um modelo não liga. O nó precisa estar online.

```bash
setupvibe linux proxmox guest console 200
setupvibe linux proxmox node console pve1
setupvibe linux proxmox guest console 100 --link
```

A sessão ocupa o terminal inteiro. A tecla de saída aparece antes de ela abrir, e no fim o terminal volta ao normal:

| Conexão | Tecla de saída |
| --- | --- |
| API | `Ctrl+]` |
| Local, numa VM | `Ctrl+O` |
| Local, num container | `Ctrl+A` e depois `q`; com `cmode: shell`, `exit` |

Sair do console não encerra a conta em que você entrou na máquina. Use `exit` antes. Quando a máquina fecha a sessão ou a rede cai, a mensagem é a mesma, porque o Proxmox não diz qual dos dois aconteceu.

### Qual versão do Proxmox

| O que você usa | O que precisa |
| --- | --- |
| Endereço, com `--link` | Proxmox VE 8 ou mais novo |
| Sessão numa conexão local | Proxmox VE 8 ou mais novo |
| Sessão numa conexão por token | Proxmox VE 9 atualizado, com `pve-manager` 9.0.13 e `libpve-access-control` 9.0.4 ou mais novos |

As versões anteriores recusam a sessão por token. Nelas, use `--link` ou rode o SetupVibe no próprio nó, com uma conexão local.

### Entrar num container sem chave de SSH

O console de um container pede login, e o SetupVibe não define senha. A CLI, a TUI e a web avisam disso antes de você abrir. Só um container com `cmode: shell` abre direto num shell, sem login. Num container recém-criado, crie a senha antes, a partir do nó:

1. Abra o shell do nó. Com um token, ele pede um usuário e uma senha do nó: use o root.

   ```bash
   setupvibe linux proxmox node console pve1
   ```

2. No nó, entre no container e crie a senha do root. O primeiro `exit` sai do container, e o segundo, do nó:

   ```bash
   pct enter 200
   passwd
   exit
   exit
   ```

3. Se a sessão ainda estiver aberta, aperte `Ctrl+]`. Depois, abra o console do container e entre como root. Se a tela vier vazia, aperte `Enter`:

   ```bash
   setupvibe linux proxmox guest console 200
   ```

Dentro dele, grave a sua chave pública em `/root/.ssh/authorized_keys` para usar SSH da próxima vez.

### Abrir o console gráfico de uma VM

Use este caminho para instalar um sistema ou quando a VM não tem porta serial:

1. Ligue a VM e peça o endereço:

   ```bash
   setupvibe linux proxmox guest start 100 --yes
   setupvibe linux proxmox guest console 100 --link
   ```

2. Abra no navegador o endereço da linha `Address`.
3. Entre com um usuário do Proxmox. O token do SetupVibe não serve aqui.

Numa conexão local, o endereço usa o IP que o cluster informa. Se ele não informa nenhum, abra a interface do Proxmox pelo endereço que você já usa.

### Dar um console de texto a uma VM

O console de texto passa por uma porta serial. No terminal do nó, como root, crie a porta:

```bash
qm set 100 --serial0 socket
```

Dentro da VM, acrescente `console=ttyS0` aos parâmetros do kernel. Depois, desligue a VM e ligue de novo: a porta só aparece num início completo.

### Por que só no terminal

Uma sessão pertence a uma pessoa num terminal. A API, o MCP e a web não abrem sessão nem enviam teclas: entregam o endereço e o command para você rodar. O Proxmox cria um tíquete para cada sessão, e quem o tem entra na máquina. O SetupVibe o guarda só na memória enquanto a sessão dura, e ele não aparece na tela, nos registros nem na conversa com um agente.

### Quando o console não abre

| O que acontece | Causa | O que fazer |
| --- | --- | --- |
| o Proxmox recusa a sessão por token | a versão do nó é anterior à que aceita token | atualize o nó, use `--link` ou uma conexão local |
| a sessão sai com `lacks permission` | falta `VM.Console` na máquina ou `Sys.Console` no nó | dê o privilégio ao [token](#criar-o-token-com-a-permissão-mínima) |
| a VM não tem console de texto | falta a porta serial | [crie a porta](#dar-um-console-de-texto-a-uma-vm) ou use `--link` |
| a tela fica preta ou sem prompt | o prompt já tinha passado, ou o sistema não escreve na porta serial | aperte `Enter`; se nada aparece, use `--link` |
| o shell do nó ou o container pede login | o console entra pelo login da máquina | use uma conta dela; num container novo, [crie a senha](#entrar-num-container-sem-chave-de-ssh) |
| `The console needs an interactive terminal` | a entrada ou a saída não é um terminal, como num script | rode num terminal, use `ssh -t` ou peça `--link` |
| a máquina está em outro nó | uma conexão local só alcança o próprio nó | rode no nó da máquina ou conecte por token |
| `There is no address` | a conexão local não soube o IP do nó | abra a interface do Proxmox pelo endereço que você já usa |

## Snapshots

Um snapshot guarda o estado da máquina num momento. Crie um antes de uma atualização e, se algo der errado, volte a ele:

```bash
setupvibe linux proxmox snapshot create 100 antes-upgrade --yes
setupvibe linux proxmox snapshot list 100
setupvibe linux proxmox snapshot rollback 100 antes-upgrade --confirm antes-upgrade
```

Voltar descarta tudo o que mudou depois do snapshot. Com `--vmstate`, o snapshot de uma VM ligada guarda também a memória, e a VM volta ligada. Sem a memória, a máquina fica desligada depois da volta. Container não guarda memória.

O armazenamento precisa aceitar snapshots, como LVM-thin, ZFS e discos `qcow2`. O snapshot fica no mesmo armazenamento da máquina: se o disco falhar, os dois se perdem. Ele não substitui um [backup](#backups). Apague os que não servem mais, porque eles ocupam espaço conforme a máquina muda.

## Backups

Um backup é uma cópia completa da máquina, guardada num armazenamento que você escolhe. Ele recupera a máquina mesmo depois de apagada. Guarde-o fora do disco da máquina, como num NFS ou num Proxmox Backup Server.

```bash
setupvibe linux proxmox backup create 100 --storage local --dry-run
setupvibe linux proxmox backup create 100 --storage local --notes 'antes do upgrade' --yes
setupvibe linux proxmox backup list --vmid 100
```

`--mode` escolhe o que acontece com a máquina durante a cópia:

| Modo | O que acontece | Quando usar |
| --- | --- | --- |
| `snapshot` | a máquina segue funcionando | quase sempre; é o padrão |
| `suspend` | a máquina congela por um tempo | os dados não podem mudar no meio da cópia |
| `stop` | a máquina fica desligada durante a cópia | você quer a cópia mais segura e aceita ficar fora do ar |

Um backup novo não apaga os antigos. Se o armazenamento tiver um limite de backups e ele já foi atingido, o Proxmox recusa o novo: apague um antigo ou aumente o limite. Com `--protected`, ninguém apaga o backup até a [proteção ser tirada](#notas-e-proteção).

Cada backup tem um volume, como `local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst`. É ele que identifica o backup ao restaurar e ao apagar:

```bash
setupvibe linux proxmox backup remove local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --dry-run
setupvibe linux proxmox backup remove local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --confirm local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst
```

## Agendamentos de backup

Um agendamento faz os backups sozinho, no horário que você escolher. Ele fica no Proxmox e roda mesmo com o SetupVibe fechado.

```bash
setupvibe linux proxmox backup job create --schedule 'mon..fri 02:00' --storage pbs --vmid 100,200 --keep-daily 7 --keep-weekly 4 --dry-run
setupvibe linux proxmox backup job create --schedule 'mon..fri 02:00' --storage pbs --vmid 100,200 --keep-daily 7 --keep-weekly 4 --yes
setupvibe linux proxmox backup job list
setupvibe linux proxmox backup job show backup-1a2b3c4d-5e6f
```

O horário segue o relógio do servidor e usa o formato de calendário do Proxmox, com os dias em inglês:

| Horário | Quando roda |
| --- | --- |
| `daily` | todo dia à meia-noite |
| `02:00` | todo dia às 2h |
| `mon..fri 02:00` | de segunda a sexta, às 2h |
| `sat 03:00` | todo sábado às 3h |

Escolha as máquinas de uma destas formas:

| Option | O que entra no backup |
| --- | --- |
| `--vmid 100,200` | só as máquinas citadas |
| `--all` | todas, inclusive as criadas depois; `--exclude` deixa algumas de fora |
| `--pool producao` | as que estiverem no pool do Proxmox |

Com `--node`, o agendamento roda só naquele nó, e as máquinas dos outros ficam sem esse backup.

Para mudar o horário, desligar por um tempo ou apagar:

```bash
setupvibe linux proxmox backup job update backup-1a2b3c4d-5e6f --schedule 'sat 03:00' --yes
setupvibe linux proxmox backup job update backup-1a2b3c4d-5e6f --disable --yes
setupvibe linux proxmox backup job remove backup-1a2b3c4d-5e6f --confirm backup-1a2b3c4d-5e6f
```

Desligado, o agendamento fica guardado e não roda no horário. Apagar um agendamento mantém os backups já feitos.

### Rodar um agendamento agora

Antes de uma mudança grande, você pode fazer os backups do agendamento sem esperar o horário:

```bash
setupvibe linux proxmox backup job run backup-1a2b3c4d-5e6f --dry-run
setupvibe linux proxmox backup job run backup-1a2b3c4d-5e6f --yes
setupvibe linux proxmox backup job run backup-1a2b3c4d-5e6f --node pve1 --yes
```

O plano mostra as máquinas de cada nó e o que fica de fora, como as de um nó offline. Os nós rodam um por vez. Se um falhar, os outros rodam mesmo assim, e o resultado diz o que aconteceu em cada um. O horário não muda, e um agendamento desligado continua desligado.

A retenção vale também aqui: os backups que passam dela são apagados, menos os protegidos. O SetupVibe espera até 14400 segundos por nó. Depois disso, o backup continua no Proxmox.

### Retenção

A retenção diz quantos backups de cada máquina guardar. A cada execução, o Proxmox apaga os que passam dela, menos os protegidos.

| Option | O que fica |
| --- | --- |
| nenhuma `--keep-*` | o que a retenção do armazenamento mandar |
| `--keep-last 3` | os 3 backups mais novos |
| `--keep-daily 7` | o mais novo de cada um dos 7 dias mais recentes com backup |
| `--keep-weekly 4` | o mais novo de cada uma das 4 semanas mais recentes com backup |
| `--keep-all` | todos; o espaço usado só cresce |

Há também `--keep-hourly`, `--keep-monthly` e `--keep-yearly`, e as regras podem ser somadas. Ao alterar um agendamento, cada `--keep-*` muda só aquela regra. `--clear retention` tira todas e volta à retenção do armazenamento.

### Notas e proteção

Proteja o backup que a retenção não pode apagar, como o de antes de uma troca de disco:

```bash
setupvibe linux proxmox backup update local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --notes 'antes da troca de disco' --protected true --yes
setupvibe linux proxmox backup update local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --protected false --confirm local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst
```

Tirar a proteção pede o volume de novo, porque a próxima execução de um agendamento já pode apagar o backup.

### Máquinas sem backup agendado

```bash
setupvibe linux proxmox backup uncovered
```

A lista traz as máquinas que não estão em nenhum agendamento. O Proxmox conta também os agendamentos desligados: a máquina que só está num deles não aparece aqui e segue sem backup. Confira o estado com `proxmox backup job list`.

## Restauração

| Forma | O que acontece | O que pede |
| --- | --- | --- |
| Máquina nova | recebe o próximo ID livre, ou o de `--vmid`, e endereços MAC novos; a original não muda | confirmação |
| Por cima, com `--force` | a máquina desligada que tem o ID perde os discos atuais e volta ao que estava no backup | o número da máquina em `--confirm` |

```bash
setupvibe linux proxmox backup restore local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --dry-run
setupvibe linux proxmox backup restore local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --storage local-lvm --yes
setupvibe linux proxmox backup restore local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --vmid 100 --force --confirm 100
```

A máquina nova traz a configuração guardada, inclusive um IP fixo. Confira a rede antes de ligar as duas. Ao restaurar um container, informe `--storage`: sem ele, o Proxmox usa o armazenamento padrão, que muitas vezes não aceita discos de container.

O SetupVibe espera o backup e a restauração por 1800 segundos. Passado esse tempo, a tarefa continua no Proxmox: acompanhe pelo UPID em vez de repetir o pedido.

## Clone

| Tipo | Origem | O que acontece com os discos |
| --- | --- | --- |
| Completo | qualquer máquina | são copiados inteiros, e a máquina nova não depende da original |
| Ligado | só um modelo | a máquina nova usa os discos do modelo e guarda só as diferenças |

Um modelo usa o clone ligado por padrão, e as outras máquinas, o completo. Sem `--newid`, a máquina nova recebe o próximo ID livre. Num cluster, `--target` escolhe o nó.

```bash
setupvibe linux proxmox guest clone 100 --name web-02 --dry-run
setupvibe linux proxmox guest clone 100 --name web-02 --yes
```

O SetupVibe espera a cópia por 600 segundos. Passado esse tempo, o clone continua no Proxmox: acompanhe a tarefa pelo UPID em vez de repetir o pedido. A cópia traz a mesma configuração do original, então confira o endereço IP antes de ligar as duas.

## Migração

A migração leva a máquina para outro nó do mesmo cluster:

| Máquina | Como muda |
| --- | --- |
| VM ligada | continua ligada durante a mudança |
| Container ligado | desliga no nó atual e liga de novo no nó novo |
| Desligada | muda desligada e continua desligada |

```bash
setupvibe linux proxmox guest migrate 100 --target pve2 --dry-run
setupvibe linux proxmox guest migrate 100 --target pve2 --yes
```

Um disco num armazenamento compartilhado não precisa ser copiado. Se a VM tem discos que só existem no nó atual, o plano os lista, e `--with-local-disks` aceita a cópia. `--target-storage` escolhe onde eles ficam no nó novo. Uma VM com uma imagem de CD local é recusada até você tirar a imagem com `proxmox guest media 100 --eject`.

Com a alta disponibilidade do Proxmox, a tarefa só pede a mudança. O resultado avisa quando a máquina ainda está no nó de origem. Para essas máquinas, veja também [Migrar ou realocar](#migrar-ou-realocar).

## Remoção

A remoção apaga a máquina, os discos e os snapshots dela, e não há como desfazer. Só uma máquina desligada pode ser removida. Veja o plano primeiro, porque ele lista os discos:

```bash
setupvibe linux proxmox guest remove 100 --dry-run
setupvibe linux proxmox guest remove 100 --confirm 100
```

Com `--purge`, a máquina sai também dos backups agendados e das réplicas, e os discos dela que nenhuma configuração cita são apagados.

## Pela API ou no próprio nó

| Modo | Quando usar | O que precisa |
| --- | --- | --- |
| API | o Proxmox está em outra máquina, na rede ou na tailnet | endereço `https`, identificador e segredo de um token |
| Local | o SetupVibe roda no próprio nó do Proxmox | o programa `pvesh`, como root ou com uma regra de sudo |

No modo API, a porta padrão é 8006. No modo local, um usuário comum precisa desta regra em `/etc/sudoers.d/`, porque o SetupVibe chama o `pvesh` com `sudo -n`, sem pedir senha:

```text
<user> ALL=(root) NOPASSWD: /usr/bin/pvesh
```

Os arquivos do nó pedem mais: `image upload` e `snippet write` usam também `mkdir`, `install`, `mv` e `rm`, `snippet show` usa `cat`, e o envio pela web ou pela API, `dd`. Liberar esses programas por `sudo` equivale a dar root ao usuário. Prefira rodar a edição Server como root no nó ou enviar as imagens por uma conexão por token.

O console é a exceção: ele roda `qm` ou `pct`, e o `sudo` pede a senha no terminal.

O serviço web usa a conta que o executa. Para o modo local funcionar na web e no MCP por HTTP, é essa conta que precisa ser root ou ter a regra.

## Criar o token com a permissão mínima

Um token de API com permissões próprias limita o que o SetupVibe alcança. Dê só os privilégios do que você vai usar. A lista vem da [documentação do Proxmox](https://pve.proxmox.com/pve-docs/chapter-pveum.html) e dos privilégios que a API dele confere em cada pedido:

| Privilégio | Para que serve |
| --- | --- |
| `VM.Audit` | ler as VMs, os containers, a configuração, o histórico de uso e o firewall deles |
| `VM.PowerMgmt` | ligar, desligar, reiniciar, suspender, retomar e parar |
| `Datastore.Audit` | ler os armazenamentos, a definição deles, o uso e o histórico, em `/storage` |
| `Sys.Audit` | ler o estado, os recursos e o histórico de uso dos nós, os serviços, as atualizações, os certificados e as tarefas deles, o firewall do datacenter e dos nós e, em `/`, o cluster, as opções do datacenter e a alta disponibilidade |
| `VM.Snapshot` | criar e apagar snapshots e voltar a eles |
| `VM.Snapshot.Rollback` | voltar a um snapshot, para um token sem `VM.Snapshot` |
| `VM.Clone` | clonar uma máquina ou um modelo |
| `VM.Backup` | fazer, listar, restaurar e apagar backups, mudar notas e proteção e rodar um agendamento |
| `VM.Console` | abrir o console de uma máquina no terminal, em `/vms/<vmid>`, e ler o log do firewall dela |
| `Sys.Console` | abrir o shell de um nó no terminal, em `/nodes/<nó>`, e mudar a alta disponibilidade, em `/` |
| `VM.Migrate` | migrar uma máquina para outro nó |
| `VM.Allocate` | criar a máquina nova do clone, da restauração ou de uma imagem de disco, converter em modelo e remover máquinas |
| `VM.Config.Disk` | criar máquinas, adicionar, aumentar, mover e remover discos, mudar a ordem de boot e migrar uma VM com `--target-storage` |
| `VM.Config.CDROM` | trocar a mídia do leitor de CD de uma VM e, com `VM.Config.Cloudinit`, adicionar ou remover a unidade de cloud-init |
| `VM.Config.Cloudinit` | mudar os campos do cloud-init, escolher os arquivos próprios, refazer a imagem e ver os metadados gerados quando há senha gravada |
| `VM.Config.CPU` | criar máquinas e mudar os núcleos |
| `VM.Config.Memory` | criar máquinas e mudar a memória e o swap |
| `VM.Config.Network` | criar máquinas, adicionar, alterar e remover placas de rede e mudar o nome de um container, e mudar o firewall de uma máquina |
| `VM.Config.HWType` | criar VMs |
| `VM.Config.Options` | criar máquinas e mudar a descrição, o início automático e o nome de uma VM |
| `Datastore.AllocateSpace` | gravar, mover e apagar discos e gravar backups no armazenamento, e também listar e apagar backups e mudar notas e proteção, importar uma imagem de disco e usar um arquivo próprio de cloud-init numa VM |
| `Sys.Modify` | mudar, aplicar e descartar a rede de um nó, agir sobre os serviços dele, ler de novo a lista e as notas de pacotes, mudar o DNS e o fuso, criar, alterar e apagar agendamentos de backup, e rodar um que tenha limite de banda, prioridade de disco ou ajuste de desempenho, e mudar o firewall, em `/` ou em `/nodes/<nó>`, e, em `/`, as opções do datacenter, inicializar discos e criar e remover pools |
| `Sys.Syslog` | ler os registros do sistema e o log do firewall de um nó, em `/nodes/<nó>` |
| `Sys.PowerMgmt` | reiniciar e desligar um nó, em `/nodes/<nó>` |
| `Datastore.AllocateTemplate` | baixar e enviar ISOs, templates e imagens de disco |
| `Datastore.Allocate` | criar, alterar e remover armazenamentos, também os dos pools, em `/storage`, apagar imagens, ver e apagar os arquivos de cloud-init, criar e alterar agendamentos no armazenamento deles e rodar um que tenha retenção própria |
| `Sys.AccessNetwork` | baixar uma imagem por endereço, no nó que baixa |
| `Pool.Audit` | ver as máquinas de um agendamento por pool |
| `SDN.Use` | ver as bridges e criar, clonar ou restaurar uma máquina com placa de rede, e mudar as placas dela, a partir do Proxmox VE 8 |

No terminal do Proxmox, crie um papel com os privilégios das ações do dia a dia, crie o token e dê o papel a ele:

```bash
pveum role add SetupVibe --privs "VM.Audit VM.PowerMgmt VM.Snapshot VM.Snapshot.Rollback VM.Clone VM.Allocate VM.Backup VM.Migrate VM.Config.Disk VM.Config.CDROM VM.Config.Cloudinit VM.Config.CPU VM.Config.Memory VM.Config.Network VM.Config.HWType VM.Config.Options Datastore.Audit Datastore.AllocateSpace Datastore.AllocateTemplate Sys.Audit SDN.Use"
pveum user token add root@pam setupvibe
pveum acl modify / --tokens 'root@pam!setupvibe' --roles SetupVibe
```

O segundo comando mostra o segredo uma única vez. Copie na hora. Para só consultar, deixe apenas `VM.Audit`, `Datastore.Audit` e `Sys.Audit`. Para consultar e controlar a energia, acrescente `VM.PowerMgmt`. No Proxmox VE 7, tire `SDN.Use` do comando, porque o privilégio não existe lá.

Com esse papel, o token já baixa templates do catálogo. Ele também envia arquivos e cria modelos. Para baixar por endereço, apagar imagens e ver ou apagar os arquivos de cloud-init, acrescente:

```bash
pveum role modify SetupVibe --append 1 --privs "Datastore.Allocate Sys.AccessNetwork"
```

No lugar de `Sys.AccessNetwork`, o Proxmox aceita `Sys.Audit` e `Sys.Modify` em `/`. `Datastore.Allocate` em `/` permite também mudar a configuração dos armazenamentos: se preferir, dê esse privilégio só em `/storage/<nome>`, com um papel à parte.

Para criar, alterar e remover armazenamentos, o Proxmox confere `Datastore.Allocate` em `/storage`. Um papel dado só em `/storage/<nome>` não basta. O papel pronto `PVEDatastoreAdmin` tem todos os privilégios `Datastore.*`:

```bash
pveum acl modify /storage --tokens 'root@pam!setupvibe' --roles PVEDatastoreAdmin
```

O SetupVibe usa também `Sys.Audit`, para os nós e os agendamentos, e `VM.Audit`, para saber quais máquinas têm disco no armazenamento. O papel `SetupVibe` já tem os dois. Sem o `VM.Audit` em `/vms`, o SetupVibe não remove um armazenamento que tem discos e pede `--force` para desligá-lo, porque não consegue saber quais máquinas os usam. Só para ler, `PVEAuditor` serve, mas as contagens de discos e backups de `proxmox storage show` podem vir menores, porque o Proxmox esconde os volumes que o token não pode usar.

Para abrir o console das máquinas no terminal, acrescente `VM.Console`. O endereço de `--link` não precisa dele:

```bash
pveum role modify SetupVibe --append 1 --privs "VM.Console"
```

O shell do nó pede `Sys.Console`. Dê esse privilégio só no nó que você vai abrir, com um papel à parte. O papel dado num caminho substitui, para ele, o que vem de `/`, então repita os privilégios `Sys.*` do papel principal, como `Sys.Audit`:

```bash
pveum role add SetupVibeShell --privs "Sys.Audit Sys.Console"
pveum acl modify /nodes/pve1 --tokens 'root@pam!setupvibe' --roles SetupVibeShell
```

Para ver a rede de um nó, bastam `Sys.Audit` e, a partir do Proxmox VE 8, `SDN.Use` ou `SDN.Audit` em `/sdn/zones/localnetwork`, que o papel acima já tem. Para criar, alterar, remover, aplicar e descartar, o token precisa de `Sys.Modify` no nó. Dê esse privilégio só nele, com um papel à parte:

```bash
pveum role add SetupVibeRede --privs "Sys.Audit Sys.Modify"
pveum acl modify /nodes/pve1 --tokens 'root@pam!setupvibe' --roles SetupVibeRede
```

Para usar também o shell do mesmo nó, acrescente `Sys.Console` a esse papel no lugar de criar outro. Para cuidar do nó inteiro, veja o papel de [Privilégios para o nó](#privilégios-para-o-nó).

Um container privilegiado pede também `Sys.Modify` em `/`. Com `--privileged` e `--nesting` juntos, o Proxmox recusa qualquer token: só o próprio `root@pam` pode, como no modo local.

Para ler os agendamentos, `Sys.Audit` basta. Para rodar um sem retenção própria, o papel acima já serve. Para criar, alterar, apagar e rodar os que têm retenção, acrescente os privilégios que faltam:

```bash
pveum role modify SetupVibe --append 1 --privs "Sys.Modify Datastore.Allocate Pool.Audit"
```

Dê esses privilégios só se for usar os agendamentos. Dados em `/`, `Sys.Modify` permite mudar a configuração dos nós, e `Datastore.Allocate`, a dos armazenamentos.

Sem `Datastore.Allocate`, a lista de arquivos de cloud-init também vem vazia, sem erro.

Um token sem `VM.Backup` ou sem `Datastore.AllocateSpace` recebe a lista de backups vazia, porque o Proxmox esconde o que ele não pode ver e não devolve erro. Se os backups existem e não aparecem, confira esses dois privilégios.

Pela interface do Proxmox, o caminho é **Datacenter**, **Permissions**, **API Tokens**, **Add**. Os papéis prontos `PVEAuditor` e `PVEVMUser`, sugeridos nas telas do SetupVibe, também funcionam, mas `PVEVMUser` libera mais do que a energia e não cobre criação, recursos, discos, ordem de boot, snapshots, clone, restauração, migração nem remoção. Para essas ações, use `PVEVMAdmin`. Criação, adição, aumento, mudança de armazenamento e exclusão de discos, backups, rodar um agendamento, clone e migração com `--target-storage` pedem também `PVEDatastoreUser`. Criar, clonar, restaurar e mudar placas de rede pedem ainda `PVESDNUser`, a partir do Proxmox VE 8. Baixar um template do catálogo, apagar imagens, rodar um agendamento com retenção própria e criar, alterar ou remover armazenamentos pedem `PVEDatastoreAdmin`. O console de uma máquina cabe em `PVEVMUser` ou `PVEVMAdmin`, e o shell de um nó, em `PVESysAdmin`, que em `/` também muda a alta disponibilidade. Trocar a mídia de CD cabe em `PVEVMUser`, com `PVEAuditor` para ler as ISOs. O cloud-init, com a unidade, cabe nos mesmos dois papéis. Para baixar por endereço, só `Administrator` tem `Sys.AccessNetwork`: use o papel próprio. Para ler os agendamentos e a rede de um nó, `PVEAuditor` serve. Para mudá-los, o único papel pronto com `Sys.Modify` é `Administrator`, que libera tudo: prefira o papel próprio.

Essa primeira conexão nasce no `pveum` ou na interface do Proxmox, porque o SetupVibe ainda não tem como entrar. Depois dela, crie os tokens das outras ferramentas por [`proxmox access`](#acesso).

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

## O estado de cada servidor

Cada servidor tem um estado só, igual na CLI, na API, no MCP, na TUI e na web: **conectado**, **sem permissão** ou **sem resposta**. O SetupVibe lê as permissões do próprio token (`GET /access/permissions`) e diz "nenhuma VM" só quando o token pode ver as máquinas.

Sem permissão, a tela e o `proxmox connection test` trazem o caminho no painel do Proxmox e o comando, já com o ID do token, para dar um papel em `/`:

```bash
pveum acl modify / --tokens 'painel@pve!setupvibe' --roles PVEAuditor
```

| Papel | O que deixa fazer | O que fica de fora |
| --- | --- | --- |
| `PVEAuditor` | ver servidores, VMs, containers, armazenamentos e backups | qualquer mudança |
| `PVEAdmin` | ver e gerenciar as máquinas, os discos, os backups e os armazenamentos | desligar ou reiniciar o nó (`Sys.PowerMgmt`), mudar a rede, o DNS e os serviços dele (`Sys.Modify`), criar domínios de login (`Realm.Allocate`) e dar permissões (`Permissions.Modify`) |

Um token com separação de privilégios só tem o que ele recebeu; sem separação, ele tem o que o usuário dono tem, e a correção vai para o usuário (`--users`). Quando o usuário também não tem o papel, as duas linhas aparecem. Sem permissão de criar, **Nova VM** e **Novo container** somem. O ID do token não é segredo; o valor nunca aparece.

### Esta máquina

Quando o SetupVibe roda numa VM do próprio Proxmox, ele a reconhece pelo MAC das placas (a configuração da VM comparada com as placas desta máquina, sem privilégio extra), nunca pelo nome. Ela leva **Esta máquina** na lista, na página da VM, na CLI, na API, no MCP e na TUI.

Desligar, parar, reiniciar, suspender, voltar um snapshot com ela ligada e migrar com reinício pedem o nome digitado (`--this-machine <nome>` na CLI), porque o painel cai e, desligada, ela só volta pelo Proxmox. Os lotes, as ações nas VMs do nó e o MCP recusam. Também são recusados desligar ou reiniciar o nó em que ela está (`proxmox node shutdown` e `reboot`) e a alta disponibilidade que a desliga: o estado `stopped` ou `disabled`, o `relocate` e o `migrate` de um container. Faça essas ações pelo próprio Proxmox. Quando a configuração de uma VM ligada não pode ser lida, não dá para saber se é esta máquina: a ação para com o erro da leitura, e o lote deixa essa VM de fora. Ligar as outras máquinas continua igual.

## Onde fica o segredo

- O segredo do token fica no cofre cifrado, `~/.setupvibe/credentials.json`, com o nome `proxmox.<nome>`.
- O endereço, o identificador do token e a data do último teste ficam em `~/.setupvibe/service.db`, sem o segredo.
- O CLI, a TUI, a web, a API e o MCP nunca devolvem o segredo.
- `proxmox connection edit` troca o endereço, o token ou a verificação do certificado sem perder o nome, o histórico e as rotas. Os dados novos são testados antes de gravar, e o segredo vazio mantém o guardado. Quando o certificado vence, a mensagem diz que ele venceu.
- `proxmox connection remove` apaga a conexão e o segredo. O Proxmox e as máquinas ficam intactos, e o token continua existindo lá até você apagar.

Cadastrar um servidor com o segredo pela API exige a sessão da web. A chave da API lê os dados e pede ações, mas não grava token. No MCP, o segredo nunca passa pela chamada.

## Certificado TLS

O Proxmox cria um certificado próprio, que o SetupVibe recusa por padrão. Há duas saídas:

- **Instalar um certificado válido** no Proxmox, o caminho recomendado.
- **Aceitar sem verificar**, com `--insecure` no cadastro. A conexão guarda essa escolha e mostra um aviso pequeno. Quando uma leitura real com a verificação ligada passa, o aviso diz que o certificado já é válido e oferece **Ligar a verificação**, que usa o mesmo caminho de `proxmox connection edit` e testa antes de gravar.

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

Na TUI, abra o módulo com `tui --tab proxmox`. Na web, o endereço é `/proxmox`: um cartão por servidor, com as VMs e os containers logo abaixo. A página de cada servidor junta as seções em cinco grupos, **Máquinas**, **Armazenamento**, **Backups**, **Rede** e **Avançado**, nos endereços de sempre (`/proxmox/casa/storage`, `/proxmox/casa/backups`, `/proxmox/casa/network` e `/proxmox/casa/access`).

## O que fica para depois

Importar arquivos OVA e OVF, instalar as atualizações de um nó, mudar os repositórios dele, registrar a assinatura, enviar certificados e usar o ACME, editar o arquivo de hosts, ligar um nó pela rede, configurar servidores de métricas externos, receber alertas de uso, exportar e comparar períodos do histórico, trocar um disco de um pool, ampliar um pool, usar dRAID, cache e log do ZFS, iniciar um scrub e testes de SMART, criar armazenamentos Ceph e iSCSI, mudar redes de Open vSwitch e SDN e o firewall delas, usar o firewall por `nftables`, mudar os ajustes finos do firewall de um nó, acompanhar o log dele ao vivo, trocar senhas de usuários, cadastrar realms, mudar as regras de afinidade da alta disponibilidade, acrescentar um QDevice, replicar discos entre nós, montar o Ceph, fazer um nó voltar a ser um servidor sozinho sem reinstalar e ter o console dentro da interface web ficam para as próximas versões. Até lá, use a interface do Proxmox para essas tarefas.

## Para onde ir agora

- Veja as telas da TUI em [A TUI](../user/04-a-tui.md#proxmox) e as da web em [Serviço, interface web, API e MCP por HTTP](../user/12-servico-web-api-e-mcp.md#proxmox-na-web).
- Consulte cada command e option no [índice de commands](../comandos/README.md#proxmox).
- Leia sobre o cofre em [Configuração](configuracao.md).

Voltar para [Conceitos](README.md) ou para a [documentação principal](../README.md).
