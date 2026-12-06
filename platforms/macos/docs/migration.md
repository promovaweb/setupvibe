# Migração para a edição macOS

Há dois caminhos até a edição macOS: um Mac preparado pelo SetupVibe 1 (`desktop.sh`) ou um Mac que usou a edição `desktop` de uma versão anterior do SetupVibe 2. Nos dois, os itens instalados ficam e as suas linhas de shell são preservadas.

## Do SetupVibe 1

O SetupVibe 1 deixava blocos próprios em `~/.zshrc` e `~/.tmux.conf`, o atalho `~/.setupvibe/bin/ssh_copy_id` e, às vezes, cópias duplicadas de Go, rbenv e pacotes npm globais.

```bash
{{bin}} system --json --no-update-check   # data.setupvibe1 lista os vestígios
{{bin}} migrate --dry-run                 # plano, linhas que mudam e duplicidades
{{bin}} migrate                           # converte e pergunta sobre cada duplicidade
{{bin}} init --allow-elevation            # confere o kit nativo do macOS
```

O `migrate` faz backup em `~/.setupvibe/backups/`, move as linhas pessoais para `~/.zshrc.local` e `~/.tmux.conf.local`, escreve os blocos novos, registra `migratedFromV1` em `config.json` e adota em `selection.json` o que já está instalado. Sem terminal, só remove as duplicidades de `--remove-legacy`:

```bash
{{bin}} migrate --remove-legacy go,rbenv
```

`nodesource` só existe em Linux; no Mac a duplicidade nunca é encontrada.

## De uma versão anterior do SetupVibe 2

Uma versão anterior do SetupVibe 2 tinha a edição `desktop`, que também rodava no Mac. Ela não existe mais: um `edition.json` com `desktop` vale como nenhuma edição salva, e no Mac os commands sem prefixo usam a edição macOS. Para gravar a escolha e conferir o Mac:

```bash
setupvibe edition set macos               # grava a edição macOS
{{bin}} init --dry-run                    # sonda as unidades nativas
{{bin}} init --allow-elevation            # repara o que falta
{{bin}} check                             # confere os itens da seleção
```

O estado em `~/.setupvibe/` é o mesmo: `selection.json`, `external.json`, o cofre e as preferências continuam válidos. O `init` nativo grava `edition: "macos"` e o bloco `nativeHost` em `config.json`. Não há `user` nem `security` na edição macOS; uma regra `/etc/sudoers.d/90-setupvibe-<user>` criada antes fica até o `self uninstall`.

## O que não muda

- Itens instalados pelo Homebrew, pelo mise ou por instaladores oficiais.
- `~/.zshrc.local`, `~/.tmux.conf.local` e a configuração do Starship que você já tinha.
- As skills instaladas por `skill install`.

## Desfazer

```bash
{{bin}} self uninstall --dry-run
```

Trocar de edição não remove nada. Para tirar tudo, use `{{bin}} self uninstall --dry-run` e depois `--yes`.

## Limites

A conversão foi testada com arquivos de exemplo do SetupVibe 1. Um `~/.zshrc` muito alterado à mão pode exigir revisão do `~/.zshrc.local`, e só um Mac real com o histórico do SetupVibe 1 confirma o resultado.
