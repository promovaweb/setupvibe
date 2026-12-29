# Documentação oficial do Tailscale lida em 29/12/2026

Leitura feita com WebFetch, só das páginas públicas, sem nenhuma chamada à
API do Tailscale. Cada seção resume o que a página diz, com trechos curtos
em inglês entre aspas, e o que ela não diz. O que não aparece aqui entra na
spec como suposição.

## kb-1101-api

- Endereço: <https://tailscale.com/kb/1101/api>. Carregou.
- Diz: o token de acesso à API vale de 1 a 90 dias ("choose the number of
  days, between 1 and 90 inclusive") e é criado por Owner, Admin, IT admin
  ou Network admin.
- Diz: o token tem "full permission to the Tailscale API".
- Não diz: se a API devolve o vencimento do próprio token em uso.

## kb-1215-oauth-clients

- Endereço: <https://tailscale.com/kb/1215/oauth-clients>. Carregou.
- Diz: o cliente OAuth troca ID e segredo por um token em
  `https://api.tailscale.com/api/v2/oauth/token`, no formato "OAuth 2.0
  client credentials grant".
- Diz: "An API access token expires after one hour" e "This time cannot be
  modified".
- Diz: o pedido pode levar `scope` e `tags`.
- Diz: um cliente com o escopo `all` recebe "all other scopes as well as
  all device tags".
- Diz: "All auth keys created from an OAuth client must use tags".
- Diz: o valor `-` vale como ID da tailnet, desde que o token pertença a
  ela.
- Diz: os exemplos autenticam por `curl -u $ACCESS_TOKEN:` e por
  `Authorization: Bearer $ACCESS_TOKEN`.
- Diz: o segredo do cliente pode ir direto em `tailscale up --auth-key=...
  --advertise-tags=tag:ci`, com os parâmetros `ephemeral` (padrão
  verdadeiro) e `preauthorized` (padrão falso).
- Não diz: o formato do ID e do segredo nem os prefixos `tskey-client-`,
  `tskey-api-` e `tskey-auth-`; os exemplos usam `tskey-0123...`. Diz só
  que o segredo diferencia maiúsculas de minúsculas.

## kb-1623-trust-credentials

- Endereço: <https://tailscale.com/kb/1623/trust-credentials>. Carregou.
- Diz: as credenciais de confiança têm duas formas, "OAuth clients and
  federated OIDC workload identities". A identidade federada pede uma
  relação de confiança com um sistema que emite tokens OIDC.
- Diz, pela tabela de escopos: `all` dá "complete access to the tailnet";
  há `all:read`, `devices:core`, `devices:core:read`, `auth_keys`,
  `auth_keys:read`, `policy_file`, `policy_file:read`, `dns`, `users`,
  `api_access_tokens`, `oauth_keys`, `federated_keys`, `logs:network` e
  outros.
- Diz: `auth_keys` permite `POST /api/v2/tailnet/{tailnet}/keys` "(for
  auth keys)"; `api_access_tokens:read` cobre `GET .../keys` e
  `GET .../keys/{keyId}` dos tokens de API; todo escopo permite ler
  `GET .../keys/{keyId}` da própria chave em uso.
- Diz: `policy_file:read` permite `GET /api/v2/tailnet/{tailnet}/acl`,
  `POST .../acl/preview` e `POST .../acl/validate`; `policy_file` acrescenta
  `POST /api/v2/tailnet/{tailnet}/acl`. Os dois pedem também
  `devices:posture_attributes:read` e `devices:core:read`.
- Diz: `devices:core:read` permite `GET /api/v2/tailnet/{tailnet}/devices`
  e `GET /api/v2/device/{deviceId}`; `devices:core` acrescenta
  `DELETE /api/v2/device/{deviceId}`, `POST .../authorized`,
  `POST .../key`, `POST .../tags` e `POST .../expire`, e pede uma ou mais
  etiquetas.
- Não diz: os campos da resposta, o corpo dos pedidos, `ETag`, `If-Match`
  nem `application/hujson`.

## kb-1085-auth-keys

- Endereço: <https://tailscale.com/kb/1085/auth-keys>. Carregou.
- Diz: a chave de uso único "can only be used to connect a device or server
  one time" e "Tailscale automatically revokes one-off keys after they are
  used"; a reutilizável conecta várias máquinas.
