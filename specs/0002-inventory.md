# 0002 Inventário com versões fixadas

Status: done

## Goal

Cada edição precisa de uma lista oficial do que instala, com a versão de cada item, o método por sistema e as dependências, para que duas máquinas preparadas no mesmo dia fiquem iguais e uma atualização de versão seja uma mudança revisável num arquivo.

## Behavior

`setupvibe <edição> list` mostra o inventário por categoria, com id, versão fixada e status do item na máquina (`installed`, `outdated`, `failed`, `available`, `gui`, `system`, `init`, `unavailable` e `other`, este para a ferramenta achada fora das pastas do mise). `--category` filtra e `--check` roda a conferência de cada item. `docs inventory` e `--skill inventory` imprimem o inventário embutido.

Os perfis reúnem itens: `essencial` traz o padrão de cada edição, incluindo as ferramentas de produção de ebooks, PDFs e recorte de imagens desde a dev.32.

## Design

Os arquivos `desktop/inventory.json`, `server/inventory.json` e `omarchy/inventory.json` são editados à mão e validados por `shared/inventory.schema.json` e por testes. `shared/inventory.ts` carrega o modelo e resolve o método de instalação por sistema. `scripts/inventory-bump.ts` procura versões novas, inclusive arquivos de release e seus checksums (`--write` aplica, `--pr` abre o pull request). `scripts/inventory-health.ts` confere chaves APT, arquivos e instaladores, e roda todo dia em `.github/workflows/v2-health.yml`. `scripts/sbom.ts` gera o SBOM CycloneDX de cada release.

## Surface

- Adiciona o command `list`: `--category <id>`, `--check`; `data` `{ system, items[] }`; exit codes 2 e 11.
- Adiciona os resources `setupvibe://inventory` e `setupvibe://selection`.

## Tasks

- [x] Modelo do inventário, JSON Schema e inventários de Desktop e Server `#termfy-cli`
- [x] Command `list` com status por item `#termfy-cli`
- [x] Status `other` para ferramenta instalada por outro gerenciador `#termfy-cli`
- [x] `inventory:bump`, `inventory:health` e o workflow diário `#termfy-test`
- [x] SBOM CycloneDX por release `#termfy-release`
- [x] Ferramentas de ebook e de recorte de imagem no perfil `essencial` `#termfy-cli`
- [x] Resources `setupvibe://inventory` e `setupvibe://selection` `#termfy-mcp`

## Tests

- [x] `bun test shared/tests/inventory.test.ts`: referências entre itens, perfis, repositórios, versões fixadas e checksums
- [x] `bun test shared/tests/remaining.test.ts`: `inventory:bump` e SBOM
- [x] `bun run inventory:health` contra as fontes reais: chaves, arquivos e instaladores iguais (dev.13)

## Notes

- 2026-11-22: entregue em v2.0.0-dev.2, dev.4, dev.13, dev.14 e dev.32.
- 2026-12-05: ClickUp: [01 · Inventário da v2](https://app.clickup.com/t/17tr6jh9cmy).
- 2026-12-05: spec escrita de forma retroativa a partir do `CHANGELOG.md`, do código e das tarefas do ClickUp. Os testes de unidade foram conferidos com `bun run validate` nessa data (527 aprovados); os itens de contêiner, de macOS, de Windows e de CI foram marcados pelo registro de validação do `CHANGELOG.md`, sem nova execução.
