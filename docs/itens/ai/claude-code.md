# Claude Code

<!-- setupvibe:catalog:start -->

**Claude Code**: Agente de código da Anthropic, pelo instalador nativo oficial, que se atualiza sozinho.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `2.1.322` | `minimum` | padrão | `essencial`, `remoto` |
| `macos` | `2.1.322` | `minimum` | padrão | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | padrão | `essencial`, `remoto` |
| `linux` | `2.1.322` | `minimum` | padrão | `essencial`, `remoto` |
| `server` | `2.1.322` | `minimum` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `installer` | `https://claude.ai/install.sh` | `none-official` | não |
| `debian` | `installer` | `https://claude.ai/install.sh` | `none-official` | não |
| `mint` | `installer` | `https://claude.ai/install.sh` | `none-official` | não |
| `zorin` | `installer` | `https://claude.ai/install.sh` | `none-official` | não |
| `arch` | `installer` | `https://claude.ai/install.sh` | `none-official` | não |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `installer` | `https://claude.ai/install.sh` | `none-official` | não |
| `macos` | `installer` | `https://claude.ai/install.sh` | `none-official` | não |
| `wsl` | `installer` | `https://claude.ai/install.sh` | `none-official` | não |

- **Dependências:** Nenhuma.
- **Verificação:** (`remote`, `macos`, `linux`, `server`) `claude --version` (saída esperada: `>=2.1.322`); (`omarchy`) `claude --version`
- **Kits:** [IA](../../kits/ai.md)
- **Links oficiais:** [Site oficial](https://claude.com/claude-code), [Documentação oficial](https://docs.claude.com/en/docs/claude-code/overview)

<!-- setupvibe:catalog:end -->

## O que é

O Claude Code é o agente de código da Anthropic para o terminal. Ele lê o repositório, propõe e aplica edições, executa comandos mediante permissão e suporta servidores MCP e skills. Vem selecionado por padrão nos perfis `essencial` e `remoto` das edições Linux, macOS, Omarchy, Remote e Server.

## Como o SetupVibe instala

- **`linux`, `remote`, `macos` e `server`:** baixa o instalador nativo oficial `https://claude.ai/install.sh` em `~/.setupvibe/tmp/claude-code-installer` e o executa com `bash`, sem sudo (política `minimum`, porque o binário se atualiza sozinho).
- **`omarchy`:** marcado como `preinstalled` (`system`).
- **Versão, verificação e idempotência:** a política `minimum` exige `>=2.1.322` no `verify` (`claude --version`; na Omarchy, apenas `claude --version`). Se a máquina já tiver essa versão ou superior, novas execuções pulam o passo.

```bash
setupvibe linux install claude-code --dry-run
```

## Onde ficam os arquivos

- **Binário nativo:** `~/.local/bin/claude` (gerenciado pelo instalador oficial da Anthropic).
- **Configuração e sessões do usuário:** `~/.claude/settings.json`, `~/.claude/` (skills, hooks e histórico) e `~/.claude.json`.
- **Regras por projeto:** `CLAUDE.md` na raiz do repositório.

## Guia prático

Confira a versão instalada:

```bash
claude --version
```

Abra uma sessão interativa na raiz do projeto (na primeira execução, o comando guia o login na sua conta Anthropic ou via `ANTHROPIC_API_KEY`):

```bash
claude
```

Execute uma tarefa pontual sem entrar no modo interativo:

```bash
claude -p "resuma a arquitetura deste repositório"
```

Atualize o binário nativo pelo atualizador interno:

```bash
claude update
```

## Configuração

O login acontece na primeira execução de `claude` (via navegador/OAuth da conta Claude ou variável `ANTHROPIC_API_KEY`), gravando estado em `~/.claude.json` e preferências em `~/.claude/settings.json`. O SetupVibe não altera suas credenciais nem seus arquivos de configuração do Claude Code; o bloco de shell do SetupVibe pode expor o alias `cco` quando os aliases de agentes estão habilitados.

## Remover

```bash
setupvibe linux remove claude-code --dry-run
```

Por usar o instalador oficial do fornecedor (`installer`), `remove` informa que a desinstalação segue o procedimento do fabricante (remover `~/.local/bin/claude` e, se quiser apagar o estado local, `~/.claude/` e `~/.claude.json`). Na Omarchy o item é `preinstalled` e não é removido pelo SetupVibe.

## Problemas comuns

- **`claude: command not found` logo após instalar:** `~/.local/bin` não está no `PATH` da sessão atual. Rode `exec $SHELL -l` ou confira com `setupvibe linux doctor`.
- **Falha de login em máquina remota sem navegador:** use a URL exibida no terminal para concluir o OAuth em outra máquina, ou exporte `ANTHROPIC_API_KEY` no ambiente.
- **Versão abaixo do piso do catálogo:** rode `claude update` ou `setupvibe linux install claude-code --force`.

## Links

- [Site oficial do Claude Code](https://claude.com/claude-code) e [Documentação oficial](https://docs.claude.com/en/docs/claude-code/overview)
- Kit: [IA](../../kits/ai.md)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md), [Shell e PATH](../../conceitos/shell-e-path.md)
- Referência CLI: [Linux](../../../linux/docs/cli.md), [Remote](../../../remote/docs/cli.md)

Voltar para [IA](README.md) ou para a [documentação principal](../../README.md).
