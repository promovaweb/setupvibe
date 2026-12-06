# 0010 Commands de manutenção: doctor, upgrade, report, config export e import, self uninstall, ssh copy-id e skill

Status: done

## Goal

Depois de instalada, a máquina precisa de diagnóstico com correção, de atualização do próprio binário, de um relatório para pedir ajuda e de um jeito de levar as respostas para outra máquina.

## Behavior

`doctor` mostra as verificações do runtime e os achados do SetupVibe (pré-requisitos pendentes, itens, shell, sobras do SetupVibe 1, contêineres que publicam porta em toda interface), cada um com o command que corrige; `--fix` aplica as correções seguras. `upgrade` troca o binário pela release mais nova do canal, conferida contra `SHA256SUMS` e, com o cosign instalado, contra a assinatura Sigstore. `report` imprime um relatório em Markdown da máquina para uma issue, sem segredos.

`config export` grava o arquivo de respostas e `config import` aplica um, e o `auto --config` aceita o mesmo arquivo. `self uninstall` remove o SetupVibe e mantém as cópias de segurança e os dados do Portainer. `ssh copy-id` copia a chave pública para um servidor. `skill` roda o CLI de skills da Vercel fixado no inventário; os argumentos vão depois de `--`.

## Design

`shared/ops/maintenance.ts` reúne achados do doctor, exportação, assets do upgrade, relatório, desinstalação e ssh copy-id; os commands ficam em `shared/commands/maintenance.ts`. O relatório passa pela mesma redação de segredos do doctor do núcleo.

## Surface

- Adiciona o command `doctor`: `--fix`, `--dry-run`, `--repair-windows`; `data` `{ ok, runtime, findings, applied }`.
- Adiciona os commands `upgrade`, `report` (`--output <file>`), `self uninstall`, `ssh copy-id` e `skill`.
- Adiciona os commands `config export` e `config import`.

## Tasks

- [x] Command `doctor` com achados do SetupVibe e `--fix` `#termfy-cli`
- [x] Command `upgrade` com `SHA256SUMS` e assinatura Sigstore `#termfy-cli`
- [x] Commands `report` e `self uninstall` `#termfy-cli`
- [x] Commands `config export` e `config import` `#termfy-config`
- [x] Commands `ssh copy-id` e `skill` `#termfy-cli`

## Tests

- [x] `bun test shared/tests/maintenance.test.ts`: doctor, config export e import, upgrade, report, self uninstall e ssh copy-id
- [x] `bun test shared/tests/core/doctor.test.ts`: diagnóstico e redação de segredos
- [x] Contêineres Debian 13 e Arch: `doctor --fix`, `report`, `config export` e `import`, `ssh copy-id` com senha e login por chave, e `self uninstall` mantendo as linhas da pessoa (dev.6)

## Notes

- 2026-11-13: entregue em v2.0.0-dev.6, dev.14 e dev.25.
- 2026-12-05: ClickUp: [11 · Comandos restantes](https://app.clickup.com/t/17tr6jh9fk1) e [13 · Itens restantes da especificação](https://app.clickup.com/t/17tr6jh9h9h).
- 2026-11-12: na dev.6 o command de documentação embutida passou a se chamar `docs`, e o nome `skill` ficou com o CLI da Vercel. `--skill` continua.
- 2026-12-05: spec escrita de forma retroativa a partir do `CHANGELOG.md`, do código e das tarefas do ClickUp. Os testes de unidade foram conferidos com `bun run validate` nessa data (527 aprovados); os itens de contêiner, de macOS, de Windows e de CI foram marcados pelo registro de validação do `CHANGELOG.md`, sem nova execução.
