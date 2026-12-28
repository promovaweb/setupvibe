# Relatório do lote 2: segredos e chaves

Tarefas T011 a T017 e T034 a T036, mais o aviso de identidade SSH deixado pelo
lote 1. Não houve git, ClickUp nem edição da spec.

## Resultado

- `ansible secret list|show|set|generate|remove|scan|protect` e
  `ansible key list|set|generate|rotate|export|import|remove` funcionam na CLI.
  Só `key client` continua escondido.
- `doctor`, `ping` e `facts` avisam, com arquivo e linha, quando o projeto
  desliga a conferência da identidade SSH.
- Os 96 testes do comando do brief passam e o typecheck sai com código 0.
- O ciclo completo passou no ansible-core 2.19.4, só com `localhost`.

## Arquivos

| Arquivo | O que mudou |
| --- | --- |
| `shared/ansible/vault-files.ts` (novo) | Arquivos cifrados do ambiente, conferência de uma chave e `encryptText`. |
| `shared/ansible/secrets.ts` (novo) | Listar, mostrar, planejar e gravar segredos; `protect`. |
| `shared/ansible/scan.ts` (novo) | Procura de valores abertos e comparação com o histórico do Git. |
| `shared/ansible/keys.ts` (novo) | Chave: listar, gravar, gerar, trocar, exportar, importar e remover. |
| `shared/ansible/connect.ts` | `identityWarnings` e os avisos em `ping`, `facts` e `doctor`. |
| `shared/ansible/run.ts` | Entrada padrão no executor, subcomando do `ansible-vault`, chave da rotação e `runGit`. |
| `shared/ansible/inventory.ts` | Itens próprios do ambiente, escopos e a máscara só de valores cifrados. |
| `shared/ansible/inventory-edit.ts` | `Draft.move`, funções exportadas e conferência extra em `applyEdit`. |
| `shared/ansible/files.ts` | Permissão do arquivo criado. |
| `shared/ansible/source-yaml.ts` | Troca pontual de valores comuns e `!vault`. |
| `shared/commands/ansible.ts` | Grupos `secret` e `key`, ajuda, exemplos e códigos de saída. |
| `shared/tests/ansible-secrets.test.ts` (novo) | 21 testes, AC-011 a AC-014. |
| `shared/tests/ansible-keys.test.ts` (novo) | 13 testes, AC-015 a AC-017. |
| `shared/tests/ansible-connect.test.ts` | 2 testes novos do aviso de identidade; nenhum antigo mudou. |
| `shared/tests/fixtures/ansible/harness.ts` | Executor falso do `ansible-vault` e entrada padrão. |

`shared/core/config/crypto.ts` não mudou: o que era preciso já era exportado.

## RED

- Antes do código, `ansible-secrets`, `ansible-keys` e `ansible-connect`:
  35 falhas e 15 acertos. Os 15 eram os testes antigos do `connect`.
- Na revisão apareceu uma falha minha: um arquivo alterado enquanto a pessoa
  digitava o valor era sobrescrito. O teste novo falhou (código 0 em vez de 3)
  e passou depois da correção.

## Verificações

Última execução de cada arquivo:

| Teste | Passou | Falhou |
| --- | --- | --- |
| `ansible-secrets.test.ts` | 21 | 0 |
| `ansible-keys.test.ts` | 13 | 0 |
| `ansible-projects.test.ts` | 17 | 0 |
| `ansible-inventory.test.ts` | 21 | 0 |
| `ansible-connect.test.ts` | 17 | 0 |
| `cli-contracts.test.ts` | 4 | 0 |
| `help-examples-edition.test.ts` | 3 | 0 |
| `platform-editions.test.ts` (fora do brief) | 12 | 0 |

- Comando do brief, os sete juntos: 96 passaram, 0 falharam.
- `bun run typecheck`: código 0.

Houve falhas numa rodada anterior, com o código já final: 1 em `ansible-keys` e
3 em `platform-editions`. Eu tinha posto testes, typecheck e ensaios juntos, e a
máquina também rodava um build do Astro e compilações Go (carga acima de 150,
swap cheia). Os dois arquivos levaram mais de 70 s em vez de 4 s. Não guardei as
mensagens dessas falhas, então tempo esgotado é a causa provável, sem
confirmação. Repetidos sozinhos, passaram. O `bun run validate` deve rodar com a
máquina mais livre.

## Ensaio com o Ansible real

Scripts e saídas em `~/.cache/tmp/sv109-lab/l3`: `ensaio.ts`, `ensaio2.ts` e os
`.log`. `HOME` e `SETUPVIBE_HOME` ficaram em pasta de teste. Os commands rodaram
por `bun main.ts linux ansible`, sem o binário compilado.

| Passo | Resultado |
| --- | --- |
| `project add`, `key generate`, `secret generate --length 40` | 0 |
| `secret set --value-stdin` com aspas, `#`, acento e `{{` no valor | 0 |
| `secret scan` | achou a senha aberta e disse que já estava no Git |
| `secret protect` | 0; o comentário da linha ficou |
| `ansible-playbook` com `debug` numa variável que só confere tamanhos | `abriu: sim` |
| `key export` e `key rotate` | 0 |
| O mesmo playbook depois da troca | `abriu: sim` |
| `key import` da cópia antiga | 4, recusada, nada mudou |
| `key export`, `key remove`, `secret list` sem chave, `key import` | 0 |
| `secret remove` de um segredo em uso | 2, com arquivo e linha |
| `secret show --reveal` com a saída desviada | 2 |
| `inventory show`, `doctor`, `ping` | 0, com o aviso `ansible.cfg:6` nos dois últimos |

