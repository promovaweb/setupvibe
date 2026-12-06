# 0023 Edições nativas, gestão de WSL e QEMU, packs e catálogo Promovaweb

Status: in_progress

## Goal

O roteiro de 30/11/2026 define cinco edições pelo lugar em que o programa roda: `remote`, `macos`, `windows`, `wsl` e `omarchy`. Hoje o binário registra Remote, Desktop, Server e Omarchy. Esta spec leva o CLI a reconhecer as cinco, com as operações escolhidas pela edição e pelo sistema hospedeiro. Desktop e Server continuam disponíveis para instalações anteriores.

## Behavior

O contrato de uso está em [docs/edicoes.md](../docs/edicoes.md) e o primeiro percurso em [docs/primeira-instalacao-edicoes.md](../docs/primeira-instalacao-edicoes.md). O Windows ganha um kit nativo e administra o WSL 2 pelo mesmo executável: instalar, escolher e administrar distros, e preparar a Remote dentro do Debian convidado. Na Omarchy, a TUI lista as máquinas do QEMU, e o pack visual pode ser removido preservando as alterações pessoais. O catálogo distribui ferramentas e skills por versão. As operações do MCP conferem edição, alvo e confirmação, e são recusadas no Windows Server.

## Design

O código nasceu na branch `feat/edicoes-nativas`, no [pull request #65](https://github.com/promovaweb/setupvibe/pull/65), em rascunho: 39 commits, 185 arquivos, 66 novos. A branch partiu de `27eea34` (`v2.0.0-dev.35` mais o merge do #64) e não recebeu nada da `v2` depois disso. Um merge direto conflita em 37 arquivos, 10 deles de código, e ainda quebra a compilação sem marcar conflito, porque `inventoryCommands` virou função na `v2.0.0-dev.39`.

Por isso o trabalho entra na `v2` em lotes, sem merge. Cada lote parte da `v2` atual, copia o conteúdo da branch com `git show origin/feat/edicoes-nativas:<arquivo>` e adapta ao que a `v2` já tem. Nos pontos em que as duas divergem, vale o lado da `v2`: gestão de contas (`dev.36`), options obrigatórias, exit codes declarados e `doctor --dry-run` sem gravar (`dev.39`), paridade de agentes (`dev.40`), PHP com GD e `env` no inventário (`dev.42`) e hashes do mise (`dev.43`). A versão `2.0.0-dev.36`, o changelog, o ebook e a referência gerada da branch são descartados e refeitos a cada release.

### Módulos

| Área | Arquivos | Papel |
| --- | --- | --- |
| Registro das edições | `shared/core/app/edition.ts`, `shared/commands/edition.ts`, `shared/core/run.ts`, `shared/startup.ts`, `shared/state/store.ts`, `shared/system/detect.ts`, `shared/core/cli/commands.ts`, `shared/core/cli/commands/tui.ts`, `shared/core/config/settings.ts`, `shared/commands/system.ts`, `shared/schemas/*.json`, `platforms/editions.ts`, `main.ts` | sete edições com `capabilities`, recusa por sistema, estado separado da WSL e árvore de commands por edição |
| Hosts nativos | `platforms/native/*`, `shared/system/private-access.ts` | kit do Windows e do macOS por unidades `inspect` e `repair`, SSH de saída e ACL no Windows |
| WSL | `shared/virtualization/wsl.ts`, `platforms/wsl-commands.ts` | WSL 2, adoção e criação do Debian, preparo da Remote no convidado |
| QEMU na Omarchy | `shared/virtualization/qemu.ts`, `qmp.ts`, `iso.ts`, `guest.ts`, `host.ts`, `shared/commands/virtualization.ts` | VMs com KVM, mídia Debian assinada, console e SSH conferido |
| Pack visual | `omarchy/packs/**`, `shared/commands/omarchy-pack.ts` | instalação com recibo e backup, remoção que preserva alteração local |
| Catálogo | `shared/ecosystem/*`, `shared/commands/ecosystem.ts`, `shared/auto/selection.ts` | CLIs `@promovaweb/*` por versão exata e skills fixadas por commit e SHA-256 |
| MCP | `shared/mcp/edition-operations.ts`, `shared/mcp/tools.ts` | seis tools que chamam o mesmo CLI não interativo |
| TUI | `shared/tui/virtual*.ts`, `shared/tui/home.ts`, `shared/core/tui/index.ts` | telas `wsl` e `qemu`, cartão na Home, rodapé vivo |
| Correções transversais | `install.sh`, `install.ps1`, `shared/exec/runner.ts`, `shared/commands/remote-init.ts`, `shared/ops/inventory-ops.ts`, `shared/tailscale/*`, trecho de `upgrade` em `shared/commands/maintenance.ts`, `.github/workflows/v2*.yml` | cosign pela tag exata, drenagem de stdout e prazo no runner, achados do `doctor` na Remote, mise da edição na remoção, PATH com `delimiter`, actions fixadas por SHA |

`platforms/` é uma pasta nova na raiz e entra no `V2.md` e no mapa de caminhos quando o lote 2 chegar.

### Lotes

Os registros centrais ficam com o orquestrador: `shared/core/cli/commands.ts`, `shared/core/tui/screens/index.ts`, `shared/mcp/tools.ts`, `platforms/editions.ts`, `main.ts`, versão, changelog, `CLISPEC.md`, referência gerada e ebook. Cada lote entrega o módulo e os testes, e sai como uma pré-release própria.

| Lote | Entrega | Depende de | Máquina real |
| --- | --- | --- | --- |
| 1 | Correções transversais: cosign pela tag nos instaladores e no `upgrade`, runner, `doctor` na Remote, mise na remoção, PATH, workflows | nada | não |
| 2 | Registro das sete edições, recusa no Windows Server, sucessora do Desktop, estado da WSL, schemas, `system.modules` | 1 | não |
| 3 | Catálogo de CLIs e skills, `skill` com subcommands, pack Promovaweb da Omarchy | 2 | Omarchy para o pack aplicado |
| 4 | Commands `distro` e `qemu`, telas `wsl` e `qemu`, cartão na Home | 2 | Windows 11 com WSL 2, Omarchy com KVM |
| 5 | Hosts nativos macOS e Windows, `ssh key` e `ssh test`, ACL | 3 | Windows 11 cliente |
| 6 | Seis tools do MCP por edição | 3, 4 e 5 | as dos lotes 4 e 5 |

Os lotes 3 e 4 correm em paralelo. O `shared/commands/maintenance.ts` aparece nos lotes 1 e 5 e nunca em dois lotes ao mesmo tempo.

### Pontos que mudam em relação à branch

- Todo command novo declara `exitCodes` e options obrigatórias, pelo contrato da spec 0019. A branch usa 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 20 e 30 sem declarar.
- O `doctor --fix` mantém o `doctorRepairPlan()` da `v2`, com a recompilação do PHP. A reconciliação nativa entra só em macOS e Windows.
- `catalogCommands` e `platforms/native/index.ts` chamam `inventoryCommands()` como função.
- A ordem de `EDITIONS` muda o seletor `E` da TUI e os schemas. Os testes da `v2` que contam edições são revistos no lote 2.

## Surface

Edições: R (Remote), M (macOS), W (Windows), WSL, O (Omarchy), D (Desktop), S (Server).

### Edições

| Edição | Capabilities | Inventário | Recusa com 11 |
| --- | --- | --- | --- |
| `remote` | inventory, shell, user, migrate, tailscale-serve | Desktop para Debian, Ubuntu e WSL, sem itens `gui` | fora de Debian ou Ubuntu |
| `macos` | inventory, shell, migrate | Desktop filtrado para `macos` | fora de `darwin` |
| `windows` | inventory, migrate, wsl | kit nativo | fora de `win32` ou em Windows Server |
| `wsl` | wsl | só o item `wsl` | as mesmas do Windows |
| `omarchy` | inventory, shell, user, qemu | o atual | sem `/usr/share/omarchy` |
| `desktop`, `server` | as atuais | sem mudança | sem mudança |

`platformEdition()` passa a devolver `windows` no Windows e `macos` no macOS. `setupvibe edition` com Desktop salvo sugere a sucessora e devolve `{ edition, successor }`. Na edição `wsl`, `auto`, `install`, `update`, `remove`, `skill`, `shell` e `user` saem com 2 e indicam `setupvibe remote <cmd>` dentro da distro.

### Commands

| Command | Função | Edições | Lote |
| --- | --- | --- | --- |
| `edition` | mostra a edição salva e a sucessora do Desktop | todas | 2 |
| `system` | acrescenta `modules` ao `data` | todas | 2 |
| `tui --tab <tab>` | aceita `wsl` e `qemu` | W, WSL, O | 4 |
| `skill list`, `install`, `update`, `remove` | skills do catálogo por `--agent` e `--scope` | R, M, W, O | 3 |
| `list --category promovaweb`, `install` | catálogo de CLIs; `install` recusa ID fora do catálogo com 6 ou 11 | R, M, O | 3 |
| `pack list`, `show`, `install`, `update`, `remove` | pack visual com `--component`, `--dry-run` e `--backup-existing` | O | 3 |
| `distro list`, `install`, `status`, `start`, `stop`, `shell`, `provision`, `export`, `import`, `remove` | administra distros do WSL 2 | WSL | 4 |
| `init`, `doctor`, `list`, `check` (WSL) | habilita o WSL 2 e confere o hospedeiro | WSL | 4 |
| `qemu doctor`, `init`, `iso list`, `iso fetch` | KVM, programas e mídia Debian conferida | O | 4 |
| `qemu vm list`, `status`, `create`, `start`, `stop`, `eject`, `console`, `provision`, `remove` | ciclo de vida das VMs | O | 4 |
| `init`, `doctor` (nativo) | prepara a conta e confere o kit; `doctor` aceita `--fix` e `--repair-windows` | M, W | 5 |
| `install`, `list`, `auto`, `check` (Windows) | catálogo do Windows; `update` e `remove` recusam com 11 | W | 5 |
| `ssh key list`, `ssh key create`, `ssh copy-id`, `ssh test` | chaves Ed25519 e teste de conexão | M, W | 5 |

`user` sai de M, W e WSL; `shell` sai de W e WSL. As options, o `data` do `--json` e os exit codes de cada command entram na referência gerada (`docs/cli.md` de cada edição) quando o lote chega.

### Screens

| Screen | Função | Teclas | Edições | Lote |
| --- | --- | --- | --- | --- |
| `wsl` | distros, ações, detalhes, plano com confirmação e resultado | `Tab`, `Enter`, `u`, `/`, setas, `j` `k`, `PgUp` `PgDn` | W, WSL | 4 |
| `qemu` | a mesma tela para VMs | as mesmas | O | 4 |
| `overview` | cartão `wsl` ou `qemu` na primeira linha | as atuais | W, WSL, O | 4 |

### Tools

Toda escrita parte de `dry_run: true`. Aplicar exige `dry_run: false` e `confirm: true`; remover distro ou VM exige `confirm_name`. As seis não são registradas com `desktop` ou `server`.

| Tool | Função | Edições | Lote |
| --- | --- | --- | --- |
| `remote_tailscale` | status, netcheck e Serve | R | 6 |
| `wsl_distro` | as operações de `distro` | W, WSL | 6 |
| `omarchy_qemu` | `doctor`, `init`, ISO e VM | O | 6 |
| `omarchy_pack` | as operações de `pack` | O | 6 |
| `edition_skills` | skills por `agent` e `scope` | R, M, W, O | 6 |
| `edition_ecosystem` | catálogo e instalação de um CLI | R, M, W, O | 6 |

### Settings e estado

`tui.initialTab` aceita `wsl` e `qemu`. Nenhuma key nova e nenhum exit code novo. Arquivos de estado novos: `~/.setupvibe/editions/wsl/`, `~/.setupvibe/backups/edition.desktop.json`, `~/.setupvibe/virtualization/` (trava, recibos do WSL, VMs e mídias do QEMU), `~/.setupvibe/ecosystem/skills/`, `~/.setupvibe/omarchy/packs/promovaweb/` e o campo `nativeHost` do `config.json`.

## Tasks

- [x] Descrever na Design e na Surface desta spec o que a branch `feat/edicoes-nativas` traz `#termfy-docs`
- [x] Lote 1: correções transversais na `v2` `#termfy-cli`
- [x] Lote 2: registro das sete edições, recusa no Windows Server e estado da WSL `#termfy-cli`
- [x] Lote 3: catálogo de CLIs e skills e pack visual removível `#termfy-cli`
- [x] Lote 4a: commands de WSL 2 e de QEMU, com `--dry-run` nas ações de escrita `#termfy-cli`
- [x] Lote 4b: telas `wsl` e `qemu`, cartão na Home e `tui.initialTab` `#termfy-tui`
- [x] Conferir com cosign, no host, o `SHA256SUMS` do binário enviado à distro ou à VM `#termfy-cli`
- [x] Lote 5: hosts nativos macOS e Windows `#termfy-cli`
- [x] Lote 6: conferência de edição, alvo e confirmação nas tools `#termfy-mcp`
- [x] Exit codes e options obrigatórias declarados em todo command novo `#termfy-cli`
- [ ] Referência gerada, `CLISPEC.md`, `V2.md` e ebook atualizados a cada lote `#termfy-docs`
- [ ] Fechar o pull request #65 quando o último lote entrar `#termfy-docs`

## Tests

- [ ] `bun run validate` e teste em contêiner Debian 13 a cada lote
- [x] `setupvibe <edição> --help` e `--opencli` nas sete edições
- [x] Quadros de referência das telas `wsl` e `qemu` nos tamanhos da `TUI.md`
- [ ] O workflow recusa as operações de Windows e WSL no Windows Server
- [ ] `macos init` duas vezes no runner, com a segunda rodada sem alterações
- [ ] Homologação num Windows 11 com WSL 2
- [ ] Homologação num desktop Omarchy com KVM

## Notes

- 2026-11-30: pull request #65 aberto em rascunho. Os 20 checks passaram sobre o código anterior à `v2.0.0-dev.36`.
- 2026-12-05: spec aberta de forma retroativa a partir do pull request e de `docs/edicoes.md`, sem leitura do diff.
- 2026-12-05: levantamento do diff feito por subagente Claude Opus 5.5, só de leitura. Design, Surface, Tasks e Tests reescritas a partir dele. O Luiz orientou que o trabalho é feito na branch `v2`.
- 2026-12-06: respostas do Luiz. Textos de ajuda dos commands novos em inglês. O kit do Windows aceita WinGet e Chocolatey, como está na branch. O Antigravity entra como agente nomeado no catálogo de skills. Sobre Desktop e Server: "ainda não lançamos, não deve se preocupar com isso"; a sugestão de sucessora entra como está na branch, sem migração nem data de saída.
- 2026-12-06: lote 1 entregue em v2.0.0-dev.44. Ficaram para o lote 2 as recusas por edição dos instaladores, o mínimo Debian 12 e Ubuntu 24.04 da Remote e o x64 da Omarchy no `install.sh`; para o lote 4, o `refreshKeys` da barra de teclas e `tui-rede-estados.test.ts`; para o lote 5, `inspectClient` em uso e `metodos-instalacao-edicoes.test.ts`.
- 2026-12-06: o subagente do lote 1 corrompeu o `install.ps1` numa substituição com `$'`. O orquestrador consertou e conferiu a sintaxe num contêiner com PowerShell. Como a máquina não tem `pwsh`, todo lote que tocar `.ps1` passa por essa conferência.
- Aguardam o Luiz: conteúdo do pack Promovaweb, lista de CLIs e skills do catálogo e quem homologa em Windows 11 e em Omarchy.
- A trava de virtualização usa `bun:sqlite` e só foi exercitada no runner Windows Server, que recusa as operações. Conferir no binário compilado durante a homologação.
- 2026-12-06: lotes 2, 3 e 4a entregues em v2.0.0-dev.45. Lote 2 e lote 4a por subagentes Claude Opus 5.5, lote 3 por Codex, manuais por um terceiro Opus; o orquestrador ligou os commands no registro. `distro` ficou só na edição `wsl`.
- 2026-12-06: Windows e macOS usam por enquanto `init` e `doctor` da Desktop, e o Windows fica com três itens no inventário até o kit nativo do lote 5. macOS, Windows e WSL ainda não têm manual próprio (`<edição>/docs/cli.md`).
- 2026-12-06: a saída do CLI por pipe era cortada em 64 KiB. A primeira correção, por espera do stream, não resolveu no Bun; ficou a escrita síncrona completa em `shared/core/cli/index.ts`.
- Pendências apontadas pelos subagentes: descrição em pt-BR dos itens do catálogo está em inglês; `ecosystemArgv` não reconhece option global com valor antes de `skill`; falha de rede no `qemu iso fetch` sai com 3, e não com 5; chave Debian CD expirada (`EXPKEYSIG`) é aceita; não há command para trocar a chave de host fixada de uma VM; plugins do zsh e ajustes do Docker ainda olham só para `desktop` e `remote`.
- 2026-12-06: lotes 4b, 5 e 6 entregues em v2.0.0-dev.46, por três subagentes Claude Opus 5.5 em paralelo. Todo o conteúdo da branch está na `v2`. A spec segue `in_progress` até a homologação em Windows 11 com WSL 2 e em Omarchy com KVM, o resultado do workflow `v2-edicoes.yml` e o fechamento do pull request #65.
- Só máquina real confirma: WinGet e Chocolatey, elevação por UAC, instalação do OpenSSH com reinício pendente (20), `doctor --repair-windows`, ACL, `skill` pelo npx nativo, WSL real, KVM, console do QEMU, pack aplicado no Hyprland, `ssh copy-id` e `ssh test` contra um servidor.
- Pendências menores: lista das telas `wsl` e `qemu` sem o terceiro sinal de seleção do `TUI.md` (fundo tingido); macOS, Windows e WSL sem manual próprio; `scripts/screenshots.ts` passa a percorrer as sete edições.
