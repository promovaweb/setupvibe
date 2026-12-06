# 0024 Instalação do mise estável na CI da v2

Status: done

## Goal

A instalação do mise falha de forma intermitente na CI da `v2`, e uma execução anterior perdeu o detalhe da falha no `hyperfine` porque o diagnóstico ficou só no contêiner descartado. A CI precisa conferir a integridade do mise sem depender de uma consulta que falha e mostrar o stderr quando um passo quebra.

## Behavior

O `init` confere o binário do mise 2026.11.6 contra os seis hashes oficiais embutidos, um por alvo. Quando o catálogo não traz o hash de uma versão, a conferência usa a lista de checksums da própria versão. O teste de instalação em contêiner imprime o stderr do passo que falha.

## Design

O trabalho está na branch `fix/v2-install-ci`, no [pull request #67](https://github.com/promovaweb/setupvibe/pull/67), em rascunho. Os hashes já estão na candidata das edições nativas (spec 0023) e são trazidos para a `v2`. `scripts/container-test.ts` passa a mostrar o diagnóstico de stderr. Os hashes ficam em `shared/install/mise-sha256.json`, com a versão no nome de cada entrada, e a lista de checksums e o digest são baixados com repetição (`fetchWithRetries`).

## Surface

Nenhuma mudança de superfície.

## Tasks

- [x] Seis hashes oficiais do mise 2026.11.6 na branch `v2` `#termfy-cli`
- [x] Conferência pela lista da versão quando o catálogo não tem o hash `#termfy-cli`
- [x] Stderr do passo que falha no teste de contêiner `#termfy-test`

## Tests

- [x] Testes de unidade dos seis alvos e da lista remota de outra versão
- [x] Matriz do GitHub Actions verde no pull request #67 em 2026-12-01
- [x] `bun run scripts/container-test.ts --system debian:13` depois do merge na `v2`: o passo `mise` passa com o hash embutido

## Notes

- 2026-12-01: pull request #67 aberto em rascunho, com TypeScript, compilação e suíte locais concluídas segundo a descrição.
- 2026-12-05: spec aberta de forma retroativa a partir do pull request, sem leitura do diff. Os itens ficam desmarcados até a conferência na branch.
- 2026-12-05: entregue em v2.0.0-dev.43, por merge de `fix/v2-install-ci` na `v2`. Os conflitos com a v2.0.0-dev.42 em `scripts/container-test.ts` e `shared/tests/init-security.test.ts` foram resolvidos por subagente Claude Opus 5.5, com revisão do orquestrador.
- 2026-12-05: os seis hashes embutidos foram conferidos contra a `SHASUMS256.txt` oficial da release v2026.11.6 do mise.
