# Pesquisa consolidada — 0044-web-redesign-hallmark

Fonte: `spec.md` (Especificação integrada: Redesenho completo da web autenticada com Hallmark), seção 2.

#### Researchs executados

- **R-001**: Estado atual → serviço real de ensaio (edição linux, porta 7643,
  `HOME` temporário, conta criada, API e Docker ligados), 39 capturas de
  página inteira em 1366 × 768 e 1920 × 1080, tema claro, em
  `/tmp/claude-1001/s/309843408393/scratchpad/shots-0044/antes/`, com o diagnóstico em `DIAGNOSTICO.md` na mesma pasta.
- **R-002**: Onde a largura é limitada → `web/src/components/shell/AppShell.tsx`
  (linha 83) e `web/src/components/update/UpdateBanner.tsx` (linha 43) com
  `mx-auto max-w-(--container)`; `web/src/features/settings/SettingsPage.tsx`
  (`max-w-3xl`); `web/src/modules/doctor/DoctorPage.tsx` (`max-w-4xl`);
  token `--container: 90rem` em `web/src/styles/app.css`.
- **R-003**: Onde há checkbox → só `web/src/components/data/DataGrid.tsx`
  (linhas 123 e 196) e a regra de toque de `app.css` (linha 203). Os testes
  `web/tests/modules/inventory.test.tsx`, `operation.test.tsx` e a jornada
  `web/e2e/modules.e2e.ts` pedem `role="checkbox"` e mudam junto.
- **R-004**: Dados para gráficos → `LiveStats` e `MachineLive` de
  `web/src/lib/types.ts` trazem CPU, `per_core`, memória, swap, carga, rede
  por interface, discos, temperaturas e processos a cada leitura; o histórico
  vem de `GET /api/v1/stats/history`; as demais telas listam linhas com
  estado, que somam nas barras de distribuição. Nada novo precisa da API.
- **R-005**: A TUI já desenha linhas vivas e medidores (`shared/tui/home.ts`
  e `shared/tui/machine.ts`) e painéis de resumo com totais (`TUI.md`), então
  os gráficos da web são outra forma do mesmo dado.
- **R-006**: Pacote atual pelo `bun run build:web`: 208,6 KB com gzip.

#### Fontes e contexto consultados

- Captura `specs/inbox/2026-12-07-193740-redesenho-web-autenticada-hallmark.md`
  e o brief do orquestrador (lote G), com as nove exigências.
- `web/src/` inteiro (casca, Painel, Configurações, módulos, operação,
  primitives e estilos), `web/tests/`, `web/e2e/` e `web/dev/preview.ts`.
- Specs 0033, 0034, 0040, 0041 e 0042; viewspecs `viewspec/0003` a `0018`.
- `DESIGNSYSTEM.MD` 1.3.0, `INTERFACE.md`, `VIEWSPEC.md`, `TUI.md`,
  `brand/` e `.hallmark/brand-spec.md`.

#### Documentação consultada

- Skill Hallmark 2.0.0: `SKILL.md`, `references/redesign.md`,
  `references/flow.md` (§ App screens), `references/gates.md`,
  `references/craft.md`, `references/data-viz.md` e
  `references/dark-mode.md`.
- Biblioteca `motion` (`motion/react-mini`), já usada pela spec 0041.

#### Artefatos de pesquisa armazenados

- Nenhum artefato no repositório: capturas e diagnóstico ficam em
  `/tmp/claude-1001/s/309843408393/scratchpad/shots-0044/` (`antes/` e `depois/`) e o registro da Hallmark em `.hallmark/`
  (ignorado pelo Git).

#### Dúvidas respondidas

- Material, público, uso e tom: brief do orquestrador (material: marca de
  `brand/` e os dados reais do serviço; público: quem administra servidores e
  máquinas de desenvolvimento; uso: ler o estado e operar a máquina; tom:
  produto técnico de operação de servidores, sério, limpo, moderno e vivo).
- O Switch não tem estado parcial: o "selecionar todas" fica ligado só com
  tudo marcado e o contador ao lado mostra o parcial (DEC-002).
- Regras de app screen da Hallmark contra o pedido do Luiz: o pedido vence e
  o carimbo registra (DEC-003 e DEC-004).

#### Dúvidas abertas

- Nenhuma.
