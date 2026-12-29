# ReviOS

<!-- setupvibe:catalog:start -->

**ReviOS**: Baixa e confere o Playbook do ReviOS e abre o AME Wizard.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `windows` | `latest` | `repository` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `windows` | `config` | `revios` | - | - |

- **Dependências:** Nenhuma.
- **Verificação:** `reg query "HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion" /v EditionSubVersion` (saída esperada: `ReviOS`)
- **Kits:** Nenhum.
- **Links oficiais:** [Site oficial](https://revi.cc/), [Documentação oficial](https://revi.cc/revios/download)

<!-- setupvibe:catalog:end -->

## O que é

O ReviOS é uma versão enxuta do Windows, mantida pela equipe do projeto em [revi.cc](https://revi.cc/). Ele é aplicado por um Playbook (`.apbx`) no AME Wizard, que tira componentes do sistema. O ReviOS muda o Windows inteiro e não tem volta automática.

## Como o SetupVibe instala

O `revios` é um item opcional da edição `windows`. Ele nunca entra nos kits nem no `auto`, e não vai para `selection.json`. O SetupVibe não aplica o Playbook. Com a confirmação digitada `REVIOS`, ele lê as releases oficiais do AME Wizard e do Playbook no GitHub, baixa os arquivos, confere o SHA-256 publicado na release e só então abre o AME Wizard, sem argumentos. Você revisa e aplica o Playbook lá.

Quando a release do Playbook não traz o arquivo `.apbx` direto, baixe o arquivo na página oficial do ReviOS e passe o caminho em `--playbook-file`. O SetupVibe não acessa outros hosts.

## Onde ficam os arquivos

Os arquivos conferidos ficam em `~/.setupvibe/downloads/revios/`, com o manifesto `revios.json`. Um arquivo com hash divergente é apagado e nada é aberto.

## Guia prático

Leia o aviso e o plano sem baixar nada:

```powershell
setupvibe windows install revios --dry-run
```

Faça um backup completo do computador. Depois, baixe, confira e abra o AME Wizard:

```powershell
setupvibe windows install revios --confirm-revios REVIOS
```

Com o `.apbx` baixado do site oficial:

```powershell
setupvibe windows install revios --confirm-revios REVIOS --playbook-file ReviOS.apbx
```

Confira o estado: `applied` só aparece com os dois sinais documentados no Registro, `downloaded` com os arquivos conferidos na pasta e `unknown` sem eles.

```powershell
setupvibe windows check revios --json
```

## Configuração

O item não tem configuração própria. Ele não entra no arquivo de `--config`: um arquivo que inclui `revios` sai com `USAGE` (2). Pelo MCP, a tool `windows_revios_status` só lê o estado; `install` recusa `revios`.

## Remover

O SetupVibe não remove o ReviOS. `remove revios` sai com `UNSUPPORTED_SYSTEM` (11), porque o ReviOS altera o sistema operacional. Para voltar ao Windows original, reinstale o Windows a partir do backup ou da mídia oficial. Os arquivos baixados podem ser apagados da pasta `~/.setupvibe/downloads/revios/`.

## Problemas comuns

- **`USAGE` (2):** a confirmação não é `REVIOS`, `revios` foi pedido junto com outros itens, ou o `--playbook-file` não é `.apbx` ou passa de 400 MB.
- **`NOT_FOUND` (6):** a release não traz o SHA-256, a release do Playbook não traz o arquivo direto e faltou `--playbook-file`, ou o arquivo informado não existe.
- **`NETWORK_OR_API` (5):** falha de rede ou limite da API do GitHub. Tente de novo mais tarde.
- **`GENERIC_ERROR` (1):** SHA-256 divergente (o arquivo é apagado) ou falha ao abrir o AME Wizard (os arquivos conferidos ficam na pasta).

## Links

- [ReviOS](https://revi.cc/revios/download)
- [Releases do Playbook](https://github.com/meetrevision/playbook/releases/latest)
- [AME Wizard](https://ameliorated.io/)
- [Releases do AME Wizard](https://github.com/Ameliorated-LLC/trusted-uninstaller-cli/releases/latest)
- Manual: [CLI da edição Windows](../../../platforms/windows/docs/cli.md)
