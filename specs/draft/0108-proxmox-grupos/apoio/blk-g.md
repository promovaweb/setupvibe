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

- Specs 0090 a 0107 (módulo `shared/proxmox/`, a migração da 0091 e a
  página do nó da 0106), publicadas até a `v2.0.0-dev.121`.
- Proxmox VE 8 ou superior para o uso real.

#### Riscos

- Desligar o grupo errado → o plano lista cada guest, tudo que não é
  ligar pede a quantidade digitada, a execução recusa quando a seleção
  mudou, e o MCP só liga.
- Esvaziar ou desligar o nó errado → nome do nó digitado e plano por
  guest, e nada disso no MCP.
- Sobrecarregar o nó ligando tudo de uma vez → limite de simultâneos
  baixo por padrão, com teto.
- Trocar as etiquetas de um guest por engano → o `PUT` leva a lista
  inteira e o plano mostra o antes e o depois de cada guest.
- Ação em grupo que para no meio → resultado por guest, os outros seguem,
  e o command termina com erro quando algum falha.
- Rota ou privilégio diferente da documentação (`allow-move`,
  `migrateall` por token, quem pode mudar etiqueta) → o lote 1 confere nos
  fontes e registra, como as DECs das specs 0103 a 0107.
- Não há Proxmox nos testes → transporte injetado; a conferência real fica
  devida.

#### Suposições

- O token da conexão tem `Pool.Audit` para ler os pools, `Pool.Allocate`
  para mudá-los, `VM.Audit` para ler os guests, `VM.Config.Options` para
  as etiquetas, `VM.PowerMgmt` para a energia e `VM.Migrate` para a
  migração. A lista vem da documentação; os lotes 1 e 5 conferem nos
  fontes públicos.

### 17. Decisões

- **DEC-001**: esta spec cobre pools de recursos, etiquetas dos guests,
  ações em grupo de energia e as ações de nó inteiro. Regras de etiqueta
  do datacenter, snapshot e backup em grupo, migração de uma seleção
  qualquer e permissões por pool ficam fora.
- **DEC-002**: sem tabela nova.
- **DEC-003**: a ação em grupo envia uma requisição por guest, com limite
  de simultâneos (padrão 2, máximo 8), e acompanha cada tarefa. As ações
  de nó inteiro usam `startall`, `stopall` e `migrateall`.
- **DEC-004**: o MCP lê tudo, cria pool, edita o comentário, põe e tira
  membros, põe e tira etiquetas e liga um grupo, com `dry_run` verdadeiro
  por padrão e `confirm: true`; não desliga, não para, não reinicia e não
  suspende em grupo, não remove pool e não age sobre um nó inteiro.
- **DEC-005**: tudo que não é ligar pede `--confirm-count <quantidade>`,
  que precisa bater com a quantidade de guests na hora da execução.
  Desligar e migrar um nó inteiro e remover um pool pedem
  `--confirm-name`.
- **DEC-006**: os commands: `proxmox pool list|show|create|set|add|drop|
  remove`; `proxmox tag list|show|add|remove`; `proxmox bulk
  plan|start|shutdown|stop|reboot|suspend`; `proxmox node guests
  start|stop|migrate`; e `--tag` em `proxmox guests`. No MCP há duas
  tools: `proxmox_groups` (leitura, com `resource`) e
  `proxmox_groups_action` (com `resource` e `action`).
- **DEC-007**: modelos nunca entram numa ação em grupo. Um guest que já
  está no estado pedido fica fora do envio.
- **DEC-008**: na web a seleção múltipla entra na lista de guests que já
  existe, com a barra de ações no pé da lista; na TUI ela usa a seleção de
  três sinais do padrão do projeto.
