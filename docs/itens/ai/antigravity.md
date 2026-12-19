# Antigravity CLI

<!-- setupvibe:catalog:start -->

**Antigravity CLI**: Agente de código do Google (`agy`), pelo manifesto oficial com SHA-512.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `manifest` | `managed` | opcional | - |
| `macos` | `manifest` | `managed` | opcional | - |
| `linux` | `manifest` | `managed` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `installer` | `https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/{os}_{arch}.json` | `manifest-sha512` | não |
| `debian` | `installer` | `https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/{os}_{arch}.json` | `manifest-sha512` | não |
| `mint` | `installer` | `https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/{os}_{arch}.json` | `manifest-sha512` | não |
| `zorin` | `installer` | `https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/{os}_{arch}.json` | `manifest-sha512` | não |
| `arch` | `installer` | `https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/{os}_{arch}.json` | `manifest-sha512` | não |
| `bluefin` | `installer` | `https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/{os}_{arch}.json` | `manifest-sha512` | não |
| `macos` | `installer` | `https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/{os}_{arch}.json` | `manifest-sha512` | não |
| `wsl` | `installer` | `https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/{os}_{arch}.json` | `manifest-sha512` | não |

- **Dependências:** Nenhuma.
- **Verificação:** `agy --version`
- **Kits:** [IA](../../kits/ai.md)
- **Links oficiais:** [Site oficial](https://antigravity.google/)

<!-- setupvibe:catalog:end -->

## O que é

O Antigravity CLI (`agy`) é o agente de código do Google para o terminal, com suporte a modelos Gemini, MCP, skills e modo interativo ou por instrução única (`-i`). Ele faz parte do kit de IA do SetupVibe nas edições `linux`, `remote` e `macos`.

## Como o SetupVibe instala

- **Edições `linux`, `remote` e `macos`:** usa o método `installer` com verificação por manifesto (`manifest-sha512`). O SetupVibe busca o manifesto JSON oficial da plataforma (`manifests/{os}_{arch}.json`), valida o payload com SHA-512, grava o executável em `~/.local/bin/agy` (no macOS remove o atributo `com.apple.quarantine`) e executa `~/.local/bin/agy install --skip-path`, sem sudo.
- **Versão, verificação e idempotência:** política `managed` (`manifest`), acompanhando a versão publicada no manifesto oficial. O `verify` executa `agy --version`. Se já estiver instalado e responder, novas execuções pulam o passo.

```bash
setupvibe linux install antigravity --dry-run
```

## Onde ficam os arquivos

- **Binário:** `~/.local/bin/agy`.
- **Configuração, sessões e credenciais do usuário:** `~/.gemini/antigravity-cli/` e regras globais em `~/.gemini/GEMINI.md`.
- **Regras e skills por projeto:** `AGENTS.md` e `.agents/skills/`.

## Guia prático

Confira a versão instalada:

```bash
agy --version
```

Abra uma sessão interativa na pasta do projeto (o primeiro uso inicia o login com a sua conta Google):

```bash
agy
```

Execute um pedido direto sem abrir a tela interativa:

```bash
agy -i "resuma o README deste projeto"
```

Liste as opções e flags de modelo e permissão:

```bash
agy --help
```

## Configuração

O login é feito com a sua conta Google na primeira execução de `agy`, gravando estado e preferências em `~/.gemini/antigravity-cli/`. Como o SetupVibe passa `--skip-path` ao instalador do `agy`, ele não edita seus arquivos de shell por fora; o próprio bloco de shell do SetupVibe garante `~/.local/bin` no `PATH`.

## Remover

```bash
setupvibe linux remove antigravity --dry-run
```

Por usar o método `installer`, `remove` informa que a remoção segue as instruções do fornecedor: remova `~/.local/bin/agy` e, se quiser apagar configurações e sessões locais, `~/.gemini/antigravity-cli/`.

## Problemas comuns

- **`agy: command not found` logo após instalar:** como o instalador roda com `--skip-path`, `~/.local/bin` precisa estar no `PATH`. Rode `exec $SHELL -l` ou confira com `setupvibe linux doctor`.
- **Aviso de verificação de aplicativo no macOS:** o SetupVibe remove `com.apple.quarantine` automaticamente na instalação; se persistir após atualização manual, rode `xattr -d com.apple.quarantine ~/.local/bin/agy`.
- **Falha no download ou SHA-512 inválido:** o SetupVibe aborta antes de gravar o binário se o hash do manifesto divergir; tente novamente mais tarde com `setupvibe linux install antigravity --force`.

## Links

- [Site oficial do Antigravity](https://antigravity.google/)
- Kit: [IA](../../kits/ai.md)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md), [Shell e PATH](../../conceitos/shell-e-path.md)
- Referência CLI: [Linux](../../../linux/docs/cli.md), [Remote](../../../remote/docs/cli.md)

Voltar para [IA](README.md) ou para a [documentação principal](../../README.md).
