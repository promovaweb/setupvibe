# Interface do projeto

<!-- markdownlint-disable MD013 -->

Este arquivo é a fonte canônica para construir e reaproveitar a interface.
Atualize-o antes e depois de cada tarefa que criar ou mudar uma tela React.
Leia `DESIGNSYSTEM.MD` antes de escolher a composição macro. Este arquivo
registra componentes, blocos e telas locais; as regras globais de SaaS vivem em
`DESIGNSYSTEM.MD`.

## Base observada

- Stack: TypeScript com Bun. A interface web fica em `web/` (React 19, Tailwind 4 pelo `bun-plugin-tailwind`, `wouter`, `lucide-react`) e entra no binário por `scripts/build-web.ts` e `shared/service/web/`.
- Design: skill Hallmark, escopo de telas de aplicação, com a marca de `brand/` (spec 0033, DEC-009). O guia das telas é o `VIEWSPEC.md` da raiz e cada tela tem o seu `viewspec/<id>-<slug>/VIEWSPEC.md`.

Confirme os manifests e as fronteiras principais antes de completar o modelo genérico.

## Política de composição

- Política: toda interface React é composta por componentes React.
- Primitives previstas: shadcn/ui.
- Composições gratuitas previstas: ReUI.
- Desde a spec 0040 a web adota o shadcn/ui de verdade: `web/components.json` (estilo `new-york`, registry `@reui`) e o código oficial das primitives `label`, `input`, `input-otp`, `switch`, `button`, `card`, `alert` e `field`, copiado do registry e adaptado aos tokens de `app.css`, sobre o pacote `radix-ui` e o `input-otp`. O Radix não injeta `<style>`; o `input-otp` injetaria, e a primitive `InputOTP` marca as regras como presentes por um `<meta id="input-otp-style">` e as traz em `app.css`, o que mantém `style-src 'self'` (spec 0040, DEC-002). As peças anteriores sem Radix (`dialog`, `misc`, `copy`, `qr`) seguem como estão até uma spec própria.
- ReUI: as composições gratuitas `c-card-12` (cartão de entrada), `c-field-6` (campo com OTP) e `c-field-10` (linhas de switch) dão a estrutura de `/login` e `/setup`. Os blocos `auth-*` do ReUI exigem licença paga e não entram (spec 0040, DEC-003).

Confirme cada item observado pelo arquivo e uso no código antes de registrá-lo
como existente. Para uma composição prevista sem arquivo no projeto, registre
a pendência em `STACK.md` e planeje a incorporação.

## Design system

| Item | Localização ou valor | Uso no projeto |
| --- | --- | --- |
| Tokens e tema | `web/src/styles/app.css` (`@theme`), com a paleta de `brand/` | Papéis `paper`, `ink`, `muted`, `rule`, `accent`, `focus`, `ok`, `warn`, `error`; claro, escuro e o do sistema por `data-theme` |
| Fontes | `web/src/styles/fonts.css` | Manrope e Inter servidas pelo binário, anexadas ao CSS depois do bundle |
| Textos | `web/src/i18n/web-messages.ts` e `messages.gen.json` | pt-BR e en; os textos da TUI vêm de `shared/tui/i18n.ts` |
| Configuração shadcn/ui | `web/components.json` (`new-york`, `rsc: false`, `tsx`, CSS `src/styles/app.css`, ícones `lucide`, `cn` em `src/lib/cn`) | Primitives oficiais copiadas do registry para `web/src/components/ui/` e adaptadas aos tokens (spec 0040) |
| Registry ReUI | `@reui` → `https://reui.io/r/{name}.json` em `web/components.json` | Itens gratuitos `@reui/c-*`; em uso: `c-card-12`, `c-field-6`, `c-field-10` |
| PageHeader compartilhado | `DESIGNSYSTEM.MD` | Um componente reutilizável para lista, detalhe, criação e edição |
| Padrão de dashboard | `DESIGNSYSTEM.MD` | `PageHeader`, filtros, `KPI`, visualização principal e investigação detalhada |
| Padrão de linha | `DESIGNSYSTEM.MD` | `DataGrid` em largura total e coluna `ID`, com links e ações definidos pelo Contrato CRUD |
| Padrão de formulário | `DESIGNSYSTEM.MD` | Seções, coluna de contexto e painel em duas colunas responsivas |
| Padrão de contexto | `DESIGNSYSTEM.MD` | `Breadcrumb` em todas as telas, com equipe, módulo e tela atual |
| Primitives compartilhadas | `web/src/components/ui/` | shadcn/ui: `button`, `field`, `label`, `input`, `input-otp`, `switch`, `card`, `alert`; próprias: `dialog`, `misc`, `copy`, `qr` |
| Composições de domínio | `web/src/features/` e `web/src/components/shell/` | Uma pasta por tela; a casca é compartilhada |

## Blocos criados e reaproveitáveis

