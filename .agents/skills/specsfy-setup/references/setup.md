# Preparar contexto do projeto

Garanta que o projeto tem um contexto persistente correto antes de qualquer
outra skill trabalhar. O setup lê o sistema existente, cria apenas os arquivos
de contexto ausentes, atualiza somente blocos reservados e encaminha lacunas
para as skills responsáveis. Ele não cria telas, rotas, persistência nem specs.

Referência do modo `setup` da skill `specsfy-setup`. Os modos `stack`, `rules`,
`database` e `data-discovery` têm referência própria nesta pasta, e a tabela
de modos está no `SKILL.md`.

## Modo de interação

Modo de interação: `perguntas`.
Antes de formular qualquer pergunta, leia e aplique o
`Contrato de perguntas numeradas` de `.specsfy/Spec.md`.

## Escolher o caminho

| Situação | Caminho |
| --- | --- |
| A raiz já foi confirmada nesta conversa e o setup completo já rodou | Caminho curto |
| Primeira execução na conversa, contexto ausente ou pedido explícito de configuração | Caminho completo |
| O monitor retornou `PENDING` | Caminho curto com a correção indicada |

### Caminho curto

Use quando outra skill carrega o setup ou quando há handoff automático.

1. Reutilize a raiz confirmada, sem perguntar de novo.
   Nas execuções obrigatórias seguintes da mesma conversa, a confirmação
   inicial continua válida.
2. Execute o monitor:

   ```bash
   specsfy context monitor --project <raiz> --check
   ```

   Pelo MCP, use a tool `context_monitor`. Sem o binário instalado, rode o
   script equivalente:

   ```bash
   node .agents/skills/specsfy-setup/scripts/monitor_context.mjs \
     --project <raiz> --check
   ```

   Em uma cópia sem Git e sem lista informada, o monitor retorna `BASELINE`
   com diagnóstico e recuperação. Reexecute com os caminhos realmente
   alterados usando
   `specsfy context monitor --project <raiz> --check --paths <caminho1>,<caminho2>`.
   No script, use `--paths <caminho1> <caminho2>`. Use `--paths '[]'` no CLI
   ou no script quando souber que nenhum caminho mudou.

3. Em Laravel (PHP, Go ou Rust), execute também `specsfy gate database --project <raiz>`
   (seção `Proteção do banco durante o setup`).
4. Se tudo estiver atual, devolva o controle à skill chamadora. Se houver
   `PENDING`, resolva pela tabela de handoffs da seção `Monitorar e resolver
   pendências` e repita o monitor.

### Caminho completo

Siga as etapas na ordem. As leituras dentro de uma mesma etapa podem ser feitas
em paralelo; as etapas dependem do resultado da anterior.

1. **Confirmar a raiz.** Se a pessoa já informou um caminho, resolva-o para
   caminho absoluto e repita-o. Se não informou, ofereça exatamente estas
   opções numeradas e aguarde: `1. Usar o diretório atual.`,
   `2. Usar um subdiretório do Hub.` e `3. Informar outro caminho.`. Não deduza
   o destino pela raiz Git. Em um Hub, execute no subdiretório escolhido ou
   passe `--project <raiz>` e `--root <raiz>` aos scripts; contexto, specs,
   testes e código ficam dentro dessa raiz, nunca no diretório pai.
2. **Ler o projeto.** Leia em paralelo `AGENTS.md`, `CLAUDE.md` e as instruções
   locais. Depois execute
   `specsfy context inspect --project <raiz>` e leia as fontes na ordem
   retornada: instruções, manifests, configuração,
   aplicação, rotas, persistência, integrações, interface, testes e
   documentação. Pelo MCP, use a tool `context_inspect`. Sem o binário
   instalado, rode
   `node .agents/skills/specsfy-setup/scripts/inspect_project.mjs --project <raiz>`.
   Em base grande, leia por grupos e diga quais fontes foram
   lidas. Só proponha stack ou escreva algo depois de entender o sistema atual
   e registrar o que será preservado; não ter lido uma fonte não autoriza
   substituir suas convenções.
3. **Consultar referências quando couber.** Leia
   [as diretrizes publicáveis](framework-instructions.md) para
   auditar o bloco reservado nos arquivos de agentes. Quando
   `.specify/memory/constitution.md` existir, leia
   [a compatibilidade com GitHub Spec Kit](github-spec-kit.md).
