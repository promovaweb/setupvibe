# Mapas e importação

Com as funcionalidades escritas em `.specsfy/mvp.json`, a skill mapeia o MVP
inteiro na seção 15 (`<!-- specsfy:mvp:modules -->`) do `MVP.md`, que é lido
por `specsfy milestones import-mvp`.

## Numeração

- Cada funcionalidade recebe `MVP-NNN`, com três dígitos, na ordem do arquivo.
  O número não muda depois da importação: funcionalidade nova recebe o próximo
  número livre.
- O número liga a funcionalidade ao item de backlog, à spec, ao changelog e à
  linha do tempo.

## Mapa de telas

Uma linha por tela, com a rota, o papel que acessa, as funcionalidades que ela
atende, as variações de dados que o mockup precisa mostrar e os componentes de
UI gratuitos de React + Tailwind.

```markdown
### Mapa de telas

| Tela | Rota | Papel | Funcionalidades | Variações | Componentes UI |
| --- | --- | --- | --- | --- | --- |
| Lista de clientes | `/customers` | recepção | MVP-003 | padrão, vazia, muitos, erro | shadcn/ui Table, ReUI DataGrid |
| Cadastro de cliente | `/customers/create` | recepção | MVP-003 | padrão, erro de validação | shadcn/ui Form, Input, Button |
| Agenda da semana | `/schedule` | recepção, profissional | MVP-004 | padrão, vazia, dia cheio | shadcn/ui Calendar, Kokonut UI Card |
```

- Toda funcionalidade de desenvolvimento aparece em pelo menos uma tela, ou
  está marcada `sem tela` (rotina, integração, e-mail).
- Toda interface usa **Inertia React + Tailwind 4** com componentes gratuitos
  de **shadcn/ui** (primitivos), **ReUI**, **Kokonut UI** e outros sistemas
  gratuitos de React + Tailwind com licença permissiva e origem registrada,
  adaptados ao `theme.css` do projeto.
- Telas de entrada, recuperação de senha e convite entram no mapa.

## Mapa de entidades

Uma linha por entidade, com os campos que importam para as telas, as relações e
os estados.

```markdown
### Mapa de entidades

| Entidade | Campos principais | Relações | Estados |
| --- | --- | --- | --- |
| Cliente | nome, telefone, e-mail | pertence a Conta; tem Agendamentos | ativo, inativo |
| Agendamento | início, duração, observação | de um Cliente; com um Profissional | marcado, confirmado, cancelado, concluído |
```

O mapa de entidades orienta os dados falsos do mockup (Ato II) e, na fase de
servidor (Ato III), as migrations. Ele não substitui a modelagem completa do
`spec.json` da spec.

## Ordem das specs

Agrupe as funcionalidades em specs de modo que cada spec entregue um caminho
que a pessoa consiga percorrer no mockup. Ordem sugerida:

1. entrada e conta (entrar, recuperar senha, convite);
2. os cadastros de que os outros dependem;
3. o caminho principal do produto;
4. o que apoia o caminho principal (lembretes, relatórios, configurações).

## Importação

Antes de importar, garanta que `specsfy-mvp-document` consolidou `MVP.md` a
partir de `.specsfy/mvp.json`. Em seguida execute:

```bash
specsfy milestones import-mvp --project <raiz>
```

O command lê `.specsfy/mvp.json` e `MVP.md` (pelos marcadores
`<!-- specsfy:mvp:<id> -->`) e cria:

- `specs/milestones/M01.md`, com todas as funcionalidades;
- um item de backlog e uma spec em rascunho por funcionalidade `parcial` ou
  `planejada`, com `| MVP | MVP-NNN |` e `| Milestones | M01 |` no backlog e o
  número em `mvp` no `spec.json`;
- na spec, as telas, as entidades e os padrões adotados.

Regras da importação:

- o título e o nome da pasta de cada backlog e spec saem do título curto
  (`MVP-003 **Cadastro de clientes**: ...` cria
  `specs/draft/0003-cadastro-de-clientes/`), sem o número `MVP-NNN`;
- funcionalidade `existente` não gera backlog nem spec de construção: fica só
  listada na `M01`;
- item marcado `[negócio]` / `[business]` fica só no `MVP.md`, sem backlog nem
  spec;
- funcionalidade sem número `MVP-NNN` é pulada e aparece no resultado com o
  motivo;
- cada spec nasce pronta para os quatro atos do Specsfy 2.0 (I Definir, II
  Mockup, III Planejar, IV Entregar; specs sem tela pulam o Ato II).

Depois da importação:

- `specsfy trace map --check` precisa sair sem elo solto de MVP;
- `specsfy timeline` mostra as specs em `Pela frente`, na ordem da `M01`.
