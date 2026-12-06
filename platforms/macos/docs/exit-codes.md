# Exit codes

Zero é sucesso. Cada família de falha tem um número fixo, igual em todas as edições. Scripts e agentes tratam o código antes de ler a mensagem. Com `--json`, o envelope de erro repete o número em `error.code` e o nome em `error.name`.

| Code | Name | Quando a edição macOS devolve | O que fazer |
| --- | --- | --- | --- |
| 0 | `SUCCESS` | todos, quando a operação termina; `init --dry-run` e `doctor` sem pendências | seguir para o próximo passo |
| 1 | `GENERIC_ERROR` | falha sem classificação; `skill --` quando o Vercel Skills falha; `config export` ou `report --output` sem conseguir gravar | leia a mensagem; sem causa clara, rode `{{bin}} report` e anexe numa issue |
| 2 | `USAGE` | argumento, option ou subcommand inválido; `edition set` com edição fora da lista; `auto` com perfil ou ID desconhecido; `remove` e `self uninstall` sem `--yes` fora de um terminal; `ssh key create` com nome inválido ou senha pedida sem terminal; `upgrade` a partir do código-fonte | confira `--help` do command e o valor passado |
| 3 | `CONFIG` | `settings.json` inválido; `install`, `update` e `config import` antes do `init`; `init --config` com arquivo inválido; skill alterada fora do SetupVibe | corrija o arquivo indicado ou rode `{{bin}} init` |
| 4 | `CREDENTIALS` | `credentials` com cofre ilegível, chave errada ou nome ausente; `ssh key create` quando o `ssh-keygen` não termina | grave a credencial ou recupere a chave mestra |
| 5 | `NETWORK_OR_API` | `auto` sem rede ou com relógio fora; `upgrade` sem rede ou com assinatura inválida; download de skill com falha | veja proxy, CA e DNS em [troubleshooting.md](troubleshooting.md) |
| 6 | `NOT_FOUND` | `ssh` sem o cliente OpenSSH; `install` de projeto distribuído só como skill; `remove --external` de ferramenta desconhecida; skill fora do catálogo; arquivo removido durante o acesso | instale a ferramenta, escolha outro ID ou crie o arquivo |
| 7 | `PERMISSION` | `config`, `credentials`, `upgrade` e `skill` quando o arquivo, a pasta ou o binário não pode ser lido ou trocado | corrija dono e modo do caminho; com o binário em `/usr/local/bin`, use sudo no `upgrade` |
| 8 | `NO_TTY` | `tui` sem terminal | rode num terminal ou use o CLI com `--json` |
| 9 | `MCP` | `mcp` quando o servidor não sobe ou perde o stdio | confira a configuração do cliente e o stderr |
| 10 | `PARTIAL` | `init` e `doctor` com unidade pendente; `auto`, `install`, `remove`, `update`, `check`, `shell apply`, `shell remove`, `migrate`, `self uninstall`, `config import` e `mcp install` com passo que falhou; `ssh copy-id` e `ssh test` sem confirmar a chave | leia a linha pendente ou o log; a mensagem traz o caminho |
| 11 | `UNSUPPORTED_SYSTEM` | a verificação de início, fora do macOS 12 ou mais novo em Intel ou Apple Silicon; `edition set` com edição que não roda no Mac; `upgrade` sem binário da plataforma; CLI do catálogo sem suporte | confira `{{bin}} system` e a versão do macOS |
| 12 | `ROOT` | a verificação de início, quando o processo roda como root (por exemplo, `sudo setupvibe macos init`) | rode como usuário comum; o `init` pede sudo só nas etapas que precisam |
| 13 | `SUDO_PASSWORD` | `init` e `doctor --fix` em etapa de sistema sem `--allow-elevation`; `auto` sem sudo sem senha; métodos que usam sudo sem terminal | rode no terminal com `--allow-elevation`, ou crie uma regra de sudo sem senha |
| 14 | `DISK_SPACE` | `auto` e `skill` sem espaço livre suficiente | libere espaço e rode de novo |
| 15 | `EDITION_REQUIRED` | nenhum command da edição macOS: o prefixo `macos` ou a edição implícita do Mac sempre resolvem a edição | passe a edição, ou use `setupvibe edition set macos` |
| 20 | `REBOOT_PENDING` | declarado por `init`, `doctor` e `auto`; no macOS o pedido de reinício nunca é detectado | reinicie e rode de novo |
| 30 | `LOCKED` | `init`, `doctor --fix`, `auto` e `skill` quando outra execução segura `~/.setupvibe/run.lock` | espere a outra execução terminar |
| 130 | `INTERRUPTED` | Ctrl+C em qualquer command; recusa em `remove`, `self uninstall` e `credentials clear` | nada foi concluído; rode de novo quando quiser |

## Por command

Cada command declara seus códigos no `--opencli` e no `--help`, além de 0, 1 e 2, que valem para todos. A verificação de início pode devolver 11 e 12 em qualquer command, exceto `edition`, `docs`, `completion` e `mcp` sem `install`, e por isso todos os outros declaram os dois códigos.

| Command | Códigos declarados |
| --- | --- |
| `edition` | 3 |
| `edition set` | 11, 12 |
| `tui` | 8, 11, 12 |
| `system` | 11, 12 |
| `init` | 3, 5, 6, 10, 11, 12, 13, 20, 30 |
| `auto` | 5, 10, 11, 12, 13, 14, 20, 30, 130 |
| `list` | 11, 12 |
| `install` | 3, 6, 10, 11, 12, 13 |
| `remove` | 6, 10, 11, 12, 13, 130 |
| `update` | 3, 10, 11, 12, 13 |
| `check` | 10, 11, 12 |
| `shell` | 11, 12 |
| `shell apply` | 10, 11, 12, 13 |
| `shell remove` | 10, 11, 12 |
| `migrate` | 10, 11, 12, 13 |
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
| `ssh key` | 11, 12 |
| `ssh key list` | 6, 10, 11, 12 |
| `ssh key create` | 4, 6, 11, 12 |
| `ssh copy-id` | 6, 10, 11, 12 |
| `ssh test` | 6, 10, 11, 12 |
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
| `doctor` | 3, 5, 6, 10, 11, 12, 13, 20, 30 |
| `completion` | – |

## Limites

A tabela vale para esta versão do binário. Não há um command próprio para a tabela: a lista vem do `--help`, de `{{bin}} --skill exit-codes`, da tool `exit_codes` e da resource `setupvibe://exit-codes` do MCP. A descrição de `EDITION_REQUIRED` no binário lista as sete edições; no Mac, ela não aparece.
