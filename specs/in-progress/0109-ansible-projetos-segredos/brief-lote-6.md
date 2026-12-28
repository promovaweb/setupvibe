# Brief do lote 6 — spec 0109 (Ansible: manuais e item do inventário)

Você é um subagente. O orquestrador (terminal `t5zj`) revisa, valida e cuida
de Git, release e ClickUp. Você não faz `git add`, commit, push, tag nem
nada no ClickUp, e não edita a spec.

## Regras de trabalho

- Pasta de trabalho: `/home/luizeof/hub`, a raiz do Hub. Não troque o
  diretório da sessão. Rode os comandos do SetupVibe em subshell:
  `(cd setupvibe && <comando>)`.
- Rode um comando simples por vez, sem laços nem arrays do shell.
- Só Bun e Node. Nada de Python.
- `/tmp` é memória nesta máquina: use `TMPDIR=$HOME/.cache/tmp` nos
  comandos de teste.
- Nunca rode a suíte inteira. Rode só os arquivos do lote, juntos e em
  paralelo num comando só, para terminar logo:
  `(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 600 bun test --parallel=4 <arquivo> <arquivo> < /dev/null)`.
- O `bun run validate` fica com o orquestrador. Você pode rodar
  `(cd setupvibe && timeout 900 bun run typecheck < /dev/null)`.
- Nunca encerre processos por nome (`pkill`, `killall`). Se subir um
  processo, encerre só o PID que você criou.
- Nunca use `rm` com variável ou curinga (`rm $X/*`, `rm -rf "$DIR"`): a
  guarda da máquina barra e abre um diálogo que ninguém vai responder.
  Apague por caminho literal, um arquivo por comando. Se algum comando for
  barrado, não insista: siga por outro caminho e anote no relatório.
- Código, nomes, mensagens da CLI e comentários em inglês, no padrão dos
  arquivos vizinhos.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

- Nenhum teste da suíte usa rede, SSH, o Ansible instalado, o `service.db`
  real, o cofre real nem a pasta `~/.setupvibe` real: use um executor falso
  com saídas gravadas e pastas temporárias. Para gravar as saídas, você pode
  rodar o Ansible desta máquina (core 2.19) numa pasta em
  `$HOME/.cache/tmp/sv109-lab`, só contra `localhost` com
  `ansible_connection: local`. Nunca aponte para outra máquina.
- **Segredo**: o valor de um segredo e a chave de um ambiente nunca vão em
  argumento, em variável de ambiente, em registro, em mensagem de erro nem
  em corpo de operação. Todo teste que envolve segredo procura o valor em
  tudo que o command produziu e no que o executor falso recebeu.

## O pedido

Os lotes 1 a 5 entregaram os projetos, as máquinas e os segredos do Ansible na
CLI, na API, no MCP, na web e na TUI. Este lote escreve os manuais e garante
que o Ansible pode ser instalado em cada edição que tem o módulo. O dono do
pedido quer **facilitar o uso do Ansible**: escreva para quem nunca usou.

**O CI só fica verde quando este lote terminar**: a cobertura dos manuais
precisa sair com 100% em todas as edições e nos dois idiomas.

## Regras de texto

- Português do Brasil com `você`, frases diretas, no tom das páginas
  vizinhas; e a versão em inglês de cada página.
- Nada de travessão como pontuação, de abertura do tipo "Ao terminar este
  guia" nem de frase de efeito.
- Tudo sai do código e da ajuda real do binário (`--help` de cada command,
  `mcp --list --json`), nunca de memória.
- Nenhum segredo nem chave em exemplo: use a entrada escondida ou
  `--value-stdin`. Endereços de exemplo em `10.0.0.0/24`; provedor de VPS é
  sempre `staycloud`.

## O que documentar

Leia a spec inteira e os relatórios dos lotes 1 a 5 na mesma pasta.

- **Página nova** `setupvibe/docs/conceitos/ansible.md` e a versão em
  `docs/en/concepts/`, ligadas nos índices: o que são projeto, ambiente,
  inventário, grupo, variável, segredo e chave, cada um em uma ou duas frases;
  onde cada coisa fica gravada; o que vai para o Git (os segredos cifrados) e
  o que nunca vai (a chave); por que guardar uma cópia da chave; o que se
  perde sem ela.
