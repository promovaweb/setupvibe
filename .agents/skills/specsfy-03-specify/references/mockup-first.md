# Spec no fluxo mockup-first

Leia esta referência quando `specsfy project show` informar
`flow: mockup-first`. No fluxo `classic`, a spec segue o template sem estas
regras.

No `mockup-first`, a interface é construída e aprovada antes do servidor.
Por isso a spec separa as duas partes e descreve cada tela com detalhe
bastante para o mockup ser montado sem perguntar de novo.

## Interface e servidor separados

- Na seção 8, `Arquitetura e módulos` abre com duas subpartes: `Interface
  (fase mockup)` e `Servidor (fase backend)`.
- A interface lista páginas Inertia em `resources/js/pages/`, componentes
  em `resources/js/components/`, stories e os dados falsos em
  `mockup/data/`. Nada de migration, model, controller, rota de servidor
  ou fila nessa parte.
- O servidor lista migrations, models, controllers, Form Requests, rotas e
  filas. Ele entrega às páginas as mesmas props que os dados falsos
  entregam: o contrato do servidor são as props de cada tela.
- `Migrations`, `Models`, `Controllers e casos de uso`, `Queries e
  repositórios` e `Jobs e processamento assíncrono` ficam marcados como
  fase `backend`.

## Cada tela

Em `Telas e responsabilidades`, na seção 10, cada tela recebe um bloco com
estes campos:

| Campo | O que escrever |
| --- | --- |
| Tela | nome e tarefa principal que a pessoa conclui nela |
| Rota | caminho e método, como `/customers` (`GET`) |
| Página | componente Inertia, como `Customers/Index` em `resources/js/pages/customers/index.tsx` |
| Dados | props com nome e tipo, e a função de dados falsos, como `customers.index`, exportada por `mockup/data/customers.ts` |
| Variações | sempre `default`, `empty` e `error`; acrescente `many`, `loading` ou outra que a tela pedir |
| Componentes | um por linha, com arquivo, origem (shadcn, ReUI ou Kokonut UI) e story |
| Ações | formulários e botões com método, rota, redirecionamento e mensagem |

Exemplo:

```markdown
#### Lista de clientes

- **Rota:** `/customers` (`GET`)
- **Página:** `Customers/Index` em `resources/js/pages/customers/index.tsx`
- **Dados:** `customers: Customer[]`, `filters: { search: string }`,
  `pagination: Pagination`; dados falsos em `customers.index` (`mockup/data/customers.ts`)
- **Variações:** `default`, `empty`, `many`, `error`
- **Componentes:** `CustomerTable` (`resources/js/components/customer-table.tsx`,
  ReUI DataGrid, story `customer-table.stories.tsx`); `PageHeader` (shadcn,
  reaproveitado)
- **Ações:** `POST /customers` redireciona para `/customers` com a mensagem
  "Cliente criado."
```

- As variações listadas são as que o `specsfy gate mockup <spec>` confere
  em `mockup/routes.json` depois do planejamento.
- Os componentes listados são os que o `specsfy gate storybook <spec>`
  confere.
- Cada tela cita as funcionalidades `MVP-NNN` que atende, quando a spec
  veio da importação do MVP.

## Especialistas

Carregue `specsfy-specialist-inertia` para páginas e props,
`specsfy-specialist-mockup-data` para os dados falsos e as variações,
`specsfy-specialist-storybook` para as stories e
`specsfy-specialist-ui-components` para a escolha entre shadcn, ReUI e
Kokonut UI. Quando algum não estiver instalado, siga o protocolo de
instalação de especialista do contrato central.

## Comentários

Spec com comentário `open` ou `planned` não passa do `gate spec` no fluxo
`mockup-first`. Antes do handoff para a `specsfy-04-validate`, rode
`specsfy comments list <spec> --status open` (tool `comments_list`) e trate
cada comentário com a skill `specsfy-update-spec`.
