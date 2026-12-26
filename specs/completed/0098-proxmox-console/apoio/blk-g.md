### 15. Ordem de execução

Um lote por vez, com o Claude Opus 5.6 em esforço médio:

1. Lote 1 (núcleo e CLI): T001 a T009 e T022 a T024.
2. Lote 2 (API e MCP): T010 a T015, T025 e T026.
3. Lote 3 (web, mockup e Storybook): T016 a T018, T027 e T028.
4. Lote 4 (TUI): T019 a T021 e T029.
5. Lote 5 (manuais): T030.

T031 fica com o orquestrador, junto do commit e da release.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Specs 0090 a 0097 (módulo `shared/proxmox/`), publicadas até a
  `v2.0.0-dev.111`.
- Proxmox VE 8 ou superior para o uso real.

#### Riscos

- Terminal preso em modo bruto depois de um erro → o modo normal é
  devolvido em todo caminho de saída, com teste para cada um.
- Tíquete exposto → o tíquete só existe na memória da sessão, as mensagens
  passam por uma máscara e a sessão não entra no histórico.
- Agente operando uma máquina por console → a API e o MCP não abrem sessão
  nem enviam teclas.
- Protocolo diferente entre versões do Proxmox → o lote 1 confere nos
  fontes públicos e registra o que divergir.
- Não há servidor Proxmox nos testes → transporte e WebSocket injetados; a
  conferência real fica devida.

#### Suposições

- O token da conexão tem `VM.Console` nas máquinas e `Sys.Console` no nó
  para o shell. A lista vem da documentação da API e não foi conferida num
  servidor; o lote dos manuais confere nos fontes públicos do Proxmox.
- O WebSocket do Proxmox aceita a credencial de token de API no cabeçalho,
  com o tíquete da sessão no endereço; o lote 1 confere nos fontes
  públicos e registra o que divergir.

### 17. Decisões

- **DEC-001**: esta spec cobre o console de texto no terminal e o endereço
  do console gráfico; o console embutido na web, redes do nó, cluster,
  usuários, firewall e Proxmox Backup Server vão para as seguintes.
- **DEC-002**: sem tabela nova, e a sessão não entra no histórico de
  operações.
- **DEC-003**: a sessão só abre na CLI e na TUI, para uma pessoa num
  terminal. A API, o MCP e a web entregam o endereço e o command; os dois
  commands entram em `TERMINAL_ONLY`, como `qemu vm console`.
- **DEC-004**: a tecla de saída da sessão pela API é Ctrl+], mostrada
  antes de a sessão começar; na conexão local valem as teclas de `qm
  terminal` e de `pct console`, também mostradas antes.
- **DEC-005**: o endereço do console aponta para a interface do Proxmox,
  que pede o login dela; nenhum tíquete vai no endereço.
- **DEC-006**: VM sem porta serial não ganha a porta por este command: ele
  explica e mostra o console gráfico.
- **DEC-007**: no MCP há uma tool só, `proxmox_console`, de leitura, por
  máquina ou por nó.
