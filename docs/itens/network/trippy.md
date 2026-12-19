# trippy

<!-- setupvibe:catalog:start -->

**trippy**: Diagnóstico de rede (`trip`).

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `0.13.0` | `exact` | opcional | - |
| `macos` | `0.13.0` | `exact` | opcional | - |
| `linux` | `0.13.0` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `github:fujiapple852/trippy@0.13.0` | - | não |
| `debian` | `mise` | `github:fujiapple852/trippy@0.13.0` | - | não |
| `mint` | `mise` | `github:fujiapple852/trippy@0.13.0` | - | não |
| `zorin` | `mise` | `github:fujiapple852/trippy@0.13.0` | - | não |
| `arch` | `mise` | `github:fujiapple852/trippy@0.13.0` | - | não |
| `bluefin` | `mise` | `github:fujiapple852/trippy@0.13.0` | - | não |
| `macos` | `mise` | `github:fujiapple852/trippy@0.13.0` | - | não |
| `wsl` | `mise` | `github:fujiapple852/trippy@0.13.0` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** `trip --version` (saída esperada: `0.13.0`)
- **Kits:** [Rede](../../kits/network.md)
- **Links oficiais:** [Site oficial](https://trippy.rs/)

<!-- setupvibe:catalog:end -->

## O que é

O `trippy` (comando `trip`) combina `traceroute` e `ping` numa interface interativa moderna com estatísticas por salto, suporte a ICMP, UDP e TCP, e exportação em texto ou JSON. Ele está no SetupVibe para diagnóstico fino de rotas e perda de pacotes.

## Como o SetupVibe instala

- **Edições `linux`, `remote` e `macos`:** instala `github:fujiapple852/trippy@0.13.0` via [mise](../../conceitos/mise.md) com `mise use --global --yes`, sem sudo e sem dependências extras.
- **Versão, verificação e idempotência:** versão `0.13.0` fixada (`exact`). O `verify` executa `trip --version` esperando `0.13.0`. Se já estiver instalado nessa versão, novas execuções pulam o item.

```bash
setupvibe linux install trippy --dry-run
```

## Onde ficam os arquivos

- **Instalação pelo mise:** `~/.local/share/mise/installs/github-fujiapple852-trippy/0.13.0/` e shim em `~/.local/share/mise/shims/trip`.
- **Configuração opcional do usuário:** `~/.trippy.toml` ou `~/.config/trippy/trippy.toml`.

## Guia prático

Confira a versão do executável `trip`:

```bash
trip --version
```

Trace a rota interativamente em modo não privilegiado (sem sudo):

```bash
trip -u example.com
```

Teste o caminho usando TCP na porta 443 (como um acesso HTTPS):

```bash
sudo "$(which trip)" --tcp -P 443 example.com
```

Gere um relatório resumido ou em JSON para comparar redes:

```bash
trip -u -m pretty -C 10 example.com
trip -u -m json -C 10 example.com
```

## Configuração

O SetupVibe não cria `trippy.toml`. Se você quiser fixar padrões como `--unprivileged` ou DNS, crie `~/.config/trippy/trippy.toml`.

## Remover

```bash
setupvibe linux remove trippy --dry-run
```

A remoção roda `mise unuse --global --yes github:fujiapple852/trippy`, mantendo qualquer `trippy.toml` que você tenha criado.

## Problemas comuns

- **Erro de permissão em sockets raw:** sem `sudo`, rode `trip -u <host>` para usar sockets não privilegiados.
- **`sudo: trip: command not found`:** o `sudo` não inclui `~/.local/share/mise/shims` no `PATH`. Use `sudo "$(which trip)"`.

## Links

- [Site oficial do Trippy](https://trippy.rs/)
- Kit: [Rede](../../kits/network.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Linux](../../../linux/docs/cli.md), [Remote](../../../remote/docs/cli.md)

Voltar para [Rede](README.md) ou para a [documentação principal](../../README.md).
