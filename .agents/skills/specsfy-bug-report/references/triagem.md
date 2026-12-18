# Triagem de um bug report

A triagem decide o destino do bug: seguir para uma spec, ser marcado como
duplicado ou ficar sem correção. Ela não corrige nada.

## Ordem

1. **Ler.** `specsfy bugs show <bug>` (tool `bugs_show`). Abra os prints e
   leia os logs inteiros pela rota de anexo ou pelo arquivo em
   `attachments/`.
2. **Reproduzir.** Siga os passos no projeto, ou rode o teste ou o comando
   que o bug cita. Comente o resultado:
   `specsfy bugs comment <bug> --text "Reproduzi em <ambiente>: <resultado>."`.
   Sem como reproduzir (dado de produção, aparelho que falta), comente o
   motivo e siga pela leitura do código.
3. **Duplicidade.** `specsfy bugs list --query "<termos do título>"` e
   `--tag <área>`. Mesmo defeito com outras palavras é duplicado:
   `specsfy bugs close <bug> --as duplicate --duplicate-of <original>`, com
   um comentário no original citando o novo relato.
4. **Severidade.** Use a tabela de [padrao.md](padrao.md). O impacto e a
   frequência do relato pesam mais que o tom do relato.
5. **Hipótese e área.** Localize o código pelo texto da tela, pela rota ou
   pela pilha do log. Escreva a causa provável e os arquivos. Hipótese que
   a leitura não sustenta fica como "Desconhecida: <o que já foi olhado>".
6. **Critério de correção.** Confira se uma condição concreta e testável
   descreve o conserto. Reescreva quando estiver vago.
7. **Gravar.** Um único `specsfy bugs update` com `--severity`, `--tags`,
   `--cause`, `--area`, `--fix-criterion` (se mudou), `--status triaged` e
   `--note`.
8. **Conferir.** `specsfy bugs lint <bug> --stage triage` passa.

## Sem correção

Feche como `wontfix` só com a concordância da pessoa, e sempre com o
motivo: comportamento esperado, fora do escopo do produto, custo maior que o
impacto. `specsfy bugs close <bug> --as wontfix --reason "<motivo>"`.

## Comportamento definido errado

Quando o bug mostra que a spec definiu o comportamento errado ou deixou um
caso de fora, registre isso na hipótese. No encaminhamento, a spec escolhida
passa pela `specsfy-update-spec` antes da correção, como diz a
`specsfy-bug-fix`.
