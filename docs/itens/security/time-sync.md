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

<!-- escrever -->

## Como o SetupVibe instala

<!-- escrever -->

## Onde ficam os arquivos

<!-- escrever -->

## Guia prático

<!-- escrever -->

## Configuração

<!-- escrever -->

## Remover

<!-- escrever -->

## Problemas comuns

<!-- escrever -->

## Links

<!-- escrever -->
