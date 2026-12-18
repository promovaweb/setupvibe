# Modo aprovar

A aprovação do mockup libera a fase de servidor. Ela registra que a pessoa
navegou pelo sistema, viu as telas com dados falsos e aceita que o servidor
seja construído para entregar exatamente aquilo.

## Condições

Rode e leia cada resultado:

```bash
specsfy project show --project <raiz>
specsfy feedback list --status open --project <raiz>
specsfy feedback list --status planned --project <raiz>
specsfy comments list --status open --project <raiz>
specsfy mockup check --project <raiz>
specsfy storybook scan --project <raiz>
```

Para cada spec da fase:

```bash
specsfy gate mockup <spec> --project <raiz>
specsfy gate storybook <spec> --project <raiz>
```

| Condição | Como fica satisfeita |
| --- | --- |
| nenhuma sugestão `open` ou `planned` | modos `triar` e `aplicar` |
| nenhuma tarefa `R` aberta | modo `aplicar` |
| toda tela da spec com rota, dados e as variações `default`, `empty` e `error` | `gate mockup` passa |
| todo componente da spec com story e aprovação válida | `gate storybook` passa |
| tarefas de interface da fase fechadas | `specsfy tasks status` em cada uma |
| telas conferidas contra o `DESIGNSYSTEM.MD` | revisão abaixo, com o validador em `PASS` |

## Revisão contra o design system

Antes do passeio, rode
`node .agents/skills/specsfy-setup/scripts/check_design_system.mjs --project <raiz>`
(ainda sem command no binário). Em cada rota, revise com a skill
`designfy-review` e confira:

| Item | Como conferir |
| --- | --- |
| componentes | os itens da tabela `Componentes e exemplos do Designfy` da spec estão na tela, partindo do exemplo citado |
| tema | só papéis do tema; cor, fonte e raio iguais ao `Tema do projeto` nos dois modos |
| estados | as variações da rota cobrem os estados de cada item no catálogo (`designfy catalog show <id>`, tool `catalog_show`) |
| responsivo | celular, tablet e Full HD sem rolagem horizontal, com a skill `designfy-responsive` e `designfy capture run` (tool `capture_run`) |
| acessibilidade | foco visível, ordem de teclado, nome nos controles, estado com texto, pela skill `designfy-accessibility` |

Sem o Designfy instalado, confira só o tema e os estados pelo
`DESIGNSYSTEM.MD` e avise a pessoa que a revisão do Designfy ficou de fora.

Diferença encontrada vira tarefa `R` pelo modo `triar`, ou exceção com
alcance quando a pessoa confirmar que a tela fica assim.

Marcações com `verdict: approved` já estão `applied` e não contam como
sugestão aberta; liste-as com `specsfy feedback list --status applied` para
mostrar à pessoa o que ela já aprovou tela a tela.

Comentário aberto em spec não impede a aprovação do mockup quando trata de
servidor; mostre a lista e deixe a pessoa escolher.

## Passeio final

Antes de pedir a aprovação, entregue à pessoa o roteiro do passeio: a lista
das rotas (`specsfy mockup routes`), na ordem do caminho principal do
produto, com o endereço do mockup e a sugestão de olhar cada tela em três
resoluções do menu da prévia do painel: Full HD, Tablet e Celular. A
pessoa aprova cada tela no botão **Aprovar** da barra flutuante, em frente
à página, ou diz que aprova e a skill registra.

## Registrar

Só depois de a pessoa dizer que aprova:

```bash
specsfy mockup approve --by "<nome da pessoa>" --note "<observação, se houver>" --project <raiz>
specsfy project phase backend --project <raiz>
```

O `mockup approve` recusa com sugestão aberta e diz qual. O
`project phase backend` confere de novo as condições. Não use `--force`
sem pedido explícito, e nesse caso grave o motivo com `--reason`.

## Depois da aprovação

- As páginas, os componentes e os tipos das props são o contrato do
  servidor: a fase `backend` entrega as mesmas props que os dados falsos
  entregavam.
- O mockup continua no ar para a comparação lado a lado com a aplicação.
- Sugestão nova depois da aprovação é tratada pela mesma skill; quando
  altera tela já aprovada, a pessoa decide se reabre a aprovação.
