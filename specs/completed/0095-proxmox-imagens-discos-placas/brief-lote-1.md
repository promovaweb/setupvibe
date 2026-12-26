# Brief do lote 1 da spec 0095: testes RED, catálogo, download e remoção de imagens, discos, placas de rede e CLI

Você é um subagente. O orquestrador (terminal `t5zj`) revisa, valida e cuida
de Git, release e ClickUp. Você não faz `git add`, commit, push, tag nem
nada no ClickUp, e não edita a spec.

## Regras de trabalho

- Pasta de trabalho: `/home/luizeof/hub`, a raiz do Hub. Não troque o
  diretório da sessão. Rode os comandos do SetupVibe em subshell:
  `(cd setupvibe && <comando>)`.
- Rode um comando simples por vez, sem laços nem arrays do shell.
- Só Bun e Node. Nada de Python.
- `/tmp` é memória nesta máquina: use `TMPDIR=$HOME/.cache/tmp` nos
  comandos de teste.
- Nunca rode a suíte inteira com `bun test` puro. Rode por arquivo:
  `(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test <arquivo> < /dev/null)`.
- O `bun run validate` fica com o orquestrador. Você pode rodar
  `(cd setupvibe && timeout 900 bun run typecheck < /dev/null)`.
- Nunca encerre processos por nome (`pkill`, `killall`). Se subir um
  processo, encerre só o PID que você criou.
- Nunca use `rm` com variável ou curinga (`rm $X/*`, `rm -rf "$DIR"`): a
  guarda da máquina barra e abre um diálogo que ninguém vai responder.
  Apague por caminho literal, um arquivo por comando. Se algum comando for
  barrado, não insista: siga por outro caminho e anote no relatório.
- Código, nomes, mensagens da CLI e comentários em inglês, no padrão dos
  arquivos vizinhos.
- Nenhum teste usa rede, um servidor Proxmox real, o programa `pvesh`, o
  `service.db` real, o cofre real nem a pasta `~/.setupvibe` real. Use o
  transporte falso e os bancos temporários que os testes
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0094 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

As specs 0090 a 0094 entregaram o Proxmox com leitura, energia, snapshots,
clone, remoção, backups, restauração, migração, agendamentos, criação de VM
e de contêiner, recursos e aumento de disco. A spec 0095 acrescenta o
catálogo de templates, o download e a remoção de imagens, os discos e as
placas de rede. Este lote faz o núcleo e a CLI. API do serviço, MCP, web,
TUI e manuais ficam para os lotes seguintes.

## Leia antes

1. `setupvibe/specs/in-progress/0095-proxmox-imagens-discos-placas/spec.md`
   inteira, com atenção a AC-001 a AC-018, aos requisitos FR-001 a FR-006,
   NFR-001 e NFR-002 e às seções 2, 7, 8, 14 e 17.
2. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
3. O módulo que você amplia: `setupvibe/shared/proxmox/transport.ts`
   (`request` e `update`), `resources.ts` (`listNodes`, `listGuests`,
   `findGuest`, `getGuest` com `disks` e `networks`, `listStorage` com
   `content`, `guestPath`), `actions.ts` (`withConnectionLock`,
   `waitForTask`), `backups.ts` (`requireStorage`, `sendCopyTask`,
   `sendInstant`, `planBackupRemoval` e `runBackupRemoval` como modelo de
   remoção de volume com confirmação digitada), `provision.ts`
   (`listImages`, `listBridges`, `planVmCreate` como modelo de validação,
   plano, tarefa e resultado) e `guest-config.ts` (`planGuestSet`, que lê a
   configuração, e `planGuestResize`, que lê os discos e trata resposta com
   ou sem UPID).
4. `setupvibe/shared/commands/proxmox.ts`: como `proxmox vm create`,
   `proxmox guest resize`, `proxmox backup remove` e `proxmox guest remove`
   montam plano, `--dry-run`, `--yes`, `--confirm`, `--json`, `--timeout`,
   exemplos e códigos de saída. Os commands novos seguem o mesmo desenho.
