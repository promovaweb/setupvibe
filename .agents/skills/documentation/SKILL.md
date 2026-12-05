---
name: documentation
description: Workflow mestre para gestão de documentação do SetupVibe. Use ao criar, revisar, traduzir ou sincronizar Markdown, READMEs, CHANGELOG e documentação de steps.
---

# Documentation Workflow

Use esta skill para manter a documentação do SetupVibe sincronizada, traduzida e compatível com os padrões do projeto.

## Plataforma

Esta skill é única e funciona em Claude Code, Codex e Antigravity.

- Use as ferramentas de leitura, busca, edição e terminal do agente para localizar referências, editar Markdown e rodar verificações como `git diff`, `markdownlint`, `ls` e `rg`.
- A fonte canônica das skills fica em `.agents/skills/`, com links relativos em `.claude/skills/` e `.codex/skills/`.
- Use a skill `markdown-format` antes de concluir qualquer tarefa que altere Markdown.

## Fonte de Verdade

- Regras de Markdown: [`MARKDOWN.md`](../../../MARKDOWN.md).
- Configuração markdownlint: [`.markdownlint.json`](../../../.markdownlint.json).
- Contextos ativos: [`AGENTS.md`](../../../AGENTS.md) e [`CLAUDE.md`](../../../CLAUDE.md).

## Fluxo

1. Leia os arquivos relacionados antes de editar.
2. Quando `desktop.sh` ou `server.sh` mudarem, atualize as seções correspondentes no `README.md` da raiz e nos READMEs relevantes em todos os idiomas.
3. Quando a versão mudar, atualize `desktop.sh`, `server.sh`, `CHANGELOG.md`, `README.md`, `AGENTS.md`, `CLAUDE.md` e os READMEs em `docs/`.
4. Use inglês (`docs/en`) como fonte de verdade para traduções.
5. Não traduza comandos, aliases, nomes de pacote, paths ou variáveis de ambiente.
6. Verifique links relativos com `ls` ou leitura direta do arquivo de destino.
7. Rode a verificação da skill `markdown-format` antes de concluir.

## Checklist Final

- [ ] Os arquivos alterados seguem `MARKDOWN.md`.
- [ ] `AGENTS.md` (abaixo de 24.000 bytes) e o link `CLAUDE.md` permanecem consistentes.
- [ ] As skills em `.agents/skills/` continuam com links válidos em `.claude/skills/` e `.codex/skills/`.
- [ ] Nenhuma skill usa sintaxe exclusiva de um único agente sem alternativa.
