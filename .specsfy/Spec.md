# Contrato central do framework Specsfy

Este arquivo contém as regras gerais carregadas por `AGENTS.md` e `CLAUDE.md`
nos projetos consumidores. Ele não é uma especificação de feature e não
substitui `specs/<estado>/<NNNN>-<slug>/spec.md`.

## Estrutura canônica

```text
specs/
├── inbox/
│   ├── processed/
│   │   └── <AAAA-MM-DD-HHMMSS>-<slug>.md
│   └── <AAAA-MM-DD-HHMMSS>-<slug>.md
├── backlog/
│   └── <NNNN>-<slug>.md
├── draft/
├── defined/
├── planned/
├── in-progress/
├── review/
└── completed/
    └── <NNNN>-<slug>/
        ├── spec.md
        └── research/
```

- `specs/inbox/` preserva inputs imediatamente, sem perguntas nem promoção. É
  a fila ativa: só contém capturas que ainda precisam de tratamento.
- `specs/inbox/processed/` guarda capturas cujo pedido está integralmente
  coberto por specs com `Definition Gate: Passed`. A captura chega ali pelo
  comando `specsfy inbox process`, com o texto original intacto, `Status`
  `Processada`, as specs derivadas registradas e os vínculos atualizados. A
  consulta da fila ativa ignora essa pasta; a busca por histórico e duplicatas
  a inclui. Nada é apagado.
- `specs/backlog/` organiza ideias escolhidas para refinamento.
- `specs/<estado>/<NNNN>-<slug>/spec.md` é a única fonte normativa de uma
  fatia. Ela existe em uma única pasta de estado.
- `research/` armazena apenas evidência consultada e indexada pela spec.
- O cabeçalho de `spec.md` é uma tabela Markdown de duas colunas, `Campo` e
  `Valor`; cada metadado ocupa uma linha da tabela.
- Não criar `plan.md`, `tasks.md`, `research.md`, `data-model.md` ou uma fonte
  normativa paralela.

## Estado, Effort e transição

O ciclo físico e o campo `Status` seguem a mesma ordem:

```text
draft → defined → planned → in-progress → review → completed
Draft → Defined → Planned → Implementing → Reviewing → Complete
```

Use `specsfy specs transition <id> <pasta>` para transições adjacentes. O comando
move todo o pacote e atualiza `Status`. Use `specsfy specs migrate` uma única vez
para mover o layout anterior `specs/specs/` para as pastas atuais.

Toda spec tem `Effort` de 1 a 10, `Effort updated at` e `Effort rationale` no
metadado. A pontuação estima a capacidade de raciocínio e execução necessária,
não prazo: 1–2 usa perfil `light`, 3–6 `standard`, 7–8 `high` e 9–10
`maximum`. Atualize-a com `specsfy specs effort <id> <1-10> --reason "<motivo>"`
sempre que a descoberta, o plano ou a execução trouxer informação material.

`ClickUp Task` pode vincular a spec a uma tarefa externa. Quando houver skills
`clickupfy-*` instaladas, a skill responsável delega a sincronização da pasta e
do Effort. O estado local continua canônico quando a integração estiver ausente
ou pendente.

O status remoto segue o trabalho real do agente, não a pasta da spec. Tarefa
que nenhum agente começou fica no status de próxima etapa da lista
(`proxima etapa` no ClickUp da Promovaweb, `To Do` em listas padrão, ou o
mapeamento configurado pelo projeto). `em andamento` (`In Progress`) vale só
enquanto um agente executa a tarefa; ao parar sem concluir, a tarefa volta
para próxima etapa com comentário do ponto onde parou. Na entrega, use
`revisar` (`In Review`). `pronto` e `concluido` exigem ordem humana.

## Contexto persistente do projeto

- `PROJECT.md`, na raiz, mantém a história, a finalidade, as capacidades e os
  limites gerais do projeto.
- `.specsfy/STACK.md` mantém tecnologias estruturais e suas evidências.
- `.specsfy/RULES.md` mantém regras explícitas confirmadas pela pessoa
  responsável.
- `.specsfy/DATABASE.md` mantém o quadro tabular completo de persistência.
- `INTERFACE.md`, na raiz, é o mapa canônico do design system: stack de
  interface, tokens, primitives shadcn/ui, composições ReUI, arquivos-fonte,
  componentes reutilizáveis e telas que os consomem.
- `DESIGNSYSTEM.MD`, na raiz, mantém os defaults macro de interface, padrões
  comuns de CRUD e dashboard, estados e exceções com alcance.
- `.specsfy/PACKAGES.md` mantém o inventário npm e Composer derivado dos
  manifests, lockfiles e metadados locais, com uma finalidade curta por pacote.
