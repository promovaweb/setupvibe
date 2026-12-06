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

Comentário aberto em spec não impede a aprovação do mockup quando trata de
servidor; mostre a lista e deixe a pessoa escolher.

## Passeio final

Antes de pedir a aprovação, entregue à pessoa o roteiro do passeio: a lista
das rotas (`specsfy mockup routes`), na ordem do caminho principal do
produto, com o endereço do mockup e a sugestão de olhar cada tela em três
resoluções da barra: Full HD, tablet e celular.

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
