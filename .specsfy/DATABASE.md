# Banco de dados

Mapa de persistência do sistema. Modelo inicial sugerido para
**TypeScript, Node.js**.

Confirme os manifests e as fronteiras principais antes de completar o modelo genérico.

## Fontes de dados

<!-- specsfy:database:start -->
| Fonte | Tecnologia/forma | Evidência |
| --- | --- | --- |
| A confirmar | Nenhuma estrutura reconhecida | A confirmar |

## Estruturas detectadas

| Estrutura | Tipo | Campos | Relações | Fonte |
| --- | --- | --- | --- | --- |
| A confirmar | A confirmar | A confirmar | A confirmar | A confirmar |
<!-- specsfy:database:end -->

## Decisões, ownership e retenção

O detector do Specsfy não reconhece migrations TypeScript com `bun:sqlite`, por
isso o bloco acima segue `A confirmar`. O mapa conferido contra o código está
abaixo (spec 0029).

### Fonte `service.db` (spec 0029)

| Campo | Valor |
| --- | --- |
| Tecnologia | SQLite pelo `bun:sqlite` (`strict: true`) |
| Arquivo | `~/.setupvibe/service.db`, ou `$SETUPVIBE_HOME/service.db`, modo 0600 |
| Configuração | nenhum segredo; `journal_mode=WAL`, `synchronous=NORMAL`, `foreign_keys=ON`, `busy_timeout=5000`, `auto_vacuum=INCREMENTAL` gravado antes da primeira tabela |
| Migrations | `migrations/service/index.ts` (`SERVICE_MIGRATIONS`), `migrations/service/0001_metrics.ts`, `0002_auth.ts` (spec 0030), `0003_operations.ts` (spec 0031), `0004_pin.ts` (spec 0039) e `0005_history_indexes.ts` (spec 0059); uma transação por migration; versão em `schema_migrations` |
| Executor | `openServiceDb()` em `shared/service/db.ts`; esquema mais novo que o binário ou arquivo corrompido recusam com `CONFIG` (3) sem tocar o arquivo |
| Dono | processo `setupvibe <edição> service run` (escrita); `service status` abre só para leitura |
| Retenção | 7 dias (`RETENTION_SECONDS`), aplicada na mesma transação de cada ciclo; `PRAGMA incremental_vacuum` a cada hora |
| Classificação | métricas operacionais da máquina; nomes de containers, imagens e caminhos de diretórios. Desde a spec 0030, também o hash argon2id da senha e os digests SHA-256 de sessões e da chave da API; nenhuma senha, token ou chave em texto claro |

### Estruturas de `service.db`

| Estrutura | Tipo | Campos | Chave e índices | Constraints |
| --- | --- | --- | --- | --- |
| `schema_migrations` | tabela | `version`, `name`, `applied_at` | PK `version` | uma linha por migration aplicada |
| `samples` | tabela | `ts`, `cpu_pct`, `load1`, `load5`, `load15`, `mem_used`, `mem_total`, `swap_used`, `swap_total`, `uptime_sec` | PK `ts` (rowid) | `cpu_pct` entre 0 e 100; demais `>= 0` |
| `disk_samples` | tabela | `ts`, `mount`, `device`, `fs_type`, `size_bytes`, `used_bytes`, `avail_bytes`, `read_bps`, `write_bps` | PK (`ts`, `mount`), `WITHOUT ROWID`; índice `disk_samples_mount_ts` (`mount`, `ts`) (`0005_history_indexes`) | números `>= 0` |
| `net_samples` | tabela | `ts`, `iface`, `rx_bps`, `tx_bps`, `rx_total`, `tx_total` | PK (`ts`, `iface`), `WITHOUT ROWID`; índice `net_samples_iface_ts` (`iface`, `ts`) (`0005_history_indexes`) | números `>= 0` |
| `docker_samples` | tabela | `ts`, `containers`, `running`, `paused`, `stopped`, `images`, `volumes`, `networks`, `services` | PK `ts` (rowid) | números `>= 0` |
| `container_samples` | tabela | `ts`, `container_id`, `name`, `image`, `state`, `cpu_pct`, `mem_used`, `mem_limit`, `net_rx_bps`, `net_tx_bps`, `blk_read_bps`, `blk_write_bps` | PK (`ts`, `container_id`), `WITHOUT ROWID`; índice `container_samples_name_ts` (`name`, `ts`) (`0005_history_indexes`) | números `>= 0` |
| `size_measurements` | tabela | `id`, `measured_at`, `kind`, `name`, `path`, `size_bytes`, `duration_ms` | PK `id`; índice `size_measurements_item` (`kind`, `name`, `measured_at`) | `kind` em `docker_volume`, `docker_image`, `docker_build_cache`, `directory` |
| `collector_events` | tabela | `id`, `ts`, `source`, `status`, `message` | PK `id`; índice `collector_events_ts` (`ts`) | `source` em `system`, `docker`, `sizes`, `database`; `status` em `ok`, `unavailable`, `disabled`, `error`; só transições |

