# Composer

<!-- setupvibe:catalog:start -->

**Composer**: Gerenciador de dependências do PHP, pelo instalador oficial.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `2.11.2` | `exact` | padrão | `essencial`, `remoto` |
| `macos` | `2.11.2` | `exact` | padrão | `essencial`, `remoto` |
| `omarchy` | `bundled` | `managed` | padrão | `essencial`, `remoto` |
| `linux` | `2.11.2` | `exact` | padrão | `essencial`, `remoto` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `installer` | `https://getcomposer.org/installer` · (`php`) | `sha384:https://composer.github.io/installer.sig` | não |
| `debian` | `installer` | `https://getcomposer.org/installer` · (`php`) | `sha384:https://composer.github.io/installer.sig` | não |
| `mint` | `installer` | `https://getcomposer.org/installer` · (`php`) | `sha384:https://composer.github.io/installer.sig` | não |
| `zorin` | `installer` | `https://getcomposer.org/installer` · (`php`) | `sha384:https://composer.github.io/installer.sig` | não |
| `arch` | `installer` | `https://getcomposer.org/installer` · (`php`) | `sha384:https://composer.github.io/installer.sig` | não |
| `omarchy` | `preinstalled` | Bundled with the PHP compiled by SetupVibe through mise (vfox-php) in ~/.setupvibe/omarchy/mise/installs/php/\<version\>/bin. | - | - |
| `bluefin` | `installer` | `https://getcomposer.org/installer` · (`php`) | `sha384:https://composer.github.io/installer.sig` | não |
| `macos` | `installer` | `https://getcomposer.org/installer` · (`php`) | `sha384:https://composer.github.io/installer.sig` | não |
| `wsl` | `installer` | `https://getcomposer.org/installer` · (`php`) | `sha384:https://composer.github.io/installer.sig` | não |

- **Dependências:** [PHP](./php.md)
- **Verificação:** (`remote`, `macos`, `linux`) `composer --version` (saída esperada: `2.11.2`); (`omarchy`) `p="$HOME/.setupvibe/omarchy/mise/installs/php/8.6.0/bin"; PATH="$p:$PATH" "$p/composer" --version` (saída esperada: `Composer version`)
- **Kits:** [Laravel](../../kits/laravel.md)
- **Links oficiais:** [Site oficial](https://getcomposer.org/), [Documentação oficial](https://getcomposer.org/doc/)

<!-- setupvibe:catalog:end -->

## O que é

O Composer é o gerenciador de dependências de projetos PHP. Ele está no SetupVibe para instalar bibliotecas, gerar o autoloader PSR-4 e executar scripts de projetos Laravel e PHP na versão exata `2.11.2`.

## Como o SetupVibe instala

O Composer depende de [PHP](php.md) e segue dois caminhos conforme a edição (em Windows nativo o item é `unsupported` porque o PHP roda dentro do WSL):

- Em **Linux, macOS e WSL** (`linux`, `remote`, `macos`): usa `method: installer` sem `sudo`. O SetupVibe baixa `https://getcomposer.org/installer` em `~/.setupvibe/tmp/composer-installer`, valida o checksum SHA-384 contra `https://composer.github.io/installer.sig` e executa o script com o `php` do `mise`, passando `--version=2.11.2 --install-dir=~/.local/bin --filename=composer`.
- Na **Omarchy** (`omarchy`): o método é `preinstalled` (`version: bundled`), porque o PHP compilado pelo `vfox-php` já traz o executável `composer` em `~/.setupvibe/omarchy/mise/installs/php/8.6.0/bin/composer`. Enquanto `omarchy.exposePhp` estiver ativo (padrão `true`), o passo `php:link` cria o link `~/.local/bin/composer`.

O `verify` confere `composer --version` esperando `2.11.2` (na Omarchy, confere o executável embutido esperando `Composer version`). Numa segunda execução, se o `verify` já passar, o SetupVibe pula a instalação.

```bash
setupvibe linux install composer --dry-run
```

## Onde ficam os arquivos

- **`linux`, `remote` e `macos`:** binário em `~/.local/bin/composer`, cache em `~/.cache/composer/` e configuração global em `~/.config/composer/`.
- **`omarchy`:** executável embutido em `~/.setupvibe/omarchy/mise/installs/php/8.6.0/bin/composer` e link simbólico em `~/.local/bin/composer` (quando `omarchy.exposePhp` é `true`).

## Guia prático

Confira a versão instalada do Composer:

```bash
composer --version
```

Instale as dependências de um projeto a partir do `composer.lock`:

```bash
composer install
```

Adicione um pacote ao projeto atual:

```bash
composer require monolog/monolog
```

Regenere o autoloader otimizado para produção:

```bash
composer dump-autoload -o
```

Valide a estrutura e as restrições do `composer.json`:

```bash
composer validate
```

## Configuração

O Composer lê configurações globais em `~/.config/composer/config.json` e autenticação em `~/.config/composer/auth.json`. O SetupVibe não altera esses arquivos. Na Omarchy, a chave `omarchy.exposePhp` em `settings.json` controla se o link `~/.local/bin/composer` é exposto no `PATH`.

## Remover

Fora da Omarchy, como o Composer é instalado pelo instalador oficial (`method: installer`), o `remove` recusa a remoção automática e orienta remover o arquivo manualmente (`rm -f ~/.local/bin/composer`). Na Omarchy, o item é `preinstalled` (acompanha o PHP compilado pelo `mise`) e sai junto com a remoção de `php`. Se `laravel-installer` estiver selecionado, o SetupVibe exige `--force`.

```bash
setupvibe linux remove composer --dry-run
```

## Problemas comuns

- **Erro de limite de memória ao resolver dependências grandes:** o `memory_limit` do PHP pode estar baixo se um `php.ini` manual sobrescreveu o padrão `2G` do SetupVibe. Confirme com `php -i | grep memory_limit` ou rode temporariamente com `COMPOSER_MEMORY_LIMIT=-1 composer update`.
- **Falha na verificação de assinatura SHA-384 durante a instalação:** indica resposta incompleta da rede ou alteração momentânea do instalador oficial. Repita `setupvibe linux install composer` após conferir a conexão com `https://composer.github.io/installer.sig`.
- **Na Omarchy, `composer` não aparece no `PATH`:** o `setupvibe omarchy doctor` mostra `omarchy-path-composer`. Ative `setupvibe omarchy config set omarchy.exposePhp true` e rode `setupvibe omarchy install php`.

## Links

- [Site oficial](https://getcomposer.org/)
- [Documentação oficial](https://getcomposer.org/doc/)
- Kits que incluem este item: [Laravel](../../kits/laravel.md)
- Itens relacionados: [PHP](php.md), [Laravel CLI](laravel-installer.md)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [Linux CLI (`install`)](../../../linux/docs/cli.md#bin-install)

Voltar para [Linguagens](README.md) ou para a [documentação principal](../../README.md).