5. Os testes `setupvibe/shared/tests/proxmox-guest-create.test.ts` e
   `proxmox-guest-config.test.ts`, para reaproveitar o transporte falso.

## Tarefas deste lote

T001 a T018 e T032 a T035 da seção 14.

1. Testes RED primeiro: um caso por cenário, com o comentário
   `// SPECSFY: AC-0NN` (um AC por caso, e pelo menos três casos por AC), em
   `shared/tests/proxmox-images.test.ts` (AC-001 a AC-009) e
   `shared/tests/proxmox-guest-hardware.test.ts` (AC-010 a AC-018). Rode e
   anote o RED no relatório antes do código.
2. T032: `shared/proxmox/images.ts`, sob `withConnectionLock` nas escritas.
   - `listCatalog(transport, { node?, section?, search? })`:
     `GET /nodes/{node}/aplinfo`. Sem `node`, usa o primeiro nó online. Nó
     que não existe é recusado citando os que existem. Cada item:
     `template` (o nome do arquivo), `package`, `version`, `section`, `os`,
     `headline` e `volume` (o `volid` quando `listImages` do tipo template
     já tem um arquivo com esse nome; senão `null`). `--search` compara sem
     diferenciar maiúsculas, no nome e na descrição. Ordene por seção e
     nome. Lista vazia não é erro.
   - `planImageDownload` e `runImageDownload`. Duas origens, que não andam
     juntas: `url` ou `template`.
     Por URL: só `http://` e `https://`; URL com usuário ou senha é
     recusada e a mensagem não repete a URL inteira; o nome do arquivo vem
     de `--filename` ou do último trecho do caminho da URL, só com letras,
     números, ponto, hífen e sublinhado; o tipo vem de `--kind` ou da
     extensão (`.iso` e `.img` são ISO; `.tar.gz`, `.tar.xz` e `.tar.zst`
     são template); outra extensão é recusada; `--kind` que contradiz a
     extensão é recusado; `--checksum` pede `--checksum-algorithm` (`md5`,
     `sha1`, `sha224`, `sha256`, `sha384` ou `sha512`) e o inverso também;
     o armazenamento precisa existir, estar ativo no nó e aceitar `iso` ou
     `vztmpl` (use `requireStorage`); arquivo com o mesmo nome e tipo no
     armazenamento é recusado. Envia
     `POST /nodes/{node}/storage/{storage}/download-url` com `content`
     (`iso` ou `vztmpl`), `filename`, `url` e, quando houver, `checksum` e
     `checksum-algorithm`.
     Pelo catálogo: o template precisa estar em `listCatalog` do nó; o
     armazenamento precisa aceitar `vztmpl`; já baixado é recusado. Envia
     `POST /nodes/{node}/aplinfo` com `storage` e `template`.
     Nos dois casos a resposta é o UPID: espere com `waitForTask`, com o
     prazo `IMAGE_TIMEOUT_MS` (1800000), repassável por opção. O resultado
     traz `{ plan, changed: true, upid, exitStatus, volume }`, com `volume`
     igual a `<storage>:iso/<arquivo>` ou `<storage>:vztmpl/<arquivo>`.
   - `planImageRemoval` e `runImageRemoval`: o volume precisa ser
     `<storage>:iso/<arquivo>` ou `<storage>:vztmpl/<arquivo>`; outro
     formato é recusado dizendo que só apaga ISO e template e apontando
     `proxmox backup remove` para backups. A imagem precisa existir em
     `listImages`. O plano traz volume, tipo, armazenamento, nó, tamanho, o
     aviso de que não tem volta e `usedBy`: os IDs das VMs cujo leitor de
     CD usa a ISO (leia de `getGuest(...).disks` dos guests do tipo VM; se
     isso custar uma leitura por VM, leia só quando o volume for ISO). A
     execução envia
     `DELETE /nodes/{node}/storage/{storage}/content/{volume}`; resposta
     com UPID é esperada, sem UPID conclui direto.
