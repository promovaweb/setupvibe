# Backlog: Swagger da API embutido no sistema

| Metainformação | Valor |
| --- | --- |
| ID | BACKLOG-0003 |
| Status | Promoted |
| Produto | SetupVibe 2 |
| Épico | A esclarecer |
| Funcionalidade | Serviço web: explorador da API |
| Tipo | Funcionalidade |
| Prioridade | Não priorizado |
| Milestones | |
| Criado em | 2026-12-08 |
| Spec promovida | SPEC-0050 |

## Ideia original

devemos ter um swagger para a API embutiudo no sistema para o usuario explorar (captura specs/inbox/processed/2026-12-08-082956-swagger-da-api-embutido-no-sistema.md)

## Problema percebido

O serviço serve GET /api/v1/openapi.json, mas não há tela para explorar a API e o documento está incompleto (rotas de autenticação e configurações genéricas, sem descrições nem marca de escrita).

## Pessoa afetada ou beneficiada

Quem administra a máquina pela web do serviço e quem integra com a API pela chave.

## Resultado ou valor esperado

Tela API na web com o Swagger UI oficial embutido no binário, tema Petróleo, experimentar com sessão ou chave e aviso antes de escrever; documento OpenAPI completo e válido; caminho na TUI e na CLI.

## Contexto

Escopo fixado no brief do orquestrador (lote N) em 08/12/2026: Swagger UI oficial sem CDN, CSP sem unsafe-inline nem unsafe-eval, carregamento sob demanda, tela no grupo Serviço, paridade TUI e CLI. Código atual: shared/service/api/openapi.ts, shared/service/web/headers.ts, scripts/build-web.ts, web/src/app/modules.ts.

## Referências relacionadas

- Nenhuma referência relevante encontrada.

## Comportamento esperado

A esclarecer.

## Regras de negócio

- A esclarecer conforme risco e complexidade.

## Critérios de aceitação

- A esclarecer antes de considerar o item refinado.

## Qualidades e operação

- Segurança: a avaliar.
- Privacidade: a avaliar.
- Desempenho e volume: a avaliar.
- Auditoria e observabilidade: a avaliar.

## Dependências

- Nenhuma registrada.

## Situações de erro

- A esclarecer.

## Escopo

- Dentro: a esclarecer.
- Fora: a esclarecer.

## Dúvidas, decisões e riscos

- Nenhum registrado.

## Pronto para desenvolvimento

- [ ] O problema e a pessoa beneficiada estão claros.
- [ ] O evento inicial e o resultado esperado estão claros.
- [ ] Permissões, regras e exceções relevantes estão claras.
- [ ] O resultado pode ser verificado objetivamente.
- [ ] Segurança, privacidade e desempenho foram avaliados conforme o risco.
- [ ] Fora de escopo, dependências e decisões pendentes estão registrados.

## Próximo passo

Aprofundar nesta etapa até o item ficar pronto para a skill `specsfy-03-specify`.
