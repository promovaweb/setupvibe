# Laravel CLI

<!-- setupvibe:catalog:start -->

**Laravel CLI**: CLI oficial do Laravel (`laravel new`, `dev`, `artisan`).

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `0.5.5` | `exact` | opcional | - |
| `macos` | `0.5.5` | `exact` | opcional | - |
| `omarchy` | `0.5.5` | `exact` | opcional | - |
| `linux` | `0.5.5` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `github:laravel/cli-releases@0.5.5` | - | não |
| `debian` | `mise` | `github:laravel/cli-releases@0.5.5` | - | não |
| `mint` | `mise` | `github:laravel/cli-releases@0.5.5` | - | não |
| `zorin` | `mise` | `github:laravel/cli-releases@0.5.5` | - | não |
| `arch` | `mise` | `github:laravel/cli-releases@0.5.5` | - | não |
| `omarchy` | `mise` | `github:laravel/cli-releases@0.5.5` | - | não |
| `bluefin` | `mise` | `github:laravel/cli-releases@0.5.5` | - | não |
| `macos` | `mise` | `github:laravel/cli-releases@0.5.5` | - | não |
| `wsl` | `mise` | `github:laravel/cli-releases@0.5.5` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** (`remote`, `macos`, `linux`) `laravel --version` (saída esperada: `Laravel CLI 0.5.5`); (`omarchy`) `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'github:laravel/cli-releases@0.5.5' -- laravel --version` (saída esperada: `Laravel CLI 0.5.5`)
- **Kits:** [Laravel PHP](../../kits/laravel-php.md), [Laravel Go](../../kits/laravel-go.md), [Laravel Rust](../../kits/laravel-rust.md)
- **Links oficiais:** [Site oficial](https://laravel.com/), [Documentação oficial](https://laravel.com/docs/installation)

<!-- setupvibe:catalog:end -->

## O que é

O Laravel CLI (`laravel`) é a ferramenta oficial de linha de comando do Laravel para criar projetos novos e coordenar o ambiente local de desenvolvimento. No SetupVibe, o item `laravel-installer` instala o Laravel CLI `0.5.5` diretamente das releases oficiais (`github:laravel/cli-releases`) pelo `mise`, substituindo na migração da spec 0081 o antigo pacote `laravel/installer` do Composer.

## Como o SetupVibe instala

O item roda sem `sudo` nas edições `linux`, `remote`, `macos` e `omarchy` (em Windows nativo é `unsupported`), sem exigir PHP nem Composer para a instalação do binário (o CLI cria projetos em PHP com `--php`, em Go com `--go` e em Rust com `--rust`):

- **Limpeza do pacote legado (antes da instalação):** o passo `laravel-installer:composer-cleanup` verifica se o antigo `laravel/installer` está instalado no Composer global (`composer global show laravel/installer`) e, se estiver, executa `composer global remove --no-interaction laravel/installer` (passo opcional que não falha a instalação). Isso evita que o binário antigo ganhe precedência no `PATH`.
- **Em `linux`, `remote` e `macos`:** executa `mise use --global --yes github:laravel/cli-releases@0.5.5` com `MISE_LOCKFILE=false`.
- **Na `omarchy`:** executa `mise install --yes github:laravel/cli-releases@0.5.5` em `MISE_DATA_DIR=~/.setupvibe/omarchy/mise`. Enquanto `omarchy.exposePhp` estiver ativo (padrão `true`), o passo `laravel-installer:link` cria `~/.local/bin/laravel` apontando para o binário do `mise` isolado e substitui qualquer link antigo que apontava para `vendor/bin` do Composer.

O `verify` executa `laravel --version` (ou via `mise exec` no diretório isolado na Omarchy) esperando `Laravel CLI 0.5.5`. Numa segunda execução, o passo de limpeza é pulado quando o pacote antigo não existe e a instalação é pulada quando `verify` já passa.

```bash
setupvibe linux install laravel-installer --dry-run
```

## Onde ficam os arquivos

- **`linux`, `remote` e `macos`:** binário em `~/.local/share/mise/installs/github-laravel-cli-releases/0.5.5/` e shim em `~/.local/share/mise/shims/laravel`.
- **`omarchy`:** binário em `~/.setupvibe/omarchy/mise/installs/github-laravel-cli-releases/0.5.5/` e link simbólico em `~/.local/bin/laravel` (quando `omarchy.exposePhp` é `true`).

## Guia prático

Confira a versão instalada do Laravel CLI:

```bash
laravel --version
```

Crie uma nova aplicação Laravel com o assistente interativo de starter kits e banco de dados:

```bash
laravel new blog
```

Inicie o servidor local de desenvolvimento dentro da pasta do projeto:

```bash
cd blog
laravel dev
```

Veja todos os subcomandos disponíveis no Laravel CLI:

```bash
laravel list
```

## Configuração

O Laravel CLI não exige arquivo de configuração gerenciado pelo SetupVibe. Na edição `omarchy`, a chave `omarchy.exposePhp` em `settings.json` (padrão `true`) controla se `~/.local/bin/laravel` é criado ou removido pelo SetupVibe.

## Remover

O `remove` remove `github:laravel/cli-releases` do `mise` (`mise unuse --global --yes github:laravel/cli-releases`). Na Omarchy, remove `github:laravel/cli-releases@0.5.5` de `~/.setupvibe/omarchy/mise` e apaga o link `~/.local/bin/laravel` apenas se ele apontar para o diretório isolado do SetupVibe ou para o `vendor/bin` do Composer. PHP e Composer continuam instalados.

```bash
setupvibe linux remove laravel-installer --dry-run
```

## Problemas comuns

- **`laravel --version` mostra o texto antigo (`Laravel Installer`) em vez de `Laravel CLI 0.5.5`:** um binário legado ainda está à frente no `PATH` (em `~/.config/composer/vendor/bin` ou `~/.composer/vendor/bin`). Confirme com `which -a laravel` e rode `composer global remove laravel/installer` seguido de `setupvibe linux install laravel-installer --force`.
- **Na Omarchy, `laravel` não aparece no `PATH`:** o `setupvibe omarchy doctor` reporta `omarchy-path-laravel-installer`. Ative `setupvibe omarchy config set omarchy.exposePhp true` e rode `setupvibe omarchy install laravel-installer`.
- **Limite de requisições da API do GitHub ao baixar pelo `mise`:** em redes compartilhadas sem token, o download de `github:laravel/cli-releases` pode receber HTTP 403. Autentique no `gh` ou exporte `GITHUB_TOKEN` antes de repetir `setupvibe linux install laravel-installer`.

## Links

- [Site oficial](https://laravel.com/)
- [Documentação oficial de instalação](https://laravel.com/docs/installation)
- Kits que incluem este item: [Laravel PHP](../../kits/laravel-php.md), [Laravel Go](../../kits/laravel-go.md), [Laravel Rust](../../kits/laravel-rust.md)
- Itens relacionados: [PHP](php.md), [Composer](composer.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [Linux CLI (`install`)](../../../linux/docs/cli.md#bin-install)

Voltar para [Linguagens](README.md) ou para a [documentação principal](../../README.md).
