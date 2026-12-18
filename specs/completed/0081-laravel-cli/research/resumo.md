# Pesquisa consolidada — 0081-laravel-cli

Fonte: `spec.md` (Laravel CLI no lugar do instalador pelo Composer), seção 2.

## Researchs executados

- Leitura de https://laravel.com/docs/installation e https://php.new em 17/12/2026.
- `install.sh` baixado: `APP_VERSION="0.5.5"`, artefatos de `github.com/laravel/cli-releases/releases/download/v0.5.5`, sha256 por arquivo, variáveis `LARAVEL_CLI_INSTALL_DIR` e `LARAVEL_CLI_NO_MODIFY_PATH`.
- `gh release view --repo laravel/cli-releases`: v0.5.5 de 12/12/2026, com tarballs `laravel-cli-{x86_64,aarch64}-{unknown-linux-gnu,apple-darwin}.tar.xz`, `x86_64-unknown-linux-musl`, zips Windows e `.sha256` de cada um.
- Tarball `x86_64-unknown-linux-gnu` baixado: `sha256sum -c` OK; contém `laravel`, `LICENSE.md` e `README.md`; `laravel --version` imprime `Laravel CLI 0.5.5`; comandos `new`, `dev` e repasse ao `artisan`.

## Fontes e contexto consultados

- Specs 0022 (PHP com GD), 0051 (kits), 0067 (texto dos kits), 0080 (links da Omarchy em `~/.local/bin` e kit Laravel).
- Repositórios `laravel/cli` e `laravel/cli-releases`.
- Documentação: `V2.md`, `AGENTS.md`, `linux/docs/`, `omarchy/docs/`, `shared/guides/laravel-installer.json`.
