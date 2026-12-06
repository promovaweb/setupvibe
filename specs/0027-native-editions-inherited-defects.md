# 0027 Defeitos herdados nas edições nativas

Status: done

## Goal

Os manuais da spec 0025 documentaram macOS, Windows e WSL como o binário se comporta e levantaram pontos onde ele oferece o que não funciona: sobras do tempo em que essas edições eram montadas a partir da Desktop. Esta spec corrige o produto, para que cada edição só mostre o que executa.

## Behavior

- MCP: a tool `init` só expõe `user`, `ssh_key` e `nopasswd` nas edições que aceitam essas options no command. Nenhuma tool genérica é registrada numa edição cujo command correspondente não existe (hoje a WSL registra tools que chamam commands inexistentes).
- Windows: as tools do MCP e as ações da TUI que precisam de elevação repassam `--allow-elevation` quando a chamada tem `confirm: true` (MCP) ou a confirmação da pessoa (TUI); sem isso, devolvem o plano com o aviso de elevação.
- Windows: `self uninstall` remove também `%LOCALAPPDATA%\Programs\SetupVibe`.
- Windows: `list --check` confere o estado, como nas outras edições, ou a option deixa de ser registrada ali.
- Windows: os exemplos da ajuda da raiz usam commands que existem na edição.
- WSL: as telas Inventário, Usuários, Máquina e Doctor herdadas da Desktop saem da TUI da `wsl` quando dependem de commands que a edição não tem; ficam as telas próprias. `tui.initialTab` deixa de aceitar `qemu` na `wsl`.
- macOS: o `auto` deixa de registrar as options de Swarm e de conta que não têm efeito. `init` e `doctor` respeitam `--yes` ou deixam de registrá-la.
- `mcp install` registra o servidor com a edição ativa nos argumentos.
- Exit codes: 11 e 12 entram na declaração de todo command que pode devolvê-los; `list` deixa de declarar 3 e 6 se não os devolve.
- `auto --skip-network-check` deixa de ser option oculta: fica documentada, ou sai junto com o teste que a exige.
- Medidor de cobertura: as teclas globais da TUI contam uma vez.

## Design

- Cada item começa por um teste que reproduz o defeito. Item que não reproduzir sai com a prova registrada em Notes.
- Onde há duas saídas (corrigir ou deixar de registrar), vale a que mantém a edição coerente com o seu manual e com as outras edições; a escolha fica em Notes.
- A documentação segue pela skill `setupvibe-docs` depois do código, com `docs:coverage` em 100%.

## Surface

- Altera as tools `init` e as genéricas por edição, as options de `macos auto`, `macos init`, `macos doctor`, `windows list`, `windows self uninstall`, os argumentos gravados por `mcp install`, as telas da TUI da `wsl` e os valores de `tui.initialTab`.
- Altera a declaração de exit codes de vários commands.

## Tasks

- [x] Testes que reproduzem cada item `#termfy-cli`
- [x] Correções em MCP, TUI e commands `#termfy-cli` `#termfy-mcp` `#termfy-tui`
- [x] Manuais, mapa, guias e prints `#termfy-docs`
- [x] `CLISPEC.md`
- [x] Release e bump do Hub

## Tests

- [x] Um teste por item de Behavior
- [x] `bun run validate`, `bun run docs:coverage` em 100%, `scripts/tui-smoke.ts`
- [x] `scripts/container-test.ts --system debian:13 --edition linux`

## Notes

- 2026-12-06: lista vinda dos relatórios dos lotes de macOS, Windows e WSL da spec 0025.
- 2026-12-06: dez itens reproduziram com teste (`shared/tests/native-editions-defects.test.ts`). O das teclas globais não reproduziu como contagem dupla; a lista passou a ter fonte única em `shared/core/tui/keys.ts`.
- 2026-12-06: escolhas. `windows list --check` e `--yes` do kit nativo deixaram de ser registradas, no lugar de ganhar comportamento novo. O gatilho da elevação é a option declarada no command, então vale também no macOS. A tela Máquina fica na WSL, porque só lê a máquina. A regra das tools por edição vale para todas as edições.
- 2026-12-06: a remoção da pasta de instalação no Windows roda três segundos depois de o binário sair e só é confirmada num Windows real. `init --skip-network-check` segue oculta. A descrição longa de `mcp` ainda mostra o bloco sem edição.
