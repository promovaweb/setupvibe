# Portainer

<!-- setupvibe:catalog:start -->

**Portainer**: Interface web do Docker na porta 9443, presa a 127.0.0.1 em máquinas expostas.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `2.45.3` | `exact` | opcional | - |
| `macos` | `2.45.3` | `exact` | opcional | - |
| `linux` | `2.45.3` | `exact` | opcional | - |
| `server` | `2.45.3` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `compose` | `portainer/portainer-ce:2.45.3` · :9443 | - | não |
| `debian` | `compose` | `portainer/portainer-ce:2.45.3` · :9443 | - | não |
| `mint` | `compose` | `portainer/portainer-ce:2.45.3` · :9443 | - | não |
| `zorin` | `compose` | `portainer/portainer-ce:2.45.3` · :9443 | - | não |
| `arch` | `compose` | `portainer/portainer-ce:2.45.3` · :9443 | - | não |
| `bluefin` | `compose` | `portainer/portainer-ce:2.45.3` · :9443 | - | não |
| `macos` | `compose` | `portainer/portainer-ce:2.45.3` · :9443 | - | não |
| `wsl` | `compose` | `portainer/portainer-ce:2.45.3` · :9443 | - | não |

- **Dependências:** [Docker](./docker.md)
- **Verificação:** (`remote`, `macos`, `linux`) `docker inspect --format '{{.Config.Image}}\|{{index .Config.Labels "com.docker.compose.project"}}' portainer` (saída esperada: `portainer/portainer-ce:2.45.3\|portainer`); (`server`) `docker inspect portainer`
- **Kits:** [Docker e DevOps](../../kits/devops.md)
- **Links oficiais:** [Site oficial](https://www.portainer.io/), [Documentação oficial](https://docs.portainer.io/)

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
