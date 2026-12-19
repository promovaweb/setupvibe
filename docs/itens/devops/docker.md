# Docker

<!-- setupvibe:catalog:start -->

**Docker**: Docker Engine com Buildx e Compose; Docker Desktop no macOS.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `stable` | `repository` | opcional | - |
| `macos` | `stable` | `repository` | opcional | - |
| `omarchy` | `system` | `system` | opcional | - |
| `linux` | `stable` | `repository` | opcional | - |
| `server` | `stable` | `repository` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `docker-ce`, `docker-ce-cli`, `containerd.io`, `docker-buildx-plugin`, `docker-compose-plugin` · repo `docker` | - | sim |
| `debian` | `native` | `docker-ce`, `docker-ce-cli`, `containerd.io`, `docker-buildx-plugin`, `docker-compose-plugin` · repo `docker` | - | sim |
| `mint` | `native` | `docker-ce`, `docker-ce-cli`, `containerd.io`, `docker-buildx-plugin`, `docker-compose-plugin` · repo `docker` | - | sim |
| `zorin` | `native` | `docker-ce`, `docker-ce-cli`, `containerd.io`, `docker-buildx-plugin`, `docker-compose-plugin` · repo `docker` | - | sim |
| `arch` | `native` | `docker`, `docker-compose`, `docker-buildx` · systemd: `docker.service` | - | sim |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `preinstalled` | Docker ships on the developer images (Bluefin DX, Aurora DX, Bazzite DX); on the others, run ujust devmode and reboot. | - | - |
| `macos` | `brew` | cask `docker-desktop` | - | não |
| `wsl` | `native` | `docker-ce`, `docker-ce-cli`, `containerd.io`, `docker-buildx-plugin`, `docker-compose-plugin` · repo `docker` | - | sim |

- **Dependências:** Nenhuma.
- **Verificação:** `docker --version && { [ "$(uname -s)" = Darwin ] \|\| systemctl is-active --quiet docker; }`
- **Kits:** [Docker e DevOps](../../kits/devops.md)
- **Links oficiais:** [Site oficial](https://www.docker.com/), [Documentação oficial](https://docs.docker.com/)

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
