# Comentários e tarefas de revisão

Leia esta referência quando a spec tiver comentário aberto no painel ou
tarefa de revisão `R` na seção `Comentários e revisão`, inclusive em
spec já concluída.

A pessoa comenta a spec pelo painel (`specsfy serve`) ou pelo CLI: na spec
inteira, numa seção, numa tarefa ou num trecho citado. Cada comentário nasce
com uma tarefa `R` na seção 15, no estilo das tarefas:

```markdown
- [ ] R003 [comentário c-20261206-150200-p9] No plano básico o prazo é de 48 horas.
```

A tarefa segue o comentário: `open` é `[ ]`, `planned` é `[~]`, `applied` é
`[x]` e `dismissed` é `[x]` com `(descartado: motivo)` no fim da linha. Mudar
um muda o outro, sempre pelo binário.

## Reunir

```bash
specsfy comments list <spec> --status open --project <raiz>
specsfy comments list <spec> --status planned --project <raiz>
specsfy comments show <id> --project <raiz>
```

Pelo MCP, use `comments_list`. O `comments show` traz a âncora, a tarefa `R`
e a conversa. Comentário com `detached: true` perdeu o trecho citado, que
mudou ou sumiu; a citação original continua guardada.

## Para cada comentário

1. Siga o `Registro de trabalho` de `.specsfy/Spec.md`:
   `specsfy agents resolve <spec> <R>` (as tarefas `R` resolvem para o papel
   `review`) e `specsfy tasks status <spec> <R> in_progress`.
2. Responda antes de mudar: `specsfy comments reply <id> --text "<resposta>"`
   (tool `comments_reply`). Nenhum comentário fecha sem resposta.
3. Decida o destino:

   | Pedido | Destino |
   | --- | --- |
   | muda regra, aceite, dados ou escopo | classifique pela seção `Classificar antes de escrever`, altere o `spec.md` e reabra os gates afetados |
   | dúvida sem mudança | responda e feche como `applied` com a resolução "sem mudança na spec" quando a pessoa confirmar |
   | pedido que não entra | `dismissed` com o motivo, depois de dizer à pessoa por quê |
   | decisão que só a pessoa toma | marque `planned`, carregue a skill `specsfy-02-backlog` e volte com a resposta |

4. Feche com a resolução:
   `specsfy comments set <id> --status applied --resolution "<o que mudou>"`
   ou `--status dismissed --resolution "<motivo>"` (tool `comments_set`). A
   tarefa `R` fecha junto, com a entrada de tempo. Para fechar pela tarefa,
   use `specsfy tasks status <spec> <R> done` ou, descartando,
   `specsfy tasks status <spec> <R> done --dismiss "<motivo>"`.

## Spec concluída

Comentário em spec `completed` segue a mesma classificação. Mudança de
comportamento reabre os Atos I a III e a spec volta pelo fluxo normal.
Correção de texto sem efeito no comportamento é aplicada no `spec.md` e
fechada como `applied`, sem reabrir gate. As tarefas `R` abertas impedem o
gate de entrega: a spec não volta a `completed` com uma delas aberta.

## Gate de definição

No fluxo `mockup-first`, `specsfy gate spec` reprova spec com comentário
`open` ou `planned`; no `classic`, a mesma regra vira aviso. Trate todos os
comentários antes de devolver a spec à `specsfy-04-validate`.

Sugestões vindas da barra do mockup (`[sugestão f-…]`) pertencem à skill
`specsfy-mockup-review`. Quando a sugestão pedir mudança de regra, aquela
skill chama esta para alterar a spec.
