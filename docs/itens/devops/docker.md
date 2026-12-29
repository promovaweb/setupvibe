# Docker

<!-- setupvibe:catalog:start -->

**Docker**: Docker Engine com Buildx e Compose; Docker Desktop no macOS.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `stable` | `repository` | padrão | `essencial`, `remoto` |
| `macos` | `stable` | `repository` | padrão | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | padrão | `essencial`, `remoto` |
| `linux` | `stable` | `repository` | padrão | `essencial`, `remoto` |
| `server` | `stable` | `repository` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `docker-ce`, `docker-ce-cli`, `containerd.io`, `docker-buildx-plugin`, `docker-compose-plugin` · repo `docker` | - | sim |
| `debian` | `native` | `docker-ce`, `docker-ce-cli`, `containerd.io`, `docker-buildx-plugin`, `docker-compose-plugin` · repo `docker` | - | sim |
| `mint` | `native` | `docker-ce`, `docker-ce-cli`, `containerd.io`, `docker-buildx-plugin`, `docker-compose-plugin` · repo `docker` | - | sim |
| `zorin` | `native` | `docker-ce`, `docker-ce-cli`, `containerd.io`, `docker-buildx-plugin`, `docker-compose-plugin` · repo `docker` | - | sim |
| `arch` | `native` | `docker`, `docker-compose`, `docker-buildx` · systemd: `docker.service` | - | sim |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `preinstalled` | Docker ships on the developer images (Bluefin DX, Aurora DX, Bazzite DX); on the others, run ujust devmode and reboot. | - | - |
| `macos` | `brew` | cask `docker-desktop` | - | não |
| `wsl` | `native` | `docker-ce`, `docker-ce-cli`, `containerd.io`, `docker-buildx-plugin`, `docker-compose-plugin` · repo `docker` | - | sim |