4. **Diagnosticar o ambiente.** Execute `specsfy doctor --project <raiz>` e
   corrija cada requisito ausente (terminal, acesso ao projeto, `git`, `npx` e
   token do GitHub) antes de continuar. O binário não exige Node.js.
5. **Reconciliar o contexto.** Execute
   `specsfy context setup --project <raiz>`. Pelo MCP, use a tool
   `context_setup`. Sem o binário instalado, rode
   `node .agents/skills/specsfy-setup/scripts/setup_context.mjs --project <raiz>`.
   Detalhes na seção `Arquivos de contexto`.
6. **Proteger o banco.** Em Laravel (PHP, Go ou Rust), rode a conferência da seção
   `Proteção do banco durante o setup`.
7. **Inspecionar o resultado.** Abra os arquivos gerados, incluindo
   `.specsfy/USER-PROFILE.md` e `.specsfy/PACKAGES.md` quando existir, e a
   fonte de stack usada pelo script. Com `.specsfy/SPECKIT.md`, abra a
   constituição e cada fonte original listada. Antes de qualquer descoberta de
   interface, execute
   `specsfy context interface --project <raiz>` e abra as rotas, componentes e
   telas relacionados ao pedido. Pelo MCP, use a tool `context_interface`. Sem o
   binário instalado, rode
   `node .agents/skills/specsfy-setup/scripts/inspect_interface.mjs --project <raiz>`.
   A saída orienta a leitura; não substitui as fontes.
8. **Conversar sobre lacunas.** Siga as seções `Perfil de conhecimento e
   memória de respostas` e `Roteiro adaptativo do setup`. Em seguida, siga
   as seções `Tema do design system` e `Fluxo e agentes do projeto`.
9. **Instalar especialistas e diagnosticar stack.** Siga a seção `Stack e
   especialistas instalados pelo setup` e, em Laravel em PHP, registre as
   ausências conforme `Diagnóstico de stack para Laravel`.
10. **Completar stack, regras e dados.** Anuncie o handoff e carregue
    o modo `stack`, `rules` ou `database` desta skill, conforme a lacuna,
    lendo a referência do modo antes de continuar.
11. **Documentar.** Em toda execução completa do setup, carregue
    `specsfy-documentator` depois dos modos de contexto (seção `Cobertura funcional
    obrigatória no setup`).
12. **Gitflow, somente sob pedido.** Quando a pessoa pedir ou indicar
    explicitamente Gitflow (ver [references/gitflow.md](gitflow.md)),
    anuncie o handoff, carregue a skill `specsfy-specialist-git` e registre a
    convenção de branches confirmada em `RULES.md` pelo modo `rules`.
    Uma branch `develop` ou outro sinal implícito no repositório não é pedido.
13. **Fechar.** Execute o monitor novamente e resolva todo `PENDING`.
14. **Encaminhar.** Em projeto no fluxo `mockup-first` com a fase `mvp`,
    anuncie a transição automática e carregue a skill `specsfy-00-mvp`.
    Nos demais casos, devolva o controle à skill chamadora ou indique a
    próxima skill pelo estado observado.

## Fluxo e agentes do projeto

Esta seção vale quando o binário `specsfy` está instalado. Ela grava o
fluxo do projeto e os agentes por papel, sempre pelo CLI ou pelo MCP.

1. Rode `specsfy project show --project <raiz>` (tool `project_show`).
   Quando `.specsfy/project.json` já existe, preserve fluxo, fase e stack e
   siga para o passo 5.
2. Sem o arquivo e com specs em `specs/<estado>/<NNNN>-<slug>/` sem
   `spec.json`, o projeto está na v1. Leve-o para a v2 pelo migrador, no
   lugar do `specsfy project init`:

   ```bash
   specsfy migrate v2 --check --project <raiz>
   specsfy migrate v2 --yes --project <raiz>
   ```

   Pelo MCP, use a tool `migrate_v2` com `check: true` para ver o plano e
   com `yes: true` para aplicar. Mostre o plano à pessoa e pergunte, pelo
   `Contrato de perguntas numeradas`, se aplica agora no fluxo `classic`,
   no `mockup-first` (`--flow mockup-first`) ou se quer o tempo sugerido
   pelo Git (`--time-from-git`). O migrador cria `project.json`,
   `agents.json` e o `spec.json` de cada spec, importa o `CHANGELOG.md`
   e grava o MCP dos quatro agentes, sem apagar nada e sem reescrever o
   `spec.md`. Ele não instala skills: quando o plano listar skills
   ausentes, rode `specsfy update`. Depois de aplicar,
   `specsfy migrate v2 --check` sai com 0; siga para o passo 5.
