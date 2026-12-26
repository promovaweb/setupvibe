# Exit codes

Zero é sucesso. Cada família de falha tem um número fixo. Scripts e agentes
devem tratar o code antes de interpretar a mensagem.

| Code | Name | Comandos que devolvem | O que fazer |
| --- | --- | --- | --- |
| 0 | `SUCCESS` | todos, quando a operação termina | seguir para o próximo passo |
| 1 | `GENERIC_ERROR` | todos, quando uma falha escapa sem classificação; `skill` quando o CLI externo falha; `init` e `auto` quando o relógio está mais de cinco minutos fora; `ssh copy-id` quando o `ssh` remoto falha | leia a mensagem e o `report`; sem causa clara, rode `{{bin}} report` e anexe numa issue |
| 2 | `USAGE` | arguments, options ou subcommand inválidos; o binário sem argumentos fora de um TTY, que imprime a ajuda; `init` e `auto` quando a outra edição já está configurada; `upgrade` a partir do código-fonte | confira `--help` do command e o valor passado |
| 3 | `CONFIG` | `settings.json` ausente, inválido ou com key desconhecida; `install` e `update` antes do `init`; `security remove` sem registro; `doctor` com achado de nível fail; `config import` quando a instalação não pode continuar | leia o campo indicado, corrija o arquivo de estado ou rode o command que a mensagem pede |
| 4 | `CREDENTIALS` | `credentials` e seus subcommands, quando o cofre está ilegível, a master key falta ou o name não existe; `proxmox` quando o segredo salvo do token não está mais no cofre | grave a credencial com `{{bin}} credentials set <name>` ou recupere a chave |
| 5 | `NETWORK_OR_API` | `init` e `auto` quando `github.com` não responde; `upgrade` quando `version.json`, o binário, o `SHA256SUMS` ou a assinatura não conferem; `proxmox` quando o servidor não responde, recusa o token ou o certificado, ou a tarefa falha | veja proxy, CA e DNS em [troubleshooting.md](troubleshooting.md) |
| 6 | `NOT_FOUND` | `config` e seus subcommands quando um caminho do arquivo não existe; `ssh copy-id` sem chave pública; `proxmox` com conexão ou máquina desconhecida, ou sem o `pvesh` no modo local | crie o arquivo, escolha outra key ou instale a ferramenta primeiro |
| 7 | `PERMISSION` | `config`, `credentials` e `upgrade` quando o arquivo ou o binário não pode ser lido, gravado ou substituído; `proxmox` quando falta permissão ao token ou ao usuário | corrija o dono e o modo do caminho indicado |
| 8 | `NO_TTY` | `tui`, quando stdin ou stdout não são um terminal | rode no terminal, ou use o CLI e `--json` |
| 9 | `MCP` | `mcp`, quando o servidor não inicia ou perde o transporte stdio | confira a configuração do cliente MCP e o stderr do servidor |
| 10 | `PARTIAL` | `init`, `auto`, `install`, `remove`, `update`, `check`, `shell apply`, `shell remove`, `self uninstall`, `user create`, `user sudo`, `user nopasswd`, `security apply`, `security remove`, `config import`, `mcp install`, `doctor --repair-windows` quando parte dos passos falhou e o resto ficou aplicado | leia o log da execução; a mensagem final traz o caminho |
| 11 | `UNSUPPORTED_SYSTEM` | `system`, `init`, `auto`, `list`, `install`, `remove`, `update`, `check`, `shell apply`, `user list`, `user create`, `user sudo`, `user nopasswd`, `security apply`; `upgrade` quando não existe binário para a plataforma | confira `{{bin}} system`; a edição ou a arquitetura não tem suporte |
| 12 | `ROOT` | Linux ou Omarchy executado como root | rode como usuário comum |
| 13 | `SUDO_PASSWORD` | `user create`, `user sudo`, `user nopasswd`, `auto` quando o `sudo` pede senha e não há terminal | rode no terminal, ou crie a regra com `{{bin}} user nopasswd <nome>` |
| 14 | `DISK_SPACE` | `init` e `auto` quando a pasta do usuário tem menos de 10 GB livres (5 GB na Server) | libere espaço e rode de novo |
| 15 | `EDITION_REQUIRED` | edição ausente no comando e no estado, em Linux | passe a edição no primeiro argumento (`remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`) ou use `setupvibe edition set` |
| 20 | `REBOOT_PENDING` | `auto` quando existe reinício pendente e `--reboot` não foi passado | reinicie e rode `auto` de novo, ou passe `--reboot` |
| 30 | `LOCKED` | `auto` quando outra execução segura `~/.setupvibe/run.lock` | espere a outra execução terminar; confira o PID do lock |
| 130 | `INTERRUPTED` | qualquer command interrompido com Ctrl+C; `remove`, `self uninstall` e `credentials` quando você recusa a confirmação | nada foi concluído; rode de novo quando quiser |

A fonte única é `shared/core/app/exit-codes.ts`. Ela alimenta a seção de exit
codes de cada `--help`, o `--opencli`, a tool MCP `exit_codes` e a resource
`setupvibe://exit-codes`.

## Por command

Cada command declara seus codes em `--opencli`, além de 0, 1 e 2, que valem
para todos.

