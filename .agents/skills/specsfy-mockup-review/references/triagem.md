# Modo triar

## Reunir

```bash
specsfy feedback list --status open --project <raiz>
specsfy comments list --status open --project <raiz>
```

Cada sugestão traz a rota, a variação dos dados, a resolução da tela
(`full-hd`, `notebook`, `tablet`, `foldable-open`, `foldable-closed` ou
`phone`), o elemento apontado (`arquivo:linha` do componente), o tipo
(`kind`), o veredito (`verdict`) e o texto. A lista de abertas só traz
`rejected` e `review`: o `approved` nasce `applied`. Item sem `verdict` vale
como `review`. Cada comentário traz a spec, a âncora (documento, seção,
tarefa ou trecho citado) e a conversa.

Agrupe por spec e, dentro dela, por tela. Sugestão sem spec (rota que não
pertence a nenhuma) fica num grupo à parte.

## Classificar

| Tipo | Sinal | Destino |
| --- | --- | --- |
| refazer | `verdict: rejected` | tarefa `R` que refaz o elemento a partir do motivo escrito; se o motivo contradiz a spec, trate como regra |
| dúvida | pergunta sobre como algo funciona | responda (`comments reply`) e feche como `applied` quando a pessoa confirmar |
| ajuste de tela | texto, espaçamento, ordem, cor, comportamento em uma resolução | tarefa `R` de interface |
| estado que falta | "e quando não tem nada?", "e se der erro?" | tarefa `R` com a variação nova nos dados do mockup |
| regra | muda o que o sistema faz ou quem pode fazer | altera a spec primeiro; a `R` cita a seção alterada |
| tela ou campo novo | pede algo que a spec não previa | pergunte se entra nesta spec ou vira item de backlog |
| servidor | só faz sentido com dado real | registre na fase de servidor da spec e feche a sugestão como `planned` |
| repetida | igual a outra já aberta | descarte com a resolução apontando a original |
| fora do combinado | contradiz o MVP aceito | leve à pessoa com as duas opções; não aplique sem resposta |

## Tarefa de revisão

Na triagem a skill decide o estado de cada sugestão ou comentário e da sua
tarefa `R` na seção `Comentários e revisão` da spec:

- vai ser feita: rode `specsfy feedback set <id> --status planned` (ou
  `comments set` para comentários). Esse passo cria a tarefa `R` em estado
  aberto (`[ ]`) sem abri-la (`in_progress`); a abertura ocorre só no modo
  `aplicar`;
- não vai ser feita: `dismissed` com o motivo, e a tarefa fecha por
  `specsfy tasks status <spec> <R> done --dismiss "<motivo>"`;
- já estava resolvida: `applied` com a resolução dizendo onde.

Junte ajustes da mesma tela numa ordem de execução: primeiro o que muda a
estrutura da tela, depois texto e espaçamento.

## Perguntas

Pergunte só quando a classificação muda o que será construído: sugestão
ambígua, pedido que cria tela ou campo, pedido que contradiz a spec. Uma
pergunta por vez, com as opções.

## Saída

Um quadro por spec, com cada item, a classificação, a tarefa `R` e o que
acontece em seguida. Depois dele, ofereça o modo `aplicar`.
