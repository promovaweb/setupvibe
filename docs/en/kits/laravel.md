# Laravel (now `laravel-php`)

The `laravel` kit has been split into three kits, one for each Laravel flavor:

- [Laravel PHP](laravel-php.md) (`laravel-php`): PHP, Composer, official Laravel CLI, Node.js and pnpm.
- [Laravel Go](laravel-go.md) (`laravel-go`): Go 1.27, `build-deps`, official Laravel CLI (`laravel new --go`), Node.js and pnpm.
- [Laravel Rust](laravel-rust.md) (`laravel-rust`): Rust, `build-deps`, official Laravel CLI (`laravel new --rust`), Node.js and pnpm.

## Compatibility with the legacy name

The `laravel` name remains accepted in `bundle show laravel`, `bundle install laravel`, the API (`/api/v1/bundles/laravel`), the web UI (`/inventory/kit-laravel`) and MCP, resolving automatically to `laravel-php`. `bundle list` shows only the new names (`laravel-php`, `laravel-go` and `laravel-rust`).

Back to the [kits index](README.md) or the [main documentation](../README.md).
