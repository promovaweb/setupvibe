# Portainer

<!-- setupvibe:catalog:start -->

**Portainer**: Interface web do Docker na porta 9443, presa a 127.0.0.1 em máquinas expostas.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `2.45.3` | `exact` | opcional | - |
| `macos` | `2.45.3` | `exact` | opcional | - |
| `linux` | `2.45.3` | `exact` | opcional | - |
| `server` | `2.45.3` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `compose` | `portainer/portainer-ce:2.45.3` · :9443 | - | não |
| `debian` | `compose` | `portainer/portainer-ce:2.45.3` · :9443 | - | não |
| `mint` | `compose` | `portainer/portainer-ce:2.45.3` · :9443 | - | não |
| `zorin` | `compose` | `portainer/portainer-ce:2.45.3` · :9443 | - | não |
| `arch` | `compose` | `portainer/portainer-ce:2.45.3` · :9443 | - | não |
| `bluefin` | `compose` | `portainer/portainer-ce:2.45.3` · :9443 | - | não |
| `macos` | `compose` | `portainer/portainer-ce:2.45.3` · :9443 | - | não |
| `wsl` | `compose` | `portainer/portainer-ce:2.45.3` · :9443 | - | não |

- **Dependências:** [Docker](./docker.md)
- **Verificação:** (`remote`, `macos`, `linux`) `docker inspect --format '{{.Config.Image}}\|{{index .Config.Labels "com.docker.compose.project"}}' portainer` (saída esperada: `portainer/portainer-ce:2.45.3\|portainer`); (`server`) `docker inspect portainer`
- **Kits:** [Docker e DevOps](../../kits/devops.md)
- **Links oficiais:** [Site oficial](https://www.portainer.io/), [Documentação oficial](https://docs.portainer.io/)

<!-- setupvibe:catalog:end -->

## O que é

O Portainer entrega uma interface web para gerenciar contêineres, imagens, volumes, redes e stacks do Docker na porta HTTPS `9443`. No SetupVibe, ele roda em contêiner próprio gerenciado via Docker Compose e protege máquinas expostas prendendo a porta em `127.0.0.1`.

## Como o SetupVibe instala

- **Edições `linux`, `remote`, `macos` e `server`:** usa o método `compose` a partir da imagem `portainer/portainer-ce:2.45.3`, exigindo o item [Docker](./docker.md) antes.
- **Ordem obrigatória depois do Docker:** no fluxo `auto`, o SetupVibe primeiro instala o Docker, adiciona seu usuário ao grupo `docker`, habilita o serviço e aplica `/etc/docker/daemon.json`; só depois sobe o Portainer. Como a entrada no grupo `docker` só passa a valer no próximo login, o SetupVibe executa o `docker compose up -d` do Portainer com sudo para não falhar na primeira sessão.
- **Migração segura de dados:** grava `~/.setupvibe/portainer/compose.yml`, cria `~/.setupvibe/portainer/data/` e, se existir uma pasta legada `~/.setupvibe/portainer_data` do SetupVibe 1 com o novo diretório ainda vazio, copia os dados para preservar seu usuário e configurações antes de recriar o contêiner `portainer`.
- **Bind de rede:** em máquinas locais (`local`), publica `9443:9443`; em máquinas remotas ou servidor (`remote-headless` e `remote-exposed`), publica `127.0.0.1:9443:9443` para exigir túnel SSH ou Tailscale.
- **Versão, verificação e idempotência:** versão `2.45.3` fixada (`exact`). O `verify` confere `docker inspect` do contêiner `portainer` (imagem `portainer/portainer-ce:2.45.3` e label `com.docker.compose.project=portainer` em `linux`, `remote` e `macos`; `docker inspect portainer` em `server`). Repetir a execução mantém os dados em `~/.setupvibe/portainer/data/`.

```bash
setupvibe linux install portainer --dry-run
```

## Onde ficam os arquivos

- **Arquivo Compose gerenciado:** `~/.setupvibe/portainer/compose.yml`.
- **Dados persistentes do Portainer:** `~/.setupvibe/portainer/data/` (montado em `/data` no contêiner).
- **Socket montado:** `/var/run/docker.sock` (acesso ao daemon Docker da máquina).

## Guia prático

Confira o estado do contêiner e a imagem em execução:

```bash
docker ps --filter name=portainer
```

Veja os últimos logs do serviço:

```bash
docker logs --tail 50 portainer
```

Abra um túnel SSH a partir do seu computador para acessar o Portainer preso em `127.0.0.1` numa máquina remota:

```bash
ssh -L 9443:127.0.0.1:9443 usuario@servidor
```

Depois do túnel aberto, acesse `https://localhost:9443` no navegador para criar a conta de administrador.

Reinicie o serviço usando o arquivo Compose gerenciado:

```bash
docker compose -f ~/.setupvibe/portainer/compose.yml restart
```

## Configuração

O arquivo `~/.setupvibe/portainer/compose.yml` é gerenciado pelo SetupVibe com `restart: always`, `security_opt: no-new-privileges:true` e montagem de `/etc/localtime:ro`, `/var/run/docker.sock` e `./data:/data`. A escolha entre `9443:9443` e `127.0.0.1:9443:9443` é automática conforme a variante da máquina detectada pelo SetupVibe.

## Remover

```bash
setupvibe linux remove portainer --dry-run
```

Por usar método `compose`, `setupvibe <edição> remove portainer` informa que a remoção deve ser feita diretamente pelo Docker Compose. Para derrubar o contêiner preservando os dados, rode:

```bash
docker compose -f ~/.setupvibe/portainer/compose.yml down
```

O SetupVibe nunca apaga `~/.setupvibe/portainer/data/`, nem mesmo em `self uninstall`.

## Problemas comuns

- **Tempo limite de criação do administrador expirado:** o Portainer exige criar a senha inicial nos primeiros minutos após subir. Reinicie o contêiner com `docker restart portainer` e abra `https://localhost:9443` em seguida.
- **`permission denied` ao rodar `docker ps` ou `docker inspect portainer`:** seu terminal atual ainda não carregou o grupo `docker`. Faça logout e login novamente (ou rode `newgrp docker`).
- **Porta 9443 não responde pelo IP público do servidor:** comportamento esperado em máquinas expostas, onde o SetupVibe prende em `127.0.0.1:9443`. Confirme com `docker port portainer` e acesse por túnel SSH ou Tailscale.
- **Aviso de certificado no navegador:** o Portainer usa HTTPS com certificado autoassinado na porta `9443`. Aceite a exceção local ou publique atrás de um proxy reverso com TLS.

## Links

- [Site oficial do Portainer](https://www.portainer.io/) e [Documentação oficial](https://docs.portainer.io/)
- Kit: [Docker e DevOps](../../kits/devops.md)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Linux](../../../linux/docs/cli.md), [Server](../../../server/docs/cli.md)

Voltar para [DevOps](README.md) ou para a [documentação principal](../../README.md).
