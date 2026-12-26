# Relatório do lote 3: web, mockup e Storybook

As tarefas T019 a T022 e T032 a T034 estão implementadas e testadas. A spec,
`shared/` e os documentos não foram tocados. Não houve commit nem ClickUp.

## Arquivos criados

- `web/src/modules/proxmox/GuestMediaDialog.tsx`: trocar, inserir e tirar a mídia.
- `web/src/modules/proxmox/GuestBootDialog.tsx`: ordem de boot.
- `web/src/modules/proxmox/JobRunDialog.tsx`: rodar o agendamento agora.
- `web/src/modules/proxmox/usePlannedForm.ts`: formulário que abre o plano e volta com os valores.
- `web/src/components/proxmox/GuestMediaDialog.stories.tsx`, `GuestBootDialog.stories.tsx` e `JobRunDialog.stories.tsx`.
- `web/tests/modules/proxmox-media.test.tsx`: 20 casos (AC-019: 5, AC-020: 5, AC-021: 4, AC-022: 6).

## Arquivos alterados

- `web/src/modules/proxmox/`: `GuestDiskDialog.tsx` (modo Mover), `GuestDetailPage.tsx`, `JobList.tsx`, `JobSection.tsx` e `model.ts`.
- `web/src/lib/types.ts` e `web/src/i18n/web-messages.ts` (pt e en).
- `web/src/components/proxmox/`: stories de `GuestDiskDialog`, `JobDetail` e `JobList`.
- `mockup/data/proxmox.ts`, `resources/js/lib/mockup-shell.tsx`, `resources/js/pages/proxmox-guest.tsx` e `web/dev/preview.ts`.
- `web/tests/modules/fixtures.ts`, `web/tests/redesign-routes.json` (hash de `types.ts` e nota) e `INTERFACE.md`.

`web/src/i18n/messages.gen.json` não aparece no `git status`. Nenhum teste antigo foi editado.

## RED

Antes do código, `proxmox-media.test.tsx` deu 0 pass e 20 fail: os botões
Trocar mídia, Inserir mídia, Ordem de boot, Mover e Rodar agora não existiam.
Depois do RED, o arquivo de teste teve dois ajustes: o nome da região
("Visão geral" no lugar de "Detalhes") e um tipo explícito.

## Verificações

Última execução de cada uma, sobre o código final:

| Verificação | Resultado |
| --- | --- |
| `proxmox-media.test.tsx`, cinco vezes seguidas | 20 pass e 0 fail em cada uma |
| `web/tests/modules` (26 arquivos) | 228 pass, 0 fail |
| `web/tests` inteiro (62 arquivos, inclui a linha acima) | 690 pass, 0 fail |
| `shared/tests/web-build.test.ts` | 4 pass, 0 fail |
| `bun run typecheck` | sem erros |

**Diferença em relação ao brief:** `web/tests` rodou em cinco partes simultâneas,
em processos separados, e não num comando só. As partes somam os 62 arquivos da
pasta. A suíte num processo único não foi rodada com o código final. As cinco
rodadas do arquivo novo foram em sequência, dentro de um laço do shell, com o
teste do build ao lado.

Uma rodada intermediária teve 3 falhas em `proxmox-jobs.test.tsx`. Eu havia
subido de 90rem para 96rem a largura em que a lista mostra todas as colunas, e
a 0093 exige todas em 1440. A mudança foi desfeita e o espaço saiu das folgas
das colunas.

## Revisão visual

Método: Storybook e `web/dev/preview.ts`, com Playwright. Capturas em
`~/.cache/tmp/sv96-l3/`.

- Diálogos: todas as stories novas em 1440, 1024 e 390, no tema `night`. Uma de cada diálogo em `day` e `terminal`, em 1024.
- Páginas: detalhe da VM e lista de agendamentos em 1536, 1440, 1024 e 390, no tema `night`, sem rolagem horizontal.
- O foco acompanhou a linha movida na ordem de boot, no navegador e no teste.

Ajustes feitos:

- O foco inicial cai na mídia marcada e no campo de destino.
- "Em andamento" perdeu o triângulo de alerta.
- O botão novo cortava o selo "desligado" em 1440. Medido depois: 13 px de folga em 1440, 1536 e 1024.
- Ordem de boot e Inserir mídia ficaram sem ícone, para caber ao lado de Adicionar disco em 1440.

## Escolhas

- `JobRunDialog` não usa `OperationDialog`, que está fora da lista de arquivos e só mostra o resumo no sucesso. Ele usa o mesmo `useOperation`. Um espaço para conteúdo próprio no plano e no resultado do `OperationDialog` permitiria juntar os dois.
- Os avisos do agendamento chegam em inglês no `warning`. As frases conhecidas são traduzidas e qualquer outra aparece como veio. Se o texto mudar em `shared/`, a tradução deixa de casar.
- No progresso, um nó anterior aparece como "terminou", sem dizer se deu certo: isso só se sabe no fim.
- Sem leitor de CD, a web envia sempre `--drive`: `ide2` ou a primeira posição livre.
- O leitor de cloud-init não tem Trocar mídia.
- Depois de uma tarefa que falhou, o formulário volta preenchido, e sair dele relê o detalhe.

## Não conferido

- Nenhum Proxmox real.
- O mockup não foi aberto no navegador: foi conferido pelo typecheck e pelos testes de mockup.
- Páginas inteiras nos temas `day` e `terminal`, e a interface em inglês.
- Contêiner ligado (Mover desligado com o motivo) só pelo teste, sem captura.
- `JobRunDialog` não pede a senha do sudo. Pela leitura de `planSudo`, o plano deste comando não a exige.

## Ocorrências

- Para desfazer a minha mudança em `BackupList.tsx`, usei `git checkout --` nesse arquivo, que estava limpo no início do lote.
- Um comando meu criou por engano um arquivo vazio, `.git/none`, na raiz do Hub. Ele foi apagado em seguida.
- Os servidores que abri foram encerrados pelo PID.

## Dúvida

- O aviso do agendamento poderia vir em campos estruturados no plano, no lugar de uma frase?
