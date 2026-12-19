# WSL 2

<!-- setupvibe:catalog:start -->

**WSL 2**: Base do WSL 2 com rede espelhada, sem distribuição Linux.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `wsl` | `latest` | `managed` | padrão | `essencial`, `remoto` |
| `linux` | `latest` | `managed` | padrão | `essencial`, `remoto` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `unsupported` | Windows only. | - | - |
| `debian` | `unsupported` | Windows only. | - | - |
| `mint` | `unsupported` | Windows only. | - | - |
| `zorin` | `unsupported` | Windows only. | - | - |
| `arch` | `unsupported` | Windows only. | - | - |
| `bluefin` | `unsupported` | Windows only. | - | - |
| `windows` | `config` | `wsl-base` | - | - |

- **Dependências:** Nenhuma.
- **Verificação:** `wsl --status`
- **Kits:** Nenhum.
- **Links oficiais:** [Site oficial](https://learn.microsoft.com/windows/wsl/)

<!-- setupvibe:catalog:end -->

## O que é

O WSL 2 (Windows Subsystem for Linux) executa um kernel Linux dentro do Windows em uma máquina virtual leve. O SetupVibe instala apenas a base do WSL 2 com rede espelhada (`networkingMode=mirrored`), sem escolher nem instalar uma distribuição Linux por você, para que Windows e Linux compartilhem `localhost` e portas.

## Como o SetupVibe instala

O item `wsl` só tem suporte no host Windows (nas distribuições Linux da edição `linux`, o método é `unsupported` com o motivo `Windows only.`). No Windows (`wsl` edition, ação `wsl-base`, `policy: managed`):

- Exige um PowerShell elevado (`auto` no Windows valida a elevação; pode ser necessário reiniciar após habilitar os recursos de virtualização).
- Executa `wsl.exe --install --no-distribution --web-download` e depois `wsl.exe --set-default-version 2` (pulado quando `wsl.exe --status` já passa).
- Faz backup único de `%UserProfile%\.wslconfig` em `~/.setupvibe/backups/` e grava o bloco gerenciado entre `# >>> setupvibe >>>` e `# <<< setupvibe <<<` com rede espelhada, DNS tunneling, proxy automático, liberação de memória e discos esparsos.

Não há dependências anteriores. O `verify` executa `wsl --status`. Numa segunda execução, o passo de instalação é pulado por `skipIf` e o bloco em `.wslconfig` é atualizado de forma idempotente.

```powershell
setupvibe wsl show wsl
setupvibe wsl doctor
```

## Onde ficam os arquivos

- **Executável:** `C:\Windows\System32\wsl.exe`.
- **Configuração gerenciada pelo SetupVibe:** bloco entre marcadores em `%UserProfile%\.wslconfig`.
- **Backup inicial:** `%UserProfile%\.setupvibe\backups\`.

## Guia prático

Confira a versão padrão, o kernel e o estado da rede do WSL:

```powershell
wsl --status
```

Atualize o WSL e o kernel Linux para a versão mais recente:

```powershell
wsl --update
```

Liste as distribuições disponíveis para instalar:

```powershell
wsl --list --online
```

Instale uma distribuição (por exemplo, Debian ou Ubuntu):

```powershell
wsl --install -d Debian
```

Veja as distribuições instaladas e o estado de cada uma:

```powershell
wsl --list --verbose
```

Desligue a máquina virtual do WSL para aplicar mudanças em `.wslconfig`:

```powershell
wsl --shutdown
```

## Configuração

O SetupVibe grava o bloco gerenciado em `%UserProfile%\.wslconfig` configurando rede espelhada, DNS tunneling, proxy, liberação gradual de memória e discos esparsos. Você pode ajustar memória e número de CPUs fora dos marcadores `# >>> setupvibe >>>` e `# <<< setupvibe <<<` e depois rodar `wsl --shutdown`.

Na edição `wsl`, o firewall do Hyper-V bloqueia conexões de entrada por padrão, e o SetupVibe mantém esse comportamento por segurança. Nenhuma chave de `settings.json` altera a instalação do `wsl`.

## Remover

O `remove` do SetupVibe não desinstala o recurso do WSL do Windows (`method: config`). Para remover o bloco do SetupVibe em `.wslconfig`, use `setupvibe wsl self uninstall` ou apague apenas as linhas entre os marcadores. Distribuições Linux instaladas à parte podem ser removidas com `wsl --unregister <distro>`.

## Problemas comuns

- **Conexões de entrada bloqueadas para serviços rodando no WSL:** o `setupvibe wsl doctor` exibe o achado `wsl-firewall` explicando que o firewall do Hyper-V bloqueia entradas por padrão. Abra apenas a porta necessária com `New-NetFirewallHyperVRule` em um PowerShell elevado.
- **Reinício pendente após habilitar a base do WSL 2:** o `doctor` reporta `reboot`. Reinicie o Windows e execute o comando de configuração novamente.
- **Mudanças em `.wslconfig` não surtem efeito:** o WSL só recarrega `.wslconfig` quando a VM é encerrada por completo. Rode `wsl --shutdown` e abra a distribuição de novo.

## Links

- [Documentação oficial do WSL](https://learn.microsoft.com/windows/wsl/)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [WSL CLI](../../../platforms/wsl/docs/cli.md)

Voltar para [Sistema](README.md) ou para a [documentação principal](../../README.md).
