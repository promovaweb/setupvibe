# Mapas e importação

Com as funcionalidades escritas, a skill mapeia o MVP inteiro. Os mapas
ficam no próprio `MVP.md` e são lidos por `specsfy milestones import-mvp`.

## Numeração

- Cada funcionalidade recebe `MVP-NNN`, com três dígitos, na ordem do
  arquivo. O número não muda depois da importação: funcionalidade nova
  recebe o próximo número livre.
- O número liga a funcionalidade ao item de backlog, à spec, ao changelog e
  à linha do tempo.

## Mapa de telas

Uma linha por tela, com a rota, o papel que acessa, as funcionalidades que
ela atende e as variações de dados que o mockup precisa mostrar.

```markdown
## Mapa de telas

| Tela | Rota | Papel | Funcionalidades | Variações |
| --- | --- | --- | --- | --- |
| Lista de clientes | `/customers` | recepção | MVP-003 | padrão, vazia, muitos, erro |
| Cadastro de cliente | `/customers/create` | recepção | MVP-003 | padrão, erro de validação |
| Agenda da semana | `/schedule` | recepção, profissional | MVP-004 | padrão, vazia, dia cheio |
```

- Toda funcionalidade de desenvolvimento aparece em pelo menos uma tela, ou
  está marcada `sem tela` (rotina, integração, e-mail).
- Telas de entrada, recuperação de senha e convite entram no mapa.

## Mapa de entidades

Uma linha por entidade, com os campos que importam para as telas, as
relações e os estados.

```markdown
## Mapa de entidades

| Entidade | Campos principais | Relações | Estados |
| --- | --- | --- | --- |
| Cliente | nome, telefone, e-mail | pertence a Conta; tem Agendamentos | ativo, inativo |
| Agendamento | início, duração, observação | de um Cliente; com um Profissional | marcado, confirmado, cancelado, concluído |
```

O mapa de entidades orienta os dados falsos do mockup e, na fase de
servidor, as migrations. Ele não substitui a modelagem da spec.

## Ordem das specs

Agrupe as funcionalidades em specs de modo que cada spec entregue um
caminho que a pessoa consiga percorrer no mockup. Ordem sugerida:

1. entrada e conta (entrar, recuperar senha, convite);
2. os cadastros de que os outros dependem;
3. o caminho principal do produto;
4. o que apoia o caminho principal (lembretes, relatórios, configurações).

## Importação

```bash
specsfy milestones import-mvp --project <raiz>
```

O command lê as seções `Funcionalidades`, `Mapa de telas`, `Mapa de
entidades`, `Padrões adotados`, `Problema` e `Público e papéis` e cria:

- `specs/milestones/M01.md`, com todas as funcionalidades;
- um item de backlog e uma spec em rascunho por funcionalidade `parcial` ou
  `planejada`, com `| MVP | MVP-NNN |` e `| Milestones | M01 |` no
  backlog e o número em `mvp` no `spec.json`;
- na spec, as telas da funcionalidade em `#### Telas e responsabilidades`,
  as entidades citadas em `#### Entidades` e os padrões adotados na seção
  de princípios do projeto.

Regras da importação:

- o título e o nome da pasta de cada backlog e spec saem do título curto
  (`MVP-003 **Cadastro de clientes**: ...` cria
  `specs/draft/0003-cadastro-de-clientes/`), sem o número `MVP-NNN`, que
  fica no backlog e no `spec.json`; sem título curto, o título é a primeira
  oração da frase (até 60 caracteres) e o nome da pasta fica com no máximo
  cinco palavras dela, sem artigo nem preposição nas pontas;
- funcionalidade `existente` não gera backlog nem spec de construção: fica
  só listada na `M01`;
- item marcado `[negócio]` fica só no `MVP.md`, sem backlog nem spec;
- funcionalidade sem número `MVP-NNN` é pulada e aparece no resultado com
  o motivo;
- no fluxo `mockup-first` (`.specsfy/project.json`), cada spec nasce com
  as fases separadas: o bloco `#### Fases do fluxo mockup-first` logo abaixo
  de `### 14. Tarefas` e `screens`, `entities` e `phases` (interface e
  servidor, com as rotas) no `spec.json`.

O resultado (`--json`) traz as specs criadas em `items`, as funcionalidades
puladas em `skipped`, com o motivo, e os itens de negócio em `business`.

Depois da importação:

- `specsfy trace map --check` precisa sair sem elo solto de MVP;
- `specsfy timeline` mostra as specs em `Pela frente`, na ordem da `M01`,
  sem data.