- **Dependências:** Nenhuma.
- **Verificação:** `docker --version && { [ "$(uname -s)" = Darwin ] \|\| systemctl is-active --quiet docker; }`
- **Kits:** [Docker e DevOps](../../kits/devops.md)
- **Links oficiais:** [Site oficial](https://www.docker.com/), [Documentação oficial](https://docs.docker.com/)

<!-- setupvibe:catalog:end -->

## O que é

O Docker empacota aplicações e dependências em containers isolados. No Linux ele roda o Docker Engine com os plugins Buildx e Compose; no macOS entrega o Docker Desktop. Ele está no perfil `essencial` de todas as edições com suporte a Docker (`linux`, `remote`, `macos`, `omarchy`, `server` e WSL via `remote`), sempre com Docker Swarm e a rede `network_swarm_public` prontos para desenvolvimento e para o [Portainer](./portainer.md). No Windows, o Docker roda dentro do WSL e o item fica de fora sem erro.

## Como o SetupVibe instala

- **Ubuntu, Debian, Mint, Zorin e WSL (`linux`, `remote`, `server`):** adiciona o repositório APT oficial `docker` com chave verificada por fingerprint em `/etc/apt/keyrings/setupvibe-docker.gpg`, remove pacotes conflitantes da distro (`docker.io`, `podman-docker`, `containerd`, `runc` e outros, de forma opcional) e instala `docker-ce`, `docker-ce-cli`, `containerd.io`, `docker-buildx-plugin` e `docker-compose-plugin` com sudo.
- **Arch Linux (`linux`, `remote`, `server`):** instala `docker`, `docker-compose` e `docker-buildx` via `pacman` com sudo e habilita `docker.service`.
- **Omarchy e Bluefin:** marcado como `preinstalled`. Na Omarchy o Docker já vem pronto; nas imagens Universal Blue, vem nas variantes DX (nas demais, rode `ujust devmode` e reinicie).
- **macOS (`macos`):** instala o cask `docker-desktop` via Homebrew, sem sudo.
- **Passos extras e Swarm em todas as edições com Docker:** no Linux com instalação nativa, o SetupVibe adiciona seu usuário ao grupo `docker` (`sudo usermod --append --groups docker <usuário>`), habilita `docker.service` com `systemctl enable --now docker` e grava as opções do daemon em `/etc/docker/daemon.json`. Em todas as edições com Docker (`linux`, `remote`, `macos`, `omarchy`, `server` e WSL via `remote`), o `auto` inicializa o Docker Swarm (`swarm-init`, usando o IP da rota padrão quando `--advertise-addr` não é informado e pulando quando o nó já está `active` ou com `--join` na Server) e cria a rede overlay `network_swarm_public` (`swarm-network`). Na Omarchy, o passo confirma que `docker.service` está ativo antes do `swarm-init`. No macOS, o passo aguarda o Docker Desktop responder (sem `sudo`) e roda `docker swarm init` sem `--advertise-addr`, porque o Docker Desktop roda o motor numa VM e o IP do Mac não pertence a ela. O [Portainer](./portainer.md) depende do Swarm ativo e da rede `network_swarm_public` e sobe sempre depois dessas etapas.
- **Versão, verificação e idempotência:** usa a política `repository` (`stable`), ou `system` na Omarchy. O `verify` confere `docker --version` e, fora do macOS, `systemctl is-active --quiet docker`. Numa segunda execução, o repositório APT já existente é reaproveitado, o `daemon.json` é mesclado sem sobrescrever chaves suas e o item é pulado se passar na verificação (use `--force` para reinstalar).

```bash
setupvibe linux install docker --dry-run
```

## Onde ficam os arquivos

- **Binários no Linux:** `/usr/bin/docker`, `/usr/bin/dockerd` e plugins CLI em `/usr/libexec/docker/cli-plugins/`.
- **Socket e daemon:** `/var/run/docker.sock` e configuração do daemon em `/etc/docker/daemon.json`.
- **Dados e imagens no Linux:** `/var/lib/docker/`.
- **Configuração do usuário:** `~/.docker/config.json`.
- **macOS:** `/Applications/Docker.app`, instalado via Homebrew cask.

## Guia prático

Confira a versão e o status do daemon:

```bash
docker --version && systemctl is-active docker
```

Teste a execução de um container mínimo:

```bash
docker run --rm hello-world
```

Liste containers ativos e veja consumo de recursos:

```bash
docker ps
docker stats --no-stream
```

Confira o estado do Swarm e suba uma stack declarativa com `stack.yml`:

```bash
docker info --format '{{.Swarm.LocalNodeState}}'
docker stack deploy -c stack.yml minha-stack
docker stack services minha-stack
```

Inspecione o daemon e o espaço usado por imagens, volumes e cache:

```bash
docker info
docker system df
```

Limpe containers parados, redes sem uso e cache órfão:

```bash
docker system prune
```

## Configuração

Em sistemas Linux com instalação nativa, o SetupVibe mescla (sem substituir o arquivo inteiro) `/etc/docker/daemon.json` com rotação de logs (`log-driver: "json-file"`, `max-size: "10m"`, `max-file: "3"`). O SetupVibe não grava `"live-restore": true` porque o modo Docker Swarm recusa `live-restore`. Em variantes remotas expostas da edição `linux`, define `"ip": "127.0.0.1"` quando a chave ainda não existe, evitando publicação acidental de portas em todas as interfaces.

Os commands `setupvibe <edição> docker ...` (em `remote`, `server`, `linux` e `omarchy`) lêem `/var/run/docker.sock` (ou `DOCKER_HOST` quando começa com `unix://`). Quando o serviço web está configurado, a permissão `docker.enabled` da conta controla o acesso a esses commands.

## Logs e serviços do Swarm pelo SetupVibe

Nas edições `remote`, `server`, `linux` e `omarchy`, você acompanha logs e opera serviços do Swarm sem abrir o CLI `docker` diretamente:

- **Logs ao vivo:** `setupvibe <edição> docker logs <container|service> <ref>` aceita `--follow`, `--tail` (até 5000 linhas), `--since` e `--timestamps`. Na web, abra `/docker/logs/:kind/:ref` pela ação **Logs**; na TUI, pressione `l` (`p` pausa, `/` filtra, `Esc` volta).
- **Ações de serviços do Swarm:** `docker service scale <ref> <réplicas>`, `docker service restart <ref>` e `docker service remove <ref>` aceitam `--dry-run`, `--service-version` (em scale e restart) e `--yes` (em remove). Serviços globais não escalam e serviços que pertencem a uma stack não são removidos sozinhos. Na TUI, use `s`, `r` e `x` na aba Serviços; na web, use **Escalar**, **Reiniciar** e **Remover**.
- **Stacks do Swarm:** `docker stacks` e `docker stack show|candidates|adopt|release|graph|save|deploy|remove` gerem stacks pelo arquivo fonte registrado em `managed_stacks` no `service.db` (sem reconstrução de YAML a partir dos serviços). `docker stack candidates` varre `docker.stackSearchPaths` e ordena os candidatos pela semelhança com os serviços em execução; `docker stack adopt` vincula o arquivo fonte, `docker stack release` remove o vínculo sem tocar no arquivo nem no Swarm e `docker stack graph` monta o mapa visual com diferenças entre o arquivo e o Swarm. Salvar e fazer deploy validam na pasta do arquivo fonte com `docker stack config` (até 512 KiB, CLI `docker` 25+), gravam no próprio arquivo fonte com trava `--base-sha256` e guardam até 10 versões anteriores em `~/.setupvibe/stacks/<nome>/versions/` (`0700`/`0600`). Stacks sem arquivo fonte ficam em modo somente leitura, e remover uma stack adotada nunca apaga o arquivo fonte. Na web, use a coleção **Stacks** (`/docker/stacks/fontes`, `/docker/stacks/:name`, `/docker/stacks/:name/mapa`, `/docker/stacks/new`, `/docker/stacks/:name/edit`); na TUI, use `f`, `Enter`, `m`, `l`, `n`, `e`, `d` e `x`.
- **Nós, segredos e configs do Swarm:** `docker nodes`, `docker node`, `docker swarm join|rotate`, `docker secret` e `docker config` mostram e cuidam do cluster, com o token de entrada só no terminal (`--reveal`) e o valor dos segredos nunca devolvido. O guia está em [Docker Swarm](../../conceitos/docker-swarm.md).
- **Histórico de logs:** `docker logs history` guarda os logs de um container ou serviço nesta máquina, de 1 a 90 dias, com o teto `service.docker_logs_max_mb`.
- **MCP:** as 31 tools de Docker (`docker_info`, leituras, `docker_logs` com limite de 1000 linhas, as 10 ações de container/serviço/imagem/volume/rede, as 9 tools de stacks `docker_stacks`, `docker_stack_show`, `docker_stack_candidates`, `docker_stack_adopt`, `docker_stack_release`, `docker_stack_graph`, `docker_stack_save`, `docker_stack_deploy` e `docker_stack_remove`, as 2 do Swarm `docker_swarm` e `docker_swarm_action` e as 3 do histórico `docker_log_history_sources`, `docker_log_history_read` e `docker_log_history_enable`) funcionam por stdio e por HTTP quando o acesso ao Docker está ligado.

## Remover

```bash
setupvibe linux remove docker --dry-run
```

Por ser um pacote do gerenciador nativo do sistema, `remove` recusa a remoção sem `--include-native` (na Omarchy o sistema controla pacotes nativos e o SetupVibe não os remove). Com `--include-native`, remove os pacotes via APT, `pacman` ou Homebrew, mas preserva `/var/lib/docker/` e `/etc/docker/daemon.json`. Se `portainer`, `ctop` ou `lazydocker` estiverem selecionados, o SetupVibe bloqueia a remoção sem `--force`.

## Problemas comuns

- **`permission denied while trying to connect to the Docker daemon socket`:** o usuário foi adicionado ao grupo `docker`, mas a sessão atual ainda não carregou o novo grupo. Confirme com `id -nG` e faça logout e login novamente (ou rode `newgrp docker` no terminal atual).
- **`Cannot connect to the Docker daemon`:** o serviço está parado no Linux ou o Docker Desktop não foi aberto no macOS. Confirme com `systemctl status docker` e suba com `sudo systemctl enable --now docker` (no macOS, abra o Docker Desktop uma vez).
- **Container expondo porta em `0.0.0.0` numa máquina remota:** o `setupvibe <edição> doctor` emite o achado `docker-exposed`. Publique explicitamente em loopback com `-p 127.0.0.1:PORTA:PORTA` e acesse via túnel SSH ou Tailscale.
- **Conflito de repositório APT (`Signed-By`):** o `setupvibe <edição> doctor` aponta `apt-conflicts`. Corrija com `setupvibe <edição> doctor --fix`.

## Links

- [Site oficial do Docker](https://www.docker.com/) e [Documentação oficial](https://docs.docker.com/)
- Kit: [Docker e DevOps](../../kits/devops.md)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md), [Kits](../../conceitos/kits.md)
- Referência CLI: [Linux](../../../linux/docs/cli.md), [Server](../../../server/docs/cli.md), [Remote](../../../remote/docs/cli.md)

Voltar para [DevOps](README.md) ou para a [documentação principal](../../README.md).
