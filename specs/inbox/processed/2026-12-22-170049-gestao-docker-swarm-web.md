# Inbox: Gestão completa do Docker Swarm na web

| Metadado | Valor |
| --- | --- |
| Status | Processada |
| Capturada em | 2026-12-22T22:00:49Z |
| Slug | gestao-docker-swarm-web |
| Origem | Input do usuário |
| Processamento | Análise inicial sem perguntas |
| Sessão de descoberta | Captura avulsa. |
| Turno da conversa | Não se aplica. |
| Integridade do original | SHA-256 `35cab551540e072221e48d38b8e3127629e9f2aa50985aef5062b8c5499956c2` |
| Backlog derivado | Nenhum |
| Spec derivada | SPEC-0087: specs/completed/0087-swarm-logs-servicos/spec.md, SPEC-0088: specs/completed/0088-swarm-stacks/spec.md, SPEC-0114: specs/completed/0114-swarm-recursos/spec.md, SPEC-0115: specs/completed/0115-docker-historico-logs/spec.md |
| Processada em | 2026-12-29T10:35:01Z |

## Texto original

vamos implementar no web, a gestão completa do docker swarm =, ver logs dos container em tempo real, gerenciar stacks, editar stacks etc ..

## Contexto consultado

Nenhuma fonte contextual consultada.

## Resumo processado

**Inferência:** Levar a web do modo leitura (info, contêineres, serviços, redes, volumes, imagens) para a gestão do Swarm: logs dos contêineres em tempo real, stacks listadas, criadas, editadas, atualizadas e removidas.

## Análise inicial

### Problema ou oportunidade

**Declaração ou inferência identificada:** Hoje a web e a API só leem o Docker; qualquer ação no Swarm exige terminal na máquina.

### Pessoas afetadas ou beneficiadas

**Declaração ou inferência identificada:** Luiz e quem opera VPS e servidores com o SetupVibe pela web, pela Tailscale.

### Resultado ou valor esperado

**Declaração ou inferência identificada:** Operar o Swarm inteiro pelo navegador, no mesmo painel das estatísticas.

### Sinais de escopo, regras ou solução

**Sinais extraídos, não decisões:** Não identificado no texto original.

### Informações que talvez precisem ser guardadas

**Sinais para conversar depois, não confirmação:** Não identificado no texto original.

### Riscos e dependências

**Análise preliminar:** Ações destrutivas exigem a permissão de acesso ao socket do Docker e confirmação; paridade obrigatória com a TUI (regra de 06/12/2026); stacks do Portainer e do Stacksfy convivem; logs em tempo real pedem streaming (SSE ou WebSocket) no serviço.

## Possíveis direções futuras

**Hipóteses para backlog ou spec, não requisitos:** Não identificado no texto original.

## Pontos a revisar no futuro

**A revisar:** Recorte da primeira entrega; como a TUI cobre edição de stack e logs ao vivo; onde ficam os arquivos das stacks editadas.

## Rastreabilidade

- Formulação original preservada integralmente nesta captura.
- Análises não substituem decisões do usuário.
- Backlogs e specs derivados devem referenciar este arquivo.

## Próximo passo

Manter em `specs/inbox/` ou refinar com a skill `specsfy-02-backlog`.

## Escolha do Luiz (22/12/2026)

Três specs em sequência, cada uma com a web e a TUI juntas e release própria:

1. 0087: logs em tempo real de contêineres e serviços, e ações de serviço (escalar, reiniciar, remover).
2. 0088: stacks (listar, ver, criar, editar o YAML, fazer deploy, remover).
3. 0089: nós, redes, volumes, segredos e configs.

O ReviOS, antes previsto como 0087, passa a ser a 0090. Rejeitadas: uma spec única com tudo, e só stacks e logs agora.

Adendo do Luiz (22/12/2026): "e tambem no mcp". Cada uma das três specs entrega também as tools do MCP (stdio e HTTP), com as mesmas ações e leituras da web e da TUI; os logs no MCP saem como as últimas linhas, com filtro de tempo, já que o MCP não transmite em fluxo.
