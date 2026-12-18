# Pesquisa consolidada — 0041-web-auth-alive

Fonte: `spec.md` (Especificação integrada: Telas de entrada vivas com Hallmark), seção 2.

#### Researchs executados

- **R-001**: Estado atual → serviço de ensaio (`web/dev/preview.ts`) nas
  portas 7621 (`/setup`) e 7622 (`/login`), capturas em
  `/tmp/claude-1001/s/324436834796/scratchpad/shots-0041/before/` e medidas em `measures.json`: sem rolagem nas
  quatro janelas de notebook; botão de `/setup` em 672 px em 1366 × 768.
- **R-002**: Sloplint `--before` da Hallmark nas duas rotas: 4 FAIL (26a,
  foco do input transparente do PIN; 40, borda de campo abaixo de 3:1),
  1 REFLEX (26b) e 5 WARN, gravados em `.hallmark/before.txt`.
- **R-003**: A versão do binário é pública sem autenticação? → não:
  `GET /api/v1/auth/session` devolve só `authenticated`, `setupRequired`
  e as permissões, e `/api/v1/openapi.json` exige sessão
  (`shared/service/api/routes.ts`); só `/healthz` é aberto e não traz
  versão. O rodapé com versão fica de fora.
- **R-004**: Bundle atual pelo `buildWeb`: 199.680 bytes com gzip, folga
  de cerca de 200 KB para a biblioteca `motion`.

#### Fontes e contexto consultados

- Captura `specs/inbox/processed/2026-12-07-001500-telas-de-entrada-vivas-hallmark.md`
  e o brief do orquestrador, com o acréscimo do passo a passo.
- `web/src/features/auth/`, `web/src/features/setup/`,
  `web/src/components/auth/`, `web/src/components/ui/`,
  `web/src/app/modules.ts` (ícones do menu), `web/src/styles/app.css`,
  `web/src/i18n/web-messages.ts` e `messages.gen.json` (rótulos `tab.*`).
- Specs 0037, 0039 e 0040; ViewSpec `viewspec/0017-web-auth-screens/VIEWSPEC.md`.
- `INTERFACE.md`, `DESIGNSYSTEM.MD`, `brand/` e `.hallmark/brand-spec.md`.

#### Documentação consultada

- Skill Hallmark 2.0.0: `SKILL.md`, `references/redesign.md` e
  `references/flow.md` (§ App screens, § Framework projects).
- Biblioteca `motion` (`motion/react`): `MotionConfig` com
  `reducedMotion="user"`, animação por `style` via CSSOM.

#### Artefatos de pesquisa armazenados

- Nenhum artefato no repositório: capturas e medidas das etapas 2 a 5 ficaram em
  `/tmp/claude-1001/s/324436834796/scratchpad/shots-0041/` (pasta que não existe mais);
  as da etapa 6 em diante ficam em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0041/`; o registro da Hallmark fica em `.hallmark/` (ignorado pelo Git).

#### Dúvidas respondidas

- Material, público, uso e tom: brief do orquestrador (material: marca de
  `brand/`, módulos reais e os comandos `setupvibe service status` e
  `setupvibe service reset-pin`; público: quem administra servidores e
  máquinas de desenvolvimento; uso: criar ou digitar o PIN; tom técnico,
  "sala de controle séria, limpa, viva e moderna", cor da marca).
- Ordem da entrega: acréscimo do Luiz, sete etapas pequenas, cada uma verde.

#### Dúvidas abertas

- Nenhuma.
