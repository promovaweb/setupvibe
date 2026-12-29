# Docker Swarm

O Docker Swarm junta várias máquinas com Docker num cluster só. Você descreve
um serviço, diz quantas cópias ele tem, e o Swarm escolhe onde cada cópia roda.
Se uma máquina cai, o Swarm sobe a cópia em outra.

O SetupVibe mostra e cuida do Swarm nas edições `remote`, `omarchy`, `linux` e
`server`, pelo CLI, pela TUI, pela interface web, pela API e pelo MCP. Todas
essas superfícies chamam os mesmos commands. As edições `macos`, `windows` e
`wsl` não têm o grupo `docker`.

Esta página explica os termos e os cuidados. A referência de cada command está
no manual `cli.md` da edição, e a lista geral está em
[Comandos](../comandos.md).

## Antes de começar

O SetupVibe lê e muda o Swarm pelo socket do Docker. Ele precisa de duas
coisas:

- o acesso ao Docker ligado nas configurações do serviço
  (`setupvibe server service settings --docker on`);
- o usuário que roda o command no grupo `docker`, ou root.

Sem o acesso ligado, os commands saem com `PERMISSION` (7). Com o Docker fora
do ar, saem com `NETWORK_OR_API` (5).

## Manager e worker

Cada máquina do Swarm é um **nó**. Um nó tem um papel:

| Papel | O que faz |
| --- | --- |
| `manager` | guarda o estado do cluster, decide onde as tarefas rodam e aceita os commands de gestão |
| `worker` | só roda as tarefas que um manager manda |

Um manager também roda tarefas, a menos que você o esvazie. Entre os managers,
um é o **líder**. Os outros acompanham o líder e assumem se ele cair.

Só um manager lê e muda nós, segredos e configs. Numa máquina worker, as
listas de nós, segredos e configs saem vazias com `available: false` e os
endereços dos managers, para você saber onde rodar o command.

```bash
setupvibe server docker nodes
setupvibe server docker node show web-2
```

## Maioria e número ímpar de managers

Os managers só decidem quando a **maioria** deles responde. Essa maioria se
chama quórum.

| Managers | Maioria | Quantos podem cair |
| --- | --- | --- |
| 1 | 1 | nenhum |
| 3 | 2 | 1 |
| 4 | 3 | 1 |
| 5 | 3 | 2 |

Quatro managers aguentam a falta de um, como três. O quarto só aumenta o
trabalho. Por isso, mantenha um número ímpar de managers: 1, 3 ou 5. O plano de
`docker node promote` e de `docker node demote` avisa quando a conta fica par
ou quando o Swarm perde a maioria.

Sem maioria, os serviços que já rodam continuam, mas nada novo é decidido: não
dá para criar serviço, mudar réplica, promover nem rebaixar. O SetupVibe recusa
rebaixar o último manager.

```bash
setupvibe server docker node promote web-2 --dry-run
setupvibe server docker node demote web-2 --confirm-name web-2
```

## Disponibilidade e esvaziar um nó antes de desligar

A disponibilidade diz se o nó recebe tarefas:

| Disponibilidade | O que acontece |
| --- | --- |
| `active` | recebe tarefas novas e roda as que tem |
| `pause` | não recebe tarefas novas e mantém as que tem |
| `drain` | não recebe tarefas e manda as que tem para outros nós |

Antes de desligar uma máquina para manutenção, esvazie o nó. O Swarm move as
tarefas para outros nós e os serviços não param. Depois da manutenção, volte o
nó para `active`.

```bash
setupvibe server docker node availability web-2 drain --dry-run
setupvibe server docker node availability web-2 drain --confirm-name web-2
setupvibe server docker node availability web-2 active --yes
```

Esvaziar pede o hostname digitado em `--confirm-name`, porque tira as tarefas
do nó. Com um único nó ativo, o plano avisa que os serviços ficarão sem lugar
para rodar. Ao voltar para `active`, o Swarm não devolve as tarefas sozinho:
elas mudam de lugar na próxima atualização do serviço.

## Etiquetas

Uma etiqueta é um par `chave=valor` gravado num nó, como `zone=sp` ou
`disk=ssd`. Um serviço usa a etiqueta numa regra de colocação, como
`node.labels.zone == sp`, para rodar só nos nós certos.

```bash
setupvibe server docker node label add web-2 zone=sp --yes
setupvibe server docker node label remove web-2 zone --yes
```

O prefixo `com.docker.` é do próprio Docker e é recusado.

## Rede overlay

Uma rede `overlay` liga containers de máquinas diferentes como se estivessem
na mesma rede. É a rede padrão dos serviços do Swarm. Uma rede `bridge` fica
numa máquina só.

```bash
setupvibe server docker network create app --driver overlay --attachable --yes
setupvibe server docker network show app
```

`--attachable` deixa um container avulso, fora de um serviço, entrar na rede.
A rede `overlay` precisa das portas 7946 (TCP e UDP) e 4789 (UDP) abertas entre
as máquinas.

## Segredo e config

O Swarm entrega arquivos aos serviços de duas formas:

| | Segredo | Config |
| --- | --- | --- |
| Para quê | senha, chave, token | arquivo de configuração |
| Criptografia | cifrado no Swarm | sem criptografia |
| Ler o valor depois | nunca | sim, com `docker config show` |
| Tamanho | de 1 byte a 500 KiB | de 1 byte a 500 KiB |

O valor de um segredo **nunca volta**: nem no CLI, nem na TUI, nem na web, nem
na API, nem no MCP. O SetupVibe também não guarda o valor em registro nenhum.
Uma config não tem criptografia: não guarde nela senha nem chave.

```bash
setupvibe server docker secret create db_password --file ./senha.txt --yes
setupvibe server docker config create nginx_conf --file ./nginx.conf --yes
setupvibe server docker config show nginx_conf --no-content
```