- `.specsfy/USER-PROFILE.md` mantém o nível de conhecimento confirmado, as
  respostas já dadas durante o setup e as fontes dessas respostas. O setup lê
  esse arquivo antes de perguntar e não repete assuntos já confirmados.
- `.specsfy/SPECKIT.md` aparece quando o projeto possui
  `.specify/memory/constitution.md`. Essa projeção lista a constituição e todos
  os arquivos regulares encontrados em `specs/`, sem alterar as fontes do
  GitHub Spec Kit.
- Antes de iniciar qualquer skill do framework, executar obrigatoriamente
  `specsfy-setup` para verificar e reconciliar os contextos iniciais e
  os blocos reservados em `AGENTS.md` e `CLAUDE.md`. A única exceção é a própria
  `specsfy-setup`, que não se chama recursivamente. Em uma transição
  automática,
  executar novamente o setup com a mesma raiz já confirmada antes de carregar a
  skill de destino. Em projetos com GitHub Spec Kit, a mesma execução atualiza
  apenas o bloco gerenciado de `SPECKIT.md` e exige a leitura dos arquivos
  originais.
  Executar a skill `specsfy-documentator` quando `PACKAGES.md` estiver ausente ou
  desatualizado.
- Executar a skill `specsfy-setup` no modo `stack` após mudanças estruturais de
  tecnologia, no modo `rules` para regras confirmadas e no modo `database`
  sempre que banco, schema, tabela, campo, relação ou migration mudar.
- Toda tarefa que cria ou altera a estrutura do banco inclui uma tarefa
  `[MIGRATION]` com arquivo
  versionado. A implementação aplica a migration no banco de teste e registra
  uma consulta de estado antes de concluir a tarefa ou o Delivery Gate.
- Executar `specsfy context monitor --project . --check` no início, após
  cada tarefa de implementação e antes do Delivery Gate. Pelo MCP, usar
  `context_monitor`. Sem o binário, executar
  `.agents/skills/specsfy-setup/scripts/monitor_context.mjs --project . --check`
  com Node. Fora do Git, `BASELINE` indica que não houve comparação.
  Reexecutar com os caminhos realmente alterados em `--paths` (separados
  por vírgulas no CLI, por espaços no script). Usar `--paths '[]'` somente
  quando a lista vazia for conhecida. Antes de fechar a verificação de
  contexto, obter `CURRENT` com Git ou com a lista conhecida.
- Executar a skill `specsfy-documentator` depois de cada tarefa de implementação e
  sempre que o usuário pedir uma reconstrução técnica. A skill lê todo o
  projeto e mantém a projeção completa em `docs/` e `.specsfy/PACKAGES.md`,
  sem depender de uma spec.
- Não concluir uma tarefa enquanto o monitor exigir `STACK.md` ou `DATABASE.md`.
  Toda mudança de aplicação revisa `PROJECT.md`; quando não houver impacto
  material, registrar a justificativa na evidência da tarefa antes do
  reconhecimento explícito.
- Preservar conteúdo humano existente. Os blocos delimitados por
  `specsfy:*:start` e `specsfy:*:end` pertencem ao framework; conteúdo fora
  deles pertence ao projeto.

## Fluxo

<!-- markdownlint-disable MD013 -->
```text
input → inbox → backlog → spec → validate → tasks → implement (tests → implement) → documentator → progress
                                      ↑ update-spec ← mudança tardia
```
<!-- markdownlint-enable MD013 -->

1. Use `specsfy-01-inbox` para preservar e pré-processar o texto em
   `specs/inbox/`, sem fazer perguntas.
2. Use `specsfy-02-backlog` para buscar material relacionado, registrar o item
   e aprofundar decisões por perguntas adaptativas. Quando a origem for um
   `MVP.md`, o refinamento lê a milestone, o backlog e as evidências importadas,
   registra automaticamente as respostas já declaradas e pergunta somente por
   lacuna, ambiguidade ou contradição aplicável.
3. Use `specsfy-03-specify` para criar e consolidar a spec normativa inicial.
4. Use `specsfy-04-validate` para comprovar a definição. Com o Definition
   Gate aprovado, ela também retira da fila ativa as capturas de
   `specs/inbox/` integralmente cobertas pela spec.
5. Use `specsfy-05-tasks` para planejar e `specsfy-06-implement` no modo
   `tests` para derivar testes TDD do BDD de referência e observar RED válido.
6. Use `specsfy-06-implement` no modo `implement` para entregar em
   RED → GREEN → REFACTOR.
