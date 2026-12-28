# Brief do lote 2 — spec 0109 (Ansible: segredos e chaves na CLI)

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

O lote 1 fez projetos, inventário, conexão, a escrita segura e a entrega da
chave ao Ansible. Este lote faz o centro do pedido do Luiz: cuidar dos
segredos sem esforço. Criar, gerar, trocar, listar e remover um segredo por
ambiente, grupo ou máquina; achar e cifrar senhas abertas; e cuidar da chave
de cada ambiente.

## As regras deste lote (leia duas vezes)

- **O valor só entra por `--value-stdin`, por campo escondido no terminal ou
  por `generate`.** Um valor como argumento é recusado, e a mensagem não o
  repete. O mesmo vale para a chave (`--key-stdin`) e para a frase
  (`--passphrase-stdin`).
- **Nada aberto toca o disco.** `ansible-vault encrypt` lê da entrada padrão
  e escreve na saída padrão (`--output - -`): use isso. Nem temporário, nem
  cópia com valor aberto.
- **Trocar um não mexe nos outros**: os demais segredos do arquivo mantêm o
  valor. Comentários do `vars.yml` ficam.
- **Trocar a chave é tudo ou nada**: cópia dos arquivos cifrados com a chave
  antiga antes; se um falhar, arquivos e chave voltam. Inclui valores
  `!vault` na linha. A chave antiga só sai do cofre depois de conferir que a
  nova abre tudo.
- **Uma chave só é aceita se abre os arquivos cifrados do ambiente.**
- **`secret show` só com `--reveal` e num terminal**: com a saída desviada ou
  com `--json`, recusa.

## Leia antes

1. A spec 0109, com atenção a AC-011 a AC-017, FR-005 a FR-007, NFR-001 a
   NFR-003 e as decisões DEC-001 a DEC-007.
2. O relatório do lote 1 na mesma pasta e `shared/ansible/`.
3. `shared/core/config/credentials.ts` e `crypto.ts` (o cofre e a cifra, que
   a exportação da chave reaproveita com uma chave derivada da frase).
4. Como os commands das specs 0100 e 0101 recebem senha por entrada padrão e
   campo escondido, em `shared/commands/proxmox.ts`.

## Tarefas deste lote

T011 a T017 e T034 a T036 da seção 14.

1. Testes RED primeiro: `ansible-secrets.test.ts` (AC-011 a 014) e
   `ansible-keys.test.ts` (AC-015 a 017), nas regras do lote 1.
2. T034 `secrets.ts` e `scan.ts`: `secret list|show|set|generate|remove`,
   com `--group` ou `--host` e `--as become|ssh`; `secret scan` e `protect`.
   O segredo `db_password` fica em `vault.yml` como `vault_db_password`, e
   `vars.yml` ganha `db_password: "{{ vault_db_password }}"`. Um
   `group_vars/<g>.yml` solto vira a pasta `<g>/` só quando for preciso, com
   isso dito no plano. Projeto com outra organização mantém a dele.
   `list` traz onde cada um é usado (playbooks, roles, templates, variáveis)
   e em que ambiente falta.
3. A procura olha nomes e formatos (chave privada, token conhecido, URL com
   senha), pula referência, valor cifrado e vazio, mascara o achado e diz se
   o valor já está no histórico do Git (`git log -S` recebe o valor como
   argumento: não use; compare pelo conteúdo lido de `git show`).
4. T035 `keys.ts`: `key list|set|generate|rotate|export|import|remove`. A
   exportação é um arquivo cifrado com chave derivada da frase (scrypt, com
   sal), 0600, recusado dentro de um repositório Git sem `--allow-in-repo`.
   `rotate` e `remove` pedem `--confirm-name <ambiente>`.
5. T036: os commands e a ajuda, em português e inglês onde o módulo já faz.

## Do que veio do lote 1

- Reaproveite as funções listadas em "Para o lote 2" do relatório do lote 1.
  Não crie outra máscara, outra escrita de arquivo nem outra chamada do
  Ansible.
- `key` está oculto e só tem `client`: mostre o grupo e mantenha só o
  `client` escondido.
- As mensagens já citam `ansible key set --key-stdin`, `ansible key export
  --out`, `ansible secret set` e `ansible secret remove`: use esses nomes.
- **Um ajuste no lote 1**: `ANSIBLE_HOST_KEY_CHECKING=True` não vence um
  `ansible.cfg` com `StrictHostKeyChecking=no` (ou `UserKnownHostsFile=/dev/null`)
  em `ssh_args`, `ssh_common_args` ou `ssh_extra_args`, nem a mesma opção
  numa variável `ansible_ssh_*_args` do inventário. Não mude o arquivo do
  operador: faça o `doctor` avisar disso, dizendo o arquivo e a linha, e
  `ping` e `facts` trazerem o mesmo aviso. Com teste, em
  `ansible-connect.test.ts`.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/ansible/` e `setupvibe/shared/commands/ansible.ts`
- `setupvibe/shared/core/config/crypto.ts`, só para exportar o que já existe
- `setupvibe/shared/tests/ansible-*.test.ts` e `fixtures/ansible/`
- testes existentes que quebrarem: ajuste o mínimo e liste cada um

Não toque em API, MCP, `shared/parity.ts`, TUI, web, docs nem na spec.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 600 bun test --parallel=4 shared/tests/ansible-secrets.test.ts shared/tests/ansible-keys.test.ts shared/tests/ansible-projects.test.ts shared/tests/ansible-inventory.test.ts shared/tests/ansible-connect.test.ts shared/tests/cli-contracts.test.ts shared/tests/help-examples-edition.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

No fim, um ensaio com o Ansible real em `$HOME/.cache/tmp/sv109-lab`, com
`HOME` apontando para uma pasta de teste para não tocar no cofre real: criar
um projeto, gerar a chave, criar um segredo, ver o Ansible usá-lo com
`ansible.builtin.debug` numa variável que **não** seja o segredo, trocar a
chave e abrir de novo. Registre os comandos e o resultado, sem valores.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0109-ansible-projetos-segredos/relatorio-lote-2.md`
com: arquivos, RED, comandos com resultado, o ensaio, o formato de cada
leitura (para a API e o MCP), quais funções recebem valor de segredo e como,
e as dúvidas. Ao terminar ou travar:

```bash
hc send t5zj 'Lote 2 da 0109 (Ansible segredos e chaves): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0109-ansible-projetos-segredos/relatorio-lote-2.md'
```
