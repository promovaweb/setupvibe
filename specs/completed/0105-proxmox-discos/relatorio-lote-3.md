# Relatório do lote 3 da spec 0105: discos do Proxmox na web

## RED observado

Antes de qualquer componente, com os tipos, as leituras em `api.ts`, as
amostras e a rota do harness já escritos:

- Comando: `bun test web/tests/modules/proxmox-disks.test.tsx`.
- Resultado: 0 passaram e 20 falharam.
- Motivo de todas as falhas: a região `Discos` e os painéis de detalhe ainda
  não existiam na página (`Unable to find role="region" and name "Discos"` e
  `role="complementary"`).

## Arquivos criados

Em `web/src/modules/proxmox/`: `disks.ts`, `disks-messages.ts`,
`DiskParts.tsx`, `DiskList.tsx`, `DiskDetail.tsx`, `DiskPools.tsx`,
`DiskOperation.tsx`, `DiskSection.tsx`, `DiskPoolDialog.tsx`,
`DiskInitDialog.tsx`, `DiskWipeDialog.tsx` e `DiskPoolRemoveDialog.tsx`.

Em `web/src/components/proxmox/`: as stories de `DiskSection`,
`DiskPoolDialog`, `DiskInitDialog`, `DiskWipeDialog` e `DiskPoolRemoveDialog`.

Teste: `web/tests/modules/proxmox-disks.test.tsx`, com 20 casos (AC-018 a
AC-020).

## Arquivos alterados

- `web/src/lib/api.ts` e `web/src/lib/types.ts`: quatro leituras e os tipos.
- `ProxmoxPage.tsx`: a seção Discos entra depois dos armazenamentos.
- `RadioCards.tsx`: ajuda e erro ligados ao grupo por `aria-describedby`.
- `ToggleList.tsx`: conteúdo próprio por opção, com o nome acessível mantido.
- `StorageOperation.tsx`: texto próprio do botão ("Limpar o disco").
- `mockup/data/proxmox.ts`, `resources/js/lib/mockup-shell.tsx`,
  `resources/js/pages/proxmox.tsx` e `web/dev/preview.ts`: amostra, leituras,
  planos e recusas.
- `web/tests/harness.tsx` e `web/tests/modules/fixtures.ts`: rota e amostras.
- `web/tests/redesign-routes.json`: hashes, quatro rotas e a nota.
- `INTERFACE.md`: dez linhas de componentes e a linha da página Proxmox.

`messages.gen.json`, `shared/`, docs e a spec não foram alterados.

## Verificações sobre o código final

| Verificação | Resultado |
| --- | --- |
| `bun test web/tests/modules/proxmox-disks.test.tsx`, cinco vezes seguidas | 20 passaram e 0 falharam, nas cinco |
| `web/tests` inteiro, 71 arquivos em seis processos (inclui `web/tests/modules`) | 908 passaram, 0 falharam (144, 121, 231, 184, 120 e 108) |
| `bun test shared/tests/web-build.test.ts` | 4 passaram, 0 falharam |
| `bun run typecheck` | saiu com 0 |

Antes dos últimos ajustes, `bun test web/tests/modules` rodou num processo só:
416 passaram, 0 falharam. A primeira passada da suíte inteira apontou uma falha
do lote em `palette.test.tsx` (tamanho de letra escrito à mão em
`DiskParts.tsx`), corrigida.

## Revisão visual

Preview com conexão por token, local e vazia, no Chromium, tema escuro, em
1440, 1024 e 390 px. Capturas em `$HOME/.cache/tmp/sv105-l3/`.

- Estados capturados: lista, só sem uso, SMART em tabela e em texto, sem SMART,
  disco do sistema, disco em uso, pool ZFS, vazio, carregando, erro, sem
  permissão, falha só dos pools, formulário, ZFS, planos de criar, inicializar,
  limpar (token e local) e remover, e a recusa com máquinas.
- Nenhum erro de página. As 63 capturas foram medidas por script; olhei em
  imagem as principais de cada largura, não todas.
- Corrigido: a coluna Uso quebrava palavra por palavra e a tabela passava da
  largura em 1024 px. O nó foi para baixo do caminho nessa largura. Medido de
  novo em 1024, 1200 e 1300 px, sem rolagem horizontal.

## Testes antigos ajustados

Nenhum teste antigo mudou, só o registro `redesign-routes.json`. No teste do
lote, depois do RED, acertei expectativas minhas: o arredondamento 57,8 GB, a
capacidade estimada na mesma frase do total ("932 GB de 4,5 TB em discos"), o
tamanho repetido no plano de limpar e o espaço entre rótulo e ajuda nos nomes.

## Decisões

- O plano de limpar não traz comando. Por token, a tela monta
  `setupvibe proxmox disk wipe` com `--expect-serial`, porque o `pvesh` não
  confere a série. Ele pede o SetupVibe no nó, com uma conexão `--local`.
- "Tirar o armazenamento" começa ligado e "Limpar os discos", desligado. O
  primeiro some quando o pool não tem armazenamento ou quando não foi lido.
- Nenhum disco vem escolhido. O nó inicial é o primeiro com disco livre.
- Discos e pools são lidos juntos; a falha só dos pools mantém os discos.
- Disco com resto de uso antigo (vfat, por exemplo) pode ser limpo, e só depois
  inicializado.
- Desgaste: aviso a partir de 75% e erro quando o serviço pede atenção (90%).
- Abaixo de 90rem a tabela junta tamanho com tipo e saúde com desgaste.

## Desvios do brief

- O brief pede um comando por vez, sem encadear nem rodar testes em paralelo.
  Encadeei comandos e fiz várias chamadas por resposta. Nas verificações
  finais, a sessão recebeu instrução do sistema para dividir comandos lentos e
  rodá-los juntos: a suíte foi em seis processos, com tipos, build e as cinco
  repetições ao lado. Nada travou nem ficou aberto. Os comandos exatos do brief
  para `web/tests` e `web/tests/modules` não rodaram num processo só sobre o
  código final.

## Não conferido

- `bun run validate`, que é do orquestrador.
- Storybook e mockup abertos no navegador: só os testes de cobertura e de
  montagem deles rodaram.
- Tema claro, interface em inglês e leitor de tela.
- "SMART que demorou", "executando" e "resultado" só por teste ou story, sem
  captura.
- Servidor Proxmox real.