3. Sem o arquivo e sem specs da v1, pergunte, pelo `Contrato de perguntas numeradas`, se o
   sistema começa do zero ou já tem código, e se a pessoa quer o fluxo
   `mockup-first` (MVP, especificação, mockup navegável, servidor e
   entrega) ou prefere seguir no fluxo `classic`. Pule a pergunta cuja
   resposta já está em `.specsfy/USER-PROFILE.md` ou na conversa.
4. Grave a resposta:

   ```bash
   specsfy project init --flow mockup-first --origin new --project <raiz>
   specsfy project init --flow mockup-first --origin existing --project <raiz>
   specsfy project init --flow classic --project <raiz>
   ```

   Pelo MCP, use a tool `project_init`. Acrescente
   `--backend laravel-php|laravel-go|laravel-rust` quando o stack
   detectado for Laravel. A pessoa que dispensa a conversa do MVP recebe
   `--mvp skipped`, e o projeto começa na fase `specification`.
5. Rode `specsfy agents show --project <raiz>` (tool `agents_show`). Sem
   `.specsfy/agents.json`, crie o arquivo com todos os papéis no agente em
   execução: `specsfy agents init --project <raiz>`. Quando a pessoa
   quiser outro agente num papel, use
   `specsfy agents set <papel> --agent <agente>` (tool `agents_set`). Os
   papéis são `orchestrator`, `specification`, `code`, `interface`,
   `documentation`, `tests` e `review`, e os agentes `claude-code`,
   `codex`, `antigravity-cli` e `opencode`.
6. Registre a resposta da origem e do fluxo em `.specsfy/USER-PROFILE.md`.
   Não edite `project.json` nem `agents.json` à mão.

## Pronto quando

- A raiz está confirmada e todos os comandos usaram essa raiz.
- `specsfy context monitor --check` não retorna `PENDING`.
- Em Laravel (PHP, Go ou Rust), `specsfy gate database` retornou `SAFE`. As ausências de
  runtime ou de composição da UI foram registradas no diagnóstico de stack.
- Os arquivos de contexto existem, nenhum arquivo existente foi substituído e
  os blocos reservados estão atualizados sem duplicação.
- Os especialistas sugeridos para a stack e aceitos pela pessoa foram
  instalados, ou a falha ou dispensa foi registrada.
- `check_design_system.mjs` retornou `PASS`, sem `RECONCILE` pendente.
- Na execução completa, `docs/` e `.specsfy/PACKAGES.md` foram reconstruídos
  pela skill `specsfy-documentator`.
- Repetir o setup com as mesmas entradas não altera nada.

## Arquivos de contexto

O `specsfy context setup` renderiza `PROJECT.md`, `STACK.md`, `RULES.md`,
`DATABASE.md`, `INTERFACE.md`, `DESIGNSYSTEM.MD` e `.specsfy/USER-PROFILE.md`
a partir de `.specsfy/templates/custom/<Nome>.md` quando existir; caso
contrário, usa os gerenciados `.specsfy/templates/Project.md`, `Stack.md`,
`Rules.md`, `Database.md`, `Interface.md`, `DESIGNSYSTEM.MD` e
`UserProfile.md`. O script não mantém modelos paralelos embutidos. Quando
detecta GitHub Spec Kit, o mesmo comando lê a constituição e todos os arquivos
regulares em `specs/` e atualiza o bloco gerenciado de `.specsfy/SPECKIT.md`.

- `PROJECT.md`, `INTERFACE.md` e `DESIGNSYSTEM.MD` ficam na raiz. O
  `DESIGNSYSTEM.MD` nasce do template, cita as skills e o catálogo do
  Designfy, e só é criado quando ainda não existe. O bloco `Tema do projeto` é preenchido pela
  conversa da seção `Tema do design system`.
- `STACK.md`, `RULES.md`, `DATABASE.md`, `PACKAGES.md`, `USER-PROFILE.md` e a
  projeção opcional `SPECKIT.md` ficam em `.specsfy/`.
