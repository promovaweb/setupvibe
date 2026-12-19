# Spec Kit

<!-- setupvibe:catalog:start -->

**Spec Kit**: Spec Kit do GitHub (`specify`), pelo repositório oficial.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `1.4.0` | `exact` | opcional | - |
| `macos` | `1.4.0` | `exact` | opcional | - |
| `linux` | `1.4.0` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `pipx:git+https://github.com/github/spec-kit.git@v1.4.0` | - | não |
| `debian` | `mise` | `pipx:git+https://github.com/github/spec-kit.git@v1.4.0` | - | não |
| `mint` | `mise` | `pipx:git+https://github.com/github/spec-kit.git@v1.4.0` | - | não |
| `zorin` | `mise` | `pipx:git+https://github.com/github/spec-kit.git@v1.4.0` | - | não |
| `arch` | `mise` | `pipx:git+https://github.com/github/spec-kit.git@v1.4.0` | - | não |
| `bluefin` | `mise` | `pipx:git+https://github.com/github/spec-kit.git@v1.4.0` | - | não |
| `macos` | `mise` | `pipx:git+https://github.com/github/spec-kit.git@v1.4.0` | - | não |
| `wsl` | `mise` | `pipx:git+https://github.com/github/spec-kit.git@v1.4.0` | - | não |

- **Dependências:** [uv](../languages/uv.md)
- **Verificação:** `specify --version`
- **Kits:** [IA](../../kits/ai.md)
- **Links oficiais:** [Site oficial](https://github.com/github/spec-kit)

<!-- setupvibe:catalog:end -->

## O que é

O Spec Kit (`specify`, do GitHub) estrutura projetos orientados a especificação para trabalho com agentes de código, gerando templates, checklists e integração para agentes como Claude Code, Codex, Copilot e Gemini. Ele está no kit de IA do SetupVibe nas edições `linux`, `remote` e `macos`.

## Como o SetupVibe instala

- **Edições `linux`, `remote` e `macos`:** instala `pipx:git+https://github.com/github/spec-kit.git@v1.4.0` pelo [mise](../../conceitos/mise.md) com `mise use --global --yes`, sem sudo, depois da dependência [uv](../languages/uv.md).
- **Versão, verificação e idempotência:** tag `v1.4.0` fixada (`exact`). O `verify` executa `specify --version`. Se já responder, novas execuções pulam o item.

```bash
setupvibe linux install spec-kit --dry-run
```

## Onde ficam os arquivos

- **Ambiente virtual gerenciado pelo mise:** `~/.local/share/mise/installs/pipx-git-https-github-com-github-spec-kit-git/` e shim em `~/.local/share/mise/shims/specify`.
- **Arquivos por projeto:** pasta `.specify/` criada na raiz do repositório ao rodar `specify init`.

## Guia prático

Confira a versão e verifique se os agentes e ferramentas estão disponíveis:

```bash
specify --version
specify check
```

Crie um novo projeto já configurado para um agente específico:

```bash
specify init meu-projeto --ai claude
```

Inicialize o Spec Kit dentro da pasta atual sem criar subpasta:

```bash
specify init --here --ai codex
```

## Configuração

O Spec Kit não exige login próprio; ele gera a estrutura `.specify/` e os comandos do agente escolhido dentro de cada projeto. O SetupVibe não grava arquivos extras para ele.

## Remover

```bash
setupvibe linux remove spec-kit --dry-run
```

A remoção roda `mise unuse --global --yes pipx:git+https://github.com/github/spec-kit.git`, mantendo os arquivos `.specify/` dos seus projetos.

## Problemas comuns

- **`specify: command not found`:** recarregue os shims do `mise` com `exec $SHELL -l` e confira com `setupvibe linux doctor`.
- **Falha ao clonar o repositório durante a instalação:** o backend `pipx:git+...` precisa de acesso HTTPS ao GitHub e do `uv` funcionando; confirme com `uv --version` e tente `setupvibe linux install spec-kit --force`.

## Links

- [Repositório oficial do Spec Kit](https://github.com/github/spec-kit)
- Kit: [IA](../../kits/ai.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Linux](../../../linux/docs/cli.md), [Remote](../../../remote/docs/cli.md)

Voltar para [IA](README.md) ou para a [documentação principal](../../README.md).
