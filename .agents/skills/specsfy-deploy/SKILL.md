---
name: specsfy-deploy
description: Orquestrar toda a área Deploy no Specsfy 2.0, do Dockerfile e build de imagem ao stack do Docker Swarm, secrets, Ansible Vault, topologia de nós, Cloudflare Tunnel, Postgres e Redis. Use para preparar, revisar, validar ou executar o deploy do projeto pelos commands `specsfy deploy` e pelas tools MCP `deploy_*`. Não use para escrever código da aplicação (`specsfy-06-implement`), modelar schema de banco (`specsfy-specialist-postgres`) nem alterar specs (`specsfy-update-spec`).
---

# Deploy (Área Deploy)

Orquestra todo o caminho da aplicação até o Docker Swarm a partir de `deploy/deploy.json`, mantendo Dockerfile, imagem, stack, secrets, Ansible Vault e topologia sincronizados pelos commands `specsfy deploy` e pelas tools MCP `deploy_*`.

## Preparação obrigatória

Confirme a raiz do projeto pela skill `specsfy-setup` quando ainda não estiver confirmada na sessão.

## Modo de interação

- **Idioma da saída:** escreva relatórios, diagnósticos, perguntas e resumos no idioma configurado em `.specsfy/project.json`.
- **Modo:** `questions` (pergunte só quando faltarem dados reais de ambiente, registro de imagem, topologia de nós, domínio do túnel ou confirmação explícita para mutação remota).
- **Protocolo:** prefira a tool MCP `questions_ask` (`specsfy questions ask`), usando o Contrato de perguntas numeradas quando o MCP não estiver disponível.

## Regras invioláveis

1. **Nunca edite `deploy/deploy.json` à mão.** Toda leitura e gravação estruturada passa pelos commands `specsfy deploy …` e pelas tools MCP `deploy_*`.
2. **Segredo nunca vaza.** Valor de secret ou senha do Vault nunca entra em argumento de linha de comando, log, saída `--json` sem `--reveal`, SSE, resposta de chat, `deploy/deploy.json`, `stack.yml` ou variável de ambiente aberta. A senha do Vault fica no cofre do binário (`getCredential`), nunca no repositório.
3. **Docker Swarm com secrets é o caminho padrão.** Toda credencial vira Docker Secret montado em `/run/secrets/<nome>`, com variável `<NOME>_FILE` quando a aplicação aceitar.
4. **Cloudflare Tunnel é a entrada pública padrão.** O `cloudflared` roda como serviço do stack na rede overlay e recebe o token por Docker Secret, sem abrir porta HTTP da aplicação no host. Traefik entra apenas por escolha explícita da pessoa.
5. **Nenhuma mutação remota sem autorização.** `deploy ansible run` e `docker stack deploy` em servidor real exigem alvo confirmado, `--check` prévio e autorização expressa.

## Commands CLI e tools MCP

| Ação | Command CLI | Tool MCP |
| --- | --- | --- |
| Detectar runtime e criar `deploy/` | `specsfy deploy init [--force]` | `deploy_init` |
| Resumo e conferências de saúde | `specsfy deploy show` / `specsfy deploy doctor` | `deploy_show`, `deploy_doctor` |
| Reler runtime, porta e variáveis no código | `specsfy deploy detect` | `deploy_detect` |
| Explicar Dockerfile linha a linha | `specsfy deploy dockerfile explain` | `deploy_dockerfile_explain` |
| Inspecionar camadas da imagem | `specsfy deploy image layers <tag>` | `deploy_image_layers` |
| Executar build com log estruturado | `specsfy deploy build [--tag <tag>] [--no-cache]` | `deploy_build` |
| Consultar histórico e log de builds | `specsfy deploy builds [list\|show <id>\|log <id>]` | `deploy_builds` |
| Gerenciar variáveis não secretas | `specsfy deploy env [list\|set\|unset\|import]` | `deploy_env` |
| Listar, adicionar ou remover secrets | `specsfy deploy secrets [list\|add\|remove]` | `deploy_secrets` |
| Operar o Ansible Vault | `specsfy deploy vault [status\|fill\|edit\|reveal\|rekey]` | `deploy_vault` |
| Sincronizar Vault com Docker Secrets | `specsfy deploy vault sync` | `deploy_vault_sync` |
| Gerar, validar ou comparar `stack.yml` | `specsfy deploy stack [generate\|validate\|diff]` | `deploy_stack` |
| Conferir ou aplicar playbooks Ansible | `specsfy deploy ansible [check\|run <playbook>]` | `deploy_ansible` |
| Gerenciar topologia de máquinas | `specsfy deploy nodes [list\|add\|remove]` | `deploy_nodes` |

