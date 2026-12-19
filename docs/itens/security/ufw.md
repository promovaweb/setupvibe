# UFW firewall

<!-- setupvibe:catalog:start -->

**UFW firewall**: Firewall que libera só o SSH (e as portas do Swarm, no server).

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `linux` | `distro` | `distro` | opcional | `remoto` |
| `server` | `distro` | `distro` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `ufw` | - | sim |
| `debian` | `native` | `ufw` | - | sim |
| `mint` | `native` | `ufw` | - | sim |
| `zorin` | `native` | `ufw` | - | sim |
| `arch` | `native` | `ufw` | - | sim |
| `bluefin` | `unsupported` | Fedora uses firewalld, which is active on the image; ufw would need rpm-ostree layering. | - | - |

- **Dependências:** Nenhuma.
- **Verificação:** `ufw status`
- **Kits:** [Segurança](../../kits/security.md)
- **Links oficiais:** [Site oficial](https://github.com/promovaweb/setupvibe), [Documentação oficial](https://help.ubuntu.com/community/UFW)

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
