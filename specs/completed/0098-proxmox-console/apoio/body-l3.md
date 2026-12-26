## O pedido

Os lotes 1 e 2 da spec 0098 entregaram o console do Proxmox na CLI, na API
e no MCP. O detalhe do guest e cada nó trazem `console`
(`{ kind, text, reason, url, command }` no guest e `{ url, command, online }`
no nó). Este lote põe isso na web, com mockup e Storybook. A web não abre
sessão de terminal: oferece o link para a interface do Proxmox e o command
de terminal para copiar. TUI e manuais ficam para os lotes seguintes.

## Leia antes

1. `setupvibe/specs/in-progress/0098-proxmox-console/spec.md`: AC-016 a
   AC-018, FR-006, NFR-001, NFR-002 e a seção 10 inteira.
2. Os relatórios dos lotes 1 e 2 na mesma pasta (formato de `console`,
   estados e escolhas).
3. `setupvibe/INTERFACE.md`, `setupvibe/DESIGNSYSTEM.MD` e os componentes de
   `setupvibe/web/src/components/` (procure o bloco de comando com botão de
   copiar e o botão como link antes de criar outro).
4. O módulo que você amplia: `setupvibe/web/src/modules/proxmox/`
   (`GuestDetailPage.tsx`, `ProxmoxPage.tsx`, `GuestCloudInitSection.tsx`,
   `cloudinit-messages.ts`, `Meta.tsx`, `model.ts`) e o teste
   `setupvibe/web/tests/modules/proxmox-cloudinit.test.tsx`.
5. `web/src/lib/types.ts`, o i18n da web, `web/tests/modules/fixtures.ts` e
   `web/tests/harness.tsx`.
6. Mockup e Storybook: `mockup/data/proxmox.ts`,
   `resources/js/pages/proxmox-guest.tsx`, `resources/js/pages/` da página
   do Proxmox, `resources/js/lib/mockup-shell.tsx`, `web/dev/preview.ts`,
   `web/tests/redesign-routes.json` (guarda o hash de `lib/api.ts` e de
   `lib/types.ts`: atualize quando mudar esses arquivos) e os testes
   `web/tests/mockup-coverage.test.ts`, `storybook-coverage.test.ts` e
   `storybook-render.test.tsx`.
7. O relatório do lote 3 da spec 0097, em
   `setupvibe/specs/completed/0097-proxmox-cloud-init/relatorio-lote-3.md`.

## Tarefas deste lote

T016 a T018, T027 e T028 da seção 14.

1. Testes RED primeiro em `web/tests/modules/proxmox-console.test.tsx`, com
   `// SPECSFY: AC-016`, `AC-017` e `AC-018`, pelo menos quatro casos por
   AC, um marcador por caso. Espere botões e dados com `findBy...` (as
   páginas do Proxmox carregam sob demanda). Dentro de `waitFor`, compare
   valores booleanos, não elementos. Anote o RED no relatório antes do
   código.
2. T027, `ConsoleAccess.tsx`: o bloco Console do detalhe do guest.
   - Título Console e uma linha que diz o tipo: console gráfico (VM),
     console de texto pela porta serial (VM com porta serial, que também
     tem o gráfico pelo link) ou console do contêiner.
   - A ação "Abrir console": um link de verdade (`<a href>` com a aparência
     de botão) para `console.url`, com `target="_blank"` e
     `rel="noopener noreferrer"`, e nome acessível que diz que abre em
     outra aba. O texto de apoio diz que a interface do Proxmox pede o
     login dela.
   - O command de terminal (`console.command`) em fonte mono, com o botão
     de copiar e o anúncio de que copiou, e uma linha que diz que ele abre
     o console de texto no terminal.
   - Estados: máquina desligada (`reason: "stopped"`) e modelo
     (`"template"`): "Abrir console" aparece desligado (`aria-disabled`,
     sem `href` ativo), com o motivo ligado ao controle por
     `aria-describedby`; VM sem porta serial (`"no-serial"`): o link do
     console gráfico segue ativo e o bloco explica que o console de texto
     pede uma porta serial, com o command que a cria
     (`qm set <vmid> --serial0 socket`) em fonte mono; sem endereço
     (`url: null`): explica que a conexão local não tem endereço de rede e
     mostra só o command de terminal.
   - A mesma peça serve o nó, numa variante compacta: "Abrir shell" no
     cartão de cada nó online de `/proxmox`, com o command do shell num
     detalhe que a pessoa abre; nó offline não oferece o shell.
3. T028: ligação em `GuestDetailPage.tsx` (a ação "Abrir console" entre as
   ações do cabeçalho e o bloco Console na visão geral, em VM e em
   contêiner) e em `ProxmoxPage.tsx` (Abrir shell em cada nó), o tipo
   `console` em `web/src/lib/types.ts` (com o hash em
   `redesign-routes.json`) e os textos em
   `web/src/modules/proxmox/console-messages.ts`, registrados com
   `addWebMessages` como faz `cloudinit-messages.ts`, em português e
   inglês.
4. Mockup e Storybook: `console` em `mockup/data/proxmox.ts` (uma VM com
   porta serial, uma sem, um contêiner, uma máquina desligada e os nós,
   com um offline), o mesmo em `web/dev/preview.ts` e a story de
   `ConsoleAccess` com as variantes que os testes de cobertura exigem:
   contêiner, VM com porta serial, VM sem porta serial, desligada, sem
   endereço e nó.

Tamanho do bundle: as páginas do Proxmox carregam sob demanda
(`web/src/app/App.tsx`, `onDemand`). O componente novo e os textos precisam
ficar atrás dessas páginas; o primeiro carregamento tem limite de 400 KB em
gzip e está no limite. Texto com `http://` ou `https://` seguido de ponto
reprova o teste do build: não escreva endereço em texto de interface (o
endereço do console é dado, não texto).

Palavras: nenhum texto da web deste lote usa "senha" nem "password"
(`web/tests/pin-wording.test.tsx` reprova). Diga "login" ou "entrar".

Regras de acabamento, conferidas pelo Hallmark neste projeto:

- Nenhum rótulo em maiúsculas nem com espaçamento entre letras.
- Nada de dados unidos por ponto mediano (`·`): use o componente `Meta`.
- Fonte mono só em saída de programa, em identificadores e em números.
- Toda cor e toda fonte pelos tokens de `web/src/styles/app.css`.
- Toda ação com nome acessível e foco visível.
- Botão ou link com texto visível tem o nome acessível começando pelo texto
  visível.
- Motivo de um controle desligado ligado a ele por `aria-describedby`.
- Reaproveite os componentes do módulo e de `web/src/components` antes de
  criar outro.
- Em 390 px o command quebra dentro do bloco, sem rolagem horizontal da
  página.

Estados obrigatórios: contêiner ligado, VM com porta serial, VM sem porta
serial, máquina desligada, modelo, sem endereço, nó online, nó offline e
"copiado".
