# Recursos do Specsfy v2 conferidos no SetupVibe (18/12/2026)

Binário `specsfy-cli/dist/specsfy` 0.42.2.

| Recurso | Comando | Estado encontrado |
| --- | --- | --- |
| Migração v2 | `migrate v2 --check` | 88 itens atuais |
| Skills | `update` | faltavam `specsfy-bug-report`, `specsfy-bug-fix`, `mvpfy*` e outras; o update copia pastas em `.claude/skills/` |
| Agentes | `agents show` | todos os papéis no agente em execução |
| Changelog | `changelog check` | `changelog.json` até a 2.0.0-dev.49, `CHANGELOG.md` sem marcadores |
| Verify | `verify` | 60 falhas em 22 specs |
| Storybook | `storybook scan` | sem `.storybook/` e sem histórias |
| Mockup | `mockup check` | sem `mockup/`; páginas fixas em `resources/js/pages/` |
| Tempo | `timesheet` | 2h18 registradas (06 e 07/12) |