- Esses documentos são contexto derivado do projeto, não spec, gate nem
  autorização de implementação.
- Nunca substitua um arquivo de contexto existente, mesmo incompleto: ele pode
  conter decisões humanas. Em `AGENTS.md`, `CLAUDE.md` e
  `.specsfy/SPECKIT.md`, atualize somente o bloco delimitado do framework.
  Nunca cabe ao setup escrever, mover, renomear ou remover arquivos em
  `.specify/` e `specs/`, porque pertencem ao Spec Kit e às specs existentes.
- Em projeto com mais de um framework, registre todas as fontes observadas, sem
  escolher um único stack em silêncio. Sem framework identificado, crie o
  modelo genérico e declare a confirmação como pendente.
- O setup inicial não cria `SEMVER`, `Dockerfile`, `compose.yaml`,
  `stack.yaml`, `deploy` nem `ansible/`. Versionamento e deploy começam só
  quando a pessoa pedir; nesse caso, anuncie o handoff para
  `specsfy-specialist-delivery`.
- Toda execução é idempotente: com as mesmas entradas, não altera arquivos já
  reconciliados, não duplica blocos e não inicia outra etapa.

## Perfil de conhecimento e memória de respostas

O setup conduz uma conversa adaptativa curta. Não aplica questionário fixo e
não pergunta novamente algo já confirmado.

Antes de qualquer pergunta, leia em paralelo:

1. `.specsfy/USER-PROFILE.md`, quando existir;
2. a conversa atual e as respostas já dadas;
3. `PROJECT.md`, `DESIGNSYSTEM.MD`, `.specsfy/STACK.md`,
   `.specsfy/RULES.md`, `.specsfy/DATABASE.md` e `.specsfy/PACKAGES.md`;
4. `AGENTS.md`, `CLAUDE.md`, `.specsfy/SPECKIT.md` e as fontes listadas por
   ele, quando existirem;
5. Inbox, backlog e specs aplicáveis, sem alterar esses arquivos.

Monte um mapa de assuntos respondidos. Uma declaração explícita da pessoa ou
uma informação inequívoca nas fontes responde ao assunto, mesmo com outras
palavras. Pergunte somente por lacuna, conflito ou informação que mudou desde
a última confirmação.

Quando o nível geral ainda não estiver no perfil nem na conversa, faça esta
primeira rodada em uma execução interativa. Em execução delegada, deixe a
preferência pessoal como `A confirmar` em `.specsfy/USER-PROFILE.md` quando
faltar confirmação. Aprove o setup se os demais critérios passarem. Registre
um nível somente quando a pessoa o confirmar.

```text
Pergunta 1. Como você prefere receber as orientações deste setup?
1. Iniciante: explique os termos técnicos e o efeito de cada escolha antes de prosseguir.
2. Intermediário: conheço os fundamentos e prefiro explicações curtas junto das escolhas.
3. Experiente: posso responder com detalhes de stack, arquitetura, comandos e integrações.
4. Escrever outra resposta
5. Gere outras opções
6. Avançar
```

Normalize a resposta para `iniciante`, `intermediário` ou `experiente` e grave
em `.specsfy/USER-PROFILE.md` com fonte e data. Com nível já confirmado, use-o
sem perguntar. Se conversa e perfil divergirem, faça uma única pergunta para
resolver o conflito e registre a atualização.

| Nível | Como perguntar |
| --- | --- |
| `iniciante` | explique o termo técnico na própria pergunta, diga por que a resposta é necessária e o efeito prático de cada opção |
| `intermediário` | use o nome técnico e acrescente explicação curta só quando a escolha puder confundir |
| `experiente` | pergunte direto por versões, fronteiras de framework, autenticação, persistência, testes, observabilidade, deploy e contratos de integração ainda abertos |

O nível ajusta a linguagem e não autoriza presumir respostas. Se a pessoa
mostrar experiência diferente em uma área, adapte só aquela área. Depois de
cada resposta, registre área, assunto, resposta, fonte, data e alcance no
perfil, retire o assunto do mapa de lacunas e só então escolha a próxima
pergunta, dentro do limite de oito perguntas por área.

## Tema do design system

O Designfy é o conhecimento de design; o Specsfy conduz o processo. O
`DESIGNSYSTEM.MD` guarda só o tema do projeto, os componentes e exemplos
adotados e as regras do produto, e cita as skills e o catálogo do Designfy em
vez de repeti-los.

