# Relatório do lote 3 da spec 0094: web, mockup e Storybook

## RED

Com tipos, leituras de `api.ts`, fixtures e rotas do harness prontos e nenhum
componente novo, `web/tests/modules/proxmox-create.test.tsx` deu **0 passam,
20 falham**: 5 casos em AC-025, 4 em AC-026, 6 em AC-027 e 5 em AC-028.

Na primeira execução com o código pronto, 2 dos 20 casos falharam por erro
do próprio teste: o cliente sempre envia `args: []`, e o auxiliar `command`
omitia o campo. Corrigi o auxiliar e a comparação segue exata.

## Entrega

T025 a T028 (testes) e T038 a T040 (web), com mockup, preview e Storybook.

Arquivos criados, em `setupvibe/`:

- `web/src/modules/proxmox/GuestCreateForm.tsx`, `GuestConfigDialog.tsx` e
  `DiskResizeDialog.tsx`
- `web/src/components/proxmox/GuestCreateForm.stories.tsx`,
  `GuestConfigDialog.stories.tsx` e `DiskResizeDialog.stories.tsx`
- `web/tests/modules/proxmox-create.test.tsx`

Arquivos alterados:

- `web/src/modules/proxmox/model.ts`, `ProxmoxPage.tsx` e `GuestDetailPage.tsx`
- `web/src/lib/api.ts`, `web/src/lib/types.ts` e `web/src/i18n/web-messages.ts`
- `mockup/data/proxmox.ts`, `resources/js/lib/mockup-shell.tsx`,
  `resources/js/pages/proxmox.tsx` (só o comentário) e `web/dev/preview.ts`
- `web/tests/harness.tsx`, `web/tests/modules/fixtures.ts`,
  `web/tests/redesign-routes.json` e `INTERFACE.md`

## Diferenças em relação ao brief

1. **`onboot` em `proxmox guest set` vai como texto** (`"true"` ou `"false"`),
   não como booleano. O tipo de opção da web é `string | true`, e
   `lib/operations.ts` é congelado por hash e está fora da lista de arquivos.
   Pela leitura do código, a API aceita as duas formas, e o texto gera o
   comando equivalente certo (`--onboot false`). O `protected` da 0093 já faz
   assim.
2. **Formulário em diálogo largo**, e não em painel lateral: é o padrão do
   `JobForm`, que o brief manda seguir.
3. **Um par de botões para a lista inteira.** A lista de guests é uma só para
   todas as conexões. Com mais de um servidor respondendo, o formulário mostra
   o campo Servidor.

## Escolhas

- Editar lê os valores atuais por um plano (dry run) de `proxmox guest set`,
  porque o detalhe não traz swap nem núcleos por soquete.
- Editar não aparece com o guest em estado desconhecido. Aumentar não aparece
  em CD, modelo, pasta ou dispositivo do nó nem em disco de tamanho
  desconhecido.
- Falha ao ler as ISOs não impede a VM sem mídia. Falha ao ler as bridges
  impede a criação.
- Plano recusado ou cancelado volta ao formulário preenchido.
- Chave pública com mais de 1.024 caracteres tem mensagem própria.

## Comandos e resultados

| Comando (em subshell, com `TMPDIR=$HOME/.cache/tmp`) | Última execução |
| --- | --- |
| `bun test web/tests/modules/proxmox-create.test.tsx` | 20 passam, 0 falham |
| `bun test web/tests/modules` | 187 passam, 0 falham (24 arquivos) |
| `bun test ./web/tests/*.test.ts ./web/tests/*.test.tsx` | 451 passam, 0 falham (35 arquivos) |
| `bun run typecheck` | saída 0 |

- O teste novo rodou cinco vezes seguidas, uma por comando: 20 passam e 0
  falham em todas.
- `web/tests` foi dividido em duas partes simultâneas (`modules` e os arquivos
  da raiz), que somam 638 testes em 59 arquivos.
- Uma execução anterior de `web/tests` inteiro deu 637 passam e 1 falha:
  `pin-wording.test.tsx` recusou a palavra "senha" na frase sobre o acesso ao
  contêiner. Reescrevi a frase, sem mexer no teste.
- `bun run validate` não foi rodado: é do orquestrador.

## Revisão visual

Capturas com o Playwright sobre o Storybook, em
`$HOME/.cache/tmp/sv94-l3/`:

- tema night em 1440, 1024 e 390 px: todas as stories dos três componentes.
  Plano, andamento, falha e resultado foram capturados só na criação de VM; em
  Editar e Aumentar, esses passos foram vistos só pelos testes;
- tema day em 1440, 1024 e 390 px: os estados principais, a página Proxmox e o
  detalhe do guest;
- tema terminal em 1440 e 390 px: uma seleção. No Storybook ele saiu claro.

Um script procurou estouro horizontal em cada captura e não achou nenhum.
Abri e li uma amostra que cobre todos os estados obrigatórios, não cada
arquivo.

Estados percorridos: carregando, sem ISO, sem template, erro de leitura, campo
inválido, plano, em andamento, falha e resultado.

Ajustes feitos: ajuda nos campos que deixavam um vão no celular (Núcleos,
Memória, Endereço com máscara), ajuda do nome em Editar, que falava em "máquina
nova", e o aviso de VM sem mídia, que agora diz o que fazer.

As duas rotas novas do preview responderam certo por `curl` na porta 7395. O
Storybook (6107) e o preview foram encerrados pelo PID.

## Testes antigos ajustados

Nenhum teste antigo mudou. Em `redesign-routes.json` atualizei os hashes de
`lib/api.ts` e `lib/types.ts`, as duas rotas novas e a nota.

## Não conferido

- Nada rodou contra um Proxmox real.
- O mockup foi conferido só pelos testes de renderização e cobertura, sem
  abrir no navegador.
- No preview, o plano de operações não traz `config`, então Editar deve mostrar
  o erro de leitura ali. Corrigir isso pede mexer nas respostas de operação do
  `web/dev/preview.ts`, fora do que o brief libera.
- Leitor de tela real e as telas em inglês não foram vistos.

## Dúvidas

Nenhuma impede o aceite. Vale confirmar o item 1 das diferenças (`onboot` como
texto).
