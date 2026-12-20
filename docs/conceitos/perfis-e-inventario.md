# Perfis e inventário

O inventário é o catálogo versionado em JSON que descreve tudo o que cada edição instala, confere e remove. Os arquivos-fonte são `linux/inventory.json` (base de desenvolvimento compartilhada por `linux`, `remote`, `macos`, `windows` e `wsl`), `server/inventory.json` e `omarchy/inventory.json`, validados pelo schema `shared/inventory.schema.json`. O catálogo completo tem 99 itens distintos em 10 categorias.

## O que cada item declara

Cada entrada do inventário contém:

- **Identidade e categoria:** `id`, `name`, `category`, `description`, `details`, `homepage` e `docs`.
- **Versão e política (`versionPolicy`):** `exact` (versão exata fixada), `series` (série principal de pacote nativo), `minimum` (piso mínimo de ferramenta autoatualizável), `commit` (hash de commit Git), `repository` (versão do repositório oficial fixado por chave), `distro` (versão entregue pela distribuição), `managed` (instalador oficial decide) ou `system` (configuração sem número de versão).
- **Seleção e flags:** `default` (marcado por padrão na TUI), `initOnly` (instalado apenas pelo `init`), `securityModule` (parte do módulo de segurança), `flags` (`gui`, `service`, `port`) e `requires` (dependências instaladas antes).
- **Instalação por sistema (`install`):** regras resolvidas do mais específico para o mais geral (`ubuntu`, `debian`, `mint`, `zorin`, `arch`, `omarchy`, `bluefin`, `macos`, `windows`, `wsl`, depois `debian-family`, `arch-family`, `linux`, `unix` e `all`).
- **Verificação (`verify`):** comando que comprova se o item está presente e saída esperada (`expect`, que aceita substring, regex começando com `^` ou piso `>=versão`).

## Perfis por edição

Perfis definem conjuntos prontos para `setupvibe <edição> auto --profile <perfil>`.

| Edição | Perfis disponíveis | Total de itens no catálogo |
| --- | --- | --- |
| `remote` | `essencial`, `remoto` | 88 |
| `macos` | `essencial`, `remoto` | 86 |
| `windows` | `essencial` | 17 |
| `wsl` | `essencial`, `remoto` | 1 |
| `omarchy` | `essencial`, `remoto` | 56 |
| `linux` | `essencial`, `remoto` | 85 |
| `server` | `essencial` | 45 |

Um perfil pode estender outro com `extends`. O perfil `essencial` é a seleção padrão e traz `node`, `go`, `python`, `uv`, `tailscale` e `docker` (com Docker Swarm ativo e rede `network_swarm_public`) em toda edição cujo inventário oferece cada item. No Windows, o Docker roda dentro do WSL e fica de fora sem erro. Além dos perfis, `auto` aceita `--profile none` combinado com `--only <itens>` ou `--exclude <itens>` para montar seleções sob medida.

PHP e Composer entram pelo kit [Laravel PHP](../kits/laravel-php.md) quando o projeto usa essa stack.

## Estado e seleção da máquina

O SetupVibe grava em `~/.setupvibe/selection.json` os itens escolhidos para a máquina e consulta cada item instalado para classificá-lo em `list` e `check`:

- **instalado (`installed`):** o comando de `verify` passa e bate com o esperado.
- **outro gerenciador (`other`):** o binário existe no sistema fora das pastas gerenciadas pelo SetupVibe e pelo `mise`.
- **ausente (`missing`):** o item não foi encontrado ou a versão está abaixo do esperado.

```bash
setupvibe linux list
setupvibe linux show php
setupvibe linux check --json
setupvibe linux --skill inventory
```

## Onde continuar

- Explore todos os itens por categoria em [Itens do catálogo](../itens/README.md).
- Entenda como os kits agrupam itens em [Kits](kits.md) e como cada item é instalado em [Métodos de instalação](metodos-de-instalacao.md).
- Consulte os commands `list`, `show`, `install`, `check` e `auto` no [índice de commands](../comandos/README.md).

Voltar para [Conceitos](README.md) ou para a [documentação principal](../README.md).
