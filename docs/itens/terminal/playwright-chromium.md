# Playwright Chromium

<!-- setupvibe:catalog:start -->

**Playwright Chromium**: Navegador headless para capas e PDFs de ebooks.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `1.63.0` | `exact` | padrão | `essencial`, `remoto` |
| `macos` | `1.63.0` | `exact` | padrão | `essencial`, `remoto` |
| `omarchy` | `1.63.0` | `exact` | padrão | `essencial`, `remoto` |
| `linux` | `1.63.0` | `exact` | padrão | `essencial`, `remoto` |
| `server` | `1.63.0` | `exact` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `config` | `playwright-chromium` | - | - |
| `debian` | `config` | `playwright-chromium` | - | - |
| `mint` | `config` | `playwright-chromium` | - | - |
| `zorin` | `config` | `playwright-chromium` | - | - |
| `arch` | `config` | `playwright-chromium` | - | - |
| `omarchy` | `config` | `playwright-chromium` | - | - |
| `bluefin` | `config` | `playwright-chromium` | - | - |
| `macos` | `config` | `playwright-chromium` | - | - |
| `wsl` | `config` | `playwright-chromium` | - | - |

- **Dependências:** [Node.js](../languages/node.md)
- **Verificação:** `node -e "const p=require('path').join(require('os').homedir(),'.setupvibe','playwright','node_modules','playwright');require(p).chromium.launch().then(async b=>{try{await (await b.newPage()).pdf()}finally{await b.close()}}).then(()=>console.log(require(p+'/package.json').version)).catch(e=>{console.error(e);process.exit(1)})"` (saída esperada: `1.63.0`)
- **Kits:** [Astro Sites](../../kits/astro-sites.md), [Documentos](../../kits/documents.md)
- **Links oficiais:** [Site oficial](https://playwright.dev/), [Documentação oficial](https://playwright.dev/docs/intro)

<!-- setupvibe:catalog:end -->

## O que é

O item `playwright-chromium` instala o pacote `playwright` em um prefixo privado (`~/.setupvibe/playwright`) junto com o navegador Chromium sem janela (headless) compatível com essa versão. Ele faz parte do kit [Documentos](../../kits/documents.md) para renderizar capas, mockups, capturas e páginas em PDF com precisão de navegador.

## Como o SetupVibe instala

O item usa o método `config` (ação `playwright-chromium` em `shared/auto/plan.ts`) na versão exata `1.63.0` em todas as edições suportadas (`linux`, `remote`, `macos`, `omarchy` e `server`) e exige `node` em `requires` (instalado antes dele):

1. **Dependências gráficas do sistema:**
   - **Debian, Ubuntu, Mint, Zorin e WSL:** o comando do Playwright recebe `--with-deps` para instalar as bibliotecas do sistema via APT (pede sudo).
   - **Arch Linux e Omarchy:** antes do Playwright, o SetupVibe instala o pacote nativo `chromium` (`pacman -S --needed --noconfirm chromium` com sudo no Arch, ou `omarchy pkg add chromium` sem sudo na Omarchy), porque `--with-deps` do Playwright suporta apenas APT.
   - **macOS e Bluefin:** executa o instalador do Playwright sem `--with-deps` e sem sudo.
2. **Prefixo privado do Playwright:** roda `mise exec -- npm install --prefix ~/.setupvibe/playwright --no-audit --no-fund --no-save playwright@1.63.0`.
3. **Download do Chromium:** roda `mise exec -- node ~/.setupvibe/playwright/node_modules/playwright/cli.js install [--with-deps] chromium`, baixando a revisão exata do Chromium no cache do usuário.

A verificação executa um script Node que importa `~/.setupvibe/playwright/node_modules/playwright`, inicia o Chromium com `chromium.launch()`, gera um PDF em memória com `page.pdf()` e imprime a versão `1.63.0`. Numa segunda execução, se a verificação já passa, o passo é pulado automaticamente, salvo com `--force`.

```bash
setupvibe linux install playwright-chromium --dry-run
```

## Onde ficam os arquivos

- **Prefixo privado do Playwright (todas as edições):** `~/.setupvibe/playwright/node_modules/playwright/`.
- **Cache do navegador Chromium:** `~/.cache/ms-playwright/` no Linux/WSL e `~/Library/Caches/ms-playwright/` no macOS.
- **Pacote nativo complementar (Arch e Omarchy):** bibliotecas e binário do pacote `chromium` do sistema em `/usr/lib/chromium/`.

## Guia prático

Confira se o prefixo privado está instalado:

```bash
ls ~/.setupvibe/playwright
```

Teste se o Chromium abre e fecha sem erros em modo headless:

```bash
node -e "require(require('os').homedir()+'/.setupvibe/playwright/node_modules/playwright').chromium.launch().then(async b=>{console.log('ok');await b.close()})"
```

Gere um PDF a partir de uma página HTML local usando o Playwright instalado pelo SetupVibe:

```bash
node -e "const {chromium}=require(require('os').homedir()+'/.setupvibe/playwright/node_modules/playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.setContent('<h1>Teste</h1>');await p.pdf({path:'saida.pdf'});await b.close()})()"
```

Reinstale o navegador e confira o status pelo SetupVibe quando atualizar o sistema:

```bash
setupvibe linux check
```

## Configuração

O SetupVibe fixa a versão do `playwright` no prefixo `~/.setupvibe/playwright` e não grava arquivo de configuração adicional nem define chaves específicas para este item. O caminho do cache dos navegadores pode ser sobrescrito por `PLAYWRIGHT_BROWSERS_PATH` se você precisar apontar para outra pasta.

## Remover

Simule a remoção antes de aplicar:

```bash
setupvibe linux remove playwright-chromium --dry-run
```

Como o item usa o método `config` (gerenciado por módulo próprio, não por gerenciador de pacotes simples), `setupvibe <edição> remove playwright-chromium` recusa a remoção automática e orienta remover manualmente. Para apagar os arquivos instalados por este item, remova `~/.setupvibe/playwright` e o cache em `~/.cache/ms-playwright` (ou `~/Library/Caches/ms-playwright` no macOS).

## Problemas comuns

- **Erro ao abrir o Chromium por falta de biblioteca compartilhada (`libnss3.so`, `libgbm.so`, `libasound.so`):** as dependências do sistema não foram instaladas. No Debian/Ubuntu, rode `setupvibe linux install playwright-chromium --force` (que passa `--with-deps` com sudo). No Arch/Omarchy, confirme se o pacote `chromium` está instalado.
- **Erro `Executable doesn't exist` ao chamar `chromium.launch()`:** o cache em `~/.cache/ms-playwright` foi limpo ou pertence a outra versão do Playwright. Confirme com `setupvibe linux check` e reinstale com `setupvibe linux install playwright-chromium --force`.
- **Falha porque o `node` não está disponível:** o item depende de `node`. Confirme com `node --version` ou instale primeiro com `setupvibe linux install node`.

## Links

- [Site oficial do Playwright](https://playwright.dev/)
- [Documentação do Playwright](https://playwright.dev/docs/intro)
- [Repositório oficial do Playwright](https://github.com/microsoft/playwright)
- Kit: [Documentos](../../kits/documents.md)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md), [mise](../../conceitos/mise.md)
- Referência de commands: [`install` (Linux)](../../../linux/docs/cli.md#bin-install), [`check` (Linux)](../../../linux/docs/cli.md#bin-check)

Voltar para [Ferramentas de terminal](README.md) ou para a [documentação principal](../../README.md).