Registre todos os blocos criados no projeto, inclusive os internos de uma
feature. Um bloco é um componente React com responsabilidade própria, como
grade, formulário, filtro, cabeçalho, cartão, diálogo, painel lateral, estado
vazio, upload ou ação em lote.

| Bloco | Tipo | Arquivo | Origem | Finalidade e API pública | Estados e acessibilidade | Consumidores | Reaproveitar ou estender |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Button | Primitive | web/src/components/ui/button.tsx | shadcn/ui `button` (cva, `Slot` do `radix-ui`) | `variant` primary, outline, ghost, danger; `size` md (36 px), lg (40 px), icon; `busy` com spinner; `success` com visto; `asChild`; `data-state` `busy` ou `success` (spec 0041) | Repouso, hover, pressionado, foco visível, desabilitado, ocupado (`aria-busy`, spinner parado em movimento reduzido), sucesso com visto (`data-slot="success"`) | Todas as telas | Uma ação `primary` por tela ou diálogo |
| Field, Select | Primitive | web/src/components/ui/field.tsx | shadcn/ui `field`, adaptado | `Field` recebe `label`, `help` (texto ou nó, para pôr um comando em `<code>`), `error`, `aside`, `hideLabel`, `reserve` e entrega `id`, `aria-describedby`, `aria-invalid`; reexporta `Input` e `Label` | Linha de ajuda ou erro (reservada por padrão); erro junto do campo, some quando o campo muda | SetupForm, LoginForm, PasswordForm, EditionCard, TopBar | Todo campo de formulário |
| Label | Primitive | web/src/components/ui/label.tsx | shadcn/ui `label` (`Label` do `radix-ui`) | Props do `<label>` | Rótulo de 14 px, peso médio | Field, SwitchRow | Todo rótulo |
| Input | Primitive | web/src/components/ui/input.tsx | shadcn/ui `input` | Props do `<input>`; `inputClass` para o `Select` | 36 px (40 px no código da primeira execução), borda de erro por `aria-invalid`, foco visível | Field, SudoPasswordField | Todo campo de texto |
| InputOTP, InputOTPGroup, InputOTPSlot | Primitive | web/src/components/ui/input-otp.tsx | shadcn/ui `input-otp` (pacote `input-otp`) | `maxLength`, `pasteTransformer`, `containerClassName`; slot quadrado (`flex-1`, `aspect-square`, de 40 a 52 px) com `mask` e `invalid` | Um `<input>` real sobre os slots, transparente e com opacidade 1 (o iOS só cola num campo visível); slot ativo com a borda e o brilho de foco, dígito que entra com `pin-pop`, cursor parado em movimento reduzido; regras de estilo em `app.css` por causa da CSP | PinInput | Todo código de dígitos |
| Switch, SwitchRow | Primitive | web/src/components/ui/switch.tsx | shadcn/ui `switch` (`Switch` do `radix-ui`); `SwitchRow` na composição do ReUI `c-field-10` | `Switch`: `checked`, `onCheckedChange`, `disabled`; `SwitchRow`: `label`, `help`, `stateText`, `icon` (ícone `lucide-react` de 28 px, spec 0041) e as props do switch | `role="switch"` com `aria-checked`, nome por `aria-labelledby`, descrição por `aria-describedby`, área de toque de 44 px; polegar com visto quando ligado (`data-slot="switch-thumb"`) | SetupForm, AccessToggles | Liga e desliga com efeito imediato ou confirmado |
| Card | Primitive | web/src/components/ui/card.tsx | shadcn/ui `card`, na composição do ReUI `c-card-12` | `Card`, `CardHeader`, `CardTitle` (`h1`), `CardDescription`, `CardContent` | Superfície `paper-2` com borda `rule` | AuthLayout | Superfície da coluna de entrada |
| Alert | Primitive | web/src/components/ui/alert.tsx | shadcn/ui `alert` | `variant` default ou warning; `AlertDescription` | `role` dado pelo consumidor (`status` ou `alert`) | AuthLayout, LoginPage | Aviso curto acima do formulário |
| Dialog, AlertDialog | Primitive | web/src/components/ui/dialog.tsx | próprio (`<dialog>` nativo) | `open`, `onClose`, `title`, `variant` center ou sheet; `AlertDialog` com `confirmLabel` e `onConfirm` | Foco preso e devolvido, `Esc` fecha, `alertdialog` na confirmação | AppShell, ShortcutsDialog, AccessToggles, SecretCard, SecretRevealDialog, EditionCard | Confirmação e conteúdo modal; não há toast |
| Panel, PanelHeader, StateBadge, Skeleton, Meter, ErrorNote, Segmented, DropdownMenu | Primitive | web/src/components/ui/misc.tsx | próprio | Painel com título; estado com símbolo, cor e palavra; medidor; erro com "Tentar de novo"; rádios segmentados; menu | Estados carregando e erro; `role` de grupo, menu e status | Painel, Configurações, casca | Regiões de dados e seus quatro estados |
| InlineCode, Code | Primitive | web/src/components/ui/inline-code.tsx | próprio | `InlineCode` recebe `text` e mostra cada par de crases como `<code>` em fonte mono (`CODE_CLASS`: `font-mono text-[0.9375em] text-ink`), sem as crases; crase sem par fica como texto; `Code` aplica o mesmo tratamento a um comando já isolado (spec 0043) | Texto corrido com o comando em destaque, sem cor nova; leitor de tela lê o texto inteiro | PageHeader (descrição), ItemDetail, ItemPage (pela descrição do PageHeader), SetupForm (linha de ajuda) | Todo texto com comando entre crases, como as descrições do inventário; o par da TUI é `codeChunks` de `shared/tui/style.ts` |
| AppShell | Composição | web/src/components/shell/AppShell.tsx | próprio | `children`; lê `useApp()` | Atalhos da TUI (ouvinte único, registrado no layout effect, que lê módulos, caminho e navegação da renderização mais recente por ref, spec 0043), link para o conteúdo, menu em painel no celular | App.tsx | Toda rota autenticada |
| AppSidebar | Composição | web/src/components/shell/AppSidebar.tsx | próprio | `items`, `collapsed`, `onNavigate` | `aria-current`, tecla ao lado do rótulo, Docker desabilitado com palavra | AppShell | Navegação principal |
| TopBar | Composição | web/src/components/shell/TopBar.tsx | próprio | Trilha, edição, conexão, idioma, tema e conta | `banner`, menu da conta por teclado | AppShell | Faixa superior |
| PageHeader | Composição | web/src/components/shell/PageHeader.tsx | próprio | `title`, `description` (comando entre crases vira `<code>` por InlineCode, spec 0043), `actions`, `meta` (linha sob a descrição que pertence ao título e fica acima das ações quando elas quebram no celular, spec 0042) | Único `h1` da tela | DashboardPage, SettingsPage, ModulePage | Cabeçalho de toda tela; a spec 0034 reutiliza este |
| ShortcutsDialog | Composição | web/src/components/shell/ShortcutsDialog.tsx | próprio | `open`, `onClose`, `moduleKeys` | Diálogo com as teclas do módulo antes das globais | AppShell | Ajuda de teclado (`?`) |
| ConnectionBadge | Composição | web/src/components/shell/ConnectionBadge.tsx | próprio | `state` do WebSocket | `role="status"`, símbolo, cor e palavra | TopBar | Estado da conexão ao vivo |
| AuthLayout | Domínio | web/src/features/auth/AuthLayout.tsx | próprio | `title`, `lead`, `variant` login ou setup; tela dividida 2fr/3fr com BrandPanel à esquerda (40%) e coluna de 25rem centrada à direita, dentro de um Card a partir de 60rem; abaixo de 60rem o painel vira faixa no alto e o Card perde borda e padding; janela mais baixa que 44rem aperta as margens (specs 0037 e 0040); grade fina atrás da coluna (`[data-auth-texture]`, `auth-grid`), raiz com `data-auth-screen`, `data-motion-root`, `data-motion` e `data-loops` de `useLoops`, coluna como último passo da entrada (`enter-rise`, `--enter` 4) (spec 0041) | `aside` e `main`, um `h1`, aviso de conexão sem cifra; textura `aria-hidden` e sem clique | SetupPage, LoginPage | Telas sem sessão |
| BrandPanel, SignalLine | Domínio | web/src/components/auth/BrandPanel.tsx | próprio | `variant`, `photo` (padrão: a foto sorteada no carregamento), `paused`, `onTogglePause`; símbolo de `brand/logo/icon-dark.svg` com o nome em Manrope e a linha de sinal ilustrativa (`SignalLine`, sem número nem eixo), frase curta do painel, ModuleMap, Terminal, crédito em texto da foto e o botão "Pausar animação"; varredura e ruído sobre a foto e o véu (`[data-panel-texture]`, `auth-scan`); cada bloco sobe na sua vez (`enter-rise`, `--enter` 0 a 3); tokens `veil-*`, escuros nos dois temas (specs 0037, 0040 e 0041) | Só textos fixos: nenhum dado do serviço, nenhuma requisição, nenhuma URL externa; textura e sinal `aria-hidden`; botão de pausa com nome e `aria-pressed`, só a partir de 60rem (abaixo disso nada do painel fica em laço) | AuthLayout | Painel de marca de tela sem sessão |
| ModuleMap | Domínio | web/src/components/auth/ModuleMap.tsx | próprio, ícones `lucide-react` do menu (`MAP_MODULES`) | `className`, `style`; nó central "setupvibe service" e os oito módulos do produto (Máquina, Inventário, Usuários, Docker, Tailscale, QEMU com `MonitorCog`, Logs, Doctor) com os rótulos `tab.*`, ligações finas, um pulso por ligação a cada 0,5 s, anel de chegada em cada nó e anel do serviço por volta; container de tamanho (quadrado de até 26rem; nomes somem abaixo de 15rem de altura), a única parte do painel que encolhe (`flex-1`) (spec 0041) | Uma figura `role="img"` nomeada por `auth.map` com os oito módulos; sem dígito nem dado da máquina; nós não são links; pulsos só por `transform` e `opacity`, pausados com os laços e parados em movimento reduzido | BrandPanel | Figura do produto; não reaproveitar como navegação |
| Terminal | Domínio | web/src/components/auth/Terminal.tsx | próprio | `variant` login ou setup, `className`, `style`; primeira execução: `setupvibe service status` e a resposta com `XXXXX-XXXXX`; entrada: `# esqueceu o PIN?` e `setupvibe service reset-pin`; cada caractere em `span` com `data-typed` e `--c`, revelado por `opacity` (`sv-type`, 42 ms por caractere), cursor de bloco que pisca (`sv-caret`); linha longa quebra em vez de rolar (spec 0041) | `pre` com o nome "Terminal da máquina" e o texto inteiro no DOM desde o início; cursor `aria-hidden`; em movimento reduzido tudo aparece e o cursor para | BrandPanel | Comando fixo da tela; nenhum dado do serviço |
| useLoops | Hook | web/src/features/auth/useLoops.ts | próprio | Devolve `motion` (`full` ou `reduced`), `loops` (`running` ou `paused`), `paused` e `toggle()`; ouve `prefers-reduced-motion` e `visibilitychange` e solta os dois ao sair (spec 0041) | Laços pausam pelo botão, pela aba oculta e, de vez, com movimento reduzido; sem `matchMedia`, movimento normal | AuthLayout | Estado de movimento de toda tela com laços |
| settle | Função | web/src/features/auth/settle.ts | próprio | `settle(ms = 450)`: espera o visto do botão antes de seguir; sem espera em movimento reduzido (spec 0041) | Sem efeito visual próprio | LoginForm, SetupForm | Pausa curta depois de um envio bem-sucedido |
| PinInput | Domínio | web/src/components/auth/PinInput.tsx | InputOTP do shadcn/ui na composição do ReUI `c-field-6` | `label`, `name`, `value`, `onChange`, `autoComplete`, `onComplete`, `help`, `error`, `disabled`, `reserve`, `inputRef`; um `<input>` real (`inputmode=numeric`, `pattern=[0-9]*`) sob seis slots `aria-hidden` quadrados que dividem a largura do campo, de 40 a 52 px cada, com espaço igual entre eles; colar com espaço ou traço fica só com os dígitos (specs 0037 e 0040, contrato da 0039); `shake` (contagem de recusas) treme a linha uma vez; dígito entra com `pin-pop`; as seis caixas respondem juntas com o PIN completo (`data-complete`) (spec 0041) | Anel de foco de teclado em volta da linha inteira (no container do `<input>` real), caixa ativa com borda e brilho de foco, cursor que para em movimento reduzido, borda de erro, mostrar e esconder com `aria-pressed`, colar e Backspace nativos; pulo e tremor parados em movimento reduzido | LoginForm, SetupForm | Todo campo de PIN (inclusive a troca de PIN das Configurações) |
| SetupForm | Domínio | web/src/features/setup/SetupForm.tsx | próprio | `onCreated`, `onTaken`; três passos numerados (código, PIN e confirmação, permissões) num só formulário, número de 20 px fora da `legend` e 16 px entre passos; permissões em duas `SwitchRow`; ajuda do código com o comando `setupvibe service status` em `<code>` mono, na mesma linha; valida por `lib/validate.ts` (`setupCodeError`, `newPinError`, `pinConfirmationError`); envia `{ setupCode, pin, apiEnabled, dockerEnabled }` | Erro por campo, foco no primeiro inválido, `weak_pin` do serviço esvazia os PINs, check em tinta (não acento) no número do passo válido, trilho dos passos que se preenche com os passos válidos (`data-step-rail`, `data-progress` 0 a 2, por `motion/react-mini`), linha de permissão com ícone, ocupado com spinner e visto de sucesso antes de seguir (spec 0041) | SetupPage | Primeira execução |
| LoginForm | Domínio | web/src/features/auth/LoginForm.tsx | próprio | `onSignedIn`; envia `{ pin }` sozinho no sexto dígito; trata 401, 429 `too_many_attempts` e 423 `login_locked` | Mesma frase para PIN errado (com o tremor das caixas), espera e trava com contagem `m:ss` e barra, dica de `reset-pin`, visto de sucesso antes de seguir (spec 0041) | LoginPage | Entrar |
| LiveGauges | Domínio | web/src/features/dashboard/LiveGauges.tsx | próprio | Leitura de `stats/live` e do tópico `stats` | Carregando, erro, última leitura quando a conexão cai | DashboardPage | CPU, memória, disco e rede agora |
| HistoryChart | Domínio | web/src/features/dashboard/HistoryChart.tsx | próprio (SVG) | Métrica e período pela URL; `PERIODS` | Carregando, vazio, erro; `role="img"` com resumo | DashboardPage | Séries de 6 horas e 7 dias |
| NextStepBanner, ModuleCards | Domínio | web/src/features/dashboard/ | próprio | `Overview` de `shared/overview.ts` | Carregando, erro; cartão sem resumo convida a abrir | DashboardPage | Próximo passo e resumo por módulo, iguais aos da TUI |
| PasswordForm, AccessToggles, SecretCard, SecretRevealDialog, EditionCard | Domínio | web/src/features/settings/ | próprio | Cada um chama a sua rota e devolve o retorno ao lado do controle | Confirmação, ocupado, erro, sucesso; segredo mostrado uma vez | SettingsPage | Seções das Configurações |
| DataGrid | Composição | web/src/components/data/DataGrid.tsx | `@tanstack/react-table` 8 (lógica), marcação própria | `rows`, `columns`, `rowId`, `label`, `href` (linha como link), `selection`, `actions`, `detail`; coluna `wide` some no celular; células com 6 px de margem lateral no celular (spec 0042) | `role="grid"` com nome, ordenação por botão de 32 px no cabeçalho de 40 px, seleção com rótulo por linha e a célula inteira como alvo (40 px, 44 px com ponteiro grosso), `:active` na linha com link e no botão de ordenação, caixas desabilitadas com cursor e opacidade, rolagem lateral só dentro da tabela; `GridSkeleton` para o carregamento | Inventário, Usuários, Logs, Tailscale, Máquina, QEMU, Docker | Reaproveitar em toda listagem; sem rolagem virtual, porque as listas são pequenas |
| DetailPanel | Composição | web/src/components/data/DetailPanel.tsx | próprio | `title`, `onClose`, `children`; painel lateral no desktop e folha no celular | `complementary` com nome, `Esc` fecha, foco volta à linha | Inventário, Usuários, Tailscale, QEMU, Docker | Reaproveitar para o detalhe aberto pela linha |
| OperationDialog, useOperation | Composição | web/src/components/operation/OperationDialog.tsx, useOperation.ts | próprio | `ask` com `title`, `request` (`command`, `args`, `options`, `secret`), `done`, `summary`, `expected` (exit codes que são resposta); fases plano, confirmação, progresso e resultado sobre `POST /api/v1/operations` e o tópico `operations` | Plano com passos e comando equivalente copiável, recusa com o motivo do serviço, 409 `locked` com a operação em curso, progresso com `aria-live`, resultado com `data-result`; retoma depois de reconectar | Todos os módulos com ação | Única porta de ação da web: nenhuma tela chama outro caminho |
| SudoPasswordField | Composição | web/src/components/operation/SudoPasswordField.tsx | próprio, sobre `Field` e `Input` | `value`, `onChange`, `error`, `focusKey`, `again`, `disabled`, `onSubmit`; aparece no plano quando `plan.sudo.required` e não `passwordless` (spec 0036), com o aviso de conexão insegura de `GET /api/v1/settings` acima do campo | `type=password`, `autocomplete=off`, foco ao abrir e depois de cada recusa, erro ligado ao campo e anunciado por `role="alert"`, Enter confirma; a senha não vai para a URL nem para o armazenamento do navegador e o campo esvazia a cada envio | OperationDialog | Reaproveitar só dentro do diálogo de operação |
| RemoveAction | Composição | web/src/components/operation/RemoveAction.tsx | próprio | `kind`, `id`, `name`, `request`; confirmação com a consequência antes do plano | `alertdialog`, botão de perigo, foco no cancelar | Inventário, Docker | Reaproveitar para toda remoção |
| RegionState (LoadingRegion, EmptyRegion, ErrorRegion, Titled) | Composição | web/src/components/state/RegionState.tsx | próprio | Os quatro estados de uma região: carregando, vazio, erro com nova tentativa e pronto; `Titled` dá título visível à tabela; `EmptyNote` aceita `className` (`max-w-none` onde substitui a tabela, spec 0042) | `aria-busy`, `role="status"` ou `alert`, texto que diz o que fazer | Todos os módulos | Reaproveitar em toda região que lê o serviço |
| StatusBadge | Primitive | web/src/components/state/StatusBadge.tsx | próprio | `status` do item, da conta, da VM ou do contêiner | Símbolo, cor e palavra, nunca só cor | Inventário, Usuários, Doctor, Logs, QEMU, Docker | Reaproveitar para estado de linha |
| FilterBar | Composição | web/src/components/state/FilterBar.tsx | próprio | Busca e opções gravadas na URL (`?q=`, `?filter=`) | Campo com rótulo, grupo de opções com nome | Inventário, Usuários, Logs | Reaproveitar em listagem com filtro |
| CopyButton | Primitive | web/src/components/ui/copy.tsx | próprio | `value`, `label`; copia e anuncia | Anúncio `aria-live`, mensagem quando a cópia falha | OperationDialog, Tailscale, Sobre, Configurações | Reaproveitar para todo valor copiável |
| QrCode | Primitive | web/src/components/ui/qr.tsx | `qrcode-generator` | `value`, `label`; SVG gerado no navegador | `role="img"` com nome; o endereço também aparece em texto | Tailscale (login por URL) | Reaproveitar para endereço lido pelo celular |
| Telas dos módulos | Domínio | web/src/modules/ (`inventory/`, `users/`, `doctor/`, `logs/`, `tailscale/`, `machine/`, `about/`, `qemu/`, `docker/`) | próprio | Uma pasta por módulo, com a página, o modelo e as peças próprias (`CategoryList`, `InventoryGrid`, `ItemDetail`, `UserChecklist`, `AccountsGrid`, `AccountDetail`, `CreateUserForm`, `GrantSudoDialog`, `NetcheckPanel`, `VmForm`, `collections`) | Quatro estados por região; ações só por OperationDialog | As rotas de `web/src/app/App.tsx` | Estender dentro da pasta do módulo |
| InventoryIntro | Domínio | web/src/modules/inventory/InventoryIntro.tsx | próprio | `system`; exibe o sistema detectado e a orientação curta de como agir usando as chaves `guide.system` e `guide.howTo` de `shared/tui/i18n.ts` | Texto compacto; omite o selo de sistema quando nulo | InventoryPage | Cabeçalho do inventário |
| StatusLegend | Domínio | web/src/modules/inventory/StatusLegend.tsx | próprio sobre `StatusBadge` | `items`; painel recolhível com os cinco status sempre explicados e os opcionais presentes no escopo, com o mesmo selo da tabela, contagem e frase `legend.<status>`; salva aberto/fechado em `sv.inv.legend`; sem escolha salva, abre a partir de 40rem e começa fechada no celular (spec 0042) | Botão com `aria-expanded` e `aria-controls`; foco visível; transições apenas em `motion-safe` | InventoryPage | Legenda de status do inventário |
| MethodNote | Domínio | web/src/modules/inventory/MethodNote.tsx | próprio | `method`; mostra o método em monoespaçada e a frase simples `method.<id>` de `shared/tui/i18n.ts` | Sem frase quando o método é desconhecido | ItemDetail, ItemPage | Qualquer tela que exiba o método de instalação de um item |
| RowActions | Domínio | web/src/modules/inventory/RowActions.tsx | próprio sobre `Button` (`shadcn/ui`) e `Link` | `item`, `onAction`; botão neutro (`outline`) da ação principal permitida pelo status e link "Ver detalhes" para `/inventory/:id`; segue a largura da coluna da tabela por container query (`@container` em InventoryPage), com largura mínima comum aos botões | Fora do link da linha; `aria-label` inclui o nome do item; com a coluna abaixo de 42rem (celular ou detalhe lateral aberto) "Ver detalhes" vira ícone mantendo o nome acessível; 44 px com ponteiro grosso (spec 0042) | InventoryGrid | Coluna de ações do inventário |
| SelectionBar | Domínio | web/src/modules/inventory/SelectionBar.tsx | próprio sobre `Button` (`shadcn/ui`) | `marked`, `onAction`, `onClear`; barra de lote com contagem por ação (`Instalar (n)`, `Atualizar (n)`, `Remover (n)`) e "Limpar seleção" | `role="region"` ("Seleção"), contagem em `role="status"`, motivo de botão desabilitado ligado por `aria-describedby`, entrada com `motion-safe` | InventoryPage | Ações em lote do inventário |
| ItemDetail | Domínio | web/src/modules/inventory/ItemDetail.tsx | próprio sobre `DetailPanel`, `Facts`, `StatusBadge`, `MethodNote` | `item`, `closeHref`, `onAction`; detalhe lateral aberto pela linha (`?item=`), com o selo e a explicação do status (sem repetir o status na lista de fatos), método explicado, ações permitidas e link "Abrir tela do item" para `/inventory/:id` | `complementary` no desktop e folha modal no celular; `Esc` fecha | InventoryPage | Detalhe rápido do item a partir da lista |
| ItemPage | Domínio | web/src/modules/inventory/ItemPage.tsx | próprio sobre `PageHeader`, `StatusBadge`, `MethodNote`, `ItemPlan`, `OperationDialog`, `RemoveAction` | Tela completa do item em `/inventory/:id`: trilha, cabeçalho com nome, descrição, a linha de ícone da categoria (`categoryIcon`), id e status em `meta` do PageHeader, e as ações, explicação do status (só a frase, o selo fica no cabeçalho), método, `ItemPlan` e cartão lateral de versões e site | `ItemSkeleton` (`aria-busy`), erro com "Tentar de novo", `EmptyNote` para id desconhecido com link de volta; grade 2 colunas a partir de 60rem | App.tsx (`/inventory/:id`) | Rota dedicada do item do inventário |
| ItemPlan | Domínio | web/src/modules/inventory/ItemPlan.tsx | próprio sobre `Button` (`shadcn/ui`) | `item`, `verb`; pede `POST /api/v1/operations` com `dry_run: true` apenas ao clicar no botão e exibe os passos de `plan.data.steps`, o comando quando `plan.preview` é falso ou o erro com "Tentar de novo" | Ocioso, carregando (`role="status"`), pronto (fade `motion-safe`), sem prévia e erro (`role="alert"`) | ItemPage | Prévia em dry-run sob demanda na tela do item |
| categoryIcon | Auxiliar | web/src/modules/inventory/categoryIcon.tsx | próprio (`lucide-react`) | `categoryIcon(id)` devolve o ícone de categoria para o cabeçalho de `ItemPage`, com `Package` como padrão | Decorativo (`aria-hidden="true"` no consumidor) | ItemPage | Ícones de categoria do inventário |
| MissingModule, ofEdition | Domínio | web/src/features/modules/MissingModule.tsx | próprio | Página do módulo que a edição não tem; `ofEdition(id, Page)` protege a rota | `h1` próprio e caminho de volta | QEMU fora da Omarchy, Docker fora das quatro edições | Reaproveitar para módulo por edição |

