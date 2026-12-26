# Brief do lote 1 da spec 0094: testes RED, imagens, bridges, criação de VM e contêiner, recursos, disco e CLI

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
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0093 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

As specs 0090 a 0093 entregaram o Proxmox com leitura, energia, snapshots,
clone, remoção, backups, restauração, migração e agendamentos. A spec 0094
acrescenta a leitura de ISOs, templates e bridges, a criação de VM e de
contêiner do zero, a alteração de recursos e o aumento de disco. Este lote
faz o núcleo e a CLI. API do serviço, MCP, web, TUI e manuais ficam para os
lotes seguintes.

## Leia antes

1. `setupvibe/specs/in-progress/0094-proxmox-criar-configurar/spec.md`
   inteira, com atenção a AC-001 a AC-018, aos requisitos FR-001 a FR-006,
   NFR-001 e NFR-002 e às seções 2, 7, 8, 14 e 17.
2. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
3. O módulo que você amplia: `setupvibe/shared/proxmox/transport.ts`
   (`request` e `update`), `resources.ts` (`listNodes`, `listGuests`,
   `findGuest`, `getGuest` com `disks` e `networks`, `listStorage` com
   `content`, `read`, `guestPath`), `actions.ts` (`withConnectionLock`,
   `waitForTask`, `GuestActionOptions`), `lifecycle.ts` (`nextId`,
   `checkTarget`, `planClone` e `runClone` como modelo de plano, tarefa e
   resultado) e `backup-jobs.ts` (modelo de alteração que envia só o que
   mudou, com `changes` no plano).
4. `setupvibe/shared/commands/proxmox.ts`: como `proxmox guest clone` e
   `proxmox backup job create|update` montam plano, `--dry-run`, `--yes`,
   `--json`, exemplos e códigos de saída. Os commands novos seguem o mesmo
   desenho.
5. Os testes `setupvibe/shared/tests/proxmox-lifecycle.test.ts` e
   `proxmox-backup-jobs.test.ts`, para reaproveitar o transporte falso.

## Tarefas deste lote

T001 a T018 e T032 a T035 da seção 14.

1. Testes RED primeiro: um caso por cenário, com o comentário
   `// SPECSFY: AC-0NN` (um AC por caso, e pelo menos três casos por AC), em
   `shared/tests/proxmox-guest-create.test.ts` (AC-001 a AC-012) e
   `shared/tests/proxmox-guest-config.test.ts` (AC-013 a AC-018). Rode e
   anote o RED no relatório antes do código.
2. T032: `shared/proxmox/provision.ts`, leitura.
   - `listImages(transport, { kind?, storage?, node? })`: lê os
     armazenamentos (`listStorage`), fica só com os ativos cujo `content`
     tem `iso` ou `vztmpl` (conforme o `kind`), e lê
     `GET /nodes/{node}/storage/{storage}/content` com `content=iso` e com
     `content=vztmpl`, uma leitura por tipo aceito. Armazenamento
     compartilhado é lido uma vez, por um dos nós que o enxergam. Cada
     imagem: `volume` (`volid`), `name` (o arquivo, sem o prefixo
     `storage:iso/` ou `storage:vztmpl/`), `kind` (`iso` ou `template`),
     `storage`, `node` e `sizeBytes`. Ordene por tipo e nome. `--kind` só
     aceita `iso` ou `template`.
   - `listBridges(transport, { node? })`:
     `GET /nodes/{node}/network` com `type=any_bridge`. Cada bridge: `name`
     (`iface`), `node`, `active` (booleano), `address` (`cidr`, ou
     `address` quando não houver), `comment` (`comments`). Com `--node`,
     nó que não existe é recusado citando os que existem. Sem `--node`, lê
     todos os nós online; a saída também traz `offlineNodes` com os nomes
     dos que estão fora do ar.
