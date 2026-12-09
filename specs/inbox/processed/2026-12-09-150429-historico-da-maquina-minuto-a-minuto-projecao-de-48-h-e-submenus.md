# Inbox: Histórico da máquina minuto a minuto, projeção de 48 h e submenus

| Metadado | Valor |
| --- | --- |
| Status | Processada |
| Capturada em | 2026-12-09T20:04:29Z |
| Slug | historico-da-maquina-minuto-a-minuto-projecao-de-48-h-e-submenus |
| Origem | Input do usuário |
| Processamento | Análise inicial sem perguntas |
| Sessão de descoberta | Captura avulsa. |
| Turno da conversa | Não se aplica. |
| Integridade do original | SHA-256 `c616f0b900bfcef0bfb3f7d2c9b2ee028af220c762fba16a621f33f82dd042cf` |
| Backlog derivado | Nenhum |
| Spec derivada | SPEC-0059: specs/completed/0059-machine-history-forecast/spec.md |
| Processada em | 2026-12-09T20:13:29Z |

## Texto original

O Histórico da máquina deve registrar: LOAD, CPU, Disco, Rede, Memória, Serviços Docker pelo nome, 7 dias pelo menos. Exibir um gráfico de projeção para as próximas 48h, registrar minuto a minuto, usar o sqlite do sistema, exibir stats na página Máquina. Separar os itens por menu dentro de Máquina, exibir o gráfico semana, 72, 48 e 24h. Exibir tempo real.

## Contexto consultado

Nenhuma fonte contextual consultada.

## Resumo processado

**Inferência:** Registrar minuto a minuto em SQLite (7 dias) load, CPU, disco, rede, memória e contêineres Docker pelo nome, com gráficos de semana/72h/48h/24h, projeção de 48h, tempo real e submenus na página Máquina.

## Análise inicial

### Problema ou oportunidade

**Declaração ou inferência identificada:** A página Máquina mostra apenas leituras instantâneas e sparklines curtas; falta histórico detalhado de 7 dias por categoria, projeção de 48h e navegação por submenus de métricas.

### Pessoas afetadas ou beneficiadas

**Declaração ou inferência identificada:** Administradores de servidores e estações Linux que acompanham saúde e capacidade da máquina no SetupVibe.

### Resultado ou valor esperado

**Declaração ou inferência identificada:** Visibilidade histórica minuto a minuto por 7 dias, antecipação de saturação em 48h (incluindo disco cheio) e monitoramento ao vivo organizado por recurso na web e na TUI.

### Sinais de escopo, regras ou solução

**Sinais extraídos, não decisões:** SQLite do sistema (service.db), intervalo de 1 minuto, retenção mínima de 7 dias, métricas (load, CPU, disco, rede, memória, contêineres Docker pelo nome), projeção 48h, janelas semana/72h/48h/24h, tempo real via WebSocket, submenus em Máquina.

### Informações que talvez precisem ser guardadas

**Sinais para conversar depois, não confirmação:** Séries históricas em samples, disk_samples, net_samples, container_samples no service.db com índices por (item, ts) e retenção de 7 dias.

### Riscos e dependências

**Análise preliminar:** Crescimento do service.db sem índices adequados ou retenção; projeção enganosa com histórico insuficiente.

## Possíveis direções futuras

**Hipóteses para backlog ou spec, não requisitos:** Spec 0059 machine-history-forecast cobrindo migration de índices, motor de projeção 48h, rotas da API/OpenAPI/MCP, submenus e gráficos na web e paridade na TUI.

## Pontos a revisar no futuro

**A revisar:** Método de projeção (regressão robusta com sazonalidade diária), limiar mínimo de dados para projeção e formato de estimativa de disco cheio.

## Rastreabilidade

- Formulação original preservada integralmente nesta captura.
- Análises não substituem decisões do usuário.
- Backlogs e specs derivados devem referenciar este arquivo.

## Próximo passo

Manter em `specs/inbox/` ou refinar com a skill `specsfy-02-backlog`.
