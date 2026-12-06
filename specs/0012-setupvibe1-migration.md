# 0012 Compatibilidade e migração a partir do SetupVibe 1

Status: done

## Goal

Quem já tem uma máquina preparada pelo SetupVibe 1 precisa passar para o 2 sem perder as linhas pessoais do `.zshrc` e do `.tmux.conf`, e sem ficar com duas cópias de cada ferramenta.

## Behavior

`system`, `doctor` e a Home detectam o SetupVibe 1 (zshrc, tmux.conf, bloco da Omarchy, `ssh_copy_id`, Portainer e estado do Windows). `migrate` converte os arquivos e leva as linhas pessoais para os arquivos `.local`, com modo 0600 porque podem conter tokens; os segredos aparecem mascarados no plano. Ele mantém `ssh_copy_id` como atalho de `ssh copy-id` e remove as duplicatas que a pessoa confirma (`--remove-legacy` sem terminal). `auto`, `install` e `shell apply` convertem os arquivos antigos antes de gravar os blocos novos.

O Portainer do SetupVibe 1 não conta como instalado: a conferência exige a imagem fixada e o projeto Compose do SetupVibe 2, e os dados antigos são copiados para a pasta nova enquanto ela está vazia.

Na branch `v2`, os scripts do SetupVibe 1 ficam em `legacy/`, cada um com o aviso sobre o SetupVibe 2. `install-server.sh` instala o binário já com a edição Server, para o endereço antigo do servidor no lançamento.

## Design

`shared/legacy/` guarda a detecção, os arquivos originais da 0.41.21 e o atalho `ssh_copy_id`; `shared/commands/migrate.ts` é o command, descrito em `shared/docs/migration.md`. O bloco novo entra no lugar do arquivo antigo por arquivo temporário e `rename`, para que uma parada no meio não deixe o shell vazio.

## Surface

- Adiciona o command `migrate`, nas edições Desktop, Server e Remote: `--remove-legacy <ids>`, `--dry-run`; `data` `{ v1, moved, removeLegacy, keptLegacy }`.

## Tasks

- [x] Detecção do SetupVibe 1 em `system`, `doctor` e na Home `#termfy-cli`
- [x] Command `migrate` com linhas pessoais nos arquivos `.local` e segredos mascarados `#termfy-cli`
- [x] Conversão dos arquivos antigos em `auto`, `install` e `shell apply` `#termfy-cli`
- [x] Scripts do SetupVibe 1 em `legacy/` e `install-server.sh` `#termfy-docs`
- [x] Portainer do SetupVibe 1 migrado para a stack nova `#termfy-cli`

## Tests

- [x] `bun test shared/tests/legacy.test.ts`: detecção do SetupVibe 1, migração das linhas e remoção de duplicatas
- [x] Contêiner Debian 13 sobre uma pegada do SetupVibe 1: `auto` converteu o `.zshrc` mantendo o alias pessoal, e `migrate --remove-legacy go` removeu `~/.local/go` (dev.15)
- [x] `migrate --dry-run` numa máquina real do SetupVibe 1: 26 linhas pessoais listadas e segredos mascarados (dev.15)

## Notes

- 2026-11-21: entregue em v2.0.0-dev.15, dev.17 e dev.27.
- 2026-12-05: ClickUp: [15 · Compatibilidade e migração a partir do SetupVibe 1](https://app.clickup.com/t/17tr6jh9hzv).
- 2026-11-21: a edição Omarchy não tem `migrate`; o bloco da Omarchy é trocado pelo `shell apply`.
- 2026-12-05: spec escrita de forma retroativa a partir do `CHANGELOG.md`, do código e das tarefas do ClickUp. Os testes de unidade foram conferidos com `bun run validate` nessa data (527 aprovados); os itens de contêiner, de macOS, de Windows e de CI foram marcados pelo registro de validação do `CHANGELOG.md`, sem nova execução.
