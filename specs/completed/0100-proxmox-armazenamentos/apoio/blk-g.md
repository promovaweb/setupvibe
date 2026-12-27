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

- Specs 0090 a 0099 (módulo `shared/proxmox/`), publicadas até a
  `v2.0.0-dev.113`.
- Proxmox VE 8 ou superior para o uso real.

#### Riscos

- Senha vazando em plano, registro ou histórico → ela só entra pela entrada
  padrão, por variável de ambiente, por campo escondido ou por rota própria
  que não grava o corpo, e cada superfície tem teste que procura o valor.
- Remover a definição de um armazenamento em uso → recusa quando há discos
  de máquinas, aviso para imagens, backups e agendamentos.
- Campo aceito ou recusado pelo Proxmox de forma diferente da documentação
  → o lote 1 confere os campos de cada tipo nos fontes públicos e registra
  o que divergir.
- Não há servidor Proxmox nos testes → transporte injetado; a conferência
  real fica devida.

#### Suposições

- O token da conexão tem `Datastore.Audit` para ler e `Datastore.Allocate`
  para criar, alterar e remover, em `/storage`. A lista vem da documentação
  da API e não foi conferida num servidor; o lote dos manuais confere nos
  fontes públicos do Proxmox.
- A leitura da definição não devolve a senha; o lote 1 confere nos fontes
  públicos quais campos a API devolve e mascara o que for segredo.

### 17. Decisões

- **DEC-001**: esta spec cobre pasta, NFS, CIFS, Proxmox Backup Server,
  LVM, LVM thin e ZFS, sobre o que já existe no nó; os demais tipos só na
  leitura; cluster, usuários, firewall e SDN vão para as seguintes.
- **DEC-002**: sem tabela nova.
- **DEC-003**: a senha entra por `--password-stdin` ou `--password-env` na
  CLI, por `POST /storages` e `PUT /storages/:storage/secret` na API e na
  web, e por campo escondido na TUI. A rota de operações e o MCP não a
  recebem: pelo MCP, criar armazenamento CIFS ou Proxmox Backup Server e
  trocar senha são recusados com a indicação das outras superfícies.
- **DEC-004**: a chave de criptografia do Proxmox Backup Server fica fora;
  a leitura diz só se há uma.
- **DEC-005**: remover tira só a definição. O armazenamento do sistema não
  é removido, e um com discos de máquinas também não.
- **DEC-006**: `proxmox storage` sem subcommand e a tool `proxmox_storage`
  seguem como hoje (o uso por nó). Os commands novos ficam sob
  `proxmox storage`, e no MCP há duas tools novas:
  `proxmox_storage_config` (leitura das definições) e
  `proxmox_storage_action` (as três escritas).
- **DEC-007**: na web os armazenamentos ficam na seção Armazenamento que já
  existe, sem rota nova.
