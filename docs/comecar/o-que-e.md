# O que é o SetupVibe 2

O SetupVibe 2 é um executável único, `setupvibe`, que instala e mantém um ambiente completo de desenvolvimento ou servidor sem exigir Node.js, Bun ou Python instalados antes. Ele substitui os scripts isolados do SetupVibe 1 por um binário compilado com sete edições, uma por tipo de máquina.

## O que o SetupVibe faz

- **Detecta a máquina** antes de alterar qualquer arquivo: sistema operacional, versão, arquitetura, sessão gráfica, privilégios e ferramentas já presentes.
- **Instala e fixa versões** de linguagens, CLIs, ferramentas de terminal, agentes de IA, contêineres e utilitários de rede a partir de um catálogo versionado em JSON.
- **Mostra o plano antes de agir** com `--dry-run` e preserva arquivos pessoais usando blocos delimitados no shell e arquivos `.local`.
- **Verifica o resultado** com comandos de checagem declarados por item (`check`) e diagnósticos da máquina (`doctor`).
- **Expõe o mesmo motor em quatro interfaces**:
  - **CLI**: comandos diretos para uso interativo e automação (`--json`, `--dry-run`, `--yes`, `--non-interactive`).
  - **TUI**: interface de terminal aberta por `setupvibe` ou `setupvibe <edição> tui`, com grade de módulos, seleção de itens e kits, plano e progresso ao vivo.
  - **Serviço web e API HTTP**: disponível em `remote`, `linux`, `omarchy` e `server` com `service run` e `service install`, trazendo as mesmas operações da TUI no navegador e histórico em SQLite.
  - **Servidor MCP**: acessível por stdio (`setupvibe mcp`) ou por HTTP no serviço, para agentes de IA inspecionarem e operarem a máquina.

## O que o SetupVibe não faz

- Não sobrescreve seus dotfiles fora dos marcadores `# >>> setupvibe >>>` e `# <<< setupvibe <<<`.
- Não aplica alterações destrutivas silenciosamente: remoções, ações de segurança em máquina com sessão gráfica e operações críticas mostram plano e pedem confirmação.
- Não substitui os padrões do Omarchy (shell, prompt, tmux, Docker ou mise da distribuição): a edição `omarchy` atua de forma aditiva e isola o próprio mise em `~/.setupvibe/omarchy/mise`.
- Não suporta Windows Server nem sistemas fora das versões mínimas declaradas por edição; quando o sistema não bate, o binário sai com código 11 (`UNSUPPORTED_SYSTEM`).

## Onde continuar

- [Escolher a edição](escolher-a-edicao.md) para ver qual edição corresponde à sua máquina.
- [Instalação rápida](instalacao-rapida.md) para baixar e verificar o executável.

Voltar para [Começar](README.md) ou para a [documentação principal](../README.md).
