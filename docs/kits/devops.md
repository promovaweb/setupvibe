# Docker e DevOps

<!-- setupvibe:catalog:start -->

**Docker e DevOps**: Contêineres e automação: Docker, lazydocker, ctop, Portainer, Ansible e GitHub CLI.

- **Edições:** `linux`, `remote`, `macos`, `omarchy`, `server`

| Ordem | Item | Categoria | Edições |
| --- | --- | --- | --- |
| 1 | [Docker](../itens/devops/docker.md) | DevOps | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 2 | [lazydocker](../itens/devops/lazydocker.md) | DevOps | `linux`, `remote`, `macos`, `omarchy` |
| 3 | [ctop](../itens/devops/ctop.md) | DevOps | `linux`, `remote`, `macos`, `server` |
| 4 | [Portainer](../itens/devops/portainer.md) | DevOps | `linux`, `remote`, `server` |
| 5 | [Ansible](../itens/devops/ansible.md) | DevOps | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 6 | [GitHub CLI](../itens/devops/gh.md) | DevOps | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 7 | [LazyDB](../itens/devops/lazydb.md) | DevOps | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 8 | [Cloudflare CLI](../itens/devops/cloudflare-cli.md) | DevOps | `linux`, `remote`, `macos`, `omarchy`, `server` |

<!-- setupvibe:catalog:end -->

## Para quem é

O kit `devops` equipa a máquina para construir e operar contêineres Docker, monitorar recursos em tempo real pelo terminal ou painel web, automatizar servidores com Ansible e trabalhar com o GitHub via CLI (`gh`).

É indicado para pessoas desenvolvedoras full-stack, engenheiros DevOps e administradores de VPS que mantêm stacks em contêineres e pipelines de automação.

## Antes de começar

- **Edições aceitas:** `linux`, `remote`, `macos`, `omarchy` e `server`.
- **Pré-requisito do SetupVibe:** conclua `setupvibe <edição> init` antes de instalar o kit.
- **Permissões e rede:** no Linux, instalar o `docker` adiciona o repositório oficial da Docker (chave verificada em `/etc/apt/keyrings/`), instala o Docker Engine e habilita o serviço `docker` com `sudo`. Em `macos`, instala o Docker Desktop via Homebrew. Na `server`, os comandos rodam como `root`.
- **Diferenças por edição:** na `omarchy`, o kit cobre `docker`, `lazydocker` e `gh`. Na `server`, entram `docker`, `ctop`, `portainer`, `ansible` e `gh` (sem `lazydocker`). Em `linux`, `remote` e `macos`, entram os seis itens.

## Passo a passo

Os exemplos abaixo usam `linux`. Troque por `remote`, `macos`, `omarchy` ou `server` conforme a sua máquina.

### 1. Inspecione o kit

```bash
setupvibe linux bundle show devops
```

Você verá a descrição do kit, a lista de itens na edição ativa e o estado atual de cada ferramenta.

### 2. Simule a instalação com `--dry-run`

```bash
setupvibe linux bundle install devops --dry-run
```

O comando mostra a configuração do repositório oficial do Docker, a subida opcional do Portainer (restrito a `127.0.0.1:9443` em máquinas expostas) e os passos via `mise` para `lazydocker`, `ctop`, `ansible` e `gh`, sem alterar a máquina.

### 3. Leia o plano

Confira quais passos usam `sudo` e o papel de cada item:

- [Docker](../itens/devops/docker.md): instala o Docker Engine com Buildx e Compose (ou Docker Desktop no macOS) e habilita o serviço.
- [lazydocker](../itens/devops/lazydocker.md): fornece interface de terminal interativa para contêineres, logs, imagens e volumes.
- [ctop](../itens/devops/ctop.md): monitora CPU, memória e rede dos contêineres em tempo real no terminal.
- [Portainer](../itens/devops/portainer.md): sobe o painel web de administração Docker na porta `9443` (escutando em `127.0.0.1` por padrão em hosts expostos).
- [Ansible](../itens/devops/ansible.md): instala `ansible-core` para automação de servidores e playbooks.
- [GitHub CLI](../itens/devops/gh.md): permite gerenciar repositórios, PRs, issues e releases pelo comando `gh`.