7. Use `specsfy-update-spec` quando a pessoa quiser adicionar, remover,
   corrigir ou mudar algo depois de a spec já ter sido definida. A skill
   incorpora o pedido na fonte normativa e reabre somente os atos afetados.
8. Use `specsfy-documentator` para reconstruir `docs/` e
   `.specsfy/PACKAGES.md` a partir do sistema existente após cada implementação
   ou por acionamento livre.
9. Use o command `specsfy progress` ou a tool MCP `project_status` somente
   para projetar o estado existente.
10. Use `specsfy-interviewer` para conversar com a spec nas fases `draft`,
    `defined`, `planned`, `in-progress` e `review`, antes da próxima skill.
11. Use `specsfy-milestones` no modo `mvp` para definir o MVP por estados
   demonstráveis e no modo `roadmap` para evolução após o MVP aceito. Use
   o modo `sync` para manter relações e a projeção `specs.md` sem
   substituir conteúdo humano.
12. Use `specsfy-setup` no modo `data-discovery` quando uma Inbox, backlog,
    descoberta de MVP ou spec indicar informações que o produto precisa
    guardar. A conversa usa
    linguagem cotidiana e registra respostas confirmadas em
    `.specsfy/DATABASE.md`.
13. No fluxo `mockup-first`, use `specsfy-00-mvp` para abrir o projeto
    com o MVP, `specsfy-mockup-review` para tratar sugestões e comentários
    e registrar a aprovação do mockup, e `specsfy-changelog` para manter o
    `CHANGELOG.md` e as versões. A `specsfy-06-implement` chama a
    `specsfy-changelog` no fim de cada entrega no `mockup-first` e, no
    `classic`, só quando o projeto já tem `.specsfy/changelog.json`.

## Programa v2: fluxo, tempo, status e agentes

O fluxo do projeto fica em `.specsfy/project.json`. Consulte-o com
`specsfy project show --project <raiz>` (tool `project_show`). Sem esse
arquivo, o projeto segue o fluxo `classic`, igual ao da v1: nenhuma etapa
nova é cobrada e nenhum gate novo reprova.

No fluxo `mockup-first`, as fases andam nesta ordem e cada uma tem suas
skills:

<!-- markdownlint-disable MD013 -->
| Fase | O que acontece | Skills |
| --- | --- | --- |
| `mvp` | conversa ou leitura do código, `MVP.md`, mapas e importação da `M01` | `specsfy-00-mvp` |
| `specification` | backlog, spec com interface e servidor separados, validação | `specsfy-02-backlog`, `specsfy-03-specify`, `specsfy-04-validate` |
| `mockup` | tarefas de interface, mockup com dados falsos, Storybook, sugestões e aprovação | `specsfy-05-tasks`, `specsfy-06-implement` no modo `mockup`, `specsfy-mockup-review` |
| `backend` | servidor construído pelo contrato do mockup aprovado | `specsfy-05-tasks`, `specsfy-06-implement` no modo `servidor` |
| `delivered` | entrega, changelog e versões | `specsfy-changelog` |
<!-- markdownlint-enable MD013 -->

A fase muda só por `specsfy project phase <fase>` (tool `project_phase`),
que confere as condições. `--force --reason "<motivo>"` só entra a pedido
da pessoa.

### Registro de trabalho

Toda skill que executa trabalho numa spec segue estes passos, nos dois
fluxos. No `classic`, eles são o único acréscimo à v1.

1. **Quem executa.** Antes de executar uma tarefa, rode
   `specsfy agents resolve <spec> <tarefa>` (tool `agents_resolve`). Quando
   o papel aponta outro agente e o ambiente permite lançá-lo, entregue a
   tarefa pelo comando de lançamento informado. Sem como lançar, execute e
   registre o desvio na nota da entrada de tempo.
2. **Abrir.** `specsfy tasks status <spec> <tarefa> in_progress` (tool
   `tasks_status`). Com `time.autoTrack`, ligado por padrão, a entrada de
   tempo abre junto. Sem ele, abra com `specsfy time start <spec> <tarefa>`
   (tool `time_start`). Trabalho de etapa sem tarefa usa
   `specsfy time start <spec> --stage <etapa>`, com a etapa entre
   `specify`, `validate`, `tasks`, `implement`, `review` e `delivery`.
   Trabalho fora de spec usa `--scope mvp|setup|mockup|project`.
3. **Fechar.** `specsfy tasks status <spec> <tarefa> done` fecha a tarefa e
   a entrada. Etapa e escopo fecham com `specsfy time stop` e o mesmo alvo
   (tool `time_stop`).
