# Modo mockup: a interface com dados falsos

Leia esta referência quando o projeto estiver no fluxo `mockup-first`, na
fase `specification` ou `mockup`, e a tarefa pertencer à
`#### Fase de interface` da seção 14. O modo segue o ciclo do modo
`implement` ([implement.md](implement.md)), com as regras abaixo no passo
GREEN.

As páginas e os componentes do mockup são os arquivos definitivos da
aplicação. Quando o servidor chegar, as mesmas páginas recebem as props do
Laravel, sem reescrita.

## Antes de começar

1. `specsfy project show --project <raiz>` (tool `project_show`) confirma o
   fluxo e a fase.
2. Sem `mockup/routes.json`, rode `specsfy mockup init --dry-run`, mostre o
   plano à pessoa e, com o aceite, `specsfy mockup init`. O command
   acrescenta as dependências ao `package.json` e não instala nada; a
   instalação pelo gerenciador do projeto também pede o aceite.
3. Sem `.storybook/`, faça o mesmo com `specsfy storybook init`.
4. Siga o `Registro de trabalho` de `.specsfy/Spec.md`: `agents resolve`
   (as tarefas de interface resolvem para o papel `interface`) e
   `tasks status <spec> TNNN in_progress`.

## Por tipo de tarefa

| Tarefa | O que fazer | Conferência |
| --- | --- | --- |
| dados falsos | exporte de `mockup/data/<módulo>.ts` uma função por rota, chamada com `(variant, { params, query, seed, variant })`, que gera as props com `@faker-js/faker` e a semente recebida, e devolve cada variação da spec; props compartilhadas ficam em `mockup/shared.ts` | mesma semente, mesmos dados |
| rota | acrescente a rota em `mockup/routes.json` com `path`, `page`, `data`, `variants` (sempre com `default`, `empty` e `error`), `spec` e as `actions` dos formulários | `specsfy mockup check` (tool `mockup_check`) |
| componente | crie em `resources/js/components/`, a partir de shadcn, ReUI ou Kokonut UI, recebendo os dados por props tipadas | `specsfy storybook scan` (tool `storybook_scan`) |
| story | crie `<nome>.stories.tsx` ao lado do componente, com `Default` e uma story por estado que o componente mostra (`Empty`, `Loading`, `Error`); `specsfy storybook scaffold <componente>` gera a inicial | `specsfy storybook scan` |
| página | crie a página Inertia em `resources/js/pages/`, que só compõe componentes e recebe as props da rota | navegação no mockup |

- Nenhuma tarefa deste modo cria migration, model, controller, rota de
  servidor ou fila. Se a tela pedir dado que só o servidor tem, registre na
  spec, na parte de servidor, pela skill `specsfy-update-spec`.
- Use os especialistas `specsfy-specialist-inertia`,
  `specsfy-specialist-mockup-data`, `specsfy-specialist-storybook` e
  `specsfy-specialist-ui-components`.

## Conferir na tela

Suba o mockup com `specsfy serve` (ou `specsfy servers start mockup`) e
percorra cada rota da tarefa nas variações declaradas e em pelo menos três
resoluções da barra: Full HD, tablet e celular. Registre no item `VISUAL`
as rotas, as variações e as resoluções vistas.

## Fechar a fase de interface

Antes de fechar a última tarefa da fase:

```bash
specsfy gate mockup <spec> --project <raiz>
specsfy gate storybook <spec> --project <raiz>
```

Pelo MCP, use `gate_mockup` e `gate_storybook`. Os dois precisam passar.
A aprovação de cada componente (`specsfy storybook approve <componente>
--spec <spec> --by <nome>`) é da pessoa, depois de ela ver a story. Com a
fase fechada, anuncie a transição automática para a skill
`specsfy-mockup-review`, que trata as sugestões e registra a aprovação do
mockup.