## Telas e composição

| Tela ou rota | Arquivo | Componentes React usados | Dados e ações | Estados |
| --- | --- | --- | --- | --- |
| Primeira execução, `/setup` | web/src/features/setup/SetupPage.tsx | AuthLayout, BrandPanel, ModuleMap, Terminal, SetupForm, PinInput | `GET /api/v1/auth/session`, `POST /api/v1/setup` | Erro por campo, PIN fraco, código errado, conta já criada, laços pausados, movimento reduzido |
| Entrar, `/login` | web/src/features/auth/LoginPage.tsx | AuthLayout, BrandPanel, ModuleMap, Terminal, LoginForm, PinInput | `POST /api/v1/auth/login`; volta à rota de `next` | Vazio, PIN errado, espera (429), trava (423), sessão terminada, laços pausados, movimento reduzido |
| Painel, `/` | web/src/features/dashboard/DashboardPage.tsx | PageHeader, Panel, LiveGauges, HistoryChart, NextStepBanner, ModuleCards | `stats/live`, `stats/history`, `overview`, WebSocket `/api/v1/live` | Carregando, vazio, erro e cheio por região |
| Configurações, `/settings` | web/src/features/settings/SettingsPage.tsx | PageHeader, Panel, PasswordForm, AccessToggles, SecretCard, EditionCard | `settings`, `settings/password`, `settings/api-key`, `settings/mcp-url`, `operations` | Carregando, vazio, erro, sucesso, confirmação |
| Inventário, `/inventory` | web/src/modules/inventory/InventoryPage.tsx | PageHeader, InventoryIntro, StatusLegend, CategoryList e CategorySelect, FilterBar, SelectionBar, InventoryGrid (DataGrid, RowActions), ItemDetail (DetailPanel, MethodNote), OperationDialog, RemoveAction | `GET /api/v1/inventory`; `install`, `update` e `remove` por operação (linha, detalhe ou lote); link para `/inventory/:id` | Carregando, sistema não suportado, vazio por filtro/categoria com "Mostrar todos", erro, pronto; legenda recolhível e barra de lote; no celular, filtros de status em select logo abaixo do de categorias; com o detalhe lateral aberto, categorias em select abaixo de 96rem e sem a coluna Nome (spec 0042) |
| Item do inventário, `/inventory/:id` | web/src/modules/inventory/ItemPage.tsx | PageHeader, StatusBadge, MethodNote, ItemPlan, OperationDialog, RemoveAction, EmptyNote, RegionState | `GET /api/v1/inventory`; `POST /api/v1/operations` em dry-run sob demanda (`ItemPlan`); `install`, `update` e `remove` pelo diálogo; link externo para o site | Carregando, erro, item não encontrado, pronto; plano ocioso, carregando, passos, sem prévia e erro |
| Usuários, `/users` | web/src/modules/users/UsersPage.tsx | PageHeader, UserChecklist, AccountsGrid (DataGrid), AccountDetail, CreateUserForm, GrantSudoDialog, OperationDialog | `GET /api/v1/users` e `/users/:name`; `user create` (senha por `stdin_secret`, chave pública colada) e `user sudo` por operação | Carregando, vazio, erro, pronto; erro por campo no formulário |
| Doctor, `/doctor` | web/src/modules/doctor/DoctorPage.tsx | PageHeader, Panel, StatusBadge, OperationDialog | `GET /api/v1/doctor`; `doctor --fix` por operação (exit 3 lido como resposta) | Carregando, erro, grupos Problemas, Avisos e Em ordem |
| Logs, `/logs` | web/src/modules/logs/LogsPage.tsx | PageHeader, faixa das últimas execuções, lista de execuções, DataGrid de eventos | `GET /api/v1/logs` e `?run=` | Carregando, sem execução, execução sem eventos, erro |
| Tailscale, `/tailscale` | web/src/modules/tailscale/TailscalePage.tsx | PageHeader, Panel, DataGrid, DetailPanel, NetcheckPanel, QrCode, OperationDialog | `GET /api/v1/tailscale` a cada 15 s, `/tailscale/netcheck`; `tailscale login --url-only` (Remote) e `install tailscale` por operação | Não instalado, desconectado, carregando, erro, pronto |
| Máquina, `/machine` | web/src/modules/machine/MachinePage.tsx | PageHeader, Panel, Meter, DataGrid | `GET /api/v1/machine`, `/disks` e o tópico `stats` | Primeira leitura, leitura antiga com a hora, erro, pronto |
| Sobre, `/about` | web/src/modules/about/AboutPage.tsx | PageHeader, Panel, CopyButton | `GET /api/v1/system` (`binary`, `update`), `overview` e `web/src/i18n/about.gen.json` | Carregando, erro, pronto |
| QEMU, `/qemu` (Omarchy) | web/src/modules/qemu/QemuPage.tsx | PageHeader, DataGrid, DetailPanel, VmForm, OperationDialog, RemoveAction, MissingModule | `GET /api/v1/qemu`; os commands `qemu vm` e `qemu iso` por operação; o console fica no terminal | Host sem KVM, sem VM, carregando, erro, pronto |
| Docker, `/docker` | web/src/modules/docker/DockerPage.tsx | PageHeader, abas das cinco coleções, DataGrid, DetailPanel, OperationDialog, RemoveAction | `GET /api/v1/docker/*` a cada 5 s; iniciar, parar, reiniciar e remover por operação | Acesso desligado (leva às Configurações), Docker ausente, carregando, coleção vazia, erro, pronto |
| Módulo desconhecido, `/<id>` | web/src/features/modules/ModulePage.tsx | PageHeader, Panel | Título do módulo e caminho de volta | Módulo que a edição não tem |