4. **Parar sem terminar.** Grave onde parou na flag, com até 160
   caracteres: `specsfy tasks status <spec> <tarefa> error --flag "<o que
   impediu>"` quando houver impedimento, ou
   `specsfy tasks flag <spec> <tarefa> --text "<onde parou>"` (tool
   `tasks_flag`) quando a tarefa só ficou pela metade.

A linha da tarefa aceita quatro marcadores: `[ ]` aberta, `[~]` em
desenvolvimento, `[x]` fechada e `[!]` com erro. As tarefas de revisão
`R001`, `R002`... ficam na seção `Comentários e revisão` (`19.` no template,
`15.` em specs antigas), nascem de um
comentário da spec ou de uma sugestão do mockup e seguem o estado da origem.

Nenhuma skill edita `project.json`, `agents.json`, `spec.json`,
`time.json`, `feedback.json`, `changelog.json` ou outro JSON de
`.specsfy/` à mão: tudo passa pelo CLI ou pelo MCP. Quando o binário não
estiver instalado, os passos acima ficam de fora e a skill avisa isso na
entrega.

## Contrato de runtime Laravel

Este contrato vale para Laravel em PHP, reconhecido por `artisan` e
`laravel/framework`. Laravel for Go (`go.laravel.com` no `go.mod`) e Laravel
for Rust (`laravel-rust` no `Cargo.toml`) compilam a aplicação num binário e
seguem o parágrafo final desta seção.

Toda aplicação Laravel em PHP usa Laravel Octane como servidor de aplicação. O pacote
`laravel/octane` é obrigatório com Open Swoole. O Octane usa o identificador
`swoole` para esse servidor. Código executado por workers persistentes não pode
manter
estado de uma requisição para a seguinte. Build, healthcheck, reload e deploy
devem exercitar o processo Octane que atende o tráfego real. No setup, registre
ausência de runtime ou de um dos seus componentes como pendência de stack.
O setup pode fechar com a pendência registrada. Planeje a instalação e
configuração como pré-condição do deploy.

Em Laravel for Go e Laravel for Rust, o runtime é o binário compilado
(`go build` ou `cargo build --release`), sem Octane nem Composer. Build,
healthcheck e deploy exercitam esse binário e os três processos que ele
atende: o servidor HTTP, o worker `queue:work` e o agendador `schedule:run`.
A versão do framework vem do `go.mod` ou do `Cargo.lock`, e a API vem da
documentação que o módulo instalado carrega. Use
`specsfy-specialist-laravel-go` ou `specsfy-specialist-laravel-rust`.

## Contrato de experiência de interface

Quando a entrega criar ou mudar uma interface usada por pessoas, a descoberta
não pode tratar a tela como detalhe de implementação. Antes de aprovar a
definição, a conversa deve esclarecer, somente nas lacunas reais:

1. quais telas existem e qual tarefa principal cada uma permite concluir;
2. como a informação entra, é consultada, muda e leva à próxima tela;
3. quais menus, itens, destinos, permissões e comportamentos responsivos
   orientam a navegação principal;
4. quais campos, agrupamentos, ajuda, validações, ações e recuperação de erro
   compõem cada formulário;
5. onde a ação acontece: página, painel lateral, modal, área expandida ou
   outra composição proposta pela pessoa;
6. como conteúdo, ações e dados se distribuem na tela em desktop e mobile;
7. como aparecem loading, vazio, erro, sucesso, permissão insuficiente e
   acessibilidade por teclado.

Para uma tela web criada ou alterada, leia o guia `VIEWSPEC.md` com
as skills `designfy` e `designfy-viewspec` e vincule o ViewSpec da tela à seção 10.
O `spec.md` mantém o comportamento e o aceite. O ViewSpec detalha as
decisões visuais que as tarefas de interface executarão depois do Plan Gate.
Na entrega, registre a revisão visual junto da evidência dos testes.

### Contrato CRUD

No `Contrato CRUD` da seção 10, declare em `Operações` os itens incluídos
entre `listar, consultar, criar, editar, apagar`. Specs anteriores sem a linha
seguem o contrato completo. Use um único `PageHeader` reutilizável nas telas
incluídas, com variações por props ou configuração.

- Ao listar, use um `DataGrid` que ocupe toda a largura e mostre a coluna `ID`.
- Ao consultar, descreva o acesso ao detalhe. Se também houver listagem, a
  linha inteira funciona como link por mouse e teclado.
- Ao criar ou editar, descreva o formulário e como abrir a ação de cada operação.
- Ao apagar, use uma ação independente que respeite a permissão e confirme a
  consequência antes de executar.
