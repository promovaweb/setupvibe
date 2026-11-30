# Roteiro de implementação das edições do SetupVibe 2

Decisões de produto de 30/11/2026. O primeiro percurso de uso é instalar o executável numa VPS Debian ou Ubuntu, preparar a máquina e verificar que o usuário consegue instalar e usar seu stack. Os comandos deste contrato entram por etapas. A branch registra os cinco prefixos abaixo e conserva Desktop e Server. A primeira pré-release com Remote é a dev.35. [Primeira instalação](primeira-instalacao-edicoes.md).

## 1. Identificar a máquina e seu papel

| Prefixo | Onde roda | Para que serve | Limites iniciais para homologação |
| --- | --- | --- | --- |
| `remote` | Linux Debian ou Ubuntu, inclusive Debian convidado em WSL 2 e QEMU | Ambiente de desenvolvimento headless, edição principal | Debian 12/13 e Ubuntu 24.04 como primeiras imagens, x64 e arm64. Liberar outras versões após teste. |
| `macos` | macOS com o usuário da sessão | Ambiente local completo com interação gráfica disponível | Intel e Apple Silicon. Verificar a versão mínima efetiva do binário e do stack. O detector atual parte do macOS 12. |
| `windows` | Windows cliente x64, PowerShell | SSH para VPS, Tailscale, Git, Node/TypeScript e kit nativo pequeno | Partir do Windows 11 build 22621 do detector; verificar cliente, build e arquitetura reais. |
| `wsl` | Mesmo executável Windows na máquina hospedeira | Administrar WSL 2, distros e a instalação da Remote no Debian | Requer Windows compatível com virtualização habilitada. Instância e usuário do convidado são explícitos. |
| `omarchy` | Omarchy instalado sobre Arch x64 | Complementar o desktop existente, distribuir o kit Promovaweb e administrar QEMU | Conferir marcador real da distribuição, versão e instalação existente; homologar Omarchy 4 em máquina com KVM. |

O host Windows oferece a tela WSL mesmo quando o recurso ainda está desabilitado. Dentro da distro, `remote` consulta o próprio `/etc/os-release` e detecta WSL à parte. Dentro de uma VM QEMU vale a mesma regra para Linux. Na VPS, `remote` descreve onde se executa o programa. Conectar ao host é tarefa de SSH ou do transporte configurado no cliente. Estar sem monitor também ocorre em CI, em servidores de produção e em sessões de administração de desktops.

O detector deve retornar SO, distribuição, versão, arquitetura, usuário efetivo e alvo, host/convidado, TTY, sistema de serviços, gerenciadores e capacidades reais. Verificar compatibilidade antes de adquirir privilégios ou gravar estado. A detecção sugere uma edição. Em automação, o prefixo explícito prevalece e incompatibilidade retorna código 11 com o sistema encontrado. Reservar o diálogo de escolha para um TTY. Windows nativo funciona com WSL ausente e Omarchy continua útil quando QEMU/KVM está indisponível.

## 2. Usar a mesma gramática

```text
setupvibe <edição> <ação> [itens...] [opções]
setupvibe <edição> <recurso> <ação> [alvo] [opções]
```

Manter os verbos de inventário já existentes. O primeiro argumento após o binário identifica a edição em exemplos operacionais, scripts e mensagens de correção. Metadados globais como `--version` e `--help` funcionam antes do primeiro preparo. `setupvibe` em TTY pode abrir a escolha guiada. `setupvibe <edição> tui` abre diretamente o menu daquela edição. A ajuda da edição lista os comandos válidos e explica capacidades locais ainda pendentes.

