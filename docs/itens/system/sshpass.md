# sshpass

<!-- setupvibe:catalog:start -->

**sshpass**: Auxiliar de senha SSH usado pelo `setupvibe ssh copy-id`.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `macos` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `omarchy` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `linux` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `server` | `distro` | `distro` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `sshpass` | - | sim |
| `debian` | `native` | `sshpass` | - | sim |
| `mint` | `native` | `sshpass` | - | sim |
| `zorin` | `native` | `sshpass` | - | sim |
| `arch` | `native` | `sshpass` | - | sim |
| `omarchy` | `native` | `sshpass` | - | não |
| `bluefin` | `brew` | `sshpass` | - | não |
| `macos` | `brew` | `sshpass` | - | não |
| `wsl` | `native` | `sshpass` | - | sim |

- **Dependências:** Nenhuma.
- **Verificação:** `sshpass -V`
- **Kits:** Nenhum.
- **Links oficiais:** [Site oficial](https://sourceforge.net/projects/sshpass/)

<!-- setupvibe:catalog:end -->

## O que é

O `sshpass` fornece senhas de forma não interativa para o cliente SSH. Ele está no SetupVibe para permitir que o comando `setupvibe <edição> ssh copy-id` envie sua chave pública para um servidor novo em um único passo, sem que você precise digitar a senha nos prompts do `ssh-copy-id`.

## Como o SetupVibe instala

O SetupVibe instala o pacote `sshpass` pelo gerenciador nativo ou pelo Homebrew (`policy: distro`), sem dependências anteriores:

- Em **Ubuntu, Debian, Mint, Zorin e WSL** (`linux`, `remote`, `server`): usa `apt-get install -y sshpass` com `sudo`.
- Em **Arch Linux** (`linux`, `server`): usa `pacman -S --needed --noconfirm sshpass` com `sudo`.
- Na **Omarchy** (`omarchy`): usa `omarchy pkg add sshpass` sem `sudo`.
- No **Bluefin** e no **macOS** (`linux`, `macos`): usa `brew install sshpass` sem `sudo`.

O `verify` executa `sshpass -V` e espera código 0. Numa segunda execução, se `sshpass -V` já passar, o SetupVibe pula a instalação, salvo com `--force`.

```bash
setupvibe linux install sshpass --dry-run
```

## Onde ficam os arquivos

- **Debian, Ubuntu, Mint, Zorin, WSL, Arch e Omarchy:** `/usr/bin/sshpass`.
- **Bluefin e macOS:** `/home/linuxbrew/.linuxbrew/bin/sshpass`, `/opt/homebrew/bin/sshpass` ou `/usr/local/bin/sshpass`.

## Guia prático

No dia a dia do SetupVibe, use o `sshpass` de forma indireta pelo comando `ssh copy-id`, que pede a senha com segurança sem deixá-la no histórico do shell.

Envie sua chave pública SSH para um servidor remoto pelo SetupVibe:

```bash
setupvibe linux ssh copy-id usuario@servidor
```

Confira a versão instalada do `sshpass`:

```bash
sshpass -V
```

Quando precisar usar o `sshpass` diretamente com `ssh-copy-id`, passe a senha pela variável `SSHPASS` em vez de `-p` (para não expor a senha na lista de processos `ps`):

```bash
read -s -p "Senha SSH: " SSHPASS && echo
SSHPASS="$SSHPASS" sshpass -e ssh-copy-id usuario@servidor
unset SSHPASS
```

## Configuração

O `sshpass` não usa arquivo de configuração e o SetupVibe não grava nenhuma configuração para ele. Nenhuma chave de `settings.json` altera esse item.

## Remover

Como `sshpass` é instalado pelo gerenciador nativo ou pelo Homebrew, `remove` recusa a remoção por padrão e exige `--include-native` fora da Omarchy. Na Omarchy, o SetupVibe não remove pacotes nativos.

```bash
setupvibe linux remove sshpass --dry-run
setupvibe linux remove sshpass --include-native --dry-run
```

## Problemas comuns

- **`sshpass` sai com código 6 ao conectar a um servidor novo:** a chave de host do servidor ainda não está em `~/.ssh/known_hosts`. Conecte uma vez com `ssh usuario@servidor` para confirmar o fingerprint (ou use `setupvibe <edição> ssh copy-id`) e tente novamente.
- **`sshpass` sai com código 5 (falha de autenticação):** a senha está incorreta ou o servidor desativou `PasswordAuthentication` no `/etc/ssh/sshd_config`. Confirme tentando `ssh -o PreferredAuthentications=password usuario@servidor`.
- **No macOS, fórmula `sshpass` indisponível no tap padrão:** se o Homebrew não localizar a fórmula por causa de taps desatualizados, rode `brew update` e repita `setupvibe macos install sshpass`.

## Links

- [Site oficial](https://sourceforge.net/projects/sshpass/)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [Linux CLI (`ssh copy-id`)](../../../linux/docs/cli.md#bin-ssh-copy-id)

Voltar para [Sistema](README.md) ou para a [documentação principal](../../README.md).