## Estrutura gerenciada em `deploy/`

```text
deploy/
├── deploy.json            # fonte estruturada (schema 1), gerenciada só pelo binário
├── stack.yml              # stack do Docker Swarm, gerado a partir de deploy.json
├── .env.example           # variáveis não secretas documentadas
├── builds/                # histórico de builds (<id>.json e <id>.log)
└── ansible/
    ├── ansible.cfg
    ├── inventory/
    │   ├── hosts.yml
    │   └── group_vars/
    │       └── all/
    │           ├── vars.yml
    │           └── vault.yml   # cifrado com ansible-vault
    └── playbooks/
        ├── setup.yml       # pacotes, Docker Engine, firewall, usuário
        ├── swarm.yml       # init/join, labels dos nós, redes overlay
        ├── secrets.yml     # Vault -> docker secret versionado (_vN)
        └── deploy.yml      # docker stack deploy
Dockerfile                  # na raiz do projeto
.dockerignore
```

`group_vars/` permanece sempre dentro de `deploy/ansible/inventory/`. Fora desse caminho, o Ansible não carrega as variáveis de grupo.

## Fluxo completo de deploy

### 1. Diagnóstico inicial e bootstrap

1. Rode `specsfy deploy doctor` (`deploy_doctor`) para levantar o estado atual: Docker instalado, Dockerfile, `deploy.json`, secrets pendentes no Vault, variáveis obrigatórias sem valor, stack fora de sincronia e senha do Vault no cofre.
2. Se `deploy/` ainda não existir, rode `specsfy deploy detect` (`deploy_detect`) e depois `specsfy deploy init` (`deploy_init`). Nunca use `--force` sem confirmar o que será sobrescrito.
3. Confirme o runtime detectado (`laravel-php`, `laravel-go`, `laravel-rust`, `node` ou `other`), a porta da aplicação e o endpoint de healthcheck.

### 2. Dockerfile por runtime e explicação

Leia [references/runtimes.md](references/runtimes.md) antes de ajustar o `Dockerfile` ou `.dockerignore`:

- **Laravel em PHP:** imagem multi-stage com PHP, extensões necessárias e `laravel/octane` rodando com Open Swoole (`--server=swoole`). Separe HTTP, `queue:work` e `schedule:run` em serviços distintos do stack usando a mesma imagem.
- **Laravel for Go:** estágio de build com `go build` estático e imagem final distroless ou alpine enxuta contendo o binário compilado. Separe os três processos (HTTP, `queue:work` e `schedule:run`) em serviços distintos do stack.
- **Laravel for Rust:** estágio de build com `cargo build --release` e imagem final slim contendo o binário compilado. Separe HTTP, `queue:work` e `schedule:run` em serviços distintos do stack.
- **Node e outros:** multi-stage guiado pelo manifest e lockfile do projeto, com usuário não root e `HEALTHCHECK`.

Depois de revisar o `Dockerfile`:

1. Rode `specsfy deploy dockerfile explain` (`deploy_dockerfile_explain`) para inspecionar estágios, camadas, cache e alertas de segurança linha a linha.
2. Corrija alertas reais (usuário root, segredo em `ARG`/`ENV`, ausência de `.dockerignore`, ordem de `COPY` que invalida cache) e repita `deploy dockerfile explain`.

### 3. Build, log e camadas da imagem

1. Execute `specsfy deploy build` (`deploy_build`) com a tag planejada (versão do manifesto ou SHA, nunca `latest` em produção).
2. Se o build falhar, abra o log com `specsfy deploy builds log <id>` (`deploy_builds`) e atue diretamente na primeira linha de erro marcada, sem empilhar chutes sobre erros em cascata.
3. Com o build verde, execute `specsfy deploy image layers <tag>` (`deploy_image_layers`) para conferir o tamanho final, a presença de ferramentas de build na imagem de runtime e o aproveitamento de cache.

### 4. Variáveis, secrets e Ansible Vault

Leia [references/secrets-and-ansible.md](references/secrets-and-ansible.md) para o contrato completo:

1. Rode `specsfy deploy detect` para localizar variáveis usadas no código (`env()`, `os.Getenv`, `std::env`, `process.env`) e cruzar com `.env`.
2. Cadastre variáveis não secretas com `specsfy deploy env set` ou `specsfy deploy env import`, agrupadas por domínio e vinculadas aos serviços consumidores.
3. Converta qualquer credencial, senha, chave ou token em secret (`specsfy deploy env set <NOME> --secret` ou `specsfy deploy secrets add`). Garanta que o serviço leia `/run/secrets/<nome>` ou `<NOME>_FILE`.
4. Verifique o estado do Vault com `specsfy deploy vault status` (`deploy_vault`).
5. Quando houver secrets com status `missing`, oriente a pessoa a preenchê-los com `specsfy deploy vault fill` (entrada oculta no terminal ou formulário do painel). Nunca peça valores secretos em texto no chat.
6. Com todos os secrets `in-vault`, sincronize com o Swarm via `specsfy deploy vault sync` (`deploy_vault_sync`), versionando cada secret por sufixo `_vN` para que o Swarm aceite a rotação sem erro de imutabilidade.

### 5. Topologia, banco, cache e borda

Leia [references/swarm-topology.md](references/swarm-topology.md) antes de compor os nós e serviços:

1. Cadastre os nós do cluster com `specsfy deploy nodes add`, definindo `role` (`manager` ou `worker`) e labels de placement (`app`, `db`, `cache`, `edge`).
2. Mantenha duas redes overlay: `internal` (privada, para app, worker, scheduler, Postgres e Redis) e `public` (para `cloudflared` ou Traefik). Nunca publique portas de banco (5432) ou cache (6379) no host.
3. Configure Postgres e Redis com volumes nomeados e `placement.constraints` apontando para o nó rotulado (`node.labels.db == true`, `node.labels.cache == true`), garantindo que o dado permaneça no mesmo host após reagendamento.
4. Configure o acesso público com Cloudflare Tunnel (`cloudflared` como serviço do stack, token via Docker Secret `cloudflare_tunnel_token`). Só troque para Traefik quando a pessoa pedir expressamente.

### 6. Stack, Ansible e rollout

1. Gere o manifesto com `specsfy deploy stack generate` (`deploy_stack`) e valide a sintaxe efetiva com `specsfy deploy stack validate` (executa `docker stack config`). Use `specsfy deploy stack diff` para revisar mudanças antes de aplicar.
2. Confirme nos serviços de aplicação: `update_config.order: start-first`, `update_config.failure_action: rollback`, `rollback_config` definido, `resources.limits`/`reservations` e `healthcheck`.
3. Rode `specsfy deploy ansible check` (`deploy_ansible`) antes de aplicar qualquer playbook (`setup.yml`, `swarm.yml`, `secrets.yml`, `deploy.yml`).
4. Com `--check` limpo e autorização explícita da pessoa para o alvo, execute os playbooks na ordem (`setup.yml`, `swarm.yml`, `secrets.yml`, `deploy.yml`) com `specsfy deploy ansible run <playbook>`.
5. Acompanhe a convergência das réplicas e a saúde dos serviços após o `deploy.yml`. Em caso de regressão ou falha de healthcheck, acione o rollback imediato para a versão e digest anteriores.

### 7. Fechamento obrigatório

Rode `specsfy deploy doctor` (`deploy_doctor`) ao final. Só declare a etapa concluída quando todas as verificações aplicáveis passarem sem secret pendente, sem stack fora de sincronia e com o último build verde.

## Especialistas relacionados

Acione o especialista certo quando o trabalho exigir profundidade técnica além da orquestração:

- `specsfy-specialist-docker`: otimização de Dockerfile multi-stage, BuildKit, análise de camadas, `update_config` e operação de Swarm.
- `specsfy-specialist-ansible`: estrutura de inventário com `inventory/group_vars/`, playbooks idempotentes, Vault e rotação `_vN` de Docker Secrets.
- `specsfy-specialist-delivery`: `SEMVER`, ordem artefato -> imagem -> tag -> release e pipelines CI/CD com staging e promoção.
- `specsfy-specialist-cloudflare`: configuração de DNS, Cloudflare Tunnel (`cloudflared`), WAF e Access.
- `specsfy-specialist-server`: hardening Debian, systemd, firewall e Docker Engine no host.
- `specsfy-specialist-postgres` e `specsfy-specialist-redis`: tuning, persistência, backup e operação de banco e cache.

## Limites

- Nunca altere `deploy/deploy.json` diretamente com edição manual de texto.
- Nunca leia, imprima ou grave valores de `.env` ou do Ansible Vault em logs, chat ou commits.
- Nunca execute `deploy ansible run` ou `docker stack deploy` em servidor real sem `--check` prévio e autorização explícita.
- Nunca faça commit, push, tag ou release no Git a partir desta skill.
