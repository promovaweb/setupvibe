# Relatório do lote 3 da spec 0098: web, mockup e Storybook do console do Proxmox

Data: 2026-12-26. Tarefas T016 a T018, T027 e T028. Sem Git, sem ClickUp, sem
edição da spec, de `shared/` nem dos manuais.

## Resultado

O detalhe do guest tem "Abrir console" no cabeçalho e o bloco Console na visão
geral. Cada nó online de `/proxmox` tem "Abrir shell". A web só oferece o link
e o comando para copiar. Os testes do lote, `web/tests` inteiro, o teste do
build e o typecheck passam.

Dois pontos para a sua revisão estão em "Escolhas": o comando de terminal some
na máquina desligada, e o texto da VM sem porta serial cita `console=ttyS0`.

## Arquivos

Criados:

- `web/src/modules/proxmox/ConsoleAccess.tsx` (`ConsoleAccess` e
  `ConsoleLink`, a mesma ação usada no cabeçalho)
- `web/src/modules/proxmox/console-messages.ts` (português e inglês)
- `web/src/components/proxmox/ConsoleAccess.stories.tsx` (8 variantes)
- `web/tests/modules/proxmox-console.test.tsx` (16 casos: AC-016 com 5, AC-017
  com 6 e AC-018 com 5)

Alterados:

- `web/src/modules/proxmox/GuestDetailPage.tsx` e `ProxmoxPage.tsx`
- `web/src/lib/types.ts`: `ProxmoxGuestConsole`, `ProxmoxNodeConsole` e
  `console` opcional no guest e no nó
- `web/tests/redesign-routes.json`: o hash de `lib/types.ts` e a nota.
  `lib/api.ts` não mudou, porque nenhuma rota é nova
- `web/tests/modules/fixtures.ts`: `proxmoxConsole` e `proxmoxNodeConsole`.
  `proxmoxGuest` e `proxmoxConnection` agora trazem `console`, como o serviço
- `mockup/data/proxmox.ts` e `resources/js/pages/proxmox-guest.tsx`
- `web/dev/preview.ts`: a rota do guest usa os dados da lista (contêiner 101,
  desligada 102, modelo 9000); a VM 110 não tem porta serial e a 120 não tem
  endereço
- `INTERFACE.md`

Não precisaram mudar: `web/tests/harness.tsx`,
`resources/js/pages/proxmox.tsx` e `resources/js/lib/mockup-shell.tsx`.

## RED observado

Com os tipos e as fixtures prontos e sem componente nem ligação: 1 pass e 15
fail. O caso que já passava é o do serviço antigo, sem `console`, que confere
a ausência do bloco. Os testes não mudaram depois do RED.

## Verificações

Última execução, sobre o código final:

| Verificação | Resultado |
| --- | --- |
| `proxmox-console.test.tsx`, cinco vezes seguidas | 16 pass, 0 fail, 22 expect em cada uma |
| `web/tests/modules` (28 arquivos) | 264 pass, 0 fail |
| `web/tests` inteiro (64 arquivos, inclui a linha acima) | 731 pass, 0 fail |
| `shared/tests/web-build.test.ts` | 4 pass, 0 fail |
| `bun run typecheck` | sem erros |

`web/tests` rodou em seis processos simultâneos, com o build e o typecheck ao
lado, e não no comando único do brief. As partes somam os 64 arquivos: 93, 87 e
84 casos de módulos, e 130, 150 e 187 dos demais. As cinco execuções do teste
novo foram em sequência, dentro de uma mesma chamada, sem falha intermitente.

`messages.gen.json` não aparece no `git status`. Nenhum teste antigo foi
ajustado; mudaram só as fixtures e o `redesign-routes.json`.

## Revisão visual

Método: `web/dev/preview.ts` com Playwright em 1440, 1024 e 390 px. Capturas
em `~/.cache/tmp/sv98-l3/`.

- **Estados percorridos nas três larguras**: contêiner ligado, VM com e sem
  porta serial, máquina desligada (também com foco), modelo, sem endereço,
  "copiado", nó online (fechado e com o comando aberto) e nó offline.
- **Temas**: `night`, `day` e `terminal`. Olhei todos os estados em `night` e
  uma amostra nos outros dois.
- **Medido**: nenhuma rolagem horizontal da página, em nenhuma largura nem
  tema, e nenhum erro de JavaScript. Em 390 px o comando quebra dentro do bloco.

Ajustes feitos:

- O bloco do comando tinha a mesma cor do painel e sumia. Agora usa o fundo
  `well`.
- O botão Copiar crescia ao virar "Copiado" e deslocava o comando. A largura
  ficou fixa em 120 px, medida antes e depois.
- O título da VM com porta serial citava o link mesmo sem endereço, e o texto
  do modelo negava um console que o título citava. Os dois foram reescritos.
- A frase do login ganhou sujeito: "O link abre a interface do Proxmox, que
  pede o login dela."

Depois dos textos finais, recapturei `night` e `day`, não `terminal`.

## Escolhas

- **Comando de terminal na máquina desligada e no modelo: não aparece.** A API
  devolve `command`, mas a CLI recusa a sessão nesses estados. Se quiser
  mostrá-lo, é a condição `access.text` em `ConsoleAccess.tsx`.
- **VM sem porta serial.** Além de `qm set`, o texto diz para desligar e ligar a
  VM e cita `console=ttyS0`, como a mensagem da CLI do lote 1.
- **Link desligado.** É um `<a role="link" aria-disabled="true">` sem `href`,
  que recebe foco para o leitor de tela chegar ao motivo. O do cabeçalho aponta
  para o mesmo motivo, que fica no bloco.
- **Máquina pausada.** A API a trata como `stopped`, e o motivo mostrado é "O
  console só abre com a máquina ligada."
- **Sem endereço.** "Abrir console" some do cabeçalho e do bloco. No nó, o
  comando aparece direto, sem o detalhe para abrir.
- **Login no nó.** O cartão não diz que a interface do Proxmox pede o login,
  para seguir compacto; o brief pede essa frase no bloco do guest.
- **Mockup.** `?console=no-serial`, `container`, `stopped`, `template` e
  `no-address` mostram os outros estados do detalhe.

## Não conferido

- Nenhum Proxmox real, nem a abertura do link na interface dele.
- O mockup e o Storybook não foram abertos no navegador: só typecheck e testes
  de cobertura e de renderização.
- A interface em inglês não foi vista na tela.
- Nenhum leitor de tela real.
- `bun run validate` e o slop test do Hallmark.

## Ocorrências

- Usei encadeamento, laços do shell e scripts Node em parte dos comandos,
  apesar da regra de um comando simples por vez.
- Um `cd` meu deixou a sessão em `setupvibe/`; voltei à raiz no comando
  seguinte.
- Os servidores do preview que abri, na porta 7498, foram encerrados pelo PID.

## Observação

O botão de `CopyCommand` cresce ao copiar em todos os lugares que o usam:
`min-w-26` é menor que "Copiado". Corrigi só aqui, porque
`web/src/components/ui/` está fora da lista deste lote.
