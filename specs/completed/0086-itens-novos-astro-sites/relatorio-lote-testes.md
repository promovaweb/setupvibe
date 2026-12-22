# Relatório: lote de alinhamento dos testes da spec 0086

## Resumo

Todas as 26 falhas herdadas da implementação da spec 0086 foram resolvidas, o defeito real em `phpRebuildSteps` foi corrigido, os quadros de referência da TUI e as imagens de `docs/images/` foram regenerados, a documentação atingiu 100% em todas as edições e idiomas, e `bun run validate` fechou verde (1991 testes aprovados, 8 pulados, 0 falhas, `dist/setupvibe` compilado).

## Defeito real corrigido no código da 0086

- `shared/install/methods.ts`: a função `phpRebuildSteps` retornava apenas `["php:rebuild", "php:ini"]` e deixava de incluir `phpExtensionsStep(home, system, v)` após `php:ini` em sistemas fora do Windows. Como o rebuild (`mise install --force --yes php@<versao>`) recria o diretório da versão compilada, as extensões PECL (`xdebug`, `redis`, `mongodb`, `imagick`, `yaml`) seriam perdidas sem o passo `php:extensions`. O passo foi adicionado em `phpRebuildSteps` quando `system !== "windows"`.

## Arquivos alterados neste lote

### Código

- `shared/install/methods.ts`: inclusão de `php:extensions` em `phpRebuildSteps` para sistemas fora do Windows.

### Testes alinhados ao catálogo da 0086

- `shared/tests/bundle-api-mcp.test.ts`: lista exata dos 7 itens de `laravel-php` (com `carbon` no fim) na resposta da API `/api/v1/bundles/laravel`.
- `shared/tests/bundle-cli.test.ts`: contagem de `javascript` atualizada para `2/5`, lista exata de `laravel-php` com 7 itens (5 faltantes no dry-run), e `python` com `["python", "uv", "pipx"]` no dry-run e no cenário de kit completo.
- `shared/tests/bundles.test.ts`: inclusão de `astro-sites` logo após `javascript` na lista exata dos 16 kits e inclusão de `carbon` nos 7 itens de `laravel-php` em `omarchy` e `linux`.
- `shared/tests/init-security.test.ts`: `php:extensions` após `php:ini` no `itemSteps` (Debian e macOS) e no `phpRebuildSteps`; `PHP_EXTRA_CONFIGURE_OPTIONS` atualizado com `--with-pgsql` no Linux, WSL, Omarchy e macOS.
- `shared/tests/item-info.test.ts`: total exato de itens únicos do catálogo atualizado de `85` para `100` (15 itens novos da spec 0086).
- `shared/tests/kit-detail-content.test.ts`: contagem exata dos kits em `shared/bundles.json` atualizada de `15` para `16`.
- `shared/tests/kits-laravel.test.ts`: lista exata dos 7 itens de `laravel-php` (incluindo `carbon`) no catálogo, na listagem da Omarchy e no `bundle show laravel`.
- `shared/tests/laravel-cli.test.ts`: tamanho do kit `laravel-php` atualizado de `6` para `7` em `linux` e `omarchy`.
- `shared/tests/omarchy-laravel-kit.test.ts`: lista exata dos 7 itens de `laravel-php` (com `carbon`) no inventário da Omarchy e na rota `GET /api/v1/bundles/laravel`.
- `shared/tests/omarchy-path-links.test.ts`: inclusão de `php:extensions` entre `php:ini` e `php:link`/`php:unlink` (e no Debian), ajustando o índice do passo `php:link` para `stepsOn[3]`.

### Documentação, quadros de referência e capturas

- `docs/user/03-itens-e-versoes.md`: inclusão do kit `astro-sites` logo após `javascript` na tabela de pacotes, atualização das contagens e descrições dos kits ampliados pela 0086 e do parágrafo sobre o kit `laravel` na Omarchy (agora com 7 itens).
- `shared/tests/tui-frames/*.txt`: quadros de referência da TUI regenerados com `SETUPVIBE_UPDATE_INVENTORY_FRAMES=1 bun test shared/tests/tui-bundles.test.ts shared/tests/tui-inventory-guide.test.ts`.
- `docs/images/tui/**` e `docs/images/cli/**` (incluindo `manifest.json`): 390 capturas verificadas e 367 PNGs regenerados com `bun run screenshots`.

## Verificações finais

### `bun run docs:catalog --check` e `bun run docs:coverage`

```text
docs:catalog: OK (114 items, 16 kits in pt-BR and en).
Documentation coverage: 100% in every edition and language.
```

### `(cd setupvibe && timeout 900 bun run validate < /dev/null)`

```text
EXIT=0
 1991 pass
 8 skip
 0 fail
 6 snapshots, 115876 expect() calls
Ran 1999 tests across 220 files. [114.77s]
$ bun run scripts/build.ts
web: 17 files, 318.5 KB with gzip on the first load, plus 498.3 KB of Swagger UI on the API screen
 [105ms]  minify  -35.25 MB (estimate)
  [36ms]  bundle  741 modules
 [361ms] compile  dist/setupvibe
✓ dist/setupvibe
```

### `./dist/setupvibe linux bundle show astro-sites` e `bundle install astro-sites --dry-run`

- `bundle show astro-sites` saiu com 0 e listou os 5 itens: `node`, `pnpm`, `astro`, `cloudflare-cli` e `playwright-chromium`.
- `bundle install astro-sites --dry-run` saiu com 0 e exibiu o plano de instalação em modo dry-run.

## Observações

- A execução inicial de `bun test` sem `< /dev/null` travou e foi interrompida pelo orquestrador; todas as execuções seguintes usaram `timeout` e `< /dev/null`, concluindo dentro do prazo (validação completa em 1m58s).
- Nenhuma operação de Git (`add`, `commit`, `push`, `tag`), release ou ClickUp foi executada.
