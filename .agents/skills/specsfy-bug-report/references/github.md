# Bugs no GitHub: issues e pull requests

Esta referência serve aos modos `validar issues` e `verificar pull requests`.
O GitHub entra como fonte de leitura: o estado dos bugs continua no binário,
em `specs/bugs/`.

## Antes de começar

1. Confira o acesso: `gh auth status` e `gh repo view --json nameWithOwner,url`.
   Sem `gh`, sem login ou sem remoto no GitHub, diga isso à pessoa numa frase
   e siga só com os bugs locais.
2. Use sempre `--json` nas consultas e leia o resultado, não a saída formatada.
3. Nada é escrito no GitHub por conta própria. Comentar numa issue, fechar,
   pôr label, aprovar, pedir mudanças, fazer merge ou checkout de um pull
   request exige o pedido explícito da pessoa naquela conversa, uma ação por
   vez. Sem esse pedido, o resultado fica no bug local e no resumo da conversa.

## Consultas

| Para | Command |
| --- | --- |
| listar issues abertas | `gh issue list --state open --limit 50 --json number,title,labels,author,createdAt,url` |
| ler uma issue | `gh issue view <n> --json number,title,body,labels,comments,url,state` |
| procurar issue parecida | `gh issue list --state all --search "<termos>" --json number,title,state,url` |
| listar pull requests abertos | `gh pr list --state open --limit 50 --json number,title,author,headRefName,isDraft,reviewDecision,url` |
| ler um pull request | `gh pr view <n> --json number,title,body,files,commits,closingIssuesReferences,reviewDecision,url` |
| ver o diff | `gh pr diff <n>` |
| ver os checks | `gh pr checks <n>` |

## Validar issues

Para cada issue aberta, na ordem da mais antiga para a mais nova (ou só as
que a pessoa indicar):

1. Leia título, corpo, labels e comentários. Classifique em uma destas:
   - **bug**: algo que deveria funcionar e não funciona;
   - **pedido**: comportamento novo ou mudança do definido, que vai para o
     Capturar (`Próxima ação sugerida: inbox`);
   - **dúvida ou suporte**: sem defeito no produto;
   - **incompleta**: falta o mínimo para entender ou reproduzir.
2. Procure o bug local que já cobre a issue: `specsfy bugs list --query
   "<termos>"` e a referência `#<n>` nos bugs existentes. Já coberta, comente
   no bug local com o link da issue (`specsfy bugs comment`) e siga.
3. Procure issues duplicadas com `gh issue list --state all --search`.
4. Tente reproduzir quando o projeto permitir, como no modo triar.
5. Bug novo e reproduzível (ou com relato suficiente) vira bug local pelo modo
   reportar, com a tag `github`, o link da issue em Evidências e a frase
   `Origem: issue #<n>` na descrição. Em seguida, aplique o modo triar.
6. Monte a tabela do resultado:

   | Issue | Classificação | Bug local | Próximo passo |
   | --- | --- | --- | --- |
   | #12 Login falha no Safari | bug | BUG-0007 (novo, triaged) | encaminhar |

7. Ofereça as ações no GitHub que fariam sentido (comentário com o número do
   bug, label, pedido de mais informação na incompleta) e execute só as que
   a pessoa confirmar.

## Verificar pull requests

Para cada pull request aberto (ou o indicado):

1. Leia título, corpo, arquivos, commits e `closingIssuesReferences`. Ache o
   que ele corrige: issue citada (`Closes #n`), bug local citado
   (`BUG-NNNN`) ou bug local cuja área suspeita bate com os arquivos.
2. Rode `gh pr checks <n>` e anote o estado de cada check.
3. Leia o diff com `gh pr diff <n>` contra o critério de correção do bug:
   o diff resolve o que o critério pede? Tem teste que confere o critério?
   Mexe em algo fora da área do bug?
4. Não faça checkout nem rode o código do pull request sem o pedido da
   pessoa: o worktree dela pode ter trabalho em andamento.
5. Registre a leitura no bug local com `specsfy bugs comment <bug> --text
   "PR #<n>: <veredito> — <motivo>"`. Pull request sem bug local que
   corresponda vira item da tabela, com a sugestão de reportar.
6. Monte a tabela do resultado:

   | PR | Corrige | Checks | Leitura | Próximo passo |
   | --- | --- | --- | --- | --- |
   | #31 Corrige fuso no lembrete | BUG-0004 | 3 ok | cobre o critério, com teste | pronto para revisão humana |

7. Veredito possível: `cobre o critério`, `cobre em parte` (diga o que falta),
   `não corresponde ao bug` ou `sem bug local`. A aprovação e o merge são da
   pessoa.
