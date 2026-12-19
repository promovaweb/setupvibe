# PowerShell

<!-- setupvibe:catalog:start -->

**PowerShell**: PowerShell

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `windows` | `system` | `system` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `windows` | `config` | `powershell` | - | - |

- **Dependências:** Nenhuma.
- **Verificação:** `powershell -NoProfile -Command $PSVersionTable.PSVersion`
- **Kits:** Nenhum.
- **Links oficiais:** [Site oficial](https://learn.microsoft.com/powershell/)

<!-- setupvibe:catalog:end -->

## O que é

O PowerShell é o shell e a linguagem de automação do Windows. Ele entra na edição `windows` como item `initOnly` porque o próprio SetupVibe usa o PowerShell (`powershell.exe` ou `pwsh.exe`) para verificar privilégios administrativos, adicionar capacidades do Windows (como `OpenSSH.Client`) e inspecionar ferramentas instaladas no host.

## Como o SetupVibe instala

Na edição `windows`, o PowerShell já faz parte do sistema (`method: config`, `policy: system`). O SetupVibe não instala um pacote separado para ele:

- Procura `powershell.exe` ou `pwsh.exe` no `PATH` e verifica a versão com `-NoProfile -NonInteractive -Command "$PSVersionTable.PSVersion.ToString()"`.
- Não pede `sudo` nem elevação para a verificação.
- Não depende de outros itens.

O `verify` executa `powershell -NoProfile -Command $PSVersionTable.PSVersion`. Numa segunda execução, a verificação continua apenas conferindo se o executável responde.

```powershell
setupvibe windows show powershell
setupvibe windows check
```

## Onde ficam os arquivos

- **Windows PowerShell 5.1 (nativo do Windows):** `C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe`.
- **PowerShell 7 (quando instalado à parte):** `C:\Program Files\PowerShell\7\pwsh.exe`.
- **Perfil do usuário:** caminho retornado pela variável `$PROFILE`.

## Guia prático

Mostre a versão e a edição do PowerShell em uso:

```powershell
$PSVersionTable.PSVersion
```

Descubra o caminho do arquivo de perfil da sessão atual:

```powershell
$PROFILE
```

Consulte qual executável está sendo resolvido no `PATH`:

```powershell
Get-Command git | Select-Object Source
```

Liste os módulos disponíveis na máquina:

```powershell
Get-Module -ListAvailable | Select-Object -First 10 Name, Version
```

## Configuração

O SetupVibe não edita o arquivo `$PROFILE` do PowerShell nem altera a política de execução (`ExecutionPolicy`) global do sistema. Nenhuma chave de `settings.json` modifica esse item.

## Remover

O Windows PowerShell faz parte do sistema operacional e o item `powershell` é `initOnly`; o comando `remove` do SetupVibe não o remove (sai com código 11 na edição `windows`). Se você instalou o PowerShell 7 manualmente, remova-o pelo WinGet (`winget uninstall Microsoft.PowerShell`).

## Problemas comuns

- **Erro `NOT_FOUND` (código 6) informando que o PowerShell não foi encontrado:** nem `powershell.exe` nem `pwsh.exe` está no `PATH` da sessão. Confirme se `C:\Windows\System32\WindowsPowerShell\v1.0\` está na variável de ambiente `Path` do sistema ou instale o PowerShell 7 e abra um novo terminal.
- **Script local bloqueado por política de execução:** ao rodar scripts `.ps1` fora do SetupVibe, o Windows pode bloquear a execução. Confirme com `Get-ExecutionPolicy -List` e ajuste apenas para o usuário atual com `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` se precisar.

## Links

- [Documentação oficial do PowerShell](https://learn.microsoft.com/powershell/)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [Windows CLI](../../../platforms/windows/docs/cli.md)

Voltar para [Sistema](README.md) ou para a [documentação principal](../../README.md).
