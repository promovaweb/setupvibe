# Inbox: Legenda de status do Inventário fora da faixa de resumo

| Metadado | Valor |
| --- | --- |
| Status | Processada |
| Capturada em | 2026-12-10T10:51:30Z |
| Slug | legenda-de-status-do-inventario-fora-da-faixa-de-resumo |
| Origem | Input do usuário |
| Processamento | Análise inicial sem perguntas |
| Sessão de descoberta | Captura avulsa. |
| Turno da conversa | Não se aplica. |
| Integridade do original | SHA-256 `1cbde2d17a2e2eefe95b57cf417d43ad4eff58a2511b9412374794a5e13c05e7` |
| Backlog derivado | Nenhum |
| Spec derivada | SPEC-0074: specs/completed/0074-inventory-status-legend-popover/spec.md |
| Processada em | 2026-12-10T10:55:15Z |

## Texto original

na tela de inventário, aquele item "O que cada status quer dizer", colocar colapsável em outro lugar, ali quebrou a aba.

## Contexto consultado

Nenhuma fonte contextual consultada.

## Resumo processado

**Inferência:** Mover o controle e o conteúdo de "O que cada status quer dizer" para fora da faixa de resumo do Inventário, evitando que abrir a legenda desloque ou quebre as abas logo abaixo.

## Análise inicial

### Problema ou oportunidade

**Declaração ou inferência identificada:** O colapsável "O que cada status quer dizer" hoje fica dentro da faixa de resumo do Inventário ao lado do chip do sistema e, ao expandir, desloca o layout e quebra as abas logo abaixo.

### Pessoas afetadas ou beneficiadas

**Declaração ou inferência identificada:** Pessoa administradora que consulta o Inventário na interface web.

### Resultado ou valor esperado

**Declaração ou inferência identificada:** Manter a faixa de resumo estável apenas com os números e o chip do sistema e garantir que as abas do Inventário nunca se movam ao abrir ou fechar a legenda de status.

### Sinais de escopo, regras ou solução

**Sinais extraídos, não decisões:** Tela de Inventário (web), item "O que cada status quer dizer", mover colapsável para fora da faixa de resumo sem quebrar as abas.

### Informações que talvez precisem ser guardadas

**Sinais para conversar depois, não confirmação:** Não identificado no texto original.

### Riscos e dependências

**Análise preliminar:** Outro agente altera abas (tabs.tsx e regras de abas em app.css) em paralelo; manter alterações restritas ao módulo de Inventário e testes/documentação.

## Possíveis direções futuras

**Hipóteses para backlog ou spec, não requisitos:** Mover o botão "O que cada status quer dizer" para as ações do PageHeader ao lado de "Ler de novo", abrindo a legenda em popover ancorado no desktop e painel lateral no celular.

## Pontos a revisar no futuro

**A revisar:** Confirmar paridade com a TUI (tecla e e painel de legenda atuais sem alteração).

## Rastreabilidade

- Formulação original preservada integralmente nesta captura.
- Análises não substituem decisões do usuário.
- Backlogs e specs derivados devem referenciar este arquivo.

## Próximo passo

Manter em `specs/inbox/` ou refinar com a skill `specsfy-02-backlog`.
