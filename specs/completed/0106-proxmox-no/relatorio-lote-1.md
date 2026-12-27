# Relatório do lote 1 da spec 0106: Proxmox nó na CLI

O núcleo e os commands de `proxmox node` estão prontos (T001 a T011 e T024 a
T026). Os 47 testes novos passam e o typecheck está limpo. Na regressão, um
teste antigo falha: o `proxmox-mcp-parity` cobra as tools MCP dos 20 commands
novos, que são de um lote seguinte.

Nada foi provado num servidor Proxmox real.

## Arquivos

| Arquivo | Mudança |
| --- | --- |
| `shared/proxmox/node.ts` | novo: leituras, planos, escritas e máscara de registros |
| `shared/commands/proxmox.ts` | 20 commands novos em `proxmox node`, cabeçalho e descrição do grupo |
| `shared/tests/proxmox-node.test.ts` | novo: AC-001 a AC-004, 19 casos |
| `shared/tests/proxmox-node-write.test.ts` | novo: AC-005 a AC-011, 28 casos |

`resources.ts`, `connections.ts`, `storage.ts`, `transport.ts`, o roteador e o
catálogo da API ficaram como estavam. Nenhum teste antigo foi ajustado.
`proxmox node console` não mudou.

## RED

| Arquivo | Resultado antes do código |
| --- | --- |
| `proxmox-node.test.ts` | 0 pass, 19 fail |
| `proxmox-node-write.test.ts` | 0 pass, 28 fail |

As falhas vieram de `Unknown subcommand for "node"`: os commands não existiam.
Todo AC tem três casos ou mais.

Depois do código, mudei um caso do AC-011. A ação inexistente
(`power hibernate`) passou a ser conferida direto no parser, porque o auxiliar
do teste acrescenta `--connection` e o parser recusava essa opção antes.

## Verificações

Contagem da última execução de cada arquivo do lote:

| Comando | Resultado |
| --- | --- |
| `bun test shared/tests/proxmox-node.test.ts` | 19 pass, 0 fail, 109 expects |
| `bun test shared/tests/proxmox-node-write.test.ts` | 28 pass, 0 fail, 202 expects |
| `bun run typecheck` | sem erros |

Regressão, um arquivo por vez (pass/fail):

| Arquivos | Resultado |
| --- | --- |
| `cli-contracts`, `help-examples-edition`, `parity` | 4/0, 3/0, 3/0 |
| `service-api-parity-ops`, `tui-proxmox` | 12/0, 38/0 |
| **`proxmox-mcp-parity`** | **9/1** |
| `proxmox-access`, `-write`, `-api`, `-mcp` | 18/0, 47/0, 20/0, 15/0 |
| `proxmox-actions`, `proxmox-api`, `proxmox-connections` | 13/0, 15/0, 12/0 |
| `proxmox-backups`, `-api`, `-mcp`, `backup-update`, `backup-jobs` | 46/0, 13/0, 15/0, 14/0, 54/0 |
| `proxmox-cloudinit`, `-drive`, `-api`, `-mcp` | 39/0, 24/0, 17/0, 14/0 |
| `proxmox-cluster`, `-write`, `-api`, `-mcp` | 14/0, 35/0, 17/0, 14/0 |
| `proxmox-console`, `-attach`, `-api`, `-mcp` | 12/0, 23/0, 10/0, 11/0 |
| `proxmox-create-api`, `-mcp`, `disk-move` | 14/0, 15/0, 13/0 |
| `proxmox-disks`, `-write`, `-api`, `-mcp` | 25/0, 61/0, 19/0, 16/0 |
| `proxmox-files`, `-write`, `-api`, `-mcp` | 15/0, 32/0, 21/0, 14/0 |
| `proxmox-firewall`, `-write`, `-api`, `-mcp` | 23/0, 45/0, 15/0, 13/0 |
| `proxmox-guest-config`, `-create`, `-hardware`, `-media` | 22/0, 44/0, 45/0, 29/0 |
| `proxmox-hardware-api`, `-mcp`, `proxmox-images` | 14/0, 15/0, 41/0 |
| `proxmox-job-run`, `jobs-api`, `jobs-mcp` | 23/0, 13/0, 14/0 |
| `proxmox-lifecycle`, `-api`, `-mcp` | 21/0, 10/0, 14/0 |
| `proxmox-media-api`, `-mcp`, `proxmox-migrate` | 14/0, 14/0, 16/0 |
| `proxmox-network`, `-write`, `-api`, `-mcp` | 22/0, 46/0, 19/0, 17/0 |
| `proxmox-resources`, `snapshots`, `transport` | 14/0, 27/0, 14/0 |
| `proxmox-storage`, `-write`, `-api`, `-mcp` | 14/0, 35/0, 22/0, 13/0 |

A falha é o caso `AC-018 every leaf command of proxmox is behind a tool`.