### 4. Instale o kit (com `--exclude` opcional)

```bash
setupvibe linux bundle install devops
```

Se você não quiser subir o painel web do Portainer na estação de trabalho, deixe-o de fora com `--exclude`:

```bash
setupvibe linux bundle install devops --exclude portainer
```

### 5. Abra um shell novo (e aplique o grupo `docker`)

No Linux, para rodar `docker` sem `sudo`, abra uma nova sessão de login ou execute `newgrp docker` depois que o seu usuário estiver no grupo `docker`.

### Pela TUI e pela interface web

- **Na TUI:** abra `setupvibe`, entre em **Inventário** (`1`), selecione **Docker e DevOps** na visão **Pacotes** e pressione `Enter`. Use `espaço` para desmarcar itens (como `portainer`) e pressione `i` para confirmar o plano.
- **Na interface web** (`linux`, `remote`, `omarchy` e `server`): abra **Inventário** (`/inventory`) na aba **Kits**, clique em **Detalhes** no cartão **Docker e DevOps** (`/inventory/kit-devops`), ajuste as chaves e clique em **Instalar**. Depois de autorizar o acesso ao socket Docker em **Configurações**, o módulo **Docker** (`/docker`) passa a exibir contêineres, imagens e volumes.

## Conferir

Valide os itens e o ambiente com o SetupVibe:

```bash
setupvibe linux check
setupvibe linux doctor
```

Confirme o daemon Docker, o Swarm, o Ansible e autentique o GitHub CLI:

```bash
docker ps
docker info --format '{{.Swarm.LocalNodeState}}'
ansible --version
gh --version
gh auth status
```

Para autenticar o GitHub CLI pela primeira vez, rode `gh auth login`.

## Remover

Remova os itens individualmente, sempre verificando antes com `--dry-run`:

```bash
setupvibe linux remove gh --dry-run
setupvibe linux remove lazydocker ctop ansible gh
```

Para remover o `docker` (pacote nativo do sistema), passe `--include-native`:

```bash
setupvibe linux remove docker --include-native --dry-run
```

**O que fica na máquina:** volumes, imagens e redes em `/var/lib/docker`, contêineres em execução (incluindo o volume de dados do Portainer se não for removido no Docker), playbooks locais e credenciais do GitHub CLI em `~/.config/gh`.

## Problemas comuns

- **Erro `permission denied while trying to connect to the Docker daemon socket`:** o usuário atual ainda não pertence ao grupo `docker` ou a sessão não recarregou os grupos. Confirme com `id -nG`, adicione o usuário com `sudo usermod -aG docker "$USER"` e abra uma nova sessão de login.
- **O módulo Docker na interface web aparece desabilitado:** o acesso ao socket Docker no serviço do SetupVibe começa desligado por segurança. Confirme com `setupvibe linux service settings` e habilite com `setupvibe linux service settings --docker on`.
- **Portainer não responde pelo IP público do servidor:** por segurança, o SetupVibe vincula o Portainer a `127.0.0.1:9443` em hosts expostos. Confirme as portas escutadas com `docker ps` e acesse por túnel SSH (`ssh -L 9443:127.0.0.1:9443 usuario@host`) ou via Tailscale.
- **`gh` retorna uma cópia antiga de `/usr/bin/gh`:** o pacote da distro precede o shim do `mise` no `PATH`. Confirme com `which -a gh` e abra um shell novo ou ajuste a ordem do `PATH`.

Veja também [Kits](../conceitos/kits.md) e [Serviço web e MCP](../conceitos/servico-web-e-mcp.md). Voltar para o [índice de kits](README.md) ou para a [documentação principal](../README.md).
