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
- **Kits:** [Documentos](../../kits/documents.md)
- **Links oficiais:** [Site oficial](https://playwright.dev/), [Documentação oficial](https://playwright.dev/docs/intro)

<!-- setupvibe:catalog:end -->

## O que é

<!-- escrever -->

## Como o SetupVibe instala

<!-- escrever -->

## Onde ficam os arquivos

<!-- escrever -->

## Guia prático

<!-- escrever -->

## Configuração

<!-- escrever -->

## Remover

<!-- escrever -->

## Problemas comuns

<!-- escrever -->

## Links

<!-- escrever -->
