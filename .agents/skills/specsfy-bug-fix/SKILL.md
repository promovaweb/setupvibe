---
name: specsfy-bug-fix
description: Corrige um bug da rodada de bugs de uma spec. Lê o bug.md, o bug.json e os anexos, reproduz o defeito, escreve o teste de regressão a partir dos passos e do critério de correção e o vê falhar (RED), corrige, vê passar e roda a regressão do projeto. Fecha pela tarefa RNNN, nunca mudando o status do bug direto, e comenta no bug a causa, a correção e o teste. Use quando a specsfy-06-implement chegar a uma tarefa RNNN [bug BUG-NNNN], quando a pessoa pedir para corrigir um bug que já está numa spec, ou para descartar a correção com motivo. Não use para reportar ou triar bugs (use specsfy-bug-report) nem quando o bug mostra comportamento definido errado ou incompleto, que passa antes pela specsfy-update-spec.
---

# Corrigir um bug da rodada

Um bug entra na spec como a tarefa `RNNN [bug BUG-NNNN]` da seção `Rodada de
bugs`. Esta skill fecha essa tarefa com um teste de regressão que nasce do
próprio bug report. O status do bug segue a tarefa: `tasks status` leva o
bug a `fixing`, `fixed` ou `wontfix`.

## Preparação obrigatória

Antes de executar esta skill, carregue obrigatoriamente a skill `specsfy-setup` na
raiz do projeto. Em handoff automático, carregue-o de novo antes desta etapa.
Reutilize a raiz confirmada na conversa e não prossiga se o setup apontar uma
pendência.

## Modo de interação

Modo de interação: `perguntas`.
Antes de formular qualquer pergunta, leia e aplique o
`Contrato de perguntas numeradas` de `.specsfy/Spec.md`. Pergunte só para
descartar a correção ou quando o bug não reproduz e o critério de correção
não basta para escrever o teste.

## Quando esta skill e quando a `specsfy-06-implement`

A `specsfy-06-implement` executa as tarefas da spec em ordem e, ao chegar a
uma tarefa `RNNN [bug BUG-NNNN]`, carrega esta skill e retoma a próxima
tarefa depois que ela fecha. Pedido direto da pessoa para corrigir um bug já
atribuído também começa aqui. Bug sem spec volta para a `specsfy-bug-report`,
modo encaminhar. O ciclo RED, GREEN, REFACTOR, o registro de trabalho e o
Delivery Gate são os da `specsfy-06-implement` e do `Registro de trabalho` de
`.specsfy/Spec.md`; esta skill acrescenta só o que é próprio do bug.

## Pronto quando

- o teste de regressão nasceu dos passos e do critério de correção do bug,
  falhou antes da correção e passa depois;
- a regressão do projeto passa;
- a tarefa `RNNN` está fechada por `tasks status` e o bug está `fixed`, ou
  descartada com motivo e o bug está `wontfix`;
- o bug tem um comentário com a causa, a correção e o teste.

## Passos

1. **Ler.** `specsfy bugs show <bug>` (tool `bugs_show`): passos, esperado,
   obtido, critério de correção, hipótese, área suspeita, anexos e
   comentários. Abra os prints e leia os logs em `attachments/`. Rode
   `specsfy bugs lint <bug> --stage triage` (tool `bugs_lint`); seção que
   falta é completada com `specsfy bugs update` antes de seguir.
2. **Abrir a tarefa.** `specsfy tasks status <spec> RNNN in_progress` (tool
   `tasks_status`). O bug vai a `fixing`. Se o command recusar porque você
   já tem outra tarefa em andamento na spec, conclua a outra antes ou
   acrescente `--parallel` quando as duas seguem juntas. Não pule esta
   etapa, ou o bug passa de `assigned` a `fixed` sem registro da correção.
3. **Comportamento definido?** Compare o esperado do bug com a spec. Se o
   bug mostra que a spec definiu errado ou deixou o caso de fora, anuncie
   `Transição automática: specsfy-bug-fix → specsfy-update-spec — motivo:
   comportamento definido muda — resultado esperado: spec atualizada antes
   da correção`. Retome aqui só com os gates reabertos de volta a `Passed`.
4. **Reproduzir.** Siga os passos no projeto ou num teste. Não reproduziu:
   comente o que tentou e pergunte à pessoa se escreve o teste só pelo
   critério de correção ou se descarta.
5. **RED.** Escreva o teste de regressão no runner do projeto: o arranjo
   vem dos passos, a asserção vem do critério de correção. Marque o teste
   com o id do bug no nome ou no comentário (`BUG-0001`). Rode **sempre**
   por `specsfy testing run --file <caminho>` (tool `testing_run`) ou
   `specsfy test` (tool `project_test`) — nunca chame o runner direto — e
   veja falhar pelo motivo do bug; registre a saída na tarefa. Se outra
   rodada estiver ativa na máquina, o comando entra na fila justa e espera
   automaticamente a sua vez (veja com `specsfy testing queue`).
6. **GREEN e REFACTOR.** Corrija na área suspeita, ou onde a reprodução
   apontou, com a menor mudança que passa. Rode o teste focal com
   `specsfy testing run --file <caminho>` e depois a regressão do projeto
   com `specsfy testing run` ou `specsfy test` (respeitando a espera na
   fila).
7. **Comentar.** `specsfy bugs comment <bug> --text "Causa: <...>. Correção:
   <arquivos e o que mudou>. Teste: <caminho e nome>."` (tool
   `bugs_comment`).
8. **Fechar.** `specsfy tasks status <spec> RNNN done` (tool
   `tasks_status`). O bug vai a `fixed`.

## Descartar

Quando a pessoa decide não corrigir, feche a tarefa com motivo:
`specsfy tasks status <spec> RNNN done --dismiss "<motivo>"`. O bug vai a
`wontfix` com o motivo em `resolution`. Comente no bug o que foi verificado.

## Commands

| Ação | Command | Tool MCP |
| --- | --- | --- |
| ler o bug | `specsfy bugs show <bug>` | `bugs_show` |
| conferir o `bug.md` | `specsfy bugs lint <bug> --stage triage` | `bugs_lint` |
| completar uma seção | `specsfy bugs update <bug> --fix-criterion <texto>` | `bugs_update` |
| abrir, fechar ou descartar a tarefa | `specsfy tasks status <spec> RNNN in_progress\|done [--parallel] [--dismiss <motivo>]` | `tasks_status` |
| comentar | `specsfy bugs comment <bug> --text <texto>` | `bugs_comment` |
| conferir bugs e specs | `specsfy bugs check --spec <spec>` | `bugs_check` |

Todos aceitam `--project <raiz>`. Sem o binário instalado, leia os arquivos
de `specs/bugs/BUG-NNNN-<slug>/`, confira com
`node .agents/skills/specsfy-bug-report/scripts/validate_bug.mjs <bug>
--project <raiz> --stage triage` e avise na entrega que tarefa e status
ficaram sem registro.

## Limites

- Nunca mude o status do bug direto (`bugs update --status`, `bugs close`):
  ele segue a tarefa.
- Não feche a tarefa sem o RED registrado e sem a regressão verde.
- Nunca rode o runner de testes diretamente (`php artisan test`, `go test`,
  `cargo test`, `bun test`, `vitest`, `playwright`); use sempre
  `specsfy testing run` ou `specsfy test` para passar pela fila da máquina.
- Não corrija bug de spec concluída: ele volta para a `specsfy-bug-report`,
  que escolhe outra spec aberta.
- Não edite `bug.json` nem `spec.json`.
