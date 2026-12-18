# Modo aplicar

Cada tarefa `R` é executada como uma tarefa `T`: status, tempo e flag pelo
binário.

## Por tarefa

1. Descubra quem executa: `specsfy agents resolve <spec> <R>`. Quando o
   agente resolvido é outro, delegue pelo comando de lançamento do papel;
   sem como delegar no ambiente, execute e registre o desvio na nota da
   entrada de tempo.
2. Abra: `specsfy tasks status <spec> <R> in_progress`. O tempo começa a
   contar.
3. Leia a origem: `specsfy feedback show <id>` ou o comentário com a
   conversa. Abra o arquivo e a linha apontados pela sugestão.
4. Faça a mudança no lugar certo:

   | Mudança | Onde |
   | --- | --- |
   | regra, texto de aceite, cenário | `spec.md`, pela skill `specsfy-update-spec` quando a spec já passou do gate de definição |
   | tela | página em `resources/js/pages/` |
   | componente | `resources/js/components/`, com a story atualizada |
   | dados e variações | `mockup/data/` e `mockup/routes.json` |
   | texto compartilhado, menu, usuário | `mockup/shared.ts` |

5. Confira no mockup, na rota, na variação e na resolução em que a pessoa
   apontou, e nas outras resoluções da barra. A mudança usa a skill do
   Designfy que cobre o item (`designfy-components`, `designfy-webapps`) e o
   tema do `DESIGNSYSTEM.MD`: sugestão que pede cor, fonte ou componente fora
   dele vira linha em `Exceções da entrega`, com alcance, ou mudança no `Tema
   do projeto` quando a pessoa quer para o sistema inteiro.
6. Rode `specsfy mockup check` e, quando mexeu em componente,
   `specsfy storybook scan`: componente alterado perde a aprovação e precisa
   de `specsfy storybook approve` depois da conferência.
7. Feche a origem com a resolução:
   `specsfy feedback set <id> --status applied --resolution "<o que mudou>"`
   ou `specsfy comments set <id> --status applied --resolution "<o que mudou>"`.
   A tarefa `R` fecha junto.
8. Quando parar no meio, grave a flag:
   `specsfy tasks status <spec> <R> error --flag "<o que impediu>"` ou
   `specsfy tasks flag <spec> <R> --text "<onde parou>"`.

## Resolução bem escrita

A resolução é lida pela pessoa no painel, ao lado do que ela escreveu.

| Evite | Prefira |
| --- | --- |
| "Feito." | "O resumo do agendamento agora fica fixo no rodapé em telas de até 820 px." |
| "Ajustado em slot-picker.tsx" | "No dobrável fechado os horários passam a aparecer em duas colunas." |
| "Não dá." | "Mantido: o prazo de 48 horas vem da regra do plano básico, na seção 5 da spec." |

## Ao terminar

Liste as tarefas `R` fechadas, as que ficaram com flag e as sugestões que
continuam abertas. Sem pendência, ofereça o modo `aprovar`.
