# Pesquisa consolidada — 0045-web-refine-hallmark

Fonte: `spec.md` (Especificação integrada: Refino da interface web com Hallmark), seção 2.

#### Researchs executados

- **R-001**: Estado atual → capturas da spec 0044 em
  `/tmp/claude-1001/s/309843408393/scratchpad/shots-0044/depois/` (390, 1366,
  1920 e 2560 px, claro e escuro) e o serviço de ensaio da porta 7644
  (edição linux, `HOME` temporário, conta criada, API e Docker ligados); a
  crítica completa está em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0045/CRITICA.md`.
- **R-002**: Referência de acabamento → capturas do painel do Specsfy em
  `/tmp/claude-1001/s/309843408393/scratchpad/ref-specsfy/` e o código em
  `specsfy-cli/web/src`, só para leitura.
- **R-003**: Movimento existente → `web/src/styles/app.css` tem `--dur-micro`
  (120 ms), `--dur-short` (220 ms) e `--dur-long` (420 ms), e durações
  escritas à mão em `page-enter` (280 ms), `num-tick` (320 ms), `bar-grow`
  (620 ms) e na entrada das telas de `/login` (560 ms); a troca de módulo
  recria `[data-page]`; o indicador `[data-active-mark]` é recriado; o
  `RegionState` mostra o esqueleto no mesmo quadro; o `Dialog` desmonta
  num corte.
- **R-004**: Dois padrões de região → `Panel` com `PanelHeader` e `Titled`
  (título solto sobre `DataGrid`), este usado em
  `web/src/modules/machine/MachinePage.tsx` e
  `web/src/modules/tailscale/TailscalePage.tsx`.
- **R-005**: Defeito do limite do sudo → o CI da tag `v2.0.0-dev.66` falhou
  em `web/tests/modules/sudo.test.tsx` (AC-008 da spec 0036): "Tente de novo
  em 3 min." no lugar de "2 min.". Em
  `web/src/components/operation/OperationDialog.tsx` o estado `now` nasce na
  montagem; no primeiro quadro depois do limite (`until` = agora + 120 s) a
  conta usa o relógio velho, dá 121 s e arredonda para 3 min, até o efeito
  atualizar `now`. A pessoa vê "3 min" piscar.
- **R-006**: Pacote atual pelo `bun run build:web`: 227,2 KB com gzip.

#### Fontes e contexto consultados

- Captura `specs/inbox/2026-12-07-213134-refino-web-hallmark.md` e o brief do
  orquestrador (lote H), com as três frentes.
- Spec 0044 e o relatório do lote G; `web/src/` inteiro, `web/tests/`,
  `web/e2e/` e `web/dev/preview.ts`.
- `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md`, `TUI.md` e `.hallmark/`.

#### Documentação consultada

- Skill Hallmark 2.0.0: `SKILL.md`, `references/flow.md` (§ App screens),
  `references/gates.md`, `references/craft.md`,
  `references/microinteractions.md` e `references/interaction-and-states.md`.
- Skills `designfy-motion` e `designfy-review`, como apoio.
- View Transitions API (`document.startViewTransition`,
  `view-transition-name` e as pseudo-classes `::view-transition-*`).

#### Artefatos de pesquisa armazenados

- Nenhum artefato no repositório: crítica, capturas, pranchas e vídeos ficam
  em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0045/` e o registro da Hallmark em `.hallmark/` (ignorado pelo
  Git).

#### Dúvidas respondidas

- Material, público, uso e tom: os mesmos da spec 0044 (marca do projeto,
  quem administra servidores, ler o estado e operar a máquina, sério, limpo
  e vivo).
- O brief dispensa perguntas e fixa os limites: nenhum dado, ação, rota ou
  comando novo.
- A correção do relógio do limite do sudo entra nesta spec por ordem do
  orquestrador, porque o arquivo é o mesmo do refino do diálogo (DEC-008).

#### Dúvidas abertas

- Nenhuma.
