# SetupVibe 2 para macOS

A edição macOS prepara um Mac para desenvolvimento com um binário só. Ela confere e instala o kit nativo do sistema (Command Line Tools, Git, Zsh, mise, Starship, Homebrew e o app Tailscale), instala o inventário de linguagens, ferramentas e agentes de IA e mantém o shell configurado. Roda no macOS 12 ou mais novo, em Intel e Apple Silicon, na conta da sessão, nunca como root.

## Instalar

```bash
curl --proto '=https' --tlsv1.2 -fsSL https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh | sh -s -- macos
```

O instalador grava o binário em `~/.local/bin`, tira o atributo de quarentena e confere o `SHA256SUMS`. Depois:

```bash
setupvibe macos init --dry-run          # mostra o que falta no kit
setupvibe macos init --allow-elevation  # instala Command Line Tools, Homebrew e Tailscale
setupvibe macos auto --profile essencial --dry-run
setupvibe edition set macos             # dispensa o prefixo nas próximas execuções
setupvibe                               # abre a TUI
```

## Manuais

| Arquivo | Conteúdo |
| --- | --- |
| [cli.md](cli.md) | cada command, com sintaxe, options, saída, efeitos, permissões, recusas, limites e exemplos |
| [tui.md](tui.md) | módulos da interface de terminal e as teclas de cada um |
| [mcp.md](mcp.md) | tools, resources e prompt do servidor MCP |
| [configuration.md](configuration.md) | arquivos de estado, chaves de `settings.json`, cofre e variáveis `SETUPVIBE_*` |
| [exit-codes.md](exit-codes.md) | o que cada exit code significa no Mac e o que fazer |
| [troubleshooting.md](troubleshooting.md) | problemas comuns no macOS e como resolver |
| [migration.md](migration.md) | como sair do SetupVibe 1 ou de uma versão anterior do SetupVibe 2 para a edição macOS |

O binário traz o mesmo conteúdo: `setupvibe macos --skill` ou `setupvibe macos docs <topic>`.

## O que muda em relação à base comum

- `init`, `doctor` e `ssh` são nativos do macOS: unidades com sondagem e reparo, sem criar contas nem regras de sudo.
- Não há `user`, `security` nem `qemu`. A conta é a da sessão; contas e firewall ficam nos Ajustes do Sistema.
- Os outros commands vêm da base comum de desenvolvimento, a mesma das edições Linux e Remote. O [cli.md](cli.md) registra as options que não têm efeito no Mac.

## Limites

Diálogos do Command Line Tools, aprovação de extensões de sistema, login no Tailscale e o comportamento de cada terminal só se confirmam num Mac real.
