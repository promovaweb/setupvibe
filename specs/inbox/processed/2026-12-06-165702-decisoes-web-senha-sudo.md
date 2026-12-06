# Inbox: Decisões da versão web: senha do sudo na tela

| Metadado | Valor |
| --- | --- |
| Status | Processada |
| Capturada em | 2026-12-06T21:57:02Z |
| Slug | decisoes-web-senha-sudo |
| Origem | Input do usuário |
| Processamento | Análise inicial sem perguntas |
| Sessão de descoberta | Captura avulsa. |
| Turno da conversa | Não se aplica. |
| Integridade do original | SHA-256 `c0f758395455b898e1c3afe6a4363fc0c29e75d2eaa2594c15b2955bc545d734` |
| Backlog derivado | Nenhum |
| Spec derivada | specs/defined/0036-web-sudo-password-prompt/spec.md |
| Processada em | 2026-12-06T22:07:55Z |

## Texto original

Decisões do Luiz em 06/12/2026, respondendo às escolhas abertas da versão web:

1. Primeira execução: fica o código de configuração do terminal (confirma a DEC-001 da spec 0030).
2. Root na web: nas edições remote, linux e omarchy, em que o serviço roda como o usuário comum, a web deve PEDIR A SENHA DO SUDO NA TELA quando a operação precisa de root e o sudo do usuário pede senha. A senha é entregue ao sudo pela entrada padrão, sem gravar.
3. Docker: as ações ficam como estão (iniciar, parar, reiniciar e remover contêiner; remover imagem, volume e rede).
4. Release: tudo junto na v2.0.0-dev.50.

## Contexto consultado

Nenhuma fonte contextual consultada.

## Resumo processado

**Inferência:** O Luiz confirmou o código de configuração, as ações do Docker e a release única, e pediu que a web peça a senha do sudo na tela.

## Análise inicial

### Problema ou oportunidade

**Declaração ou inferência identificada:** Não identificado no texto original.

### Pessoas afetadas ou beneficiadas

**Declaração ou inferência identificada:** Não identificado no texto original.

### Resultado ou valor esperado

**Declaração ou inferência identificada:** Não identificado no texto original.

### Sinais de escopo, regras ou solução

**Sinais extraídos, não decisões:** Não identificado no texto original.

### Informações que talvez precisem ser guardadas

**Sinais para conversar depois, não confirmação:** Não identificado no texto original.

### Riscos e dependências

**Análise preliminar:** Não identificado no texto original.

## Possíveis direções futuras

**Hipóteses para backlog ou spec, não requisitos:** Não identificado no texto original.

## Pontos a revisar no futuro

**A revisar:** Revisar as lacunas antes da promoção.

## Rastreabilidade

- Formulação original preservada integralmente nesta captura.
- Análises não substituem decisões do usuário.
- Backlogs e specs derivados devem referenciar este arquivo.

## Próximo passo

Manter em `specs/inbox/` ou refinar com a skill `specsfy-02-backlog`.
