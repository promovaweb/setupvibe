# Astro Sites

<!-- setupvibe:catalog:start -->

**Astro Sites**: Ambiente para criar, validar e publicar sites em Astro na Cloudflare com Node.js, pnpm, Astro CLI, Cloudflare CLI e Playwright Chromium.

- **Edições:** `linux`, `remote`, `macos`, `omarchy`

| Ordem | Item | Categoria | Edições |
| --- | --- | --- | --- |
| 1 | [Node.js](../itens/languages/node.md) | Linguagens | `linux`, `remote`, `macos`, `omarchy` |
| 2 | [pnpm](../itens/languages/pnpm.md) | Linguagens | `linux`, `remote`, `macos`, `omarchy` |
| 3 | [Astro CLI](../itens/languages/astro.md) | Linguagens | `linux`, `remote`, `macos`, `omarchy` |
| 4 | [Cloudflare CLI](../itens/devops/cloudflare-cli.md) | DevOps | `linux`, `remote`, `macos`, `omarchy` |
| 5 | [Playwright Chromium](../itens/terminal/playwright-chromium.md) | Ferramentas de terminal | `linux`, `remote`, `macos`, `omarchy` |

<!-- setupvibe:catalog:end -->

## Para quem é

O kit `astro-sites` prepara a máquina para criar, testar e publicar sites em Astro na Cloudflare. Ele junta Node.js LTS, pnpm, Astro CLI (`astro`), Cloudflare CLI (`cf`) e Playwright Chromium headless, sem instalar Astrofy nem PageSpeedfy.

É indicado para quem constrói sites estáticos, blogs, documentações ou landing pages em Astro nas edições `linux`, `remote`, `macos` ou `omarchy`.

## Antes de começar

- **Edições aceitas:** `linux`, `remote`, `macos` e `omarchy`.
- **Pré-requisito do SetupVibe:** execute `setupvibe <edição> init` antes de instalar o kit para garantir o `mise` e o diretório `~/.setupvibe/`.
- **Conta Cloudflare:** a publicação usa `cf login` com a sua conta da Cloudflare; a instalação do kit não pede nem armazena credenciais.
- **Permissões:** nenhum dos cinco itens exige `sudo`; os binários ficam no espaço do usuário.

## Passo a passo

Os exemplos abaixo usam `linux`. Troque `linux` por `remote`, `macos` ou `omarchy` conforme a sua máquina.

### 1. Inspecione o kit e simule a instalação

```bash
setupvibe linux bundle show astro-sites
setupvibe linux bundle install astro-sites --dry-run
```

O plano lista os cinco itens na ordem de instalação (`node`, `pnpm`, `astro`, `cloudflare-cli` e `playwright-chromium`).

### 2. Instale o kit

```bash
setupvibe linux bundle install astro-sites
```

Se não precisar do navegador headless para testes visuais ou geração de PDFs, exclua `playwright-chromium`:

```bash
setupvibe linux bundle install astro-sites --exclude playwright-chromium
```

### 3. Abra um shell novo

Abra uma nova sessão de terminal ou rode `exec zsh` para carregar os shims do `mise` (ou os links em `~/.local/bin` na Omarchy) no `PATH`.

### 4. Crie o site Astro e rode localmente

```bash
pnpm create astro meu-site
cd meu-site
astro dev
```

O comando `pnpm create astro` monta a estrutura inicial do projeto e instala as dependências. Em seguida, `astro dev` sobe o servidor local com recarregamento automático em `http://localhost:4321`.

### 5. Gere o build de produção

```bash
astro check
astro build
```

`astro check` valida tipos e componentes `.astro`, e `astro build` gera o site pronto em `dist/`.

### 6. Publique na Cloudflare com o CLI

Autentique a sua conta Cloudflare e publique o projeto com o `cf`:

```bash
cf login
cf pages deploy dist
```

Consulte `cf --help` para configurar o nome do projeto, Workers ou domínios personalizados na sua conta.

### Pela TUI e pela interface web

- **Na TUI:** abra `setupvibe`, entre em **Inventário** (`1`), escolha o cartão **Astro Sites** e pressione `Enter`. Pressione `i` para revisar o plano e confirmar.
- **Na interface web** (`linux`, `remote` e `omarchy`): acesse **Inventário** (`/inventory`) na aba **Kits**, clique em **Detalhes** no cartão **Astro Sites** (`/inventory/kit-astro-sites`) e clique em **Instalar**.

## Conferir

Confirme o estado do inventário e as versões instaladas:

```bash
setupvibe linux check
setupvibe linux doctor
node -v
pnpm -v
astro --version
cf --version
```

## Remover

Remova os itens específicos do kit com prévia antes da execução:

```bash
setupvibe linux remove astro cloudflare-cli playwright-chromium --dry-run
setupvibe linux remove astro cloudflare-cli playwright-chromium
```

`node` e `pnpm` permanecem na máquina por padrão se forem usados pelo perfil `essencial` ou por outros kits.

## Problemas comuns

- **`astro` ou `cf` não encontrado após a instalação:** o shell atual ainda não leu os shims do `mise` (ou `~/.local/bin` na Omarchy). Abra um novo terminal ou rode `exec zsh`, e confirme com `which astro cf`.
- **`cf` recusa o deploy por falta de autenticação:** rode `cf login` (ou configure o token de API da Cloudflare conforme `cf --help`) antes de publicar.
- **Falha ao lançar o Playwright Chromium em servidor sem bibliotecas gráficas:** rode `setupvibe linux check` e `setupvibe linux doctor` para conferir se o binário em `~/.setupvibe/playwright` está completo.
