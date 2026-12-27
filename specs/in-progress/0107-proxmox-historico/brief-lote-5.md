# Brief do lote 5 — spec 0107 (Proxmox: manuais do histórico de uso)

Você é um subagente. O orquestrador (terminal `t5zj`) revisa, valida e cuida
de Git, release e ClickUp. Você não faz `git add`, commit, push, tag nem
nada no ClickUp, e não edita a spec nem código.

## Regras de trabalho

- Pasta de trabalho: `/home/luizeof/hub`. Não troque o diretório da sessão.
  Rode os comandos em subshell: `(cd setupvibe && <comando>)`.
- Só Bun e Node. Nada de Python.
- `/tmp` é memória nesta máquina: use `TMPDIR=$HOME/.cache/tmp`.
- Nunca rode `bun test` sem arquivo nem sem `timeout 300 ... < /dev/null`.
- Nunca encerre processos por nome (`pkill`, `killall`).
- Siga a skill `setupvibe-docs`
  (`setupvibe/.agents/skills/setupvibe-docs/SKILL.md`) e
  `setupvibe/MARKDOWN.md`. Escreva em pt-BR nos arquivos em português e em
  inglês nos de `en/`, com frases diretas.
- Exemplos tirados do binário, com a pasta de dados isolada
  (`SETUPVIBE_HOME` numa pasta temporária): `bun run main.ts linux proxmox --help`,
  a ajuda de cada subcommand e `bun run main.ts linux mcp --list --json`.
  Não existe servidor Proxmox nesta máquina: as saídas de leitura dos
  exemplos vêm dos formatos dos testes `shared/tests/proxmox-*.test.ts`, com
  os mesmos nomes de exemplo (conexão `casa`, nós `pve1` e `pve2`, VM `100`
  `web`, contêiner `200` `db`).
- Nenhum segredo, nem de exemplo com cara de real. Use `PVE_TOKEN` como nome
  de variável e `root@pam!setupvibe` como identificador do token.
- Provedor de VPS em exemplo, quando aparecer, é `staycloud`.
- Rode um comando simples por vez, sem laços nem arrays do shell.
- Nos exemplos de shell, o identificador do token vai entre aspas simples
  (`'root@pam!setupvibe'`), porque o `!` é interpretado pelo bash.
- Nunca rode `rm` com variável ou curinga (`rm -f $D/*`): a guarda da máquina
  barra e a sessão trava. Apague por caminho literal, um arquivo por vez, ou
  sobrescreva o arquivo. Se um comando for recusado, troque de caminho e
  siga o lote, sem parar para pedir liberação.

## O que documentar (spec 0107, já implementado)

Leia `setupvibe/specs/in-progress/0107-proxmox-historico/spec.md` (com a
DEC-009) e os relatórios dos lotes 1 a 4 na mesma pasta. Em resumo:

- os cinco commands de `proxmox metrics` (`node`, `guest`, `storage`,
  `top` e `forecast`), nas edições `remote`, `omarchy`, `linux` e
  `server`, com todas as opções e os padrões de cada uma, tirados da ajuda
  real do binário (`--help` de cada command): `--timeframe`, `--cf`,
  `--metric`, `--points`, `--node`, `--by`, `--limit`, `--storage` e
  `--threshold`;
- o que é cada coisa, em uma frase: o histórico que o Proxmox guarda e por
  quanto tempo, os cinco períodos e o intervalo de cada um nas versões 8 e
  9 (tabela do relatório do lote 1), média e máximo, cada métrica com a
  unidade (o processador como fração de todos os núcleos; rede e disco
  como taxa por segundo), o resumo, a cobertura e a tendência;
- como ler a saída: o gráfico de barras em texto, a lacuna, e o que
  significa um trecho sem dado (nó desligado, guest parado, histórico que
  ainda não existe);
- os maiores consumidores: as quatro métricas, a ordem pela média ou pelo
  maior ponto, o filtro por nó, e os tetos de leitura com o aviso;
- a previsão: como é calculada (linha reta sobre o histórico, com peso por
  tempo), o limiar, os quatro estados (`filling`, `stable`, `shrinking`,
  `insufficient`), quando não há número, e a frase de que é estimativa;
- o que o Proxmox impõe (DEC-009): depois da atualização para a versão 9 a
  resposta pode misturar passos; o nó não tem leitura e escrita de disco;
  as métricas de pressão ficam fora;
- os privilégios e o caminho de cada leitura (tabela do relatório do lote
  1): `Sys.Audit` em `/nodes/<nó>`, `VM.Audit` em `/vms/<vmid>` e
  `Datastore.Audit` em `/storage/<armazenamento>`;
- só leitura: nenhum command tem `--yes` nem `--dry-run`, e nada disso
  entra no catálogo de operações;
- a API: as cinco leituras sob `metrics/`, com os parâmetros e o teto de
  500 pontos;
- o MCP: `proxmox_metrics` (100 tools do Proxmox), só leitura, com o
  resumo por padrão e os pontos só com `points`, até 120;
- a web: a aba Histórico da página do nó, o histórico no detalhe do guest
  e o uso com a previsão na seção de armazenamento;
- a TUI: a tecla nova (relatório do lote 4), o seletor de período e as
  partes da tela;
- o que fica de fora: servidores de métricas externos, alertas e
  notificações, histórico próprio do SetupVibe, exportar e comparar
  períodos;
- o que não foi conferido: nada rodou contra um Proxmox real.

Um exemplo completo do começo ao fim, nos manuais das quatro edições, em
português e inglês: ver o dia de um nó, achar a máquina que mais usou
processador na semana, abrir o histórico dela e ver quando o armazenamento
dos backups enche.

Confira as contagens de tools do MCP nos manuais, por edição, pelo binário
(`mcp --list --json`) ou pelos testes `mcp-tools` e `docs-mcp-reference`, e
escreva o número real.

## Arquivos que você pode alterar

- os arquivos `.md` citados acima e as páginas de `setupvibe/docs/`,
  `setupvibe/docs/en/`, `setupvibe/docs/user/` e dos manuais das quatro
  edições
- o relatório

Não toque em código de `shared/`, `web/`, `migrations/`, em `.css` nem na
spec. O `bun run screenshots` e o `screenshots-fresh` ficam com o
orquestrador. Se a cobertura pedir uma mudança de código, explique no
relatório e siga com o resto.

## Verificações

```bash
(cd setupvibe && timeout 300 bun run docs:catalog --check < /dev/null)
(cd setupvibe && timeout 300 bun run docs:coverage < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/docs-coverage.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/docs-cli-reference.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/docs-mcp-reference.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/remote-docs.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/service-docs-chapter.test.ts < /dev/null)
(cd setupvibe && npx markdownlint-cli2 "docs/**/*.md" 2>&1 | tail -5)
```

O `docs:coverage` precisa sair com 100% em todas as edições e idiomas. Rode
um teste por vez.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0107-proxmox-historico/relatorio-lote-5.md`
com: arquivos criados e alterados, cada comando rodado com o resultado, o
que não foi conferido e qualquer dúvida ou achado no código.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 5 da 0107 (Proxmox manuais do histórico): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0107-proxmox-historico/relatorio-lote-5.md'
```



