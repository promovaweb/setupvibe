# Backlog: Pacotes de instalação no Inventário

| Metainformação | Valor |
| --- | --- |
| ID | BACKLOG-0004 |
| Status | Promoted |
| Produto | SetupVibe 2 |
| Épico | A esclarecer |
| Funcionalidade | Inventário: pacotes de instalação |
| Tipo | Funcionalidade |
| Prioridade | Não priorizado |
| Milestones | |
| Criado em | 2026-12-08 |
| Spec promovida | SPEC-0051 |

## Ideia original

quero fazer pacotes de instalação, por exemplo, base, laravel, go, rust e ferramentas que compoem o ecosistema, ia, etc. isso aparece num bento grid na home do iventario, numa aba inicial, nas outras abas continua como esta (captura specs/inbox/processed/2026-12-08-094710-pacotes-de-instalacao-no-inventario.md)

## Problema percebido

O Inventário só oferece itens soltos: preparar a máquina para uma stack (Laravel, Go, IA) exige saber e marcar cada item e suas dependências.

## Pessoa afetada ou beneficiada

Quem prepara uma máquina de desenvolvimento com o SetupVibe pela web, pela TUI ou pela CLI, e agentes pelo MCP.

## Resultado ou valor esperado

Pacotes nomeados de itens existentes, num bento na aba inicial do Inventário da web e numa visão inicial da TUI, com progresso, estado e instalação do que falta; commands, API e MCP em paridade.

## Contexto

Escopo fixado no brief do orquestrador (lote O) em 08/12/2026: pacote como dado validado, conjunto inicial de doze pacotes a revisar pelo Luiz, bento no padrão do ModuleBento, detalhe com Switch e diálogo de operação, abas antigas iguais, CLI sem colidir com `pack` da Omarchy.

## Referências relacionadas

- `shared/inventory.ts`, `shared/commands/inventory.ts`, `shared/commands/omarchy-pack.ts`, `web/src/modules/inventory/`, `web/src/features/dashboard/ModuleBento.tsx`, `shared/tui/screens.ts`.

## Comportamento esperado

Descrito na SPEC-0051, seções 5 a 7.

## Regras de negócio

- Um pacote só agrupa itens existentes; a instalação passa pelo `install` do Inventário.
- Em cada edição o pacote mostra só os itens dela; pacote sem item não aparece.

## Critérios de aceitação

- Ver os 27 AC da SPEC-0051.

## Qualidades e operação

- Segurança: nenhuma rota ou caminho novo de instalação; operação pelo catálogo da paridade.
- Privacidade: não se aplica.
- Desempenho e volume: leitura derivada do modelo do Inventário.
- Auditoria e observabilidade: log de execução do `install` e auditoria das operações.

## Dependências

- Specs 0031, 0034, 0042, 0046 e 0047.

## Situações de erro

- Id desconhecido, exclusão fora do pacote, init pendente e sistema não suportado (SPEC-0051, seção 7).

## Escopo

- Dentro: dados, CLI, API, MCP, TUI, web, documentação.
- Fora: itens novos de catálogo, remoção por pacote, Windows e WSL.

## Dúvidas, decisões e riscos

- Composição final revisada pelo Luiz depois da entrega.

## Pronto para desenvolvimento

- [x] O problema e a pessoa beneficiada estão claros.
- [x] O evento inicial e o resultado esperado estão claros.
- [x] Permissões, regras e exceções relevantes estão claras.
