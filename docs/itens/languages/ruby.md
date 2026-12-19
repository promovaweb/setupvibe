# Ruby

<!-- setupvibe:catalog:start -->

**Ruby**: Ruby compilado pelo mise.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `3.4.13` | `exact` | opcional | - |
| `macos` | `3.4.13` | `exact` | opcional | - |
| `omarchy` | `system` | `system` | opcional | - |
| `linux` | `3.4.13` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `ruby@3.4.13` | - | não |
| `debian` | `mise` | `ruby@3.4.13` | - | não |
| `mint` | `mise` | `ruby@3.4.13` | - | não |
| `zorin` | `mise` | `ruby@3.4.13` | - | não |
| `arch` | `mise` | `ruby@3.4.13` | - | não |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `ruby@3.4.13` | - | não |
| `macos` | `mise` | `ruby@3.4.13` | - | não |
| `wsl` | `mise` | `ruby@3.4.13` | - | não |

- **Dependências:** [Build dependencies](../system/build-deps.md)
- **Verificação:** (`remote`, `macos`, `linux`) `ruby --version` (saída esperada: `3.4.13`); (`omarchy`) `ruby --version`
- **Kits:** [Ruby e Rails](../../kits/ruby.md)
- **Links oficiais:** [Site oficial](https://www.ruby-lang.org/), [Documentação oficial](https://www.ruby-lang.org/en/documentation/)

<!-- setupvibe:catalog:end -->

## O que é

Ruby é uma linguagem dinâmica orientada a objetos usada no ecossistema Ruby on Rails, scripts de automação e ferramentas de desenvolvimento. Ela está no SetupVibe compilada pelo `mise` na versão exata `3.4.13`, substituindo gerenciadores antigos como `rbenv`.

## Como o SetupVibe instala

O Ruby exige [Build dependencies](../system/build-deps.md) antes da instalação nas edições gerenciadas pelo `mise` (em Windows nativo é `unsupported` porque o Ruby roda dentro do WSL):

- Em **Linux, macOS e WSL** (`linux`, `remote`, `macos`): executa `mise use --global --yes ruby@3.4.13` com `MISE_LOCKFILE=false`, sem `sudo`. O `mise` compila o Ruby a partir do código-fonte usando os compiladores e bibliotecas (`libyaml`, `openssl`, `readline`, `zlib`) de `build-deps`.
- Na **Omarchy** (`omarchy`): o método é `preinstalled` (`policy: system`), pois o Ruby já vem gerenciado pela distribuição.

O `verify` executa `ruby --version` esperando `3.4.13` fora da Omarchy. Numa segunda execução, se `ruby --version` já passar, o SetupVibe pula a compilação.

```bash
setupvibe linux install ruby --dry-run
```

## Onde ficam os arquivos

- **`linux`, `remote` e `macos`:** instalação em `~/.local/share/mise/installs/ruby/3.4.13/` e shims (`ruby`, `gem`, `irb`, `rake`) em `~/.local/share/mise/shims/`.
- **`omarchy`:** gerenciado pela distribuição.

## Guia prático

Confira a versão ativa do Ruby:

```bash
ruby --version
```

Execute uma expressão Ruby rápida no terminal:

```bash
ruby -e 'puts "olá"'
```

Abra o console interativo do Ruby:

```bash
irb
```

Inspecione os caminhos de instalação de gems e do interpretador:

```bash
gem env
```

## Configuração

O comportamento do `gem` pode ser ajustado em `~/.gemrc`. O SetupVibe não grava `~/.gemrc`. Para trocar a versão global do Ruby pelo `mise`, use `setupvibe <edição> languages set ruby <versão>`.

## Remover

Fora da Omarchy, o `remove` executa `mise unuse --global --yes ruby`. Se `bundler` estiver selecionado, o SetupVibe bloqueia a remoção sem `--force`. Na Omarchy (`preinstalled`), o `remove` recusa a remoção.

```bash
setupvibe linux remove ruby --dry-run
```

## Problemas comuns

- **Instalação antiga do `rbenv` do SetupVibe 1 em `~/.rbenv`:** o `setupvibe linux doctor` reporta `legacy-rbenv` e `other-ruby`. Depois de confirmar que o Ruby pelo `mise` funciona, remova `~/.rbenv` com `rm -rf ~/.rbenv`.
- **Compilação do Ruby falha por falta de `libyaml` ou `openssl`:** ocorre se `build-deps` não foi concluído. Confirme com `setupvibe linux doctor` e rode `setupvibe linux init` antes de tentar `setupvibe linux install ruby` de novo.

## Links

- [Site oficial](https://www.ruby-lang.org/)
- [Documentação oficial](https://www.ruby-lang.org/en/documentation/)
- Kits que incluem este item: [Ruby e Rails](../../kits/ruby.md)
- Itens relacionados: [Build dependencies](../system/build-deps.md), [Bundler](bundler.md), [Ruby on Rails](rails.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [Linux CLI (`install`)](../../../linux/docs/cli.md#bin-install), [Linux CLI (`languages`)](../../../linux/docs/cli.md#bin-languages)

Voltar para [Linguagens](README.md) ou para a [documentação principal](../../README.md).
