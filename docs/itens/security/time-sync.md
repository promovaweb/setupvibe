# Time zone and time sync

<!-- setupvibe:catalog:start -->

**Time zone and time sync**: Define o fuso horário e liga o systemd-timesyncd.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `linux` | `system` | `system` | opcional | `remoto` |
| `server` | `system` | `system` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `config` | `timesyncd` | - | - |
| `debian` | `config` | `timesyncd` | - | - |
| `mint` | `config` | `timesyncd` | - | - |
| `zorin` | `config` | `timesyncd` | - | - |
| `arch` | `config` | `timesyncd` | - | - |
| `bluefin` | `config` | `timesyncd` | - | - |

- **Dependências:** Nenhuma.
- **Verificação:** `timedatectl show --property=NTPSynchronized`
- **Kits:** [Segurança](../../kits/security.md)
- **Links oficiais:** [Site oficial](https://github.com/promovaweb/setupvibe), [Documentação oficial](https://www.freedesktop.org/software/systemd/man/latest/systemd-timesyncd.service.html)

<!-- setupvibe:catalog:end -->

## O que é

O `time-sync` ativa a sincronização automática de relógio via NTP (`systemd-timesyncd`) e aplica o fuso horário configurado. Manter o relógio preciso evita falhas de certificados TLS, tokens OAuth, logs desalinhados e autenticação entre nós de um cluster. Ele integra o módulo de segurança das edições `server` e `linux`.

## Como o SetupVibe instala

- **Ubuntu, Debian, Mint e Zorin (`linux`, `server`):** gerenciado pelo módulo de segurança compartilhado (`shared/security/plan.ts`), método `config` (`timesyncd`). O módulo instala `systemd-timesyncd` via `apt-get` com sudo, executa `sudo timedatectl set-ntp true` (marcado como opcional para não quebrar contêineres ou VMs sem controle de relógio) e, quando um fuso horário é informado (`--timezone`), executa `sudo timedatectl set-timezone <fuso>`.
- **WSL, macOS e Windows:** marcado como `unsupported`.
- **Versão, verificação e idempotência:** política `system`. O `verify` consulta `timedatectl show --property=NTPSynchronized`. Reexecutar mantém o NTP ativo e atualiza o fuso horário se você passar outro valor.

```bash
setupvibe server security apply --dry-run
```

## Onde ficam os arquivos

- **Fuso horário do sistema:** `/etc/timezone` e link simbólico `/etc/localtime`.
- **Configuração do NTP:** `/etc/systemd/timesyncd.conf`.

## Guia prático

Confira o estado completo de relógio, fuso horário e sincronização NTP:

```bash
timedatectl
timedatectl show --property=NTPSynchronized
```

Altere o fuso horário manualmente (por exemplo para São Paulo ou UTC):

```bash
sudo timedatectl set-timezone America/Sao_Paulo
```

Acompanhe o servidor NTP em uso e o desvio medido:

```bash
timedatectl timesync-status
```

## Configuração

O módulo de segurança do SetupVibe ativa NTP (`timedatectl set-ntp true`) e aplica o fuso horário quando passado em `auto --timezone <fuso>` ou no arquivo de respostas de `config import`.

## Remover

```bash
setupvibe server remove time-sync --dry-run
```

Por ser um item de método `config`, `remove` não desliga o NTP automaticamente. Para desativar manualmente, rode `sudo timedatectl set-ntp false`.

## Problemas comuns

- **`NTPSynchronized=no` em contêiner ou VM:** contêineres compartilham o relógio do host e não sincronizam NTP por conta própria; em VMs, confira se UDP porta `123` de saída não está bloqueada e rode `timedatectl timesync-status`.
- **`System clock synchronized: no` logo após ativar:** a primeira sincronização pode levar alguns segundos; confira `systemctl status systemd-timesyncd`.

## Links

- [Manual oficial do `systemd-timesyncd`](https://www.freedesktop.org/software/systemd/man/latest/systemd-timesyncd.service.html)
- Kit: [Segurança](../../kits/security.md)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Server](../../../server/docs/cli.md), [Linux](../../../linux/docs/cli.md)

Voltar para [Segurança](README.md) ou para a [documentação principal](../../README.md).