0. **Designfy no projeto.** Confira se as skills `designfy*` estão em
   `.agents/skills/` (ou `.claude/skills/`) e se o binário responde
   (`designfy doctor`, tool `doctor` do MCP `designfy`). Sem as skills,
   explique para que servem (recomendar componentes e exemplos, derivar o
   tema, revisar telas), peça autorização e só então rode
   `npx skills add promovaweb/designfy -a claude-code -a codex -a antigravity-cli -a opencode`.
   Sem o aceite, siga com o `DESIGNSYSTEM.MD` e registre em
   `.specsfy/USER-PROFILE.md` que o Designfy ficou de fora e o que as skills
   deixam de fazer.
1. **Conferir.** Rode o validador (o binário ainda não tem command para ele):

   ```bash
   node .agents/skills/specsfy-setup/scripts/check_design_system.mjs --project <raiz>
   ```

   `PASS` sem `RECONCILE` encerra esta seção.
2. **Ler antes de perguntar.** Procure cor, fonte, raio e modo no arquivo de
   tokens (`components.json`, CSS com `:root` e `.dark`, `tailwind.config.*`),
   no logo e no `INTERFACE.md`. Valor encontrado no código entra com a origem
   `código` e não vira pergunta.
3. **Perguntar o que falta**, pelo `Contrato de perguntas numeradas`, em
   linguagem cotidiana e sem jargão: nada de `oklch`, harmonia, token ou
   densidade na pergunta. As perguntas de cada campo estão na tabela `Como
   cada campo é preenchido` do próprio `DESIGNSYSTEM.MD`. Na cor, ofereça três
   caminhos da tabela de cores base do Designfy para o tipo de produto, com a
   recomendada primeiro, e aceite a cor da marca em hex. No máximo oito
   perguntas; o que ficar sem resposta recebe o default do Designfy com a
   origem `default`.
4. **Derivar.** Harmonia, primária nos dois modos, neutros, estados e mono
   saem da cor base pela roda de cores do Designfy, com a skill
   `designfy-design-system`: `designfy palette generate` (tool
   `palette_generate`) e `designfy theme check` (tool `theme_check`). Sem o
   Designfy, escolha valores próximos da cor base e registre `contraste a
   medir` na origem.
5. **Gravar** só as linhas do bloco `Tema do projeto`, com valor e origem, e
   a data em `Classificação`. Nada fora do bloco muda nesta etapa.
6. **Reconciliar.** Com `RECONCILE` (base anterior à do template gerenciado
   ou seção do template ausente), acrescente ao arquivo do projeto as seções
   que faltam, na ordem do template, mostre à pessoa o que mudou e, com o
   aceite dela, atualize as seções do framework. `Tema do projeto`,
   `Componentes e exemplos adotados`, `Exceções da entrega` e `Histórico`
   nunca são substituídos; acrescente uma linha ao `Histórico` e atualize
   `Base do Specsfy`. Quando o Designfy mudar de versão, confira com
   `designfy catalog show <id>` (tool `catalog_show`) se os itens adotados
   ainda existem, troque os caminhos que mudaram e atualize `Designfy de
   referência`.
7. **Fechar** com o validador em `PASS`.

O exemplo preenchido fica em `.specsfy/examples/DESIGNSYSTEM.MD`.

## Roteiro adaptativo do setup

Depois de confirmar a raiz e ler o projeto, escolha o primeiro assunto
necessário ainda sem resposta confirmada:

1. objetivo do produto e resultado principal;
2. pessoas usuárias, equipes e papéis;
3. acesso, autenticação e permissões;
4. dados principais, relações e tempo de retenção;
5. telas, navegação e estados da interface;
6. testes, observabilidade e deploy;
7. integrações externas e serviços dependentes.

Se a fonte já responde com clareza, registre a origem no perfil e passe ao
próximo. Se duas fontes divergem, pergunte só pela diferença. Com todos os
assuntos aplicáveis confirmados, avise que o setup segue para a reconciliação
dos arquivos, sem criar perguntas artificiais.

## Cobertura funcional obrigatória no setup

