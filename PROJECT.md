# Projeto

## História e motivação

Preparar uma máquina de desenvolvimento ou um servidor pede dezenas de
instalações feitas à mão, cada uma com a sua versão, o seu gerenciador e a sua
configuração de shell. Quem repete isso em várias máquinas perde horas e
termina com ambientes diferentes entre si.

O SetupVibe 1 resolvia isso com scripts de shell (`desktop.sh`, `server.sh`,
`omarchy.sh`, `desktop.ps1`), que hoje vivem em `legacy/`. O SetupVibe 2 é a
reescrita num único executável, construído sobre o Termfy. Até 06/12/2026 ele
evoluiu pelo formato de specs do Termfy (um arquivo de visão macro na raiz e
uma spec Markdown por evolução); nessa data o projeto passou ao Specsfy v2,
com spec retroativa de tudo o que estava pronto (specs 0001 a 0027), e ganhou
o plano da versão web. A visão macro daquele formato está neste arquivo
(spec 0028).

## Finalidade

Um executável, `setupvibe`, com sete edições, uma por tipo de máquina:
`remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` e `server`. Cada
edição traz um catálogo com versões fixadas. O binário mostra o plano,
instala, confere, atualiza e remove os itens, cria usuários, aplica o módulo
de segurança e configura o shell.

O mesmo binário roda como serviço no servidor: guarda as estatísticas da
máquina e do Docker, e oferece a interface web, a API e o MCP por HTTP.

## Pessoas e contexto de uso

| Público | Modo | Necessidade |
| --- | --- | --- |
| quem programa e prepara a própria máquina | TUI, web e CLI texto | escolher os itens do catálogo, instalar, conferir e manter as versões |
| quem administra servidores e VPS | web, CLI texto e `--json` | provisionar e manter Debian ou Ubuntu, com usuário, segurança, Docker, Swarm e Tailscale, e acompanhar a máquina em tempo real |
| scripts, CI e provisionamento | CLI `--json` e API | rodar `auto` com respostas em arquivo, ler o plano e o resultado de cada passo, consultar estatísticas |
| agentes de código e sistemas como o Hermes | MCP stdio, MCP por HTTP e CLI `--json` | ler o estado da máquina, instalar e conferir itens com simulação por padrão |
| quem veio do SetupVibe 1 | CLI texto, TUI e web | migrar a máquina com `migrate`, mantendo as configurações; a tela Migração (tecla `M` na TUI, `/migrate` na web) aparece só enquanto a migração é possível (spec 0048) |

## Capacidades principais

- Catálogo por edição com versões fixadas: plano, instalação, conferência,
  atualização e remoção.
- Primeira preparação da máquina (`init`) e instalação completa sem
  interação (`auto`).
- Contas, chaves SSH, módulo de segurança e ambiente de shell.
- Tailscale, dados da máquina, diagnóstico com reparo e registro de cada
  execução.
