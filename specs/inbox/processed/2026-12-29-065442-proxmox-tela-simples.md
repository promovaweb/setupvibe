# Inbox: Telas do Proxmox mais simples

| Metadado | Valor |
| --- | --- |
| Status | Processada |
| Capturada em | 2026-12-29T11:54:42Z |
| Slug | proxmox-tela-simples |
| Origem | Input do usuário |
| Processamento | Análise inicial sem perguntas |
| Sessão de descoberta | Captura avulsa. |
| Turno da conversa | Não se aplica. |
| Integridade do original | SHA-256 `ff242b5257ab6ccd3c5d7cc50af6937012b4bf3e3b824d1eb068a41cb62d8a49` |
| Backlog derivado | Nenhum |
| Spec derivada | SPEC-0121: specs/in-progress/0121-proxmox-tela-simples/spec.md |
| Processada em | 2026-12-29T13:38:04Z |

## Texto original

vamos ajustar as telas do proxmox (a /proxmox está "confuso demais")

## Contexto consultado

estado/briefs/setupvibe-2026-12-29-pe2-opus-proxmox-tela-simples.md e setupvibe-2026-12-29-pe2a-opus-proxmox-mockup.md (Hub)

## Resumo processado

**Inferência:** Redesenhar /proxmox, a página do servidor e a página da VM: um estado só por servidor (conectado, sem permissão, sem resposta), um cartão por servidor, VMs logo abaixo, menos botões, aviso pequeno de certificado, marca Esta máquina e cinco grupos na página do servidor.

## Análise inicial

### Problema ou oportunidade

**Declaração ou inferência identificada:** A tela mostrava conectado em verde com 0/0 VMs quando o token não tinha permissão, repetia o nome do servidor em três blocos e espalhava 13 seções numa faixa.

### Pessoas afetadas ou beneficiadas

**Declaração ou inferência identificada:** Quem administra um Proxmox pelo SetupVibe, inclusive quem nunca usou Proxmox.

### Resultado ou valor esperado

**Declaração ou inferência identificada:** Entender em segundos o estado do servidor e ligar ou desligar uma VM sem procurar.

### Sinais de escopo, regras ou solução

**Sinais extraídos, não decisões:** Servidor real: 1 nó, 12 núcleos, 31 GB, 7 VMs com 1 ligada, token root@pam!setupvibe, conferência do certificado desligada com certificado válido; o SetupVibe roda numa das VMs.

### Informações que talvez precisem ser guardadas

**Sinais para conversar depois, não confirmação:** Não identificado no texto original.

### Riscos e dependências

**Análise preliminar:** Outro lote (PE1, spec 0120) edita o módulo do Proxmox; a ligação com o sistema vem depois do mockup aprovado.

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
