# Brief do lote 1 — spec 0109 (Ansible: projetos, inventário e conexão na CLI)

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

O SetupVibe hoje só instala o Ansible. A spec 0109 faz dele um módulo:
projetos, máquinas e segredos. Este lote faz o cadastro de projetos, a
leitura e a edição do inventário, o teste de conexão, os dados das máquinas
e o diagnóstico, no núcleo e na CLI. Segredos e chaves ficam no lote 2.
Deixe pronto aqui o que ele vai usar: a escrita segura de arquivos, a
máscara e o cliente da chave.

## As regras deste lote (leia duas vezes)

- **`ansible-inventory --list` devolve os segredos abertos.** Isso foi
  confirmado num ensaio. Nenhuma saída do Ansible vai para a tela, para o
  JSON ou para um registro sem passar pela máscara, que vive num lugar só
  (`run.ts`). Ela cobre variável de arquivo cifrado, valor `!vault` na
  linha, e o mesmo valor repetido em outra variável ou dentro de um texto.
- **Os arquivos são do operador.** Editar preserva comentários, ordem, aspas
  e formato. Para YAML use o pacote `yaml` (instale com `bun add yaml`, na
  versão exata, como os outros), pela API de documento, e troque só o
  trecho; prove com um arquivo cheio de comentários que o resto fica
  idêntico byte a byte. INI é editado como INI.
- **Escrita segura**, numa função só (`files.ts`): plano com a diferença;
  recusa se o arquivo mudou depois do plano; grava num temporário ao lado e
  renomeia; mantém permissões; confere com `ansible-inventory` e volta se
  não passar. Nada fora da pasta real do projeto, nem por link.
- **Sem a chave, a leitura não falha**: `ansible-inventory` sai com código 4.
  Mostre máquinas, grupos e nomes de segredo lendo os arquivos, e diga que
  falta a chave.

## Leia antes

1. `setupvibe/specs/in-progress/0109-ansible-projetos-segredos/spec.md`
   inteira, com atenção a AC-001 a AC-010, FR-001 a FR-004, FR-007, NFR-001 a
   NFR-003 e às seções 2, 7, 8, 9 e 17.
2. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
3. O modelo de um módulo com cadastro: `shared/proxmox/connections.ts`,
   `migrations/service/0007_proxmox_connections.ts` e o `index.ts`,
   `shared/commands/proxmox.ts` (só como registra commands, `--dry-run`,
   `--yes`, `--json`), `shared/core/app/edition.ts` (capacidades) e
   `shared/core/cli/commands.ts`.
4. `shared/exec/runner.ts` e `shared/core/config/credentials.ts`.
5. `shared/tests/proxmox-connections.test.ts` (banco temporário).

## Tarefas deste lote

T001 a T010 e T030 a T033 da seção 14, mais os commands deste lote em
`shared/commands/ansible.ts` (a T036 fecha no lote 2).

1. Testes RED primeiro, um caso por cenário, com `// SPECSFY: AC-0NN` (um AC
   por caso, pelo menos três por AC): `ansible-projects.test.ts` (AC-001 a
   003), `ansible-inventory.test.ts` (AC-004 a 007) e
   `ansible-connect.test.ts` (AC-008 a 010). Anote o RED antes do código.
2. T030: a migração `0008_ansible_projects.ts` (nome, caminho real, datas de
   cadastro e de última leitura, e as datas de exportação das chaves em
   JSON), com a consulta de estado no teste.
3. T031 `projects.ts`; T032 `files.ts` e `inventory.ts`; T033 `run.ts` e
   `connect.ts`.
4. `run.ts` entrega a chave por `--vault-id <ambiente>@<programa>`, com o
   nome do programa terminado em `-client`: um script só do dono (0700), na
   pasta de dados do SetupVibe, que chama o próprio binário (ou `bun` com o
   arquivo principal, em desenvolvimento) no command escondido
   `ansible key client`. Esse command recusa um terminal e um ambiente não
   cadastrado. A chave vem do cofre `credentials.json`, com nome derivado do
   projeto e do ambiente. O Ansible roda na pasta do projeto, sem herdar
   `ANSIBLE_*` que mudem o inventário ou a chave.
5. Commands: `ansible project add|init|list|show|remove`, `ansible inventory
   show`, `ansible host add|set|remove|show`, `ansible group add|remove`,
   `ansible var set|remove`, `ansible ping`, `ansible facts`, `ansible
   doctor`. Todos com `--json`; os de escrita com `--dry-run` e `--yes`.
   `--project` e `--env` podem faltar quando só há um.

Decisões já tomadas:

- Capacidade nova `ansible` em remote, macos, wsl, omarchy, linux e server.
  No Windows o command não existe. O item de instalação do inventário nas
  edições que ainda não o têm fica para o lote 6; o erro de Ansible ausente
  diz o command de instalação que existir na edição.
- Ambiente: cada pasta ou arquivo em `inventory/` ou `inventories/`; senão o
  `inventory` do `ansible.cfg`; projeto com um só usa `default`.
- `ping` e `facts` usam `ansible -m ping` e `-m setup` com a saída em JSON
  (`ANSIBLE_STDOUT_CALLBACK=json` só vale para o ad hoc com
  `ANSIBLE_LOAD_CALLBACK_PLUGINS=1`: confira). Separe fora do ar, acesso
  recusado, identidade mudada e falta de Python. Nunca desligue a
  conferência de identidade do SSH.
- `var set` com nome que parece segredo recusa e indica `ansible secret set`.
- Os códigos de saída seguem os dos outros commands.

## Arquivos que você pode criar ou alterar

- `setupvibe/migrations/service/0008_ansible_projects.ts` e `index.ts`
- `setupvibe/shared/ansible/{projects,files,inventory,run,connect}.ts` e, se
  um passar de umas 700 linhas, arquivos novos na mesma pasta
- `setupvibe/shared/commands/ansible.ts`, `shared/core/app/edition.ts` e
  `shared/core/cli/commands.ts`
- `setupvibe/package.json` e `bun.lock`, só pelo pacote `yaml`
- `setupvibe/shared/tests/ansible-{projects,inventory,connect}.test.ts` e as
  saídas gravadas em `shared/tests/fixtures/ansible/`
- testes e snapshots existentes que quebrarem (contratos da CLI, versão do
  banco, capacidades): ajuste o mínimo e liste cada um

Não toque em API, MCP, `shared/parity.ts`, TUI, web, docs nem na spec. Teste
de paridade ou de documentação que reclamar do que falta vai anotado.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 600 bun test --parallel=4 shared/tests/ansible-projects.test.ts shared/tests/ansible-inventory.test.ts shared/tests/ansible-connect.test.ts shared/tests/cli-contracts.test.ts shared/tests/help-examples-edition.test.ts shared/tests/parity.test.ts shared/tests/proxmox-connections.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também os testes do banco do serviço e das edições que a mudança
alcança (procure por `SERVICE_MIGRATIONS` e `EDITION_CAPABILITIES`).

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0109-ansible-projetos-segredos/relatorio-lote-1.md`
com: arquivos, o RED por arquivo, cada comando com o resultado, testes
antigos ajustados, o que foi conferido no Ansible real, o que não foi, e as
funções que o lote 2 deve usar. Ao terminar ou travar:

```bash
hc send t5zj 'Lote 1 da 0109 (Ansible projetos e inventário): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0109-ansible-projetos-segredos/relatorio-lote-1.md'
```