Durante a leitura do produto, relacione cada entidade de negócio às ações que a
pessoa precisa executar. Quando a jornada exigir administrar registros,
confirme a cobertura de criar, consultar, editar e apagar. Não force CRUD para
dados somente de leitura, históricos imutáveis, eventos ou informações mantidas
por integração. Se as fontes não mostrarem quais ações são necessárias,
confirme com a pessoa em uma rodada do contrato numerado antes de registrar.

Para cada tela de uso recorrente, identifique como a pessoa chega até ela pelos
menus do sistema e registre o item, o destino, a permissão e o comportamento
responsivo em `INTERFACE.md`. Rota técnica, callback ou etapa acessada só por
redirecionamento pode ficar fora do menu quando a jornada comprovar o acesso.
Se não estiver claro se a tela recebe link ou em qual menu aparece, confirme
com a pessoa em uma única rodada.

O setup registra essas necessidades no contexto e encaminha mudança de
comportamento para backlog e spec. A implementação posterior cobre o CRUD e os
links confirmados, com tarefas e testes próprios.

Em toda execução completa do setup, carregue a skill `specsfy-documentator` depois de
reconciliar contextos e especialistas. Reconstrua a documentação técnica de
todo o sistema existente em `docs/` e `.specsfy/PACKAGES.md`, mesmo sem mudança
recente em aplicação, persistência ou dependências. Preserve texto humano fora
dos blocos gerenciados e resolva qualquer `PENDING` antes de encerrar. Quando
aplicação, persistência ou dependências mudarem durante outra etapa, o
documentador roda de novo ao fim da implementação.

## Proteção do banco durante o setup

Quando o projeto tiver `artisan`, execute:

```bash
specsfy gate database --project <raiz>
```

Pelo MCP, use a tool `gate_database`. Sem o binário instalado, rode o script
equivalente:

```bash
node .agents/skills/specsfy-setup/scripts/check_database_safety.mjs \
  --project <raiz>
```

Esta regra é inegociável, porque um teste no banco errado apaga dados reais:

- Exija `.env.testing` com `APP_ENV=testing` e destino de banco declarado de
  forma explícita, diferente do banco de desenvolvimento indicado no `.env`.
  Valor ausente faria o Laravel herdar a configuração de desenvolvimento e não
  é aceito. O script não mostra credenciais nem valores de conexão.
- `PENDING` impede qualquer teste focal, suíte ou regressão. Corrija o
  ambiente, repita a conferência e continue só após `SAFE`. Nenhum teste roda
  no banco de desenvolvimento, nem para diagnóstico.
- `IGNORED` indica comando ou configuração capaz de apagar estruturas ou
  registros, como `migrate:fresh`. Ignore o comando e não ofereça opção para
  forçar sua execução.

## Monitorar e resolver pendências

Execute `specsfy context monitor --project <raiz> --check` no início e no fim de
cada mudança. Não contorne um `PENDING`: atualize o documento indicado e rode o
monitor de novo.

Um `BASELINE` registra que nenhum diff foi verificado. Para comprovar o
contexto antes de concluir, compare a cópia com sua origem e informe os
caminhos alterados, ou volte a executar em uma cópia com Git. A saída JSON
mantém `changed_paths` e `pending` como listas e informa `source`,
`diagnostic` e `recovery`. `--check` bloqueia pendências detectadas.

| Pendência | Responsável |
| --- | --- |
| stack | modo `stack` ([stack.md](stack.md)) |
| regras confirmadas | modo `rules` ([rules.md](rules.md)) |
| persistência | modo `database` ([database.md](database.md)) |
| `PACKAGES.md` ausente ou desatualizado, `docs/` desatualizado | `specsfy-documentator` |

Para mudança de aplicação sem impacto material na história ou finalidade,
registre essa avaliação nas fontes da tarefa e repita com
`--acknowledge-project-no-change`. Para regras, use
`--acknowledge-rules-no-change` com a mesma disciplina. O reconhecimento serve
para registrar uma avaliação, não para ocultar mudança documental real.

## Custo de contexto de uma spec

Para estimar quanto contexto uma spec consome, rode:

```bash
specsfy context usage <spec> --json
```

Pelo MCP, use a tool `context_usage`. Sem o binário instalado, rode o script
equivalente:

```bash
node .agents/skills/specsfy-setup/scripts/analyze_context.mjs \
  specs/<estado>/<NNNN>-<slug>/spec.md --json
```

