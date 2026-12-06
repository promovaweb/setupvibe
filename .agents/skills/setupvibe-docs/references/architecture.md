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
| Referência por edição | pasta da edição, oito tópicos, pt-BR e `en/` | o que cada command, tool, tela, chave e código faz nesta edição | pessoas e agentes, pelo binário (`--skill`, `docs`) |
| Mapa entre edições | `docs/comandos.md`, `docs/en/commands.md` | a gramática, as options globais e onde cada command existe | quem escolhe a edição ou compara |
| Guias por edição | `docs/guias/<edição>.md` | como chegar à máquina pronta, por tarefas | quem está instalando |
| Guia do usuário | `docs/user/`, ebook por `bun run ebook` | o caminho completo, da instalação à manutenção | quem está aprendendo |
| Porta de entrada | `docs/README.md` | por onde começar | todos |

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
| Contrato legível por máquina | `./dist/setupvibe <edição> --opencli` |

## Regra de mudança

Um command novo ou alterado passa por: seção em `cli.md` de cada edição que o registra (dois idiomas), linha no mapa, guia quando muda o caminho do usuário, e a spec do Specsfy que cobre a mudança (`specs/<estado>/NNNN-slug/spec.md`, com as skills `specsfy-*`). Um command removido sai dos mesmos lugares.
