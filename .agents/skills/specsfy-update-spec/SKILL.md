---
name: specsfy-update-spec
description: "Incorpora à spec existente um pedido que surgiu depois da definição, invalida somente os gates afetados e coordena a retomada do fluxo. Use quando o usuário esqueceu algo ou quer adicionar, remover, corrigir ou mudar um pedido em uma spec existente que já foi definida, planejada, está sendo implementada ou foi concluída, também para responder e aplicar comentários do painel e tarefas de revisão R, inclusive de spec concluída, e quando uma transição automática detectar mudança tardia de comportamento, escopo, aceite, dados, segurança ou plano. Não cria spec nova nem implementa: para criar a spec inicial use specsfy-03-specify, para decidir uma ambiguidade use specsfy-02-backlog e para implementar use specsfy-06-implement."
---

# Atualizar uma especificação existente

Incorpore um pedido surgido depois da definição inicial sem esconder a
mudança, duplicar a fonte normativa ou obrigar a pessoa a conhecer atos e
gates. O objetivo é reabrir apenas o que a mudança realmente invalida, para
preservar o trabalho ainda válido.

## Preparação obrigatória

Antes de executar esta skill, carregue obrigatoriamente a skill `specsfy-setup` na
raiz do projeto. Em handoff automático, carregue-o de novo antes desta etapa.
Reutilize a raiz confirmada na conversa e não prossiga se o setup apontar uma
pendência.

## Modo de interação

Modo de interação: `perguntas`.
Antes de formular qualquer pergunta, leia e aplique o
`Contrato de perguntas numeradas` de `.specsfy/Spec.md`. Perguntas sobre
decisões materiais pertencem ao refinamento na skill `specsfy-02-backlog`.

## Pronto quando

- o pedido está preservado literalmente e classificado;
- a `spec.md` reflete a mudança com IDs preservados, e a razão está registrada
  na seção adequada;
- somente os gates afetados voltaram para `Pending`, e
  `specsfy gate spec <spec> --allow-draft` passa;
- a próxima skill do fluxo foi carregada, ou as lacunas foram relatadas quando
  o refinamento terminou por `avançar`.

## Orquestrar a conversa

Ao concluir esta etapa ou detectar trabalho de outra etapa, anuncie
`Pendência detectada: <descrição> — ação: resolvendo nesta etapa` e resolva-a
quando pertencer ao próprio escopo. Quando houver troca de responsabilidade,
anuncie `Transição automática: specsfy-update-spec → <destino> — motivo:
<motivo> — resultado esperado: <resultado>` e carregue imediatamente a skill de
destino, sem pedir confirmação nem repetir o comando. Continue na mesma
conversa. Depois de uma correção necessária a esta etapa, anuncie `Retomada
automática: <destino> → specsfy-update-spec — pendência resolvida:
<resultado>` e retome-a imediatamente. Reavalie o estado após cada handoff para
evitar ciclos. Não peça confirmação para o handoff; ações sensíveis continuam
exigindo autorização específica.

## Confirmar a entrada

1. Preserve literalmente o novo pedido antes de interpretá-lo.
2. Leia em paralelo a spec canônica em
   `specs/<estado>/<NNNN>-<slug>/spec.md` (metadados, requisitos, cenários,
   plano, tarefas, gates e evidências), as instruções do projeto,
   `PROJECT.md`, `.specsfy/STACK.md`, `.specsfy/RULES.md`,
   `.specsfy/DATABASE.md` e o research indexado aplicável.
3. Inspecione mudanças Git preexistentes na spec para não atribuí-las ao
   pedido atual.
4. Se não existir uma spec, anuncie a pendência e carregue
   `specsfy-02-backlog` para uma ideia superficial ou `specsfy-03-specify`
   quando já houver intenção explícita de criar a fatia.
5. Se a spec ainda estiver em `Draft` e nunca tiver obtido
   `Definition Gate: Passed`, carregue a skill `specsfy-03-specify`. Esta skill
   governa somente a revisão de uma definição que já avançou.

## Comentários e tarefas de revisão

