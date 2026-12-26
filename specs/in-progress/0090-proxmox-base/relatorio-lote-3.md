# Relatório do lote 3: Proxmox na web

Lote entregue: T019, T040 e T041 (testes), T031, T045, T046, T047 e T048, com
mockup, Storybook e revisão visual. Nada foi feito no Git, no ClickUp nem na
spec. `bun run validate` não foi rodado, conforme o brief.

## Arquivos criados

- `web/src/modules/proxmox/`: `ProxmoxPage.tsx`, `ConnectionForm.tsx`,
  `ConnectionCard.tsx` (com os diálogos Testar e Remover), `GuestList.tsx`,
  `GuestActionDialog.tsx`, `GuestDetailPage.tsx`, `model.ts` e `gate.tsx`.
- `web/src/components/proxmox/`: seis arquivos `*.stories.tsx`. O Storybook só
  lê `web/src/components/`, por isso as stories ficam ali e importam o módulo.
- `mockup/data/proxmox.ts`, `resources/js/pages/proxmox.tsx` e
  `resources/js/pages/proxmox-guest.tsx`.
- `web/tests/modules/proxmox.test.tsx`: 19 casos (AC-019, AC-026 e AC-027).

## Arquivos alterados

- `web/src/app/App.tsx` e `modules.ts`: rotas, menu e edições.
- `web/src/lib/api.ts`, `types.ts` e `icons.ts`; `web/src/i18n/web-messages.ts`.
- `web/src/features/dashboard/`: `HomeSections.tsx`, `SectionCards.tsx` e
  `homeSections.ts` (cartão Proxmox no Painel).
- `mockup/routes.json` e `INTERFACE.md`.
- `web/tests/modules/fixtures.ts`.
- `web/tests/harness.tsx`: **fora da lista do brief**. Sem as respostas falsas
  de `/api/v1/proxmox` nenhum teste da página roda. É suporte de teste.

## RED observado

`proxmox.test.tsx` antes da implementação: 0 passaram, 19 falharam, porque a
página, o menu e o cartão não existiam. Depois disso, o teste mudou em três
textos: o total da Home (`3/6` era conta errada minha, o certo é `2/6`) e
`ligada → desligada`, que virou `ligado → desligado`.

## Verificações

| Comando | Resultado |
| --- | --- |
| `bun test web/tests/modules/proxmox.test.tsx`, cinco vezes seguidas | 19 de 19 nas cinco |
| `bun test web/tests/modules`, três vezes, sem outra suíte junto | 110 de 110 nas três |
| `mockup-coverage`, `storybook-coverage`, `storybook-render`, `mockup-render` e `home-sections` | 139 de 139 |
| Demais testes de `web/tests/` | 288 passaram e 1 falhou (`pin-wording`, texto meu); corrigido e repetido só esse arquivo, com `i18n` e `home-sections`: 10 de 10 |
| `bun run typecheck` | sem erros; depois dele só mudaram dois textos do i18n |

Uma falha apareceu uma vez e não voltou: `doctor.test.tsx`, "the safe fixes
run doctor --fix", estourou 10 s quando rodei quatro processos ao mesmo tempo.
Passou sozinho e nas três rodadas seguintes. Atribuo à carga, sem prova.

## Testes antigos ajustados

- `shell.test.tsx`: Proxmox no menu de server e omarchy; Configurações sem
  tecla na Omarchy.
- `views.test.tsx` e `api-explorer.test.tsx`: a tecla `0` entrou na lista.
- `redesign-routes.json` e `views-deps.json`: três rotas novas, hashes de
  `api.ts` e `types.ts` e nota da spec 0090.

## Revisão visual

Método: Storybook próprio na porta 6107 (já encerrado pelo PID) e capturas pelo
Playwright. Foram 29 stories em 1440, 1024 e 390 px nos temas `night`, `day` e
`terminal`, 261 capturas, com medição automática de estouro horizontal: nenhum.
Li por inteiro uma amostra delas, não todas. O tema `terminal` foi visto só
com o sistema em modo claro.

Estados vistos ou capturados: pronto, vários servidores, carregando, vazio com
o formulário, erro da página, erro por conexão, sem permissão, TLS sem
verificação, nó offline, guest inexistente, plano, Parar à força, resultado com
UPID, menu aberto, foco por teclado e erros do formulário.

Ajustes feitos:

- "Remover" no lugar de "Remover servidor" no botão do cartão, que quebrava em
  duas linhas; o nome acessível continua completo.
- Cartões e nós ocupam a largura toda, sem coluna vazia.
- Estados no masculino, para servir a VM e a contêiner.
- `l26` e `win11` aparecem como Linux e Windows.
- "Pela rede" no lugar de "Outro servidor", que cortava a opção ao lado em
  390 px.
- UPID longo quebra dentro do diálogo.

As capturas são das stories. O mockup foi conferido só pelos testes de
renderização, sem captura, e nada foi testado contra um Proxmox real.

## Dúvidas e pendências para o orquestrador

1. **Menu.** A lista de módulos vem das telas da TUI, que ainda não tem a do
   Proxmox. Até o lote 4, a web inclui o item pela edição (`PROXMOX_EDITIONS`).
   Quando a TUI registrar a tela, o item não duplica, mas a posição pode mudar.
2. **Teclas.** Docker passou de 8 para 9 e Configurações de 9 para 0 em
   server, linux e remote. Na Omarchy são 11 itens para 10 teclas e
   Configurações ficou sem.
3. **Mockup do Painel.** `resources/js/lib/mockup-shell.tsx` responde 404 a
   `/api/v1/proxmox`, então o cartão Proxmox deve aparecer com erro ali. Falta
   incluir essa resposta; o arquivo estava fora da lista.
4. **Rotas do mockup.** Ficaram com `spec: "0082"`, porque
   `mockup-coverage.test.ts` exige esse valor em todas.
5. **Paridade.** `shared/parity.ts` marca o Proxmox com `editions: ALL` (linha
   229), e a web mostra só em quatro edições. Não toquei em `shared/`.
6. **Modelos.** Templates entram no total de VMs e contêineres, igual à tabela.

## Revisão do orquestrador (25/12/2026)

- Teclas: com onze itens (Omarchy), quem fica sem tecla é o Proxmox, o item
  mais novo; Configurações e os demais mantêm as suas
  (`web/src/app/modules.ts`, `web/tests/shell.test.tsx`).
- Mockup do Painel: `resources/js/lib/mockup-shell.tsx` responde
  `GET /api/v1/proxmox` com a lista vazia.
- Paridade: `ALL` em `shared/parity.ts` já são as quatro edições com serviço.
- Conferido: `shell` 8, `views` 38, `api-explorer` 7, `modules` 110,
  `mockup-coverage` 7, `mockup-render` 66, `home-sections` 6 e typecheck 0.
