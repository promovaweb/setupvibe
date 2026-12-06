# Modo registrar: itens do changelog

## De onde vem o item

O item descreve o que mudou para quem usa o sistema. A fonte é a spec
entregue, nesta ordem:

1. os critérios de aceite cumpridos e os cenários Gherkin que passaram;
2. a seção de comportamento da spec;
3. as tarefas, só para confirmar o que de fato foi entregue.

O nome da tarefa, do arquivo ou da tabela não é texto de changelog.

| Na spec | No changelog |
| --- | --- |
| `T003 [UI] Página customers/index com DataTable` | Lista de clientes com busca por nome, telefone ou e-mail. |
| `T007 [MIGRATION] add cancelled_reason to bookings` | O cancelamento passa a pedir o motivo. |
| `T009 Corrigir N+1 na agenda` | A agenda da semana abre mais rápido em clínicas com muitos profissionais. |

## Tipos

| Tipo | Quando | Efeito na versão sugerida |
| --- | --- | --- |
| `added` | funcionalidade que não existia | minor |
| `changed` | comportamento que mudou sem quebrar o uso | patch |
| `fixed` | defeito corrigido | patch |
| `removed` | algo que deixou de existir | minor (major com `--breaking`) |
| `security` | correção de segurança | patch |

Use `--breaking` no item que obriga quem usa a mudar algo (dado que precisa
ser refeito, integração que muda de formato). Ele pede major.

## Como escrever

- Uma frase, no presente, que começa pelo que a pessoa passa a ter ou a ver.
- Sem número de tarefa, nome de arquivo, sigla interna ou nome de agente.
- Um item por mudança percebida. Uma spec costuma render de um a quatro
  itens; tarefa de teste, de refatoração e de documentação interna não
  rende item.
- Mudança só de interface no mockup, antes de existir servidor, entra
  quando a tela já está no sistema que a pessoa usa. Na fase `mockup`, a
  spec ainda não gera item.

## Passos

1. Confirme que a spec passou no gate de entrega (`specsfy specs show <id>`).
2. Veja o que já está registrado para ela:
   `specsfy changelog show --version unreleased`.
3. Para cada mudança, grave o item com a spec:

   ```bash
   specsfy changelog add --type added \
     --text "Lista de clientes com busca por nome, telefone ou e-mail." \
     --spec 0003 --project <raiz>
   ```

   Com `--spec`, a milestone e as funcionalidades do MVP vêm da spec.
4. Rode `specsfy changelog check`. O resultado precisa confirmar que o
   `CHANGELOG.md` bate com o JSON.
5. Mostre os itens gravados e a versão que o `specsfy release plan` sugere.
   Não feche a versão neste modo.

## Mudança sem spec

Correção pequena feita fora de spec entra com `changelog add` sem `--spec`.
O `trace map` passa a apontar o item sem spec; diga isso à pessoa e ofereça
registrar a correção com `specsfy-update-spec` quando ela altera
comportamento descrito numa spec concluída.
