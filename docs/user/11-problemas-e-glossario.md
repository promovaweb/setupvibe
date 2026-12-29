# Problemas comuns e glossário

Para investigar uma falha, comece pelo `doctor`. Ele confere o runtime e o
estado da instalação (incluindo os restos do SetupVibe 1) e mostra um comando
de correção ao lado de cada achado. Este capítulo explica os sintomas
identificados por essas verificações e os termos usados no guia.

## Comece pelo `doctor`

```bash
setupvibe linux doctor
```

Um `✗` é problema e um `!` é aviso. Cada linha que exige ação traz o comando
que resolve. Quando o achado é de nível `fail`, o comando termina com 3,
`CONFIG`. Leia a mensagem para identificar a falha apontada pela verificação.

## Sintomas e saídas

| Sintoma | Causa provável | Comando |
| --- | --- | --- |
| `sudo asks for a password` | o passo privilegiado usa `sudo -n` e não há senha em cache | `setupvibe linux user nopasswd <user>` ou `sudo -v` antes |
| `Another SetupVibe run is in progress` | outra execução segura `run.lock` | `cat ~/.setupvibe/run.lock` e esperar |
| erro de TLS ou certificado em download | proxy ou CA corporativa | `--ca-file` e `HTTPS_PROXY`, se necessário |
| `github.com unreachable` | rede ou DNS | `setupvibe linux system` e `--cache-dir` |
| relógio mais de cinco minutos fora | NTP desligado | `sudo timedatectl set-ntp true` |
| `3.2 GB free, 10 GB needed` | pouco espaço na pasta pessoal | liberar espaço ou mover o cache |
| item com status `other` | outra cópia instalada por APT, Homebrew ou npm | `setupvibe linux install <item>` e conferir o `PATH` |
| `3 of 42 steps failed` | falha parcial; o resto ficou aplicado | ler o log e repetir só o que faltou |
| `SetupVibe 1 found` | máquina preparada pela versão 1 | a tela Migração (tecla `M`, ou `/migrate` na web) ou `setupvibe linux migrate --dry-run` |
| `! Restart needed` | `/var/run/reboot-required` existe | reiniciar ou `auto --reboot` |
| container publicando em `0.0.0.0` | Docker não passa pelo UFW | publicar em `127.0.0.1` |
| alias não definido | já existe comando com o mesmo nome | conferir com `type <nome>` |
| `settings.json` inválido | valor fora do schema | `setupvibe linux config list` e corrigir |
| `Run: setupvibe linux upgrade` | arquivo de estado de versão mais nova | `setupvibe linux upgrade` |
| comando em pipe imprime a ajuda e sai com 2 | sem TTY | rodar no terminal ou usar o CLI |
| edição ausente, código 15 | no Linux, a conta ainda não salvou uma edição | passe a edição no comando ou use `setupvibe edition set` |
| código 11 logo no início | a edição não roda neste sistema, como `windows` no Linux ou `remote` no Mint | confira a tabela de edições e use a da máquina |
| código 2 com `run setupvibe remote ... inside the distribution` | command do stack Linux na edição `wsl` | rode o command com `setupvibe remote` dentro da distro |
| código 13 no Windows | operação de administrador sem `--allow-elevation` ou sem PowerShell elevado | repita na sessão elevada com `--allow-elevation` |
| `ssh copy-id` ou `ssh test` saem com 10 no macOS ou no Windows | o servidor não está em `known_hosts` ou recusou a chave | confira a impressão digital, conecte uma vez com `ssh` e repita |
| `refused the API token` no `proxmox` | token apagado, trocado ou segredo errado | `setupvibe linux proxmox connection edit <nome> --token-env <variável>`, que testa o token novo antes de gravar |
| `expired` no `proxmox` | o certificado do servidor venceu | renove o certificado no servidor; até lá, `setupvibe linux proxmox connection edit <nome> --insecure` |
| `The certificate of ... is not trusted` no `proxmox` | o Proxmox usa um certificado próprio | instalar um certificado válido ou adicionar com `--insecure` numa rede de confiança |
| `This user cannot run pvesh as root` | modo local sem root e sem regra de sudo | rodar como root ou criar a regra de sudo do `pvesh` |
| `snapshot feature is not available` no `proxmox` | o armazenamento de um disco não aceita snapshots | levar o disco para LVM-thin, ZFS ou `qcow2` com `setupvibe linux proxmox guest disk move <vmid> --disk scsi0 --storage <armazenamento>` |
| `The clone did not finish in 600 s` no `proxmox` | a cópia dos discos passou do `--timeout` e continua no Proxmox | acompanhar a tarefa pelo UPID, sem repetir o clone |
| `shut it down before removing it` no `proxmox` | a máquina não está desligada | `setupvibe linux proxmox guest shutdown <vmid>` e remover de novo |
| `The Proxmox task failed: job errors` ao fazer um backup | falta de espaço ou o limite de backups do armazenamento; o log da tarefa, no Proxmox, diz qual | apagar um backup antigo, aumentar o limite no Proxmox ou usar outro `--storage` |
| `invalid calendar event` no `proxmox backup job` | o Proxmox não aceitou o horário | usar o formato dele, com os dias em inglês, como `--schedule 'mon..fri 02:00'` |
| um agendamento de backup do Proxmox não roda | está desligado, preso a um nó sem as máquinas, ou a tarefa falhou | `setupvibe linux proxmox backup job show <id>`; ligar com `--enable` ou tirar o nó com `--clear node` em `backup job update` |
| um backup antigo do Proxmox sumiu | a retenção do agendamento ou do armazenamento o apagou | aumentar a retenção e proteger o que precisa ficar com `proxmox backup update <volume> --protected true` |
| um backup antigo do Proxmox não sai com a retenção | ele está protegido | `proxmox backup update <volume> --protected false --confirm <volume>` |
| uma máquina sem backup não aparece em `proxmox backup uncovered` | ela está num agendamento desligado, e o Proxmox conta esse agendamento | conferir o estado em `setupvibe linux proxmox backup job list` |
| criar um agendamento de backup sai com 7 | o token não tem `Sys.Modify` em `/` ou `Datastore.Allocate` no armazenamento | dar os dois privilégios ao token no Proxmox |
| `exists on more than one node` no `proxmox backup` | dois nós têm um backup com o mesmo volume | restaurar ou apagar pelo Proxmox, no nó certo |
| `The restore did not finish in 1800 s` no `proxmox` | a restauração passou do `--timeout` e continua no Proxmox | acompanhar a tarefa pelo UPID, sem repetir a restauração |
| `There is no ISO` ou `There is no template` no `proxmox` | a imagem não está num armazenamento ativo do nó | `setupvibe linux proxmox image list --node <nó>`; baixar a que falta com `proxmox image download` |
| `does not take` ao criar uma máquina no `proxmox` | o armazenamento não aceita esse disco | escolher um com `images` (VM) ou `rootdir` (container) em `setupvibe linux proxmox storage` |
| `The catalog of node ... is empty` no `proxmox image catalog` | o nó nunca carregou a lista de templates | no nó, rodar `pveam update` como root |
| `proxmox image download` termina com `The Proxmox task failed` | o nó está sem internet, o endereço não existe ou a soma do arquivo não bate | ler o log da tarefa no Proxmox pelo UPID e corrigir o endereço ou a soma |
| `The download did not finish in 1800 s` no `proxmox` | o arquivo é grande ou a rede é lenta; o download continua no Proxmox | acompanhar a tarefa pelo UPID e, na próxima vez, aumentar `--timeout` |
| `already exists on node` no `proxmox image download` ou `upload` | o armazenamento já tem um arquivo com esse nome | usar o que está lá, apagar com `proxmox image remove` ou, no `upload`, passar `--overwrite` |
| `does not take` ao baixar ou enviar uma imagem no `proxmox` | o armazenamento não aceita esse tipo | escolher um com `iso`, `vztmpl` ou, para uma imagem de disco, `import` em `setupvibe linux proxmox image targets` |
| `There is not enough free space` no `proxmox image upload` | o arquivo é maior que o espaço livre | escolher outro armazenamento em `setupvibe linux proxmox image targets` ou apagar uma imagem sem uso |
| `was created, but is not a template` no `proxmox image template` | a VM foi criada, e uma etapa seguinte falhou | rodar o que a mensagem traz em `To finish` ou apagar a VM, sem repetir o comando |
| `proxmox snippet list` vem vazio por token | o token não tem `Datastore.Allocate` no armazenamento | dar o privilégio da página de conceito [Proxmox](../conceitos/proxmox.md) |
| `The API of Proxmox does not take snippets` no `proxmox snippet write` | a conexão usa um token, e a API não grava esses arquivos | rodar no nó, com uma conexão local, ou gravar o arquivo no caminho da mensagem |
| `is in use by` no `proxmox snippet remove` | uma VM usa o arquivo | tirar com `setupvibe linux proxmox guest cloudinit set <vmid> --custom-user=` e repetir |
| `which the files of the node need` numa conexão local do `proxmox` | a regra de sudo libera só o `pvesh` | rodar a edição Server como root no nó ou enviar por uma conexão por token |
| `is in use` no `proxmox disk init` ou no `disk pool create` | o disco tem dados ou um dono | ver os livres com `setupvibe linux proxmox disk list --unused`; restos de um uso antigo saem com `disk wipe`, no nó |
| `Proxmox lets only root@pam itself wipe a disk` no `proxmox disk wipe` | o Proxmox recusa a limpeza por token | rodar no nó, com uma conexão criada com `--local` |
| `is not the disk of the plan` no `proxmox disk` | o caminho agora é de outro disco | achar o disco pela série em `setupvibe linux proxmox disk list` e refazer o plano |
| `does not report a serial number` no `proxmox disk` | o disco não informa a série | conferir o modelo e o tamanho com `disk show` e, se for o certo, tirar `--expect-serial` |
| `these machines have disks in it` no `proxmox disk pool remove` | uma máquina tem disco no pool, mesmo desligada ou num snapshot | mover os discos com `setupvibe linux proxmox guest disk move` e repetir |
| `SMART took too long` no `proxmox disk list` | um disco demora a responder | ler um por vez com `setupvibe linux proxmox disk show <disco> --node <nó>` |
| criar um pool ou inicializar um disco sai com 7 | o token não tem `Sys.Modify` em `/` ou, para o armazenamento, `Datastore.Allocate` em `/storage` | dar os privilégios da página de conceito [Proxmox](../conceitos/proxmox.md#privilégios-para-os-discos) |
| `SetupVibe never stops` ou `pass --allow-essential` no `proxmox node service` | a conexão ou o cluster depende do serviço | para reiniciar, repetir com `--allow-essential`; para parar, usar o shell do nó |
| `An enterprise repository is on` no `proxmox node update refresh` | o repositório enterprise está ligado sem assinatura | no Proxmox, em **Updates**, **Repositories** do nó, desativar o enterprise e adicionar o **No-Subscription** |
| `the cluster would be without quorum` no `proxmox node power` | outro nó está fora, e faltariam votos | ligar antes os nós que estão fora; veja com `setupvibe linux proxmox cluster status` |
| `To go on, pass --confirm-name` no `proxmox node power` | a energia do nó pede o nome digitado, e `--yes` não o substitui | ler o plano e repetir com `--confirm-name <nó>` |
| o reinício pendente não some no `proxmox node show` | o nó iniciou com um kernel mais antigo, talvez fixado | no nó, `proxmox-boot-tool kernel list`; se foi de propósito, ignorar |
| `This needs the privilege` no `proxmox node` | o token não tem o privilégio no nó | dar os privilégios da página de conceito [Proxmox](../conceitos/proxmox.md#privilégios-para-o-nó) |
| `There is no data in the period` no `proxmox metrics` | a máquina ficou desligada, ou o nó, fora do ar, em todo o período | escolher um período maior com `--timeframe` |
| `not enough history` no `proxmox metrics forecast` | o armazenamento tem menos de uma semana de dados, ou o período é `hour` ou `day` | usar o período padrão, de um mês, e repetir depois de uma semana |
| uma máquina falta no `proxmox metrics top` | ela não tem dado no período, o nó dela não respondeu ou passou do teto de 200 leituras | ler os avisos com `!` e repetir com `--node` |
| `This needs the privilege` no `proxmox metrics` | o token não tem o privilégio de leitura do alvo | dar os privilégios da página de conceito [Proxmox](../conceitos/proxmox.md#privilégios-para-o-histórico) |
| `proxmox pool remove` lista membros e recusa | um pool só sai quando está vazio | tirar os membros com `setupvibe linux proxmox pool drop <pool> --vmid <id>` e repetir |
| `Selection changed` ou `409 plan_mismatch` no `proxmox bulk` ou `tag` | a seleção mudou entre o plano e a execução | gerar o plano de novo e confirmar com a contagem atual |
| `proxmox node guests start` não ligou todas as máquinas | sem `--force`, o Proxmox liga apenas máquinas com início automático (`onboot`) | repetir com `--force` quando quiser ligar todas |
| máquina pausada ficou fora do `proxmox bulk start` | máquinas pausadas não entram em `start` | retomar com `setupvibe linux proxmox guest resume <vmid>` |
| `This needs the privilege` em `pool`, `tag`, `bulk` ou `node guests` | o token não tem os privilégios de pools, etiquetas, energia ou migração | dar os privilégios da página de conceito [Proxmox](../conceitos/proxmox.md#privilégios-para-pools-etiquetas-e-ações-em-grupo) |
| a VM ignora o usuário e as chaves do `proxmox guest cloudinit set` | um arquivo próprio na parte `user` os troca | pôr a chave no arquivo ou tirar com `--custom-user=` |
| uma VM não liga depois que uma ISO foi apagada | a ISO ainda está no CD da VM | `setupvibe linux proxmox guest media <vmid> --eject` |
| baixar ou apagar uma imagem sai com 7 | o token não tem os privilégios do armazenamento ou, por endereço, `Sys.AccessNetwork` no nó | dar os privilégios da página de conceito [Proxmox](../conceitos/proxmox.md) |
| `is the boot disk of` no `proxmox guest disk remove` | a VM liga por esse disco | tirar o disco da ordem antes, com `setupvibe linux proxmox guest boot <vmid> --order scsi1` |
| `protection mode enabled` ao remover um disco no `proxmox` | a proteção da máquina está ligada no Proxmox | desligar em **Options** e **Protection** |
| um disco removido do Proxmox ainda ocupa espaço | o volume ficou guardado como disco sem uso | `setupvibe linux proxmox guest disk remove <vmid> --disk unused0 --confirm <vmid>` |
| um disco ou uma placa nova do Proxmox não aparece na máquina | ela estava ligada, e a mudança ficou pendente | `setupvibe linux proxmox guest reboot <vmid>` |
| uma máquina perde a rede depois do `proxmox guest nic` | a bridge, a VLAN ou o endereço novo não é o da sua rede | voltar aos valores antigos com `proxmox guest nic set` ou entrar pelo console do Proxmox |
| `There is no ISO` no `proxmox guest media` | a ISO está em outro nó, e a VM usa só as do nó dela | `setupvibe linux proxmox image list --kind iso --node <nó>` e baixar a que falta |
| uma VM volta ao instalador a cada início | a ISO continua no CD, que vem antes do disco na ordem de boot | `setupvibe linux proxmox guest media <vmid> --eject` ou pôr o disco em primeiro com `proxmox guest boot` |
| a ordem de boot nova não vale | a VM estava ligada, e a ordem vale no próximo início | desligar com `setupvibe linux proxmox guest shutdown <vmid>` e ligar de novo |
| uma VM com cloud-init recusa a chave pública | ela não tem a unidade, a imagem não foi refeita ou o sistema não tem cloud-init | conferir `Drive` e `Pending` em `setupvibe linux proxmox guest cloudinit <vmid>`, criar a unidade ou rodar `cloudinit regenerate` e reiniciar |
| uma mudança de cloud-init não chegou à VM | ela só lê a imagem quando inicia | `setupvibe linux proxmox guest reboot <vmid>` |
| `the image was not regenerated` no `proxmox guest cloudinit set` | os campos foram gravados, mas o Proxmox não refez a imagem | corrigir a causa e rodar `setupvibe linux proxmox guest cloudinit regenerate <vmid>` |
| uma VM com cloud-init fica sem endereço | a placa não tem configuração | `setupvibe linux proxmox guest cloudinit set <vmid> --ip net0=dhcp` e reiniciar |
| a unidade de cloud-init não aparece ou não sai | a VM estava ligada, e a unidade é `ide` ou `sata` | desligar com `setupvibe linux proxmox guest shutdown <vmid>` e ligar de novo |
| o texto de `proxmox guest cloudinit dump` não bate com a VM | ela usa arquivos próprios de `cicustom` | ler o arquivo com `setupvibe linux proxmox snippet show <volume>`, no nó |
| `the size of the network goes from 8 to 32` no `proxmox guest cloudinit set` | falta o tamanho da rede no endereço, ou ele é menor que `/8` | escrever o tamanho, como `--ip net0=192.168.1.20/24` |
| mudar o cloud-init sai com 7 | o token não tem `VM.Config.Cloudinit` ou, para a unidade, `VM.Config.CDROM` | dar os papéis `PVEVMUser` e `PVEAuditor` ao token no Proxmox |
| `container that is on` no `proxmox guest disk move` | o Proxmox não move o disco de um container ligado | `setupvibe linux proxmox guest shutdown <vmid>` e repetir |
| mover um disco falha com `with snapshots and delete the source` | o disco tem snapshots, e o Proxmox não apaga o volume antigo dele | repetir sem `--delete-source` |
| o disco mudou de armazenamento, mas o antigo não ganhou espaço | o volume antigo ficou guardado como disco sem uso | `setupvibe linux proxmox guest disk remove <vmid> --disk unused0 --confirm <vmid>` |
| `failed on 1 of 2 nodes` no `proxmox backup job run` | o backup falhou num nó e terminou no outro | corrigir a causa e rodar só nele, com `--node <nó>` |
| `The backup did not finish in 14400 s` no `proxmox backup job run` | o backup passou do `--timeout` e continua no Proxmox | acompanhar a tarefa pelo UPID, sem repetir, e aumentar `--timeout` na próxima vez |
| `is already in use` ao criar uma máquina no `proxmox` | o número de `--vmid` é de outra máquina | escolher outro ou deixar `--vmid` de fora |
| `No bridge` no `proxmox` | o nó não tem uma bridge com esse nome | usar uma das que aparecem em `setupvibe linux proxmox bridges --node <nó>` ou criar com `proxmox network create` |
| `The creation did not finish in 600 s` no `proxmox` | a criação passou do `--timeout` e continua no Proxmox | acompanhar a tarefa pelo UPID, sem repetir a criação |
| um container novo do Proxmox não aceita login | ele foi criado sem chave pública, e o SetupVibe não define senha | no nó, entrar com `pct enter <vmid>` e gravar a chave pública |
| núcleos ou memória novos não aparecem na máquina | ela estava ligada durante a mudança | `setupvibe linux proxmox guest reboot <vmid>` |
| o disco da VM foi aumentado, mas o espaço não | a partição de dentro da VM não cresce sozinha | aumentar a partição e o sistema de arquivos dentro da VM |
| `has local disks` no `proxmox guest migrate` | a VM tem discos que só existem no nó atual | repetir com `--with-local-disks` |
| `has one node only` no `proxmox guest migrate` | o servidor não faz parte de um cluster com outro nó | fazer o backup e restaurar no outro servidor |
| `refuse a console opened with an API token` no `proxmox` | o Proxmox é anterior à versão que aceita a sessão por token | atualizar o nó, usar `--link` ou uma conexão local; as versões estão na página de conceito [Proxmox](../conceitos/proxmox.md#qual-versão-do-proxmox) |
| abrir o console sai com 7 | o token não tem `VM.Console` na máquina ou `Sys.Console` no nó | dar o papel `PVEVMUser` para as máquinas ou `PVESysAdmin` para o nó, ou só o privilégio |
| `has no text console` no `proxmox guest console` | a VM não tem porta serial | `setupvibe linux proxmox guest console <vmid> --link`, ou criar a porta no nó com `qm set <vmid> --serial0 socket` |
| o console do Proxmox abre preto ou sem prompt | o prompt já tinha passado, ou o sistema não escreve na porta serial | apertar `Enter`; se nada aparece, usar `--link` |
| o console de um container novo não aceita o login | o root não tem senha | `setupvibe linux proxmox node console <nó>` e, nele, `pct enter <vmid>` e `passwd` |
| o shell do nó do Proxmox pede login | a conexão usa um token, e só o usuário `root@pam` entra direto | entrar com um usuário e uma senha do nó |
| `The console needs an interactive terminal` no `proxmox` | a entrada ou a saída não é um terminal | rodar num terminal, usar `ssh -t` ou pedir `--link` |
| `only opens the consoles of` no `proxmox guest console` | a máquina está em outro nó, e a conexão é local | rodar no nó da máquina ou cadastrar uma conexão por token |
| `There is no address` no `proxmox` com `--link` | a conexão local não soube o IP do nó | abrir a interface do Proxmox pelo endereço que você já usa |
| a rede do nó não mudou depois de `proxmox network create`, `set` ou `remove` | a mudança está pendente | conferir com `setupvibe linux proxmox network apply --node <nó> --dry-run` e aplicar sem `--dry-run` |
| `you need ifupdown2` no `proxmox network apply` | o nó não tem o pacote que recarrega a rede | no nó, `apt install ifupdown2` e aplicar de novo, ou reiniciar o nó |
| `changed since the plan` no `proxmox network` | alguém mudou a rede do nó depois da sua leitura | ler o plano de novo e confirmar a diferença atual |
| `Pass --allow-management` no `proxmox network` | a mudança toca a interface por onde o nó é alcançado, ou ela não foi identificada | ler o plano, ter o console do nó à mão e repetir com `--allow-management` |
| `address by DHCP` no `proxmox network set` | a API do Proxmox desliga o DHCP em qualquer mudança | informar `--address` ou mudar o arquivo de rede do nó |
| `cannot be read through this connection` no `proxmox network` | a conexão é local e o nó é outro do cluster | rodar naquele nó ou usar uma conexão por token |
| uma bridge não aparece no `proxmox network list` | o token não tem `SDN.Use` nem `SDN.Audit`, e o Proxmox não avisa | dar `PVEAuditor` ou `PVESDNUser` em `/sdn/zones/localnetwork` |
| `is already in` ou `already has the gateway` no `proxmox network` | a porta está em outra bridge ou bond, ou o nó já tem gateway | escolher outra porta ou deixar o gateway de fora |
| mudar a rede de um nó sai com 7 | o token não tem `Sys.Modify` no nó | criar um papel com `Sys.Audit` e `Sys.Modify` e dar em `/nodes/<nó>` |
| `inactive` no `proxmox storage list` | o nó não alcança o servidor, ou o grupo de volumes ou o pool não existe nele | conferir com `pvesm status` no nó, ou limitar o armazenamento com `proxmox storage set <nome> --nodes <nó>` |
| `needs the password` ou `does not take a password` no `proxmox storage` | a senha não é valor de nenhuma opção | enviar por `--password-stdin` ou informar a variável em `--password-env` |
| `This connection is local` no `proxmox storage` | o `pvesh` só recebe a senha como argumento, que outros usuários do nó podem ler | usar uma conexão por token |
| `never goes through this tool` numa tool do Proxmox | o agente veria a senha do armazenamento | criar o armazenamento você mesmo, pelo CLI, pela TUI ou pela web |
| `Invalid --fingerprint` no `proxmox storage` | a impressão digital não é uma SHA-256 inteira | copiar a de `proxmox-backup-manager cert info`, com os 32 pares |
| `of a storage after it is created` no `proxmox storage set` | servidor, pasta, pool e outros campos não mudam depois da criação | remover a definição, que deixa os dados, e criar outra |
| `these machines have disks in it` no `proxmox storage remove` | há máquinas com disco no armazenamento, mesmo desligadas | mover os discos com `proxmox guest disk move` ou remover, e repetir |
| `does not take` no `proxmox storage` | o tipo não guarda esse conteúdo; LVM e ZFS só guardam discos | usar `dir`, `nfs` ou `cifs` para backups, ISOs e templates |
| criar, alterar ou remover um armazenamento sai com 7 | o token não tem `Datastore.Allocate` em `/storage` | dar o papel `PVEDatastoreAdmin` em `/storage`; em `/storage/<nome>` não basta |
| `does not take the change of a password` no `proxmox access user set` | o Proxmox não aceita a troca vinda de um token | trocar na interface do Proxmox ou no nó, com `pveum passwd <usuário>` |
| `does not keep the password in Proxmox` no `proxmox access user create` | só o realm `pve` guarda senha no Proxmox | criar sem senha; no `pam`, a senha é a do usuário do sistema |
| `pvesh only takes the password as an argument` | a conexão é local, e outros usuários do nó leriam a senha | criar o usuário sem senha e rodar `pveum passwd` no nó |
| `A new token has a secret` numa tool do Proxmox | o agente veria o segredo | criar o token você mesmo, pelo CLI, pela TUI ou pela web |
| o segredo de um token do Proxmox se perdeu | ele só aparece na criação | remover o token, criar outro e dar as permissões de novo |
| um token novo não vê nem faz nada | falta o papel no token ou no usuário dele | dar o papel aos dois, no mesmo caminho, e conferir com `proxmox access permissions` |
| `pass --allow-self` no `proxmox access` | a mudança pode tirar o acesso do SetupVibe ao servidor | ler o plano e seguir com `--allow-self` só com outro acesso garantido |
| `comes with Proxmox` no `proxmox access role` | o papel é do próprio Proxmox | criar outro com `proxmox access role create` |
| `it is in use on` no `proxmox access role remove` | alguém tem o papel em um caminho | tirar cada permissão com `proxmox access acl revoke` |
| `These may not be all` no `proxmox access` | o Proxmox esconde o que o token não pode ver | dar `Sys.Audit` em `/access` ao token |
| mudar o `root@pam` ou um token dele sai com 7 | o Proxmox reserva isso a quem entrou como `root@pam` | fazer no nó, como root |
| mudar o acesso sai com 7 | falta ao token o privilégio que a mensagem cita | ver a tabela de privilégios em [Proxmox](../conceitos/proxmox.md#privilégios-para-mudar-o-acesso) |
| `may become unreachable` ou `pass --allow-lockout` no `proxmox firewall` | nenhuma regra aceita com certeza a porta 8006 vinda do SetupVibe | criar a regra que a mensagem mostra e tentar de novo |
| uma regra do firewall do Proxmox não vale | o firewall do datacenter ou o da máquina está desligado, a placa não tem a opção `firewall`, a regra está desligada ou outra casa antes | ler os avisos de `proxmox firewall show --guest <vmid>` e a ordem em `proxmox firewall rule list --guest <vmid>` |
| `changed since they were read` no `proxmox firewall rule` | a lista mudou depois da leitura, e a posição pode ser de outra regra | ler de novo e repetir com o `digest` novo em `--expect` |
| `--dport needs --proto` no `proxmox firewall rule` | uma porta só existe num protocolo | acrescentar `--proto tcp`, ou usar uma macro no lugar |
| `already define in macro` no `proxmox firewall rule` | a macro já traz o protocolo e as portas | usar só a macro, ou só o protocolo e a porta |
| `is in use` ao remover um grupo, alias ou conjunto | uma regra ou um conjunto ainda o usa | tirar o uso dos lugares que a mensagem mostra |
| `could not be read, and may use it` no `proxmox firewall` | um nó fora do ar pode usar o que você quer remover | esperar o nó voltar |
| `pass --force` no `proxmox firewall ipset remove` | o conjunto ainda tem endereços | conferir com `proxmox firewall ipset show` e remover com `--force` |
| `a node has no policy of its own` | o nó usa as políticas do datacenter | mudar no datacenter, ou criar uma regra no nó |
| o agente não executa uma mudança do firewall | ela pode fechar a porta 8006 | criar antes a regra de gerência, ou fazer a mudança você mesmo |
| o Proxmox parou de responder depois de mudar o firewall | nenhuma regra aceita o seu endereço na porta 8006 | no console do nó, seguir [Perder o acesso e voltar](../conceitos/proxmox.md#perder-o-acesso-e-voltar) |
| `proxmox firewall` sai com 7 | falta ao token o privilégio que a mensagem cita | ver a tabela em [Proxmox](../conceitos/proxmox.md#privilégios-para-o-firewall) |
| `Proxmox lets only root@pam itself` no `proxmox cluster` | um token nunca cria um cluster nem remove um nó | rodar o `pvecm` da mensagem no nó, como root, ou usar uma conexão local |
| `proxmox cluster join` sempre recusa | a entrada pede a senha do outro nó, que o SetupVibe não recebe | rodar o `pvecm add` mostrado, no terminal do nó que entra |
| `The cluster has no quorum` | faltam nós, e o Proxmox recusa as mudanças | ligar os nós que faltam e conferir a rede entre eles, com `proxmox cluster status` |
| uma máquina da alta disponibilidade está em `error` | as tentativas de ligar acabaram | pedir `--state disabled`, corrigir a causa e pedir `--state started` |
| `no longer has groups in the high availability` | o Proxmox VE 9 trocou os grupos por regras de afinidade | usar as regras, na interface do Proxmox |
| `proxmox cluster` ou `proxmox ha` sai com 7 | falta ao token o privilégio que a mensagem cita | ver a tabela em [Proxmox](../conceitos/proxmox.md#privilégios-para-o-cluster) |
| `Ansible is not installed` | falta o Ansible, ou ele não está no `PATH` | rodar o comando de instalação da mensagem e abrir outro terminal |
| `has no key in the vault` no `ansible` | a chave do ambiente não está nesta máquina | importar a cópia com `ansible key import` ou cadastrar com `ansible key set` |
| `does not open` no `ansible key set` ou `key import` | a chave é de outro ambiente ou de antes de uma troca | pedir a chave atual a quem a trocou; nada foi mudado |
| `ansible ping` mostra `refused` | o servidor não aceitou a conta ou a chave SSH, ou falta a senha do sudo | testar com `ssh`, corrigir com `ansible host set` ou gravar a senha com `ansible secret set --as become --host <máquina>` |
| `ansible ping` mostra `down` | máquina desligada, endereço errado ou porta fechada | conferir a máquina, o endereço e a porta |
| `ansible ping` diz que a identidade SSH mudou | o servidor foi reinstalado, ou outro responde no lugar dele | confirmar com o responsável antes de rodar o `ssh-keygen -R` da mensagem |
| `ansible ping` diz que falta o Python | a máquina não tem o Python 3 | instalar o pacote `python3` nela |
| a lista de backups vem vazia, mas eles existem | o token não tem `VM.Backup` ou `Datastore.AllocateSpace` | dar os dois privilégios ao token no Proxmox |
| código 30 numa ação de WSL ou QEMU | outra operação de virtualização segura a trava | espere a outra terminar |

## Sudo sem senha

O `auto` exige `sudo` sem senha porque não abre prompt. `init`, `migrate` e
`shell apply` pedem a senha uma vez num terminal e seguem com a credencial em
cache. Sem terminal, os comandos param antes de alterar a máquina.

```bash
setupvibe linux user nopasswd deploy
sudo -v && setupvibe linux auto --user deploy
```

O exit code é 13, `SUDO_PASSWORD`. Com `--keep-nopasswd`, o `auto` mantém a
regra temporária que ele criou.

## Falha parcial

Um passo com falha não interrompe os seguintes. O resultado fica no log e no
`last-run.json` com status por item. O comando termina com 10, `PARTIAL`.
Corrija a causa e repita só o que faltou:

```bash
setupvibe linux doctor
setupvibe linux install node python --force
setupvibe linux check
```

Não é preciso recomeçar do zero: o que passou continua aplicado.

## Ferramenta de outro gerenciador

`other` aparece quando o comando existe fora das pastas do mise e de
`~/.local/bin`. O SetupVibe preserva a cópia existente e instala a
dele ao lado. Para conferir qual responde primeiro:

```bash
setupvibe linux list --check
command -v node
setupvibe linux install node
```

Se a versão ativa continuar sendo a outra, ajuste o `PATH` ou remova a cópia
antiga. O `doctor` mostra o caminho da cópia que ganhou a disputa.

## Pacote npm barrado pelo mise (aube)

Quando o instalador `aube` do mise recusa um pacote npm por poucos downloads
semanais (`refusing to add ...`) ou por queda de evidência de origem
(`trust downgrade for ...`), o log de execução, a TUI e o painel web mostram a
causa real e a orientação informadas pelo mise, sem esconder o motivo atrás do
rodapé genérico. Nos itens `@promovaweb/*` do catálogo, o SetupVibe já envia
`allow_low_downloads=true` e `trust_policy_excludes` com a versão instalada em
todas as operações (`install`, `update`, `check` e `remove`), evitando o estado
`missing` no `mise ls`.

## Onde ler mais

- `setupvibe linux --skill troubleshooting` imprime a mesma matéria com o detalhe de
  cada caso, dentro do binário.
- O apêndice de códigos de saída, no fim do livro, lista a classe de cada
  número.
- O apêndice de configuração explica cada arquivo de `~/.setupvibe/`.
- `setupvibe linux report` gera o Markdown para anexar numa issue e encaminhar a
  investigação ao suporte.
- Os problemas do serviço, da interface web, da API e do MCP por HTTP têm
  tabela própria no fim do capítulo
  [Serviço, web, API e MCP por HTTP](12-servico-web-api-e-mcp.md#problemas-comuns).

## Glossário

| Termo | Significado |
| --- | --- |
| item | uma ferramenta da lista embutida, com id, versão, método e verificação |
| Pacote | um grupo nomeado de itens que se instalam juntos, como `laravel` ou `ai`, mostrado na visão Pacotes do Inventário e em `bundle list` |
| ficha do item | o que se sabe de um item num lugar só: descrição, guia de uso embutido, status, versões, data de instalação, método, binário, verificação, links, dependências, kits e o comando; aparece em `show <item>`, na tela do item da TUI e na página própria da web (`/inventory/<id>`) |
| seleção | o conjunto de itens escolhidos, gravado em `selection.json` |
| perfil | um recorte nomeado da lista, como `essencial` e `remoto` |
| versão fixada | a versão que o binário instala e confere, não a última do fornecedor |
| adotado | item que já estava na máquina e foi registrado pelo `init` sem ser instalado |
| outro gerenciador | cópia instalada por APT, Homebrew, npm ou instalador do fornecedor |
| bloco do shell | trecho entre `# >>> setupvibe >>>` e `# <<< setupvibe <<<` |
| run log | arquivo em `~/.setupvibe/logs/`, com um evento NDJSON por linha |
| cofre | `credentials.json`, cifrado com AES-256-GCM |
| master key | chave de 32 bytes que abre o cofre; fica em `master.key` ou em variável |
| edição | o primeiro argumento do binário: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server` |
| kit nativo | os itens que as edições `macos` e `windows` conferem e instalam com o `init` e o `doctor --fix` |
| catálogo | os CLIs e as skills da Promovaweb fixados no binário, por versão e por commit |
| distro | distribuição Linux registrada no WSL 2 do Windows |
| convidado | o Linux dentro do WSL 2 ou de uma VM do QEMU, onde roda a Remote |
| Proxmox VE | plataforma de virtualização que o módulo Proxmox consulta e controla pela API ou pelo `pvesh` |
| conexão do Proxmox | um servidor cadastrado com `proxmox connection add`; o endereço fica em `service.db` e o segredo do token, no cofre |
| nó | uma máquina física ou virtual que roda o Proxmox VE, sozinha ou num cluster |
| LXC | container de sistema do Proxmox, que divide o kernel com o nó |
| ISO | imagem de instalação de um sistema, usada para criar uma VM; `proxmox image download` a leva para o nó |
| template de container | arquivo com um sistema Linux pronto, usado para criar um container; não é o mesmo que um modelo |
| bridge | rede de um nó do Proxmox em que as máquinas entram, como `vmbr0` |
| UPID | identificador que o Proxmox dá a cada tarefa, como ligar ou desligar uma máquina |
| snapshot | estado de uma VM ou de um container guardado num momento, para voltar a ele; não substitui um backup |
| imagem de disco | disco pronto, com o sistema já instalado, em `qcow2`, `raw` ou `vmdk`; fica num armazenamento com o conteúdo `import` |
| imagem de nuvem | imagem de disco que traz o cloud-init, feita para virar modelo |
| modelo | VM ou container do Proxmox que não liga e serve de origem para clones |
| backup do Proxmox | cópia completa de uma VM ou de um container, que recupera a máquina mesmo depois de apagada |
| agendamento de backup | regra guardada no Proxmox que copia as máquinas escolhidas num horário, sem ninguém pedir |
| retenção | quantos backups de cada máquina ficam guardados; o Proxmox apaga os que passam dela a cada execução |
| backup protegido | backup que ninguém apaga, nem a retenção, até a proteção ser tirada |
| volume | endereço de um disco, de uma imagem ou de um backup no Proxmox, no formato `storage:caminho` |
| disco sem uso | volume que saiu de uma máquina e continua guardado com ela, como `unused0`, até ser apagado |
| mídia | ISO que está no leitor de CD de uma VM; `proxmox guest media` põe, troca ou tira |
| cloud-init | programa que configura uma VM no primeiro início, com usuário, chaves, endereço e DNS |
| unidade de cloud-init | disco pequeno que leva os campos do cloud-init à VM; `proxmox guest cloudinit drive` cria ou remove |
| arquivo próprio de cloud-init | arquivo YAML ou JSON, o snippet do Proxmox, que uma VM usa numa das partes `user`, `network`, `meta` ou `vendor`; `proxmox snippet` cuida deles |
| configuração gerada | texto que o Proxmox monta com os campos do cloud-init; `proxmox guest cloudinit dump` mostra |
| ordem de boot | lista de dispositivos por onde uma VM tenta iniciar, do primeiro ao último, como `scsi0` e `ide2` |
| catálogo do Proxmox | lista de templates de container que um nó pode baixar, atualizada nele com `pveam update` |
| cluster do Proxmox | grupo de nós que trabalham juntos; uma máquina pode ir de um nó para outro |
| migração do Proxmox | mudança de uma máquina para outro nó do mesmo cluster, com `proxmox guest migrate` |
| console do Proxmox | acesso direto a uma máquina ou a um nó, sem depender da rede dela; o de texto abre no terminal e o gráfico, no navegador |
| porta serial | ligação de texto de uma VM com o nó, que o console de texto usa; é criada com `qm set <vmid> --serial0 socket` |
| bridge | switch virtual do nó em que as máquinas entram; sem porta física, liga só as máquinas daquele nó |
| VLAN | rede numerada, de 1 a 4094, que divide o mesmo cabo ou a mesma bridge |
| bond | duas ou mais placas físicas do nó usadas como uma |
| mudança pendente | mudança de rede gravada no nó que ainda não está em uso; `proxmox network apply` aplica e `revert` descarta |
| interface de gerência | interface por onde o nó do Proxmox é alcançado; o SetupVibe não a remove |
| armazenamento do Proxmox | lugar em que o Proxmox guarda discos, imagens e backups, como uma pasta, um NAS ou um pool |
| definição de armazenamento | registro que diz ao Proxmox o tipo, o endereço, o conteúdo e os nós de um armazenamento; removê-la deixa os dados onde estão |
| conteúdo | o que um armazenamento aceita: discos, ISOs, templates, imagens de disco (`import`), arquivos de cloud-init (`snippets`) ou backups |
| Proxmox Backup Server | servidor da Proxmox que guarda só backups e não repete os dados iguais |
| datastore | área de um Proxmox Backup Server em que os backups ficam |
| impressão digital | código que identifica um certificado; o Proxmox a usa para reconhecer um Proxmox Backup Server com certificado próprio |
| disco físico | a peça instalada no servidor, como `/dev/sdb`; `proxmox disk` cuida dela |
| partição | pedaço de um disco físico, como `/dev/sdb1` |
| GPT | índice que diz onde começa e termina cada partição de um disco |
| SMART | relatório que o disco faz das próprias falhas e do próprio uso |
| desgaste | parte da vida de um SSD que já foi gasta, em porcentagem |
| pool | espaço que um nó monta sobre um ou mais discos, para guardar máquinas ou arquivos |
| grupo de volumes | disco que o LVM divide em volumes, um para cada disco de máquina |
| thin pool | área do LVM que ocupa espaço só quando os dados são gravados e permite snapshots; também chamado de LVM-thin |
| ZFS | sistema que junta discos num pool, confere os dados e pode guardar cópias contra falhas |
| espelho | nível do ZFS em que todos os discos guardam a mesma cópia; em `--raid`, é `mirror` |
| RAID-Z | nível do ZFS que aguenta a falha de um disco; o RAID-Z2 aguenta dois, e o RAID-Z3, três |
| `ashift` | tamanho do setor que o ZFS usa, em potência de 2; `12` são 4 KiB |
| serviço essencial | serviço do nó de que a conexão ou o cluster depende, como o `pveproxy`; o SetupVibe nunca o para |
| repositório enterprise | fonte de pacotes do Proxmox para quem tem assinatura; sem ela, recusa o nó |
| repositório no-subscription | fonte de pacotes do Proxmox aberta a todos, com pacotes menos testados |
| reinício pendente | situação do nó que tem um kernel mais novo instalado, mas ainda roda o antigo |
| registro do sistema | linhas que os serviços de um nó escrevem sobre o que fazem; `proxmox node log` traz as últimas |
| histórico de uso | medidas que o Proxmox guarda de cada nó, máquina e armazenamento por até cerca de um ano; `proxmox metrics` as lê |
| projeto Ansible | pasta com máquinas, variáveis, segredos e playbooks; `ansible project add` registra uma |
| playbook | arquivo do Ansible que diz o que fazer nos servidores |
| inventário do Ansible | lista de máquinas e grupos de um ambiente, no `hosts.yml`; diferente do inventário de itens do SetupVibe |
| ambiente do Ansible | conjunto separado de máquinas, como `production`, com os próprios segredos e a própria chave |
| segredo do Ansible | variável com o valor cifrado no `vault.yml`; `ansible secret` cuida dela |
| chave do ambiente | senha que abre os segredos de um ambiente, guardada no cofre desta máquina; `ansible key export` faz a cópia |
| lacuna | trecho do histórico sem dado, como o de uma máquina desligada; não conta como zero |
| cobertura | parte do período que tem dado, em porcentagem |
| tendência | direção do uso no período: subindo, caindo ou estável |
| previsão de armazenamento | estimativa do dia em que ele enche, por uma linha reta sobre o histórico |
| usuário do Proxmox | pessoa ou programa com conta no servidor, escrito com o realm, como `ana@pve` |
| realm | origem da conta de um usuário do Proxmox: `pve`, `pam` ou um servidor externo |
| privilégio | uma ação que o Proxmox permite, como `VM.PowerMgmt` |
| papel | conjunto de privilégios com nome, dado a alguém em um caminho |
| token de API | acesso de um programa em nome de um usuário, sem a senha dele; o segredo aparece uma única vez |
| permissão do Proxmox | um papel, num caminho, para um usuário, grupo ou token |
| permissão efetiva | o que vale de fato num caminho, depois de somar grupos, papéis e caminhos |
| política do firewall | o que o Proxmox faz com o que nenhuma regra decide |
| macro do firewall | serviço que o Proxmox conhece, com as portas prontas, como `SSH` |
| grupo de segurança | regras de firewall com um nome, usadas em vários lugares |
| alias do firewall | nome para um endereço ou uma rede |
| conjunto de IP | vários endereços sob um nome, escrito com `+` na regra |
| gerência coberta | há uma regra que deixa o SetupVibe entrar pela porta 8006 do Proxmox |
| digest | código da lista de regras, que mostra se ela mudou depois da leitura |
| clone ligado | máquina que usa os discos de um modelo e guarda só as diferenças; depende dele |
| pack | conjunto de componentes visuais do Omarchy, instalado e removido com `setupvibe omarchy pack` |
| variante | classificação da máquina: local, remota sem interface ou remota exposta |
| headless | máquina sem sessão gráfica; itens `gui` ficam de fora |
| dry run | execução que mostra o plano e não altera nada |
| duplicata do SetupVibe 1 | cópia de uma ferramenta deixada pela versão 1 que o SetupVibe 2 instala de outro jeito (Go em `~/.local/go`, `rbenv`, `~/.npm-global`, NodeSource); `migrate --remove-legacy` e os interruptores da tela Migração removem |
| tela Migração | tela da TUI (tecla `M`) e página `/migrate` da web que mostram e rodam o `migrate`, presentes só enquanto a migração do SetupVibe 1 é possível |
| canal | `stable` ou `beta`, de onde o `upgrade` e o aviso de versão leem |
| exit code | número que classifica o resultado do comando, de 0 a 130 |
| OpenCLI | descrição JSON da árvore de commands, impressa por `--opencli` |
| envelope | objeto `{ ok, command, data }` ou `{ ok, command, error }` do `--json` |
| serviço | o binário rodando sem parar com `service run` ou a unit `setupvibe.service`: servidor HTTP, interface web, API, MCP por HTTP e coletor de estatísticas |
| código de configuração | código mostrado no terminal enquanto a conta do serviço não existe; a tela Primeira execução pede esse código |
| PIN | os 6 dígitos que abrem a interface web; troca em Configurações ou com `service reset-pin` |
| chave da API | credencial `svk_…` enviada em `Authorization: Bearer`, gerada com `service api-key create` e mostrada uma vez |
| Serve | recurso do Tailscale que publica uma porta local desta máquina para as outras máquinas da tailnet, por HTTPS, HTTP ou TCP; gerido em `tailscale serve` e na visão Serviços |
| Painel | visão do módulo Tailscale e command `tailscale panel` (spec 0054) que publica o SetupVibe pelo nome da máquina na tailnet com o Serve, em HTTPS 443, só dentro da tailnet e nunca com o Funnel |
| Funnel | recurso do Tailscale que abre na internet um endereço HTTPS que o Serve já publica, nas portas 443, 8443 ou 10000; a tailnet precisa permitir; gerido em `tailscale funnel` e na visão Funnel |
| Exit node | máquina da tailnet por onde sai o tráfego de internet de outra; oferecer ou usar um é uma mudança sensível de `tailscale set` |
| **OpenAPI** | padrão aberto que descreve uma API HTTP em JSON: rotas, parâmetros, corpos, respostas e acesso; o serviço serve o seu em `/api/v1/openapi.json`, `service openapi` o imprime e a tela API da web (`/api-docs`) o explora com o Swagger UI |
| Swagger UI | explorador das rotas da API que a tela API da web mostra; vem dentro do binário e chama as rotas com a sessão do navegador ou com a chave informada em Authorize |
| visão | uma parte de um módulo da web com endereço próprio, aberta pelo submenu da barra lateral ou pelas abas; `[` e `]` passam para a anterior e a seguinte |
| hash do MCP | parte final da URL `/mcp/<hash>` do MCP por HTTP; é a única credencial dessa conexão e gira com `service mcp-url --rotate` |

## Fechamento

O guia termina nos apêndices. Quando precisar da lista exata de uma option, do
conteúdo de um arquivo de estado ou do significado de um exit code, comece por
eles. Para consultar a origem de uma alteração na máquina, volte ao
capítulo da operação correspondente.
