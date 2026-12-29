# Inbox: Editar uma conexão do Proxmox

| Metadado | Valor |
| --- | --- |
| Status | Processada |
| Capturada em | 2026-12-29T11:20:42Z |
| Slug | proxmox-editar-conexao |
| Origem | Input do usuário |
| Processamento | Análise inicial sem perguntas |
| Sessão de descoberta | Captura avulsa. |
| Turno da conversa | Não se aplica. |
| Integridade do original | SHA-256 `06e9850277cb4afa835b5b38edbcec24312524807c40791a4070235adbbfac07` |
| Backlog derivado | Nenhum |
| Spec derivada | SPEC-0120: specs/in-progress/0120-proxmox-editar-conexao/spec.md |
| Processada em | 2026-12-29T14:09:49Z |

## Texto original

permitir editar os dados do proxmox

## Contexto consultado

Brief estado/briefs/setupvibe-2026-12-29-pe1-opus-proxmox-editar-conexao.md (Hub)

## Resumo processado

**Inferência:** Trocar endereço, token ou a conferência do certificado de um servidor Proxmox cadastrado sem remover e adicionar de novo.

## Análise inicial

### Problema ou oportunidade

**Declaração ou inferência identificada:** O Luiz cadastrou um servidor cujo certificado venceu; para trocar o endereço, o token ou a opção do certificado, precisaria remover e adicionar de novo, perdendo o vínculo com histórico e rotas.

### Pessoas afetadas ou beneficiadas

**Declaração ou inferência identificada:** Operador do SetupVibe com servidores Proxmox (Luiz e quem administra pela web, TUI, CLI ou MCP).

### Resultado ou valor esperado

**Declaração ou inferência identificada:** Corrigir a conexão no lugar, com teste antes de gravar, sem perder o nome, o histórico e o cofre.

### Sinais de escopo, regras ou solução

**Sinais extraídos, não decisões:** Não identificado no texto original.

### Informações que talvez precisem ser guardadas

**Sinais para conversar depois, não confirmação:** Não identificado no texto original.

### Riscos e dependências

**Análise preliminar:** O token guardado não pode ser enviado a outro endereço por quem não é a pessoa (chave da API, MCP).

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
