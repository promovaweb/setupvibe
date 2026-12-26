# Brief do lote 2 da spec 0096: API e MCP da mídia, da ordem de boot, de mover disco e de rodar agendamento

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
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0095 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

O lote 1 entregou o núcleo e a CLI da spec 0096: `proxmox guest media`,
`proxmox guest boot`, `proxmox guest disk move` e
`proxmox backup job run`. Este lote liga a API do serviço e o MCP. Web, TUI
e manuais ficam para os lotes seguintes.

## Leia antes

1. `setupvibe/specs/in-progress/0096-proxmox-midia-boot-mover-disco/spec.md`:
   AC-013 a AC-018, FR-005, FR-006, NFR-001 a NFR-003 e a seção 10.
2. `setupvibe/specs/in-progress/0096-proxmox-midia-boot-mover-disco/relatorio-lote-1.md`.
3. O que a spec 0095 fez, que é o modelo:
   `setupvibe/shared/service/api/routes/proxmox.ts`,
   `setupvibe/shared/service/api/openapi.ts`,
   `setupvibe/shared/service/api/operations/catalog.ts`,
   `setupvibe/shared/parity.ts`, `setupvibe/shared/mcp/tools.ts`
   (`proxmox_guest_disk`, `proxmox_guest_nic`, `proxmox_backup_job_action`)
   e os testes `setupvibe/shared/tests/proxmox-hardware-api.test.ts` e
   `proxmox-hardware-mcp.test.ts`.
4. `setupvibe/shared/proxmox/guest-media.ts`, `guest-hardware.ts`,
   `backup-jobs.ts` e os quatro commands novos em
   `setupvibe/shared/commands/proxmox.ts`, do lote 1.

## Tarefas deste lote

T013 a T018, T030 e T031 da seção 14.

1. Testes RED primeiro, um caso por cenário com `// SPECSFY: AC-0NN` (pelo
   menos três casos por AC), em `shared/tests/proxmox-media-api.test.ts`
   (AC-013, AC-014, AC-015) e `shared/tests/proxmox-media-mcp.test.ts`
   (AC-016, AC-017, AC-018). Anote o RED no relatório antes do código.
2. T030, API:
   - Catálogo de operações: aceitar `proxmox guest media`,
     `proxmox guest boot` (só com `--order`; a leitura não é operação),
     `proxmox guest disk move` e `proxmox backup job run` em
     `POST /api/v1/operations`, com as opções de cada command, incluindo
     `--timeout`. Opção que o command não tem é recusada.
   - `bootOrder` no esquema do guest e no OpenAPI (o lote 1 pode já ter
     posto a linha; confira).
   - A leitura da ordem com os dispositivos (`proxmox guest boot` sem
     `--order`) precisa chegar à web: acrescente `bootDevices` ao detalhe
     do guest (`id`, `kind` e `label`, lista vazia em contêiner), pela
     mesma função do lote 1, e descreva no OpenAPI. Ajuste os testes que
     conferem o formato do guest.
   - Erros no padrão das rotas vizinhas: 400 `invalid_argument`, 401
     `session_required`, 404 `connection_not_found`.
   - `shared/parity.ts`: as quatro operações (a leitura da ordem de boot
     aponta para o detalhe do guest), sem `key`.