Quando o pedido vier de um comentário do painel, ou a spec tiver tarefa de
revisão `R` aberta na seção `Comentários e revisão`, leia e siga
[references/comentarios.md](references/comentarios.md). A regra vale também
para spec concluída. Rode `specsfy comments list <spec> --status open` (tool
`comments_list`) ao confirmar a entrada. Responda cada comentário antes de
fechá-lo, altere o `spec.md` pelas regras desta skill e feche com
`specsfy comments set <id> --status applied --resolution "<o que mudou>"`.
Abra e feche a tarefa `R` com `specsfy tasks status`, conforme o `Registro
de trabalho` de `.specsfy/Spec.md`. Não edite `spec.json` à mão.

Quando um bug da `Rodada de bugs` mostrar que o comportamento definido
estava errado ou incompleto, leia-o com `specsfy bugs show <bug>` (tool
`bugs_show`), incorpore a mudança à fonte normativa e reabra só os atos
afetados; depois a skill `specsfy-bug-fix` retoma a correção. Bug numa spec
concluída não reabre a spec: a pessoa escolhe outra
spec aberta, com `specsfy bugs assign <bug> <spec>` (tool `bugs_assign`), ou
cria uma nova pelo Especificar.

Pedido para agendar, remarcar ou cancelar uma ação da spec não muda o
`spec.md`: use `specsfy schedule add <spec> --action <ação> --at <data>`
(tool `schedule_add`), `specsfy schedule update <id>` (tool
`schedule_update`) ou `specsfy schedule cancel <id>` (tool
`schedule_cancel`). A linha `Agendamento` do cabeçalho é escrita só pelo
binário.

## Classificar antes de escrever

Leia [a matriz de classificação](references/change-classification.md) quando o
pedido puder alterar comportamento, plano ou fronteira entre specs.

| Tipo de pedido | O que fazer |
| --- | --- |
| correção interna reversível sem efeito observável | não altere a spec; registre a avaliação na evidência da tarefa e retome a skill `specsfy-06-implement` no modo `implement` |
| esclarecimento editorial sem mudança de significado | preserve os gates e altere somente a redação necessária |
| mudança de comportamento, aceite, escopo, dados, segurança ou interface | reabra desde o Ato I |
| mudança somente de solução, tarefas ou estratégia de testes | reabra desde o Ato II |

Quando a mudança tocar dados guardados, atualize na mesma edição a Identidade
das Entidades e o bloco `#### Banco de dados` da seção 9, com a Ação medida
contra `specsfy database show` (tool `database_show`), e rode
`specsfy database sync` (tool `database_sync`) depois de gravar a spec. Um
campo ou índice renomeado leva `antigo → novo` no Campo ou no Índice, com a
Ação `Renomear` e o nome antigo igual ao do cache.

Quando uma mudança reabrir a definição de uma tela web, leve o ViewSpec já
vinculado para a skill `specsfy-03-specify`. Revise a rota, a checklist e os critérios
afetados e preserve o identificador enquanto a tela for a mesma. Mudança que
mexe em tela também revisa a tabela `Componentes e exemplos do Designfy` da
seção 10, com `designfy catalog search <termo>` (tool `catalog_search`).
| capacidade independente da finalidade e dos atores da fatia atual | não acrescente em silêncio; carregue a skill `specsfy-02-backlog` ou `specsfy-03-specify` conforme a maturidade do pedido |

Quando opções plausíveis mudarem materialmente o resultado, faça handoff para
`specsfy-02-backlog`, execute o ciclo adaptativo e retome esta skill ao final
do ciclo. Se a pessoa escolher `avançar`, aplique a confirmação e o registro
definidos no contrato central, reabra o Ato I quando restarem pontos
aplicáveis, não encaminhe a definição como aprovada e não reabra o mesmo ciclo
nesta retomada.

Esta skill não cria uma spec nova, não decide requisito material pela pessoa,
não altera código de produção e não implementa o pedido.

## Incorporar a mudança

### Corrigir checklists residuais

Quando o progresso apontar itens do ciclo sem tarefa, confira as linhas na
spec e localize a tarefa correspondente.

- Se o texto apenas repetir uma tarefa concluída, ofereça convertê-lo em
  anotação sem checkbox, preservando o texto e citando o ID da tarefa que o
  substituiu. Preserve status e gates somente se nenhum trabalho ou
  significado mudar. Não apague o registro automaticamente.
- Se o trecho representar trabalho necessário, reconcilie o plano pelo Ato II.
  Ao promover um rascunho para tarefa, converta o bloco de origem em anotação
  com a referência à tarefa criada.

Execute o progresso novamente para conferir as contagens e as linhas
remanescentes.

### Atualizar a fonte canônica