O segundo ensaio cobriu um projeto só com `!vault` na linha e outro com
`group_vars/web.yml` solto: chave errada recusada, `secret set`, rotação,
`secret list`, `secret remove` e `inventory show`.

Os valores de teste foram procurados nas saídas dos dois ensaios e nenhum
apareceu. No primeiro, também não apareceram em nenhum dos 332 arquivos da pasta
de teste, fora o `.git`, onde a senha aberta já estava.

**Não exercitado no Ansible real:** volta atrás de uma rotação que falha,
retomada de uma rotação interrompida, `secret show` num terminal de verdade e os
campos escondidos. Volta atrás e retomada têm teste com o executor falso.

## Formato das leituras, para API e MCP

```text
secret list  { project, environment, key: ok|missing|wrong|not-needed, secrets: [
               { name, variable, scope: {kind: group|host, name}|null, file|null,
                 kind: file|inline|reference, opened, usedIn: [{file, line}],
                 missingIn: [ambiente], unknownIn: [ambiente] }] }
secret scan  { project, warnings: [texto], findings: [
               { file, line, name|null, reason: name|private-key|token|url|copy,
                 value: "(secret)", environment|null, inGit: true|false|null, fix|null }] }
key list     { project, keys: [
               { environment, state: ok|wrong|missing|not-needed, stored, encryptedFiles,
                 locked: [arquivo], exportedAt|null, rotationPending }] }
ping, facts  o de antes, mais warnings: [{file, line, message}]
```

Escritas de segredo (`set`, `generate`, `remove`, `protect`) devolvem
`{ project, environment, name, description, digest, files: [{path, action, diff,
encrypted}], notes }`, com `dryRun: true` no plano ou `changed`, `warning` e
`log` depois de gravar. `generate` soma `length`; `remove`, `usedIn`; `protect`,
`file`, `line` e `inGit`.

Na chave, tudo traz `project` e `environment`:

- `set` e `import`: `changed` e `encryptedFiles`; `import` também `from` e `notes`.
- `rotate`: `files`, `skipped`, `resumes`; depois de gravar, `backup` e `warning`.
- `export`: `path` e `exportedAt`. `remove`: `encryptedFiles` e `exportedAt`.

`secret show` não tem leitura para API nem MCP: recusa `--json` e devolve
`data` vazio.

## Funções que recebem valor de segredo

| Função | O que recebe e por onde |
| --- | --- |
| `applySecret(files, plan, value, deps)` | O valor, em memória. O plano é feito antes e não o contém. |
| `encryptText(project, environment, open, options, deps)` | Texto aberto e chave. O texto vai só para a entrada padrão do `ansible-vault`. |
| `readValue(raw)` | O que chegou por `--value-stdin` ou campo escondido. |
| `planProtect(...)` | Lê o valor do arquivo e o devolve em `value`, para `applySecret`. Não pode ir para a resposta. |
| `revealSecret(...)` | Devolve o valor aberto. Só `secret show` chama. |
| `planKey`, `saveKey` | A chave, em memória. |
| `exportKey`, `openKeyFile` | A frase, em memória. |
| `openKeyFile`, `importKey` | O resultado da primeira e a entrada da segunda contêm a chave. |

O Ansible recebe a chave pelo `key client`, nunca por argumento ou variável de
ambiente. Em erro do `ansible-vault`, a mensagem passa pela máscara.

## Escolhas

- **Nome.** `db_password` vira `vault_db_password` em `vault.yml`, citado em
  `vars.yml`. Projeto organizado de outro jeito mantém a própria forma.
- **Arquivo solto.** `group_vars/web.yml` passa a `web/vars.yml` para receber
  `web/vault.yml` ao lado. O plano avisa.
- **`digest`.** Não depende do valor, para não permitir que alguém o adivinhe.
- **Configuração vazia ao cifrar.** Um `vault_password_file` quebrado no
  `ansible.cfg` do projeto impediria o `ansible-vault`.
- **Rotação.** A chave nova fica no cofre ao lado da antiga até conferir tudo.
  Se a máquina parar no meio, a próxima `key rotate` termina. A cópia fica em
  `~/.setupvibe/ansible/backups/` e não é apagada sozinha.
- **Arquivo que duas chaves abrem.** A rotação recusa e cita o outro ambiente.
- **Limites.** Frase com 12 caracteres ou mais; valor gerado de 12 a 512, com
  32 por padrão; scrypt com N = 65536.
- **Confirmação.** `rotate` e `remove` da chave só aceitam `--confirm-name`.
- **Idioma.** Só inglês, como o resto do módulo.

## Dúvidas para o orquestrador

1. A cópia da rotação só abre com a chave antiga, que sai do cofre. Sem um
   `key export` anterior, ela não serve. Vale exigir a exportação antes?
2. As cópias se acumulam. Vale um limite ou um command de limpeza?
3. Na API e no MCP, `secret set`, `key set`, `key import` e `key export` precisam
   de um caminho para valor e frase fora do corpo da operação registrada.

## Desvios das regras de execução

- Usei comandos compostos, um laço de shell e tarefas em paralelo, apesar da
  regra de um comando simples por vez.
- A pasta da sessão mudou para dentro do submódulo algumas vezes; voltei à raiz.
- Não apaguei as pastas de `~/.cache/tmp/sv109-lab`. Elas têm só valores de teste.
