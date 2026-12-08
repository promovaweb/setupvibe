# Vindo do SetupVibe 1 na Remote

Numa VPS preparada pelo SetupVibe 1 (0.41.x), o `{{bin}}` continua o trabalho
sem perder o que você configurou. O `migrate` converte o shell, guarda uma
cópia de cada arquivo e só remove duplicidades depois da sua confirmação.

## Reconhecer a instalação antiga

O SetupVibe 1 não grava versão em disco. O binário procura os arquivos que ele
deixava: o `~/.zshrc` e o `~/.tmux.conf` sem os marcadores do SetupVibe 2, o
atalho `~/.setupvibe/bin/ssh_copy_id` e o `portainer-compose.yml`. Também
reconhece as linhas do instalador antigo quando elas batem com os arquivos
originais.

```bash
{{bin}} system
{{bin}} doctor
{{bin}} migrate --dry-run
```

O plano não altera nada. Ele mostra o que será convertido, as linhas que vão
para os arquivos `.local` e as duplicidades mantidas.

## Pela tela Migração

O mesmo `migrate` roda pela tela **Migração** da TUI e pela página `/migrate` da web, enquanto a migração é possível: a edição tem o command, o SetupVibe 1 foi encontrado e `config.json` ainda não tem `migratedFromV1`.

- Na TUI, a tecla `M` abre a tela, e a faixa de próximo passo do Início leva a ela. `espaço` marca as duplicatas, o primeiro `m` mostra o plano de `--dry-run` e o segundo executa. Veja [TUI](tui.md#migração).
- Na web, o item **Migração** fica logo abaixo do Painel, com a marca de pendente e a tecla `M`. A página mostra o que foi encontrado, o que muda, as linhas que vão para os `.local` e as duplicatas com um interruptor cada. **Migrar** abre o diálogo de operação com o plano, a confirmação, a senha do sudo quando o plano pede, o progresso e o resultado.
- A leitura das duas telas é `GET /api/v1/migration`, a mesma da tool `migration_status` do MCP. A execução passa só por `POST /api/v1/operations`, com o command `migrate` do catálogo.

Depois da migração, o item e a tecla `M` somem sem recarregar, o próximo passo do Painel e do Início muda e a execução aparece em Logs. Sem nada a migrar, `/migrate` diz `Nada a migrar`, o motivo e o caminho de volta ao Painel.

## O que o `migrate` faz

1. Copia o `~/.zshrc` e o `~/.tmux.conf` antigos para
   `~/.setupvibe/backups/`.
2. Move as linhas que você acrescentou para `~/.zshrc.local` e
   `~/.tmux.conf.local`, com um comentário datado e a origem de cada bloco. Os
   arquivos `.local` ficam com permissão 0600, porque podem guardar tokens.
3. Troca o arquivo convertido pelo bloco do SetupVibe 2 numa única troca de
   arquivo: o `~/.zshrc` nunca fica vazio, nem se a migração for interrompida.
4. Reescreve `~/.setupvibe/bin/ssh_copy_id` como atalho de `ssh copy-id`, com
   os mesmos `--host`, `--user`, `--pass`, `--key` e `--port`.
5. Monta a primeira seleção com os itens que já passam na checagem, marcados
   como `adopted`. Um item adotado não é removido sem `--force`.
6. Pergunta, uma vez por duplicidade, se pode remover. Sem terminal, remove só
   os ids passados em `--remove-legacy`.
7. Grava `migratedFromV1` no `config.json` com a data e a edição de origem.

Os segredos que aparecem nas linhas movidas são mascarados no plano, com
`TOKEN`, `KEY`, `SECRET` e `PASSWORD` trocados por `****`. Os arquivos guardam
o valor real.

## Rodar a migração

```bash
{{bin}} migrate --dry-run
{{bin}} migrate
{{bin}} migrate --json --dry-run
{{bin}} migrate --remove-legacy go,rbenv
{{bin}} migrate --remove-legacy all
```

A primeira linha mostra o plano. A segunda converte, grava os blocos e pergunta
cada duplicidade. A terceira gera o plano em JSON para anexar em um ticket. As
duas últimas rodam sem terminal, em um cloud-init, e removem só o que foi
indicado.

| Opção | Efeito |
| --- | --- |
| `--dry-run` | mostra os passos e as linhas que vão mudar, sem alterar nada |
| `--remove-legacy <itens>` | sem terminal, remove só `go`, `rbenv`, `npm-global`, `nodesource` ou `all` |
| `--json` | devolve o plano ou o resultado no envelope |

## Duplicidades

| Id | O que é | O que o `migrate` faz |
| --- | --- | --- |
| `legacy-go` | Go em `~/.local/go` | remove a pasta depois que o Go do mise está instalado |
| `legacy-rbenv` | rbenv em `~/.rbenv` | remove a pasta depois que o Ruby do mise está instalado |
| `legacy-npm-global` | pacotes globais em `~/.npm-global` | remove a pasta; os agentes passam a vir do mise |
| `legacy-nodesource` | repositório NodeSource em `/etc/apt/sources.list.d/` | remove a lista e a chave; o Node já instalado fica |
| `legacy-linuxbrew` | Linuxbrew em `/home/linuxbrew/.linuxbrew` | nunca remove; mostra o comando de desinstalação |

O `doctor` continua listando o que ficou. O `migrate` pode ser executado de
novo: um arquivo que já tem o bloco do SetupVibe 2 não é convertido outra vez.

## Sem rodar o `migrate`

O `auto`, o `shell apply` e o `doctor --fix` também convertem um `.zshrc` do
SetupVibe 1 antes de escrever o bloco novo, com backup e linhas movidas para o
arquivo `.local`. O `init` monta a primeira seleção a partir do que já passa na
checagem.

Rodar o `migrate` antes continua valendo a pena: ele trata o atalho
`ssh_copy_id` e as duplicidades, que a conversão automática não toca.

## Depois da migração

Abra um shell novo para carregar PATH, aliases e prompt, e confira o estado:

```bash
exec $SHELL -l
{{bin}} doctor
{{bin}} check
```

O guia de problemas está em [troubleshooting.md](troubleshooting.md). Os
comandos da edição estão em [cli.md](cli.md) e os códigos de saída em
[exit-codes.md](exit-codes.md).

## Exit codes

| Code | Quando |
| --- | --- |
| 0 | a migração terminou, com ou sem duplicidades mantidas |
| 2 | um id desconhecido foi passado em `--remove-legacy` |
| 10 | um passo falhou e os outros foram aplicados; o log traz o caminho |
| 11 | o sistema ou a arquitetura não tem suporte nesta edição |
| 13 | o `sudo` pede senha e não há terminal para digitá-la |
