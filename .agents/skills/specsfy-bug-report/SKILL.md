---
name: specsfy-bug-report
description: Registra e trata bug reports em cinco modos. Reportar transforma relato, log ou print num bug.md no padrão do projeto e anexa as evidências pelo binário. Triar reproduz, confere duplicidade e define severidade, tags, hipótese de causa e área suspeita. Encaminhar coloca o bug na rodada de bugs da spec aberta mais adequada com a confirmação da pessoa. Validar issues lê as issues abertas do GitHub pelo gh e liga cada bug a um bug local. Verificar pull requests lê checks e diff contra o critério de correção e registra o veredito no bug. Use quando a pessoa contar um defeito, colar um erro, mandar um print, pedir para reportar, triar ou priorizar bugs, perguntar em que spec um bug entra, ou pedir para validar issues ou verificar pull requests. Não use para corrigir o bug (use specsfy-bug-fix) nem para mudar comportamento definido de uma spec (use specsfy-update-spec).
---

# Bug reports: reportar, triar, encaminhar e ler o GitHub

Um bug report bem escrito deixa qualquer pessoa reproduzir o defeito e saber
quando ele está corrigido. Esta skill escreve o `bug.md` no padrão do projeto,
cuida da triagem, leva o bug até a rodada de bugs de uma spec e lê as
issues e os pull requests do GitHub do projeto. Todo estado
passa pelo binário: nenhuma skill edita `bug.json`.

## Preparação obrigatória

Antes de executar esta skill, carregue obrigatoriamente a skill `specsfy-setup` na
raiz do projeto. Em handoff automático, carregue-o de novo antes desta etapa.
Reutilize a raiz confirmada na conversa e não prossiga se o setup apontar uma
pendência.

## Modo de interação

Modo de interação: `perguntas`.
Antes de formular qualquer pergunta, leia e aplique o
`Contrato de perguntas numeradas` de `.specsfy/Spec.md`. Pergunte só o que
falta no relato, uma lacuna por rodada, em linguagem cotidiana: "o que você
esperava ver?", não "qual o comportamento esperado do sistema?".

## Pronto quando

- o bug existe em `specs/bugs/BUG-NNNN-<slug>/`, criado por `bugs new`, com
  as evidências anexadas por `bugs new --attach` ou `bugs attach`;
- `specsfy bugs lint <bug>` passa no estágio do modo executado (`report` ou
  `triage`);
- a triagem deixou o bug em `triaged`, `duplicate` com o original ou
  `wontfix` com o motivo;
- o encaminhamento colocou o bug na rodada de uma spec aberta, com a
  confirmação da pessoa, ou indicou o Especificar;
- a validação de issues entregou a tabela com a classificação de cada issue
  e o bug local de cada bug, e a verificação de pull requests entregou a
  tabela com checks e veredito, registrado no bug local.

## O padrão do `bug.md`

O texto segue o template resolvido nesta ordem:
`.specsfy/templates/custom/Bug.md`, `.specsfy/templates/Bug.md` e o template
embutido no binário. O exemplo preenchido fica em `.specsfy/examples/Bug.md`.
Leia [references/padrao.md](references/padrao.md) antes de escrever ou triar:
ela diz o que vai em cada seção, como escrever o título e os passos e traz a
tabela de severidade.

| Seção | Quem preenche | Flag de `bugs new` e `bugs update` |
| --- | --- | --- |
| H1 `# BUG-NNNN — <título>` | reportar | `--title` |
| Descrição | reportar | `--description` |
| Passos para reproduzir | reportar | `--steps` |
| Esperado | reportar | `--expected` |
| Obtido | reportar | `--actual` |
| Frequência | reportar | `--frequency` |
| Impacto | reportar | `--impact` |
| Ambiente | reportar | `--browser`, `--os`, `--version` e `--environment-notes` |
| Evidências | reportar | `--evidence` |
| Hipótese de causa | triar | `--cause` |
| Área suspeita | triar | `--area` |
| Critério de correção | reportar, revisto na triagem | `--fix-criterion` |
| Anexos | o binário gera | `--attach` e `bugs attach` |

