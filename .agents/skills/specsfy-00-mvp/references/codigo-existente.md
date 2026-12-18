# Modo codigo: sistema que já existe

O `.specsfy/mvp.json` e o `MVP.md` são preenchidos pelo que o sistema já faz.
A pessoa confirma e completa; ela não dita do zero.

## Leitura

1. Rode `specsfy context inspect --project <raiz>` (tool `context_inspect`).
   A saída agrupa instruções, manifests, rotas, persistência e testes.
2. Leia, nesta ordem e só o necessário para afirmar o que o sistema faz:
   - rotas (`routes/`, controllers ou handlers): cada rota de tela é uma
     candidata a funcionalidade;
   - modelos e migrations: entidades, campos, relações e estados;
   - páginas e componentes (`resources/js/pages/`, `resources/js/components/`):
     telas que já existem e o que elas mostram;
   - testes: o comportamento que alguém já provou;
   - `README.md`, `PROJECT.md` e `docs/`: o que o projeto diz de si.
3. Para cada funcionalidade encontrada, anote o arquivo que a comprova em
   `features[].sources` no `.specsfy/mvp.json`.

## Preenchimento

Cada funcionalidade recebe a situação:

| Situação | Quando |
| --- | --- |
| `existente` | há rota, código e, de preferência, teste |
| `parcial` | há parte do caminho: rota sem tela, tela sem gravação, campo sem uso |
| `planejada` | não há código; veio da resposta da pessoa |

```markdown
- MVP-004 `existente` **Agenda da semana**: a recepcionista vê a agenda da
  semana por profissional. Fonte: `routes/web.php:41`, `resources/js/pages/schedule/index.tsx`.
- MVP-005 `parcial` **Cancelamento pelo cliente**: o cliente cancela pelo
  link do lembrete. Existe a rota, falta a tela. Fonte: `routes/web.php:58`.
```

- Funcionalidade `existente` não pede construção: `specsfy milestones
  import-mvp` a lista na milestone `M01` e não gera item de backlog nem spec de
  construção para ela.
- Funcionalidade `parcial` gera backlog e spec em rascunho, com o que já existe
  registrado em `#### Contexto existente` a partir da linha `Fonte:`; a spec
  cobre só o que falta.
- Funcionalidade sem situação vale como `planejada`.
- A tabela `Padrões adotados` registra o que o código já adotou (por exemplo,
  como o usuário entra), com a situação `encontrado no código`
  (`found_in_code`).
- Consolide o `MVP.md` ao final com `specsfy-mvp-document`.

## Perguntas

Use `questions_ask` (ou o Contrato de perguntas numeradas como reserva) para
perguntar só o que o código não responde:

1. O que está `parcial` e precisa terminar na primeira versão?
2. O que falta e ainda não tem código?
3. Alguma coisa que existe deve sair ou mudar?

## Stack diferente da stack do Specsfy 2.0

Quando o servidor não for **Laravel PHP**, **Laravel for Go** ou **Laravel for
Rust**, ou a interface não usar **Inertia React + Tailwind 4**, registre a
stack encontrada na seção 24 (`technology`) via `specsfy-mvp-technology` e
informe à pessoa que o mockup interativo do Specsfy 2.0 exige Inertia React +
Tailwind 4. Registre a decisão da pessoa (adaptar a interface ou manter specs
sem mockup interativo).
