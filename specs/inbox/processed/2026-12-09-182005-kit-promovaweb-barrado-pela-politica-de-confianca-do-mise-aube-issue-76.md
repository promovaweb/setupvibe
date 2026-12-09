# Inbox: Kit Promovaweb barrado pela politica de confianca do mise (aube) — issue 76

| Metadado | Valor |
| --- | --- |
| Status | Processada |
| Capturada em | 2026-12-09T23:20:05Z |
| Slug | kit-promovaweb-barrado-pela-politica-de-confianca-do-mise-aube-issue-76 |
| Origem | Input do usuário |
| Processamento | Análise inicial sem perguntas |
| Sessão de descoberta | Captura avulsa. |
| Turno da conversa | Não se aplica. |
| Integridade do original | SHA-256 `f27de90d4fea38f5d3d5ba8b7d44da96c72017b30bbaba65c42d7f3838101ba4` |
| Backlog derivado | Nenhum |
| Spec derivada | SPEC-0069: specs/completed/0069-mise-npm-trust-options/spec.md |
| Processada em | 2026-12-09T23:23:18Z |

## Texto original

Issue #76: mise use --global --yes npm:@promovaweb/<pacote>@<versão> falha com o aube por dois motivos: (1) menos de 1000 downloads semanais (allow_low_downloads = true libera) e (2) trustPolicy=no-downgrade porque versões antigas tinham atestado e as recentes não (trust_policy_excludes=<pacote>@<versão> libera). Atinge inboundfy, specsfy e os demais @promovaweb/* do inventário (designfy, discordfy, pagespeedfy, astrofy, clickupfy e outros). A mesma especificação com opções deve ser usada no install, check, upgrade, mise ls/where e uninstall para não aparecer missing por causa do sufixo. Quando o mise falhar, o log e o painel (web e TUI) devem mostrar a causa real (refusing to add ..., trust downgrade for ..., aube install failed: ...) com a orientação, não só as últimas linhas.

## Contexto consultado

Nenhuma fonte contextual consultada.

## Resumo processado

**Inferência:** Suportar opções do backend npm do mise no inventário para pacotes @promovaweb/* e exibir a causa real de falhas do mise/aube no log, TUI e web.

## Análise inicial

### Problema ou oportunidade

**Declaração ou inferência identificada:** Instalar pacotes @promovaweb/* via mise falha com aube por poucos downloads semanais e trustPolicy=no-downgrade; rodar install sem opções gera estado missing por causa do sufixo da pasta; e falhas do mise escondem a causa real atrás do rodapé genérico.

### Pessoas afetadas ou beneficiadas

**Declaração ou inferência identificada:** Pessoas usuárias do SetupVibe 2 (CLI, TUI e web) que instalam itens npm pelo mise, especialmente o kit Ecossistema Promovaweb.

### Resultado ou valor esperado

**Declaração ou inferência identificada:** Instalação, verificação, atualização e remoção consistentes dos pacotes @promovaweb/* sem erro do aube nem estado missing, além de diagnósticos claros quando o mise falhar.

### Sinais de escopo, regras ou solução

**Sinais extraídos, não decisões:** Inventário e método mise com allow_low_downloads e trust_policy_excludes; aplicação a todos os @promovaweb/*; mesma spec em install/check/upgrade/where/uninstall; ponto de extensão claro para spec 0061 (versões sem fixar); extração de causa e orientação em failureOutput; manuais pt-BR/en e docs/user.

### Informações que talvez precisem ser guardadas

**Sinais para conversar depois, não confirmação:** Não identificado no texto original.

### Riscos e dependências

**Análise preliminar:** Não quebrar a spec reservada 0061 (versões do mise sem fixar); manter compatibilidade com itens sem opções e com bun run docs:coverage em 100%.

## Possíveis direções futuras

**Hipóteses para backlog ou spec, não requisitos:** Criar spec 0069-mise-npm-trust-options cobrindo InstallEntry.miseOptions, miseToolSpec, catálogo @promovaweb/*, failureOutput e manuais.

## Pontos a revisar no futuro

**A revisar:** Confirmar comportamento real do mise 2026.11.6 com MISE_DATA_DIR e MISE_CONFIG_DIR temporários.

## Rastreabilidade

- Formulação original preservada integralmente nesta captura.
- Análises não substituem decisões do usuário.
- Backlogs e specs derivados devem referenciar este arquivo.

## Próximo passo

Manter em `specs/inbox/` ou refinar com a skill `specsfy-02-backlog`.
