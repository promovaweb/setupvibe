# Credencial do Tailscale

O SetupVibe usa uma credencial só para cuidar da sua rede Tailscale: ver as
máquinas, aprovar quem chega, preparar a etiqueta `tag:setupvibe` e colocar
máquinas na rede sem abrir o navegador em cada uma. Esta página explica que
credencial criar, o que cada permissão libera, onde ela fica guardada e como
revogar.

## Dois tipos de credencial

| Tipo | Vence? | Quando usar |
| --- | --- | --- |
| Cliente OAuth com escopo `all` | não | o recomendado. Funciona até você revogar. |
| Token de API | sim, de 1 a 90 dias | quando você não pode criar um cliente OAuth. O SetupVibe avisa 14 dias antes de vencer. |

O cliente OAuth é criado em
[Trust credentials](https://console.tailscale.com/admin/settings/trust-credentials),
no painel do Tailscale. Escolha o escopo `all`: com ele, todas as ações do
SetupVibe funcionam. O painel mostra o ID e o segredo uma vez só. Copie os dois.

O token de API é criado em
[Keys](https://console.tailscale.com/admin/settings/keys). Ele tem as
permissões do usuário que o criou e vence na data que você escolher, de 1 a 90
dias. O SetupVibe pede essa data, porque a API não informa o vencimento.

## O que cada permissão libera

| Permissão | O que você consegue fazer |
| --- | --- |
| `devices:core:read` | ver as máquinas da rede |
| `devices:core` | aprovar uma máquina, ligar ou desligar o vencimento da chave dela e remover |
| `auth_keys` | colocar uma máquina na rede e gerar uma chave de entrada |
| `policy_file:read` | ler a política da rede |
| `policy_file` | criar a etiqueta `tag:setupvibe` na política |

`tailscale credential show` lista as permissões da credencial guardada e diz o
que fica de fora quando falta alguma.

## Ligar a credencial

```bash
setupvibe server tailscale credential connect --dry-run
setupvibe server tailscale credential connect
```

O command pede o ID e o segredo num campo oculto, testa a credencial e só
então guarda. Em script, mande pelo stdin: duas linhas para o cliente OAuth
(ID e depois segredo) ou uma linha para o token, com `--expires`. Nenhuma
option recebe o valor, para ele não aparecer na lista de processos nem no
histórico do shell.

```bash
printf '%s\n' "$TS_TOKEN" | setupvibe server tailscale credential connect --expires 2027-03-01
```

## Onde ela fica

A credencial fica só na máquina principal, a que você usa para administrar as
outras. O valor vai cifrado para o cofre do SetupVibe, em `~/.setupvibe/`
(`tailscale.client_id` e `tailscale.client_secret`, ou `tailscale.api_token`).
Os dados sem segredo (tipo, rede, permissões, vencimento) ficam em
`~/.setupvibe/tailscale-credential.json`, com permissão `0600`.

A credencial nunca é copiada para um servidor. Quando uma máquina entra na
rede, ela recebe uma chave de uso único, pré-aprovada, com a etiqueta
`tag:setupvibe`. A chave de `tailscale enroll` vence em 15 minutos; a de
`machines tailscale install`, em 1 hora. Depois de usada, ela não serve mais.

A web e a API mostram o tipo, as permissões e o vencimento, nunca o valor. O
MCP não recebe nem devolve a credencial, nem uma chave de entrada.

## Duas formas de colocar uma máquina na rede

| Forma | Command | De quem a máquina fica |
| --- | --- | --- |
| QR ou link de login | `tailscale login` | da sua conta. A máquina aparece no seu nome, como um notebook pessoal. |
| Credencial | `tailscale enroll` | da etiqueta `tag:setupvibe`. A máquina não depende de uma pessoa e a chave dela não vence por login. |

Para a segunda forma, prepare a etiqueta uma vez com
`tailscale network prepare`, que acrescenta `tag:setupvibe` em `tagOwners` e
mostra a diferença antes de gravar.

```bash
setupvibe server tailscale network prepare --dry-run
setupvibe server tailscale enroll --dry-run
setupvibe server tailscale enroll
```

Para várias máquinas da sua lista de uma vez, use
`machines tailscale install`, descrito em [Máquinas](maquinas.md).

## Revogar

1. Abra [Trust credentials](https://console.tailscale.com/admin/settings/trust-credentials)
   (cliente OAuth) ou [Keys](https://console.tailscale.com/admin/settings/keys)
   (token de API) no painel do Tailscale.
2. Revogue a credencial. A partir daí, o Tailscale recusa qualquer pedido feito
   com ela.
3. Tire a credencial do SetupVibe, digitando o nome da rede para confirmar:

```bash
setupvibe server tailscale credential remove --confirm-name minha-rede
```

Remover do SetupVibe apaga o valor do cofre e os dados do arquivo. As
máquinas que já entraram continuam na rede.

## Onde está cada command

Os commands `tailscale credential`, `tailscale network`, `tailscale enroll`,
`tailscale key`, `tailscale devices` e `tailscale device` estão no manual de
cada edição: [Remote](../../remote/docs/cli.md),
[Server](../../server/docs/cli.md), [Linux](../../linux/docs/cli.md) e
[Omarchy](../../omarchy/docs/cli.md). As tools `tailscale_network` e
`tailscale_network_action` estão no `mcp.md` das mesmas edições.

Voltar para os [conceitos](README.md).
