# Carbon CLI

<!-- setupvibe:catalog:start -->

**Carbon CLI**: Instalação global via Composer do `nesbot/carbon` com o comando `carbon` para PHP.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `3.16.0` | `exact` | opcional | - |
| `macos` | `3.16.0` | `exact` | opcional | - |
| `omarchy` | `3.16.0` | `exact` | opcional | - |
| `linux` | `3.16.0` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `composer` | `nesbot/carbon` | - | não |
| `debian` | `composer` | `nesbot/carbon` | - | não |
| `mint` | `composer` | `nesbot/carbon` | - | não |
| `zorin` | `composer` | `nesbot/carbon` | - | não |
| `arch` | `composer` | `nesbot/carbon` | - | não |
| `omarchy` | `composer` | `nesbot/carbon` | - | não |
| `bluefin` | `composer` | `nesbot/carbon` | - | não |
| `macos` | `composer` | `nesbot/carbon` | - | não |
| `wsl` | `composer` | `nesbot/carbon` | - | não |

- **Dependências:** [Composer](./composer.md)
- **Verificação:** (`remote`, `macos`, `linux`) `composer global show nesbot/carbon` (saída esperada: `3.16.0`); (`omarchy`) `p="$HOME/.setupvibe/omarchy/mise/installs/php/8.6.0/bin"; PATH="$p:$PATH" "$p/composer" global show nesbot/carbon` (saída esperada: `3.16.0`)
- **Kits:** [Laravel PHP](../../kits/laravel-php.md)
- **Links oficiais:** [Site oficial](https://carbon.nesbot.com/), [Documentação oficial](https://carbon.nesbot.com/docs/)

<!-- setupvibe:catalog:end -->

## O que é

O Carbon CLI instala globalmente via Composer o pacote `nesbot/carbon`, a biblioteca de datas e horários usada no ecossistema PHP e Laravel, disponibilizando o comando `carbon` no diretório global do Composer. Ele integra exclusivamente o kit `laravel-php`.

## Como o SetupVibe instala

O SetupVibe instala `nesbot/carbon:3.16.0` com `composer global require --no-interaction` em `linux`, `remote`, `macos` e `omarchy`, sem exigir `sudo`. No Windows nativo o item fica `unsupported` porque o PHP roda dentro do WSL.

- **Dependências:** `composer` (que depende de `php`).
- **Na Omarchy:** executa o `composer` embutido no PHP isolado em `~/.setupvibe/omarchy/mise/installs/php/8.6.0/bin/composer`.
- **Verificação:** executa `composer global show nesbot/carbon` e espera `3.16.0`.
- **Idempotência:** repetir o comando mantém a versão `3.16.0` instalada no Composer global.

```bash
setupvibe linux install carbon --dry-run
```

## Onde ficam os arquivos

- **Pacote e binário global:** `~/.config/composer/vendor/nesbot/carbon/` e `~/.config/composer/vendor/bin/carbon` (ou no caminho definido por `COMPOSER_HOME`).

## Guia prático

Confirme a versão instalada no Composer global:

```bash
composer global show nesbot/carbon
```

Liste o binário global disponível:

```bash
ls -la "${COMPOSER_HOME:-$HOME/.config/composer}/vendor/bin/carbon"
```

Consulte o ambiente de datas do PHP e do Carbon em um comando rápido:

```bash
php -r 'require getenv("HOME")."/.config/composer/vendor/autoload.php"; echo Carbon\Carbon::now()->toIso8601String().PHP_EOL;'
```

## Configuração

O SetupVibe não grava arquivos de configuração para o Carbon. Para chamar `carbon` diretamente sem caminho completo, mantenha `~/.config/composer/vendor/bin` no seu `PATH`.

## Remover

Simule e remova o item com:

```bash
setupvibe linux remove carbon --dry-run
setupvibe linux remove carbon
```

A remoção executa `composer global remove nesbot/carbon`, preservando o PHP, o Composer e outros pacotes globais.

## Problemas comuns

- **`composer` não encontrado ao instalar `carbon`:** instale o kit `laravel-php` ou `setupvibe linux install composer` primeiro.
- **`carbon` não aparece direto no `PATH`:** adicione `$HOME/.config/composer/vendor/bin` ao seu arquivo `.zshrc.local` ou chame pelo caminho completo.

## Links

- [Site oficial do Carbon](https://carbon.nesbot.com/)
- [Documentação oficial](https://carbon.nesbot.com/docs/)
- [Kit Laravel PHP](../../kits/laravel-php.md)
- [Item Composer](composer.md) e [Item PHP](php.md)
- [Voltar para a categoria Linguagens](README.md) e [Documentação do SetupVibe](../../README.md)
