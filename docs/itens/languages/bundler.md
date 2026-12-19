# Bundler

<!-- setupvibe:catalog:start -->

**Bundler**: Gerenciador de dependências do Ruby.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `4.0.24` | `exact` | opcional | - |
| `macos` | `4.0.24` | `exact` | opcional | - |
| `linux` | `4.0.24` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `gem` | `bundler` | - | não |
| `debian` | `gem` | `bundler` | - | não |
| `mint` | `gem` | `bundler` | - | não |
| `zorin` | `gem` | `bundler` | - | não |
| `arch` | `gem` | `bundler` | - | não |
| `bluefin` | `gem` | `bundler` | - | não |
| `macos` | `gem` | `bundler` | - | não |
| `wsl` | `gem` | `bundler` | - | não |

- **Dependências:** [Ruby](./ruby.md)
- **Verificação:** `bundle --version` (saída esperada: `4.0.24`)
- **Kits:** [Ruby e Rails](../../kits/ruby.md)
- **Links oficiais:** [Site oficial](https://bundler.io/), [Documentação oficial](https://bundler.io/docs.html)

<!-- setupvibe:catalog:end -->

## O que é

O Bundler gerencia dependências de projetos Ruby garantindo que todas as máquinas instalem exatamente as gems e versões registradas no `Gemfile.lock`. Ele está no SetupVibe na versão exata `4.0.24` como base para o [Ruby on Rails](rails.md) e projetos Ruby.

## Como o SetupVibe instala

O Bundler depende de [Ruby](ruby.md) e é instalado nas edições `linux`, `remote` e `macos` usando `method: gem`, sem `sudo` (em Windows nativo é `unsupported` porque o Ruby roda dentro do WSL):

- Executa `mise exec -- gem install bundler -v 4.0.24 --no-document`, instalando a gem dentro da versão ativa do Ruby gerenciada pelo `mise`.

O `verify` executa `bundle --version` esperando `4.0.24`. Numa segunda execução, se `bundle --version` já retornar a versão esperada, o SetupVibe pula a instalação, salvo com `--force`.

```bash
setupvibe linux install bundler --dry-run
```

## Onde ficam os arquivos

- **Gem instalada:** pasta de gems da versão ativa do Ruby em `~/.local/share/mise/installs/ruby/3.4.13/lib/ruby/gems/`.
- **Shims:** `~/.local/share/mise/shims/bundle` e `~/.local/share/mise/shims/bundler`.

## Guia prático

Confira a versão ativa do Bundler:

```bash
bundle --version
```

Crie um `Gemfile` inicial no diretório do projeto:

```bash
bundle init
```

Adicione uma gem ao `Gemfile` e instale-a:

```bash
bundle add rake
```

Verifique se todas as gems do `Gemfile.lock` estão satisfeitas:

```bash
bundle check
```

Execute um comando usando as versões travadas no `Gemfile.lock`:

```bash
bundle exec rake --version
```

## Configuração

O Bundler salva preferências globais em `~/.bundle/config` (ou por projeto em `.bundle/config`). O SetupVibe não grava arquivos de configuração do Bundler, e nenhuma chave de `settings.json` altera esse item.

## Remover

O `remove` executa `mise exec -- gem uninstall bundler --all --executables --ignore-dependencies`. Se `rails` estiver selecionado, o SetupVibe bloqueia a remoção sem `--force`.

```bash
setupvibe linux remove bundler --dry-run
```

## Problemas comuns

- **`bundle --version` retorna outra versão em vez de `4.0.24`:** um `Gemfile.lock` no diretório atual pode pedir outra versão do Bundler, ou o shim precisa ser atualizado. Rode `mise reshim` e teste em uma pasta sem `Gemfile.lock`.
- **Erro ao instalar gem com extensão nativa via `bundle install`:** falta biblioteca de desenvolvimento da gem (como `libpq-dev` para `pg`). Instale a biblioteca nativa necessária ou rode `setupvibe linux init` para garantir `build-deps`.

## Links

- [Site oficial](https://bundler.io/)
- [Documentação oficial](https://bundler.io/docs.html)
- Kits que incluem este item: [Ruby e Rails](../../kits/ruby.md)
- Itens relacionados: [Ruby](ruby.md), [Ruby on Rails](rails.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [Linux CLI (`install`)](../../../linux/docs/cli.md#bin-install)

Voltar para [Linguagens](README.md) ou para a [documentação principal](../../README.md).
