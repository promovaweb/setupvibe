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

- Specs 0090 a 0101 (módulo `shared/proxmox/`), publicadas até a
  `v2.0.0-dev.115`.
- Proxmox VE 8 ou superior para o uso real.

#### Riscos

- Trancar a gerência para fora → a leitura diz se a porta 8006 está
  coberta, ligar o firewall e tirar a regra que a cobre são recusados, e o
  MCP não tem como passar por cima.
- Gravar sobre uma lista de regras que mudou, acertando a regra errada →
  alterar, mover e remover levam o digest, e o plano mostra a regra
  inteira.
- Regra aberta demais (origem vazia) → o plano avisa quando uma regra de
  entrada aceita de qualquer origem.
- Campo diferente da documentação → o lote 1 confere nos fontes públicos e
  registra o que divergir.
- Não há servidor Proxmox nos testes → transporte injetado; a conferência
  real fica devida.

#### Suposições

- O token da conexão tem `Sys.Audit` para ler e `Sys.Modify` para mudar o
  firewall do datacenter e dos nós, e `VM.Audit` e `VM.Config.Network` para
  o das máquinas. A lista vem da documentação; os lotes 1 e 5 conferem nos
  fontes públicos.
- O Proxmox aceita a gerência a partir da rede local do nó mesmo sem regra;
  a proteção desta spec é mais estrita de propósito, porque o SetupVibe
  costuma chegar de outra rede (Tailscale).

### 17. Decisões

- **DEC-001**: esta spec cobre regras, grupos, aliases, conjuntos de IP,
  opções principais, macros e log; SDN, `nftables` e opções finas do nó
  ficam fora.
- **DEC-002**: sem tabela nova.
- **DEC-003**: uma regra é identificada pela posição no nível (ou no
  grupo). Toda alteração lê a lista, mostra a regra no plano e envia o
  digest; se a lista mudou, a execução falha e manda ler de novo.
- **DEC-004**: a gerência está coberta quando há, no datacenter ou no nó
  da conexão, uma regra de entrada ligada com ação ACCEPT que alcança a
  porta 8006 por TCP (por porta, faixa ou macro), sem interface, sem origem ou com origem
  que contém o endereço de onde o SetupVibe chega, quando ele é conhecido.
  Sem cobertura, ligar o firewall do datacenter, pôr a política de entrada
  em DROP ou REJECT e tirar a regra pedem `--allow-lockout` (um toggle na
  web, o nome da conexão digitado na TUI), que o MCP não tem. Na conexão
  local a recusa vira aviso.
- **DEC-005**: grupo, alias e conjunto em uso não são removidos; conjunto
  com entradas pede `--force`.
- **DEC-008**: achados do lote 1 nos fontes do Proxmox: o nó não tem
  políticas (só liga e desliga); a aceitação automática da gerência pelo
  conjunto `management` e pela rede local do nó não conta como cobertura,
  mas aparece no motivo; mudar grupo, alias ou entrada de conjunto que
  tire a cobertura também pede `--allow-lockout`; `rule set`, `move` e
  `remove` aceitam `--expect <digest>`, como a rede da spec 0099.
- **DEC-006**: os commands ficam sob `proxmox firewall`, com o nível por
  `--node`, `--guest` e, nas regras, `--group`; sem nada, é o datacenter.
  No MCP há duas tools: `proxmox_firewall` (leitura, com `resource`) e
  `proxmox_firewall_action` (escritas, com `resource` e `action`).
- **DEC-007**: na web o firewall fica numa seção da página do Proxmox, com
  seletor de nível e abas, sem rota nova.
