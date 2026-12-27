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