Um arquivo binário, como um certificado em DER, vira segredo pela linha de
comando, com `--file`. A interface web aceita só texto digitado. A quebra de
linha no fim do arquivo faz parte do valor, e o plano avisa.

### Trocar um segredo em uso

Um segredo não muda depois de criado, e um segredo em uso não pode ser
removido. Para trocar uma senha:

1. crie outro segredo com nome novo, como `db_password_v2`;
2. atualize o serviço para usar o segredo novo, no arquivo da stack ou com
   `docker service update --secret-rm db_password --secret-add db_password_v2`;
3. confira em `docker secret show db_password` que nenhum serviço usa mais o
   antigo;
4. remova o antigo.

```bash
setupvibe server docker secret create db_password_v2 --file - --yes
setupvibe server docker secret show db_password
setupvibe server docker secret remove db_password --yes
```

A troca de uma config segue os mesmos passos.

## Pôr uma máquina nova no cluster

Uma máquina entra no Swarm com um token. Há um token para `worker` e outro
para `manager`. O token é uma senha do cluster: quem tem o token de manager
pode virar manager.

1. Confira as portas. A máquina nova precisa alcançar a porta TCP 2377 do
   manager, e todas as máquinas precisam das portas 7946 (TCP e UDP) e 4789
   (UDP) entre si.
2. No manager, veja os passos sem o token:

   ```bash
   setupvibe server docker swarm join worker
   ```

3. Ainda no terminal do manager, mostre o comando com o token:

   ```bash
   setupvibe server docker swarm join worker --reveal
   ```

4. Rode o comando impresso, `docker swarm join --token` com o token e o
   endereço, na máquina nova.
5. Volte ao manager e confira o nó novo em `docker nodes`.

O token só aparece no terminal, com `--reveal`. Ele não sai com `--json`, nem
na TUI, nem na web, nem na API, nem no MCP. Copie o comando direto para a
máquina nova e não o cole em chat, chamado ou arquivo. Se o token pode ter
vazado, troque-o: as máquinas que já entraram continuam no cluster.

```bash
setupvibe server docker swarm rotate worker --yes
```

Para tirar uma máquina do cluster, rode `docker swarm leave` nela ou desligue,
espere o nó ficar `down` e remova-o num manager. Um manager precisa ser
rebaixado antes.

```bash
setupvibe server docker node remove web-3 --confirm-name web-3
```

## Histórico de logs

O Docker guarda pouco log e gira o arquivo. Para investigar uma falha de
ontem, ligue o histórico local da fonte. O serviço do SetupVibe coleta as
linhas a cada ciclo e as guarda nesta máquina.

| Assunto | Como funciona |
| --- | --- |
| O que é guardado | as linhas de log de um container ou de um serviço do Swarm, com horário, saída (`stdout`, `stderr` ou `tty`) e, no serviço, a tarefa e o nó |
| Onde | em `~/.setupvibe/docker-logs/`, um arquivo por fonte e por dia, com pastas 0700 e arquivos 0600; o índice fica em `~/.setupvibe/service.db` |
| Quando começa | quando você liga a fonte; logs anteriores não entram |
| Retenção | de 1 a 90 dias por fonte, 7 por padrão |
| Teto global | `service.docker_logs_max_mb`, 500 MB por padrão, somando todas as fontes; passou dele, os dias mais antigos saem primeiro |
| Dia | o nome do arquivo e o filtro `--day` são em UTC; no Brasil, a noite de um dia cai no arquivo do dia seguinte |

```bash
setupvibe server docker logs history enable service app_web --retention-days 14 --yes
setupvibe server docker logs history read service app_web --day 2026-12-28 --stream stderr
setupvibe server config set service.docker_logs_max_mb 1000
```

Os logs podem ter senhas, tokens e dados pessoais. Ligue só o que você precisa
guardar e trate um arquivo exportado com o mesmo cuidado.

Uma **lacuna** é um período em que a Engine já tinha descartado linhas antes de
a coleta voltar: o serviço ficou parado, ou o Docker girou o arquivo de log. O
SetupVibe registra o período da lacuna e não inventa as linhas.

**Desligar** para a coleta e preserva os arquivos até a retenção vencer.
**Apagar** remove os arquivos e os dados da fonte de vez e pede o nome da fonte
em `--confirm-name`. Pelo MCP, um agente lista, lê e liga; desligar e apagar
ficam com uma pessoa.

```bash
setupvibe server docker logs history disable service app_web --yes
setupvibe server docker logs history clear service app_web --confirm-name app_web
```

## Onde cada parte aparece

| Superfície | Swarm | Histórico de logs |
| --- | --- | --- |
| CLI | `docker nodes`, `docker node`, `docker swarm`, `docker secrets`, `docker secret`, `docker configs`, `docker config`, `docker network create` e `docker volume create` | `docker logs history` |
| TUI | coleções Nós, Segredos e Configs no módulo Docker | tecla `H` no módulo Docker |
| Web | `/docker/nodes`, `/docker/swarm/join`, `/docker/secrets` e `/docker/configs` | `/docker/logs/history` |
| MCP | `docker_swarm` e `docker_swarm_action` | `docker_log_history_sources`, `docker_log_history_read` e `docker_log_history_enable` |

O MCP lê o Swarm e faz só as mudanças que dá para desfazer: volta um nó para
`active`, põe e tira etiquetas e cria redes, volumes e configs. Esvaziar,
pausar, promover, rebaixar e remover nós, trocar o token e criar ou remover
segredos ficam com uma pessoa. A API e as telas da web estão em
[Serviço, web, API e MCP por HTTP](../user/12-servico-web-api-e-mcp.md).

Voltar para os [conceitos](README.md).