3. T033: discos em `shared/proxmox/guest-hardware.ts`, sob
   `withConnectionLock`.
   - `planDiskAdd` e `runDiskAdd`. Acha o guest (`findGuest`); modelo é
     recusado. O armazenamento precisa aceitar `images` (VM) ou `rootdir`
     (contêiner), no nó do guest. Tamanho inteiro em GiB a partir de 1.
     VM: `--bus` entre `scsi` (padrão), `virtio` e `sata`; a posição é a
     primeira livre do barramento na configuração (`scsi0` a `scsi30`,
     `virtio0` a `virtio15`, `sata0` a `sata5`); barramento cheio é
     recusado; `--path` é recusado. Valor: `<storage>:<GiB>` mais
     `,ssd=1` com `--ssd` e `,discard=on` com `--discard`. Envia
     `POST <guestPath>/config` com a chave do disco e espera o UPID.
     Contêiner: `--path` obrigatório, absoluto, diferente de `/` e não
     usado por outro ponto de montagem; `--bus`, `--ssd` e `--discard` são
     recusados; a posição é o primeiro `mpN` livre (`mp0` a `mp255`).
     Valor: `<storage>:<GiB>,mp=<caminho>` mais `,backup=0` com
     `--no-backup`. Envia `PUT <guestPath>/config` (`transport.update`).
     O plano avisa, com o guest ligado, que a mudança pode ficar pendente.
     O resultado relê o guest e devolve o disco criado.
   - `planDiskRemove` e `runDiskRemove`. O disco precisa existir na
     configuração; sem `--disk`, o erro lista os discos. Recusas: `rootfs`;
     leitor de CD (`media=cdrom`); o disco de boot da VM (o primeiro disco
     da `boot: order=...`; sem essa chave, `scsi0`, `virtio0`, `sata0` ou
     `ide0`, nessa ordem, o primeiro que existir). Sem `--destroy`: envia a
     configuração com `delete=<disco>`; o volume vira `unusedN`; o
     resultado relê a configuração e diz em qual `unusedN` ficou. Com
     `--destroy`: exige `--confirm <vmid>`; destaca e depois apaga o
     `unusedN` que surgiu (compare a configuração de antes e a de depois)
     com outro `delete`. Disco que já é `unusedN` só pode ser apagado, e
     pede o mesmo `--confirm`. Se a segunda requisição falhar, o erro diz
     que o disco foi destacado e o volume continua guardado, com o nome do
     `unusedN`. Em VM as duas requisições vão por `POST <guestPath>/config`
     e esperam o UPID; em contêiner, por `PUT`.
4. T034: placas em `shared/proxmox/guest-hardware.ts`.
   - `planNicAdd` e `runNicAdd`: a bridge precisa existir no nó do guest
     (`listBridges`); VLAN inteira de 1 a 4094; a posição é o primeiro
     `netN` livre (`net0` a `net31`). VM: `--model` entre `virtio`
     (padrão), `e1000`, `rtl8139` e `vmxnet3`; `--ip` e `--gateway` são
     recusados. Valor: `<modelo>,bridge=<bridge>` mais `,tag=<vlan>` e
     `,firewall=1`. Contêiner: `--model` é recusado; `--ip` é `dhcp`
     (padrão) ou CIDR IPv4; `--gateway` é IPv4 e só com endereço fixo
     (reaproveite `checkAddress` de `provision.ts`). Valor:
     `name=eth<N>,bridge=<bridge>,ip=<dhcp ou CIDR>` mais `,gw=`, `,tag=` e
     `,firewall=1`.
   - `planNicSet` e `runNicSet`: a placa precisa existir. Leia o valor
     atual, separe em pares e troque só o que foi pedido, preservando a
     ordem, o MAC (`<modelo>=<MAC>` na VM, `hwaddr=` no contêiner) e as
     chaves não citadas. `--vlan none` tira a `tag`; `--firewall false`
     tira ou zera `firewall`. O plano traz `changes` com campo, valor atual
     e valor novo. Sem opção de mudança: recusado. Tudo igual: não escreve
     (`changed: false`). `--model` só em VM e troca só o modelo, mantendo o
     MAC.
   - `planNicRemove` e `runNicRemove`: envia `delete=<placa>`. Sem
     `--nic`, o erro lista as placas. Quando é a única placa, o plano avisa
     que a máquina fica sem rede. Não pede texto digitado.
   - As três escritas de placa usam `PUT <guestPath>/config`
     (`transport.update`), nos dois tipos de guest. Com o guest ligado, o
     plano avisa que a mudança pode cortar o acesso pela rede.