A regressão rodou antes do último ajuste, que mudou dois textos da alta
disponibilidade e um comentário, só em `node.ts`. Depois dele rodei de novo o
typecheck e os dois arquivos do lote. O `bun run validate` ficou com o
orquestrador.

## O que os fontes do Proxmox mudaram em relação à spec

1. **Energia não gera tarefa.** `POST /nodes/{node}/status` devolve vazio. O
   resultado diz que o pedido foi enviado e que não há espera, em qualquer nó.
2. **O `dns set` manda tudo.** O Proxmox apaga o servidor omitido, então o
   pedido leva sempre a lista inteira e o `search`.
3. **O changelog pede `Sys.Modify`**, não `Sys.Audit`.
4. **`reload` pode virar restart** num serviço que não sabe recarregar, e não faz
   nada num serviço parado. O plano avisa e o serviço parado é recusado.
5. **`errors=1` traz também avisos e tarefas em curso.** O `--errors` usa
   `statusfilter=error,unknown` com `source=archive`.
6. **Nenhuma rota usada exige `root@pam`.** Todas aceitam token, então a recusa
   por token prevista no brief não se aplicou.

## Privilégios conferidos

| Operação | Rota em `/nodes/{node}` | Privilégio |
| --- | --- | --- |
| estado | `GET /status`, `/apt/versions`, `/apt/repositories` | `Sys.Audit` |
| assinatura | `GET /subscription` | qualquer usuário |
| serviços | `GET /services` | `Sys.Audit` |
| ação de serviço | `POST /services/{s}/{ação}` | `Sys.Modify` |
| atualizações | `GET /apt/update` | `Sys.Audit` ou `Sys.Modify` |
| renovar a lista | `POST /apt/update` | `Sys.Modify` |
| changelog | `GET /apt/changelog` | `Sys.Modify` |
| DNS e fuso | `GET` e `PUT` em `/dns` e `/time` | `Sys.Audit`, `Sys.Modify` |
| registros | `GET /journal` | `Sys.Syslog` |
| tarefas | `GET /tasks`, `/status`, `/log` | dono da tarefa ou `Sys.Audit` |
| energia | `POST /status` | `Sys.PowerMgmt` |

Conferido no branch master de `pve-manager` e pacotes vizinhos. O comando de
atualização e as políticas de HA foram conferidos no `pve-docs`. O manual
escreve `apt full-upgrade`; o guia usa o `dist-upgrade` do brief, que é o mesmo
comando.

## Escolhas

- **`journal` no lugar de `syslog`:** o `syslog` conta do início, sem dar as
  últimas linhas. O filtro por serviço é feito aqui, porque só versões novas o
  aceitam. Sem `--since`, a busca cobre as últimas 5000 linhas e avisa.
- **Parar serviço essencial** é recusado já no `--dry-run`. Restart e reload
  sem `--allow-essential` mostram o plano com o motivo da recusa.
- **Perder a tarefa ao reiniciar um serviço essencial** não vira erro: o
  resultado diz que ela não pôde ser acompanhada.
- **Quórum que não pôde ser lido** recusa a energia.
- **Nó omitido** (`--node`) vale só quando a conexão tem um nó.
- **Data da lista de pacotes:** vem da última tarefa `aptupdate` com sucesso, e
  fica `null` sem ela.

## Não conferido

- Nenhuma operação rodou num nó real, por API ou `pvesh`.
- Os 180 s de espera das máquinas são o padrão da rota `stopall`. Não li a
  unidade `pve-guests`, que a chama no desligamento.
- Um kernel fixado de propósito aparece como reinício pendente, porque a API
  não informa a fixação.
- O changelog usa o limite de 10 s do transporte, igual ao do Proxmox. Num
  repositório lento, pode estourar.
- Versões antigas do Proxmox podem devolver só o primeiro domínio do `search`.
  Um `dns set` só de servidores gravaria esse valor.
- A máscara cobre os formatos testados. Um segredo solto, sem nome ao lado, não
  é reconhecido.

## Desvios do brief

- Enviei várias chamadas de ferramenta na mesma resposta e usei comandos
  encadeados durante a leitura e a escrita do código. Parte das primeiras
  execuções dos testes também saiu assim. A regressão e as execuções finais
  saíram uma por vez.
- Usei dois scripts Node descartáveis no scratchpad da sessão, fora do
  repositório, para editar `proxmox.ts` e `node.ts`.
- Não houve Git nem ClickUp, e a spec não foi editada.

## Para os próximos lotes

- API do serviço, tools MCP, web, TUI e manuais dos 20 commands. As tools
  resolvem a falha do `proxmox-mcp-parity`.
- `docs:coverage` não foi rodado e deve cobrar os manuais.

## Dúvida

A spec fala em acompanhar a tarefa de energia fora do nó da conexão. Como essa
tarefa não existe, convém ajustar o texto. Se for desejável esperar o nó voltar,
isso seria uma leitura repetida de `/nodes`, a decidir.
