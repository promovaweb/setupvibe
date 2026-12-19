# OpenSSH Client

<!-- setupvibe:catalog:start -->

**OpenSSH Client**: OpenSSH Client

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `windows` | `system` | `system` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `windows` | `config` | `openssh-client` | - | - |

- **Dependências:** Nenhuma.
- **Verificação:** `ssh -V`
- **Kits:** Nenhum.
- **Links oficiais:** [Site oficial](https://www.openssh.com/)

<!-- setupvibe:catalog:end -->

## O que é

O OpenSSH Client é o cliente nativo de SSH do Windows (`ssh`, `scp`, `sftp`, `ssh-keygen`). Ele está no kit nativo da edição `windows` (`initOnly`) para que você consiga gerar chaves, autenticar no GitHub e conectar em servidores Linux ou instâncias remotas diretamente do PowerShell.

## Como o SetupVibe instala

Na edição `windows`, o SetupVibe gerencia o OpenSSH Client como uma ação de sistema (`method: config`, `policy: system`), depois de confirmar que o [PowerShell](powershell.md) está disponível:

- Executa `Add-WindowsCapability -Online -Name OpenSSH.Client~~~~0.0.1.0` em um PowerShell elevado do mesmo usuário, exigindo `--allow-elevation`.
- Se o Windows indicar que precisa reiniciar para concluir a ativação (`RestartNeeded`), o comando encerra com exit code `20` (`REBOOT_PENDING`).

O `verify` executa `ssh -V` e a inspeção do kit nativo também confirma a presença de `ssh-keygen`. Numa segunda execução, se `ssh` e `ssh-keygen` já estiverem presentes no `PATH`, o passo é pulado.

```powershell
setupvibe windows show openssh-client
setupvibe windows auto --dry-run
```

## Onde ficam os arquivos

- **Binários do Windows:** `C:\Windows\System32\OpenSSH\` (`ssh.exe`, `ssh-keygen.exe`, `scp.exe`, `sftp.exe`).
- **Chaves e configuração do usuário:** `%UserProfile%\.ssh\` (`config`, `known_hosts`, `id_ed25519` e `id_ed25519.pub`).

## Guia prático

Confira a versão instalada do cliente OpenSSH:

```powershell
ssh -V
```

Gere um par de chaves Ed25519 para autenticar em servidores e no Git:

```powershell
ssh-keygen -t ed25519 -C "voce@exemplo.com"
```

Conecte em um servidor Linux remoto:

```powershell
ssh usuario@servidor
```

Copie um arquivo para o servidor remoto com `scp`:

```powershell
scp .\arquivo.txt usuario@servidor:~/arquivo.txt
```

## Configuração

O arquivo pessoal do cliente SSH fica em `%UserProfile%\.ssh\config`. O SetupVibe não sobrescreve suas chaves nem o arquivo `config`. Nenhuma chave de `settings.json` altera esse item.

## Remover

Na edição `windows`, `openssh-client` é `initOnly` e o `remove` do SetupVibe não remove capacidades do sistema (sai com código 11 indicando o provedor de origem). Para remover manualmente a capacidade no Windows, rode em um PowerShell elevado:

```powershell
Remove-WindowsCapability -Online -Name OpenSSH.Client~~~~0.0.1.0
```

## Problemas comuns

- **Saída com código 20 (`REBOOT_PENDING`) após adicionar a capacidade:** o Windows precisa reiniciar para finalizar o registro de `OpenSSH.Client`. Reinicie a máquina e rode novamente `setupvibe windows auto` como o mesmo usuário.
- **Erro pedindo `--allow-elevation`:** `Add-WindowsCapability` exige privilégios administrativos. Abra o PowerShell como administrador e execute com `--allow-elevation`.
- **`ssh-keygen` ausente mesmo com `ssh` no `PATH`:** outro pacote colocou um `ssh.exe` parcial antes de `C:\Windows\System32\OpenSSH`. Confira a ordem com `where.exe ssh` e garanta que a pasta do OpenSSH do Windows esteja no `PATH`.

## Links

- [Site oficial do OpenSSH](https://www.openssh.com/)
- [Documentação do OpenSSH no Windows](https://learn.microsoft.com/windows-server/administration/openssh/openssh_overview)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [Windows CLI](../../../platforms/windows/docs/cli.md)

Voltar para [Sistema](README.md) ou para a [documentação principal](../../README.md).
