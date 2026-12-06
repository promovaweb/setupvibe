# Tarefas no fluxo mockup-first

Leia esta referência quando `specsfy project show` informar
`flow: mockup-first`. No fluxo `classic`, o plano segue o `SKILL.md` sem
estas regras.

O plano anda em duas rodadas. Antes da aprovação do mockup, ele tem só a
interface. Depois da aprovação, com o projeto na fase `backend`, ele ganha
o servidor, construído pelo contrato que o mockup fixou.

## Rodada de interface

Vale nas fases `specification` e `mockup`. A subseção
`#### Fase de interface` da seção 14 recebe, para cada tela descrita na
seção 10:

| Tarefa | Caminho | O que entrega |
| --- | --- | --- |
| dados falsos | a função da rota em `mockup/data/<módulo>.ts` e a rota em `mockup/routes.json` | props da tela gerados com Faker e semente fixa, com as variações `default`, `empty` e `error` e as demais da spec |
| componente | `resources/js/components/<nome>.tsx` | cada componente novo da tela, com a origem em shadcn, ReUI ou Kokonut UI |
| story | `resources/js/components/<nome>.stories.tsx` | uma story por variação e estado do componente |
| página | `resources/js/pages/<recurso>/<tela>.tsx` | a página Inertia que compõe os componentes e recebe as props |

- Mantenha a regra TDD: cada tarefa `[CODE]` de interface depende de um
  `[TEST] [TDD]` que exercita a tela ou o componente com os dados falsos,
  por teste de componente no runner do projeto ou por interação da story.
- Cada tarefa de story leva no `EXECUTE` a geração da story inicial com
  `specsfy storybook scaffold <componente>` (tool `storybook_scaffold`),
  completada com uma story por variação e estado do componente.
- A última tarefa da fase confere a interface inteira: no `VERIFY`,
  `specsfy gate mockup <spec>` (tool `gate_mockup`) e
  `specsfy gate storybook <spec>` (tool `gate_storybook`) precisam passar.
- Nenhuma tarefa desta rodada cria migration, model, controller, rota de
  servidor ou fila. Na fase `mockup`, o `specsfy gate tasks` reprova essas
  tarefas; elas ficam para a rodada de servidor.
- Use os especialistas `specsfy-specialist-inertia`,
  `specsfy-specialist-mockup-data`, `specsfy-specialist-storybook` e
  `specsfy-specialist-ui-components` nas linhas `Especialista:` das
  tarefas.

Exemplo:

```markdown
- [ ] T010 [CODE] [US-001] Gerar os dados falsos de /customers na função index de mockup/data/customers.ts com as variações default, empty, many e error — Refs: US-001, FR-001, AC-001 — Depends: T004
  - Especialista: specsfy-specialist-mockup-data (data)
- [ ] T011 [CODE] [US-001] Criar o componente CustomerTable e sua story em resources/js/components/customer-table.tsx — Refs: US-001, FR-001, AC-001, AC-002 — Depends: T005, T010
  - Especialista: specsfy-specialist-ui-components (components)
- [ ] T012 [CODE] [US-001] Montar a página Customers/Index em resources/js/pages/customers/index.tsx — Refs: US-001, FR-001, AC-001, AC-002, AC-003 — Depends: T006, T011
  - Especialista: specsfy-specialist-inertia (pages)
```

## Rodada de servidor

Vale quando `specsfy project show` informar a fase `backend`, o que só
acontece depois de `specsfy mockup approve`. Reabra o Ato II pela regra
`Reabrir o plano antes de editar` e acrescente a subseção
`#### Fase de servidor`, depois da fase de interface.

Antes de escrever as tarefas, leia o contrato do servidor com
`specsfy backend contract <spec> --json --project <raiz>` (tool
`backend_contract`). Para cada rota da spec ele traz a página, as props
com os tipos JSON (`customers[].id: number`), as props compartilhadas que
ficam de fora e as ações com o método, o redirecionamento e os campos
validados. As tarefas saem desse contrato, não da memória do mockup:

- uma tarefa `[CODE] [MIGRATION]` para cada estrutura nova, pelas regras de
  `Migrations` do `SKILL.md`;
- models, Form Requests, controllers e rotas de cada tela, com o controller
  devolvendo a mesma página Inertia e props com os mesmos nomes e tipos dos
  dados falsos;
- as ações do `mockup/routes.json` viram rotas de servidor com o mesmo
  método, o mesmo redirecionamento e a mesma mensagem;
- um teste de página Inertia por tela, que confere o componente e o formato
  das props do contrato, como predecessor TDD do controller;
- o `VERIFY` de cada tarefa de controller registra
  `specsfy compare --spec <spec>` (tool `compare_routes`) sem diferença: é
  a mesma conferência que o Delivery Gate cobra na fase `backend`.

As páginas e os componentes aprovados não são reescritos nesta rodada. Uma
diferença necessária entre as props do mockup e as do servidor volta à spec
pela skill `specsfy-update-spec` antes de virar tarefa.

## Tempo e agentes

Abra a entrada de tempo da etapa com
`specsfy time start <spec> --stage tasks` e feche com
`specsfy time stop <spec> --stage tasks`. As tarefas de interface resolvem
para o papel `interface` em `specsfy agents resolve`; as de servidor, para
`code`.
