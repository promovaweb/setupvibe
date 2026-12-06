# 0024 Instalação do mise estável na CI da v2

Status: in_progress

## Goal

A instalação do mise falha de forma intermitente na CI da `v2`, e uma execução anterior perdeu o detalhe da falha no `hyperfine` porque o diagnóstico ficou só no contêiner descartado. A CI precisa conferir a integridade do mise sem depender de uma consulta que falha e mostrar o stderr quando um passo quebra.

## Behavior

O `init` confere o binário do mise 2026.11.6 contra os seis hashes oficiais embutidos, um por alvo. Quando o catálogo não traz o hash de uma versão, a conferência usa a lista de checksums da própria versão. O teste de instalação em contêiner imprime o stderr do passo que falha.

## Design

O trabalho está na branch `fix/v2-install-ci`, no [pull request #67](https://github.com/promovaweb/setupvibe/pull/67), em rascunho. Os hashes já estão na candidata das edições nativas (spec 0023) e são trazidos para a `v2`. `scripts/container-test.ts` passa a mostrar o diagnóstico de stderr.

## Surface

Nenhuma mudança de superfície.

## Tasks

- [ ] Seis hashes oficiais do mise 2026.11.6 na branch `v2` `#termfy-cli`
- [ ] Conferência pela lista da versão quando o catálogo não tem o hash `#termfy-cli`
- [ ] Stderr do passo que falha no teste de contêiner `#termfy-test`

## Tests

- [ ] Testes de unidade dos seis alvos e da lista remota de outra versão
- [ ] Matriz do GitHub Actions verde no pull request #67

## Notes

- 2026-12-01: pull request #67 aberto em rascunho, com TypeScript, compilação e suíte locais concluídas segundo a descrição.
- 2026-12-05: spec aberta de forma retroativa a partir do pull request, sem leitura do diff. Os itens ficam desmarcados até a conferência na branch.
