# CLI da edição Remote

O CLI da Remote prepara a máquina, escolhe itens e diagnostica a base. Todo
comando começa por `{{bin}}`; sem o prefixo, o binário usa a edição salva. A
árvore completa, com todas as options e os exit codes, sai em `{{bin}} --help`
e em `{{bin}} --skill reference`.

## Convenções

- Opções aceitam `--key value` e `--key=value`.
- `--` encerra a leitura de options; o que vem depois é argumento.
- Toda saída para um consumidor vai para stdout; progresso e erro vão para
  stderr.
- `--json` devolve o envelope `{ ok, command, data }` ou `{ ok, command, error }`.
- Comandos que alteram a máquina aceitam `--dry-run`, que mostra o plano sem
  executar.
- Digite a senha da conta no prompt oculto ou use `--password-stdin`.
  `--ssh-key` aceita a chave pública ou o caminho do arquivo que a contém.

Grave a escolha uma vez e ela vale para as próximas sessões:

```bash
setupvibe edition set remote
{{bin}} system
```

## Preparar a máquina

O `init` é a entrada da edição. Ele exige Debian ou Ubuntu sem sessão gráfica,
inclusive Debian convidado no WSL 2 ou no QEMU. Root precisa indicar a conta de
trabalho com `--user`; um usuário comum só prepara a própria conta.

```bash
{{bin}} init --user dev --ssh-key ./dev.pub --dry-run
{{bin}} init --user dev --ssh-key ./dev.pub
{{bin}} init --user dev --ssh-key ./dev.pub --password-stdin
{{bin}} init --user dev --ssh-key ./dev.pub --nopasswd
{{bin}} init --user dev --config ./respostas.json --non-interactive --yes
```

O plano lista os pacotes que já existem, os que faltam e as etapas. Sem
`--dry-run`, o comando instala a base pelo APT, cria ou adota a conta, autoriza
a chave, confere o sudo, instala mise e Starship, grava os blocos do shell,
troca o shell de login para Zsh e roda o `doctor` como o usuário de trabalho.
`--password-stdin` lê uma linha do stdin. `--nopasswd` só vale para conta nova
com chave e nunca muda a política de uma conta existente. O campo `next` da
saída diz como continuar quando uma etapa externa fica pendente.

A instalação automática segue o mesmo caminho:

```bash
{{bin}} auto --dry-run
{{bin}} auto --profile essencial
```

## Escolher itens

```bash
{{bin}} list
{{bin}} list --category ai --check
{{bin}} install node php --dry-run
{{bin}} install node php
{{bin}} check
{{bin}} update --dry-run
{{bin}} remove php --yes
```

`list` mostra o status de cada item no sistema. `install` resolve dependências,
instala pelo método do inventário e confere o binário no PATH do usuário alvo.
`check` compara com a versão fixada. `update` troca as versões que mudaram no
inventário do binário. `remove` tira o que o SetupVibe instalou; acrescente
`--include-native` para remover também um pacote do sistema e `--force` quando
outro item depende dele.

Para uma ferramenta que não está no inventário:

```bash
{{bin}} install --external terraform@1.13.4
{{bin}} remove --external terraform --yes
```

## Diagnosticar

```bash
{{bin}} doctor
{{bin}} doctor --json
{{bin}} doctor --fix
{{bin}} report --output ./setupvibe-report.md
```

O `doctor` da Remote confere o runtime, o init, a base (Git, Zsh, mise,
Starship e Tailscale), os itens escolhidos e os restos do SetupVibe 1. Ele
distingue o daemon parado, o pareamento pendente e o dispositivo aguardando
aprovação da tailnet. `--fix` aplica só as correções seguras. `report` gera um
Markdown sem segredos para anexar em uma issue.

## Rede privada

```bash
{{bin}} tailscale status
{{bin}} tailscale netcheck
{{bin}} tailscale login
{{bin}} tailscale serve add --port 3000 --path /app
{{bin}} tailscale serve list
{{bin}} tailscale serve remove --path /app
```

O `login` mostra URL e QR no terminal conectado. Sem TTY ou com `--json`, ele
devolve o estado e a instrução para continuar. `serve add` publica um serviço
HTTP no loopback em uma rota privada e confere a regra lida do cliente;
`--http` usa a porta 80 da tailnet. `serve remove` apaga só a rota indicada.

## Conta, acesso e shell

```bash
{{bin}} user list --json
{{bin}} user list dev --json
{{bin}} user create dev --sudo --ssh-key ~/.ssh/id_ed25519.pub
{{bin}} user sudo dev --nopasswd --dry-run
{{bin}} user nopasswd dev --remove
{{bin}} ssh copy-id dev@203.0.113.10 --port 2222
{{bin}} shell apply --dry-run
{{bin}} migrate --dry-run
```

Execute os comandos de contas como usuário comum. `user list` retorna todas as contas NSS, inclusive serviços e root, em `data.users`. Com o nome exato, retorna a ficha em `data.account`. O Linux pode restringir alguns campos, que são omitidos no JSON.

`user create NOME` cria uma conta comum. Scripts que dependiam de sudo automático precisam incluir `--sudo` para acesso administrativo ou `--nopasswd` para sudo sem senha. Nos três modos, digite e confirme a senha local ou envie uma linha por pipe com `--password-stdin`. A opção `--ssh-key` aceita a chave pública ou o caminho do arquivo. Use `--dry-run` para conferir o plano.

Uma conta nova requer um diretório pessoal livre e um nome sem regra sudo anterior do SetupVibe.

Para uma conta existente, `user sudo NOME` concede sudo comum e remove a regra sem senha do SetupVibe. Acrescente `--nopasswd` para conceder sudo sem senha. `user nopasswd NOME --remove` remove apenas essa regra. Os outros grupos e políticas são preservados.

`ssh copy-id` autoriza a sua chave
em outro servidor. `shell apply` reaplica os blocos do shell e `shell remove`
os retira. Para uma máquina que veio do SetupVibe 1, veja
[migration.md](migration.md).

## Manter o programa

```bash
{{bin}} upgrade --check
{{bin}} upgrade
{{bin}} self uninstall --dry-run
{{bin}} self uninstall --yes
{{bin}} docs cli --lang en
{{bin}} mcp --list --json
{{bin}} mcp install --dry-run
```

`upgrade` troca o binário pela versão do canal, conferida pelo SHA256SUMS e,
quando o cosign está instalado, pela assinatura. `self uninstall` remove só as
partes que o SetupVibe controla. `docs` imprime os tópicos embutidos e `mcp
install` registra o servidor nos clientes de agente.

## Referência compartilhada

Os comandos de leitura e escrita de preferências, credenciais, atualização e
completions são os mesmos do núcleo. Em vez de repetir cada tabela aqui, o
binário publica a referência gerada:

```bash
{{bin}} --help
{{bin}} --skill reference
{{bin}} --skill inventory
{{bin}} docs inventory
{{bin}} config schema
```

O tópico `reference` lista commands, options e exit codes da árvore desta
edição. O tópico `inventory` traz os perfis e os itens por categoria.
[configuration.md](configuration.md) cobre os arquivos de estado e as variáveis
de ambiente; [exit-codes.md](exit-codes.md) cobre a tabela de códigos.
