# pipx

<!-- setupvibe:catalog:start -->

**pipx**: Instala e executa aplicativos Python de linha de comando em ambientes isolados.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `1.22.0` | `exact` | opcional | - |
| `macos` | `1.22.0` | `exact` | opcional | - |
| `omarchy` | `1.22.0` | `exact` | opcional | - |
| `linux` | `1.22.0` | `exact` | opcional | - |
| `server` | `1.22.0` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `pipx@1.22.0` | - | não |
| `debian` | `mise` | `pipx@1.22.0` | - | não |
| `mint` | `mise` | `pipx@1.22.0` | - | não |
| `zorin` | `mise` | `pipx@1.22.0` | - | não |
| `arch` | `mise` | `pipx@1.22.0` | - | não |
| `omarchy` | `mise` | `pipx@1.22.0` | - | não |
| `bluefin` | `mise` | `pipx@1.22.0` | - | não |
| `macos` | `mise` | `pipx@1.22.0` | - | não |
| `wsl` | `mise` | `pipx@1.22.0` | - | não |

- **Dependências:** [Python](./python.md)
- **Verificação:** `pipx --version` (saída esperada: `1.22.0`)
- **Kits:** [Python](../../kits/python.md)
- **Links oficiais:** [Site oficial](https://pipx.pypa.io/), [Documentação oficial](https://pipx.pypa.io/stable/)

<!-- setupvibe:catalog:end -->

## O que é

O `pipx` instala e executa aplicativos Python de linha de comando em ambientes virtuais isolados, expondo apenas os comandos finais no `PATH`. Ele integra o kit `python` do SetupVibe ao lado do `python` e do `uv`.

## Como o SetupVibe instala

O SetupVibe instala o `pipx` na versão exata `1.22.0` pelo `mise` em `linux`, `remote`, `macos`, `omarchy` e `server`, sem exigir `sudo`.

- **Dependências:** `python` é instalado antes.
- **Na Omarchy:** instala em `~/.setupvibe/omarchy/mise` e cria o link `~/.local/bin/pipx`.
- **Verificação:** executa `pipx --version` e espera `1.22.0`.
- **Idempotência:** repetir o comando mantém a versão instalada.

```bash
setupvibe linux install pipx --dry-run
```

## Onde ficam os arquivos

- **Linux, Remote, macOS e Server:** `~/.local/share/mise/installs/pipx/1.22.0/` com shim em `~/.local/share/mise/shims/pipx`.
- **Omarchy:** `~/.setupvibe/omarchy/mise/installs/pipx/1.22.0/` com link em `~/.local/bin/pipx`.
- **Ambientes instalados pelo pipx:** `~/.local/share/pipx/` (ou `~/.local/pipx/`) e executáveis em `~/.local/bin/`.

## Guia prático

Instale um aplicativo Python isolado:

```bash
pipx install httpie
```

Liste os aplicativos gerenciados pelo `pipx`:

```bash
pipx list
```

Execute um pacote temporariamente sem instalar de forma permanente:

```bash
pipx run pycowsay "SetupVibe"
```

## Configuração

O SetupVibe não altera a configuração interna do `pipx`. Certifique-se de manter `~/.local/bin` no `PATH` (já configurado pelo bloco de shell do SetupVibe).

## Remover

Simule e remova o item com:

```bash
setupvibe linux remove pipx --dry-run
setupvibe linux remove pipx
```

A remoção apaga o binário gerenciado pelo `mise` (e o link na Omarchy), preservando os ambientes já instalados em `~/.local/share/pipx/`.

## Problemas comuns

- **Aplicativo instalado com `pipx` não aparece no terminal:** confirme que `~/.local/bin` está no `PATH` com `echo "$PATH"` ou rode `pipx ensurepath`.
- **Conflito com Python do sistema:** confirme com `which python` que o Python do `mise` está ativo antes de rodar `pipx install`.

## Links

- [Site oficial do pipx](https://pipx.pypa.io/)
- [Documentação estável](https://pipx.pypa.io/stable/)
- [Kit Python](../../kits/python.md)
- [Conceito: mise](../../conceitos/mise.md)
- [Voltar para a categoria Linguagens](README.md) e [Documentação do SetupVibe](../../README.md)
