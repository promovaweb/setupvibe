# Runtimes, Dockerfile e serviços

Referência da skill `specsfy-deploy` para empacotar a aplicação por runtime detectado em `deploy/deploy.json` e separar corretamente os processos no Docker Swarm.

## Detecção de runtime

`specsfy deploy detect` identifica o runtime por arquivos presentes no projeto, sem supor stack:

| Runtime em `deploy.json` | Arquivos que comprovam | Imagem final recomendada | Processos no stack |
| --- | --- | --- | --- |
| `laravel-php` | `artisan`, `composer.json` (`laravel/framework`) | PHP + extensões + Open Swoole (`laravel/octane`) | `app` (Octane Swoole), `worker` (`queue:work`), `scheduler` (`schedule:run` ou `schedule:work`) |
| `laravel-go` | `go.mod` (`go.laravel.com`) | Distroless ou Alpine enxuta com binário estático | `app` (HTTP), `worker` (`queue:work`), `scheduler` (`schedule:run` ou `schedule:work`) |
| `laravel-rust` | `Cargo.toml` (`laravel-rust`) | Debian slim enxuta com binário `release` | `app` (HTTP), `worker` (`queue:work`), `scheduler` (`schedule:run` ou `schedule:work`) |
| `node` | `package.json` + lockfile | Node slim/alpine com apenas produção e build compilado | `app` (HTTP) e workers opcionais conforme manifest |
| `other` | Manifest próprio do projeto | Multi-stage mínimo conforme linguagem | Definidos explicitamente em `deploy.json` |

## Laravel em PHP (Octane + Open Swoole)

1. Use build multi-stage: um estágio para compilar assets (`vite build`), outro para `composer install --no-dev --optimize-autoloader` e o estágio final apenas com PHP, extensões necessárias e `openswoole`.
2. Execute o servidor HTTP com `php artisan octane:start --server=swoole --host=0.0.0.0 --port=8000`.
3. Separe os três processos em serviços distintos usando a mesma imagem:
   - `app`: servidor HTTP Octane com Open Swoole;
   - `worker`: `php artisan queue:work --sleep=3 --tries=3 --max-time=3600`;
   - `scheduler`: `php artisan schedule:work` (ou loop controlado com `schedule:run`).
4. Gere caches de configuração e rotas no entrypoint em runtime, nunca no build, pois segredos e variáveis vêm de `/run/secrets/` e do ambiente do Swarm.
5. Configure o `HEALTHCHECK` apontando para o endpoint real de saúde (por exemplo `/up` ou `/health`).

## Laravel for Go

1. Compile o binário em estágio builder com `CGO_ENABLED=0` (quando o driver permitir) e `go build -trimpath -ldflags="-s -w" -o /out/app .`, aproveitando `--mount=type=cache` para o cache de módulos e build do Go.
2. Compile os assets do frontend em estágio Node separado quando houver Inertia/Vite e copie o resultado para a imagem final.
3. Copie apenas o binário, certificados CA e assets públicos para uma imagem final `gcr.io/distroless/static` ou `alpine` com usuário não root.
4. Use a mesma imagem para os três serviços do stack:
   - `app`: executa o binário no modo HTTP;
   - `worker`: executa o binário com subcomando `queue:work`;
   - `scheduler`: executa o binário com subcomando `schedule:run` ou `schedule:work`.
5. Rode migrations em container descartável ou réplica dedicada com `migrate --force` antes de promover o rollout.

## Laravel for Rust

1. Compile o binário em estágio builder com `cargo build --release --locked`, separando o cache de dependências (`Cargo.toml` e `Cargo.lock` copiados antes de `src/`).
2. Copie o binário compilado e os assets do frontend para uma imagem final `debian:bookworm-slim` (compatível com a glibc do builder) com usuário não root e `ca-certificates`.
3. Use a mesma imagem para os três serviços do stack:
   - `app`: servidor HTTP;
   - `worker`: `queue:work`;
   - `scheduler`: `schedule:run` ou `schedule:work`.
4. Confira as features ativas no `Cargo.toml` (`database-postgres`, `redis`, etc.) para incluir apenas as bibliotecas de runtime realmente necessárias na imagem final.

## Node e outras stacks

1. Instale dependências a partir do lockfile (`npm ci`, `pnpm install --frozen-lockfile` ou `bun install --frozen-lockfile`) em estágio de build.
2. Copie apenas o bundle compilado e dependências de produção para o estágio final.
3. Use `ENTRYPOINT`/`CMD` em forma exec (`["node", "dist/server.js"]`) para que o processo receba `SIGTERM` corretamente no shutdown do Swarm.

## Conferência obrigatória com o binário

- Rode `specsfy deploy dockerfile explain` após criar ou editar o `Dockerfile` e corrija cada alerta de segurança ou cache.
- Rode `specsfy deploy build --tag <versao>` e, em caso de falha, inspecione `specsfy deploy builds log <id>` focando na primeira linha de erro marcada.
- Rode `specsfy deploy image layers <tag>` para conferir o tamanho por camada e garantir que compiladores, `.git`, `.env` e caches temporários não entraram na imagem final.
