# Brief do lote 3 da spec 0090: página Proxmox na web, mockup e Storybook

Você é um subagente. O orquestrador (terminal `t5rh`) revisa, valida e cuida
de Git, release e ClickUp. Você não faz `git add`, commit, push, tag nem
nada no ClickUp, e não edita a spec.

## Regras de trabalho

- Pasta de trabalho: `/home/luizeof/hub`, a raiz do Hub. Não troque o
  diretório da sessão. Rode os comandos do SetupVibe em subshell:
  `(cd setupvibe && <comando>)`.
- Só Bun e Node. Nada de Python.
- `/tmp` é memória nesta máquina: use `TMPDIR=$HOME/.cache/tmp` nos testes.
- Nunca rode a suíte inteira com `bun test` puro. Rode por arquivo ou pasta:
  `(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test <alvo> < /dev/null)`.
- O `bun run validate` fica com o orquestrador. Você pode rodar
  `(cd setupvibe && timeout 900 bun run typecheck < /dev/null)`.
- Nunca encerre processos por nome (`pkill`, `killall`). Se subir um
  servidor para olhar a tela, guarde o PID e encerre só ele. Não use as
  portas 4460, 4321 e 49760, que são de outros trabalhos do Luiz.
- Código e nomes em inglês. Textos da interface pelo i18n da web, em
  português e inglês, no padrão dos módulos vizinhos.
- Nenhum teste chama rede: use o `world(...)` de `web/tests/harness.tsx` e
  as fixtures de `web/tests/modules/fixtures.ts`.

## O que já existe

Os lotes 1 e 2 entregaram o núcleo, os commands, as rotas
`GET /api/v1/proxmox`, `GET /api/v1/proxmox/:connection/guests/:vmid` e
`POST /api/v1/proxmox/connections`, e as operações de teste, remoção e
energia em `POST /api/v1/operations`. Leia os relatórios dos lotes 1 e 2 na
pasta da spec para ver os formatos exatos.

## Contratos da API que a web precisa seguir

- `POST /api/v1/proxmox/connections` aceita `tokenSecret` só com sessão do
  navegador; erro de campo vem como 422 `invalid_field` com `details.field`
  (`name`, `url`, `tokenId`, `tokenSecret`, `mode`) e nome repetido como 409.
  Mostre o erro no campo, com texto próprio da web quando a mensagem citar
  opção da CLI.
- Em `proxmox connection remove` e `proxmox guest stop`, envie `confirm`
  (o nome ou o vmid) nas opções do plano e da execução; se for só na
  execução, a API responde `plan_mismatch`.
- Conexão com erro vem com `error: { kind, message }` e listas vazias.

## Leia antes

1. `setupvibe/specs/in-progress/0090-proxmox-base/spec.md`: AC-019, AC-026,
   AC-027, FR-014 e a seção 10 inteira (telas, menus, formulário, contrato
   CRUD, estados, revisão visual).
2. `setupvibe/INTERFACE.md` e `setupvibe/DESIGNSYSTEM.MD`, se existirem, e os
   componentes de `setupvibe/web/src/components/`.
3. O módulo Docker da web, que é o modelo de página com tabela, detalhe,
   diálogo de plano das operações e formulário:
   `setupvibe/web/src/modules/docker/` e `setupvibe/web/tests/modules/docker-*.test.tsx`.
4. O módulo QEMU (`setupvibe/web/src/modules/qemu/`), para medidores e
   ações de energia.
5. Rotas e registro: `web/src/app/App.tsx`, `web/src/app/modules.ts`,
   `web/src/lib/api.ts`, `web/src/lib/types.ts`, `web/src/lib/icons.ts`, a
   Home em `web/src/features/dashboard/` e o i18n da web.
6. Mockup e Storybook: `mockup/routes.json`, `mockup/data/`,
   `resources/js/pages/` e os testes `web/tests/mockup-coverage.test.ts`,
   `web/tests/storybook-coverage.test.ts` e `web/tests/storybook-render.test.ts`,
   que dizem o que cada página e componente novo precisa ter.

## Tarefas deste lote

T019, T040, T041, T031 e T045 a T048 da seção 14.

1. Testes RED primeiro em `web/tests/modules/proxmox.test.tsx`, um caso por
   cenário com `// SPECSFY: AC-019`, `AC-026` e `AC-027`. Espere os botões
   e dados com `findBy...`, não com `getBy...` logo depois de um título:
   títulos aparecem durante o carregamento e os dados só depois.
