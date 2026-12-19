# Git

<!-- setupvibe:catalog:start -->

**Git**: Git

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `windows` | `system` | `system` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `windows` | `winget` | `Git.Git` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** `git --version`
- **Kits:** Nenhum.
- **Links oficiais:** [Site oficial](https://git-scm.com/)

<!-- setupvibe:catalog:end -->

## O que é

O Git é o sistema de controle de versão usado em todos os repositórios de código e pela própria infraestrutura de clonagem do SetupVibe. Ele faz parte do kit nativo da edição `windows` (`initOnly`) para garantir que o host Windows tenha `git` no `PATH` desde a preparação inicial.

## Como o SetupVibe instala

Na edição `windows`, o SetupVibe instala o Git (pacote `Git.Git`) sem fixar versão (`policy: system`), usando o provedor disponível na máquina:

- **WinGet (padrão):** executa `winget install --exact --id Git.Git --source winget --silent --disable-interactivity --accept-package-agreements --accept-source-agreements`. Requer `--allow-elevation` (pode abrir o prompt de UAC numa sessão interativa).
- **Chocolatey (alternativa quando o WinGet não existe):** executa `choco install git --yes --no-progress` em um PowerShell elevado do mesmo usuário. Se o Chocolatey já registrar `git`, o SetupVibe evita duplicar a instalação pelo WinGet.

Não há dependências anteriores. O `verify` executa `git --version` e espera código 0. Numa segunda execução, se `git --version` já responder no `PATH`, o SetupVibe pula a instalação.

```powershell
setupvibe windows show git
setupvibe windows auto --dry-run
```

## Onde ficam os arquivos

- **Binários:** `C:\Program Files\Git\cmd\git.exe` (e `C:\Program Files\Git\bin\`).
- **Configuração global do usuário:** `%UserProfile%\.gitconfig`.

## Guia prático

Confira a versão instalada do Git:

```powershell
git --version
```

Configure seu nome e email globais antes do primeiro commit:

```powershell
git config --global user.name "Seu Nome"
git config --global user.email "voce@exemplo.com"
```

Clone um repositório remoto:

```powershell
git clone https://github.com/promovaweb/setupvibe.git
```

Verifique o estado do repositório atual e os últimos commits:

```powershell
git status
git log --oneline -n 5
```

## Configuração

O SetupVibe não sobrescreve `%UserProfile%\.gitconfig` durante a instalação do item `git`. Nenhuma chave de `settings.json` altera esse item.

## Remover

Na edição `windows`, o item `git` é `initOnly` e o comando `remove` não remove pacotes do kit nativo (sai com código 11 indicando o provedor de origem). Para desinstalar o Git manualmente no Windows, use o mesmo provedor que o instalou:

```powershell
winget uninstall --exact --id Git.Git
```

## Problemas comuns

- **Erro pedindo `--allow-elevation`:** a instalação via WinGet ou Chocolatey exige permissão administrativa. Rode o comando em um PowerShell elevado com `--allow-elevation`.
- **`git` não é reconhecido logo após a instalação:** o terminal atual ainda carrega o `PATH` antigo do registro do Windows. Feche e abra um novo PowerShell e confirme com `git --version`.
- **Conflito entre WinGet e Chocolatey:** se o Chocolatey já registra o pacote `git` mas o executável sumiu do `PATH`, o SetupVibe interrompe e pede para reparar o pacote pelo próprio Chocolatey (`choco upgrade git --force`).

## Links

- [Site oficial](https://git-scm.com/)
- [Documentação do Git](https://git-scm.com/doc)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [Windows CLI](../../../platforms/windows/docs/cli.md)

Voltar para [Sistema](README.md) ou para a [documentação principal](../../README.md).
