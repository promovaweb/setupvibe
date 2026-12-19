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