- Reserve os IDs das tarefas de interface no Definition Gate. No planejamento,
  resolva esses IDs nas tarefas `[CODE]` da seção 14.
- Componentes recorrentes de cabeçalho, tabela, linha, ações, formulário,
  estados e feedback são registrados em `INTERFACE.md` e reaproveitados antes
  de uma nova implementação.

### Revisão visual durante o desenvolvimento

A revisão visual é obrigatória em toda tarefa de desenvolvimento que possa
alterar uma interface, mesmo sem pedido da pessoa. O item `VISUAL` da tarefa
fica entre `VERIFY` e `EVIDENCE` para impedir o registro da entrega sem a
conferência.

Leia `DESIGNSYSTEM.MD`, `INTERFACE.md` e os componentes afetados. Compare a
interface renderizada ou inspecionada nos viewports e estados relevantes com o
sistema do projeto. A conferência precisa cobrir bordas, espaçamentos, margens,
padding e tipografia, incluindo família, peso, tamanho, altura de linha e
quebra de texto. Confira também alinhamento, overflow, foco, conteúdo curto e
conteúdo longo.

Registre na tarefa o método usado, o viewport, os estados percorridos, os
ajustes aplicados e o resultado. Quando a tarefa não tiver superfície visual,
marque o item `VISUAL` com `Não aplicável` e o motivo concreto. Essa análise
ocorre durante a implementação e novamente no fechamento do Delivery Gate;
pedido do usuário não é condição para acioná-la.

Antes da primeira pergunta dessa área, leia `.specsfy/STACK.md`,
`.specsfy/PACKAGES.md` quando existir, manifests, configurações e telas já
publicadas. Execute
`node .agents/skills/specsfy-setup/scripts/inspect_interface.mjs --project <raiz>`
e use a saída para localizar as fontes relevantes. Quando houver sistema atual,
percorra os fluxos e telas afetados,
incluindo navegação, conteúdo, componentes, permissões, estados e limites já
visíveis. Analise antes de sugerir ou escrever: descreva o que cada tela atual
permite fazer, o que precisa ser preservado e o que a entrega vai mudar.
Registre a camada de interface observada, incluindo framework,
roteamento, componentes, estilos, formulários e testes quando essas fontes
existirem. Proponha caminhos que respeitem e sigam a stack, o sistema atual e
os padrões locais; não introduza React, Tailwind, shadcn/ui ou outra biblioteca
por suposição. Quando as fontes não definirem uma escolha, informe a lacuna e
pergunte à pessoa antes de sugerir uma base nova.

Use o `Contrato de perguntas numeradas`: uma pergunta por rodada, opções
textuais, `Escrever outra resposta`, `Gere outras opções` e `Avançar`. Faça no
máximo oito perguntas na área `Interface`; material já presente no pedido,
MVP, backlog ou produto existente não deve ser perguntado outra vez.

Registre a resposta textual, não apenas o número da opção. A spec declara no
cabeçalho se há interface para pessoas. Quando houver, a seção 10 precisa
conter telas, fluxo de informação, menus e navegação principal, formulários e
ações, composição, estados e acessibilidade. Uma entrega com interface inclui
suas telas e formulários: não se resume a rota, serviço ou persistência.

Em projeto React, toda interface deve ser composta por componentes React.
shadcn/ui fornece as primitives e ReUI fornece as composições gratuitas; para
Laravel com React, a dupla é obrigatória. No setup, registre ausência de
shadcn/ui ou ReUI como pendência de stack e planeje a instalação como
pré-condição do deploy. A página ou rota limita-se a obter dados e compor
componentes de domínio. Formulários, tabelas, filtros, ações em
lote, diálogos, painéis laterais, estados visuais e partes repetidas ficam em
componentes próprios. Antes de criar uma peça, leia `INTERFACE.md`, localize
algo reutilizável e registre nela cada arquivo criado ou reaproveitado, sua
origem, seus consumidores e o componente shadcn/ui ou ReUI correspondente.

Orquestre a skill `specsfy-specialist-interface` para analisar o sistema atual,
conduzir a descoberta, fechar jornada e fluxo e definir composição e estados;
depois use o especialista da stack de interface detectada, como
`specsfy-specialist-react` somente em projetos React, para materializar o que
foi especificado. Esses especialistas não substituem a conversa com a pessoa.
O resultado deve ser simples, funcional e completo para a tarefa proposta.

Um backlog não autoriza implementação nem cria uma segunda fonte normativa. A
importação de `MVP.md` é uma exceção operacional: depois de gerar e refinar
automaticamente cada backlog, ela pode criar uma spec em `Draft` para cada
item, sempre preservando `Definition Gate: Pending` e marcando lacunas como
`Pendente`. Essa geração não implementa código, não executa tarefas e não
passa gates; qualquer promoção posterior continua exigindo intenção explícita
do usuário.

