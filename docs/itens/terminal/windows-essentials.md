# Windows essentials

<!-- setupvibe:catalog:start -->

**Windows essentials**: 7-Zip, PowerShell 7 e Windows Terminal.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `linux` | `latest` | `managed` | padrão | `essencial`, `remoto` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `unsupported` | Windows only. | - | - |
| `debian` | `unsupported` | Windows only. | - | - |
| `mint` | `unsupported` | Windows only. | - | - |
| `zorin` | `unsupported` | Windows only. | - | - |
| `arch` | `unsupported` | Windows only. | - | - |
| `bluefin` | `unsupported` | Windows only. | - | - |

- **Dependências:** Nenhuma.
- **Verificação:** `pwsh --version`
- **Kits:** Nenhum.
- **Links oficiais:** [Site oficial](https://learn.microsoft.com/windows/terminal/)

<!-- setupvibe:catalog:end -->

## O que é

O item `windows-essentials` é um grupo exclusivo do Windows que instala três ferramentas base usadas pelo fluxo de trabalho no host Windows:

- **7-Zip (`7zip.7zip`):** compactador e extrator de arquivos ZIP, 7z, tar e gz.
- **PowerShell 7 (`Microsoft.PowerShell`):** shell moderno multiplataforma (`pwsh`) que substitui o Windows PowerShell 5.1.
- **Windows Terminal (`Microsoft.WindowsTerminal`):** emulador de terminal com abas, perfis para PowerShell, CMD e WSL e suporte a fontes Nerd Fonts.

## Como o SetupVibe instala

O item existe no catálogo da edição `linux` apenas para o sistema `windows`; em Linux e macOS ele é marcado como `unsupported` (`Windows only.`). Ele segue a política `latest` do WinGet e não exige dependências extras antes dele.

No Windows, o SetupVibe cria três passos em sequência via `winget`, um para cada pacote:

1. `winget install --exact --id 7zip.7zip --silent --accept-package-agreements --accept-source-agreements --disable-interactivity`
2. `winget install --exact --id Microsoft.PowerShell --silent --accept-package-agreements --accept-source-agreements --disable-interactivity`
3. `winget install --exact --id Microsoft.WindowsTerminal --silent --accept-package-agreements --accept-source-agreements --disable-interactivity`

Instaladores que gravam em `Program Files` podem solicitar elevação UAC. Como o item declara múltiplos pacotes no mesmo `winget`, cada passo checa `winget list --exact --id <pacote>` em `skipIf` para pular o que já está instalado numa segunda execução (idempotência). A verificação final executa `pwsh --version` (incluindo o `PATH` do registro do Windows).

```powershell
setupvibe linux install windows-essentials --dry-run
```

## Onde ficam os arquivos

- **7-Zip:** `C:\Program Files\7-Zip\` (binário `7z.exe`).
- **PowerShell 7:** `C:\Program Files\PowerShell\7\` (binário `pwsh.exe`, adicionado ao `PATH` do sistema).
- **Windows Terminal:** pacote MSIX da Microsoft Store/WinGet, acessível pelo comando `wt.exe` e configurado em `%LOCALAPPDATA%\Packages\Microsoft.WindowsTerminal_8wekyb3d8bbwe\LocalState\settings.json`.

## Guia prático

Confira se o PowerShell 7 responde no terminal:

```powershell
pwsh --version
```

Confirme os três pacotes registrados no WinGet:

```powershell
winget list --exact --id 7zip.7zip
winget list --exact --id Microsoft.PowerShell
winget list --exact --id Microsoft.WindowsTerminal
```

Abra uma nova aba do Windows Terminal com PowerShell 7 na pasta atual:

```powershell
wt -w 0 new-tab -d . pwsh
```

Liste o conteúdo de um arquivo compactado usando o 7-Zip:

```powershell
& "C:\Program Files\7-Zip\7z.exe" l arquivo.zip
```

## Configuração

O SetupVibe não altera o `settings.json` do Windows Terminal nem o perfil do PowerShell 7 (`$PROFILE`) e não define chaves específicas para este item. Para ajustar fonte, tema ou perfil padrão do Windows Terminal, abra as configurações com `Ctrl+,` dentro do aplicativo.

## Remover

Simule a remoção antes de aplicar:

```powershell
setupvibe linux remove windows-essentials --dry-run
```

Como os pacotes são gerenciados pelo WinGet, o SetupVibe protege a remoção por padrão e exige `--include-native` (`setupvibe linux remove windows-essentials --include-native`), que executa `winget uninstall --exact --id <pacote> --silent --disable-interactivity` para os três IDs (`7zip.7zip`, `Microsoft.PowerShell` e `Microsoft.WindowsTerminal`). Arquivos de perfil e `settings.json` do usuário permanecem intactos. Em sistemas não-Windows, o item é recusado como não disponível.

## Problemas comuns

- **`pwsh` não encontrado imediatamente após a instalação:** o instalador atualizou o `PATH` no registro do Windows, mas a janela atual ainda não releu a variável. Abra uma nova janela do terminal ou do Windows Terminal e rode `pwsh --version`.
- **WinGet falha por fonte desatualizada ou termos não aceitos:** rode `winget source update` no PowerShell e repita `setupvibe linux install windows-essentials`.
- **Mensagem `Windows only.` ao rodar no Linux ou macOS:** comportamento esperado, pois este grupo se aplica somente ao host Windows.

## Links

- [Documentação do Windows Terminal](https://learn.microsoft.com/windows/terminal/)
- [PowerShell](https://microsoft.com/powershell)
- [Site oficial do 7-Zip](https://www.7-zip.org/)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [`install` (Linux)](../../../linux/docs/cli.md#bin-install), [`remove` (Linux)](../../../linux/docs/cli.md#bin-remove)

Voltar para [Ferramentas de terminal](README.md) ou para a [documentação principal](../../README.md).
