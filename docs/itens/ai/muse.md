# Muse Code

<!-- setupvibe:catalog:start -->

**Muse Code**: Agente de código da Meta instalado pelo launcher oficial (`~/.local/bin/muse`); o login na conta Meta acontece na primeira execução.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `launcher-4` | `managed` | opcional | - |
| `macos` | `launcher-4` | `managed` | opcional | - |
| `omarchy` | `launcher-4` | `managed` | opcional | - |
| `linux` | `launcher-4` | `managed` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `installer` | `https://api.meta.ai/muse-launcher.sh` | `none-official` | não |
| `debian` | `installer` | `https://api.meta.ai/muse-launcher.sh` | `none-official` | não |
| `mint` | `installer` | `https://api.meta.ai/muse-launcher.sh` | `none-official` | não |
| `zorin` | `installer` | `https://api.meta.ai/muse-launcher.sh` | `none-official` | não |
| `arch` | `installer` | `https://api.meta.ai/muse-launcher.sh` | `none-official` | não |
| `omarchy` | `installer` | `https://api.meta.ai/muse-launcher.sh` | `none-official` | não |
| `bluefin` | `installer` | `https://api.meta.ai/muse-launcher.sh` | `none-official` | não |
| `macos` | `installer` | `https://api.meta.ai/muse-launcher.sh` | `none-official` | não |
| `wsl` | `installer` | `https://api.meta.ai/muse-launcher.sh` | `none-official` | não |

- **Dependências:** Nenhuma.
- **Verificação:** `test -x "$HOME/.local/bin/muse" && grep -q 'muse-code/launcher-' "$HOME/.local/bin/muse" && echo 'muse launcher ready'` (saída esperada: `muse launcher ready`)
- **Kits:** [IA](../../kits/ai.md)
- **Links oficiais:** [Site oficial](https://api.meta.ai/muse-launcher.sh)

<!-- setupvibe:catalog:end -->

## O que é

O Muse Code (`muse`) é o agente de código de terminal da Meta. Ele integra o kit `ai` do SetupVibe para trabalhar em repositórios diretamente pelo terminal.

## Como o SetupVibe instala

O SetupVibe baixa o launcher oficial `https://api.meta.ai/muse-launcher.sh` diretamente para `~/.local/bin/muse` e o marca como executável (`0755`) em `linux`, `remote`, `macos` e `omarchy`, sem exigir `sudo`. Como a Meta não publica arquivo de soma de verificação separado para o launcher, o método usa `checksum: none-official` (como no Claude Code).

- **Sem login na instalação:** o SetupVibe não executa o launcher nem solicita credenciais durante o `install`. O login na sua conta Meta (device code em `auth.meta.com`) e o download do binário ativo acontecem apenas quando você executa `muse` pela primeira vez.
- **Windows:** `unsupported` porque o launcher oficial exige `bash` em Linux ou macOS.
- **Verificação:** confere se `~/.local/bin/muse` é executável e contém o cabeçalho `muse-code/launcher-`.
- **Idempotência:** repetir o comando atualiza o launcher no mesmo caminho sem apagar sua autenticação.

```bash
setupvibe linux install muse --dry-run
```

## Onde ficam os arquivos

- **Launcher executável:** `~/.local/bin/muse` (em todas as edições Unix suportadas, incluindo Omarchy).
- **Credenciais da conta Meta (após o primeiro login):** `~/.config/muse/auth.json` (ou `$XDG_CONFIG_HOME/muse/auth.json`).
- **Binários baixados pelo launcher:** no mesmo diretório do launcher (`~/.local/bin/`).

## Guia prático

Inicie o Muse Code pela primeira vez para fazer login na sua conta Meta e baixar o binário ativo:

```bash
muse
```

Confirme que o launcher está instalado e executável sem iniciar login:

```bash
ls -la ~/.local/bin/muse
```

Verifique o estado pelo SetupVibe:

```bash
setupvibe linux check
```

## Configuração

O SetupVibe não grava credenciais nem arquivos de configuração do Muse Code. Variáveis opcionais do launcher oficial como `MUSE_CHANNEL` e `MUSE_NO_AUTO_UPDATE` podem ser definidas no seu `.zshrc.local`.

## Remover

Simule e remova o item com:

```bash
setupvibe linux remove muse --dry-run
setupvibe linux remove muse
```

A remoção apaga o launcher gerenciado pelo SetupVibe, preservando `~/.config/muse/auth.json` caso você queira mantê-lo ou apagá-lo manualmente.

## Problemas comuns

- **`muse` pede login ao abrir pela primeira vez:** esse é o comportamento esperado; conclua o fluxo de código na sua conta Meta em `auth.meta.com` para liberar o download do binário.
- **`muse: command not found`:** confirme que `~/.local/bin` está no `PATH` com `echo "$PATH"` e abra um novo terminal.

## Links

- [Launcher oficial do Muse Code](https://api.meta.ai/muse-launcher.sh)
- [Kit IA](../../kits/ai.md)
- [Conceito: métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- [Voltar para a categoria IA](README.md) e [Documentação do SetupVibe](../../README.md)