| Operação | Contrato comum | Resultado observável |
| --- | --- | --- |
| Descobrir | `system`, `list [--category ID] [--check]` | SO e usuário reais, capacidades, itens instalados, adotados, disponíveis, incompatíveis ou com versão divergente. |
| Preparar | `init [--config ARQUIVO] [--dry-run] [--non-interactive] [--yes]` | Plano, verificação de pré-requisitos, base convergente, registro e diagnóstico. `--user` e `--ssh-key` se aplicam ao preparo do usuário da Remote. |
| Selecionar | `install ID...`, `update`, `remove ID...`, `check` | Resolver dependências, mostrar versões previstas e efetivas, detectar divergências e conferir seleção. `--dry-run` descreve mutações. Remoções informam propriedade. |
| Diagnosticar | `doctor [--json]`, `doctor --fix` | Checar fatos atuais, indicar passo corretivo e classificar verificação inconclusiva. Com `--fix`, mostrar e aplicar apenas correções suportadas. Updates de versão têm plano próprio. |
| Levar configurações | `config export`, `config import ARQUIVO`, `report` | Preferências e respostas portáveis, com escopo e versão de schema. Validar o alvo ao importar. Relatório sanitizado. |
| Operar | `tui`, `mcp`, `mcp --list --json`, `--help`, `--skill`, `--opencli` | Mesmas operações na CLI, menu da TUI e ferramentas MCP para o sistema compatível. |
| Manter o programa | `upgrade --check`, `upgrade`, `self uninstall --dry-run` | Conferir canal, artefato e integridade; registrar versão anterior e permitir remoção seletiva das partes gerenciadas. |

Em `wsl`, `init`, `doctor`, `list` e `check` precisam identificar o que descrevem no subsistema Windows. Selecionar linguagens, skills ou ferramentas de uma distro requer `remote` **dentro** da instância escolhida. Quando um recurso não existir naquela edição, responder com a capacidade necessária e, quando houver, o comando equivalente no alvo certo. Para `init` sem respostas em TTY, identificar entradas realmente ausentes. Com parâmetros suficientes, executar sem diálogo. Em MCP e stdin redirecionado, jamais aguardar resposta de teclado.

Preservar os códigos do núcleo: 0 sucesso, 2 uso ou resposta obrigatória ausente, 3 configuração, 4 credenciais, 5 rede, 6 item ausente, 7 permissão, 8 TUI sem terminal, 9 MCP, 10 parcial, 11 sistema incompatível, 12 contexto root inadequado, 13 elevação indisponível, 14 disco, 15 edição requerida, 20 reinício pendente, 30 recurso ocupado por outra execução e 130 interrupção. Erros inesperados continuam em 1. Para aprovação externa pendente na configuração obrigatória, usar 10 com motivo estruturado e ação de retomada. Um diagnóstico inconclusivo identifica a verificação afetada. CLI JSON devolve código, edição, alvo, passos, achados e próxima ação. Progresso e diálogos ficam em stderr. Respeitar o envelope MCP existente.

## 3. Fechar a base e os recursos por edição

| Recurso | Remote | macOS | Windows | WSL no host | Omarchy |
| --- | --- | --- | --- | --- | --- |
| Usuário e elevação | Criar/adotar usuário sudo na VPS | Usuário atual, sudo nativo sob demanda | Usuário atual, UAC por ação | UAC no host, usuário Linux no convidado | Usuário atual, preservar grupos existentes |
| Ferramentas e linguagens | APT para base do sistema, mise para stack | Pré-requisitos Apple, mise para stack | PowerShell, WinGet/Chocolatey, Node/TS | Seleção de stack dentro do Debian | Descobrir mise e versões do Omarchy, adotar antes de instalar |
| Git, SSH e Tailscale | Base de desenvolvimento e acesso | Clientes e aprovações do macOS | Cliente OpenSSH, chave e pareamento | Diagnosticar host e convidado separadamente | Gestão básica e verificação do cliente existente |
| Shell e prompt | Zsh, Starship e plugins do perfil | Zsh, Starship e plugins | Preservar perfil PowerShell | Configuração no convidado | Integração optativa com o shell já usado |
| Ecossistema e skills | Catálogo completo compatível | Catálogo completo compatível | Subconjunto nativo compatível | Delegar ao catálogo Remote | Catálogo compatível mais suíte de personalização |
| Máquinas | Receber o ambiente Remote | Stack local | Tela com acesso ao gerenciador WSL | Instalar, selecionar e administrar distros | QEMU exclusivo, com tela de VMs e ISOs |