3. T031, MCP, em stdio e HTTP, só nas edições com a capacidade `proxmox`:
   - `proxmox_guest_media` (connection, vmid, iso, eject, drive; dry_run
     verdadeiro por padrão).
   - `proxmox_guest_boot` (connection, vmid, order): sem `order` é leitura
     e não pede confirmação; com `order` é escrita, com dry_run verdadeiro
     por padrão.
   - `proxmox_guest_disk` ganha a ação `move` (disk, storage,
     delete_source, format, timeout).
   - `proxmox_backup_job_action` ganha a ação `run` (id, node, timeout).
   Execução com `dry_run` falso pede `confirm: true`, como nas outras
   tools. Opção que não vale para a ação é recusada, não ignorada. As de
   escrita entram no modo `actions` do HTTP como as da spec 0095. Atualize
   a contagem de tools (de 78 para 80), os snapshots e os testes de
   paridade. Falha deixada pelo lote 1 em `proxmox-mcp-parity.test.ts` ou
   em `parity.test.ts` precisa sair.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/service/api/routes/proxmox.ts`
- `setupvibe/shared/service/api/openapi.ts`
- `setupvibe/shared/service/api/operations/catalog.ts`
- `setupvibe/shared/parity.ts`, `setupvibe/shared/mcp/tools.ts`
- `setupvibe/shared/tests/proxmox-media-api.test.ts` e
  `proxmox-media-mcp.test.ts` (novos)
- pequenos ajustes em `setupvibe/shared/proxmox/*.ts` e
  `setupvibe/shared/commands/proxmox.ts` quando a rota ou a tool precisar de
  uma função exportada ou de um campo; liste cada um no relatório
- `setupvibe/web/src/lib/types.ts` e `web/tests/redesign-routes.json`, só
  se um teste de tipos do guest exigir o campo novo; liste no relatório
- testes e snapshots existentes que quebrarem (contagem de tools, OpenAPI,
  paridade, formato do guest): ajuste e liste cada um no relatório

Não toque em TUI, no resto da web, mockup, docs nem na spec. Se um teste de
paridade da TUI ou da web, ou a cobertura de documentação, reclamar das
operações e tools novas, anote no relatório: os lotes 3 a 5 ligam essas
partes.

A máquina está com pouca memória livre: rode um teste por vez e não deixe
processo em segundo plano.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-media-api.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-media-mcp.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez, `proxmox-guest-media`, `proxmox-disk-move`,
`proxmox-job-run`, `proxmox-resources`, `proxmox-api`,
`proxmox-mcp-parity`, `proxmox-hardware-api`, `proxmox-hardware-mcp`,
`proxmox-jobs-api`, `proxmox-jobs-mcp`, `mcp-stdio-parity`, `mcp-editions`,
`mcp-tools`, `service-mcp-http`, `service-mcp-tools`,
`service-api-parity-ops`, `service-api-openapi`, `parity` e
`web/tests/modules/proxmox.test.tsx`, e registre o resultado de cada um.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0096-proxmox-midia-boot-mover-disco/relatorio-lote-2.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, testes antigos ajustados, o que não foi conferido, o que ficou
para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 2 da 0096 (Proxmox mídia, boot, mover disco e rodar agendamento na API e no MCP): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0096-proxmox-midia-boot-mover-disco/relatorio-lote-2.md'
```

## Avisos do lote 1 e pedidos do orquestrador

Leia o relatório do lote 1. Além da API e do MCP, faça estes ajustes no
núcleo, com casos novos nos testes do lote 1 (marcados com o AC citado) e
a lista de cada mudança no relatório:

- **Opções do agendamento** (`shared/proxmox/backup-jobs.ts`, AC-011):
  `backup job run` repassa ao `vzdump` todas as opções que o agendamento
  tem e que o `vzdump` aceita, como a interface do Proxmox faz
  (`Backup.js`), e não só a lista fechada do lote 1: `protected`,
  `fleecing`, `bwlimit`, `exclude-path`, `mailto`, `mailnotification`,
  `notification-mode`, `performance`, `zstd`, `pigz`, `ionice`, `lockwait`,
  `stopwait`, `tmpdir`, `stdexcludes`, `pbs-change-detection-mode` e o que
  mais a fonte listar. Ficam de fora só as chaves do próprio agendamento
  (`id`, `schedule`, `enabled`, `comment`, `next-run`, `type`, `node`,
  `all`, `exclude`, `pool`, `repeat-missed`). O plano mostra as opções que
  vão; o aviso de opções deixadas de fora sai.
- **Modelos** (AC-010): o agendamento no horário copia também os modelos.
  A execução imediata passa a incluí-los, para rodar igual.
- **Contêiner ligado** (`guest-hardware.ts`, AC-009): `move_volume` sempre
  recusa contêiner ligado. Recuse antes de enviar, dizendo para desligar.
- **Ordem de boot** (`guest-media.ts`, AC-004 e AC-006): `usbN` e
  `hostpciN` que existem na configuração entram em `devices` (`kind`
  `usb` e `pci`) e são aceitos em `--order`, para não sumirem ao gravar.
- O plano do agendamento vem em `plan.runs`, um item por nó: a operação da
  API e a tool devolvem esse formato.
- O resultado com falha parcial traz `failed`, `runs` e `errorKind` por
  nó: a operação da API termina com falha e mantém as linhas dos nós.
