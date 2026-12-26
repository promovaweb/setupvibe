# Brief do lote 1 da spec 0092: testes RED, backups, restauração, migração e CLI

Você é um subagente. O orquestrador (terminal `t5rh`) revisa, valida e cuida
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
- Código, nomes, mensagens da CLI e comentários em inglês, no padrão dos
  arquivos vizinhos.
- Nenhum teste usa rede, um servidor Proxmox real, o programa `pvesh`, o
  `service.db` real, o cofre real nem a pasta `~/.setupvibe` real. Use o
  transporte falso e os bancos temporários que os testes
  `shared/tests/proxmox-*.test.ts` das specs 0090 e 0091 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.

## O pedido

As specs 0090 e 0091 entregaram o Proxmox com leitura, energia, snapshots,
clone e remoção. A spec 0092 acrescenta backups (listar, criar, apagar,
restaurar) e a migração entre nós. Este lote faz o núcleo e a CLI. API do
serviço, MCP, web, TUI e manuais ficam para os lotes seguintes.

## Leia antes

1. `setupvibe/specs/in-progress/0092-proxmox-backups-migracao/spec.md`
   inteira, com atenção a AC-001 a AC-014, aos requisitos FR-001 a FR-005,
   NFR-001 e NFR-002 e às seções 2, 7, 8 e 14.
2. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
3. O módulo que você amplia: `setupvibe/shared/proxmox/transport.ts`,
   `connections.ts`, `resources.ts` (nós, guests e armazenamentos),
   `actions.ts` (`withConnectionLock`, `waitForTask`), `snapshots.ts`
   (`sendTask`, plano com `warning`) e `lifecycle.ts` (próximo ID livre,
   validação do ID, clone e remoção).
4. `setupvibe/shared/commands/proxmox.ts`: como os commands da spec 0091
   montam plano, `--dry-run`, `--yes`, `--confirm`, `--timeout`, `--json`,
   exemplos e códigos de saída. Os commands novos seguem o mesmo desenho.
5. Os testes `setupvibe/shared/tests/proxmox-snapshots.test.ts` e
   `proxmox-lifecycle.test.ts`, para reaproveitar o transporte falso.

## Tarefas deste lote

T001 a T014 e T028 a T031 da seção 14.

1. Testes RED primeiro: um caso por cenário, com o comentário
   `// SPECSFY: AC-0NN` (um AC por caso, e pelo menos três casos por AC), em
   `shared/tests/proxmox-backups.test.ts` (AC-001 a AC-011) e
   `shared/tests/proxmox-migrate.test.ts` (AC-012 a AC-014). Rode e anote o
   RED no relatório antes do código.
2. T028: `shared/proxmox/backups.ts`, leitura e criação.
   - `listBackups`: para cada armazenamento ativo cujo `content` inclui
     `backup`, `GET /nodes/{node}/storage/{storage}/content` com
     `content=backup` (e `vmid` quando filtrado). Armazenamento
     compartilhado é lido uma vez só, por um nó online. Cada item traz
     `volid`, `storage`, `node`, `vmid`, `type` (`qemu` ou `lxc`, pelo nome
     do volume ou pelo campo `subtype`), `createdAt` (ISO, vindo de `ctime`
     em segundos), `size`, `format`, `notes` e `protected` (booleano),
     validado com zod e ordenado do mais novo para o mais antigo.
   - Criar: `POST /nodes/{node}/vzdump` com `vmid`, `storage`, `mode`
     (`snapshot`, `suspend` ou `stop`; padrão `snapshot`), `compress`
     (`zstd`, `gzip`, `lzo` ou `none`, enviado como `0`; padrão `zstd`),
     `notes-template` e `protected`. Sem `--storage`, usa o único
     armazenamento de backup do nó do guest; com mais de um, recusa pedindo
     a escolha e listando os nomes. O plano do modo `stop` avisa que o
     guest fica desligado durante a cópia. Em armazenamento do tipo `pbs`
     a compressão não é enviada e o plano diz o motivo. O resultado traz o
     UPID, o `exitStatus` e o volume do backup novo, achado relendo a lista.
