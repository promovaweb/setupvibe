# Brief: lote de alinhamento dos testes da spec 0086

Você é um subagente do SetupVibe 2. O orquestrador está no terminal `t4gh`.
Trabalhe na pasta `/home/luizeof/hub/setupvibe`, a partir da raiz do Hub,
sempre em subshell: `(cd setupvibe && <comando>)`. Não deixe `cd` persistente.

## Contexto

A spec 0086 (`specs/in-progress/0086-itens-novos-astro-sites/spec.md`) já
foi implementada nos arquivos locais, ainda sem commit. O comportamento novo
está certo e não deve ser desfeito:

- 16 kits: o `astro-sites` entra logo depois do `javascript`;
- o `laravel-php` ganha o item `carbon` no fim, e passa de 6 para 7 itens;
- o PHP ganha `--with-pgsql` em `PHP_EXTRA_CONFIGURE_OPTIONS` no Linux e no
  WSL e um passo novo, `php:extensions`, depois de `php:ini` (também no
  rebuild);
- quinze itens novos no catálogo, com fichas e páginas de documentação.

O `bun run validate` tem 26 testes falhando porque eles ainda descrevem o
catálogo anterior. Leia antes: `AGENTS.md`, `V2.md`, a spec 0086 e a spec
0085 (`specs/in-progress/0085-kits-laravel-essencial/spec.md`).

## Tarefa

1. Rode `(cd setupvibe && bun test 2>&1 | grep '^(fail)')` e leia cada falha.
2. Atualize as expectativas dos testes para o catálogo novo, sem afrouxar a
   verificação: listas exatas continuam exatas, com os valores novos.
3. Regenere os quadros de referência da TUI e as imagens de `docs/images/`
   com `bun run screenshots` (e os scripts que ele chama), para que os testes
   de quadros e de imagens passem.
4. Rode `bun run docs:catalog` e `bun run docs:coverage` e complete a
   documentação (manuais, referências, guia e glossário, em pt-BR e en) até
   100% para os kits e os itens novos.
5. Se uma falha mostrar um defeito real no código da 0086 (e não só uma
   expectativa velha), corrija o código e registre o motivo no relatório.

## Arquivos que você pode alterar

- testes em `shared/tests/`, `web/src/**/*.test.*` e demais `*.test.ts`;
- quadros e manifestos de referência gerados pelos scripts de captura;
- `docs/` e `docs/en/` (manuais, itens, kits, guia, glossário, imagens);
- `shared/bundles.json`, `shared/install/methods.ts` e o catálogo de itens,
  só quando o passo 5 exigir.

Não altere `package.json`, `CHANGELOG.md`, versões, specs nem arquivos fora
de `setupvibe/`.

## Regras

- Não faça `git add`, commit, push, tag nem release. Não mexa no ClickUp.
- Textos em pt-BR seguem a norma culta, sem travessão como pontuação.
- Não rode a suíte inteira a cada ajuste: use `bun test <arquivo>` e só no
  fim rode `(cd setupvibe && bun run validate)`.

## Verificação final

- `(cd setupvibe && bun run validate)` sai com 0.
- `(cd setupvibe && bun run docs:coverage)` mostra 100%.
- `(cd setupvibe && ./dist/setupvibe linux bundle install astro-sites --dry-run)`
  ou o comando equivalente de `V2.md` sai com 0 e lista os cinco itens.

## Relatório e aviso

Grave o relatório em
`specs/in-progress/0086-itens-novos-astro-sites/relatorio-lote-testes.md`,
com arquivos alterados, defeitos reais encontrados e a saída final do
validate. Ao terminar, avise o orquestrador:

```bash
hc send t4gh 'Lote testes 0086 pronto: <resumo em uma linha>'
```
