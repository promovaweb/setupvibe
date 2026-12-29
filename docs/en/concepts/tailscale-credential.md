# Tailscale credential

SetupVibe uses one credential to look after your Tailscale tailnet: see the
machines, approve the ones that arrive, prepare the `tag:setupvibe` tag and put
machines in the tailnet without opening a browser on each one. This page
explains which credential to create, what each permission enables, where it is
stored and how to revoke it.

## Two kinds of credential

| Kind | Expires? | When to use |
| --- | --- | --- |
| OAuth client with the `all` scope | no | the recommended one. It works until you revoke it. |
| API token | yes, in 1 to 90 days | when you cannot create an OAuth client. SetupVibe warns 14 days before it expires. |

The OAuth client is created in
[Trust credentials](https://console.tailscale.com/admin/settings/trust-credentials),
in the Tailscale console. Choose the `all` scope: with it, every SetupVibe
action works. The console shows the ID and the secret only once. Copy both.

The API token is created in
[Keys](https://console.tailscale.com/admin/settings/keys). It has the
permissions of the user who created it and expires on the date you choose, 1
to 90 days ahead. SetupVibe asks for that date, because the API does not report
the expiry.

## What each permission enables

| Permission | What you can do |
| --- | --- |
| `devices:core:read` | see the machines in the tailnet |
| `devices:core` | approve a machine, turn its key expiry on or off and remove it |
| `auth_keys` | put a machine in the tailnet and create an entry key |
| `policy_file:read` | read the tailnet policy |
| `policy_file` | create the `tag:setupvibe` tag in the policy |

`tailscale credential show` lists the permissions of the stored credential and
says what is left out when one is missing.

## Connecting the credential

```bash
setupvibe server tailscale credential connect --dry-run
setupvibe server tailscale credential connect
```

The command asks for the ID and the secret in a hidden field, tests the
credential and only then stores it. In a script, send it on stdin: two lines
for the OAuth client (ID, then secret) or one line for the token, with
`--expires`. No option takes the value, so it never shows in the process list
or the shell history.

```bash
printf '%s\n' "$TS_TOKEN" | setupvibe server tailscale credential connect --expires 2027-03-01
```

## Where it lives

The credential stays only on the main machine, the one you use to manage the
others. The value goes encrypted into the SetupVibe vault, in `~/.setupvibe/`
(`tailscale.client_id` and `tailscale.client_secret`, or
`tailscale.api_token`). The data without secrets (kind, tailnet, permissions,
expiry) stays in `~/.setupvibe/tailscale-credential.json`, with mode `0600`.

The credential is never copied to a server. When a machine enters the tailnet,
it gets a single use, pre-approved key with the `tag:setupvibe` tag. The key of
`tailscale enroll` expires in 15 minutes; the one of
`machines tailscale install`, in 1 hour. Once used, it no longer works.

The web and the API show the kind, the permissions and the expiry, never the
value. The MCP neither receives nor returns the credential or an entry key.

## Two ways to put a machine in the tailnet

| Way | Command | Who owns the machine |
| --- | --- | --- |
| QR code or login link | `tailscale login` | your account. The machine shows under your name, like a personal laptop. |
| Credential | `tailscale enroll` | the `tag:setupvibe` tag. The machine does not depend on a person and its key does not expire with a login. |

For the second way, prepare the tag once with `tailscale network prepare`,
which adds `tag:setupvibe` to `tagOwners` and shows the difference before
writing.

```bash
setupvibe server tailscale network prepare --dry-run
setupvibe server tailscale enroll --dry-run
setupvibe server tailscale enroll
```

For several machines of your list at once, use `machines tailscale install`,
described in [Machines](machines.md).

## Revoking

1. Open [Trust credentials](https://console.tailscale.com/admin/settings/trust-credentials)
   (OAuth client) or [Keys](https://console.tailscale.com/admin/settings/keys)
   (API token) in the Tailscale console.
2. Revoke the credential. From then on, Tailscale refuses any request made with
   it.
3. Take the credential out of SetupVibe, typing the tailnet name to confirm:

```bash
setupvibe server tailscale credential remove --confirm-name minha-rede
```

Removing it from SetupVibe deletes the value from the vault and the data from
the file. The machines that already entered stay in the tailnet.

## Where each command is

The `tailscale credential`, `tailscale network`, `tailscale enroll`,
`tailscale key`, `tailscale devices` and `tailscale device` commands are in the
manual of each edition: [Remote](../../../remote/docs/en/cli.md),
[Server](../../../server/docs/en/cli.md), [Linux](../../../linux/docs/en/cli.md)
and [Omarchy](../../../omarchy/docs/en/cli.md). The `tailscale_network` and
`tailscale_network_action` tools are in the `mcp.md` of the same editions.

Back to the [concepts](README.md).
