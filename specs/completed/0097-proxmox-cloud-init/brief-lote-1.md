# Brief do lote 1 da spec 0097: núcleo e CLI do cloud-init do Proxmox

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
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0096 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

As specs 0090 a 0096 entregaram o Proxmox com leitura, energia, snapshots,
clone, remoção, backups, restauração, migração, agendamentos, criação de VM
e de contêiner, recursos, imagens, discos, placas de rede, mídia e ordem de
boot. A spec 0097 acrescenta o cloud-init das VMs: leitura, alteração,
unidade, regeneração da imagem e a configuração gerada. Este lote faz o
núcleo e a CLI. API do serviço, MCP, web, TUI e manuais ficam para os lotes
seguintes.

## A regra da senha (leia duas vezes)

A senha do cloud-init é segredo e não passa por nenhuma superfície
(PR-004, NFR-002, DEC-003):

- Não existe opção `--password` nem campo equivalente. Nada lê senha de
  argumento, de arquivo, de variável de ambiente nem da entrada padrão.
- O Proxmox devolve `cipassword` mascarado ou em resumo criptográfico.
  Nenhum dos dois sai: a leitura traz só `passwordSet` (booleano).
- Na configuração gerada (`dump`), toda linha de senha (`password:`,
  `passwd:`, `hashed_passwd:`, `chpasswd` com lista) sai como
  `password: (oculta)`, em texto e em JSON, antes de o texto chegar a
  qualquer saída, registro ou erro.
- Chave privada colada em `--ssh-key` é recusada sem repetir o texto na
  mensagem.
- Os testes usam valores falsos evidentes e conferem que eles não aparecem
  na saída.

## Leia antes

1. `setupvibe/specs/in-progress/0097-proxmox-cloud-init/spec.md` inteira,
   com atenção a AC-001 a AC-015, aos requisitos FR-001 a FR-004, NFR-001 e
   NFR-002 e às seções 2, 7, 8, 14 e 17.
2. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
3. O módulo que você amplia: `setupvibe/shared/proxmox/resources.ts`
   (`getGuest`, `disksOf`, `nicsOf`, `bootDevicesOf`, `unusedDisksOf`,
   `listStorage`, `guestPath`), `guest-media.ts` (`isCloudInit`,
   `DRIVE_POSITIONS`, `planMediaChange`, `runMediaChange` como modelo de
   plano, envio a `config` e espera do UPID), `guest-hardware.ts`
   (`planDiskAdd`, `planDiskRemove`: posição livre, armazenamento que
   aceita `images`, apagar o `unusedN` que sobra), `guest-config.ts` (a
   lista `delete` na gravação) e `actions.ts` (`withConnectionLock`,
   `waitForTask`).
4. `setupvibe/shared/commands/proxmox.ts`: como `proxmox guest media`,
   `proxmox guest boot` (leitura sem opção de escrita),
   `proxmox guest disk add` e `proxmox guest nic set` montam plano,
   `--dry-run`, `--yes`, `--json`, exemplos e códigos de saída, e como uma
   opção repetível é declarada.
5. Os testes `setupvibe/shared/tests/proxmox-guest-media.test.ts` e
   `proxmox-guest-hardware.test.ts`, para reaproveitar o transporte falso.

## Tarefas deste lote

T001 a T015 e T028 a T030 da seção 14.

1. Testes RED primeiro: um caso por cenário, com o comentário
   `// SPECSFY: AC-0NN` (um AC por caso, e pelo menos três casos por AC), em
   `shared/tests/proxmox-cloudinit.test.ts` (AC-001 a AC-009) e
   `shared/tests/proxmox-cloudinit-drive.test.ts` (AC-010 a AC-015). Rode e
   anote o RED no relatório antes do código.