- **Exemplo completo**, do começo ao fim: instalar o Ansible, criar um
  projeto, acrescentar uma máquina, testar a conexão, guardar o segredo do
  sudo, procurar e proteger uma senha aberta, copiar a chave para outra
  máquina com `key export` e `key import`, e trocar a chave.
- **Usar o próprio `ansible-playbook` com a chave guardada**: o
  `--vault-id <ambiente>@<programa>` com o programa `-client`. Confira o
  caminho e o nome real em `shared/ansible/keys.ts` e `run.ts`.
- **Os commands** de `ansible` nos manuais das seis edições (`remote`, `macos`,
  `wsl`, `omarchy`, `linux` e `server`), com todas as opções; as tools
  `ansible_projects` e `ansible_action`, com o motivo de o MCP não ver valor
  nem chave; as rotas da API, incluindo as próprias para valor e chave; o
  módulo da web; a aba da TUI com as teclas (relatório do lote 5) e o valor
  novo de `tui.initialTab`.
- **Problemas comuns**: chave errada, identidade trocada, acesso negado,
  máquina desligada, senha do sudo ausente, Python ausente.
- **O que ainda não existe**: executar playbook pelo SetupVibe (próxima
  parte), Galaxy e lint.
- As contagens de tools do MCP, por edição, conferidas no binário.

## Item do inventário

`linux/inventory.json` já tem o item `ansible`, que vale também para o macOS,
e `server/inventory.json` tem o seu. Confira pelo binário, em cada edição do
módulo, se `ansible` aparece no inventário. Acrescente a
`omarchy/inventory.json`, com a versão, o método e a verificação de
`linux/inventory.json` adaptados ao padrão dos itens mise do Omarchy, e siga
os testes do inventário. A edição `wsl` não tem inventário: confira que a dica
de instalação do módulo faz sentido nela e, se não fizer, corrija o texto em
`shared/ansible/` com um teste. Regenere o catálogo de itens dos manuais com o
script do projeto.

## Arquivos que você pode criar ou alterar

- as páginas de `setupvibe/docs/` e dos manuais das edições
  (`linux/docs/`, `server/docs/`, `omarchy/docs/` e os demais), `V2.md`,
  `ebook/` quando a cobertura pedir, e os arquivos gerados pelo catálogo
- `setupvibe/omarchy/inventory.json`
- a dica de instalação em `setupvibe/shared/ansible/`, só no caso acima
- testes existentes que quebrarem por contagem de itens ou de tools: ajuste o
  mínimo e liste cada um

Não toque em outro código, no `README.md` da raiz nem na spec. As capturas de
tela (`bun run screenshots`) ficam com o orquestrador.

## Verificações

```bash
(cd setupvibe && timeout 300 bun run docs:catalog --check < /dev/null)
(cd setupvibe && timeout 300 bun run docs:coverage < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 900 bun test --parallel=4 $(git ls-files 'shared/tests/*docs*.test.ts' 'shared/tests/*inventory*.test.ts' 'shared/tests/*omarchy*.test.ts' 'shared/tests/mcp-tools*.test.ts' 'shared/tests/ansible-*.test.ts') < /dev/null)
(cd setupvibe && npx markdownlint-cli2 "docs/**/*.md" "*/docs/**/*.md" V2.md)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Execute de verdade os commands do exemplo completo, com `SETUPVIBE_HOME` e o
projeto numa pasta em `$HOME/.cache/tmp/sv109-docs`, contra `localhost` com
`ansible_connection: local`, e corrija o texto pelo que o binário respondeu.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0109-ansible-projetos-segredos/relatorio-lote-6.md`
com: arquivos criados e alterados, cada comando rodado com o resultado, a
saída da cobertura por edição e idioma, testes ajustados, o que não foi
conferido e qualquer achado no código.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 6 da 0109 (Ansible nos manuais): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0109-ansible-projetos-segredos/relatorio-lote-6.md'
```
