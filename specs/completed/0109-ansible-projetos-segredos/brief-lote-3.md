# Brief do lote 3 — spec 0109 (Ansible na API do serviço e no MCP)

Você é um subagente. O orquestrador (terminal `t5zj`) revisa, valida e cuida
de Git, release e ClickUp. Você não faz `git add`, commit, push, tag nem
nada no ClickUp, e não edita a spec.

## Regras de trabalho

- Pasta de trabalho: `/home/luizeof/hub`, a raiz do Hub. Não troque o
  diretório da sessão. Rode os comandos do SetupVibe em subshell:
  `(cd setupvibe && <comando>)`.
- Rode um comando simples por vez, sem laços nem arrays do shell.
- Só Bun e Node. Nada de Python.
- `/tmp` é memória nesta máquina: use `TMPDIR=$HOME/.cache/tmp` nos
  comandos de teste.
- Nunca rode a suíte inteira. Rode só os arquivos do lote, juntos e em
  paralelo num comando só, para terminar logo:
  `(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 600 bun test --parallel=4 <arquivo> <arquivo> < /dev/null)`.
- O `bun run validate` fica com o orquestrador. Você pode rodar
  `(cd setupvibe && timeout 900 bun run typecheck < /dev/null)`.
- Nunca encerre processos por nome (`pkill`, `killall`). Se subir um
  processo, encerre só o PID que você criou.
- Nunca use `rm` com variável ou curinga (`rm $X/*`, `rm -rf "$DIR"`): a
  guarda da máquina barra e abre um diálogo que ninguém vai responder.
  Apague por caminho literal, um arquivo por comando. Se algum comando for
  barrado, não insista: siga por outro caminho e anote no relatório.
- Código, nomes, mensagens da CLI e comentários em inglês, no padrão dos
  arquivos vizinhos.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

- Nenhum teste da suíte usa rede, SSH, o Ansible instalado, o `service.db`
  real, o cofre real nem a pasta `~/.setupvibe` real: use um executor falso
  com saídas gravadas e pastas temporárias. Para gravar as saídas, você pode
  rodar o Ansible desta máquina (core 2.19) numa pasta em
  `$HOME/.cache/tmp/sv109-lab`, só contra `localhost` com
  `ansible_connection: local`. Nunca aponte para outra máquina.
- **Segredo**: o valor de um segredo e a chave de um ambiente nunca vão em
  argumento, em variável de ambiente, em registro, em mensagem de erro nem
  em corpo de operação. Todo teste que envolve segredo procura o valor em
  tudo que o command produziu e no que o executor falso recebeu.

## O pedido

Os lotes 1 e 2 fizeram o módulo Ansible na CLI. Este lote o leva à API do
serviço e ao MCP, por stdio e por HTTP, chamando os mesmos commands. Web, TUI
e manuais ficam para depois.

## As regras deste lote (leia duas vezes)

- **Nenhuma resposta da API ou do MCP traz valor de segredo, chave ou frase.**
  Nem em erro, evento, plano, diferença, registro ou auditoria.
- **Valor, chave e frase entram na API só em rota própria, com sessão**, no
  modelo da rota de senha do armazenamento do Proxmox: valor do segredo
  (criar e trocar), cadastrar chave, exportar e importar chave com a frase, e
  proteger não recebe valor. Elas têm o mesmo registro de execução dos
  commands e nunca passam por `POST /api/v1/operations`. Uma operação que
  traga valor ou chave é recusada com 400, sem repetir o que veio.
- **O arquivo exportado fica na máquina do serviço**: a rota recebe o caminho
  e devolve o caminho e a data, não o conteúdo. A regra do repositório Git
  vale igual.
- **O MCP não define nem mostra valor, não mexe em chave e não remove segredo
  nem projeto.** Pode gerar um segredo que falta (sem trocar um existente) e
  proteger uma senha aberta. O que não existe é recusado dizendo onde fazer:
  CLI, TUI ou web.
- **Plano por padrão no MCP**: só executa com `dry_run: false` e
  `confirm: true`. Esquema estrito, como nas tools do Proxmox.
