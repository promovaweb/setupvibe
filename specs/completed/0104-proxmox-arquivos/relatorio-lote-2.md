# Relatório do lote 2 da spec 0104: arquivos do Proxmox na API e no MCP

T027 e T028 estão implementadas, com os testes de T012 a T017. O typecheck
passa e nenhum teste rodado ficou com falha. Não rodei `bun run validate`, Git
nem ClickUp, e não editei a spec.

## O que existe agora

- **API, leituras** em `/api/v1/proxmox/:connection/`: `images` com o tipo
  `disk` e o filtro, `image-targets`, `snippets` e `snippets/content`.
- **API, escritas próprias**: `POST images/upload` (corpo binário em fluxo) e
  `PUT snippets/content` (só com sessão).
- **Operações**: `image download` com `kind: disk`, `image template`,
  `image remove`, `snippet remove` e as quatro opções `custom-*` de
  `guest cloudinit set`. `image upload` e `snippet write` pela rota de
  operações dão 400 com a rota certa na mensagem.
- **MCP**: `proxmox_files` e `proxmox_files_action`, por stdio e HTTP. O total
  vai de 93 para 95 tools, e as `proxmox_` de 44 para 46.

## Arquivos

Criados:

- `shared/tests/proxmox-files-api.test.ts` (20 testes, AC-012 a AC-014)
- `shared/tests/proxmox-files-mcp.test.ts` (14 testes, AC-015 a AC-017)

Alterados na lista do brief:

- `shared/service/api/routes/proxmox.ts`: rotas, esquemas e o campo
  `cloudInit.customFiles` no detalhe do guest.
- `shared/service/api/openapi.ts`: rotas novas, corpo binário e o status 411.
- `shared/service/api/operations/catalog.ts`: recusa dos dois commands com
  arquivo, `custom-*` vazio aceito e os dois commands em `MACHINE_COMMANDS`,
  para o MCP HTTP registrá-los. O registro guarda só o caminho do arquivo.
- `shared/parity.ts`: três leituras, duas escritas com rota própria e duas
  operações, sem `key`.
- `shared/mcp/tools.ts`: as duas tools.

Servidor HTTP em `shared/service/`, uma mudança por arquivo:

| Arquivo | Mudança |
| --- | --- |
| `server.ts` | O limite de 8 MiB do Bun saiu. Os corpos JSON seguem limitados por `readBody`, inclusive sem `Content-Length` |
| `router.ts` | `maxBody` e `binaryBody` por rota; sem eles, vale o teto de 1 MiB |
| `auth/guard.ts` | `application/octet-stream` aceito só na rota com `binaryBody` |
| `api/runtime.ts`, `api/routes.ts` | Declaram e repassam `maxBody` e `binaryBody` |
| `api/errors.ts` | `length_required` (411) e `too_large` (413) |
| `api/operations/index.ts` | `runInService`: operação executada no próprio processo, com eventos e cancelamento; `runOperation` passou a usar as mesmas partes |

O núcleo do lote 1 só lia de um caminho local, e o envio pela API precisa de um
fluxo. Por isso mudei:

- `shared/proxmox/transport.ts`: `nodeCommand` aceita entrada por `stdin` e o
  envio aceita `signal`.
- `shared/proxmox/files.ts`: origem em fluxo no envio e conteúdo direto no
  snippet. Na conexão local grava com `install`, `dd` e `mv`, confere o
  checksum antes do `mv` e apaga o resto se falhar.
- `shared/proxmox/cloudinit.ts`: `customFilesOf` exportada.
- `shared/commands/proxmox.ts`: duas linhas do plano, porque `file` e `from`
  agora podem ser nulos.

## RED

| Arquivo | Antes do código | Motivo |
| --- | --- | --- |
| `proxmox-files-api` | 0 pass, 20 fail | Rotas 404, `command_not_allowed`, 413 do router, guard recusando o corpo binário |
| `proxmox-files-mcp` | 0 pass, 14 fail | `Tool proxmox_files not found` |

Depois do RED corrigi expectativas minhas nos dois arquivos novos:

- `snippets` deixou de esperar `configured`, que o command não traz.
- `image remove` não tem `required` na tabela de paridade existente.
- A criação do template também envia o `resize` do disco.
- O `sleep` falso passou a ceder o processador (`Bun.sleep(1)`).

## Verificações

Contagens da última execução de cada arquivo. Os três primeiros itens e
`service-server` rodaram de novo no fim. Os demais rodaram antes dos últimos
ajustes, que foram `customFiles` opcional e um comentário em `server.ts`, com
exceção de `proxmox-api` e dos que vêm depois dele na lista.

