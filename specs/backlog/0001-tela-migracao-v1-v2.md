# Backlog: Tela de Migração da v1 para a v2

| Metainformação | Valor |
| --- | --- |
| ID | BACKLOG-0001 |
| Status | Promoted |
| Produto | SetupVibe 2 |
| Épico | Interfaces TUI e web |
| Funcionalidade | Migração do SetupVibe 1 |
| Tipo | Nova tela |
| Prioridade | P1 |
| Milestones | |
| Criado em | 2026-12-08 |
| Spec promovida | SPEC-0048 |

## Ideia original

uma aba somente para migração quando for possivel da v1 para v2 (captura specs/inbox/processed/2026-12-08-033000-tela-de-migracao-da-v1-para-a-v2.md)

## Problema percebido

A migração do SetupVibe 1 só existe na CLI (setupvibe migrate); a TUI e a web mostram apenas uma frase de próximo passo apontando para o Doctor.

## Pessoa afetada ou beneficiada

Quem tem uma máquina configurada pelo SetupVibe 1 e passa a usar a TUI ou a web do SetupVibe 2.

## Resultado ou valor esperado

Uma tela própria de Migração na navegação da TUI e da web, que só existe enquanto a migração é possível e roda o command migrate com plano, confirmação, progresso e resultado.

## Contexto

Leitura do orquestrador já informada ao Luiz em 08/12/2026: uma tela própria de Migração na navegação, que só existe enquanto a migração é possível. Código atual: `shared/commands/migrate.ts`, `shared/legacy/v1.ts`, capacidade `migrate` em `shared/core/app/edition.ts`, próximo passo em `shared/overview.ts`, operação `migrate` em `shared/service/api/operations/catalog.ts` (sem tela).

## Referências relacionadas

- SPEC-0012 (migração do SetupVibe 1 na CLI), SPEC-0033 e SPEC-0034 (web e paridade), SPEC-0046 (anatomia de página e submenus), SPEC-0047 (paleta Petróleo).

## Comportamento esperado

- A Migração aparece na TUI e na web só quando a edição tem a capacidade `migrate`, o SetupVibe 1 foi encontrado e a configuração não tem `migratedFromV1`.
- A tela mostra o que foi encontrado, o que a migração faz e preserva, o plano do `migrate --dry-run` e a ação com confirmação, progresso e resultado.
- Depois de migrar, o item some sem reiniciar, o próximo passo muda e o resultado fica em Logs.

## Regras de negócio

- Um só predicado de visibilidade no núcleo, usado pela TUI, pela API e pela web.
- A web roda o command registrado pelo fluxo de operação (plano, confirmação, sudo e progresso); nenhum caminho shell paralelo.
- As teclas `1` a `9` e `0` dos módulos não mudam.

## Critérios de aceitação

- Ver a seção 6 da SPEC-0048.

## Qualidades e operação

- Segurança: a leitura não devolve segredo; linhas que mudam de arquivo saem mascaradas.
- Privacidade: nada sai da máquina.
- Desempenho e volume: leitura local de poucos arquivos.
- Auditoria e observabilidade: a execução grava o log de execução e o evento de auditoria das operações.

## Dependências

- Command `migrate` e detecção de `shared/legacy/v1.ts` existentes.

## Situações de erro

- Rota aberta sem migração possível: estado "nada a migrar" com caminho de volta.
- Execução que falha: resultado com o código e o log; o item continua até uma execução com sucesso.

## Escopo

- Dentro: núcleo, API, MCP, TUI, web, documentação e capturas.
- Fora: mudanças no que o `migrate` faz.

## Dúvidas, decisões e riscos

- Lugar na navegação e tecla: decididos na SPEC-0048 (DEC-001 e DEC-002).

## Pronto para desenvolvimento

- [x] O problema e a pessoa beneficiada estão claros.
- [x] O evento inicial e o resultado esperado estão claros.
- [x] Permissões, regras e exceções relevantes estão claras.
- [x] O resultado pode ser verificado objetivamente.
- [x] Segurança, privacidade e desempenho foram avaliados conforme o risco.
- [x] Fora de escopo, dependências e decisões pendentes estão registrados.

## Próximo passo

Promovido para a SPEC-0048.
