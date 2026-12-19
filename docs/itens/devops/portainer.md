# Portainer

<!-- setupvibe:catalog:start -->

**Portainer**: Interface web do Docker Swarm publicada como stack na porta 9443, restrita à Tailscale na Remote e na Server.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `2.45.3` | `exact` | opcional | - |
| `linux` | `2.45.3` | `exact` | opcional | - |
| `server` | `2.45.3` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `stack` | `portainer/portainer-ce:2.45.3` · :9443 | - | não |
| `debian` | `stack` | `portainer/portainer-ce:2.45.3` · :9443 | - | não |
| `mint` | `stack` | `portainer/portainer-ce:2.45.3` · :9443 | - | não |
| `zorin` | `stack` | `portainer/portainer-ce:2.45.3` · :9443 | - | não |
| `arch` | `stack` | `portainer/portainer-ce:2.45.3` · :9443 | - | não |
| `bluefin` | `stack` | `portainer/portainer-ce:2.45.3` · :9443 | - | não |
| `wsl` | `stack` | `portainer/portainer-ce:2.45.3` · :9443 | - | não |

- **Dependências:** [Docker](./docker.md)
- **Verificação:** `docker service ls --filter name=portainer_portainer --format '{{.Name}}\|{{.Image}}\|{{.Replicas}}'` (saída esperada: `portainer_portainer\|portainer/portainer-ce:2.45.3\|1/1`)
- **Kits:** [Docker e DevOps](../../kits/devops.md)
- **Links oficiais:** [Site oficial](https://www.portainer.io/), [Documentação oficial](https://docs.portainer.io/)

<!-- setupvibe:catalog:end -->

## O que é

O Portainer entrega uma interface web para gerenciar serviços, stacks, contêineres, imagens, volumes e redes do Docker Swarm na porta HTTPS `9443`. No SetupVibe, ele sobe como stack do Swarm (`portainer_agent` global e `portainer_portainer` no manager), no padrão do Stacksfy, e na `remote` e na `server` restringe a porta `9443` à interface `tailscale0` na cadeia `DOCKER-USER`.

## Como o SetupVibe instala

- **Edições `linux`, `remote` e `server`:** usa o método `stack` a partir das imagens `portainer/portainer-ce:2.45.3` e `portainer/agent:2.45.3`, exigindo o item [Docker](./docker.md) antes. No `macos`, o Portainer é `unsupported`.
- **Ordem obrigatória depois do Docker e do Swarm:** no fluxo `auto` e em `install`, o SetupVibe primeiro instala o Docker, adiciona seu usuário ao grupo `docker`, aplica `/etc/docker/daemon.json`, inicializa o Swarm (`swarm-init`) e cria a rede overlay `network_swarm_public` (`swarm-network`); só depois publica a stack com `sudo docker stack deploy --detach=true -c ~/.setupvibe/portainer/stack.yml portainer`.
- **Migração segura de dados:** cria o volume externo `portainer_data` se ainda não existir; se houver um contêiner `portainer` antigo (do compose do SetupVibe 2 ou do SetupVibe 1), para o contêiner, copia os dados de `~/.setupvibe/portainer/data` ou `~/.setupvibe/portainer_data` para `portainer_data` quando o volume está vazio, remove o contêiner antigo, apaga o `compose.yml` antigo e mantém a pasta de dados antiga intocada.
- **Porta e firewall:** a porta `9443` é publicada em `mode: host`. Na `linux` local não há regra extra. Na `remote` e na `server`, o passo `portainer:firewall` instala a unidade `/etc/systemd/system/setupvibe-portainer-firewall.service` (depois de `docker.service`) para descartar TCP `9443` que não venha de `tailscale0` na cadeia `DOCKER-USER` (`iptables` e `ip6tables`).
- **Versão, verificação e idempotência:** versão `2.45.3` fixada (`exact`). O `verify` confere o serviço `portainer_portainer` com réplicas prontas (`1/1`) via `docker service ls`. Repetir a execução mantém os dados no volume `portainer_data`.

```bash
setupvibe linux install portainer --dry-run
```

## Onde ficam os arquivos

- **Arquivo de stack gerenciado:** `~/.setupvibe/portainer/stack.yml`.
- **Dados persistentes do Portainer:** volume Docker externo `portainer_data` (montado em `/data` no serviço `portainer_portainer`).
- **Unidade de firewall (Remote e Server):** `/etc/systemd/system/setupvibe-portainer-firewall.service`.

## Guia prático

Confira os serviços da stack e as réplicas prontas:

```bash
docker stack services portainer
```

Veja os últimos logs do serviço:

```bash
docker service logs --tail 50 portainer_portainer
```

Na `linux` local, abra `https://localhost:9443`. Na `remote` e na `server`, acesse pelo IP da Tailscale (`https://<ip-tailscale>:9443`) ou abra um túnel SSH a partir do seu computador:

```bash
ssh -L 9443:127.0.0.1:9443 usuario@servidor
```

Depois de conectar, acesse `https://localhost:9443` no navegador para criar a conta de administrador.

Force a reinicialização do serviço no Swarm:

```bash
docker service update --force portainer_portainer
```

## Configuração

O arquivo `~/.setupvibe/portainer/stack.yml` define o serviço global `agent` (`portainer/agent:2.45.3`) e o serviço `portainer` (`portainer/portainer-ce:2.45.3`) restrito a `node.role == manager`, usando `-H tcp://tasks.agent:9001 --tlsskipverify`, porta `9443` em `mode: host`, volume externo `portainer_data` e rede externa `network_swarm_public`, sem labels do Traefik.

## Remover

```bash
setupvibe linux remove portainer --dry-run
```

`setupvibe <edição> remove portainer` executa `docker stack rm portainer`, remove a regra da porta `9443` na cadeia `DOCKER-USER` e a unidade `setupvibe-portainer-firewall.service`, preservando o volume `portainer_data`.

O SetupVibe nunca apaga o volume `portainer_data` nem pastas de dados antigas, nem mesmo em `self uninstall`.

## Problemas comuns

- **Tempo limite de criação do administrador expirado:** o Portainer exige criar a senha inicial nos primeiros minutos após subir. Reinicie o serviço com `docker service update --force portainer_portainer` e abra a interface em seguida.
- **`permission denied` ao rodar `docker service ls`:** seu terminal atual ainda não carregou o grupo `docker`. Faça logout e login novamente (ou rode `newgrp docker`).
- **Porta 9443 não responde pelo IP público do servidor:** comportamento esperado na `remote` e na `server`, onde a cadeia `DOCKER-USER` só aceita `tailscale0`. Acesse pelo IP da Tailscale ou por túnel SSH.
- **Aviso de certificado no navegador:** o Portainer usa HTTPS com certificado autoassinado na porta `9443`. Aceite a exceção local ou publique atrás de um proxy reverso com TLS.

## Links

- [Site oficial do Portainer](https://www.portainer.io/) e [Documentação oficial](https://docs.portainer.io/)
- Kit: [Docker e DevOps](../../kits/devops.md)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Linux](../../../linux/docs/cli.md), [Server](../../../server/docs/cli.md)

Voltar para [DevOps](README.md) ou para a [documentação principal](../../README.md).