| Comando | Resultado |
| --- | --- |
| `bun run typecheck` | Sem erros |
| `proxmox-files-api` | 20 pass, 0 fail |
| `proxmox-files-mcp` | 14 pass, 0 fail |
| `service-server` | 4 pass, 0 fail |
| `proxmox-files` | 15 pass, 0 fail |
| `proxmox-files-write` | 29 pass, 0 fail |
| `mcp-tools` | 20 pass, 0 fail |
| `mcp-stdio-parity` | 6 pass, 0 fail, na execução que atualizou o snapshot |
| `proxmox-mcp-parity` | 10 pass, 0 fail |
| `parity` | 3 pass, 0 fail |
| `service-api-openapi` | 3 pass, 0 fail |
| `service-api-parity-ops` | 12 pass, 0 fail |
| `proxmox-create-mcp` | 15 pass, 0 fail |
| `proxmox-hardware-mcp` | 15 pass, 0 fail |
| `proxmox-media-mcp` | 14 pass, 0 fail |
| `proxmox-cloudinit-mcp` | 14 pass, 0 fail |
| `proxmox-console-mcp` | 11 pass, 0 fail |
| `proxmox-api` | 15 pass, 0 fail |
| `proxmox-network-mcp` | 17 pass, 0 fail |
| `proxmox-storage-mcp` | 13 pass, 0 fail |
| `proxmox-access-mcp` | 15 pass, 0 fail |
| `proxmox-firewall-mcp` | 13 pass, 0 fail |
| `proxmox-cluster-mcp` | 14 pass, 0 fail |
| `service-api-operations` | 6 pass, 0 fail |
| `service-api-auth` | 4 pass, 0 fail |
| `service-api-parity` | 4 pass, 0 fail |
| `service-mcp-http` | 5 pass, 0 fail |
| `service-mcp-tools` | 8 pass, 0 fail |
| `proxmox-transport` | 14 pass, 0 fail |
| `proxmox-cloudinit` | 39 pass, 0 fail |
| `proxmox-cloudinit-api` | 17 pass, 0 fail |
| `proxmox-images` | 41 pass, 0 fail |
| `proxmox-create-api` | 14 pass, 0 fail |
| `proxmox-hardware-api` | 14 pass, 0 fail |
| `proxmox-media-api` | 14 pass, 0 fail |
| `proxmox-network-api` | 19 pass, 0 fail |
| `proxmox-storage-api` | 22 pass, 0 fail |
| `proxmox-access-api` | 20 pass, 0 fail |
| `proxmox-firewall-api` | 15 pass, 0 fail |
| `proxmox-cluster-api` | 17 pass, 0 fail |
| `service-api-openapi-explorer` | 6 pass, 0 fail |

Duas provas avulsas, com scripts fora do repositório:

- `Bun.serve` com 600 MiB e leitura lenta: pico de 60 MiB de memória, e
  `request.signal` avisa quando o cliente sai.
- Entrada por `stdin` com processo real: 400 MiB para um leitor lento, todos
  recebidos, com pico de 50 MiB. Falha da origem, saída antecipada, tempo
  esgotado e programa ausente terminam com erro claro.

## Testes antigos ajustados

- `proxmox-{create,hardware,media,cloudinit,console,network,storage,access,firewall}-mcp`:
  as duas tools na lista `AFTER`.
- `proxmox-cluster-mcp`: contagens 44 para 46 e 93 para 95.
- `mcp-tools`: os dois nomes e a contagem 95.
- `proxmox-mcp-parity`: os dois nomes, as chamadas novas e `snippet show` na
  lista do que fica com a pessoa. A falha herdada do lote 1 saiu.
- `mcp-stdio-parity.test.ts.snap`: oito linhas, só as duas tools.
- `proxmox-create-api`: o campo `format` nas imagens. **Não é contagem**: é o
  esquema de `images`, que ganhou o dado da imagem de disco.

## Decisões

- **O envio ocupa a vez das operações** enquanto dura, e o 201 só chega no fim.
  Responder antes cortaria o fluxo. O limite de tempo é de 6 horas.
- **Cancelamento**: sair antes do último byte cancela; depois dele, o envio
  continua. `DELETE /api/v1/operations/{id}` também cancela.
- **`cloudInit.customFiles`** só aparece quando a VM tem `cicustom`, para o
  detalhe dos outros guests continuar igual ao do command.
- **Caminho no MCP** precisa ser absoluto.
- `proxmox_images` e `proxmox_image_manage` continuam sem o tipo `disk`, que
  fica em `proxmox_files` e `proxmox_files_action`.

## Não conferido

- Nada rodou contra um Proxmox real, nem `install`, `dd` e `mv` num nó com
  `sudo`. O sudoers precisa permitir os três na conexão local sem root.
- Resposta antecipada (`dry_run` ou 400) com um corpo grande ainda chegando:
  não medi o que o cliente vê.
- `docs-cli-reference`, `docs-mcp-reference` e `docs:coverage` não foram
  rodados. O brief já prevê que reclamem até o lote 5.
- Os demais testes do projeto, que ficam com o `bun run validate`.

## Desvios do brief

- Mandei mais de uma chamada de ferramenta na mesma resposta várias vezes,
  mesmo depois de notar o erro. Em alguns casos foram um script de edição e
  um teste, ou dois testes seguidos. Também encadeei leituras com `;`. Nenhuma
  travou nem falhou por isso, mas a regra pedia uma por vez.
- Os scripts temporários ficaram na pasta de rascunho da sessão, fora do
  repositório.

## Para os próximos lotes

- **Web**:
  - O plano do envio precisa do `Content-Length`, que o navegador não
    deixa declarar sem mandar o corpo. A web teria de enviar o arquivo inteiro
    para ver o plano. A alternativa é um parâmetro de tamanho, que não criei.
  - A web envia `filename` com a extensão certa: um `.img` de disco precisa
    virar `.qcow2`, `.raw` ou `.vmdk`.
  - A lista `images` passa a trazer `kind: disk`; conferir as telas que a
    usam.
  - `snippets` não diz se algum storage aceita snippets. Para o estado vazio,
    `image-targets` traz os `contents` de cada storage.
- **TUI**: preencher `key` nas sete linhas novas de `shared/parity.ts`.
- **Manuais**: as duas tools, as rotas e a regra do sudoers.

## Dúvida

- Aceitar um parâmetro `size` no `dry_run` do envio, para a web mostrar o
  plano sem mandar o arquivo? Recomendo sim, no lote da web.
