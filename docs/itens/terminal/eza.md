# eza

<!-- setupvibe:catalog:start -->

**eza**: ls moderno.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `0.23.5` | `exact` | padrão | `essencial`, `remoto` |
| `macos` | `0.23.5` | `exact` | padrão | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | padrão | `essencial`, `remoto` |
| `linux` | `0.23.5` | `exact` | padrão | `essencial`, `remoto` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `eza@0.23.5` | - | não |
| `debian` | `mise` | `eza@0.23.5` | - | não |
| `mint` | `mise` | `eza@0.23.5` | - | não |
| `zorin` | `mise` | `eza@0.23.5` | - | não |
| `arch` | `mise` | `eza@0.23.5` | - | não |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `eza@0.23.5` | - | não |
| `macos` | `mise` | `eza@0.23.5` | - | não |
| `wsl` | `mise` | `eza@0.23.5` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** (`remote`, `macos`, `linux`) `eza --version` (saída esperada: `0.23.5`); (`omarchy`) `eza --version`
- **Kits:** [Base](../../kits/base.md)
- **Links oficiais:** [Site oficial](https://eza.rocks/), [Documentação oficial](https://github.com/eza-community/eza)

<!-- setupvibe:catalog:end -->

## O que é

O `eza` substitui o `ls` com saída colorida, ícones de Nerd Fonts, coluna de status do Git, metadados legíveis e visualização em árvore. Ele é o sucessor mantido do `exa` e integra o kit [Base](../../kits/base.md) para inspecionar pastas de projeto no terminal.

## Como o SetupVibe instala

Nas edições `linux`, `remote` e `macos`, o SetupVibe instala o `eza` pelo `mise` na versão exata `0.23.5` (`eza@0.23.5`), rodando `mise use --global --yes eza@0.23.5` com `MISE_LOCKFILE=false` e sem pedir sudo. Não há dependências extras nem passos adicionais.

Na edição `omarchy`, o `eza` é marcado como `preinstalled` porque já acompanha a distribuição; o SetupVibe apenas verifica o binário.

A verificação executa `eza --version` e confere `0.23.5` nas edições gerenciadas pelo `mise` ou código de saída 0 na `omarchy`. Numa segunda execução, se a verificação já passa, o passo é pulado automaticamente, salvo com `--force`.

```bash
setupvibe linux install eza --dry-run
```

## Onde ficam os arquivos

- **`linux`, `remote` e `macos`:** binário em `~/.local/share/mise/installs/eza/0.23.5/`, shim em `~/.local/share/mise/shims/eza` e entrada global em `~/.config/mise/config.toml`.
- **`omarchy`:** binário mantido pela distribuição em `/usr/bin/eza`.
- **Tema opcional do usuário:** `~/.config/eza/theme.yml`, criado apenas se você personalizar as cores.

## Guia prático

Confira a versão instalada:

```bash
eza --version
```

Liste arquivos com detalhes, tamanhos legíveis e ícones:

```bash
eza -l --icons
```

Inclua arquivos ocultos na listagem detalhada:

```bash
eza -la
```

Veja a estrutura de pastas em árvore com dois níveis de profundidade:

```bash
eza --tree --level=2
```

Exiba o status do Git ao lado de cada arquivo e ordene pelos modificados mais recentemente:

```bash
eza -l --git --sort=modified
```

## Configuração

O SetupVibe não grava arquivo de configuração para o `eza` nem define chaves específicas para ele. Os ícones funcionam melhor quando o terminal usa uma fonte do pacote [Nerd Fonts](../shell/nerd-fonts.md). Para substituir o `ls` ou criar atalhos pessoais com `--icons`, adicione seus aliases em `~/.zshrc.local` (ou `~/.bashrc.local` na Omarchy).

## Remover

Simule a remoção antes de aplicar:

```bash
setupvibe linux remove eza --dry-run
```

Nas edições `linux`, `remote` e `macos`, a remoção executa `mise unuse --global --yes eza`, retirando a ferramenta da configuração global do `mise` e removendo o shim. Arquivos pessoais em `~/.config/eza/` permanecem. Na `omarchy`, o SetupVibe recusa a remoção porque o pacote pertence à distribuição. Itens adotados exigem `--force`.

## Problemas comuns

- **Ícones aparecem como quadrados ou símbolos quebrados:** a fonte configurada no emulador de terminal não tem glifos de Nerd Fonts. Instale o item `nerd-fonts` e selecione uma Nerd Font nas preferências do terminal.
- **Outra cópia do `eza` aparece no `PATH`:** o `setupvibe linux doctor` reporta `other-eza`. Confirme com `which -a eza` e remova a cópia antiga ou priorize `~/.local/share/mise/shims` no `PATH`.
- **Comando `eza` não encontrado após a instalação:** o bloco do shell não foi recarregado nesta sessão. Rode `exec $SHELL -l` ou abra um novo terminal.

## Links

- [Site oficial do eza](https://eza.rocks/)
- [Repositório oficial do eza](https://github.com/eza-community/eza)
- Kit: [Base](../../kits/base.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [`install` (Linux)](../../../linux/docs/cli.md#bin-install), [`remove` (Linux)](../../../linux/docs/cli.md#bin-remove)

Voltar para [Ferramentas de terminal](README.md) ou para a [documentação principal](../../README.md).