- Virtualização: WSL no Windows e QEMU com KVM na Omarchy.
- TUI completa, CLI com saída em texto e em JSON, e servidor MCP.
- Modo serviço com estatísticas por 7 dias, interface web, API e MCP por
  HTTP (specs 0029 a 0035).
  A base está entregue na spec 0029: `service run`, `install`,
  `uninstall`, `status` e `url`, a option `--service`, o coletor e o
  `service.db`, nas edições Remote, Server, Linux e Omarchy. A spec 0030
  acrescenta a conta única com código de configuração no terminal, sessão
  por cookie, chave da API e as permissões de API e Docker; desde a
  spec 0039 a conta não tem usuário nem senha, só um PIN de 6 dígitos
  (sem PIN fraco, com limite por IP e trava global depois de 20 erros em
  uma hora), recuperado por `service reset-pin`.
  A spec 0031 entrega a API HTTP em `/api/v1/`: leitura do sistema, dos
  módulos da TUI, das estatísticas e do Docker, operações do catálogo
  fechado com plano e confirmação, tempo real por WebSocket e SSE e o
  documento OpenAPI 3.1.
  A spec 0032 entrega o MCP por HTTP em `/mcp/<hash>`: as mesmas tools do
  stdio, mais estatísticas e, com o acesso ligado, Docker, com o hash da
  URL como única credencial, gerado e revogado por `service mcp-url`.
  A spec 0033 entrega a interface web embutida no binário: primeira
  execução, login, casca com os módulos da edição e as teclas da TUI,
  painel com medidores ao vivo, histórico de 6 horas e 7 dias, próximo
  passo e cartões dos módulos, e Configurações (PIN, acessos, chave da
  API, URL do MCP e edição padrão). Na TUI, o módulo Máquina ganha o
  painel Histórico e o módulo Serviço (estado, endereços, acessos e
  segredos) fecha a lista de módulos, depois do Docker: tecla 9, ou 0
  na Omarchy, onde é o décimo.
  A spec 0034 entrega na web as telas dos módulos da TUI: Inventário,
  Usuários, Doctor, Logs, Tailscale, Máquina, Sobre, QEMU (Omarchy) e
  Docker, com os mesmos dados. Toda ação da web passa por
  `POST /api/v1/operations`, com plano, confirmação, progresso e
  resultado, e executa o mesmo command do terminal. O módulo Docker
  existe também na TUI e no CLI (`docker`), nas quatro edições com o
  serviço.
  A spec 0036 deixa a web pedir a senha do sudo nas edições Remote, Linux
  e Omarchy, em que o serviço roda como o usuário comum: o plano diz se a
  operação precisa de root e se o sudo pede senha, a senha vai só em
  memória até o stdin do sudo, só com sessão do navegador, com conferência
  única, limite próprio de tentativas e `sudo -k` no fim, e as
  Configurações dizem se a conexão protege a senha. No terminal nada muda.
  A spec 0050 entrega a tela API da web (`/api-docs`): o Swagger UI oficial
  embutido no binário, carregado só nessa tela e vestido com o tema
  Petróleo, explora o documento OpenAPI completo da edição e experimenta as
  rotas com a sessão do navegador, com confirmação antes de toda chamada que
  altera a máquina. No terminal, `service url` e o módulo Serviço da TUI
  mostram os endereços da tela e do documento, e `service openapi` imprime o
  documento sem o serviço rodando.
  A spec 0051 traz os pacotes de instalação: grupos nomeados de itens do
  inventário (`base`, `laravel`, `ai`, `devops` e outros), definidos em
  `shared/bundles.json` com schema próprio. O Inventário da TUI e da web abre
  nos pacotes, cada um com a descrição e as ferramentas que o compõem, e instala
  o pacote (só os itens ainda não instalados) com plano e confirmação; desde a
  spec 0053 o cartão não mede o progresso, o estado de cada item fica no
  detalhe do pacote e o topo do Inventário é uma faixa de números; o CLI tem `bundle list`, `bundle show` e
  `bundle install --exclude`, a API tem `GET /api/v1/bundles` e o MCP as
  tools `bundles` e `bundle_install`. Windows e WSL não têm pacotes.
  A spec 0052 dá a cada item uma ficha completa: descrição longa em
  português e inglês, documentação, data de instalação, caminho do
  programa, dependências, quem depende dele e pacotes. A web a abre num
  drawer ao clicar no nome da ferramenta no Inventário (`?item=<id>`), a
  TUI na tela do item, o CLI em `show <item>`, a API em
  `GET /api/v1/inventory/:id` e o MCP na tool `item`.
  A spec 0055 separa o tema de cores do modo de brilho: 21 paletas oficiais em
  `shared/palettes.ts`, Marinho como padrão, Petróleo preservado e o tema
  `marca` exibido como SetupVibe, escolhidas em Configurações › Aparência
  (`/settings/appearance`) e na TUI (`P` e `c`), guardadas em `tui.palette`,
  lidas e gravadas pela API e com contraste WCAG 2.2 AA verificado nos 42
  pares de tema e modo.
  A spec 0056 refaz a barra lateral e a tipografia da web, com o item ativo em
  cápsula, Space Grotesk nos títulos e Inter no texto sobre uma escala que tem
  17 px no texto base. A spec 0057 organiza o Painel em seções de até três
  colunas, com um card por assunto e os estados de carregando, vazio, erro e
  completo.
  A spec 0058 transforma os pacotes em kits, com grade uniforme e página
  `/inventory/kit-<id>`.
  A spec 0059 passa a coletar as métricas minuto a minuto, com 7 dias de
  retenção, projeção de 48 h com faixa de incerteza e data estimada de disco
  cheio, nas rotas `stats/history`, `stats/forecast` e `stats/items` e nas
  sete visões da página Máquina. A spec 0060 entrega o módulo Usuários com
  painel, grade, página da conta e página de criação com perguntas frequentes.