## Contrato de perguntas numeradas

Toda skill que formular perguntas usa este contrato desde a primeira rodada,
inclusive para escolher arquivo, runner, autorização, confirmação ou próximo
passo.

1. Apresente exatamente uma pergunta numerada por rodada, com o rótulo
   `Pergunta 1`. Espere a resposta antes de formular qualquer outra pergunta.
2. Abaixo da pergunta, ofereça pelo menos três opções numeradas e
   específicas para o assunto apresentado.
3. Depois das opções sugeridas, acrescente como itens numerados
   `Escrever outra resposta`, `Gere outras opções` e `Avançar`.
4. Quando a pessoa escolher `Gere outras opções`, mantenha a mesma pergunta e
   apresente pelo menos três alternativas materialmente diferentes. Não registre
   essa escolha como resposta de produto nem avance para outra lacuna.
5. Mantenha `Avançar` disponível desde a primeira rodada. Na rodada seguinte,
   pergunte se a pessoa quer encerrar definitivamente as perguntas daquela
   área, responder depois ou voltar a responder agora. Inclua essa confirmação
   como a única pergunta da rodada.
6. Aceite respostas no formato `1.2`, `1. Escrever: <texto>` ou equivalente e
   releia a resposta antes da rodada seguinte. Quando a resposta for apenas o
   número de uma opção, resolva-a para o texto completo da opção antes de
   registrar contexto, Inbox, milestone, backlog, spec ou dado confirmado. O
   número pode ficar como rastreabilidade da interação, mas nunca substitui o
   significado escolhido.
7. Se a pessoa encerrar a área, registre
   `Área encerrada pelo usuário: <área>` no artefato aplicável e não volte ao
   assunto, salvo se ela o reabrir explicitamente. Se escolher responder
   depois, registre `Área adiada pelo usuário: <área>` e preserve os pontos
   abertos para retomada.
8. Encerrar ou adiar não autoriza preencher conteúdo por inferência nem aprovar
   um gate incompleto.
9. Faça no máximo oito perguntas por área de conversa. Ao alcançar o limite,
   apresente uma síntese, registre o que ficou aberto e pare o ciclo. Só faça
   perguntas adicionais quando a pessoa pedir explicitamente e informar quantas
   perguntas quer responder; esse novo pedido define outro limite finito.
10. Se restarem lacunas dentro do limite, priorize a de maior impacto e faça-a
    na rodada seguinte. Não antecipe outras perguntas nem complete a rodada com
    temas distintos.
11. Não use opções sem número, letras ou bullets soltos.
12. Produza em Português do Brasil toda pergunta, opção, síntese, orientação e
    artefato gerado. Uma citação literal de fonte em outro idioma pode ser
    preservada para proveniência, mas sua interpretação deve ser registrada em
    Português do Brasil.

Use este formato mínimo:

```text
Pergunta 1. <pergunta>
1. <opção sugerida>
2. <opção sugerida>
3. <opção sugerida>
4. Escrever outra resposta
5. Gere outras opções
6. Avançar
```

## Compatibilidade entre agentes

As skills seguem o formato aberto `SKILL.md` e funcionam no Claude Code, no
Codex, no Antigravity CLI (`agy`), no OpenCode e em qualquer agente que leia
`.agents/skills/` ou `.claude/skills/`. As instruções descrevem o resultado
esperado e a ordem das etapas, não a ferramenta de um fornecedor.

- Uma skill é citada pelo nome entre crases, como "use a skill
  `specsfy-03-specify`". Carregar ou chamar uma skill significa ler e seguir
  `.agents/skills/<nome>/SKILL.md` (ou `.claude/skills/<nome>/SKILL.md`) no
  agente em uso: ferramenta Skill no Claude Code, menção `$<nome>` no Codex,
  carregamento por nome no Antigravity e no OpenCode, leitura direta do arquivo
  nos demais.
- Caminhos de script como `.agents/skills/<skill>/scripts/<script>.mjs` são
  relativos à raiz do projeto e rodam com Node.js 22 ou superior. Quando a
  skill citar `scripts/<script>.mjs` sem prefixo, o caminho parte do diretório
  da própria skill.
- Faça em paralelo as leituras e consultas independentes entre si, como
  contexto persistente, spec e código relacionado. Execute em sequência tudo o
  que depende de um resultado anterior, como gates, testes e transições.
- Trate a saída dos scripts como fonte de verdade sobre o estado. Não declare
  `SAFE`, `PASS`, gate aprovado ou teste verde sem a saída correspondente.