- **Trocar e remover a chave** pedem o nome do ambiente também na API.
- As edições macos e wsl têm Ansible na CLI e não têm serviço: lá valem as
  tools por stdio, e a paridade registra o motivo.

## Ajustes na CLI, achados num ensaio por SSH

1. `var set` não aceita valor que começa com `-`, e
   `ansible_ssh_common_args` sempre começa assim. Aceite `--` antes do valor
   e acrescente `--value-stdin`; diga isso na ajuda, com exemplo.
2. Na identidade trocada, a dica manda `ssh-keygen -R <nome no inventário>`.
   O arquivo guarda o endereço: use o endereço, no formato `[endereço]:porta`
   quando a porta não é 22.
3. `key rotate` e `key remove`: quando a chave nunca foi exportada, o plano
   e o aviso dizem que a cópia dos arquivos só abre com a chave antiga e
   mostram o command de exportar antes.

## Leia antes

1. A spec 0109, com atenção a AC-018 a AC-023, FR-008, FR-009, NFR-001 a
   NFR-004 e à seção 10.
2. Os relatórios dos lotes 1 e 2 na mesma pasta: formatos de leitura e
   "Funções que recebem valor de segredo".
3. `shared/service/api/routes/proxmox.ts` (cabeçalho, `secretBody`,
   `changeStorageSecret` e a rota), `shared/service/api/routes.ts`,
   `openapi.ts`, `operations/{catalog,index,schema}.ts` e `shared/parity.ts`.
   Importe `operationSchema` de `operations/schema.ts`, nunca de `index.ts`.
4. `shared/mcp/tools.ts`: `proxmox_metrics` (leitura) e uma tool de ação do
   Proxmox.
5. `shared/tests/fixtures/service-api.ts`, `proxmox-metrics-api.test.ts` e
   `proxmox-metrics-mcp.test.ts`, como modelo de teste.

## Tarefas deste lote

T018 a T023, T037 e T038 da seção 14.

1. Testes RED primeiro: `ansible-api.test.ts` (AC-018 a 020) e
   `ansible-mcp.test.ts` (AC-021 a 023), um AC por caso e pelo menos três
   casos por AC. Cada teste procura o valor do segredo em todas as respostas,
   nos eventos, na auditoria e no registro.
2. T037: as leituras em `/api/v1/ansible/projects...` da AC-018, as rotas
   próprias de segredo e chave, as operações no catálogo e o OpenAPI.
3. T038: `ansible_projects` (recursos da AC-021) e `ansible_action`, e a
   paridade de todos os commands de `ansible`, com o motivo de cada exceção.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/service/api/routes/ansible.ts`, `routes.ts`,
  `openapi.ts` e `operations/{catalog,index}.ts`
- `setupvibe/shared/mcp/tools.ts` e `shared/parity.ts`
- `setupvibe/shared/ansible/` e `shared/commands/ansible.ts`
- `setupvibe/shared/tests/ansible-*.test.ts` e `fixtures/ansible/`
- testes existentes que quebrarem (contagem de tools, catálogo, OpenAPI):
  ajuste o mínimo e liste cada um

Não toque em TUI, web, docs nem na spec.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 600 bun test --parallel=4 shared/tests/ansible-api.test.ts shared/tests/ansible-mcp.test.ts shared/tests/ansible-secrets.test.ts shared/tests/ansible-keys.test.ts shared/tests/ansible-projects.test.ts shared/tests/ansible-inventory.test.ts shared/tests/ansible-connect.test.ts shared/tests/parity.test.ts shared/tests/mcp-tools.test.ts shared/tests/cli-contracts.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também os outros testes da API e do MCP que a mudança alcança, junto
nesse mesmo formato.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0109-ansible-projetos-segredos/relatorio-lote-3.md`
com: arquivos, RED, comandos com resultado, testes antigos ajustados, a
tabela de rotas (método, caminho, corpo e resposta) para a web, as operações
do catálogo, os recursos e as ações do MCP, e as dúvidas. Ao terminar ou
travar:

```bash
hc send t5zj 'Lote 3 da 0109 (Ansible na API e no MCP): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0109-ansible-projetos-segredos/relatorio-lote-3.md'
```
