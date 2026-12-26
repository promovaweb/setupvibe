### 15. Ordem de execução

Um lote por vez, com o Claude Opus 5.6 em esforço médio:

1. Lote 1 (núcleo e CLI): T001 a T012 e T026 a T029.
2. Lote 2 (API e MCP): T013 a T018, T030 e T031.
3. Lote 3 (web, mockup e Storybook): T019 a T022 e T032 a T034.
4. Lote 4 (TUI): T023 a T025 e T035.
5. Lote 5 (manuais): T036.

T037 fica com o orquestrador, junto do commit e da release.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Specs 0090 a 0095 (módulo `shared/proxmox/`), publicadas até a
  `v2.0.0-dev.109`.
- Proxmox VE 8 ou superior para o uso real.

#### Riscos

- VM que não inicia por ordem de boot errada → o plano mostra a ordem atual
  e a nova, só entram dispositivos que existem e a ordem sem disco avisa.
- Perder dado ao mover disco → o volume antigo fica guardado por padrão;
  apagar é escolha explícita, depois da cópia, feita pelo Proxmox.
- Backup pesado disparado sem querer → plano por nó e confirmação; no MCP,
  `dry_run` verdadeiro por padrão.
- Não há servidor Proxmox nos testes → transporte injetado com respostas no
  formato da API; a conferência real fica devida.

#### Suposições

- O token da conexão tem `VM.Config.CDROM`, `VM.Config.Options`,
  `VM.Config.Disk`, `Datastore.AllocateSpace` e `VM.Backup` para o que for
  usar. A lista vem da documentação da API e não foi conferida num
  servidor; o lote dos manuais confere nos fontes públicos do Proxmox.
- Os parâmetros de `move_disk`, `move_volume` e `vzdump` seguem a
  documentação pública; o lote 1 confere nos fontes públicos e registra o
  que divergir.

### 17. Decisões

- **DEC-001**: esta spec cobre mídia, ordem de boot, mover disco e rodar
  agendamento; cloud-init, console, redes do nó, cluster, usuários,
  firewall e Proxmox Backup Server vão para as seguintes.
- **DEC-002**: sem tabela nova — tudo é lido do Proxmox a cada chamada.
- **DEC-003**: mover disco guarda o volume antigo por padrão;
  `--delete-source` apaga depois da cópia, sem confirmação digitada, porque
  o dado continua existindo no destino.
- **DEC-004**: rodar agendamento envia um backup por nó, em sequência, com
  as opções do agendamento — é o que a interface do Proxmox faz, e evita
  carga em todos os nós ao mesmo tempo.
- **DEC-005**: a mudança de armazenamento fica em `guest disk move`, ao
  lado de `disk add` e `disk remove`, e a execução em `backup job run`, ao
  lado dos outros commands de agendamento.
- **DEC-006**: mídia e ordem de boot valem só para VM; em contêiner o
  command recusa com a explicação.
- **DEC-007**: no MCP, a mudança de armazenamento e a execução entram como
  ações das tools `proxmox_guest_disk` e `proxmox_backup_job_action`, e a
  mídia e a ordem ganham tools próprias — a ordem também é leitura.