Seções extras de um template customizado são preservadas pelo binário; edite
o `bug.md` à mão só nelas ou para ajustar uma redação, e rode
`specsfy bugs lint` depois.

## Modo reportar

1. Leia o que a pessoa trouxe: relato, log colado, print ou link. Separe o
   que ela declarou do que você infere.
2. Busque duplicados antes de criar: `specsfy bugs list --query "<termos>"`
   (tool `bugs_list`). Se já existe, mostre o bug e pergunte se é o mesmo;
   sendo o mesmo, acrescente o relato novo como comentário
   (`specsfy bugs comment`, tool `bugs_comment`) e encerre.
3. Monte o rascunho das seções com o que já está no relato. Pergunte só o
   que falta para reproduzir e para saber quando está corrigido, nesta
   prioridade: passos, obtido, esperado, frequência, impacto, ambiente.
   Hipótese e área ficam para a triagem.
4. Escreva o critério de correção a partir do esperado: uma frase que um
   teste consiga conferir.
5. Crie o bug com todas as seções e anexos de uma vez:

   ```bash
   specsfy bugs new --title "<título observável>" --description "<...>" \
     --steps "1. ...\n2. ..." --expected "<...>" --actual "<...>" \
     --frequency "Sempre: <detalhe>" --impact "<quem e o quanto>" \
     --browser "<navegador>" --os "<sistema>" --version "<versão>" \
     --evidence "<o que cada anexo mostra>" --fix-criterion "<...>" \
     --attach <print.png> --attach <erro.log> --tags "<área>, <tela>"
   ```

   As tags ficam na linha `Tags: agenda, fuso`, logo abaixo do H1 do
   `bug.md`, separadas por vírgula. Essa linha é a fonte: uma edição à mão
   vale, e o binário a relê a cada leitura. Bug sem tags não tem a linha.
   Use `--tag <tag>` repetido ou `--tags "a, b"` (campo `tags` na tool).

   Pelo MCP, use `bugs_new` com os mesmos campos (`attachments` com caminho
   ou com `name` e `content`). Um log colado na conversa vira anexo por
   `specsfy bugs attach <bug> --name erro.log --content "<log>"` (tool
   `bugs_attach`); cite o nome do anexo em Evidências e copie só o trecho
   que importa num bloco de código.
6. Confira com `specsfy bugs lint <bug>` (tool `bugs_lint`). Corrija o que
   reprovar com `specsfy bugs update` (tool `bugs_update`).

## Modo triar

Leia [references/triagem.md](references/triagem.md). Em resumo:

1. Leia o bug com `specsfy bugs show <bug>` (tool `bugs_show`), os anexos e
   os comentários.
2. Reproduza quando o projeto permitir: siga os passos, rode o teste ou o
   comando citado. Registre o resultado como comentário. Sem como
   reproduzir, diga isso no comentário e siga com a leitura do código.
3. Confira duplicidade com `bugs list --query` e `bugs list --tag <tag>`. Duplicado
   fecha com `specsfy bugs close <bug> --as duplicate --duplicate-of <original>`
   (tool `bugs_close`).
4. Defina a severidade pela tabela de [references/padrao.md](references/padrao.md)
   e as tags da área.
5. Escreva a hipótese de causa e a área suspeita a partir do código lido,
   com caminhos de arquivo, e revise o critério de correção.
6. Grave tudo e leve a `triaged`:

   ```bash
   specsfy bugs update <bug> --severity <nível> --tags "<área>, <tela>" \
     --cause "<hipótese>" --area "<arquivos>" --status triaged \
     --note "<resumo da triagem>"
   ```

7. Rode `specsfy bugs lint <bug> --stage triage`.
8. O que não será corrigido fecha com
   `specsfy bugs close <bug> --as wontfix --reason "<motivo>"`, só com a
   concordância da pessoa.

## Modo encaminhar