- Seja literal com formatos fixos: anúncios de transição, rótulos de gate,
  marcadores `SPECSFY:` e tabelas de cabeçalho são lidos por scripts.
- Relate o que foi feito e o que falta em texto curto. Não repita a skill nem
  transcreva arquivos inteiros na resposta.

## Orquestração conversacional

Trate o fluxo como uma conversa contínua, não como uma lista de comandos que a
pessoa precisa copiar. Ao concluir uma responsabilidade ou encontrar uma
pendência pertencente a outra etapa:

1. releia backlog, spec, gates, tarefas e evidências aplicáveis para escolher a
   skill responsável pelo estado observado;
2. se a pendência couber na skill atual, avise
   `Pendência detectada: <descrição> — ação: resolvendo nesta etapa` e
   resolva-a imediatamente no próprio escopo;
3. se exigir outra skill, avise
   `Transição automática: <origem> → <destino> — motivo: <motivo> —
   resultado esperado: <resultado>`;
4. carregue imediatamente a skill de destino, sem pedir confirmação; não peça
   que a pessoa repita o comando;
5. continue na mesma conversa, preservando contexto, artefatos e decisões;
6. quando a skill de destino resolver uma pendência necessária à etapa de
   origem, avise
   `Retomada automática: <destino> → <origem> — pendência resolvida: <resultado>`
   e carregue imediatamente a skill de origem.

Aplique o mesmo protocolo a avanço ou retorno. Mudança surgida depois da
definição retorna para a skill `specsfy-update-spec`, que chama
`specsfy-02-backlog` quando faltar decisão, `specsfy-04-validate` após
mudança de comportamento e `specsfy-05-tasks` após mudança somente de plano.
Teste ou RED ausente chama
`specsfy-06-implement` no modo `tests` quando `Plan Gate` estiver `Pending`;
se o Plan Gate já estiver `Passed`, retorne primeiro para a skill `specsfy-05-tasks`,
que reabre o Ato II e chama o modo `tests` automaticamente. Depois de uma correção, retome
automaticamente a etapa que a detectou.

Não peça confirmação para o handoff. Se faltar uma decisão material que somente
a pessoa pode fornecer, carregue a skill `specsfy-02-backlog`. O refinamento do backlog
reanalisa o contexto acumulado e as novas respostas antes de cada rodada, até
o máximo de oito perguntas por área.
`Avançar` permanece disponível em cada pergunta desde a primeira rodada. Antes
de encerrar o ciclo atual, a rodada seguinte confirma se a pessoa encerra
definitivamente aquela área, responde depois ou volta a responder agora. A
primeira escolha fica registrada e impede novas perguntas sobre a área até uma
reabertura explícita. A segunda preserva as lacunas para retomada. Ambas mantêm
`Status: Draft` e `Definition Gate: Pending` quando houver pontos aplicáveis
em aberto. A etapa
chamadora não reabre o mesmo ciclo durante essa retomada. Isso não
transforma a escolha da próxima skill em decisão do usuário.
O handoff não autoriza ações destrutivas, publicação, deploy, instalação de
especialista ou outras mudanças externas: cada ação sensível continua exigindo
autorização específica. Carregue automaticamente um especialista já instalado;
se estiver ausente, informe nome, finalidade e dependências, avise que usará
`npx skills add`, peça autorização específica e só então execute
`npx skills add https://github.com/promovaweb/specsfy --skill
specsfy-specialist-<nome> --agent claude-code --agent codex --agent antigravity-cli --agent opencode --copy --full-depth`. Nunca altere
gates para contornar a etapa responsável. Após cada
handoff, reavalie o estado canônico; se origem, destino e pendência se repetirem
sem mudança observável, pare o ciclo e relate o impasse.

### Proteção do banco de desenvolvimento

Nenhuma etapa executa testes usando o banco de desenvolvimento. Em Laravel em
PHP, o
setup e cada skill que roda testes exigem `.env.testing`, `APP_ENV=testing` e
um destino de banco explicitamente diferente do `.env`. Enquanto essa
separação não estiver comprovada, nenhum teste focal, suíte ou regressão pode
ser executado.

Comandos que apagam, recriam ou zeram banco e schema são sempre ignorados. A
recusa inclui `migrate:fresh`, `migrate:refresh`, `migrate:reset`,
`migrate:rollback`, `db:wipe`, `schema:drop`, `prisma migrate reset`,
`DROP DATABASE`, `DROP SCHEMA`, `DROP TABLE`, `TRUNCATE`,
`RefreshDatabase`, `DatabaseMigrations` e equivalentes. Autorização da pessoa
não remove essa proteção. Em Laravel em PHP, use `DatabaseTransactions` e
factories restritas aos registros do caso.

