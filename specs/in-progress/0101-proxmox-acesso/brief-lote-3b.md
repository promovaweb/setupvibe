# Brief do lote 3b da spec 0101: permissões efetivas na web

Regras gerais: as mesmas do `brief-lote-3.md` desta pasta (leia a parte de
regras do começo até "## O pedido", as "Regras de acabamento" e a "Regra de
execução"). Trabalhe a partir de `/home/luizeof/hub`, sem `cd` persistente.
Não faça git nem ClickUp. Não use Python. Nunca use `pkill` por nome nem
`rm` com variável ou curinga. Um comando por vez.

## O pedido

A leitura `GET /api/v1/proxmox/:connection/access/permissions` (parâmetros
`subject` e `path`) já existe na API e a TUI já a mostra (tecla `p` no
detalhe de usuário e de token, lote 4). Falta a web, pela regra de paridade.

1. No painel de detalhe de um usuário e de um token, em
   `web/src/modules/proxmox/AccessDetail.tsx` (ou num arquivo novo do
   módulo, se ficar grande), uma área "Permissões efetivas": um botão que
   carrega sob demanda, um campo opcional de caminho, e o resultado com os
   privilégios que valem por caminho, agrupados por área. Estados:
   carregando, vazio, erro com tentar de novo e permissão negada com a dica
   (`Sys.Audit` em `/access` para ver as de outra pessoa). Para grupo, não
   oferecer.
2. A chamada em `web/src/lib/api.ts`, o tipo em `web/src/lib/types.ts`, os
   textos em `access-messages.ts` (prefixo `pve.ac.`, pt e en), a resposta
   em `web/dev/preview.ts`, os dados em `mockup/data/proxmox.ts` e os
   hashes de `web/tests/redesign-routes.json`.
3. Pelo menos três casos novos em
   `web/tests/modules/proxmox-access.test.tsx`, marcados
   `// SPECSFY: AC-018` (leitura de usuário, de token, e vazio ou erro). Se
   a story de `AccessSection` precisar de uma variante, acrescente.
4. Em `shared/parity.ts`, só se o formato registrar a superfície web do
   command `proxmox access permissions` de outro jeito; senão não toque.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test web/tests/modules/proxmox-access.test.tsx < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 600 bun test web/tests < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 400 bun test shared/tests/web-build.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/parity.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Confira a área em 1440 e 390 px (capturas em `$HOME/.cache/tmp/sv101-l3b/`;
se subir um servidor, encerre só o PID dele).

## Relatório e aviso final

Escreva `setupvibe/specs/in-progress/0101-proxmox-acesso/relatorio-lote-3b.md`
com arquivos alterados, comandos e resultados, e dúvidas. Ao terminar ou
travar:

```bash
hc send t5zj 'Lote 3b da 0101 (permissões efetivas na web): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0101-proxmox-acesso/relatorio-lote-3b.md'
```