### Remote

Reconciliar o inventário Desktop (84 itens) com o Server (44) e a receita do instalador automático. Começar pelo usuário de trabalho, sudo, certificados, transporte HTTPS, Git, ferramentas de compilação/descompactação do inventário Debian, cliente SSH, mise, shell e Tailscale. Separar CLI/daemon de autenticação e de serviço efetivamente publicado. Detectar o OpenSSH da VPS e preservar o acesso inicial. Qualquer mudança de login exige teste de uma segunda sessão antes do encerramento da primeira.

Depois da base, a pessoa escolhe itens e versões. `setupvibe remote install node php` resolve dependências de compilação do PHP e verifica binários no PATH do usuário alvo em um novo shell. Composer, Laravel, Python/uv, Ruby/Bundler, Go, Rust, Bun e pnpm são seleções independentes conforme o manifesto. Pacotes nativos, da Apple ou do fornecedor entram quando o mise não atende à operação; registrar motivo, fonte e verificação por plataforma. Itens GUI, Docker Swarm e políticas do servidor de produção ficam fora da base Remote.

A gestão de usuários Linux permite listar contas, criar usuários e conceder sudo. Reaproveitar essas operações na CLI e na TUI. O init da Remote sugere sudo com autenticação e exige escolha explícita para senha dispensada. No Omarchy, gestão administrativa avulsa continua disponível por escolha própria, fora do preparo normal do desktop. macOS e Windows usam o usuário da sessão.

### macOS

Detectar Intel ou Apple Silicon, Command Line Tools, Git, shell, mise e instalações preexistentes. `setupvibe macos install node php` deve produzir o mesmo resultado funcional da Remote para esses itens. Usar o HOME do usuário ativo. Pedidos de senha, extensões de rede e autorizações de aplicativos devem voltar à pessoa quando o macOS exigir interação. Em uma sessão SSH ou MCP, devolver instruções retomáveis. Testar PATH em shell de login, terminal gráfico e cliente MCP. Preservar arquivos locais e registrar a origem de ferramentas adotadas.

### Windows

Usar PowerShell e o cliente OpenSSH nativo ou distribuição suportada do fornecedor. Resolver executáveis por caminhos e versões efetivos; WinGet e Chocolatey podem coexistir. A política por item escolhe um provedor e detecta instalações do outro antes de agir. O kit inicial inclui Git e Tailscale. Node/npm/npx, TypeScript e utilitários pequenos ficam no catálogo Windows. Preservar perfil do PowerShell, preferências do terminal, chaves e entradas PATH da pessoa.

O fluxo é `setupvibe windows ssh key list`, `ssh key create --name vps-dev`, `ssh copy-id dev@vps --key CAMINHO_PUBLICO` e `ssh test dev@vps`, sempre com o prefixo da edição. Mostrar fingerprint, verificar a identidade do destino pelo canal apropriado e transferir apenas a chave pública. Testar nova conexão não interativa após parear. Conflito de fingerprint exige verificação humana. O aluno que só inicia conexões à VPS precisa do cliente SSH; ativação de sshd de entrada e regras de firewall são escolhas separadas. `setupvibe windows tui` oferece a ação de abrir o módulo WSL e mostra em qual host vai operar.

### WSL

