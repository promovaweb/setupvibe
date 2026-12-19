# Ruby on Rails

<!-- setupvibe:catalog:start -->

**Ruby on Rails**: Framework Rails e o comando `rails`.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `8.1.4.1` | `exact` | opcional | - |
| `macos` | `8.1.4.1` | `exact` | opcional | - |
| `linux` | `8.1.4.1` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `gem` | `rails` | - | não |
| `debian` | `gem` | `rails` | - | não |
| `mint` | `gem` | `rails` | - | não |
| `zorin` | `gem` | `rails` | - | não |
| `arch` | `gem` | `rails` | - | não |
| `bluefin` | `gem` | `rails` | - | não |
| `macos` | `gem` | `rails` | - | não |
| `wsl` | `gem` | `rails` | - | não |

- **Dependências:** [Bundler](./bundler.md)
- **Verificação:** `rails --version` (saída esperada: `8.1.4.1`)
- **Kits:** [Ruby e Rails](../../kits/ruby.md)
- **Links oficiais:** [Site oficial](https://rubyonrails.org/), [Documentação oficial](https://guides.rubyonrails.org/)

<!-- setupvibe:catalog:end -->

## O que é

Ruby on Rails é o framework web full-stack em Ruby para construir aplicações com banco de dados, rotas, migrações e testes integrados. Ele está no SetupVibe na versão exata `8.1.4.1`, pronto para criar projetos novos com `rails new`.

## Como o SetupVibe instala

O Rails depende de [Bundler](bundler.md) (e, por extensão, de [Ruby](ruby.md)) e é instalado nas edições `linux`, `remote` e `macos` pelo método `gem`, sem `sudo` (em Windows nativo é `unsupported` porque o Ruby roda dentro do WSL):

- Executa `mise exec -- gem install rails -v 8.1.4.1 --no-document`, gravando a gem e o executável `rails` dentro da versão ativa do Ruby no `mise`.

O `verify` executa `rails --version` esperando `8.1.4.1`. Numa segunda execução, se `rails --version` já retornar a versão esperada, o SetupVibe pula a instalação, salvo quando `--force` é informado.

```bash
setupvibe linux install rails --dry-run
```

## Onde ficam os arquivos

- **Gem instalada:** `~/.local/share/mise/installs/ruby/3.4.13/lib/ruby/gems/`.
- **Shim:** `~/.local/share/mise/shims/rails`.

## Guia prático

Confira a versão instalada do Rails:

```bash
rails --version
```

Crie uma nova aplicação Rails:

```bash
rails new blog
```

Inicie o servidor de desenvolvimento dentro da pasta do projeto:

```bash
cd blog
bin/rails server
```

Rode as migrações pendentes do banco de dados:

```bash
bin/rails db:migrate
```

Abra o console interativo da aplicação:

```bash
bin/rails console
```

## Configuração

A configuração de cada aplicação Rails fica dentro do próprio projeto (`config/application.rb`, `config/database.yml`, `config/environments/`). O SetupVibe não grava arquivos de configuração do Rails, e nenhuma chave de `settings.json` altera esse item.

## Remover

O `remove` executa `mise exec -- gem uninstall rails --all --executables --ignore-dependencies`. Ruby e Bundler continuam instalados.

```bash
setupvibe linux remove rails --dry-run
```

## Problemas comuns

- **Comando `rails` não encontrado logo após instalar:** o shim do `mise` ainda não foi atualizado ou o bloco do shell não está carregado. Rode `mise reshim` e confirme com `which rails`.
- **Erro ao criar projeto com PostgreSQL (`rails new app -d postgresql`):** a gem `pg` precisa dos cabeçalhos do PostgreSQL (`libpq-dev` em Debian/Ubuntu ou `libpq` no macOS). Instale esse pacote (ou o item `php-build-deps`, que já o inclui) e rode `bundle install`.

## Links

- [Site oficial](https://rubyonrails.org/)
- [Guias oficiais](https://guides.rubyonrails.org/)
- Kits que incluem este item: [Ruby e Rails](../../kits/ruby.md)
- Itens relacionados: [Ruby](ruby.md), [Bundler](bundler.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [Linux CLI (`install`)](../../../linux/docs/cli.md#bin-install)

Voltar para [Linguagens](README.md) ou para a [documentação principal](../../README.md).
