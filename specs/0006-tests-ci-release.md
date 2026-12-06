# 0006 Testes, CI e release assinada

Status: done

## Goal

Um instalador só é confiável quando roda de verdade nos sistemas que promete. Esta spec entrega a suíte de unidade com mínimo de cobertura, a execução real do `auto` em contêineres, no macOS e no Windows, e a release com checksums, assinatura e SBOM.

## Behavior

`bun run validate` encadeia typecheck, todos os testes e o build. `bun run coverage` falha abaixo de 90% das linhas ou 87% das funções. `bun run scripts/container-test.ts --system <imagem>` roda o `auto` num contêiner com systemd, repete para provar idempotência e termina com `check`; `--edition server --as-root` segue o fluxo de uma VPS nova.

Um push de tag `v2.*` publica a pré-release com os binários de todas as plataformas, `SHA256SUMS`, a assinatura Sigstore sem chave, o SBOM e as notas tiradas do `CHANGELOG.md`. A release só sai depois que os testes reais de macOS e Windows passam.

## Design

Os testes ficam em `shared/tests/`, `desktop/tests/` e `server/tests/`, com `HOME` ou `SETUPVIBE_HOME` numa pasta temporária. `scripts/container-test.ts` segue a receita de `DEBIAN.md`. `scripts/coverage-check.ts` lê a linha `All files` do relatório, porque o limite por arquivo do Bun não serve aos commands cobertos só em contêiner. `scripts/tui-smoke.ts` abre o binário compilado num pseudoterminal. Os workflows são `v2.yml` (validate, contêineres, macOS Intel, Windows 2025 e release), `v2-full.yml` (inventário inteiro, semanal), `v2-health.yml` (diário) e `v2-macos-arm64.yml` (Apple Silicon, em tags e sob demanda).

## Surface

Nenhuma mudança de superfície.

## Tasks

- [x] Suíte de unidade com contexto simulado e `bun run validate` `#termfy-test`
- [x] `scripts/container-test.ts` e a matriz de contêineres no CI `#termfy-test`
- [x] `auto` real no macOS Intel, no Windows 2025 e no Apple Silicon `#termfy-test`
- [x] Mínimo de cobertura no CI com `scripts/coverage-check.ts` `#termfy-test`
- [x] Smoke test da TUI compilada em terminal real `#termfy-test`
- [x] Release por tag com `SHA256SUMS`, assinatura Sigstore e SBOM `#termfy-release`
- [x] Workflow semanal do inventário inteiro no macOS e no Windows `#termfy-test`

## Tests

- [x] `bun run validate` com 527 testes aprovados e 2 pulados em 2026-12-05
- [x] `bun run coverage` com 92,41% das linhas e 91,84% das funções (dev.39)
- [x] Matriz de contêineres da dev.2: Debian 12 e 13 e Ubuntu 24.04 no desktop; Ubuntu 24.04 e Debian 12 no server a partir de root
- [x] `auto` e `check` reais no Windows e no macOS arm64 no CI da dev.11
- [x] Assinatura da release da dev.13 conferida por `upgrade` com cosign, e arquivo adulterado recusado (dev.14)

## Notes

- 2026-11-23: entregue em v2.0.0-dev.2 a dev.13, dev.18, dev.25 e dev.34.
- 2026-12-05: ClickUp: [06 · Matriz de testes em contêiner e runners](https://app.clickup.com/t/17tr6jh9cn3), [12 · auto real no Windows e macOS Apple Silicon no CI](https://app.clickup.com/t/17tr6jh9fk2) e [16 · Cobertura de testes da v2 e mínimo no CI](https://app.clickup.com/t/17tr6jh9k19).
- 2026-11-21: a dev.30 retirou o Arch puro da matriz; o inventário da Omarchy passou a ser validado por fixtures.
- 2026-12-05: spec escrita de forma retroativa a partir do `CHANGELOG.md`, do código e das tarefas do ClickUp. Os testes de unidade foram conferidos com `bun run validate` nessa data (527 aprovados); os itens de contêiner, de macOS, de Windows e de CI foram marcados pelo registro de validação do `CHANGELOG.md`, sem nova execução.