1. No host, `setupvibe wsl doctor` verifica Windows, firmware/virtualização, WSL, versão, backend e necessidade de reinício. `wsl init` prepara WSL 2, permite selecionar um Debian existente ou instalar um novo. Reinício pendente retorna 20 com instrução para retomar como o mesmo usuário.
2. Expor `distro list [--available]`, `distro install Debian`, `distro status NOME`, `distro start NOME`, `distro stop NOME`, `distro shell NOME`, `distro provision NOME --user dev`, `distro export NOME ARQUIVO`, `distro import NOME ARQUIVO --dir PASTA` e `distro remove NOME` após o prefixo `setupvibe wsl`. A lista de imagens disponíveis difere da lista de instâncias instaladas e seu estado. Interditar interação em chamadas MCP de shell.
3. O provisionamento seleciona a instância pelo nome real, resolve o build Linux, instala o binário no convidado, reutiliza o usuário selecionado e invoca `remote init`. Salvar recibos de host e convidado separadamente. Se já existir uma distro homônima, inspecionar/adotar ou pedir outro nome. Parar apenas a instância selecionada. A remoção explícita informa que o unregister destrói os dados e oferece exportação.
4. A tela da edição Windows e a da edição WSL leem o mesmo adaptador. Listar nome, distro, versão WSL, estado, usuário padrão, status da Remote e ação disponível. No convidado distinguir systemd ativo, herdado/inativo e integração de rede com Windows. Evitar uma inscrição duplicada no Tailscale por acidente. [Comandos oficiais do WSL](https://learn.microsoft.com/en-us/windows/wsl/basic-commands).

### Omarchy

Começar por detectar arquivos do sistema, PATH, mise, runtimes, shell, Starship, Tailscale, plugins, temas e atalhos já presentes. Adoção registra a origem de cada componente. Consultar os binários e versões do mise nativo antes de usar o diretório adicional do SetupVibe. Uma integração Zsh optativa deve poder ser removida sem substituir shell, prompt ou tema do sistema. A atualização do Omarchy deve preservar o que pertence à distribuição.

Para o aluno, `setupvibe omarchy pack install promovaweb` aplica a suíte compatível. `pack list|show|install|update|remove` expõe conteúdo por tipo: plugin, extensão, tema, wallpaper, atalho e ajustes de terminal/sistema. Mostrar colisões de teclas, dependências, autoria, licença, origem e arquivos alterados. Permitir escolher componentes, visualizar impacto, restaurar o tema anterior e preservar alterações locais divergentes. Os catálogos do Hub contêm referências de terceiros; itens só entram no pack instalável após verificar distribuição, versão e método de remoção.

Para virtualizar, criar a tela **Máquinas virtuais**. Ela distingue mídia ISO, definição da VM, disco persistente e instância em execução. Com o prefixo `setupvibe omarchy`:

| Percurso | Comandos propostos | Evidência de aceite |
| --- | --- | --- |
| Preparar | `qemu doctor`, `qemu init`, `qemu iso list`, `qemu iso fetch debian` | Verificar QEMU, KVM/permissão no dispositivo, espaço e arquitetura; obter mídia Debian oficial, conferir assinatura/checksum e cache. |
| Criar e instalar | `qemu vm create dev --iso ID --cpus 2 --memory 4G --disk 30G`, `qemu vm start dev`, `qemu vm console dev` | ID estável, recursos suficientes, console utilizável; instalar Debian e iniciar do disco após retirar a mídia. |
| Operar | `qemu vm list`, `qemu vm status dev`, `qemu vm stop dev`, `qemu vm provision dev --user dev` | Mostrar estado real, distinguir VM parada de instalação incompleta, verificar transporte autenticado para Remote no convidado. |
| Limpar | `qemu vm remove dev`, opção explícita `--delete-disk` | Preservar disco por padrão e exigir confirmação individual para apagá-lo; proteger VM em execução e discos compartilhados. |

Usar rede privada e portas de gerenciamento locais por padrão. A tela informa quando KVM estiver ausente ou inacessível e qual pré-requisito falta. Emulação por software só entra como opção explícita com teste de desempenho. O instalador no guest pode ser assistido pelo console. Para o percurso automatizado, usar uma receita Debian de instalação desatendida aprovada, chave pública efêmera e verificação da identidade da VM antes de instalar a Remote. Testar download interrompido, ISO inválida, falta de espaço, colisão de porta e retomada depois do primeiro boot. [Arquitetura do QEMU](https://www.qemu.org/docs/master/system/introduction.html).

## 4. Operar rede, ferramentas e skills

| Operação após o prefixo da edição | Comportamento |
| --- | --- |
| `tailscale status`, `tailscale netcheck` | Detectar cliente, serviço, identidade, acesso à tailnet e problemas de DNS/conectividade. Componente ausente tem ação de instalação. |
| `tailscale login` | Iniciar autenticação pelo cliente oficial, exibir URL textual e QR na TUI enquanto válidos, acompanhar aprovação e limpar o segredo de tela/histórico persistente. A CLI sem TTY retorna estado e instrução de continuação. |
| `tailscale serve list`, `tailscale serve add --port 3000 --path /app`, `tailscale serve remove --path /app` | Pré-validar porta/destino local, mostrar URL privada resultante, conferir a regra lida do cliente, detectar conflito e remover só a rota escolhida. Não ativar exposição pública por consequência de Serve. [Tailscale Serve](https://tailscale.com/docs/reference/tailscale-cli/serve). |
| `list --category promovaweb`, `install clickupfy`, `update` | Resolver artefato e dependências por edição/CPU; conferir versão pelo próprio CLI. Mostrar restrição para ferramentas privadas. |
| `skill list`, `skill install promovaweb`, `skill install recomendadas`, `skill install ID --agent codex --scope user`, `skill update`, `skill remove ID` | Wrapper sobre a versão conhecida do CLI Vercel. Resolver pacote/grupo, source, agente, projeto/usuário e destinos; listar alterações por skill, detectar falha parcial e preservar as demais. O passthrough atual continua disponível no fluxo compatível. [Vercel Skills](https://github.com/vercel-labs/skills). |

Reutilizar o inventário com identificador estável, dependências, método, origem verificável, licença, versão, arquitetura, verificador e proprietário. Adicionar perfil base por edição e manifestos de packs, catálogo próprio e recomendações de terceiros. O catálogo do Hub precisa classificar candidatos pelo que realmente entregam:

- Examinar manifests e distribuições de ClickUpfy, Designfy, Discordfy, Inboundfy, PageSpeedfy, Astrofy, Ebookfy, MVPfy, Specsfy, Stacksfy, Seofy e Asaasfy. Um `package.json` do workspace sozinho não estabelece que exista pacote público utilizável em todos os sistemas.
- Catalogar as skills dos projetos, inclusive Brandfy, Companify, Termfy e Herdrfy. Separar CLIs, bibliotecas de skills, starter kits, aplicações e ferramentas com acesso restrito, como NotificaMe CLI. Templates, conteúdos, o site e serviços SaaS precisam de classificação própria. Cruzar todos os submódulos e os projetos locais com artefatos disponíveis; guardar motivo explícito quando um projeto não oferecer item instalável.
- O pack de skills aponta para a coleção e seleção exata. O teste usa agente e diretório temporários, compara o que foi instalado por `npx skills`, atualiza uma versão e remove só o que o pack possui. Disponibilizar Node/npx pelo mecanismo da edição antes da operação. [Documentação do mise](https://mise.jdx.dev/getting-started.html).

## 5. Organizar os módulos e migrar o que existe

Manter um entry point Bun e uma versão de produto. O build atual gera Linux x64/arm64, Darwin x64/arm64 e Windows x64. Um único comando de produto exige um arquivo nativo para cada combinação. [Build atual](../scripts/build.ts) e [compilação de executáveis Bun](https://bun.com/docs/bundler/executables).

1. Estender o registro de `shared/core/app/edition.ts` com descritor de sistema, capacidades, inventário base, módulos oferecidos e documentação. As edições ficam responsáveis por políticas. Detecção, plano, execução, verificação, estado e logs ficam compartilhados.
2. Encaminhar chamadas de CLI, TUI e MCP ao mesmo serviço de operação com contexto imutável de edição, host, instância, usuário e capacidades. Adaptadores concretos de APT, ferramentas Apple, PowerShell/WinGet/Chocolatey, mise, Tailscale, WSL e QEMU traduzem planos para argumentos de processo. Entradas externas passam por validação. Preservar `AsyncLocalStorage` do MCP e testar duas requisições concorrentes para alvos distintos.
3. Reutilizar execução, pré-requisitos, gestão de usuários, adoção, shell, SSH, estado e migrações da v2. Vincular operações de sistema à identidade do host e operações pessoais ao UID correspondente. Arquivos de estado e seleção distinguem edição, usuário e instância, com migração do estado JSON existente, backup, escrita atômica, exclusão mútua por recurso e detecção de versão futura. Segredos ficam no cofre ou canal protegido. Interrupção, falha parcial e reboot devem preservar progresso verificável.
4. A TUI usa Home por capacidades, cabeçalho com máquina/edição/usuário, lista e detalhe, prévia, confirmação, progresso, ajuda e resultado. Registrar estados vazio, carregando, indisponível, sem permissão, cancelado e parcial. Nas telas de rede, WSL e QEMU incluir alvo e ação seguinte. Testar teclado, mouse, contraste, português/inglês, retomada e renderização 80×24, 100×30, 130×40 e 200×60. CLI e MCP devem funcionar em pipes, sem importar componentes visuais como requisito de uso.
5. `desktop` antigo abrangia vários SOs. Migrar a seleção após detectar o sistema e mostrar uma prévia: macOS → macos, Windows → windows, Debian/Ubuntu de desenvolvimento e convidados → remote. Arch com marcador → omarchy. Mint/Zorin e Arch sem marcador não entram em Remote. Preservar estado e indicar a última trilha compatível onde não houver sucessor. Uma edição Server salva, seu alias, URLs de upgrade, Swarm e política de segurança exigem tratamento próprio. **Proposta:** conservar o percurso Server existente por compatibilidade até decisão específica sobre o seu futuro.
6. O antigo perfil `remoto` é uma lista de itens e continua legível na migração. Preservar `auto`, scripts, completions, contratos OpenCLI, configuração MCP, ajudas pt-BR/en, preferências e migração v1. Mapear chamadas antigas às novas com testes por SO, registrar depreciação e data de remoção quando definida. Nunca converter produção em ambiente de desenvolvimento só por ter uma sessão headless.

## 6. Revisar a implementação atual por domínio

Leitura da branch `v2` em `c63a321`, incluindo as mudanças locais presentes na gestão de usuários, TUI, inventário e CI. A análise é de arquitetura e comportamento observável; confirmação em cada SO fica vinculada aos casos de homologação.

| Evidência no repositório | O que existe | O que precisa mudar ou ser provado |
| --- | --- | --- |
| `main.ts`, `shared/core/run.ts`, `shared/commands/edition.ts`, diretórios das três edições | Dispatcher, seleção persistente e alias Server | Cinco destinos novos por capacidade, migração de seleção antiga e proteção de Server. |
| `shared/system/detect.ts`, `shared/startup.ts` | Distro/CPU, WSL, modo headless e marcadores | Conservar distro e versão quando WSL for verdadeiro; testar host real, convidado e namespace incompatível. |
| `shared/commands/{init,auto,user}.ts`, `shared/init`, `shared/users`, `shared/auto` | Pré-requisitos no init; no auto há usuário, sudo, perfis e reexecução | Unificar o preparo em init; validar login/sudo, dono de arquivos, instalação parcial, mudança de usuário e idempotência. |
| `desktop/inventory.json`, `server/inventory.json`, `omarchy/inventory.json`, `shared/install`, `shared/ops` | 84, 44 e 42 entradas, respectivamente; seleção declarativa e verificação | Classificar todos os IDs como base, opcional, adotado ou indisponível para cada edição. Testar dependências e cada provedor. O Server atual carece do PHP do Desktop. |
| `shared/commands/{maintenance,check,shell}.ts`, `shared/shell`, `shared/state`, `shared/legacy` | Doctor, check, seleção, operações de shell, backups e exportação | Diagnóstico da base real, recibo de adoção, aptidão por host e atualização previsível. Cobrir corrupção, downgrade e restauração. |
| `shared/tailscale`, `shared/tui/tailscale.ts`, `shared/mcp/tools.ts` | Estado, peers, Serve, netcheck na TUI e AuthURL textual | Criar/expirar QR, controlar login, cadastrar e remover rotas; testar paridade das mutações. |
| `shared/commands/maintenance.ts`, inventário Desktop | Passthrough de skills e SSH copy-id | Packs Promovaweb/recomendados, origem e versão da CLI Vercel, geração de chave e pareamento Windows reais. |
| `shared/auto/plan.ts`, `shared/ops/windows-health.ts`, `install.ps1` | Habilitação WSL sem distro, bloco de configuração e diagnóstico Windows | Isolar Windows nativo, gerir distros, reinício e instalação Remote no convidado. |
| `omarchy/src/edition.ts`, `omarchy/inventory.json`, `shared/install/methods.ts` | 42 itens e mise existente com espaço suplementar do SetupVibe | Verificar runtimes já disponíveis antes de duplicar. QEMU, VMs e packs de personalização precisam de implementação. |
| `shared/security`, `shared/commands/{security,swarm}.ts`, `install-server.sh` | Operações exclusivas de produção e alias de compatibilidade | Cobrir cenários legados e impedir sua ativação acidental em Remote. |
| `shared/core/{cli,mcp,tui}`, `shared/tui`, `shared/docs`, `docs/user`, `*/docs`, `*/skills` | Registro, ajuda, dois idiomas, ferramentas MCP e telas testadas | Testar a mesma operação por interface, docs geradas, capabilities e drift de exemplos em todas as edições. |
| `scripts`, `.github/workflows`, `tests`, `shared/tests`, `tsconfig.json`, `bunfig.toml` | Builds, hashes, SBOM, containers, cobertura agregada e suítes nativas | Incluir entry point, novas edições e arquivos ainda não importados na medição; reproduzir em máquinas limpas. |
| `legacy/`, `DEBIAN.md`, `CHANGELOG.md`, `version.json`, instaladores e plano anterior no ClickUp | Conhecimento de falhas em instalações reais, compatibilidade e canais | Reaproveitar as correções pertinentes, revisar domínios, notas e rollback por canal antes de promover uma versão. |

## 7. Sequenciar e aceitar

Cada linha do plano tem tarefa, entradas e condição de aceite. As etapas 04, 05 e 06 podem usar hosts distintos. A etapa 07 começa com a primeira entrega e acumula evidências a cada commit.

| Ordem | Entrega | Aceite |
| --- | --- | --- |
| 01 | Instalar e preparar a primeira máquina | Binário certo em máquina limpa, usuário apto, segunda execução idempotente e doctor, com roteiro para os outros sistemas. |
| 02 | Registro e migração | Compatibilidade de entrada, estado e contratos entre interfaces cobertos por testes. |
| 03 | Remote completa, rede, stack e ecossistema | VPS Debian e Ubuntu aptas para uso; Git, Tailscale com QR e Serve, ferramentas e skills verificados. |
| 04 | macOS e Windows | Aceites independentes nos hosts nativos e Windows utilizável sem WSL. |
| 05 | WSL | Host lista/gerencia distros; Debian criado ou adotado executa a mesma Remote. |
| 06 | Omarchy e QEMU | Kit reversível e VM Debian provisionada pelo fluxo real de ISO. |
| 07 | Cobertura e homologação | 100% das linhas, funções e decisões instrumentáveis do código de produto e 100% dos cenários aplicáveis. Mesclar evidência dos alvos do mesmo SHA; skips e lacunas permanecem visíveis. |
| 08 | Revisão do candidato | Roteiros, binários, exemplos públicos e inventários conferidos no mesmo candidato, com issues resolvidas ou pendências identificadas. |

Versões mínimas comprovadas, catálogo integral por arquitetura e política definitiva do Server ficam dependentes da homologação e das decisões de produto correspondentes. Registrar conclusões e exceções na tarefa de cada especificação antes de alterar a matriz pública.