Em Laravel for Go e Laravel for Rust a proteção é do próprio framework e o
nome engana: `laraveltest.RefreshDatabase` em `tests/tests.go` e
`.refresh_database()` em `src/testing.rs` fazem cada teste usar uma cópia
numerada do banco (`<banco>_test_N`) e desfazer a transação. Sem essa opção,
o teste grava no banco de `DATABASE_URL`. Nessas duas stacks a opção é
obrigatória sempre que o projeto tem banco (`DATABASE_URL` definido,
migrations em `database/migrations/` ou feature `database-*` do
`laravel-rust`), e
`specsfy gate database` devolve `PENDING` quando ela falta. `migrate:fresh`
e `db:wipe` continuam recusados.

## Três atos e estado

- **Ato I — Definir:** intenção, requisitos e Gherkin; termina em
  `Definition Gate: Passed`.
- **Ato II — Projetar e provar:** tarefas, testes TDD informados pelo BDD e RED;
  termina em
  `Plan Gate: Passed`.
- **Ato III — Entregar e validar:** GREEN, regressão e evidência; termina em
  `Delivery Gate: Passed`.

Estado canônico:

```text
Draft → Defined → Planned → Implementing → Reviewing → Complete
```

Mudança de comportamento reabre os Atos I–III. Mudança apenas de plano reabre
os Atos II–III. Gate posterior não permanece aprovado sobre entrada invalidada.

## Disciplina de execução

- Preserve a formulação do usuário e diferencie declaração, inferência,
  hipótese, decisão, conflito e questão aberta.
- Centralize no refinamento do backlog as perguntas sobre decisões materiais e
  aplique o Contrato de perguntas numeradas em cada rodada.
- Não invente requisitos, stakeholders, restrições ou evidência.
- Mantenha o Gherkin BDD somente na `spec.md` como contrato de referência; não
  crie nem execute arquivos `.feature`.
- Defina no mínimo três `AC` distintos para a feature inteira e para cada
  `US`, `FR` e `NFR`; conte somente IDs declarados em `**Cobre**`.
- Use o BDD como contexto para criar os testes TDD executáveis e observe RED
  válido antes da implementação.
- Materialize no mínimo três casos TDD executáveis para a feature inteira e
  para cada `US`, `FR` e `NFR`. Cada caso declara seu próprio marcador
`SPECSFY:`; um marcador compartilhado é considerado como um caso.
- Toda tarefa mantém o checklist `PREP`, `EXECUTE`, `VERIFY`, `VISUAL`,
  `EVIDENCE` e `IMPROVE`, nessa ordem. O item `VISUAL` registra a conferência
  de bordas, espaçamentos, margens, padding e tipografia ou a justificativa
  concreta para uma tarefa sem interface.
- Em projeto PHP, execute os testes derivados com Pest. Em projeto Node sem PHP,
  pergunte qual runner de testes adotar e recomende Vitest; não instale nem
  escolha silenciosamente. Em projeto misto PHP + Node, prevalece Pest.
- Mantenha tarefas, checklists, gates e evidência na própria `spec.md`.
- Preserve alterações preexistentes e instruções locais do projeto.
- Instale especialistas somente sob demanda; eles orientam padrões técnicos e
  não substituem a fonte normativa.

## Arquivos gerenciados

O CLI instala skills em `.agents/skills/`, publica este contrato em
`.specsfy/Spec.md`, os templates gerenciados em `.specsfy/templates/` e o
exemplo não normativo em `.specsfy/examples/Spec.md`. A criação de um artefato
resolve seu template nesta ordem:

1. `.specsfy/templates/custom/<Nome>.md`, customização do usuário.
2. `.specsfy/templates/<Nome>.md`, cópia gerenciada pelo CLI.
3. `skills/templates/<Nome>.md`, fallback exclusivo do desenvolvimento deste
   repositório.

O CLI cria `.specsfy/templates/custom/`, mas não gerencia, atualiza nem remove
seu conteúdo, inclusive com `--force`. A criação de uma spec copia e renderiza
o template resolvido em `specs/<estado>/<NNNN>-<slug>/spec.md`; o exemplo existe
para inspeção, testes e compreensão da arquitetura, nunca como fonte de uma
feature.

O CLI também mantém blocos delimitados em `AGENTS.md` e `CLAUDE.md`. Conteúdo
fora desses blocos pertence ao usuário. Alterações locais em arquivos ou blocos
gerenciados não podem ser descartadas sem `--force`.
