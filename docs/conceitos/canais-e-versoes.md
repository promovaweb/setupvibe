# Canais e versões

O SetupVibe 2 publica releases na branch `v2` e mantém o arquivo `version.json` na raiz do repositório como fonte única da versão mais recente e da versão mínima de cada canal. Tanto os instaladores (`install.sh`, `install-server.sh`, `install.ps1`) quanto a checagem de atualização e o command `upgrade` leem esse arquivo.

## Os dois canais em `version.json`

| Canal | Uso | Exemplo de seleção |
| --- | --- | --- |
| `stable` | Canal padrão dos instaladores e do `upgrade`. | `SETUPVIBE_CHANNEL=stable` |
| `beta` | Pré-releases de desenvolvimento (`2.0.0-dev.N`) para testar recursos novos antes da estabilização. | `SETUPVIBE_CHANNEL=beta` |

Cada canal em `version.json` declara três campos:

- `version`: versão mais recente publicada no canal (por exemplo `2.0.0-dev.102`).
- `minimum`: versão mínima suportada antes de o binário alertar que a atualização é necessária.
- `changelog`: endereço do `CHANGELOG.md` na branch `v2`.

## Escolha de versão na instalação e no `upgrade`

Durante a instalação, você escolhe o canal com `SETUPVIBE_CHANNEL` ou fixa uma tag exata com `SETUPVIBE_VERSION` (sem o prefixo `v`, por exemplo `2.0.0-dev.102`). Se `SETUPVIBE_VERSION` for informada, ela vence o canal.

Com o binário já instalado, use `upgrade` para verificar ou trocar de versão:

```bash
setupvibe linux upgrade --check
setupvibe linux upgrade --dry-run
setupvibe linux upgrade --channel beta --dry-run
setupvibe linux upgrade --version 2.0.0-dev.102 --dry-run
```

Antes de substituir o executável, o `upgrade` baixa `SHA256SUMS` da release, confere o hash SHA-256 do binário e, quando `cosign` está presente, verifica a assinatura keyless Sigstore (`SHA256SUMS.sigstore.json`) emitida pelo workflow `.github/workflows/v2.yml`.

## Aviso automático de atualização

Ao executar commands no terminal, o SetupVibe consulta o cache local da checagem de versão em `~/.setupvibe/` para avisar quando há uma versão mais nova no canal ativo, sem bloquear o comando atual. Em ambientes com proxy ou CA corporativa, o download respeita as variáveis de rede configuradas (`SETUPVIBE_CA_FILE`, `SETUPVIBE_CACHE_DIR` e proxy HTTP/HTTPS).

## Política de versão do inventário

A versão do binário `setupvibe` é independente da versão de cada item instalado. Cada item do inventário declara a própria política (`exact`, `series`, `minimum`, `commit`, `repository`, `distro`, `managed` ou `system`), descrita em [Perfis e inventário](perfis-e-inventario.md).

## Onde continuar

- Consulte as options e os exit codes de `upgrade` no [índice de commands](../comandos/README.md#upgrade).
- Veja como instalar uma versão específica em [Instalação rápida](../comecar/instalacao-rapida.md).

Voltar para [Conceitos](README.md) ou para a [documentação principal](../README.md).
