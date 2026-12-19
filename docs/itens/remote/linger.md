# User lingering

<!-- setupvibe:catalog:start -->

**User lingering**: Mantém serviços do usuário, tmux, Herdr e agentes rodando depois do logout.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `system` | `system` | opcional | `remoto` |
| `linux` | `system` | `system` | opcional | `remoto` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `config` | `loginctl enable-linger` | - | - |
| `debian` | `config` | `loginctl enable-linger` | - | - |
| `mint` | `config` | `loginctl enable-linger` | - | - |
| `zorin` | `config` | `loginctl enable-linger` | - | - |
| `arch` | `config` | `loginctl enable-linger` | - | - |
| `bluefin` | `config` | `loginctl enable-linger` | - | - |

- **Dependências:** Nenhuma.
- **Verificação:** `loginctl show-user $USER --property=Linger`
- **Kits:** Nenhum.
- **Links oficiais:** [Site oficial](https://www.freedesktop.org/software/systemd/man/loginctl.html)

<!-- setupvibe:catalog:end -->

## O que é

O User lingering (`loginctl enable-linger`) instrui o `systemd` a manter o gerenciador de usuário e os processos em segundo plano (como `tmux`, [Herdr](../ai/herdr.md), agentes de IA e o serviço web do SetupVibe) rodando depois que você fecha a sessão SSH. Ele está no perfil `remoto` das edições `remote` e `linux`.

## Como o SetupVibe instala

- **Ubuntu, Debian, Mint, Zorin, Arch e Bluefin (`remote`, `linux`):** usa o método `config` (`loginctl enable-linger`). No fluxo `auto`, o SetupVibe executa `sudo loginctl enable-linger <usuário>` para o usuário de trabalho.
- **macOS, Windows e WSL:** não se aplica (o item só existe em sistemas Linux com `systemd-logind`).
- **Versão, verificação e idempotência:** política `system`. O `verify` consulta `loginctl show-user $USER --property=Linger`. Repetir o comando não duplica estado nem reinicia serviços ativos.

```bash
setupvibe remote install linger --dry-run
```

## Onde ficam os arquivos

- **Marcador gravado pelo `systemd-logind`:** arquivo vazio `/var/lib/systemd/linger/<usuário>`.

## Guia prático

Confira se o lingering já está ativo para o seu usuário (a saída esperada é `Linger=yes`):

```bash
loginctl show-user "$USER" --property=Linger
```

Ative o lingering manualmente se precisar aplicar em outro usuário:

```bash
sudo loginctl enable-linger "$USER"
```

Liste os serviços de usuário mantidos vivos pelo `systemd --user`:

```bash
systemctl --user list-units --type=service --state=running
```

## Configuração

O único estado gravado no sistema pelo SetupVibe é a habilitação via `loginctl enable-linger <usuário>`, que cria `/var/lib/systemd/linger/<usuário>`. O efeito prático passa a valer no próximo logout, mantendo `systemd --user` e processos filhos ativos em segundo plano.

## Remover

```bash
setupvibe remote remove linger --dry-run
```

Por ser um item de método `config`, `remove` não altera o estado do sistema automaticamente. Para desativar o lingering manualmente, rode:

```bash
sudo loginctl disable-linger "$USER"
```

## Problemas comuns

- **`Failed to connect to bus` ou `System has not been booted with systemd`:** o ambiente (por exemplo um contêiner sem `systemd`) não roda `systemd-logind`. Confirme com `ps -p 1 -o comm=`.
- **Sessão `tmux` ainda morreu ao sair do SSH:** o `loginctl enable-linger` foi ativado depois que a sessão já estava em `KillUserProcesses=yes` ou não retornou `Linger=yes`. Confirme com `loginctl show-user "$USER" --property=Linger`.

## Links

- [Manual oficial do `loginctl`](https://www.freedesktop.org/software/systemd/man/loginctl.html)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md), [Serviço web e MCP](../../conceitos/servico-web-e-mcp.md)
- Referência CLI: [Remote](../../../remote/docs/cli.md), [Linux](../../../linux/docs/cli.md)

Voltar para [Acesso remoto](README.md) ou para a [documentação principal](../../README.md).