2. T028: `shared/proxmox/cloudinit.ts`, sob `withConnectionLock` nas
   escritas, e `cloudInit` em `resources.ts`.
   - `readCloudInit`: só VM (contêiner é recusado com a explicação). Lê a
     configuração da VM e devolve:
     `drive` (`{ id, volume, storage }` ou `null`), `user` (texto ou
     `null`), `passwordSet`, `sshKeys` (lista de `{ type, comment,
     fingerprint }`, com a impressão digital SHA256 em base64 sem
     preenchimento, como o `ssh-keygen -lf` mostra; chave que não der para
     ler entra com `fingerprint: null`), `networks` (uma entrada por placa
     `netN` da VM, com `net`, `bridge`, `ip`, `gateway`, `ip6`, `gateway6`,
     em que `ip` é `"dhcp"`, um CIDR ou `null` e `ip6` é `"auto"`,
     `"dhcp"`, um CIDR ou `null`; `configured` falso quando não há
     `ipconfigN`), `nameserver`, `searchdomain`, `upgrade` (verdadeiro
     quando `ciupgrade` não existe ou é 1), `type` (`citype` ou `null`),
     `custom` (`cicustom` ou `null`) e `pending` (nomes dos campos que
     mudaram depois da última imagem, a partir de
     `GET <guestPath>/cloudinit`, traduzidos para os nomes desta leitura:
     `user`, `password`, `sshKeys`, `network:net0`, `nameserver`,
     `searchdomain`, `upgrade`). Se o Proxmox responder que a rota não
     existe (501 ou 404), `pending` é `null` e a leitura traz um aviso.
     Sem unidade, não chame a rota de pendentes: `pending` é lista vazia.
   - `sshkeys` vem da API codificado como URL (`%20`, `%0A`); decodifique
     antes de separar por linha.
   - `planCloudInitSet` e `runCloudInitSet`. Entradas: `user`, `sshKeys`
     (lista) ou `noSshKeys`, `ip` e `ip6` (mapas por placa), `nameserver`,
     `searchdomain`, `upgrade`, `clearPassword`, `regenerate` (padrão
     verdadeiro). Texto vazio tira o campo. Validação, antes de qualquer
     escrita: pelo menos uma mudança pedida; usuário no formato de nome de
     usuário Linux (letras minúsculas, dígitos, `_`, `-`, até 32, começando
     por letra ou `_`); cada chave no formato `<tipo> <base64> [comentário]`
     com tipo conhecido (`ssh-ed25519`, `ssh-rsa`, `ecdsa-sha2-nistp256`,
     `ecdsa-sha2-nistp384`, `ecdsa-sha2-nistp521`, `sk-ssh-ed25519@openssh.com`,
     `sk-ecdsa-sha2-nistp256@openssh.com`) e base64 que decodifica; texto
     com `PRIVATE KEY` é recusado dizendo que é chave privada, sem eco;
     `sshKeys` e `noSshKeys` juntos são recusados; a placa de `ip` e `ip6`
     precisa existir na VM (o erro lista as que existem); `ip` é `dhcp` ou
     IPv4 com tamanho (`/0` a `/32`), com `gw=` IPv4 opcional só no
     endereço fixo; `ip6` é `auto`, `dhcp` ou IPv6 com tamanho (`/0` a
     `/128`), com `gw=` IPv6 opcional só no endereço fixo; `nameserver`
     é um ou mais endereços IPv4 ou IPv6 separados por espaço ou vírgula
     (gravados separados por espaço); `searchdomain` é nome de domínio.
     `ip` e `ip6` de uma placa são fundidos com o que já está em
     `ipconfigN`: mudar só o IPv4 preserva o IPv6 e vice-versa; esvaziar os
     dois tira `ipconfigN`.
   - O plano traz a VM, `changes` (lista de `{ field, from, to }`, com os
     mesmos nomes de `pending`; nas chaves, `from` e `to` são contagens e a
     lista de impressões digitais, nunca o texto base64 inteiro),
     `regenerates` (verdadeiro quando há unidade e `regenerate` não foi
     desligado) e os avisos: VM ligada (vale no próximo início) e VM sem
     unidade. Sem mudança efetiva: `changed: false`, sem escrita.
   - A gravação é um `POST <guestPath>/config` com os campos novos e
     `delete` com os que saem (lista separada por vírgula), esperando o
     UPID quando vier. `sshkeys` vai com as chaves unidas por `\n` e
     passadas por `encodeURIComponent` (a API pede o valor já codificado;
     o transporte codifica o formulário por cima). `ciupgrade` vai como 0
     ou 1. Depois, com `regenerates`, `PUT <guestPath>/cloudinit`. Confira
     se `shared/proxmox/transport.ts` aceita o método `PUT`; se não
     aceitar, acrescente para a API e para o `pvesh` (`pvesh set`) e cubra
     com um caso em `shared/tests/proxmox-transport.test.ts`.
   - Modelo (`template`) é aceito: a configuração é gravada e, com unidade,
     a imagem é regenerada.
   - Em `resources.ts`, o detalhe do guest ganha `cloudInit`: o objeto de
     `readCloudInit` na VM e `null` no contêiner. Para não custar uma
     requisição a mais em toda leitura de detalhe, monte-o da configuração
     que `getGuest` já leu, com `pending` vindo da rota de pendentes só
     quando há unidade; falha nessa rota não derruba o detalhe.
