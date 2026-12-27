### 15. Ordem de execução

Um lote por vez, com o Claude Opus 5.6 em esforço médio:

1. Lote 1 (núcleo e CLI): T001 a T011 e T024 a T026.
2. Lote 2 (API e MCP): T012 a T017, T027 e T028.
3. Lote 3 (web, mockup e Storybook): T018 a T020 e T029 a T031.
4. Lote 4 (TUI): T021 a T023 e T032.
5. Lote 5 (manuais): T033.

T034 fica com o orquestrador, junto do commit e da release.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Specs 0090 a 0104 (módulo `shared/proxmox/`), publicadas até a
  `v2.0.0-dev.118`.
- Proxmox VE 8 ou superior para o uso real.

#### Riscos

- Apagar o disco errado → o disco do sistema nunca é tocado; disco em uso é
  recusado; o plano mostra modelo, número de série e tamanho; limpar e
  remover pedem o nome digitado; a execução confere que o disco ainda é o
  do plano; o MCP não limpa nem remove. Cada regra tem teste.
- `/dev/sdX` trocar de disco entre o plano e a execução → a execução relê
  o disco e compara o número de série antes de enviar.
- Marca de disco do sistema errada → a regra é conservadora: na dúvida
  (uso que o SetupVibe não reconhece), o disco é tratado como em uso.
- Rota que não serve a um token ou privilégio diferente da documentação →
  o lote 1 confere nos fontes e registra, como a DEC-008 da spec 0103.
- Não há Proxmox nos testes → transporte injetado; a conferência real fica
  devida.

#### Suposições

- O token da conexão tem `Sys.Audit` em `/` para ler os discos,
  `Sys.Modify` para mudar e `Datastore.Allocate` em `/storage` para
  registrar o armazenamento. A lista vem da documentação; os lotes 1 e 5
  conferem nos fontes públicos.

### 17. Decisões

- **DEC-001**: esta spec cobre discos físicos, SMART, GPT, limpar, e pools
  LVM, LVM-thin, ZFS e diretório. Ceph, iSCSI, dRAID, cache e log do ZFS,
  trocar disco, ampliar pool, scrub e testes de SMART ficam fora.
- **DEC-002**: sem tabela nova.
- **DEC-003**: o disco do sistema nunca é inicializado, limpo nem usado num
  pool, em nenhuma superfície e com nenhuma opção. Não existe `--force`
  para isso.
- **DEC-004**: o MCP lê, inicializa disco vazio e cria pool, com `dry_run`
  verdadeiro por padrão e `confirm: true`; não limpa disco, não remove pool
  e não tem `cleanup_disks`.
- **DEC-005**: limpar um disco pede `--confirm <caminho>` e remover um pool
  pede `--confirm-name <nome>`; `--yes` sozinho não basta.
- **DEC-006**: os commands ficam sob `proxmox disk` (`list`, `show`,
  `init`, `wipe`) e `proxmox disk pool` (`list`, `show`, `create`,
  `remove`), com `--kind` entre `lvm`, `lvmthin`, `zfs` e `directory`. No
  MCP há duas tools: `proxmox_disks` (leitura, com `resource`) e
  `proxmox_disks_action` (com `resource` e `action`).
- **DEC-007**: criar pool registra o armazenamento por padrão
  (`add_storage`), e `--no-storage` desliga.
- **DEC-008**: na web os discos ganham uma seção na página do Proxmox, sem
  rota nova.
- **DEC-009** (27/12/2026, achados do lote 1 nos fontes do `pve-storage`):
  a rota `wipedisk` não declara permissão, e o Proxmox recusa todo token,
  inclusive os de `root@pam`. Limpar um disco executa só pela conexão
  local; por token o plano sai com o aviso e a execução é recusada com o
  comando do nó. As outras rotas servem a um token com `Sys.Audit` (ler) e
  `Sys.Modify` (mudar), mais `Datastore.Allocate` em `/storage` para
  registrar ou tirar o armazenamento. O ZFS reserva nomes (`mirror`,
  `raidz`, `spare`, `draid` e `log` no começo), e eles são recusados.
  O nível `single` aceita um disco só. Um nome que já existe como
  armazenamento é recusado mesmo em outro nó. O pool do sistema (`pve`,
  `rpool` ou o que divide disco com ele, incluído o `local-lvm` padrão)
  nunca é removido. Um disco entregue inteiro a uma máquina conta como em
  uso. O desgaste sai como o que já foi gasto, em porcentagem. O Proxmox
  não informa o disco de um diretório: ele só aparece quando um único
  serve, marcado como deduzido.
