# TypeScript

<!-- setupvibe:catalog:start -->

**TypeScript**: Compilador TypeScript para Node.js.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `windows` | `7.0.2` | `exact` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `windows` | `config` | `npm-global` | - | - |

- **Dependências:** [Node.js](./node.md)
- **Verificação:** `tsc --version` (saída esperada: `7.0.2`)
- **Kits:** Nenhum.
- **Links oficiais:** [Site oficial](https://www.typescriptlang.org/)

<!-- setupvibe:catalog:end -->

## O que é

O TypeScript adiciona checagem estática de tipos ao JavaScript e fornece o compilador `tsc`. Ele entra no kit nativo da edição `windows` na versão exata `7.0.2` para que você possa validar e compilar código TypeScript diretamente no host Windows sem depender de instalação manual.

## Como o SetupVibe instala

O item `typescript` existe apenas na edição `windows` (`method: config`, ação `npm-global`, `policy: exact`), exigindo antes [Node.js](node.md):

- Localiza o `npm-cli.js` ao lado do shim `npm.cmd` da instalação ativa do Node.js e executa `node <npm-cli.js> install --global --ignore-scripts typescript@7.0.2`, evitando que o `cmd.exe` reinterprete argumentos.
- Não pede elevação administrativa.

O `verify` executa `tsc --version` (esperando `7.0.2`). Numa segunda execução, se `tsc.cmd` já responder com `7.0.2`, o passo é pulado.

```powershell
setupvibe windows show typescript
setupvibe windows auto --dry-run
```

## Onde ficam os arquivos

- **Shims globais do npm:** `%AppData%\npm\tsc.cmd` e `%AppData%\npm\tsserver.cmd`.
- **Pacote instalado:** `%AppData%\npm\node_modules\typescript\`.

## Guia prático

Confira a versão instalada do compilador `tsc`:

```powershell
tsc --version
```

Gere um arquivo `tsconfig.json` inicial em um projeto:

```powershell
tsc --init
```

Faça apenas a verificação de tipos sem gravar arquivos `.js`:

```powershell
tsc --noEmit
```

Compile o projeto de acordo com o `tsconfig.json`:

```powershell
tsc
```

## Configuração

A configuração do TypeScript é feita por projeto em `tsconfig.json`. O SetupVibe não cria nem altera `tsconfig.json`, e nenhuma chave de `settings.json` modifica esse item.

## Remover

Na edição `windows`, o `remove` sai com código 11 indicando o provedor de origem. Para desinstalar o TypeScript global manualmente no Windows, use o `npm`:

```powershell
npm uninstall --global typescript
```

## Problemas comuns

- **`tsc` não é encontrado após a instalação:** `%AppData%\npm` pode não estar no `PATH` da sessão atual do PowerShell. Abra um novo terminal ou confira com `$env:Path -split ';' | Select-String npm`.
- **Versão divergente de `7.0.2` no `check`:** outra versão global do TypeScript já estava instalada. Rode `setupvibe windows auto` ou atualize diretamente com `npm install --global typescript@7.0.2`.

## Links

- [Site oficial](https://www.typescriptlang.org/)
- [Documentação do TypeScript](https://www.typescriptlang.org/docs/)
- Itens relacionados: [Node.js](node.md)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [Windows CLI](../../../platforms/windows/docs/cli.md)

Voltar para [Linguagens](README.md) ou para a [documentação principal](../../README.md).
