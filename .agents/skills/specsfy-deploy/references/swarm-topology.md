# Topologia do Swarm, redes, persistência e borda

Referência da skill `specsfy-deploy` para distribuir serviços nos nós do Docker Swarm, isolar redes, persistir Postgres e Redis e publicar a aplicação com segurança.

## Papéis e labels de nós

Cadastre cada máquina com `specsfy deploy nodes add` informando `role` (`manager` ou `worker`) e labels de placement:

| Label do nó | Função no cluster | Serviços típicos |
| --- | --- | --- |
| `node.role == manager` | Plano de controle do Swarm (1 nó em staging; 3 ou 5 em produção) | Orquestração do Raft; em produção dedicada, use `availability: drain` |
| `node.labels.app == true` | Execução da aplicação stateless | `app`, `worker`, `scheduler` |
| `node.labels.db == true` | Banco de dados com disco persistente e backup | `postgres` |
| `node.labels.cache == true` | Cache e filas em memória | `redis` |
| `node.labels.edge == true` | Entrada de tráfego externo | `cloudflared` ou `traefik` |

Em clusters pequenos (por exemplo, um nó único de início), o mesmo nó pode acumular múltiplas labels (`app`, `db`, `cache`, `edge`). Manter as labels desde o primeiro dia permite separar máquinas depois sem reescrever o `stack.yml`.

## Redes overlay

Mantenha duas redes overlay externas (criadas pelo playbook `swarm.yml`):

- **`internal`** (`driver: overlay`, `internal: true`, criptografada quando multi-host): liga `app`, `worker`, `scheduler`, `postgres` e `redis`. Nenhum serviço interno publica porta no host.
- **`public`** (`driver: overlay`, `attachable: true`): liga a camada de borda (`cloudflared` ou `traefik`) ao serviço HTTP `app`.

Regra de portas: nenhum serviço publica `5432` (Postgres), `6379` (Redis), `3306` (MySQL) ou `27017` (MongoDB) no host ou no ingress do Swarm.

## Postgres e Redis com volumes e placement

1. **Postgres:**
   - Use imagem com versão major/minor fixada (nunca `latest`).
   - Monte um volume nomeado dedicado em `/var/lib/postgresql/data` (ou `/var/lib/postgresql` conforme a versão 18+).
   - Fixe `placement.constraints: ["node.labels.db == true"]` para que o container não seja agendado em outro nó sem o volume local.
   - Passe a senha por Docker Secret (`POSTGRES_PASSWORD_FILE=/run/secrets/postgres_password_v1`), nunca em texto plano.
   - Defina `resources.limits`, `resources.reservations` e `healthcheck` com `pg_isready`.

2. **Redis:**
   - Use imagem com versão fixada (por exemplo `redis:7-alpine`).
   - Monte um volume nomeado quando houver persistência AOF/RDB (`--appendonly yes`).
   - Fixe `placement.constraints: ["node.labels.cache == true"]`.
   - Conecte apenas na rede `internal` e configure `healthcheck` com `redis-cli ping`.

## Entrada pública: Cloudflare Tunnel (padrão) vs Traefik

### Cloudflare Tunnel (padrão)

- O serviço `cloudflared` roda no stack conectado à rede `public` (e alcança `http://app:<porta>`).
- Nenhuma porta HTTP/HTTPS da aplicação precisa ficar aberta no firewall do servidor.
- O token do túnel vem do Ansible Vault e entra no container como Docker Secret (`cloudflare_tunnel_token_vN`), lido com `--token-file /run/secrets/cloudflare_tunnel_token_vN`.
- Em `deploy.json`, o bloco `tunnel` registra `provider: cloudflare`, `tunnelName`, `hostnames[]` e `tokenSecret`.

### Traefik (alternativa explícita)

- Só substitua o túnel por Traefik quando a pessoa pedir expressamente.
- Use `providers.swarm` (Traefik v3), `exposedByDefault: false`, labels em `deploy.labels` e volume persistente para certificados ACME.
- Acione `specsfy-specialist-docker` no modo `proxy` para revisar entrypoints, TLS e proteção do dashboard.

## Rollout com `start-first` e rollback

Todo serviço de aplicação no `deploy/stack.yml` (gerado por `specsfy deploy stack generate`) deve declarar:

```yaml
deploy:
  replicas: 2
  update_config:
    parallelism: 1
    delay: 10s
    order: start-first
    failure_action: rollback
    monitor: 30s
  rollback_config:
    parallelism: 1
    delay: 5s
    order: stop-first
  restart_policy:
    condition: on-failure
    delay: 5s
    max_attempts: 3
```

1. Valide o YAML final com `specsfy deploy stack validate` (`docker stack config`) antes de qualquer deploy.
2. Em migrations de banco, use o padrão expand/contract para que a versão antiga e a versão nova convivam durante a janela de `start-first`.
3. Guarde a tag e o digest da versão anterior antes do rollout; se o healthcheck falhar, o Swarm aciona o rollback automático e o operador pode confirmar com `docker service ps` e `docker service logs`.