## Regra de paridade entre TUI e web

Tudo o que a TUI de uma edição mostra ou faz existe na interface web dessa
edição, e o inverso. As duas leem os mesmos módulos e executam os mesmos
commands do registro. Regra do Luiz de 06/12/2026.

## Limites

- Arch Linux sem Omarchy e distribuições fora da lista de cada edição: o
  binário sai com 11 (`UNSUPPORTED_SYSTEM`).
- Os scripts do SetupVibe 1 ficam em `legacy/` e na branch `main` até o
  lançamento. Nenhuma spec altera esses scripts.
- Linguagens e frameworks nativos no Windows: o PHP e os demais itens
  marcados como `unsupported` rodam dentro do WSL.
- A API do Tailscale: o binário lê e opera só o cliente local.
- Telemetria: o binário não envia dados de uso.
- O serviço não termina TLS: fica atrás do Tailscale ou de um proxy. O
  Painel (spec 0054) publica o serviço pelo nome da máquina na tailnet com o
  Tailscale Serve, só dentro da tailnet e nunca com o Funnel.

## Integrações

O binário conversa com os gerenciadores da própria máquina (APT, pacman,
Homebrew, mise e instaladores oficiais), com o GitHub para baixar as releases
e conferir `SHA256SUMS` e a assinatura Sigstore, e com o cliente local do
Tailscale. Guarda em `~/.setupvibe/` a edição escolhida, a seleção de itens,
os apps externos, as preferências, o cofre de credenciais e os logs de cada
execução, em arquivos JSON.

## Superfície

A superfície de cada edição (commands, options, `data` do `--json`, exit
codes, telas, tools, resources e prompts do MCP, settings) é a do registro do
código. A referência fica nos manuais por edição (`docs/README.md` e
`<edição>/docs/`), com cobertura de 100% medida por `bun run docs:coverage`,
e sai do próprio binário por `setupvibe <edição> --skill cli` e
`--opencli`. As options globais `--help`, `--version`, `--json`,
`--skill [topic]`, `--opencli` e `--no-color` valem em todos os commands.

## Pendências herdadas

- Finalidade, públicos e limites foram escritos a partir do `README.md`, do
  `V2.md` e do documento "SetupVibe 2" do ClickUp, sem entrevista; o Luiz
  ainda precisa conferir essas seções.
- As descrições dos commands `tailscale` da edição Remote estão em português
  no registro, e a regra do repositório pede texto de CLI em inglês; a
  correção pede spec própria.

## Contexto técnico

Binário único compilado com Bun, em TypeScript, com OpenTUI na TUI e o SDK
oficial do MCP. O estado fica em `~/.setupvibe/`, em arquivos JSON; o modo
serviço acrescenta um banco SQLite na mesma pasta, com as métricas a cada
minuto e 7 dias de retenção, em torno de 1,5 MB por dia sem Docker e 5 MB por
dia com 10 contêineres ativos. Detalhes verificáveis
ficam em `.specsfy/STACK.md`, `.specsfy/DATABASE.md` e em [V2.md](V2.md). A
referência de cada command, option, tool e tela está nos manuais por edição
(`docs/README.md`), com cobertura medida por `bun run docs:coverage`.
