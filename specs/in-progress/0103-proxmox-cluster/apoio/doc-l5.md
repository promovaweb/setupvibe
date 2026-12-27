## O que documentar (spec 0103, já implementado)

Leia `setupvibe/specs/in-progress/0103-proxmox-cluster/spec.md` (com a
DEC-008) e os relatórios dos lotes 1 a 4 na mesma pasta. Em resumo:

- os 20 commands de `proxmox cluster` (`status`, `options show|set`,
  `create`, `join-info`, `join`, `node remove`) e de `proxmox ha` (`status`,
  `resource list|show|add|set|remove|migrate|relocate`,
  `group list|show|create|set|remove`), nas edições `remote`, `omarchy`,
  `linux` e `server`, com todas as opções e os padrões de cada uma (o valor
  vazio que tira uma opção, `--confirm-name`, `--confirm-node`, `--link0`,
  `--link1`, `--no-restricted`, `--no-nofailback`);
- o que é cada coisa, em uma frase: cluster, quórum e votos, enlace do
  corosync, opções do datacenter, alta disponibilidade, recurso (estado
  pedido e estado atual), grupo (nós, prioridade, restrito, não volta),
  migrar e realocar;
- os limites que o Proxmox impõe (DEC-008): criar cluster, entrar e remover
  nó só aceitam `root@pam` em pessoa, nunca token. Por isso `cluster join`
  nunca envia: mostra o plano, os avisos e o `pvecm add`, e nenhuma
  superfície pede a senha do outro nó; `cluster create` e `cluster node
  remove` executam só pela conexão local, com `--yes` e o nome digitado, e
  por token recusam com o comando do `pvecm`. O MCP não faz nenhuma das
  três;
- as proteções de `node remove` (só nó desligado, nunca o da conexão, nunca
  se tira o quórum) e o aviso de que o nó removido não volta à mesma rede;
- os grupos saíram no Proxmox VE 9 (viraram regras): a leitura diz isso e
  os commands de grupo recusam;
- o que fica fora: regras de afinidade, QDevice, replicação, Ceph, tirar um
  nó do cluster para voltar a ser sozinho;
- as rotas de leitura e as operações novas na API, as duas tools novas do
  MCP (de 91 para 93: `proxmox_cluster` e `proxmox_cluster_action`), a
  seção Cluster da web e a tela do cluster na TUI, com as teclas definidas
  pelo lote 4 (leia no relatório do lote 4 e em `shared/parity.ts`).

## Lista de pendências

Rode `(cd setupvibe && timeout 300 bun run docs:coverage --json < /dev/null)`
e zere todas as faltas. Elas ficam nos manuais `cli.md`, `mcp.md` e `tui.md`
de cada edição (`remote`, `omarchy`, `linux`, `server`, pt-BR e `en/`), no
mapa de comandos (`docs/comandos.md`, `docs/en/commands.md`,
`docs/comandos/README.md` e `docs/en/commands/README.md`) e onde mais o
relatório apontar. Se o `docs:catalog` gerar algum desses blocos, rode o
gerador do repositório em vez de editar o bloco à mão. Os testes
`shared/tests/docs-cli-reference.test.ts` e
`shared/tests/docs-mcp-reference.test.ts` precisam passar.

Atualize também, em pt-BR e en:

- a página de conceito `docs/conceitos/proxmox.md` e
  `docs/en/concepts/proxmox.md`: o cluster e a alta disponibilidade, os
  limites da DEC-008, os privilégios do token para cada operação (pela
  tabela do relatório do lote 1, com o caminho de cada um: `Sys.Audit` em
  `/` para ler, `Sys.Modify` em `/` para as opções, `Sys.Console` em `/`
  para a alta disponibilidade) e o que continua para as próximas versões.
  Confira cada privilégio nos fontes públicos do Proxmox e registre no
  relatório o que divergir;
- dois passos a passo curtos: montar um cluster de dois servidores (criar
  no primeiro pela conexão local ou com o `pvecm create`, ler os dados de
  entrada, pedir o plano de entrada na conexão do segundo e rodar o
  `pvecm add` nele, conferir com `cluster status`); e pôr uma máquina na
  alta disponibilidade (criar o grupo, `ha resource add`, conferir com
  `ha status`, migrar);
- o guia do usuário em `docs/user/`, onde ele trata das telas da web e da
  TUI, da API e do MCP, com as contagens de tools atualizadas;
- a seção de problemas: criar cluster ou remover nó recusado por token,
  entrar num cluster sempre pelo `pvecm add`, cluster sem quórum (o que
  para e por que as mudanças são recusadas), nó online ou da conexão não
  pode ser removido, remoção que tiraria o quórum, grupos que o servidor
  não tem mais, recurso em erro, estado `stopped` desliga a máquina,
  realocar desliga e liga, grupo em uso, destino fora do grupo restrito,
  opções incompletas sem `Sys.Audit`, mudança recusada pelo MCP e a
  permissão que falta em cada operação.

Antes de escrever uma dica de permissão, confira no código
(`shared/tui/i18n.ts`, `web/src/modules/proxmox/cluster-messages.ts` e as
mensagens dos commands) o que as telas dizem. Se uma dica das telas estiver
errada ou incompleta, descreva no relatório com arquivo e linha: o
orquestrador corrige. Rode também a ajuda (`--help`) de dois ou três
commands novos e confira se os exemplos são commands válidos. Confira
também, pela leitura de `shared/tui/proxmox.ts`, que a tecla do cluster não
tirou nenhuma tecla antiga da aba, e relate se tirou.

Nos exemplos, use endereços de rede privada (como `10.10.0.11`) e nomes
como `lab`, `pve1` e `principal`. Na edição Remote um teste limita cada
manual a um número de linhas: junte linhas afins sem tirar informação, como
o lote 5 das specs 0091 a 0102 fez. Uma opção de valor vazio vai como
`--opcao=`, porque o leitor de exemplos do teste descarta aspas vazias.

Regra de execução: um comando por vez, de verdade: sem grupos em segundo
plano, sem laços, sem comandos encadeados com `;` ou `&&` e sem várias
chamadas de ferramenta na mesma resposta. O orquestrador não aprova pedido
de permissão, e um comando assim trava o lote.

