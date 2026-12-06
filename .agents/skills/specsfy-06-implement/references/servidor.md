# Modo servidor: o back-end pelo contrato do mockup

Leia esta referência quando o projeto estiver no fluxo `mockup-first`, na
fase `backend`, e a tarefa pertencer à `#### Fase de servidor` da seção 14.
O modo segue o ciclo do modo `implement` ([implement.md](implement.md)),
incluindo a proteção do banco e as tarefas `[MIGRATION]`.

A fase `backend` só existe depois de `specsfy mockup approve`. As páginas,
os componentes e os tipos das props aprovados são o contrato: o servidor
entrega exatamente as props que os dados falsos entregavam.

## Antes de começar

1. `specsfy project show --project <raiz>` confirma a fase `backend` e a
   data da aprovação do mockup. Sem aprovação, volte ao modo `mockup` ou à
   skill `specsfy-mockup-review`.
2. Leia o contrato com `specsfy backend contract <spec> --json` (tool
   `backend_contract`): página, props com os tipos JSON de cada chave,
   props compartilhadas e ações com método, redirecionamento e campos
   validados. Ele vem da função de dados de `mockup/data/` e dos tipos da
   página em `resources/js/pages/`, e é o formato que o controller entrega.
3. Siga o `Registro de trabalho` de `.specsfy/Spec.md`: `agents resolve`
   (as tarefas de servidor resolvem para o papel `code`) e
   `tasks status <spec> TNNN in_progress`.

## Regras

- O controller devolve a mesma página Inertia da rota do mockup
  (`Inertia::render('Customers/Index', [...])` no Laravel em PHP, e o
  equivalente em Laravel for Go e Laravel for Rust), com props de mesmos
  nomes e tipos.
- Cada ação de `mockup/routes.json` vira rota de servidor com o mesmo
  método, o mesmo redirecionamento e a mesma mensagem de flash. A validação
  fica num Form Request.
- O predecessor TDD de cada controller é um teste de página Inertia que
  confere o componente e o formato das props.
- Não reescreva página nem componente aprovado. Diferença necessária nas
  props volta à spec pela skill `specsfy-update-spec`; componente alterado
  perde a aprovação do Storybook e precisa de nova aprovação da pessoa.
- Use o especialista da stack de servidor (`specsfy-specialist-laravel`,
  `specsfy-specialist-laravel-go` ou `specsfy-specialist-laravel-rust`) e
  `specsfy-specialist-inertia`.

## Comparar

Com a aplicação no ar (`specsfy serve` sobe a aplicação na fase `backend`
pelo comando da stack, ou `servers.app.url` em `.specsfy/servers.json`
aponta para ela), rode `specsfy compare --spec <spec>` (tool
`compare_routes`). Para cada rota ele confere a página que a aplicação
renderiza e as chaves e tipos das props contra o contrato, e grava o
resultado em `.specsfy/compare.json`.

| Resultado | O que fazer |
| --- | --- |
| `match` | siga para o fechamento |
| `different` (saída 10) | corrija o controller pelas chaves listadas (`missing`, `extra`, `type`, `page`) e rode de novo; diferença que precisa ficar volta à spec pela `specsfy-update-spec` |
| `skipped` | a rota pede sessão: configure `servers.app.login` (rota de login de desenvolvimento) ou `.specsfy/run/app-cookie` e rode de novo |
| sem endereço (saída 11) | suba a aplicação ou passe `--url` |

O Delivery Gate do `mockup-first`, nas fases `backend` e `delivered`,
reprova enquanto a última comparação de uma rota da spec tiver diferença.
Depois, abra a rota no modo Comparar do painel, com o mockup e a aplicação
lado a lado e a mesma lista de rotas, e registre a conferência visual no
item `VISUAL`.
