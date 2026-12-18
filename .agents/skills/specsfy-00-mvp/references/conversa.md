# Modo conversa: sistema que começa do zero

A conversa define o que a aplicação precisa ser. Ela é curta de propósito:
recebe primeiro a ideia livre da pessoa e faz no máximo **8 perguntas
fechadas** no percurso inicial (usando `questions_ask` quando disponível, ou o
Contrato de perguntas numeradas no terminal como reserva). A pessoa responde o
que só ela sabe, e a skill adota e registra o resto.

## Orquestração das skills `specsfy-mvp-*`

Cada bloco é conduzido pela skill especialista correspondente da família
`specsfy-mvp-*`, que grava o resultado em `.specsfy/mvp.json`. Ao final (ou a
pedido), `specsfy-mvp-document` gera `MVP.md` com as 37 seções marcadas
(`<!-- specsfy:mvp:<id> -->`) no idioma do projeto.

| Ordem | Bloco | Skill | Limite de perguntas | Seções principais |
| --- | --- | --- | ---: | --- |
| 0 | ideia inicial | `specsfy-00-mvp` | texto livre | `initial_idea`, `candidate_items` |
| 1 | modelo SaaS / tenancy | `specsfy-mvp-saas` | até 2 | `saas-business`, `account-model`, `onboarding`, `subscription`, `support-retention`, `manual-processes` |
| 2 | problema | `specsfy-mvp-problem` | 1 | `company-context`, `problem`, `proof-and-hypotheses` |
| 3 | público e papéis | `specsfy-mvp-audience` | 1 | `audience`, `buying-roles`, `personas` |
| 4 | produto e escopo | `specsfy-mvp-product` | 1 | `value-and-positioning`, `brand` (Identidade em palavras), `main-journey`, `scope`, `modules`, `permissions`, `out-of-mvp` |
| 5 | mercado | `specsfy-mvp-market` | 1 (compartilhável com preço) | `market`, `sources` |
| 6 | preço e Números | `specsfy-mvp-pricing` | 1 (compartilhável com mercado) | `commercial`, `economics` (`numbers`) |
| 7 | tecnologia | `specsfy-mvp-technology` | 1 | `technology`, `infrastructure`, `ai` |
| 8 | marketing e lançamento | `specsfy-mvp-marketing` | 1 | `website`, `marketing`, `sales`, `metrics`, `threats-and-validation`, `execution` |

Se uma resposta da pessoa já cobrir mais de um bloco, registre todos os fatos
em `.specsfy/mvp.json` e pule as perguntas já respondidas. Quando a pessoa
pedir progresso, use `specsfy-mvp-progress` sem fazer nova pergunta.

## O que perguntar

Faça no máximo uma pergunta por turno, preferencialmente pela tool MCP
`questions_ask` (que grava em `.specsfy/questions/`), ou pelo Contrato de
perguntas numeradas como reserva. Pergunte somente o que cabe em uma destas
famílias:

1. **Quem usa e para quê.** Papéis, o que cada um precisa conseguir fazer e o
   que um papel não pode ver do outro.
2. **Modelo de atendimento (multitenancy).** Confirmação obrigatória
   `saas.tenancy-model` antes da fila comum.
3. **O que é próprio deste negócio.** Regras que um sistema comum não tem:
   prazo, limite, cálculo, aprovação, exceção.
4. **O que entra e o que fica fora da primeira versão.** Lista curta do que é
   indispensável e do que pode esperar.
5. **Números e stack.** Faixa de preço, custo mensal, stack de servidor
   (Laravel PHP, Laravel for Go ou Laravel for Rust) e o que já existe.

Antes de perguntar, procure a resposta em `.specsfy/mvp.json`, `PROJECT.md`,
`.specsfy/USER-PROFILE.md` e na conversa. Resposta já dada não se repete.

## O que não perguntar

Tudo que tem padrão comum é adotado conforme
[padroes-adotados.md](padroes-adotados.md) e registrado em `adopted_defaults`
no `.specsfy/mvp.json` (e na seção 15 do `MVP.md`), com o motivo.

Quando a pessoa responder "tanto faz" ou "o que você achar melhor", adote o
padrão, registre como `recommended` e siga.

## Escrever as funcionalidades

Cada funcionalidade tem um título curto em negrito, de duas a quatro palavras,
e uma frase de uso com o papel e o resultado:

```markdown
- MVP-003 **Cadastro de clientes**: a recepcionista cadastra um cliente com
  nome, telefone e e-mail e o encontra depois pela busca.
```

- O título curto vira o título e o nome da pasta da spec importada
  (`0003-cadastro-de-clientes`). Escreva-o como nome de assunto, sem verbo nem
  número. Quando a pessoa não sugerir um, proponha e confirme.
- Uma funcionalidade cabe em uma spec. Frase com "e também" costuma ser duas.
- Escreva o resultado que a pessoa vê, não a tela nem a tabela.
- Marque `[negócio]` (ou `[business]` em inglês) no que não vira código
  (contrato, preço, divulgação): o importador mantém esses itens só no
  `MVP.md`.

## Sinal de que a conversa terminou

- Todo papel tem pelo menos uma funcionalidade.
- Toda regra própria do negócio aparece em alguma funcionalidade.
- O modelo de tenancy e os Números (preço, custo mensal, ponto de equilíbrio)
  estão registrados (confirmados ou estimados como hipótese).
- A pessoa leu a lista e não acrescentou nada na última rodada (ou o teto de 8
  perguntas fechadas foi atingido e o restante foi registrado como recomendação
  ou hipótese).
