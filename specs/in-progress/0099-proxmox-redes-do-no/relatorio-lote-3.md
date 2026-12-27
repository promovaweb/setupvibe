# Relatório do lote 3 — rede do Proxmox na web

A seção Rede está na página do Proxmox, depois do armazenamento, com lista,
detalhe, criação, edição, remoção, Aplicar e Descartar. Os 24 testes do lote e
os 760 de `web/tests` passam. Não rodei `bun run validate`, que é do
orquestrador, e nada foi testado contra um Proxmox real.

## Arquivos criados

Em `web/src/modules/proxmox/`:

- `network.ts`: regras dos formulários, pedidos e leitura do plano.
- `network-messages.ts`: textos em pt-BR e en.
- `NetworkSection.tsx`, `NetworkList.tsx` (tabela, cartões e detalhe).
- `NetworkDialog.tsx`, `NetworkRemoveDialog.tsx`.
- `NetworkPending.tsx`, `NetworkDifference.tsx`.
- `NetworkOperation.tsx`: plano, confirmação, progresso e resultado.

Também: `NetworkSection.stories.tsx`, `NetworkDialog.stories.tsx` e
`NetworkPending.stories.tsx` em `web/src/components/proxmox/`, e
`web/tests/modules/proxmox-network.test.tsx`.

## Arquivos alterados

- `web/src/lib/api.ts` e `web/src/lib/types.ts`: duas leituras e seus tipos.
- `web/src/modules/proxmox/ProxmoxPage.tsx`: ligação da seção.
- `web/src/modules/proxmox/cloudinit.ts`: `isAddress` e `isNetwork` passam a
  ser exportadas, sem mudar o comportamento.
- `web/src/components/proxmox/ProxmoxPage.stories.tsx`.
- `mockup/data/proxmox.ts`, `resources/js/pages/proxmox.tsx`,
  `resources/js/lib/mockup-shell.tsx`, `web/dev/preview.ts`.
- `web/tests/harness.tsx`: rotas da rede; `planPayload` aceita também função.
- `web/tests/modules/fixtures.ts`, `web/tests/redesign-routes.json`,
  `INTERFACE.md`.

`messages.gen.json` não mudou.

## RED

Antes do código, com tipos, API, fixtures e harness prontos: 0 passaram e 23
falharam, todos por não achar a região "Rede" ou o painel da interface.

Os testes mudaram depois do RED em três pontos:

- o seletor da linha desconta as marcas, que fazem parte do nome do link;
- as portas são toggles, e não checkboxes. A suíte recusou o checkbox
  (`AC-004` e `AC-031`), e segui o padrão do `JobForm`;
- o 24º caso (gerência desconhecida ao aplicar e ao remover) foi escrito junto
  com o ajuste e não teve RED próprio.

Casos por critério: 6 no AC-018, 9 no AC-019 e 9 no AC-020.

## Verificações

Rodadas na versão final do código:

| Comando | Resultado |
| --- | --- |
| `bun test web/tests/modules/proxmox-network.test.tsx`, 5 vezes | 24 passaram, 0 falharam, nas 5 |
| `bun test web/tests/modules` | 290 passaram, 0 falharam |
| `bun test web/tests` | 760 passaram, 0 falharam |
| `bun test shared/tests/web-build.test.ts` | 4 passaram, 0 falharam |
| `bun run typecheck` | sem erros |

As repetições rodaram ao mesmo tempo que as duas suítes, para ganhar tempo.

## Revisão visual

Preview na porta 7399 com Playwright, em 1440, 1024 e 390 px, tema escuro e
pt-BR: 22 estados, 66 capturas em `~/.cache/tmp/sv99-l3/`. O script mediu a
rolagem horizontal da página, da tabela e dos diálogos: nenhuma na última
rodada completa. Li parte das imagens, sobretudo as de 1440 e 390 px.

Estados: lista, detalhe, gerência, pendências desconhecidas, vazio, erro, sem
permissão, carregando, criar bridge, bond e VLAN com erro de campo, editar,
DHCP, planos de criar, alterar, remover e aplicar, gerência no plano, diferença
que mudou, em execução, falha e resultado.

Ajustes feitos:

- em 1024 px a tabela passava 146 px. Abaixo de 90rem, tipo e portas ficam na
  mesma coluna;
- a edição abria rolada até o comentário no celular. Tirei esse foco;
- mais espaço entre campos empilhados.

Os processos do preview foram encerrados pelo PID. O script de captura ficou
por um tempo em `web/dev/` e foi apagado.

## Escolhas

- O `OperationDialog` não aceita conteúdo extra nem um toggle que libere
  Confirmar, e está fora do lote. O `NetworkOperation` usa o mesmo
  `useOperation`, como o `JobRunDialog`.
- Aplicar e Descartar fazem dois planos. Só o segundo, com `expect`, pode ser
  confirmado. Se a diferença mudar entre os planos ou antes da execução, a tela
  explica e oferece "Ler de novo".
- A API não avisa que há bridges escondidas. A tela deduz isso quando o nó não
  tem nenhuma bridge. Se só parte delas estiver escondida, não há aviso.
- Interface física por DHCP não pode ser editada: a API pede endereço fixo, e
  este formulário não oferece endereço para física.
- Portas com endereço, ou já em outra bridge ou bond, não aparecem na lista.
  VLAN de uma porta sem interface própria (`eno1.30`) só pela CLI.

## Testes antigos ajustados

Nenhum caso existente mudou. Só o registro `redesign-routes.json`, com os
hashes e as duas rotas novas.

## Não conferido

- Proxmox real.
- Tema claro e inglês no navegador.
- Storybook e mockup abertos no navegador. Os testes de `web/tests` os renderizam.
- Teclado e leitor de tela em navegador real. Os testes cobrem Enter na linha,
  a região da diferença focável e os `aria-describedby`.
- Captura do aviso de gerência desconhecida nos planos, feito depois da última
  rodada completa. Ele tem teste.

## Dúvidas

- Com a gerência desconhecida, o serviço permite remover uma interface. A tela
  avisa que a mudança pode tocar na gerência, mas não pede o toggle, porque
  `remove` não aceita `allow-management`. O Aplicar pede.
- As mensagens de erro do serviço aparecem em inglês, como nas outras telas.

- `INTERFACE.md:175` (MissingModule) tem uma coluna a menos na tabela. É anterior
  a este lote e não mexi.