3. T033: criação em `shared/proxmox/provision.ts`, sob
   `withConnectionLock`.
   - `planVmCreate` e `runVmCreate`; `planCtCreate` e `runCtCreate`. O
     plano nunca escreve; a execução monta o plano, envia o `POST`, espera
     a tarefa com `waitForTask` e devolve
     `{ plan, changed: true, upid, exitStatus, guest }`, como `runClone`.
   - ID: `--vmid` informado é conferido contra `listGuests` (em uso é
     recusado) e `/cluster/nextid` não é lido; sem `--vmid`, usa `nextId`.
   - Validação antes de qualquer escrita, na ordem das tabelas de AC-008 e
     AC-011: campos obrigatórios ausentes; nome (VM: letras, números, hífen
     e ponto, começando e terminando por letra ou número, até 63
     caracteres; contêiner: o mesmo formato de nome DNS); nó (use
     `checkTarget`); armazenamento existente e ativo naquele nó, com
     `images` no conteúdo para VM e `rootdir` para contêiner; disco inteiro
     a partir de 1 (GiB); ID em uso; ISO ou template existente
     (`listImages` do nó, com o tipo certo); bridge existente no nó
     (`listBridges`); memória inteira a partir de 16; núcleos a partir de
     1; swap a partir de 0; `--bios` só `seabios` ou `ovmf`; `--ostype`
     entre `other`, `l24`, `l26`, `win7`, `win8`, `win10`, `win11` e
     `solaris`; `--ip` só `dhcp` ou CIDR IPv4;
     `--gateway` IPv4 e só com endereço fixo; chave pública no formato do
     OpenSSH (`ssh-ed25519`, `ssh-rsa`, `ecdsa-sha2-...`, `sk-...`
     seguidos da parte em base64).
   - Corpo da VM (`POST /nodes/{node}/qemu`): `vmid`, `name`, `cores`
     (padrão 2), `memory` (2048), `ostype` (`l26`), `scsihw`
     `virtio-scsi-single`, `scsi0` `<storage>:<GiB>`, `net0`
     `virtio,bridge=<bridge>` (padrão `vmbr0`), `boot`
     `order=scsi0;ide2;net0` com ISO e `order=scsi0;net0` sem; com ISO,
     `ide2` `<volume>,media=cdrom`; com `--bios ovmf`, `bios` `ovmf`,
     `machine` `q35` e `efidisk0`
     `<storage>:1,efitype=4m,pre-enrolled-keys=1`; `agent` 1, `onboot` 1,
     `start` 1 e `description` só quando pedidos. Sem ISO, o plano traz um
     aviso em `warning`.
   - Corpo do contêiner (`POST /nodes/{node}/lxc`): `vmid`, `hostname`,
     `ostemplate`, `cores` (1), `memory` (512), `swap` (512), `rootfs`
     `<storage>:<GiB>`, `net0`
     `name=eth0,bridge=<bridge>,ip=<dhcp ou CIDR>` com `,gw=<gateway>`
     quando houver, `unprivileged` 1 (0 com `--privileged`),
     `ssh-public-keys` com a chave, `features` `nesting=1` com `--nesting`,
     `onboot` e `start` quando pedidos. Sem chave pública, o plano avisa em
     `warning` que o acesso será pelo console do nó. Não existe opção de
     senha em lugar nenhum.
   - Prazo da criação: uma constante exportada (`CREATE_TIMEOUT_MS`,
     600000), repassável por opção, como `CLONE_TIMEOUT_MS`. Tarefa com
     erro e prazo estourado chegam com a mensagem do Proxmox e o UPID;
     recusa imediata (403, 500) chega com a mensagem inteira.
