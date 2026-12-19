# Arquitetura da documentação

## A linha de comando

```text
setupvibe [edição] <command> [subcommand] [argumentos] [options]
```

O primeiro argumento é a edição: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. Ela define a árvore de commands, o catálogo de itens, as telas da TUI e as tools do MCP. Quando a edição é omitida, o binário usa a preferência salva por `setupvibe edition set <edição>`; sem preferência, macOS e Windows usam a edição nativa e os outros sistemas pedem a escolha. Confira a ordem exata em `shared/core/run.ts` antes de escrever sobre ela.

Depois da edição vem o command, que pode ser um grupo com subcommands (`config set`, `qemu vm create`, `ssh key create`). Depois vêm os argumentos posicionais e as options. As options globais valem em qualquer posição.

Por isso a documentação é organizada primeiro por edição e, dentro dela, pela árvore de commands.

## Camadas

| Camada | Onde fica | Responde a | Quem lê |
| --- | --- | --- | --- |
| Porta de entrada | `docs/README.md`, `docs/en/README.md` | por onde começar no GitHub | todos |
| Começar | `docs/comecar/`, `docs/en/getting-started/` | o que é o SetupVibe, como escolher a edição, instalação rápida e primeiro uso | quem chega agora |
| Conceitos | `docs/conceitos/`, `docs/en/concepts/` | como funcionam `mise`, kits, perfis, catálogo, canais e versões, métodos de instalação, shell e `PATH`, configuração, serviço web e MCP | quem quer entender o funcionamento |
| Edições | `docs/edicoes/<edição>/`, `docs/en/editions/<edition>/` | instalação e configuração passo a passo de cada edição, com `README.md`, `instalacao.md` e `configuracao.md` | quem está preparando uma máquina |
| Itens | `docs/itens/<categoria>/<item>.md`, `docs/en/items/<category>/<item>.md` | o que o item faz, edições, versão, método por sistema, onde ficam os arquivos, guia prático, remoção e problemas comuns (com bloco de fatos gerado) | quem consulta ou instala uma ferramenta |
| Kits | `docs/kits/<kit>.md`, `docs/en/kits/<kit>.md` | tutorial de instalação de cada kit item a item (com bloco de fatos gerado) | quem instala um conjunto pronto |
| Comandos | `docs/comandos/README.md`, `docs/en/commands/README.md`, `docs/comandos.md`, `docs/en/commands.md` | índice de todos os commands por edição com âncoras, gramática e options globais | quem escolhe a edição ou busca um command |
| Referência por edição | pasta da edição, oito tópicos, pt-BR e `en/` | o que cada command, tool, tela, chave e código faz nesta edição | pessoas e agentes, pelo binário (`--skill`, `docs`) |
| Guia do usuário | `docs/user/`, ebook por `bun run ebook` | o caminho completo, da instalação à manutenção, com links para as páginas do GitHub | quem lê em formato de livro |

Toda pasta de `docs/` e `docs/en/` tem um `README.md` na raiz para navegação direta pelo GitHub. Os blocos entre `<!-- setupvibe:catalog:start -->` e `<!-- setupvibe:catalog:end -->` nas páginas de `itens/`, `kits/` e `comandos/README.md` (e nos espelhos em inglês) são gerados por `bun run docs:catalog` (`scripts/docs-catalog.ts` e `shared/docs/catalog-pages.ts`).

## Pastas da referência

| Edição | Letra | Pasta | `{{bin}}` |
| --- | --- | --- | --- |
| Remote | R | `remote/docs/` | `setupvibe remote` |
| macOS | M | `platforms/macos/docs/` | `setupvibe macos` |
| Windows | W | `platforms/windows/docs/` | `setupvibe windows` |
| WSL | WS | `platforms/wsl/docs/` | `setupvibe wsl` |
| Omarchy | O | `omarchy/docs/` | `setupvibe omarchy` |
| Linux | L | `linux/docs/` | `setupvibe linux` |
| Server | S | `server/docs/` | `setupvibe server` |

Cada pasta tem `README.md`, `cli.md`, `tui.md`, `mcp.md`, `configuration.md`, `exit-codes.md`, `troubleshooting.md` e `migration.md`, e a cópia em `en/`. Os arquivos são embutidos no binário; `{{bin}}` é trocado pelo comando da edição na hora de imprimir. Os tópicos `inventory` e `reference` de `--skill` são gerados do código e não têm arquivo.

## Fontes no código

| Assunto | Fonte |
| --- | --- |
| Árvore de commands por edição | `shared/core/cli/commands.ts`, `withEdition(id, () => root)` |
| Options globais e tópicos de `--skill` | `shared/core/cli/registry.ts` (`GLOBAL_OPTIONS`, `SKILL_TOPICS`) |
| Edições e capacidades | `shared/core/app/edition.ts`, `platforms/editions.ts` |
| Exit codes | `shared/core/app/exit-codes.ts` |
| Chaves de configuração | `shared/core/config/settings.ts` (`SETTINGS_SCHEMA`) |
| Tools, resources e prompts do MCP | `shared/mcp/tools.ts`, `shared/mcp/edition-operations.ts` |
| Telas da TUI | `shared/core/tui/screens/index.ts` (`availableScreens`) e `shared/tui/` |
| Catálogo de itens | `inventory.json` de cada edição e `shared/ecosystem/` |
| Kits e guias práticos | `shared/bundles.json` e `shared/guides/<item>.json` |
| Gerador de blocos do GitHub | `scripts/docs-catalog.ts` e `shared/docs/catalog-pages.ts` |
| Contrato legível por máquina | `./dist/setupvibe <edição> --opencli` |

## Regra de mudança

- **Command novo ou alterado:** seção em `cli.md` de cada edição que o registra (dois idiomas), linha em `docs/comandos.md` (`docs/en/commands.md`), regeneração de `docs/comandos/README.md` (`docs/en/commands/README.md`) com `bun run docs:catalog`, ajuste nos guias quando muda o caminho do usuário, e spec do Specsfy (`specs/<estado>/NNNN-slug/spec.md`). Um command removido sai dos mesmos lugares.
- **Item ou kit novo ou alterado:** rode `bun run docs:catalog` para criar ou atualizar os blocos gerados em `docs/itens/<categoria>/<item>.md` ou `docs/kits/<kit>.md` (e nos espelhos em `docs/en/`), preencha todas as seções manuais sem `<!-- escrever -->` no mesmo trabalho e confirme com `bun run docs:catalog --check` e `bun run docs:coverage --github`.
