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

- Specs 0090 a 0098 (módulo `shared/proxmox/`), publicadas até a
  `v2.0.0-dev.112`.
- Proxmox VE 8 ou superior para o uso real, com `ifupdown2` para aplicar
  sem reiniciar.

#### Riscos

- Mudança que tira o nó da rede → nada vale sem aplicar, o plano mostra a
  diferença, e a interface de gerência é protegida.
- Interface de gerência mal identificada → dois sinais (endereço da conexão
  e gateway padrão), a marca aparece na leitura, e o lote 1 testa conexão
  por nome, por endereço e local.
- Mudanças pendentes de outra origem aplicadas junto → o plano de aplicar
  mostra a diferença inteira, não só o que o SetupVibe gravou.
- Não há servidor Proxmox nos testes → transporte injetado; a conferência
  real fica devida.

#### Suposições

- O token da conexão tem `Sys.Audit` para ler e `Sys.Modify` para gravar e
  aplicar, em `/nodes/<nó>`. A lista vem da documentação da API e não foi
  conferida num servidor; o lote dos manuais confere nos fontes públicos do
  Proxmox.
- A leitura traz a diferença pendente num campo da resposta; o lote 1
  confere o nome e o formato nos fontes públicos e registra o que divergir.

### 17. Decisões

- **DEC-001**: esta spec cobre bridge, VLAN e bond de Linux; Open vSwitch e
  SDN só na leitura; cluster, usuários, firewall e Proxmox Backup Server vão
  para as seguintes.
- **DEC-002**: sem tabela nova.
- **DEC-003**: criar, alterar e remover só gravam a mudança pendente;
  aplicar e descartar são commands separados, e nenhum command aplica por
  conta própria.
- **DEC-004**: a interface de gerência não é removida. Alterá-la, mexer nas
  portas dela ou aplicar mudanças que a tocam pede `--allow-management`
  (`allow_management` no MCP), com o aviso de que o nó pode ficar
  inalcançável.
- **DEC-005**: interface física não é criada nem removida; o comentário, o
  MTU e o início no boot dela podem ser alterados.
- **DEC-006**: no MCP há duas tools: `proxmox_network` (leitura) e
  `proxmox_network_action` (as cinco escritas).
- **DEC-007**: na web a rede fica numa seção da página do Proxmox, sem rota
  nova.