3. T029, no mesmo módulo:
   - `planCloudInitDrive` e `runCloudInitDrive`. Uma de duas: `storage`
     (criar) ou `remove`. Criar: a VM não pode já ter unidade; o
     armazenamento precisa existir no nó e aceitar `images`; a posição é
     `drive`, que precisa ser uma posição de disco livre (`ideN`, `sataN`,
     `scsiN`), ou, sem `drive`, `ide2` quando livre, senão a primeira livre
     entre `ide0`, `ide1`, `ide3`, `sata0` a `sata5`, `scsi0` a `scsi30`.
     Envia `POST <guestPath>/config` com `<posição>=<storage>:cloudinit`,
     espera a tarefa, relê e devolve posição e volume. Remover: a VM
     precisa ter unidade; envia `delete=<posição>`, espera, relê e apaga o
     `unusedN` que ficou com o volume `vm-<vmid>-cloudinit` (como
     `disk remove` faz com o volume de um disco). O plano de remover traz o
     volume e diz que os campos gravados ficam.
   - `planCloudInitRegenerate` e `runCloudInitRegenerate`: só com unidade;
     o plano traz os campos pendentes; executa `PUT <guestPath>/cloudinit`
     e diz se havia mudança pendente.
   - `dumpCloudInit(type)`: `type` é `user` (padrão), `network` ou `meta`;
     `GET <guestPath>/cloudinit/dump?type=<type>`; devolve `{ type, text }`
     com a senha mascarada pela função `maskSecrets`, exportada e testada à
     parte com `password:`, `passwd:`, `hashed_passwd:` e uma lista
     `chpasswd`.
4. T030: commands em `shared/commands/proxmox.ts`:
   `proxmox guest cloudinit <vmid>` (leitura),
   `proxmox guest cloudinit set <vmid>` (`--user`, `--ssh-key` repetível,
   `--no-ssh-keys`, `--ip` e `--ip6` repetíveis no formato
   `<placa>=<valor>`, `--nameserver`, `--searchdomain`, `--upgrade on|off`,
   `--clear-password`, `--no-regenerate`),
   `proxmox guest cloudinit drive <vmid>` (`--storage`, `--drive`,
   `--remove`), `proxmox guest cloudinit regenerate <vmid>` e
   `proxmox guest cloudinit dump <vmid>` (`--type`), todos com
   `--connection` e `--json`, e as escritas com `--dry-run` e `--yes`.
   `proxmox guest show` em texto ganha a linha do cloud-init (unidade,
   usuário e quantas chaves) nas VMs que têm unidade ou campo gravado.
   Se o registro de commands não deixar `guest cloudinit` ser ao mesmo
   tempo leitura e grupo, use `proxmox guest cloudinit show <vmid>` para a
   leitura, mantenha os outros quatro e registre no relatório: o
   orquestrador ajusta a spec.

