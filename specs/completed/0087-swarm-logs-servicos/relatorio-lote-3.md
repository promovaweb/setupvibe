# Relatório do lote 3 — Spec 0087 (manuais e capturas)

## Arquivos alterados

### Referências por edição (`remote`, `omarchy`, `linux`, `server`)

- `setupvibe/remote/docs/cli.md` e `setupvibe/remote/docs/en/cli.md`
- `setupvibe/omarchy/docs/cli.md` e `setupvibe/omarchy/docs/en/cli.md`
- `setupvibe/linux/docs/cli.md` e `setupvibe/linux/docs/en/cli.md`
- `setupvibe/server/docs/cli.md` e `setupvibe/server/docs/en/cli.md`
  - Adicionadas as seções completas (8 subseções + 5 exemplos distintos) de `docker logs`, `docker service`, `docker service scale`, `docker service restart` e `docker service remove`, com os exit codes específicos de cada edição (`ROOT` omitido na `server`).
- `setupvibe/remote/docs/mcp.md` e `setupvibe/remote/docs/en/mcp.md`
- `setupvibe/omarchy/docs/mcp.md` e `setupvibe/omarchy/docs/en/mcp.md`
- `setupvibe/linux/docs/mcp.md` e `setupvibe/linux/docs/en/mcp.md`
- `setupvibe/server/docs/mcp.md` e `setupvibe/server/docs/en/mcp.md`
  - Atualizada a seção de MCP por HTTP para listar todas as 17 tools de Docker (e a regra de que nenhuma tool de Docker aparece por HTTP com o acesso desligado).
  - Adicionadas as 17 seções completas (`Finalidade`, `Entrada`, `Saída`, `Efeitos e permissões`, `Recusas e limites`, `Exemplos` e equivalentes em inglês) para `docker_info`, `docker_containers`, `docker_services`, `docker_networks`, `docker_volumes`, `docker_images`, `docker_logs`, `docker_container_start`, `docker_container_stop`, `docker_container_restart`, `docker_container_remove`, `docker_service_scale`, `docker_service_restart`, `docker_service_remove`, `docker_image_remove`, `docker_volume_remove` e `docker_network_remove`.
- `setupvibe/remote/docs/tui.md` e `setupvibe/remote/docs/en/tui.md`
- `setupvibe/omarchy/docs/tui.md` e `setupvibe/omarchy/docs/en/tui.md`
- `setupvibe/linux/docs/tui.md` e `setupvibe/linux/docs/en/tui.md`
- `setupvibe/server/docs/tui.md` e `setupvibe/server/docs/en/tui.md`
  - Documentadas a tecla `l` para logs ao vivo (`p` pausa, `/` filtra, `Esc` volta) e as teclas `s`, `r` e `x` em serviços do Swarm, removendo o aviso antigo de que serviços do Swarm não tinham ações.

### Mapas, catálogo, conceitos, item Docker e manual do usuário

- `setupvibe/docs/comandos.md` e `setupvibe/docs/en/commands.md`
- `setupvibe/docs/comandos/README.md` e `setupvibe/docs/en/commands/README.md` (regenerados via `bun run docs:catalog`)
- `setupvibe/docs/conceitos/servico-web-e-mcp.md` e `setupvibe/docs/en/concepts/web-service-and-mcp.md`
- `setupvibe/docs/itens/devops/docker.md` e `setupvibe/docs/en/items/devops/docker.md`
- `setupvibe/docs/user/12-servico-web-api-e-mcp.md`

### Capturas de tela

- Imagens e manifestos regenerados em `setupvibe/docs/images/tui/` (e `en/`) via `bun run screenshots` (`390 screenshots, 362 rendered, 28 unchanged`).

## Comandos executados e resultados

1. `(cd setupvibe && timeout 300 bun run docs:catalog < /dev/null)`
   - Resultado: `docs:catalog: 0 created, 2 updated (114 items, 16 kits in pt-BR and en).`
2. `(cd setupvibe && timeout 1500 bun run screenshots < /dev/null)`
   - Resultado: `390 screenshots, 362 rendered, 28 unchanged (78.9s).`
3. `(cd setupvibe && timeout 300 bun run docs:catalog --check < /dev/null)`
   - Resultado: `docs:catalog: OK (114 items, 16 kits in pt-BR and en).`
4. `(cd setupvibe && timeout 300 bun run docs:coverage < /dev/null)`
   - Resultado: `Documentation coverage: 100% in every edition and language.` (0 pendências em todas as 7 edições e na linha `github`, em pt-BR e en).
5. `(cd setupvibe && timeout 300 bun test shared/tests/screenshots-fresh.test.ts < /dev/null)`
   - Resultado: `2 pass, 0 fail` (`docs/images/tui` e `docs/images/cli`).
6. `(cd setupvibe && timeout 300 bun test shared/tests/docs-coverage.test.ts shared/tests/docs-cli-reference.test.ts shared/tests/docs-reference.test.ts shared/tests/docs-mcp-reference.test.ts shared/tests/docs-github.test.ts shared/tests/remote-docs.test.ts < /dev/null)`
   - Resultado: `101 pass, 0 fail` (após ajustar 3 ocorrências de `swarm` em minúsculo em `remote/docs/mcp.md` e `remote/docs/en/mcp.md` apontadas por `remote-docs.test.ts`).
7. `markdownlint-cli2` nos 33 arquivos `.md` alterados
   - Resultado: `0 issues in 0 files`.

## Pendências

Nenhuma. Sem operações de Git nem ClickUp, conforme o brief.