| Command | Codes declarados |
| --- | --- |
| `edition` | 3 |
| `edition set` | 11, 12 |
| `tui` | 8, 11, 12 |
| `system` | 11, 12 |
| `init` | 5, 10, 11, 12, 13, 14 |
| `auto` | 5, 10, 11, 12, 13, 14, 20, 30, 130 |
| `list` | 11, 12 |
| `install` | 3, 6, 10, 11, 12, 13 |
| `remove` | 10, 11, 12, 13, 130 |
| `update` | 3, 10, 11, 12, 13 |
| `check` | 10, 11, 12 |
| `shell` | 11, 12 |
| `shell apply` | 10, 11, 12, 13 |
| `shell remove` | 10, 11, 12 |
| `upgrade` | 5, 7, 11, 12 |
| `skill` | 11, 12 |
| `skill list` | 3, 6, 7, 10, 11, 12 |
| `skill install` | 3, 5, 6, 7, 10, 11, 12, 14, 30 |
| `skill update` | 3, 5, 6, 7, 10, 11, 12, 14, 30 |
| `skill remove` | 3, 5, 6, 7, 10, 11, 12, 14, 30 |
| `report` | 11, 12 |
| `self` | 11, 12 |
| `self uninstall` | 10, 11, 12, 13, 130 |
| `ssh` | 11, 12 |
| `ssh copy-id` | 6, 11, 12 |
| `qemu` | 11, 12 |
| `qemu doctor` | 3, 11, 12 |
| `qemu init` | 3, 6, 10, 11, 12, 30 |
| `qemu iso` | 11, 12 |
| `qemu iso list` | 3, 11, 12 |
| `qemu iso fetch` | 3, 6, 11, 12, 14, 30 |
| `qemu vm` | 11, 12 |
| `qemu vm list` | 3, 6, 11, 12 |
| `qemu vm status` | 3, 6, 11, 12 |
| `qemu vm create` | 3, 6, 11, 12, 14, 30 |
| `qemu vm start` | 3, 6, 7, 11, 12, 30 |
| `qemu vm stop` | 3, 6, 10, 11, 12, 30 |
| `qemu vm eject` | 3, 6, 11, 12, 30 |
| `qemu vm console` | 3, 6, 8, 11, 12 |
| `qemu vm provision` | 3, 4, 5, 6, 7, 10, 11, 12, 13, 30, 130 |
| `qemu vm remove` | 3, 6, 11, 12, 30 |
| `pack` | 11, 12 |
| `pack list` | 11, 12 |
| `pack show` | 6, 11, 12 |
| `pack install` | 3, 6, 7, 11, 12, 14, 30 |
| `pack update` | 3, 6, 7, 11, 12, 14, 30 |
| `pack remove` | 3, 6, 7, 11, 12, 14, 30 |
| `user` | 11, 12 |
| `user list` | 6, 11, 12 |
| `user create` | 10, 11, 12, 13, 130 |
| `user sudo` | 10, 11, 12, 13 |
| `user nopasswd` | 10, 11, 12, 13 |
| `about` | 11, 12 |
| `config` | 3, 6, 7, 11, 12 |
| `config list` | 3, 6, 7, 11, 12 |
| `config get` | 3, 6, 7, 11, 12 |
| `config set` | 3, 6, 7, 11, 12 |
| `config unset` | 3, 6, 7, 11, 12 |
| `config path` | 11, 12 |
| `config schema` | 11, 12 |
| `config export` | 11, 12 |
| `config import` | 3, 10, 11, 12, 13 |
| `credentials` | 4, 6, 7, 11, 12, 130 |
| `credentials set` | 3, 4, 6, 7, 11, 12, 130 |
| `credentials get` | 4, 6, 7, 11, 12, 130 |
| `credentials list` | 4, 6, 7, 11, 12, 130 |
| `credentials remove` | 3, 4, 6, 7, 11, 12, 130 |
| `credentials status` | 11, 12 |
| `credentials clear` | 4, 6, 7, 11, 12, 130 |
| `credentials rotate-key` | 4, 6, 7, 11, 12, 130 |
| `mcp` | 9 |
| `mcp install` | 10, 11, 12 |
| `docs` | – |
| `doctor` | 3, 10, 11, 12 |
| `completion` | – |

O código 2 indica uso inválido, como a falta de confirmação ou um arquivo de respostas ilegível.

As tools MCP que recusam uma execução real sem confirmação devolvem
`exitCode: 2` no resultado da tool, sem iniciar processo. `doctor`, `check`,
`install` e `update` marcam `isError` com os dados no envelope quando o code
não é zero.

## Em shell

Leia o code numa variável própria. Negar o comando com `!` perde o valor real,
porque `$?` passa a ser o resultado da negação.

```bash
{{bin}} credentials get github.token --json > /tmp/out.json
code=$?
case $code in
  0) echo "token read" ;;
  4) echo "store it with: {{bin}} credentials set github.token" ;;
  *) echo "failed with $code; see /tmp/out.json" ;;
esac
```

Um planejamento que aceita falha parcial testa 10 antes de 1:

```bash
{{bin}} auto --json --user deploy
code=$?
if [ "$code" -eq 10 ]; then
  echo "some items failed; the log is in ~/.setupvibe/logs"
elif [ "$code" -ne 0 ]; then
  echo "auto stopped with $code"
fi
```

## No `--json`

Um erro sai no envelope, com code, nome e detalhes:

```json
{ "ok": false, "command": "setupvibe credentials get", "error": { "code": 4, "name": "CREDENTIALS", "message": "Credential \"github.token\" not found." } }
```

O `data` do envelope nunca carrega valor de credencial. Leia `error.code` antes
de `error.message`, porque a mensagem pode mudar entre versões.

## No código

```ts
import { error } from "../app/errors.ts";

throw error.network("A API respondeu 503.", { status: 503 }); // encerra com 5
```

Para uma família nova, acrescente a constante e a description em
`shared/core/app/exit-codes.ts`, um atalho em `shared/core/app/errors.ts` e o
code em `exitCodes` de cada command que o devolve. Não reutilize números.