As séries da 0001 não têm chave estrangeira: ligam-se pelo instante `ts`
(segundos Unix, alinhado ao minuto). A migration `0005_history_indexes` (spec 0059)
adiciona índices compostos por `(mount, ts)`, `(iface, ts)` e `(name, ts)` para
consultas de histórico de 7 dias, projeção de 48 h e catálogo de itens. Tamanho
estimado em 1.440 ciclos/dia: cerca de 1,5 MB/dia sem Docker (~10,5 MB em 7 dias)
e cerca de 5,0 MB/dia com 10 containers ativos (~35 MB em 7 dias). As specs 0031
a 0034 acrescentam tabelas por novas migrations em `migrations/service/`.

### Estruturas de autenticação (`0002_auth`, spec 0030)

| Estrutura | Tipo | Campos | Chave e índices | Constraints |
| --- | --- | --- | --- | --- |
| `account` | tabela | `id`, `pin_hash`, `created_at`, `pin_changed_at` (desde `0004_pin`) | PK `id` | `id = 1` (uma conta por instalação, sem nome de usuário); `pin_hash` argon2id do `Bun.password` sobre o PIN de 6 dígitos |
| `sessions` | tabela | `id`, `account_id`, `token_digest`, `created_at`, `last_seen_at`, `expires_at`, `ip`, `user_agent` | PK `id`; UNIQUE `token_digest`; índice `sessions_expires` | FK `account_id` → `account.id` (ON DELETE CASCADE); `token_digest` SHA-256 do token do cookie; `user_agent` até 200 caracteres; 7 dias sem uso, 30 dias no máximo, até 20 sessões |
| `service_settings` | tabela | `key`, `value`, `updated_at` | PK `key` | chaves `api.enabled` e `docker.enabled` (`true`/`false`, semeadas `false`), `setup.code` (apagada na criação da conta) e `login.locked_until` (segundos Unix do fim da trava global, spec 0039) |
| `credentials` | tabela | `kind`, `digest`, `prefix`, `created_at`, `last_used_at` | PK `kind` | `kind` em `api_key`, `mcp_url` (URL do MCP por HTTP, spec 0032); `prefix` com 8 caracteres; `digest` SHA-256 da chave ou do hash da URL |
| `login_attempts` | tabela | `id`, `ip`, `ts`, `kind` | PK `id`; índice `login_attempts_ip_ts` (`ip`, `ts`) | vazia e sem uso desde `0004_pin` (o CHECK ainda cita `current_password`); as migrations não apagam tabelas |
| `auth_attempts` | tabela (`0004_pin`) | `id`, `ip`, `ts`, `kind` | PK `id`; índices `auth_attempts_ip_ts` (`ip`, `ts`) e `auth_attempts_kind_ts` (`kind`, `ts`) | `kind` em `login`, `setup_code`, `current_pin`; só falhas; 5 por IP em 15 minutos e 20 PINs errados (`login` e `current_pin`) em 1 hora para a trava global de 15 minutos |
| `auth_events` | tabela | `id`, `ts`, `event`, `ip`, `detail` | PK `id`; índice `auth_events_ts` | `detail` JSON sem segredo; retenção de 30 dias |

Dono e retenção: o processo `service run` grava as tabelas;
`service reset-pin` (spec 0039) grava `account`, `sessions`,
`service_settings` (remove `login.locked_until`), `auth_attempts` e
`auth_events` com o serviço rodando (WAL). A limpeza de sessões vencidas, tentativas antigas e
eventos com mais de 30 dias roda a cada ciclo do coletor (`pruneAuth`).

A linha `credentials` com `kind = 'mcp_url'` (spec 0032) guarda o digest
SHA-256 do hash de 32 bytes da URL do MCP por HTTP, os 8 primeiros caracteres
e as datas; o hash não é gravado. `service mcp-url --rotate` a substitui
(`INSERT OR REPLACE`), `--revoke` a apaga, e o serviço a lê por chave primária
a cada requisição a `/mcp/:hash`, gravando `last_used_at` no máximo uma vez por
minuto. Sem linha, o MCP por HTTP está desligado. As falhas de hash não entram
em `auth_attempts`: o limitador do MCP fica em memória. Sem migration nova.

A migration `0004_pin` (spec 0039) apaga a linha de `account` e todas as
sessões, remove `username`, renomeia `password_hash` e `password_changed_at`
para `pin_hash` e `pin_changed_at`, cria `auth_attempts`, esvazia
`login_attempts`, grava um `setup.code` novo e registra `pin_migration` em
`auth_events` quando havia conta. Chave da API, URL do MCP, permissões e
métricas ficam. O serviço volta à primeira execução.

