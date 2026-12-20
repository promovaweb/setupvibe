# Laravel (agora `laravel-php`)

O kit `laravel` foi dividido em três kits, um para cada sabor do Laravel:

- [Laravel PHP](laravel-php.md) (`laravel-php`): PHP, Composer, Laravel CLI oficial, Node.js e pnpm.
- [Laravel Go](laravel-go.md) (`laravel-go`): Go 1.27, `build-deps`, Laravel CLI oficial (`laravel new --go`), Node.js e pnpm.
- [Laravel Rust](laravel-rust.md) (`laravel-rust`): Rust, `build-deps`, Laravel CLI oficial (`laravel new --rust`), Node.js e pnpm.

## Compatibilidade com o nome antigo

O nome `laravel` continua aceito em `bundle show laravel`, `bundle install laravel`, na API (`/api/v1/bundles/laravel`), na interface web (`/inventory/kit-laravel`) e no MCP, resolvendo automaticamente para `laravel-php`. O comando `bundle list` mostra apenas os nomes novos (`laravel-php`, `laravel-go` e `laravel-rust`).

Voltar para o [índice de kits](README.md) ou para a [documentação principal](../README.md).
