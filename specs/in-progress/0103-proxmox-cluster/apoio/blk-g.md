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

- Specs 0090 a 0102 (módulo `shared/proxmox/`), publicadas até a
  `v2.0.0-dev.116`.
- Proxmox VE 8 ou superior para o uso real.

#### Riscos

- Senha do outro nó vazando em plano, registro ou histórico → só entra
  pelo caminho próprio, e cada superfície tem teste que procura o valor em
  toda a saída e em todo arquivo gravado.
- Remover o nó errado ou tirar o quórum → só nó desligado, nunca o da
  conexão, conta de votos antes do envio e o nome digitado.
- Entrar num cluster apaga a configuração do nó → o plano diz, o nó precisa
  estar vazio e a pessoa digita o nome.
- Rotas que o Proxmox não aceita por token de API → o lote 1 confere nos
  fontes; o que não der sai do escopo com a indicação do `pvecm` (DEC-004).
- Campo diferente da documentação → o lote 1 confere e registra.
- Não há cluster Proxmox nos testes → transporte injetado; a conferência
  real fica devida.

#### Suposições

- O token da conexão tem `Sys.Audit` para ler, `Sys.Modify` para mudar as
  opções e `Sys.Console` para a alta disponibilidade; criar cluster, entrar
  e remover nó pedem `root@pam` em pessoa. A lista vem da documentação; os lotes 1 e 5 conferem nos
  fontes públicos.

### 17. Decisões

- **DEC-001**: esta spec cobre o estado do cluster, as opções do
  datacenter, a alta disponibilidade (recursos e grupos), criar cluster,
  entrar e remover nó; regras de afinidade, QDevice, replicação e Ceph
  ficam fora.
- **DEC-002**: sem tabela nova.
- **DEC-003**: a senha do outro nó entra por `--password-stdin` ou
  `--password-env` na CLI, por rota própria na API e na web, e por campo
  escondido na TUI. A rota de operações e o MCP não juntam nó.
- **DEC-004**: se o Proxmox não aceitar criar cluster, entrar ou remover nó
  por token de API, ou se a conexão local só puder passar a senha como
  argumento, o command recusa antes do envio, explica e indica o `pvecm` no
  nó; a spec é ajustada com o achado.
- **DEC-005**: criar cluster, entrar e remover nó pedem o nome digitado
  (`--confirm-node` ou o nome do cluster) e não existem no MCP; remover nó
  só vale para nó desligado, que não é o da conexão e cuja saída não tira o
  quórum.
- **DEC-006**: os commands ficam sob `proxmox cluster` (`status`,
  `options show|set`, `create`, `join-info`, `join`, `node remove`) e
  `proxmox ha` (`status`, `resource`, `group`). No MCP há duas tools:
  `proxmox_cluster` (leitura, com `resource`) e `proxmox_cluster_action`
  (opções e alta disponibilidade, com `resource` e `action`).
- **DEC-007**: na web o cluster fica numa seção da página do Proxmox, com
  abas, sem rota nova.
- **DEC-008** (27/12/2026, achado do lote 1 nos fontes do `pve-cluster`):
  criar cluster, entrar e remover nó só aceitam `root@pam` em pessoa, e um
  token nunca é `root@pam`. Por isso `cluster join` nunca envia: mostra o
  plano, os avisos e o `pvecm add`, e nenhuma superfície tem campo de
  senha; a DEC-003 deixa de valer. `cluster create` e `cluster node remove`
  executam só pela conexão local, com `--yes` e o nome digitado, e por
  token recusam com o comando do `pvecm`. As escritas da alta
  disponibilidade pedem `Sys.Console`; `migrate` e `relocate` não devolvem
  tarefa; os grupos saíram no Proxmox VE 9 e a leitura diz isso.