### Estruturas de operações (`0003_operations`, spec 0031)

| Estrutura | Tipo | Campos | Chave e índices | Constraints |
| --- | --- | --- | --- | --- |
| `operations` | tabela | `id`, `edition`, `command`, `args`, `options`, `mode`, `plan_id`, `status`, `actor`, `plan`, `result`, `exit_code`, `created_at`, `started_at`, `finished_at`, `expires_at` | PK `id` (UUID v7); índice `operations_created` (`created_at`) | `mode` em `plan`, `run`; `status` em `planned`, `consumed`, `expired`, `running`, `succeeded`, `failed`, `cancelled`, `interrupted`; FK `plan_id` → `operations.id` (ON DELETE SET NULL); `command`, `args`, `options`, `plan` e `result` em JSON; `actor` em `session`, `key:<prefixo>` ou `mcp`; datas ISO 8601; plano vale 10 minutos |
| `operation_events` | tabela | `operation_id`, `seq`, `at`, `event` | PK (`operation_id`, `seq`), `WITHOUT ROWID` | FK `operation_id` → `operations.id` (ON DELETE CASCADE); `seq >= 1`; até 5.000 eventos por operação; `event` é a linha NDJSON do command |

Dono e retenção: o processo `service run` grava as duas tabelas pela API
(`shared/service/api/operations/store.ts`). Na subida, execuções que
ficaram `running` passam a `interrupted`; a cada ciclo do coletor as
operações com mais de 7 dias são apagadas com seus eventos
(`pruneOperations`). Nenhuma credencial é gravada nelas.

### Estruturas do Proxmox (`0007_proxmox_connections`, spec 0090)

| Estrutura | Tipo | Campos | Chave e índices | Constraints |
| --- | --- | --- | --- | --- |
| `proxmox_connections` | tabela | `name`, `mode`, `url`, `token_id`, `tls_verify`, `created_at`, `tested_at`, `version` | PK `name` | `mode` em `api` ou `local`; `tls_verify` em 0 ou 1, padrão 1; no modo `api`, `url` e `token_id` preenchidos; no modo `local`, os dois nulos |

Dono e retenção: a CLI, a API, a TUI e o MCP gravam pela mesma função
(`shared/proxmox/connections.ts`). A linha fica até a pessoa remover a
conexão. A tabela guarda só o identificador do token; o segredo fica no
cofre cifrado, na credencial `proxmox.<nome>`, e sai junto com a conexão.

### Estruturas de Máquinas por SSH (`0011_machines`, spec 0118)

| Estrutura | Tipo | Campos | Chave e índices | Constraints |
| --- | --- | --- | --- | --- |
| `machines` | tabela | `name`, `address`, `user`, `port`, `key_path`, `ssh_alias`, `tags`, `host_fingerprint`, `previous_address`, `last_state`, `last_checked_at`, `created_at`, `updated_at` | PK `name`; índice `idx_machines_address_port` (`lower(address)`, `port`) | `port` entre 1 e 65535 (padrão 22); `tags` JSON array; nenhuma coluna de segredo (`key_path` guarda apenas o caminho da chave privada) |
| `machine_origins` | tabela | `machine`, `kind`, `ref`, `imported_at` | PK (`machine`, `kind`, `ref`) | FK `machine` → `machines.name` (ON DELETE CASCADE); `kind` em `manual`, `ssh-config`, `tailscale`, `swarm`, `ansible`, `proxmox` |

Dono e retenção: a CLI, a API, a TUI e o MCP gravam por
`shared/machines/store.ts`. Cada máquina fica até a pessoa remover com
`--confirm-name`; só o último estado conhecido fica em `last_state`.

### Histórico de ações das Máquinas (`0012_machine_runs`, spec 0119)

| Estrutura | Tipo | Campos | Chave e índices | Constraints |
| --- | --- | --- | --- | --- |
| `machine_runs` | tabela | `id`, `machine`, `action`, `origin`, `started_at`, `finished_at`, `code`, `state`, `summary` | PK `id`; índices `idx_machine_runs_machine_started` (`machine`, `started_at DESC`) e `idx_machine_runs_started` (`started_at DESC`) | FK `machine` → `machines.name` (ON DELETE CASCADE); `origin` em `cli`, `tui`, `web`, `mcp`; `state` em `ok`, `failed`, `timeout`, `refused`, `skipped`, `cancelled`; `summary` limpo com até 4 KiB, sem saída completa nem segredo |

Dono e retenção: a CLI, a API, a TUI e o MCP gravam por
`shared/machines/runs.ts`. Linhas com mais de 90 dias e as acima de 5.000
são apagadas na gravação seguinte; remover a máquina apaga suas linhas junto.

Os demais dados do SetupVibe continuam em arquivos JSON e TOML de
`~/.setupvibe/` (estado, credenciais cifradas, configurações), validados por
`shared/state/schemas.ts`.
