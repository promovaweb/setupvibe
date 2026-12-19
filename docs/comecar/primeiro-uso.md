# Primeiro uso

Com o executável `setupvibe` instalado, siga esta sequência para confirmar o sistema, salvar a edição, preparar a base com `init`, conferir a máquina com `doctor` e instalar o primeiro item ou kit. Os exemplos abaixo usam `linux` e `remote`; troque pela edição da sua máquina.

## 1. Conferir o sistema e salvar a edição

Rode `system` para confirmar o que o SetupVibe detectou (sistema operacional, versão, arquitetura, sessão gráfica e privilégios) e salve a edição padrão da sua conta:

```bash
setupvibe linux system
setupvibe edition set linux
setupvibe edition
```

A edição salva fica em `~/.setupvibe/edition.json`. Depois de salvá-la, você pode omitir o nome da edição na linha de comando.

## 2. Preparar a base com `init`

O `init` confere os requisitos da edição e instala a fundação (dependências de compilação e `mise` no Linux e macOS; conta de trabalho, sudo, SSH, Tailscale, Zsh, `mise` e Starship na Remote; kit nativo no Windows; WSL 2 e Debian na WSL; diagnóstico e complementos na Omarchy).

Sempre visualize o plano com `--dry-run` antes de aplicar:

```bash
setupvibe linux init --dry-run
setupvibe linux init
```

Numa VPS Debian ou Ubuntu limpa com a edição `remote`, rode como root informando a conta de trabalho e a chave pública SSH:

```bash
setupvibe remote init --user dev --ssh-key ./dev.pub --dry-run
setupvibe remote init --user dev --ssh-key ./dev.pub
```

Depois do `remote init`, desconecte do root e entre por SSH na conta `dev` para os passos seguintes.

## 3. Abrir a TUI

Em um terminal interativo, rode `setupvibe` sem argumentos (ou `setupvibe <edição> tui`) para abrir a interface de terminal:

```bash
setupvibe
```

Na Home da TUI, você navega pela grade de módulos com os números (`1` a `8`), as setas ou o mouse. Use `?` para ver a ajuda da tela atual, `E` para trocar a edição salva, `L` para alternar entre português e inglês e `q` para sair.

## 4. Conferir a máquina com `doctor`

O `doctor` verifica o `PATH`, o bloco do shell, o `mise`, o serviço (quando aplicável), as permissões e o estado geral do ambiente:

```bash
setupvibe doctor
setupvibe doctor --json
```

Se o `doctor` apontar algum ajuste que sabe corrigir, rode `setupvibe doctor --fix --dry-run` para revisar antes de aplicar.

## 5. Fazer o primeiro `install`

Veja os itens disponíveis com `list` (ou os kits com `bundle list`), simule o plano com `--dry-run`, aplique e confira com `check`:

```bash
setupvibe list
setupvibe install node jq --dry-run
setupvibe install node jq
setupvibe check
```

Se preferir instalar uma pilha completa de uma vez, use um kit:

```bash
setupvibe bundle list
setupvibe bundle show laravel
setupvibe bundle install laravel --dry-run
```

## Próximos passos

- Leia os [conceitos](../conceitos/README.md) para entender o `mise`, os kits, os perfis e o shell gerenciado.
- Abra os [tutoriais](../tutoriais/README.md) para ver saídas completas de cada etapa.

Voltar para [Começar](README.md) ou para a [documentação principal](../README.md).
