# Padrão do bug report

O `bug.md` é a fonte do texto do bug. O binário lê as seções de volta a cada
leitura e regrava o arquivo pelo template resolvido
(`.specsfy/templates/custom/Bug.md`, `.specsfy/templates/Bug.md` ou o
embutido). Seção ausente vira texto vazio; seção vazia aparece como
`_Não informado._`. Seções extras de um template customizado ficam como
estão.

## Título

- Curto e observável: o que a pessoa vê, onde, em que condição.
- Até 80 caracteres, sem "bug", "erro" ou "problema" sozinhos.
- Bom: `Agenda do dia quebra quando um horário está vago`.
- Ruim: `Erro na agenda`, `Não funciona`, `Corrigir o null do HorarioLinha`
  (a causa vai na hipótese, não no título).

## Tags

- Ficam numa linha logo abaixo do H1, separada dele por uma linha em
  branco: `Tags: agenda, recepção`. No painel aparecem como pills.
- Separadas por vírgula. O binário apara os espaços e tira tag vazia e
  tag repetida (sem diferenciar maiúsculas); a grafia da primeira fica.
- A linha é a fonte: editar à mão vale. O `bug.json` guarda o espelho em
  `tags`. Bug sem tags não tem a linha; `Tags:` vazia reprova no lint.
- Nomeie a área ou a tela (`agenda`, `login`, `painel`), não o status nem a
  severidade, que já têm campo próprio.

## Seções

| Seção | O que vai nela |
| --- | --- |
| Descrição | Duas ou três frases: o que acontece, onde e desde quando, se a pessoa sabe. |
| Passos para reproduzir | Lista numerada a partir de `1.`, um gesto por passo, com os dados usados (conta, registro, dia). Qualquer pessoa consegue repetir. |
| Esperado | O que deveria acontecer no último passo, em termos que a pessoa vê. |
| Obtido | O que acontece de fato, com a mensagem exata entre crases. |
| Frequência | Começa por `Sempre`, `Às vezes` ou `Uma vez`, seguido do detalhe (em que condição, quantas vezes em quantas tentativas). |
| Impacto | Quem é afetado e o quanto: quantas pessoas, que tarefa fica impedida, se há contorno e qual. |
| Ambiente | O binário escreve navegador, sistema e versão a partir do `bug.json`; o texto livre abaixo traz conta, dados, dispositivo, configuração. |
| Evidências | O que cada anexo mostra, citado pelo nome do anexo entre crases (`agenda.png`). Trechos de log num bloco de código, só as linhas que importam. |
| Hipótese de causa | Opcional no reporte, preenchida na triagem: a causa provável a partir do código lido. Escreva como hipótese. |
| Área suspeita | Opcional no reporte, preenchida na triagem: arquivos, módulos ou rotas onde a correção provavelmente fica. |
| Critério de correção | Como saber que está corrigido: uma condição que um teste confere. É a base do teste de regressão da `specsfy-bug-fix`. |
| Anexos | Gerada pelo binário a partir do `bug.json`. Não edite. |

O exemplo preenchido está em `.specsfy/examples/Bug.md`.

## Severidade

| Severidade | Valor | Quando |
| --- | --- | --- |
| crítica | `critical` | Perda ou vazamento de dados, falha de segurança, sistema fora do ar, ou o fluxo principal parado para todos sem contorno. |
| alta | `high` | Função principal quebrada para parte das pessoas, ou com contorno difícil. |
| média | `medium` | Função secundária errada, ou função principal com contorno simples. Padrão de `bugs new`. |
| baixa | `low` | Aparência, texto ou incômodo sem perda de função. |

Na dúvida entre duas, escolha a maior e explique no comentário da triagem.

## Frequência

| Valor | Quando |
| --- | --- |
| `Sempre` | Os passos reproduzem o defeito em toda tentativa. |
| `Às vezes` | Reproduz em parte das tentativas; diga a proporção e a condição suspeita. |
| `Uma vez` | Aconteceu e não se repetiu; guarde as evidências e diga o que já foi tentado. |

## Conferência

`specsfy bugs lint <bug>` (tool `bugs_lint`) confere o padrão. No estágio
`report`, cobra H1, Descrição, Passos numerados, Esperado diferente de Obtido,
Frequência com o começo aceito, Impacto, Critério de correção e os anexos
citados com arquivo. No estágio `triage`, cobra também Hipótese de causa e
Área suspeita. Ambiente e Evidências vazios viram aviso.