2. T031: `web/src/modules/proxmox/ProxmoxPage.tsx` com o `PageHeader`
   reutilizável, a faixa de conexões, os nós com medidores de CPU e memória,
   a tabela de VMs e contêineres em largura total com a coluna ID (vmid) e
   filtros por nó, tipo e estado, e a seção de armazenamento com barras de
   uso. Rota `/proxmox`, entrada no menu só nas edições com a capacidade
   `proxmox`, cliente e tipos, e o cartão Proxmox na Home com o resumo vivo
   (conexões, guests ligados sobre o total).
3. T045: `ConnectionForm.tsx`, o formulário Adicionar servidor (nome, modo
   API ou local, URL, identificador do token, segredo em campo de senha,
   TLS sem verificação), com ajuda ao lado sobre criar o token no Proxmox,
   validação no cliente e envio para `POST /api/v1/proxmox/connections`. O
   segredo some do estado depois do envio.
4. T046: `GuestActionDialog.tsx` com Ligar, Desligar, Reiniciar, Suspender,
   Retomar e Parar à força: dry run primeiro, plano na tela, confirmação
   (Parar à força pede o vmid digitado) e resultado com UPID, estado da
   tarefa e estado novo. Reaproveite o diálogo de plano das operações.
5. T047: `ConnectionCard.tsx` com estado, aviso de TLS sem verificação, erro
   por conexão, botão Testar e a ação Remover servidor com o nome digitado.
6. T048: a linha inteira da tabela é link, por mouse e teclado, para
   `/proxmox/:connection/guests/:vmid`; `GuestDetailPage.tsx` mostra estado,
   nó, núcleos, memória, discos, redes e uptime, com as mesmas ações.
7. Mockup e Storybook: `mockup/data/proxmox.ts`, as rotas em
   `mockup/routes.json`, a página em `resources/js/pages/` e uma story por
   componente novo, com as variantes que os testes de cobertura exigem
   (padrão, vazio e erro, no mínimo).

Estados obrigatórios: carregando, sem conexão (estado vazio com o
formulário), erro por conexão, TLS sem verificação, nó offline, sem
permissão. Em 390 px a tabela vira lista de cartões, sem rolagem horizontal.
Toda ação tem nome acessível e foco visível.

## Arquivos que você pode criar ou alterar

- `setupvibe/web/src/modules/proxmox/` (novo)
- `setupvibe/web/src/app/App.tsx`, `web/src/app/modules.ts`,
  `web/src/lib/api.ts`, `web/src/lib/types.ts`, `web/src/lib/icons.ts`, o
  i18n da web e `web/src/features/dashboard/` (cartão da Home)
- componente novo em `web/src/components/`, só quando nenhum existente
  servir, com a story ao lado
- `setupvibe/mockup/data/proxmox.ts`, `setupvibe/mockup/routes.json`,
  `setupvibe/resources/js/pages/proxmox.tsx` e as stories
- `setupvibe/web/tests/modules/proxmox.test.tsx` (novo) e
  `web/tests/modules/fixtures.ts`
- `setupvibe/INTERFACE.md`, para registrar os componentes criados ou
  reaproveitados, se o arquivo existir
- testes existentes que quebrarem (rotas, menu, Home, cobertura do mockup e
  do Storybook): ajuste e liste cada um no relatório

Não toque em `shared/`, `migrations/`, docs, inventários nem na spec. Se
faltar um campo na API, pare e explique no relatório.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test web/tests/modules/proxmox.test.tsx < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test web/tests/modules < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test web/tests/mockup-coverage.test.ts web/tests/storybook-coverage.test.ts web/tests/storybook-render.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test web/tests/home-sections.test.tsx < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode o teste novo cinco vezes seguidas e registre que não houve falha
intermitente.

## Revisão visual

Confira bordas, espaçamentos, margens, padding e tipografia em 1440, 1024 e
390 px, nos temas `terminal`, `night` e `day`, em todos os estados listados,
pelo Storybook ou pelo mockup. Registre no relatório o método, os estados
percorridos e os ajustes feitos.

## Relatório e aviso final

Escreva `setupvibe/specs/in-progress/0090-proxmox-base/relatorio-lote-3.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, a revisão visual, testes antigos ajustados e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5rh 'Lote 3 da 0090 (Proxmox web): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0090-proxmox-base/relatorio-lote-3.md'
```