Sem `--usage-json`, o custo sai rotulado `estimated` e descreve a
heurística. Só métricas fornecidas explicitamente são `measured`; não
apresente estimativa como uso real.

## Stack e especialistas instalados pelo setup

Depois de ler a stack:

1. Execute `specsfy skills detect --project <raiz>`.
2. Mostre a tabela de correspondência com os especialistas detectados e os do
   núcleo aplicáveis à stack observada (por exemplo, `ui-components` apenas
   quando houver interface React/Tailwind). Sugira a instalação e instale
   somente com o aceite da pessoa, sem especialistas genéricos extras:

   ```bash
   npx skills add https://github.com/promovaweb/specsfy \
     --skill <especialista-detectado> --agent claude-code --agent codex --agent antigravity-cli --agent opencode --copy -y --full-depth
   ```

3. Carregue os especialistas instalados necessários à etapa atual.
4. Se o comando falhar, informe nome, saída e a continuação possível. Não
   substitua a instalação por cópia manual. Especialistas instalados
   manualmente continuam válidos: não os remova nem reinstale sem necessidade.

| Stack observada | Especialista instalado |
| --- | --- |
| Laravel em PHP, inclusive pacote recebido por URL GitHub | `specsfy-specialist-laravel` |
| Laravel for Go (`go.laravel.com` no `go.mod`) | `specsfy-specialist-laravel-go` |
| Laravel for Rust (`laravel-rust` no `Cargo.toml`) | `specsfy-specialist-laravel-rust` |
| Supabase | `specsfy-specialist-supabase` |
| PostgreSQL | `specsfy-specialist-postgres` |
| Redis | `specsfy-specialist-redis` |
| React | `specsfy-specialist-react` e `specsfy-specialist-ui-components` |
| Next.js | `specsfy-specialist-nextjs` |
| TypeScript | `specsfy-specialist-typescript` |
| Tailwind CSS | `specsfy-specialist-tailwind-css` |
| shadcn/ui ou ReUI | `specsfy-specialist-ui-components` |
| Docker, Compose ou Swarm | `specsfy-specialist-docker` |
| Release ou deploy completo | `specsfy-specialist-delivery` |
| Ansible | `specsfy-specialist-server` |
| OpenAPI | `specsfy-specialist-architecture` |
| OpenTelemetry ou Prometheus | `specsfy-specialist-observability` |
| CI/CD | `specsfy-specialist-delivery` |

| Núcleo sugerido conforme a stack (com aceite da pessoa) | Finalidade |
| --- | --- |
| `specsfy-specialist-modeling` | dados, entidades, linguagem, regras e limites de domínio |
| `specsfy-specialist-architecture` | módulos, dependências e estrutura técnica |
| `specsfy-specialist-ui-components` | base ReUI, primitives, tema e registry para React/Tailwind |

### Diagnóstico de stack para Laravel

Este diagnóstico vale para Laravel em PHP. Em Laravel for Go e Laravel for
Rust não há Octane nem Composer: registre em `.specsfy/STACK.md` a versão de
`go.laravel.com` ou de `laravel-rust`, as features do crate em Rust e o
banco indicado por `DATABASE_URL`, sem pendência de runtime.

Para toda aplicação Laravel em PHP, Laravel Octane com Open Swoole é obrigatório.
Confira `laravel/octane` em `composer.json` e `composer.lock`, a extensão
`openswoole` na imagem e `--server=swoole` no runtime.

Em Laravel com React, inclusive Laravel for Go e Laravel for Rust com
Inertia, shadcn/ui e ReUI são obrigatórios. Confira a base
shadcn/ui e as composições ReUI usadas no projeto. Depois da instalação,
registre em `INTERFACE.md` os componentes próprios, primitives shadcn/ui e
composições ReUI com arquivos e consumidores reais.

Registre itens ausentes ou sem comprovação em `### Pendências de stack` em
`.specsfy/STACK.md`, fora do bloco gerenciado. Inclua o item, a fonte
inspecionada e o que falta instalar, configurar ou verificar. O setup pode ser
aprovado com essas pendências quando satisfizer os demais critérios.

Encaminhe cada correção ao planejamento. Registre a tarefa de instalação ou
configuração na seção 14 da spec aplicável e faça o deploy depender dela.
Para liberar a pré-condição do deploy, confirme a evidência de runtime e,
quando aplicável, a composição shadcn/ui com ReUI.
