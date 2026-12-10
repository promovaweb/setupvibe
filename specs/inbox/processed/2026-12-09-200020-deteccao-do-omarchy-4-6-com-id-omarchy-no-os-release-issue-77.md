# Inbox: Detecção do Omarchy 4.6+ com ID=omarchy no os-release (issue #77)

| Metadado | Valor |
| --- | --- |
| Status | Processada |
| Capturada em | 2026-12-10T01:00:20Z |
| Slug | deteccao-do-omarchy-4-6-com-id-omarchy-no-os-release-issue-77 |
| Origem | Input do usuário |
| Processamento | Análise inicial sem perguntas |
| Sessão de descoberta | Captura avulsa. |
| Turno da conversa | Não se aplica. |
| Integridade do original | SHA-256 `8eb3c16c1e5dfdec845e792d82b8d95d4c5eefff2f6271d29198386bc7c49640` |
| Backlog derivado | Nenhum |
| Spec derivada | SPEC-0070: specs/completed/0070-omarchy-os-release-detection/spec.md |
| Processada em | 2026-12-10T01:02:09Z |

## Texto original

Issue #77: No Omarchy 4.6.1 o SetupVibe 2 não reconhece o sistema embora /usr/share/omarchy exista, porque /etc/os-release agora traz ID=omarchy, ID_LIKE=arch e BUILD_ID=4.6.1. A detecção só aceita Omarchy quando ID é arch, deixando o sistema sem classificação e recusando todas as edições. Aceitar ID=omarchy, ID=arch e ID_LIKE contendo arch quando /usr/share/omarchy existir; revisar todos os pontos que comparam o ID com arch (como Arch Linux without Omarchy is not supported.) para tratar omarchy como Arch; Arch puro sem /usr/share/omarchy continua sem suporte.

## Contexto consultado

Nenhuma fonte contextual consultada.

## Resumo processado

**Inferência:** Reconhecer Omarchy 4.6+ com ID=omarchy ou ID_LIKE contendo arch quando /usr/share/omarchy existir, mantendo Arch puro sem suporte.

## Análise inicial

### Problema ou oportunidade

**Declaração ou inferência identificada:** No Omarchy 4.6.1, /etc/os-release usa ID=omarchy e ID_LIKE=arch, mas linuxSystemFromOsRelease só aceita ID=arch, fazendo todas as edições recusarem o sistema.

### Pessoas afetadas ou beneficiadas

**Declaração ou inferência identificada:** Pessoas usuárias do SetupVibe 2 em estações Omarchy 4.6+.

### Resultado ou valor esperado

**Declaração ou inferência identificada:** Detecção confiável de Omarchy 4.6+ e versões anteriores, com mensagens coerentes para Arch/Omarchy sem /usr/share/omarchy.

### Sinais de escopo, regras ou solução

**Sinais extraídos, não decisões:** shared/system/detect.ts (linuxSystemFromOsRelease e unsupportedReason), shared/tests/system.test.ts, revisão de comparações com arch e manuais da edição Omarchy.

### Informações que talvez precisem ser guardadas

**Sinais para conversar depois, não confirmação:** Não identificado no texto original.

### Riscos e dependências

**Análise preliminar:** Não quebrar a detecção de Omarchy antigo (ID=arch), não classificar Arch puro sem /usr/share/omarchy como suportado e não classificar Ubuntu/Debian com /usr/share/omarchy como Omarchy.

## Possíveis direções futuras

**Hipóteses para backlog ou spec, não requisitos:** Criar spec dedicada para detecção de Omarchy 4.6+, escrever testes TDD em RED com fixtures reais de os-release, implementar a correção e atualizar manuais.

## Pontos a revisar no futuro

**A revisar:** Nenhum ponto aberto após leitura da issue #77 e do código de detecção.

## Rastreabilidade

- Formulação original preservada integralmente nesta captura.
- Análises não substituem decisões do usuário.
- Backlogs e specs derivados devem referenciar este arquivo.

## Próximo passo

Manter em `specs/inbox/` ou refinar com a skill `specsfy-02-backlog`.