## Fotos do painel de marca

Fotos do Unsplash sob a [Licença Unsplash](https://unsplash.com/license),
embutidas no binário em `web/src/features/auth/photos/` (WebP de 1600 px). A
tela credita cada uma em texto, `Foto: <autor> no Unsplash`, sem link, porque
o bundle não leva endereço externo; os links ficam aqui e em
`web/src/features/auth/photos/CREDITS.md` (spec 0037).

| Arquivo | Autor | Perfil | Página da foto |
| --- | --- | --- | --- |
| `server-room-taylor-vick.webp` | Taylor Vick | <https://unsplash.com/@tvick> | <https://unsplash.com/photos/M5tzZtFCOfs> |
| `fiber-kirill-sh.webp` | Kirill Sh | <https://unsplash.com/@kirill2020> | <https://unsplash.com/photos/eVWWr6nmDf8> |
| `network-albert-stoynov.webp` | Albert Stoynov | <https://unsplash.com/@albertstoynov> | <https://unsplash.com/photos/dyUp7WPu5q4> |
| `switch-user-pascal.webp` | User_Pascal | <https://unsplash.com/@user_pascal> | <https://unsplash.com/photos/vE5AKQRUs7c> |

## Regras de composição

1. Páginas e rotas coordenam dados e compõem componentes; não concentram a
   grade, formulário, filtros, overlays ou cartões reutilizáveis.
2. Antes de criar um componente, consulte esta tabela e reaproveite o item
   existente quando ele atender à mesma intenção.
3. Todo item instalado de shadcn/ui ou ReUI entra na tabela com seu arquivo,
   origem, explicação, API, estados e consumidores reais.
4. ReUI usa somente itens gratuitos `@reui/c-*`; use shadcn/ui para
  primitives e ReUI para composições de produto.
5. Para dashboards, registre a pergunta operacional, escopo, filtros,
   indicadores, visualizações, tabela de investigação e estados. Prefira
   blocos existentes de ReUI e primitives shadcn/ui antes de criar uma nova
   composição.
6. Em CRUD, reutilize o mesmo `PageHeader` nas telas de lista, detalhe,
   criação e edição. Registre uma única implementação, suas props, variações e
   consumidores; não duplique markup de cabeçalho por página.
7. A listagem ocupa a largura disponível e exibe a coluna `ID`. Siga
   `Operações:` no Contrato CRUD. Use link acessível na linha somente para
   `consultar`, ação de edição para `editar` e ação de exclusão para `apagar`.
   Para `listar, criar`, use linhas informativas e uma ação de criação no
   cabeçalho. Ações internas usam `TableRowAction` ou equivalente e não
   propagam a navegação.
8. Formulários de criar e editar usam seções com coluna de contexto e painel
   em duas colunas nos breakpoints largos, refluindo para uma no mobile.
9. Toda tela renderiza `Breadcrumb` com o nome da equipe ativa, o módulo e o
   título atual. Em Laravel, reaproveite o `Breadcrumb` ou `Breadcrumbs` do
   layout existente e registre o componente real em vez de criar outro.
10. Ao criar um bloco, registre-o nesta tabela na mesma tarefa. Ao alterar ou
  remover um bloco, atualize seus consumidores e a orientação de reuso.

<!-- markdownlint-enable MD013 -->