- Diz: as opções do gerador são Ephemeral, Pre-approved e Tags.
- Diz: no painel, o vencimento vai de 1 a 90 dias; sem escolha, vence em
  90 dias.
- Diz: o uso é `sudo tailscale up --auth-key=tskey-...`.
- Diz: revogar uma chave não desautoriza as máquinas que entraram com ela.
- Não diz: o vencimento mínimo aceito pela API em segundos.

## kb-1068-tags

- Endereço: <https://tailscale.com/kb/1068/tags>. Carregou.
- Diz: a etiqueta é definida em `tagOwners` na política, como
  `"tag:server": ["dave@example.com"]`, e precisa existir antes de ir para
  uma máquina.
- Diz: uma lista de donos vazia vale, e a etiqueta fica "implicitly owned
  by Owners, Admins, and Network admins".
- Diz: na primeira vez que uma máquina recebe etiqueta e se autentica, o
  vencimento da chave dela fica desligado por padrão.
- Diz: os testes da política conferem a política "before saving and
  applying it". Os nomes de etiqueta não diferenciam maiúsculas.

## api-reference

- Endereço: <https://tailscale.com/api>. Carregou só a navegação do site; a
  referência dos endpoints é montada no navegador e não veio no texto.
- `https://tailscale.com/api.md` respondeu 404.
- Não confirmado por nenhuma página lida: o corpo de
  `POST /api/v2/tailnet/{tailnet}/keys` (`capabilities.devices.create` com
  `reusable`, `ephemeral`, `preauthorized` e `tags`, `expirySeconds`,
  `description`), o vencimento mínimo em segundos, os cabeçalhos `ETag` e
  `If-Match` da política, o tipo `application/hujson`, os campos de
  dispositivo (`tags`, `user`, `lastSeen`, `keyExpiryDisabled`, `expires`,
  `updateAvailable`, `authorized`, `nodeId`) e uma rota que devolva o nome
  da tailnet da credencial.

## cli-local

- `tailscale version` nesta máquina: 1.104.6.
- `tailscale up --help` diz: `--auth-key` aceita `file:<caminho>`;
  `--advertise-tags` recebe etiquetas separadas por vírgula; `--force-reauth`
  avisa que "may bring down the Tailscale connection"; `--auth-key`,
  `--force-reauth` e `--qr` não precisam ser repetidos ao mudar as
  configurações.
- Nenhum comando de escrita foi rodado.

## cliente-oficial

Conferido em 29/12/2026 no código do cliente oficial em Go,
`https://github.com/tailscale/tailscale-client-go`, pasta `v2` (`keys.go`,
`policyfile.go`, `devices.go` e `oauth.go`), sem chamar a API.

- **S-001 confirmada no formato**: `POST /api/v2/tailnet/{tailnet}/keys` com
  `capabilities.devices.create` (`reusable`, `ephemeral`, `tags`,
  `preauthorized`), `expirySeconds` e `description`; a resposta traz `id`,
  `key`, `created`, `expires`, `revoked` e `invalid`. `DELETE .../keys/{id}`
  apaga. O mesmo cliente envia o pedido com qualquer das duas credenciais. O
  vencimento mínimo não aparece.
- **S-002 confirmada**: `GET .../acl` em `application/hujson` devolve o
  cabeçalho `Etag`; `POST .../acl` aceita `If-Match` com a versão entre
  aspas; `POST .../acl/validate` valida o texto em HuJSON. O código de
  resposta para versão antiga não aparece no cliente.
- **S-004 confirmada**: `GET .../devices` e `GET /api/v2/device/{id}` trazem
  `id` (legado), `nodeId` (preferido), `name`, `hostname`, `addresses`,
  `tags`, `user`, `authorized`, `expires`, `keyExpiryDisabled`,
  `lastSeen`, `connectedToControl`, `updateAvailable`, `clientVersion`, `os`
  e `sshEnabled`. **`lastSeen` vem nulo quando `connectedToControl` é
  verdadeiro**: nesse caso a máquina está conectada agora.
- Mudanças: `POST /api/v2/device/{id}/authorized` com `{ authorized }`,
  `POST /api/v2/device/{id}/key` com `{ keyExpiryDisabled }` e `DELETE
  /api/v2/device/{id}`.
- **S-005 em parte**: a chave lida por `GET .../keys/{id}` traz `expires` e
  `scopes`. Nada confirma que o ID sai do próprio token.
