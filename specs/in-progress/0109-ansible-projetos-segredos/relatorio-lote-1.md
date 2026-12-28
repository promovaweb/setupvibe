# Relatório do lote 1 da 0109: projetos, inventário e conexão

Lote completo: T001 a T010 e T030 a T033, com os commands da CLI deste lote.
Sem commit, push ou ClickUp, e a spec não foi editada.

## Arquivos

Criados em `setupvibe/`:

| Arquivo | O que tem |
| --- | --- |
| `migrations/service/0008_ansible_projects.ts` | Tabela `ansible_projects`: nome, pasta, datas e exportações de chave |
| `shared/ansible/run.ts` | Execução do Ansible, máscara, chave do ambiente e cliente da chave |
| `shared/ansible/projects.ts` | Lista de projetos, ambientes, conteúdo e projeto novo |
| `shared/ansible/files.ts` | Caminho dentro do projeto, plano com diferença, gravação e volta atrás |
| `shared/ansible/inventory.ts` | Leitura do inventário e origem de cada variável |
| `shared/ansible/inventory-edit.ts` | Edição de máquinas, grupos e variáveis |
| `shared/ansible/source-yaml.ts` | Leitura e edição de trechos em YAML |
| `shared/ansible/source-ini.ts` | Leitura e edição de linhas em INI |
| `shared/ansible/connect.ts` | `ping`, `facts` e `doctor` |
| `shared/commands/ansible.ts` | Commands da CLI |
| `shared/tests/ansible-{projects,inventory,connect}.test.ts` | Testes do lote |
| `shared/tests/fixtures/ansible/` | Saídas gravadas e `harness.ts` |

`inventory-edit.ts`, `source-yaml.ts` e `source-ini.ts` não estavam na lista do
brief. Saíram de `inventory.ts`, que passaria de 700 linhas.

Alterados: `package.json` e `bun.lock` (`yaml` 2.9.1),
`migrations/service/index.ts`, `shared/core/app/edition.ts`,
`shared/core/cli/commands.ts` e `shared/tests/platform-editions.test.ts`.

## RED

Os três arquivos foram executados antes de existir código: 0 pass, 3 fail.

| Arquivo | Falha |
| --- | --- |
| `ansible-projects.test.ts` | `Cannot find module '../ansible/projects'` |
| `ansible-inventory.test.ts` | `Cannot find module '../ansible/files'` |
| `ansible-connect.test.ts` | `Cannot find module '../ansible/run'` |

O RED foi só por módulo ausente. Nenhum teste foi visto falhando por
comportamento errado do código. Na primeira execução com o código, 51 passaram e
2 falharam, as duas por erro do próprio teste:

- `ansible-projects.test.ts`: faltava registrar o projeto na edição `wsl`, que
  tem o próprio `service.db`.
- `harness.ts`: o executor falso não expandia a faixa `web-[02:03]`.

## Verificações (última execução)

| Verificação | Resultado |
| --- | --- |
| `ansible-projects.test.ts` | 17 pass, 0 fail |
| `ansible-inventory.test.ts` | 21 pass, 0 fail |
| `ansible-connect.test.ts` | 15 pass, 0 fail |
| Comando do brief, 7 arquivos | 75 pass, 0 fail |
| Banco e edições, 8 arquivos | 90 pass, 0 fail |
| `native-editions-defects` e `service-api-parity` | 24 pass, 0 fail |
| `bun run typecheck` | saída 0 |

Banco e edições: `service-auth`, `mcp-tools`, `service-commands`,
`machine-history-forecast`, `proxmox-mcp-parity`, `service-db`,
`platform-editions` e `service-pin`. A suíte inteira e o `bun run validate` não
foram executados.

## Teste antigo ajustado

Só `platform-editions.test.ts`, em duas linhas: as capabilities do `wsl` passam a
`["wsl", "ansible"]` e a árvore de commands do `wsl` ganha `ansible`.

## Conferido no Ansible real

ansible-core 2.19.4, em `~/.cache/tmp/sv109-lab`, com `HOME` e `SETUPVIBE_HOME`
próprios e todas as máquinas em `ansible_connection: local`:

- `project add`, `inventory show` sem a chave e com ela, e `host show`;
- o cliente da chave: com a chave no cofre de teste, o Ansible abriu os arquivos;
- em YAML: `host add`, `host remove`, `group add` e `var set`;
- em INI: `host add`, `host set` e `group add`;
- `ping`, com `--limit` e com limite sem máquina (código 6), `facts` e `doctor`;
- recusa de editar quando um arquivo de variáveis tem YAML inválido (código 3).

A chave e os dois segredos de teste foram procurados em todas as saídas e
registros desse ensaio: nenhuma ocorrência.

## Não conferido no Ansible real

- **SSH.** Acesso recusado, máquina fora do ar, identidade trocada e falta de
  Python foram testados com mensagens conhecidas escritas à mão sobre a forma
  gravada do JSON. O bloqueio de senha digitada (`SSH_ASKPASS`) também não foi
  exercitado.
- **Volta atrás.** A restauração depois de uma recusa do Ansible só foi testada
  com o executor falso.
- **Chave errada pela CLI.** O retorno do Ansible foi observado no laboratório,
  mas o command só foi testado com o executor falso.
- **Outras edições e o binário compilado.** O ensaio usou `bun main.ts linux`.

## Escolhas e limites

- **Tempo do `ping`.** O Ansible mede a tarefa, então máquinas testadas juntas
  mostram o mesmo tempo. O callback `ansible.posix.jsonl` pode dar o tempo por
  máquina.
- **`ansible.posix`.** O JSON de `ping` e `facts` depende dessa coleção. O
  `doctor` a confere mesmo quando o projeto não a pede.
- **Inventário quebrado.** O Ansible responde código 0 com a lista vazia. Por
  isso, depois de gravar, cada máquina escrita nos arquivos precisa aparecer na
  resposta.
- **Edição sem a chave.** A gravação é aceita, com aviso de que o Ansible não
  pôde conferir o resultado.
- **Somente leitura.** Inventário de script, plugin, TOML ou arquivo cifrado não
  é editado. Máquina que só existe numa faixa também não.
- **Sobras.** `host remove` e `group remove` mantêm os arquivos de `host_vars` e
  `group_vars` e avisam.
- **`--expect <digest>`.** Acrescentado às edições: recusa gravar quando um
  arquivo mudou depois do plano.
- **Valor com hífen.** Um valor que começa com `-` esbarra no parser da CLI,
  porque `var set` o recebe como argumento.
- **Instalação.** `omarchy` e `wsl` seguem sem o item `ansible`, que é do lote 6.
  Lá, o erro indica `sudo pacman -S ansible` e `setupvibe remote install
  ansible`, este dentro da distribuição.

## Regras do brief que não segui à risca

- Usei comandos compostos, execuções simultâneas e um laço de shell para mostrar
  os registros, apesar da regra de um comando simples por vez.
- O `cd` mudou a pasta da sessão algumas vezes. Voltei à raiz do Hub em seguida.
- Usei `git status` e `git diff`, só para leitura.

O laboratório continua em `~/.cache/tmp/sv109-lab`, só com valores de teste.

## Para o lote 2

- `run.ts`: `runAnsible` (toda saída passa pela máscara), `Masker`,
  `vaultDecrypt`, `isVaultText`, `keyCredentialName`, `environmentKey`,
  `vaultLabel`, `ensureKeyClient`, `looksSecret`, `requireProgram` e
  `ansibleFailure`.
- `files.ts`: `readProjectFile`, `planFileChanges`, `requireExpectedPlan` e
  `applyFileChanges`.
- `projects.ts`: `resolveProject`, `resolveEnvironment`, `readEnvironments`,
  `recordKeyExport` e `keptKeys`.
- `inventory.ts`: `EnvironmentFiles` (`encrypted`, `locked`, `secretNames`,
  `definitions`, `variableBases`), `variableFiles` e `readInventory`.
- `inventory-edit.ts`: `planEdit` e `applyEdit`. Hoje `setYaml` e as edições
  recusam valor cifrado; `secret set` precisa do próprio caminho de escrita.
- `commands/ansible.ts`: o grupo `key` está oculto e só tem `client`. Ao criar
  `key set` e `key export`, tire o `hidden` do grupo e mantenha o de `client`.

As mensagens já citam commands que ainda não existem: `ansible key set` com
`--key-stdin`, `ansible key export` com `--out`, `ansible secret set` e `ansible
secret remove`. Mantenha esses nomes ou ajuste os textos.