4. T034: `shared/proxmox/guest-config.ts`, sob `withConnectionLock`.
   - `planGuestSet` e `runGuestSet`: acha o guest (`findGuest`), lê a
     configuração atual (`GET <guestPath>/config`), compara e envia com
     `transport.update` em `<guestPath>/config` só o que mudou. Campos:
     `cores`, `memory`, `name` (vai como `name` na VM e `hostname` no
     contêiner), `description`, `onboot` (1 ou 0) e `swap` (só contêiner;
     em VM é recusado). O plano traz `changes` com campo, valor atual e
     valor novo. Sem opção: "nothing to change", recusado. Tudo igual ao
     que já está: não escreve e diz isso (`changed: false`). Guest ligado
     com mudança de núcleos ou memória: aviso em `warning` de que pode
     valer só depois de reiniciar. O resultado relê a configuração.
   - `planGuestResize` e `runGuestResize`: disco precisa existir em
     `getGuest(...).disks`; mídia de CD (`media=cdrom`) é recusada; guest
     que é template é recusado. `--size` aceita `<N>G` (tamanho final) ou
     `+<N>G` (acréscimo), N inteiro a partir de 1; qualquer outro formato
     é recusado. Tamanho final menor que o atual é recusado ("o disco só
     aumenta"), igual também ("já tem esse tamanho"). Envia
     `PUT <guestPath>/resize` com `disk` e `size` como vieram, por
     `transport.request("PUT", ...)`: se a resposta for um UPID (texto que
     começa com `UPID:`), espera a tarefa; senão conclui direto. O plano
     traz o tamanho atual e o novo em GiB, o aviso de que o disco não
     diminui depois e, em VM, o aviso de que a partição e o sistema de
     arquivos de dentro são aumentados à parte. O resultado relê o guest e
     devolve o disco.
   - Se `GuestDisk` não tiver o que você precisa (tamanho em bytes ou a
     marca de mídia), acrescente o campo em `resources.ts` sem mudar os
     existentes e liste a mudança.
5. T035: commands em `shared/commands/proxmox.ts`:
   `proxmox image list`, `proxmox bridges`, `proxmox vm create`,
   `proxmox ct create`, `proxmox guest set <vmid>` e
   `proxmox guest resize <vmid>`, com as opções de FR-001 a FR-006,
   `--connection`, `--json`, `--dry-run` e `--yes`. As escritas pedem a
   confirmação comum (`--yes` dispensa); nenhuma pede texto digitado
   (DEC-007).

Decisões já tomadas, para você não parar:

- Tamanho de disco sempre em GiB inteiros (DEC-008).
- A saída `--json` segue o formato de `guest clone`: o plano em
  `--dry-run` e, na execução, o resultado com `upid` quando houve tarefa.
- Os códigos de saída seguem os dos commands das specs 0091 a 0093.
- O jeito de registrar subcomandos segue o que o registro já aceita
  (`proxmox guest clone`, `proxmox backup job create`).
- Erro do Proxmox chega inteiro ao operador.
- A linha da tabela de AC-011 com `--template T` usa `T` como um template
  que existe; nos testes use um volume real do transporte falso.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/proxmox/provision.ts` e `guest-config.ts` (novos)
- `setupvibe/shared/proxmox/resources.ts`, `lifecycle.ts` e `actions.ts`,
  só para exportar o que já existe ou acrescentar campo; liste cada mudança
- `setupvibe/shared/commands/proxmox.ts`
- `setupvibe/shared/tests/proxmox-guest-create.test.ts` e
  `proxmox-guest-config.test.ts` (novos)
- testes e snapshots existentes que quebrarem por causa dos commands novos
  (ajuda da CLI, contratos): ajuste o mínimo e liste cada um no relatório

Não toque em API do serviço, `shared/parity.ts`, MCP, TUI, web, docs nem na
spec. Se um teste de paridade ou de cobertura de documentação reclamar que
os commands novos ainda não têm rota, tool, tela ou manual, anote no
relatório: os lotes 2 a 5 ligam essas partes. Se precisar de outro arquivo,
explique no relatório.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-guest-create.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-guest-config.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez e com o mesmo formato, os outros arquivos
`shared/tests/proxmox-*.test.ts`, `cli-contracts.test.ts`,
`help-examples-edition.test.ts`, `parity.test.ts` e
`proxmox-mcp-parity.test.ts`, e registre o resultado de cada um.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0094-proxmox-criar-configurar/relatorio-lote-1.md`
com: arquivos criados e alterados, o RED observado por arquivo, cada comando
rodado com o resultado, testes antigos ajustados, o que não foi conferido, o
que ficou para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 1 da 0094 (Proxmox criar e configurar na CLI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0094-proxmox-criar-configurar/relatorio-lote-1.md'
```