1. Confirme que a pessoa autorizou incorporar o pedido à spec atual. O pedido
   explícito para mudar, adicionar, remover ou corrigir já constitui essa
   autorização, então não repita a confirmação.
2. Edite somente `spec.md` e o research indexado necessário, sem criar
   `change-request.md`, `plan.md`, `tasks.md`, `research.md` ou outra fonte
   paralela.
3. Atualize todas as seções normativas afetadas e preserve IDs e decisões
   ainda válidos, sem renumerar IDs existentes. Para mudança de
   comportamento, registre razão, decisão e IDs impactados na seção 17. Para
   mudança somente de plano, registre a razão na seção de plano ou risco
   afetada, sem criar uma decisão de produto artificial.
4. Atualize as referências a especialistas quando a mudança trouxer novos
   sinais, conforme a seção Especialistas.
5. Mantenha a evidência histórica como foi produzida e marque como pendente
   toda prova posterior que dependa da versão invalidada.
6. Execute a projeção de impacto:

   ```bash
   specsfy specs change <spec> --base HEAD --mode impact
   ```

   Pelo MCP, use a tool `spec_change_analyze`. Sem o binário instalado, rode o
   script equivalente:

   ```bash
   node .agents/skills/specsfy-update-spec/scripts/analyze_change.mjs \
     specs/<estado>/<NNNN>-<slug>/spec.md --base HEAD --mode impact
   ```

   Use `--mode changelog` para listar IDs adicionados, removidos e alterados.
   A classificação usa títulos canônicos, não números de seção, e `unknown`
   reabre do Ato I por segurança. O comando é somente leitura e não substitui a
   comparação semântica com o pedido.

## Especialistas

Quando a mudança trouxer um sinal novo, use
[a tabela de sinais](references/specialists.md) para atualizar a linha
`Especialistas` do cabeçalho e a subseção `#### Especialistas` da seção 8.
Registre o modo, o sinal e as fases. Carregue a skill quando a revisão
depender dela, seguindo o protocolo da referência.

## Invalidar somente o necessário

| Alcance | Status e gates |
| --- | --- |
| Ato I | `Status: Draft`, `Definition Gate: Pending`, `Plan Gate: Pending` e `Delivery Gate: Pending` |
| somente Ato II | `Status: Defined`, preserve `Definition Gate: Passed` e retorne `Plan Gate` e `Delivery Gate` para `Pending` |
| esclarecimento editorial comprovadamente sem mudança semântica | preserve status e gates |

Um gate posterior não permanece aprovado sobre uma entrada invalidada.
Preserve tarefas e evidências ainda válidas; `specsfy-05-tasks` reconcilia os
itens afetados e suas dependências antes de novo RED.

Valide a estrutura intermediária:

```bash
specsfy gate spec <spec> --allow-draft
```

Pelo MCP, use a tool `gate_spec`. Sem o binário instalado, rode o script
equivalente:

```bash
node .agents/skills/specsfy-04-validate/scripts/validate_spec.mjs \
  specs/<estado>/<NNNN>-<slug>/spec.md --allow-draft
```

## Retomar o fluxo

- Mudança desde o Ato I: carregue a skill `specsfy-04-validate` e depois percorra
  tarefas, o modo `tests` da skill `specsfy-06-implement` e a etapa que originou a
  mudança. Se o refinamento do backlog terminou por `avançar`, não faça esse
  handoff na mesma retomada: relate as lacunas e encerre com os gates
  pendentes.
- Mudança somente do Ato II: carregue a skill `specsfy-05-tasks`, que reconcilia o
  plano, chama a skill `specsfy-06-implement` no modo `tests` e retoma a origem.
- Mudança detectada durante a implementação: retome a skill `specsfy-06-implement`
  no modo `implement` somente depois de Definition e Plan Gate voltarem a `Passed` e existir RED
  válido para o comportamento novo ou alterado.
- Mudança detectada depois de `Complete`: percorra novamente os atos
  invalidados e só restaure `Complete` com Delivery Gate e DoD comprovados.

## Relatar

Comece dizendo que o pedido foi incorporado e que o fluxo necessário será
retomado automaticamente; a complexidade do framework vem depois do resultado.
Em seguida, informe o pedido preservado, a spec alterada, a classificação, os
IDs e as seções afetados, os gates invalidados, as evidências preservadas ou
tornadas pendentes e a próxima skill carregada.
