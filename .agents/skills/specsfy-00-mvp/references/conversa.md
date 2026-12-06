# Modo conversa: sistema que começa do zero

A conversa define o que a aplicação precisa ser. Ela é curta de propósito:
a pessoa responde o que só ela sabe, e a skill adota o resto.

## Skills do MVPfy

Quando as skills `mvpfy-*` estão instaladas, elas conduzem cada bloco e
gravam o resultado nas seções do `MVP.md`. Use a skill do bloco e volte a
este roteiro para o bloco seguinte.

| Bloco | O que sai dele | Seção do `MVP.md` |
| --- | --- | --- |
| problema | a dor, quem sente e como resolve hoje | `Problema` |
| público | quem usa e quem paga, com os papéis dentro do sistema | `Público e papéis` |
| produto | o que o sistema faz na primeira versão, em frases de uso | `Funcionalidades` |
| modelo | SaaS por conta, uso interno ou cliente único; plano e cobrança | `Modelo` |
| tecnologia | stack de servidor (Laravel PHP, Go ou Rust) e o que já existe | `Tecnologia` |

## O que perguntar

Faça no máximo uma pergunta por vez, numerada, com opções quando houver.
Pergunte somente o que cabe em uma destas quatro famílias:

1. **Quem usa e para quê.** Papéis, o que cada um precisa conseguir fazer e
   o que um papel não pode ver do outro.
2. **O que é próprio deste negócio.** Regras que um sistema comum não tem:
   prazo, limite, cálculo, aprovação, exceção.
3. **O que entra e o que fica fora da primeira versão.** Uma lista curta do
   que a pessoa considera indispensável e do que ela aceita adiar.
4. **O que já existe.** Domínio, marca, sistema anterior, planilha de onde
   os dados virão, integração obrigatória.

Antes de perguntar, procure a resposta em `PROJECT.md`,
`.specsfy/USER-PROFILE.md` e na conversa. Resposta já dada não se repete.

## O que não perguntar

Tudo que tem padrão comum é adotado conforme
[padroes-adotados.md](padroes-adotados.md) e escrito na seção
`Padrões adotados`, com o motivo. Exemplos: como o usuário entra, como
recupera a senha, se a listagem tem busca, o que aparece quando não há
dados.

Quando a pessoa responder "tanto faz" ou "o que você achar melhor", adote o
padrão, registre e siga.

## Escrever as funcionalidades

Cada funcionalidade tem um título curto em negrito, de duas a quatro
palavras, e uma frase de uso, com o papel e o resultado:

```markdown
- MVP-003 **Cadastro de clientes**: a recepcionista cadastra um cliente com
  nome, telefone e e-mail e o encontra depois pela busca.
```

- O título curto vira o título e o nome da pasta da spec importada
  (`0003-cadastro-de-clientes`). Escreva-o como um nome de assunto, sem
  verbo nem número. Quando a pessoa não sugerir um, proponha você e
  pergunte se serve.

- Uma funcionalidade cabe em uma spec. Frase com "e também" costuma ser
  duas.
- Escreva o resultado que a pessoa vê, não a tela nem a tabela.
- Marque `[negócio]` no que não vira desenvolvimento (contrato, preço,
  divulgação): o importador mantém esses itens só no `MVP.md`.

## Sinal de que a conversa terminou

- Todo papel tem pelo menos uma funcionalidade.
- Toda regra própria do negócio aparece em alguma funcionalidade.
- A pessoa leu a lista e não acrescentou nada na última rodada.
