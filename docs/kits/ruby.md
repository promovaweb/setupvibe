# Ruby e Rails

<!-- setupvibe:catalog:start -->

**Ruby e Rails**: Ambiente Ruby pelo mise pronto para web com Bundler e Ruby on Rails.

- **Edições:** `linux`, `remote`, `macos`, `omarchy`

| Ordem | Item | Categoria | Edições |
| --- | --- | --- | --- |
| 1 | [Ruby](../itens/languages/ruby.md) | Linguagens | `linux`, `remote`, `macos`, `omarchy` |
| 2 | [Bundler](../itens/languages/bundler.md) | Linguagens | `linux`, `remote`, `macos` |
| 3 | [Ruby on Rails](../itens/languages/rails.md) | Linguagens | `linux`, `remote`, `macos` |

<!-- setupvibe:catalog:end -->

## Para quem é

O kit `ruby` prepara o interpretador Ruby compilado pelo `mise` no espaço do usuário junto com o Bundler para gerenciamento de dependências e o framework Ruby on Rails (`rails`). Ele isola Ruby e suas gems do sistema operacional, dispensando `sudo` ao instalar gems de projeto.

É indicado para pessoas desenvolvedoras que criam ou mantêm aplicações web e APIs em Ruby e Ruby on Rails.

## Antes de começar

- **Edições aceitas:** `linux`, `remote`, `macos` e `omarchy`.
- **Pré-requisito do SetupVibe:** execute `setupvibe <edição> init` para garantir `build-deps` e o `mise`.
- **Permissões, tempo e disco:** a compilação do Ruby pelo `mise` leva alguns minutos e usa bibliotecas de compilação do sistema (`build-deps`). Depois do Ruby compilado, `bundler` e `rails` são instalados como gems no espaço do usuário, sem `sudo`.
- **Diferença por edição:** na `omarchy`, o kit inclui apenas `ruby` (gerenciado no ambiente da edição); `bundler` e `rails` entram nas edições `linux`, `remote` e `macos`.

## Passo a passo

Os exemplos abaixo usam `linux`. Troque por `remote`, `macos` ou `omarchy` conforme a sua máquina.

### 1. Inspecione o kit

```bash
setupvibe linux bundle show ruby
```

Você verá a descrição do kit, os itens aplicáveis à edição ativa e as versões fixadas de Ruby, Bundler e Rails.

### 2. Simule a instalação com `--dry-run`

```bash
setupvibe linux bundle install ruby --dry-run
```

O comando mostra a compilação do Ruby pelo `mise` seguida da instalação das gems `bundler` e `rails` via `mise exec -- gem install`, sem alterar nada na máquina.

### 3. Leia o plano

Confira a ordem e a função de cada item:

- [Ruby](../itens/languages/ruby.md): compila e instala o interpretador Ruby via `mise` no espaço do usuário.
- [Bundler](../itens/languages/bundler.md): instala a gem `bundler` para gerenciar o `Gemfile` e as dependências de cada projeto.
- [Ruby on Rails](../itens/languages/rails.md): instala o framework e o CLI `rails` (`rails new`, `rails server`).

### 4. Instale o kit (com `--exclude` opcional)

```bash
setupvibe linux bundle install ruby
```

Se você precisa apenas de Ruby e Bundler para scripts ou outra biblioteca sem o framework Rails, deixe o `rails` de fora:

```bash
setupvibe linux bundle install ruby --exclude rails
```

### 5. Abra um shell novo

Abra uma nova janela de terminal ou rode `exec zsh` para carregar os shims do `mise` no `PATH`.

### Pela TUI e pela interface web

- **Na TUI:** abra `setupvibe`, entre em **Inventário** (`1`), selecione **Ruby e Rails** na visão **Pacotes** e pressione `Enter`. Desmarque com `espaço` qualquer item que não quiser instalar e pressione `i` para confirmar.
- **Na interface web** (`linux`, `remote` e `omarchy`): acesse **Inventário** (`/inventory`) na aba **Kits**, clique em **Detalhes** no cartão **Ruby e Rails** (`/inventory/kit-ruby`), ajuste as chaves e clique em **Instalar**.

## Conferir

Valide o inventário e o estado do ambiente:

```bash
setupvibe linux check
setupvibe linux doctor
```

Confirme as versões e gere uma aplicação Rails de teste em `/tmp`:

```bash
ruby -v
bundle -v
rails -v
rails new /tmp/teste-rails --minimal --skip-bundle
```

Remova `/tmp/teste-rails` após confirmar que o esqueleto da aplicação foi criado sem erros.

## Remover

Remova os itens individualmente, começando pela prévia com `--dry-run`. Remova primeiro as gems (`rails`, `bundler`) e depois o `ruby`:

```bash
setupvibe linux remove rails --dry-run
setupvibe linux remove rails bundler ruby
```

**O que fica na máquina:** aplicações Rails criadas, caches de gems baixadas em `~/.gem` ou `vendor/bundle` dos projetos e o Ruby nativo do sistema operacional, se houver.

## Problemas comuns

- **A compilação do Ruby falha por falta de `libyaml`, `openssl` ou `zlib`:** faltam cabeçalhos de compilação no sistema. Confirme com `setupvibe linux check` e reinstale `setupvibe linux install build-deps` antes de repetir `setupvibe linux install ruby`.
- **`ruby -v` ainda retorna `/usr/bin/ruby` do sistema operacional:** os shims do `mise` ainda não precedem `/usr/bin` no `PATH`. Confirme com `which -a ruby`, abra um shell novo ou rode `setupvibe linux doctor --fix`.
- **Erro `Gem::FilePermissionError` ao rodar `gem install`:** o comando está chamando o `gem` do sistema em vez do `mise`. Confirme com `which gem` e execute via shims do `mise` ou `mise exec -- gem install <gem>`.

Veja também [Kits](../conceitos/kits.md) e [mise](../conceitos/mise.md). Voltar para o [índice de kits](README.md) ou para a [documentação principal](../README.md).