3. T029: remoção e restauração em `shared/proxmox/backups.ts`.
   - Apagar: `DELETE /nodes/{node}/storage/{storage}/content/{volume}`, com
     o volume codificado no caminho. Recusa backup protegido e volume que
     não existe, antes de qualquer escrita.
   - Restaurar: VM por `POST /nodes/{node}/qemu` (`vmid`, `archive`,
     `storage`, `force`); contêiner por `POST /nodes/{node}/lxc` (`vmid`,
     `ostemplate`, `restore=1`, `storage`, `force`). Sem `--vmid`, o destino
     é `GET /cluster/nextid`. ID já em uso sem `--force` é recusado dizendo
     como sobrescrever. Com `--force`: o guest precisa estar `stopped`, ser
     do mesmo tipo do backup, e o plano traz em `warning` que os discos
     atuais serão substituídos.
4. T030: commands `proxmox backup list|create|remove|restore` em
   `shared/commands/proxmox.ts`. `remove` exige `--confirm <volume>`;
   `restore` com `--force` exige `--confirm <vmid>`; `--yes` não substitui.
   `restore` sem `--force` e `create` pedem a confirmação comum.
5. T031: `shared/proxmox/migrate.ts` e o command
   `proxmox guest migrate <vmid> --target <nó>`.
   - Recusa conexão com um nó só, destino igual à origem, nó que não
     existe e nó offline, sem nenhuma escrita.
   - VM: lê `GET /nodes/{node}/qemu/{vmid}/migrate`; destino fora de
     `allowed_nodes` é recusado com o motivo de `not_allowed_nodes`; com
     `local_disks` preenchido exige `--with-local-disks`. VM ligada envia
     `online=1`. `--target-storage` vira `targetstorage`.
   - Contêiner: `POST /nodes/{node}/lxc/{vmid}/migrate`; ligado envia
     `restart=1` e o plano avisa do reinício. `--target-storage` vira
     `target-storage`.
   - O resultado traz o UPID, o `exitStatus` e o nó novo do guest.
6. Tempo de espera padrão de 1800 s em backup, restauração e migração, com
   `--timeout`. Quando passa do tempo, o erro diz que a tarefa continua no
   Proxmox e mostra o UPID.

Decisões já tomadas, para você não parar:

- Os commands de escrita seguem os códigos de saída dos commands da spec
  0091, e o estado da tarefa se chama `exitStatus`.
- A saída `--json` segue o formato das ações da spec 0091: plano em
  `--dry-run` e, na execução, `upid`, `exitStatus` e o que a ação produziu.
- A confirmação digitada vale também com `--json`.
- Erro do Proxmox chega inteiro ao operador.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/proxmox/backups.ts` e `migrate.ts` (novos)
- `setupvibe/shared/proxmox/resources.ts`, `lifecycle.ts` e `snapshots.ts`,
  só para exportar uma função que já existe; liste cada mudança
- `setupvibe/shared/commands/proxmox.ts`
- `setupvibe/shared/tests/proxmox-backups.test.ts` e
  `proxmox-migrate.test.ts` (novos)
- testes e snapshots existentes que quebrarem por causa dos commands novos
  (ajuda da CLI, contratos): ajuste e liste cada um no relatório

Não toque em API do serviço, `shared/parity.ts`, MCP, TUI, web, docs nem na
spec. Se um teste de paridade ou de cobertura de documentação reclamar que
os commands novos ainda não têm rota, tool, tela ou manual, anote no
relatório: os lotes 2 a 5 ligam essas partes. Se precisar de outro arquivo,
pare e explique no relatório.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-backups.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-migrate.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-snapshots.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-lifecycle.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez e com o mesmo formato, `cli-contracts.test.ts`,
`help-examples-edition.test.ts`, `parity.test.ts` e
`proxmox-mcp-parity.test.ts`, e registre o resultado de cada um.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0092-proxmox-backups-migracao/relatorio-lote-1.md`
com: arquivos criados e alterados, o RED observado por arquivo, cada comando
rodado com o resultado, testes antigos ajustados, o que não foi conferido, o
que ficou para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5rh 'Lote 1 da 0092 (Proxmox backups, restauração e migração na CLI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0092-proxmox-backups-migracao/relatorio-lote-1.md'
```
