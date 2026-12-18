# Pesquisa consolidada — 0046-web-tabs-submenus

Fonte: `spec.md` (Especificação integrada: Menos colunas e cartões, mais abas e submenus na web), seção 2.

#### Researchs executados

- **R-001**: Estado atual → capturas da spec 0045 (dados reais) e capturas novas com os dados de exemplo em 1366 e 1920 px, com a contagem de cartões, blocos lado a lado, colunas e altura de cada tela.
- **R-002**: Código da casca e dos módulos → `web/src/app/modules.ts`, `components/shell/`, `components/data/` e as páginas de `web/src/modules/` e `web/src/features/`.
- **R-003**: Colunas escondidas por largura → `wide` e `roomy` no `DataGrid`: Docker (as cinco coleções), máquinas da tailnet, armazenamento da Máquina e QEMU.
- **R-004**: Hallmark, escopo `app` → o refino fica dentro do sistema do projeto; animação só de `transform` e `opacity`.

#### Fontes e contexto consultados

- Brief do orquestrador (lote I), relatórios dos lotes G e H, specs 0033, 0034, 0044 e 0045, `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md` e `AGENTS.md` (paridade entre TUI e web).

#### Documentação consultada

- WAI-ARIA Authoring Practices, padrão Tabs (ativação automática, setas, `Home` e `End`) e padrão de navegação com grupo que expande (`aria-expanded`).

#### Artefatos de pesquisa armazenados

- Nenhum em `research/`: as capturas, as medidas (`antes/medidas.json`), o mapa (`MAPA.md`) e o inventário (`INVENTARIO.md`) ficam na pasta de evidência do lote, fora do repositório.

#### Dúvidas respondidas

- O brief manda seguir sem perguntas e decidir a estrutura de cada módulo com a justificativa pela tarefa (seção 10 e DEC-001 a DEC-009).
- O complemento do Luiz fixa o alcance: refino, não reinício; não trocar o que funciona só para padronizar.

#### Dúvidas abertas

- Nenhuma.
