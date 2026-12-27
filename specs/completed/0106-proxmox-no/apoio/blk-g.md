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

- Specs 0090 a 0105 (módulo `shared/proxmox/`), publicadas até a
  `v2.0.0-dev.119`.
- Proxmox VE 8 ou superior para o uso real.

#### Riscos

- Derrubar a própria conexão parando um serviço → parar um essencial é
  recusado em toda superfície; reiniciar pede a opção a mais.
- Reiniciar o nó errado ou tirar o quórum → nome digitado, plano com as
  máquinas e o quórum, recusa sem a opção a mais, e nada disso no MCP.
- Registro do sistema com segredo indo para um agente ou para o histórico
  → máscara do módulo em toda leitura, limite de linhas, e as linhas não
  entram no histórico de operações.
- Guia de instalação confundido com instalação → o command não envia
  escrita nenhuma, com teste.
- Rota ou privilégio diferente da documentação (`journal`, `syslog`,
  energia por token) → o lote 1 confere nos fontes e registra, como as
  DECs das specs 0103 a 0105.
- Não há Proxmox nos testes → transporte injetado; a conferência real fica
  devida.

#### Suposições

- O token da conexão tem `Sys.Audit` para ler, `Sys.Syslog` para os
  registros, `Sys.Modify` para serviços, pacotes, DNS e fuso, e
  `Sys.PowerMgmt` para a energia. A lista vem da documentação; os lotes 1 e
  5 conferem nos fontes públicos.

### 17. Decisões

- **DEC-001**: esta spec cobre estado, serviços, lista de atualizações e
  guia, DNS, fuso, certificados (leitura), registros, tarefas e energia.
  Instalar atualizações, ACME, assinatura, mudar repositórios, hosts,
  relatório do sistema e ligar pela rede ficam fora.
- **DEC-002**: sem tabela nova.
- **DEC-003**: instalar atualizações não é feito pelo SetupVibe: o guia
  mostra o que será instalado e o comando, e o console do nó (spec 0098)
  executa.
- **DEC-004**: o MCP lê tudo (os registros como últimas linhas com filtro
  de tempo), age sobre serviço não essencial, atualiza a lista de pacotes e
  muda DNS e fuso, com `dry_run` verdadeiro por padrão e `confirm: true`;
  não tem energia, `allow_essential` nem `allow_quorum_loss`.
- **DEC-005**: parar um serviço essencial é recusado sempre; reiniciar e
  recarregar pedem `--allow-essential`. A energia pede
  `--confirm-name <nó>`, e a perda de quórum, `--allow-quorum-loss`.
- **DEC-006**: os commands ficam sob `proxmox node`: `show`,
  `service list|start|stop|restart|reload`,
  `update list|refresh|changelog|plan`, `dns show|set`, `time show|set`,
  `certificate list`, `log`, `task list|show` e `power reboot|shutdown`.
  No MCP há duas tools: `proxmox_node` (leitura, com `resource`) e
  `proxmox_node_action` (com `resource` e `action`).
- **DEC-007**: na web o nó ganha uma página própria,
  `/proxmox/:connection/node/:node`, porque são sete partes; as outras
  specs do Proxmox ficaram em seções da página principal.
- **DEC-008**: os registros não têm fluxo ao vivo nesta spec: cada leitura
  traz as últimas linhas, com Atualizar.
- **DEC-009** (27/12/2026, achados do lote 1 nos fontes do `pve-manager`):
  a energia do nó (`POST /nodes/{node}/status`) não devolve tarefa; o
  resultado diz que o pedido foi enviado e não há espera, em qualquer nó.
  O `PUT /dns` apaga o servidor omitido, então o pedido leva sempre a
  lista inteira e o domínio de busca. As notas de um pacote pedem
  `Sys.Modify`, não `Sys.Audit`. `reload` vira reinício num serviço que
  não sabe recarregar e é recusado num serviço parado. O filtro de erros
  das tarefas usa o estado `error` e `unknown` do arquivo, porque o
  filtro do Proxmox traz também avisos e tarefas em curso. Os registros
  vêm da rota `journal`, com o filtro por serviço feito no SetupVibe.
  Todas as rotas servem a um token: `Sys.Audit` para ler, `Sys.Syslog`
  para os registros, `Sys.Modify` para serviços, pacotes, DNS e fuso, e
  `Sys.PowerMgmt` para a energia, em `/nodes/{node}`. A data da lista de
  pacotes vem da última tarefa de atualização com sucesso. Um quórum que
  não pôde ser lido recusa a energia.