5. T035: commands em `shared/commands/proxmox.ts`:
   `proxmox image catalog`, `proxmox image download`,
   `proxmox image remove <volume>`, `proxmox guest disk add <vmid>`,
   `proxmox guest disk remove <vmid>`, `proxmox guest nic add <vmid>`,
   `proxmox guest nic set <vmid>` e `proxmox guest nic remove <vmid>`, com
   as opções de FR-001 a FR-006, `--connection`, `--json`, `--dry-run`,
   `--yes`, `--confirm` onde a spec pede e `--timeout` (segundos) no
   download e no disco novo.

Decisões já tomadas, para você não parar:

- Tamanho de disco sempre em GiB inteiros (DEC-008).
- A saída `--json` segue o formato de `vm create` e `guest resize`: o plano
  em `--dry-run` e, na execução, o resultado com `upid` quando houve tarefa.
- Os códigos de saída seguem os dos commands das specs 0091 a 0094.
- O jeito de registrar subcomandos de três níveis (`proxmox guest disk add`)
  segue o que o registro já aceita em `proxmox backup job create`.
- Erro do Proxmox chega inteiro ao operador.
- Nenhum teste baixa arquivo: o download é só a requisição no transporte
  falso.
- Se o formato real de `aplinfo` ou de `download-url` na documentação
  pública do Proxmox divergir do que a spec descreve, siga a documentação e
  registre a diferença no relatório. Pode consultar a documentação pela
  rede; os testes não usam rede.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/proxmox/images.ts` e `guest-hardware.ts` (novos)
- `setupvibe/shared/proxmox/resources.ts`, `provision.ts`, `backups.ts`,
  `guest-config.ts` e `actions.ts`, só para exportar o que já existe ou
  acrescentar campo; liste cada mudança
- `setupvibe/shared/commands/proxmox.ts`
- `setupvibe/shared/tests/proxmox-images.test.ts` e
  `proxmox-guest-hardware.test.ts` (novos)
- testes e snapshots existentes que quebrarem por causa dos commands novos
  (ajuda da CLI, contratos): ajuste o mínimo e liste cada um no relatório

Não toque em API do serviço, `shared/parity.ts`, MCP, TUI, web, docs nem na
spec. Se um teste de paridade ou de cobertura de documentação reclamar que
os commands novos ainda não têm rota, tool, tela ou manual, anote no
relatório: os lotes 2 a 5 ligam essas partes. Se precisar de outro arquivo,
explique no relatório.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-images.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-guest-hardware.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez e com o mesmo formato, os outros arquivos
`shared/tests/proxmox-*.test.ts`, `cli-contracts.test.ts`,
`help-examples-edition.test.ts`, `parity.test.ts` e
`proxmox-mcp-parity.test.ts`, e registre o resultado de cada um.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0095-proxmox-imagens-discos-placas/relatorio-lote-1.md`
com: arquivos criados e alterados, o RED observado por arquivo, cada comando
rodado com o resultado, testes antigos ajustados, o que não foi conferido, o
que ficou para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 1 da 0095 (Proxmox imagens, discos e placas na CLI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0095-proxmox-imagens-discos-placas/relatorio-lote-1.md'
```