Decisões já tomadas, para você não parar:

- A saída `--json` segue o formato de `guest media`: o plano em `--dry-run`
  e, na execução, o resultado com `upid` quando houve tarefa.
- Os códigos de saída seguem os dos commands das specs 0091 a 0096.
- Erro do Proxmox chega inteiro ao operador, depois de passar por
  `maskSecrets`.
- Nenhuma dessas ações pede texto digitado (DEC-006).
- `cicustom` e `citype` só são lidos (DEC-007).
- Confira na documentação e nos fontes públicos do Proxmox, pela rede
  (`qemu-server`: `PVE/API2/Qemu.pm`, `PVE/QemuServer.pm`,
  `PVE/QemuServer/Cloudinit.pm`): os nomes e formatos de `ciuser`,
  `sshkeys`, `ipconfigN`, `nameserver`, `searchdomain`, `ciupgrade`, o
  volume `<storage>:cloudinit`, as rotas `cloudinit` (GET e PUT) e
  `cloudinit/dump`, o formato da resposta de pendentes e os privilégios de
  cada campo e rota. Se divergirem do que a spec descreve, siga a fonte e
  registre a diferença no relatório, com o privilégio de cada operação
  para o lote dos manuais. Os testes não usam rede.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/proxmox/cloudinit.ts` (novo)
- `setupvibe/shared/proxmox/resources.ts`
- `setupvibe/shared/proxmox/transport.ts`, só se faltar o método `PUT`
- `setupvibe/shared/proxmox/guest-media.ts`, `guest-hardware.ts`,
  `guest-config.ts`, `provision.ts` e `actions.ts`, só para exportar o que
  já existe; liste cada mudança
- `setupvibe/shared/commands/proxmox.ts`
- `setupvibe/shared/tests/proxmox-cloudinit.test.ts` e
  `proxmox-cloudinit-drive.test.ts` (novos)
- `setupvibe/shared/service/api/routes/proxmox.ts`, só o campo `cloudInit`
  no esquema do guest
- `setupvibe/web/src/lib/types.ts` e `web/tests/redesign-routes.json`, só
  se um teste de tipos do guest exigir o campo novo (o segundo guarda o
  sha256 do primeiro)
- testes e snapshots existentes que quebrarem (formato do guest, ajuda da
  CLI, contratos): ajuste o mínimo e liste cada um no relatório

Não toque no resto da API do serviço, em `shared/parity.ts`, MCP, TUI, web,
docs nem na spec. Se um teste de paridade ou de cobertura de documentação
reclamar que os commands novos ainda não têm tool, tela ou manual, anote no
relatório: os lotes 2 a 5 ligam essas partes.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-cloudinit.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-cloudinit-drive.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez e com o mesmo formato, os outros arquivos
`shared/tests/proxmox-*.test.ts`, `cli-contracts.test.ts`,
`help-examples-edition.test.ts`, `parity.test.ts`,
`service-api-openapi.test.ts`, `tui-proxmox.test.ts`,
`tui-proxmox-media.test.ts` e `web/tests/modules/proxmox.test.tsx`, e
registre o resultado de cada um. A máquina está com pouca memória: um
comando por vez, sem laços nem grupos simultâneos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0097-proxmox-cloud-init/relatorio-lote-1.md`
com: arquivos criados e alterados, o RED observado por arquivo, cada comando
rodado com o resultado, testes antigos ajustados, o que foi conferido nos
fontes do Proxmox (com os privilégios), o que não foi conferido, o que ficou
para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 1 da 0097 (Proxmox cloud-init na CLI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0097-proxmox-cloud-init/relatorio-lote-1.md'
```
