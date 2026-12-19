# PHP

<!-- setupvibe:catalog:start -->

**PHP**: PHP compilado pelo mise a partir do código oficial, com as extensões de que o Laravel precisa. O Composer é um item à parte.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `8.6.0` | `exact` | padrão | `essencial`, `remoto` |
| `macos` | `8.6.0` | `exact` | padrão | `essencial`, `remoto` |
| `omarchy` | `8.6.0` | `exact` | padrão | `essencial`, `remoto` |
| `linux` | `8.6.0` | `exact` | padrão | `essencial`, `remoto` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `php@8.6.0` | - | não |
| `debian` | `mise` | `php@8.6.0` | - | não |
| `mint` | `mise` | `php@8.6.0` | - | não |
| `zorin` | `mise` | `php@8.6.0` | - | não |
| `arch` | `mise` | `php@8.6.0` | - | não |
| `omarchy` | `mise` | `php@8.6.0` | - | não |
| `bluefin` | `mise` | `php@8.6.0` | - | não |
| `macos` | `mise` | `php@8.6.0` | - | não |
| `wsl` | `mise` | `php@8.6.0` | - | não |

- **Dependências:** [Build dependencies](../system/build-deps.md), [PHP build dependencies](../system/php-build-deps.md)
- **Verificação:** (`remote`, `macos`, `linux`) `php --version && php -r '$g = function_exists("gd_info") ? gd_info() : []; $m = array_keys(array_filter(["JPEG" => "JPEG Support", "WebP" => "WebP Support", "FreeType" => "FreeType Support"], fn ($k) => empty($g[$k]))); if ($m) { fwrite(STDERR, "GD without " . implode(", ", $m) . "\n"); exit(1); } echo "GD with JPEG, WebP and FreeType\n";'` (saída esperada: `8.6.0`); (`omarchy`) `p="$HOME/.setupvibe/omarchy/mise/installs/php/{version}/bin/php"; "$p" --version && "$p" -r '$g = function_exists("gd_info") ? gd_info() : []; $m = array_keys(array_filter(["JPEG" => "JPEG Support", "WebP" => "WebP Support", "FreeType" => "FreeType Support"], fn ($k) => empty($g[$k]))); if ($m) { fwrite(STDERR, "GD without " . implode(", ", $m) . "\n"); exit(1); } echo "GD with JPEG, WebP and FreeType\n";'` (saída esperada: `8.6.0`)
- **Kits:** [Laravel](../../kits/laravel.md)
- **Links oficiais:** [Site oficial](https://www.php.net/), [Documentação oficial](https://www.php.net/manual/en/)

<!-- setupvibe:catalog:end -->

## O que é

<!-- escrever -->

## Como o SetupVibe instala

<!-- escrever -->

## Onde ficam os arquivos

<!-- escrever -->

## Guia prático

<!-- escrever -->

## Configuração

<!-- escrever -->

## Remover

<!-- escrever -->

## Problemas comuns

<!-- escrever -->

## Links

<!-- escrever -->