1. Liste as specs abertas com `specsfy specs list` (tool `specs_list`) e
   leia a milestone atual em `specs/milestones/` quando o projeto tiver
   milestones. Nunca proponha spec em `completed/`.
2. Sugira a spec da mesma área do bug (a área suspeita e as tags) e da
   milestone atual. Mostre o motivo da sugestão e pergunte.
3. Com a confirmação, rode `specsfy bugs assign <bug> <spec>` (tool
   `bugs_assign`). O binário cria a tarefa `RNNN` na seção `Rodada de bugs`
   e leva o bug a `assigned`.
4. Sem spec que sirva, anuncie
   `Transição automática: specsfy-bug-report → specsfy-03-specify` com o bug
   como contexto da origem. Depois de criada a spec, o bug entra nela por
   `bugs assign`.
5. A correção é da skill `specsfy-bug-fix`, chamada pela
   `specsfy-06-implement` quando a tarefa `R` chega.

## Modo validar issues

Leia [references/github.md](references/github.md). Em resumo:

1. Confira `gh auth status` e o remoto. Sem acesso, avise e siga com os bugs
   locais.
2. Liste as issues abertas com `gh issue list --json` e leia cada uma.
3. Classifique em bug, pedido, dúvida ou incompleta. Pedido segue para o
   Capturar com `Próxima ação sugerida: inbox`.
4. Procure o bug local que já cobre a issue e as issues duplicadas.
5. Bug novo vira bug local pelo modo reportar, com a tag `github` e o link
   da issue, e passa pelo modo triar.
6. Entregue a tabela issue, classificação, bug local e próximo passo.

## Modo verificar pull requests

Leia [references/github.md](references/github.md). Em resumo:

1. Liste os pull requests abertos com `gh pr list --json`.
2. Para cada um, ache o bug ou a issue que ele corrige, rode
   `gh pr checks` e leia `gh pr diff` contra o critério de correção.
3. Registre o veredito no bug local com `specsfy bugs comment`.
4. Entregue a tabela PR, bug corrigido, checks, leitura e próximo passo.

## Commands

| Ação | Command | Tool MCP |
| --- | --- | --- |
| procurar bugs | `specsfy bugs list [--query <texto>] [--status <s>] [--tag <tag>]` | `bugs_list` |
| ler um bug | `specsfy bugs show <bug>` | `bugs_show` |
| reportar | `specsfy bugs new --title <texto> ...` | `bugs_new` |
| mudar texto, severidade, tags, status | `specsfy bugs update <bug> ...` | `bugs_update` |
| anexar print ou log | `specsfy bugs attach <bug> --file <caminho>` ou `--name <n> --content <texto>` | `bugs_attach` |
| comentar | `specsfy bugs comment <bug> --text <texto>` | `bugs_comment` |
| conferir o `bug.md` | `specsfy bugs lint <bug> [--stage triage]` | `bugs_lint` |
| colocar na rodada | `specsfy bugs assign <bug> <spec>` | `bugs_assign` |
| tirar da rodada | `specsfy bugs unassign <bug>` | `bugs_unassign` |
| fechar como duplicado ou sem correção | `specsfy bugs close <bug> --as duplicate\|wontfix ...` | `bugs_close` |
| reabrir | `specsfy bugs reopen <bug> --note <texto>` | `bugs_reopen` |

Todos aceitam `--project <raiz>`. Sem o binário instalado, a conferência roda
por `node .agents/skills/specsfy-bug-report/scripts/validate_bug.mjs <bug>
--project <raiz> [--stage triage]`; os demais passos ficam de fora e a skill
avisa isso na entrega.

## Limites

- Não edite `bug.json` nem mude o status de um bug que está na rodada: ele
  segue a tarefa `R`.
- Não atribua bug a spec concluída nem sem a confirmação da pessoa.
- Não invente passo, ambiente ou impacto: o que a pessoa não sabe fica
  escrito como desconhecido.
- Não corrija código nesta skill.
- Não escreva no GitHub (comentário, label, fechamento, aprovação, merge)
  sem o pedido explícito da pessoa, uma ação por vez, nem faça checkout de
  pull request.
