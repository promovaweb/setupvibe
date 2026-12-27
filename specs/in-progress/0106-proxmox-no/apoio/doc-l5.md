## O que documentar (spec 0106, já implementado)

Leia `setupvibe/specs/in-progress/0106-proxmox-no/spec.md` (com a
DEC-009) e os relatórios dos lotes 1 a 4 na mesma pasta. Em resumo:

- os vinte commands novos de `proxmox node` (`show`; `service list`,
  `start`, `stop`, `restart`, `reload`; `update list`, `refresh`,
  `changelog`, `plan`; `dns show`, `set`; `time show`, `set`;
  `certificate list`; `log`; `task list`, `show`; `power reboot`,
  `shutdown`), nas edições `remote`, `omarchy`, `linux` e `server`, com
  todas as opções e os padrões de cada uma, tirados da ajuda real do
  binário (`--help` de cada command): `--allow-essential`, `--server`,
  `--search`, `--timezone`, `--lines`, `--since`, `--service`, `--errors`,
  `--type`, `--user`, `--limit`, `--vmid`, `--confirm-name`,
  `--allow-quorum-loss`. O `proxmox node console` já está documentado;
- o que é cada coisa, em uma frase: os serviços do Proxmox que aparecem na
  lista e para que servem os essenciais (`pveproxy`, `pvedaemon`,
  `pve-cluster`, `corosync`, `sshd`), a assinatura e os repositórios
  (enterprise e no-subscription), o reinício pendente por kernel novo, o
  certificado do nó, o registro do sistema, a tarefa do Proxmox e o UPID,
  e o quórum;
- as proteções, com o motivo de cada uma: parar um serviço essencial é
  recusado sempre; reiniciar ou recarregar um essencial pede
  `--allow-essential`; a energia pede `--confirm-name <nó>` e mostra as
  máquinas ligadas e o que acontece com elas; a perda de quórum pede
  `--allow-quorum-loss`; quórum que não pôde ser lido recusa a energia; o
  guia de instalação nunca instala; os registros saem mascarados e com
  limite de linhas;
- o que o Proxmox impõe (DEC-009): a energia não devolve tarefa, então o
  command só diz que o pedido foi enviado; o `dns set` grava a lista
  inteira de servidores; `reload` vira reinício num serviço que não sabe
  recarregar e é recusado num serviço parado; `--errors` traz as tarefas
  com erro e as de estado desconhecido; o filtro por serviço dos registros
  é feito no SetupVibe; um kernel fixado de propósito aparece como
  reinício pendente;
- os privilégios e o caminho de cada um (tabela do relatório do lote 1):
  `Sys.Audit` para ler, `Sys.Syslog` para os registros, `Sys.Modify` para
  serviços, pacotes, notas de pacote, DNS e fuso, e `Sys.PowerMgmt` para a
  energia, em `/nodes/<nó>`;
- como instalar as atualizações: `update refresh`, `update list`,
  `update plan`, e o comando no console do nó (`proxmox node console`),
  com o aviso do repositório enterprise sem assinatura e como trocar;
- a API: as dez leituras sob `nodes/:node/` (com `updates?plan=true` para
  o guia e os parâmetros de `log` e de `tasks`), as nove operações com as
  opções em hífen, e o plano da energia por `dry_run`;
- o MCP: `proxmox_node` e `proxmox_node_action` (99 tools do Proxmox),
  com `dry_run` verdadeiro por padrão e `confirm: true`; age sobre serviço
  não essencial, atualiza a lista e muda DNS e fuso; não reinicia nem
  desliga nó, não mexe em serviço essencial e recusa os campos que pedem
  isso; os registros vêm como últimas linhas com filtro de tempo;
- a web: a página do nó (`/proxmox/:connection/node/:node`), as abas e as
  ações;
- a TUI: a tecla nova (relatório do lote 4), as partes e as ações da tela;
- o que fica de fora: instalar atualizações pelo SetupVibe, ACME e envio
  de certificado, registrar assinatura, mudar repositórios, arquivo de
  hosts, relatório do sistema, ligar pela rede e acertar a hora à mão;
- o que não foi conferido: nada rodou contra um Proxmox real.

Um exemplo completo do começo ao fim, nos manuais das quatro edições, em
português e inglês: ver o resumo do nó, achar a tarefa que falhou e ler o
registro dela, reiniciar um serviço com falha, atualizar a lista de
pacotes, ler o guia, instalar pelo console e reiniciar o nó com
`--confirm-name`.

Confira as contagens de tools do MCP nos manuais, por edição, pelo binário
(`mcp --list --json`) ou pelos testes `mcp-tools` e `docs-mcp-reference`, e
escreva o número real.

