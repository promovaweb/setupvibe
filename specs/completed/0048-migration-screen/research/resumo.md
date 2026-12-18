# Pesquisa consolidada — 0048-migration-screen

Fonte: `spec.md` (Especificação integrada: Tela de Migração da v1 para a v2 na TUI e na web), seção 2.

#### Researchs executados

- **R-001**: Detecção e migração atuais → `shared/legacy/v1.ts` (`detectV1`, `migrateSteps`, `addedLines`, `maskSecretLine`) e `shared/commands/migrate.ts` (dry run, `--remove-legacy`, `migratedFromV1` em `config.json`).
- **R-002**: Visibilidade por edição → `EDITION_CAPABILITIES` em `shared/core/app/edition.ts`: `migrate` em remote, macos, windows, linux e server; omarchy e wsl sem.
- **R-003**: Navegação → TUI em `shared/core/tui/index.ts` (teclas `1` a `9` e `0` pelos módulos de `screenIds`, letras com Shift L, T, E, U, S e R), web em `web/src/app/modules.ts` (`navItems`, grupos da spec 0044, visões da spec 0046) e `web/src/lib/shortcuts.ts`.
- **R-004**: Execução pela web → `shared/parity.ts` (operações da tabela), `shared/service/api/operations/catalog.ts` e `web/src/components/operation/OperationDialog.tsx`.
- **R-005**: Próximo passo → `nextStep` em `shared/overview.ts`, lido pela Home da TUI e por `GET /api/v1/overview`.

#### Fontes e contexto consultados

- Brief do orquestrador (lote L), `AGENTS.md`, `V2.md`, `.specsfy/Spec.md`, specs 0012, 0033, 0034, 0044, 0046 e 0047, `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md` e `/home/luizeof/hub/TUI.md`.

#### Documentação consultada

- Nenhuma documentação externa: a entrega usa só código e contratos do repositório.

#### Artefatos de pesquisa armazenados

- Nenhum artefato em `research/`; as capturas de evidência ficam na pasta do lote, fora do repositório (`shots-0048/`).

#### Dúvidas respondidas

- **Q**: Onde fica o item na navegação? → **A**: logo abaixo do Painel, com marca de pendência, fora da numeração (DEC-001).
- **Q**: Qual tecla? → **A**: `M` (Shift+M) nas duas interfaces (DEC-002).
- **Q**: A web pode remover as duplicatas? → **A**: sim, por um `Switch` por duplicata, que vira `--remove-legacy` do mesmo command (DEC-004).

#### Dúvidas abertas

- Nenhuma.
