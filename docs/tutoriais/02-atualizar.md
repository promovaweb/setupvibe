# Tutorial: atualizar o SetupVibe 2

Atualizar o SetupVibe tem duas partes: trocar o binário e aplicar as versões
que a lista nova fixa. Este tutorial percorre as duas, mostra como atualizar um
item sozinho e o que fazer quando uma atualização deixa algo quebrado.

## O que você vai conseguir

No fim, você sabe:

- consultar a versão do binário e a versão disponível no canal;
- trocar o binário pela release mais nova, com checksum conferido;
- ver quais itens mudaram de versão fixada;
- atualizar um item ou toda a seleção;
- conferir o resultado com `check` e `doctor`;
- voltar a uma versão anterior quando precisar.

## O que precisa antes

- O SetupVibe já instalado, com o `init` concluído. Se ainda não instalou, siga
  o [tutorial de instalação](01-instalar.md).
- A conta que instalou o binário. Quando ele está em `/usr/local/bin`, a troca
  precisa de permissão de escrita nesse diretório.
- Terminal com acesso a `github.com`. O `upgrade` baixa o binário do release.
- Uma cópia da seleção atual, se a máquina tem itens que você não quer perder:

```bash
setupvibe linux config export selecao-antes.json
```

O arquivo não carrega credencial e serve para repetir a seleção noutra máquina
ou conferir o que mudou depois.

## Passo 1. Veja o que está instalado

Comece pela versão e pela plataforma:

```bash
setupvibe --version
setupvibe linux about
```

```text
setupvibe 2.0.0-dev.101
```

```text
SetupVibe Linux v2.0.0-dev.101
Development environment on Linux with a graphical session: Debian, Ubuntu, Linux Mint and Zorin.

Binary

  Executable  /home/ana/.local/bin/setupvibe
  Runtime     Bun 1.4.5
  Platform    linux-x64
  System      Debian GNU/Linux 13 (trixie) · x64 · remote-headless
  Data        /home/ana/.setupvibe
```

O campo `Platform` importa: o `upgrade` baixa o binário daquela combinação de
sistema e arquitetura.

Depois, confira a seleção e o estado de cada item:

```bash
setupvibe linux list --check
```

`list` mostra a versão fixada e o estado; com `--check`, roda também a
verificação de cada item selecionado. Um item `outdated` é o que o `update`
vai trocar.

## Passo 2. Veja se há versão nova do binário

```bash
setupvibe linux upgrade --check
```

```text
✓ setupvibe 2.0.0-dev.101 is the latest stable release.
```

Quando existe uma versão nova, a saída aponta o comando:

```text
↑ 2.0.0-dev.101 → 2.0.0-dev.101. Run: setupvibe upgrade
```

O canal vem de `config.json` e pode ser trocado só nesta execução:

```bash
setupvibe linux upgrade --check --channel beta
```

O canal `beta` serve para testar uma versão antes da estável.

## Passo 3. Atualize o binário

```bash
setupvibe linux upgrade
```

```text
✓ setupvibe 2.0.0-dev.101 → 2.0.0-dev.101 (/home/ana/.local/bin/setupvibe); signature verified with cosign.
```

A conferência é a mesma do instalador: o `SHA256SUMS` e, quando o `cosign`
existe, a assinatura Sigstore daquele arquivo. Uma assinatura divergente
interrompe a troca e o binário antigo continua no lugar. Sem permissão de
escrita no diretório, o comando sai com 7, `PERMISSION`.

Se o binário roda como serviço nas edições Remote, Linux, Omarchy ou Server, o
processo em execução continua com a versão antiga até reiniciar. O `service
status` informa a versão em disco e o comando de reinício:

```bash
setupvibe linux service status
sudo systemctl restart setupvibe
```

Numa conta comum, o próprio `status` mostra `sudo systemctl restart setupvibe`.

## Passo 4. Veja o que mudou nos itens

O `update` não consulta a internet. Ele compara a seleção com a lista do
binário que está rodando e mostra só os itens cuja versão fixada mudou. Rode o
plano primeiro:

```bash
setupvibe linux update --dry-run
```

Quando nada mudou, a saída é curta:

```text
✓ Every selected item matches the inventory.
```

Quando há itens novos, o plano lista cada um com a versão de origem e a de
destino. Leia antes de aplicar: a versão de destino é a que este binário fixa,
não a última do fornecedor.

## Passo 5. Atualize um item

Para tratar um item por vez, nomeie o id:

```bash
setupvibe linux update node --dry-run
setupvibe linux update node
setupvibe linux check node
```

`check` confirma que o item ficou na versão fixada e responde com 0 quando
confere. Um item instalado com `install --external` não entra no `update`; ele
é atualizado pela própria ferramenta ou por um novo `install --external`.

## Passo 6. Atualize todos

```bash
setupvibe linux update
```

Cada item é atualizado e conferido. O resultado completo fica em
`~/.setupvibe/logs/`, com um evento por linha. Os exit codes que importam:

| Exit code | Situação | Próxima ação |
| --- | --- | --- |
| 0 | tudo atualizado e conferido | abrir um shell novo |
| 10 `PARTIAL` | parte dos itens falhou | leia o log e o `doctor` |
| 12 `ROOT` | execução como root numa edição que recusa | rode como a sua conta |
| 13 `SUDO_PASSWORD` | o sudo pede senha sem terminal | rode no terminal ou crie a regra com `user nopasswd <conta>` |
| 30 `LOCKED` | outra execução em andamento | espere o processo terminar |

Na edição `windows`, `update` responde com 11, `UNSUPPORTED_SYSTEM`, porque o
adaptador ainda não atualiza o kit. Atualize o item pelo provedor de origem
(WinGet, Chocolatey, capability do Windows ou npm) e confirme com
`setupvibe windows check`. Na `wsl`, o `update` existe dentro da distro, com
`setupvibe remote update`.

## Passo 7. Confira com `check` e `doctor`

```bash
setupvibe linux check
setupvibe linux doctor
```

`check` responde 0 quando todos os itens selecionados conferem e 10 quando
algum falha. `doctor` olha a máquina inteira: runtime, estado, pré-requisitos,
itens e restos do SetupVibe 1. `✓` é aprovado, `!` é aviso e `✗` é problema.

Um achado `fail` faz o `doctor` sair com 3, `CONFIG`, mesmo que os outros
estejam aprovados. Leia o texto ao lado do símbolo antes de tratar o código
como falha de configuração.

Para corrigir o que é seguro, use:

```bash
setupvibe linux doctor --fix --dry-run
setupvibe linux doctor --fix
```

O `--fix` cria `~/.local/bin`, corrige o modo da pasta de estado e reescreve o
bloco do shell. O que exige uma escolha sua fica listado com o comando que
resolve.

## Voltar atrás quando algo falha

O `upgrade` substitui o binário e não guarda o anterior. Para voltar, reinstale
a versão que funcionava e reinstale os itens afetados com ela.

1. Reinstale o binário na versão anterior, baixando o instalador de novo:

```bash
curl --proto '=https' --tlsv1.2 -fL -o install.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_VERSION=2.0.0-dev.101 sh install.sh --edition linux
```

1. Reinstale o item com a versão fixada pelo binário reinstalado:

```bash
setupvibe linux install node --force
setupvibe linux check node
```

O `--force` reinstala a versão fixada pelo binário que está rodando, mesmo que
o item já passe na verificação. Um item que vem de pacote do sistema pode
recusar uma versão anterior no gerenciador; nesse caso, siga a saída e o
tópico de problemas da edição.

1. Se a falha veio do bloco do shell, restaure a cópia original. O `shell
apply` guarda o arquivo anterior em `~/.setupvibe/backups/` antes da primeira
alteração:

```bash
ls ~/.setupvibe/backups/
```

1. Se a máquina ficou num estado que você não consegue explicar, anexe o
relatório do `doctor` às últimas linhas do log antes de mexer de novo:

```bash
setupvibe linux report --output report.md
tail -n 40 ~/.setupvibe/logs/*.log
```

O relatório mascara valores de variáveis sensíveis. Ele não substitui o log
completo quando o problema depende de detalhe.

1. Como último recurso, `self uninstall` remove os blocos do shell, a regra de
sudo, os binários e os arquivos de estado em `~/.setupvibe/`. Os backups e os
dados do Portainer ficam; com `--keep-data`, sai apenas a pasta `shell`.

```bash
setupvibe linux self uninstall --dry-run
setupvibe linux self uninstall --keep-data --yes
```

## Quem vem do SetupVibe 1

Numa máquina preparada pelo SetupVibe 1, o `migrate` converte o shell e mantém
as suas linhas. Atualizar o binário não apaga o que a versão antiga deixou.

```bash
setupvibe linux system
setupvibe linux migrate --dry-run
```

O `system` mostra o achado e o `doctor` repete com o comando que resolve. O
plano do `migrate` lista os arquivos que mudam e as duplicidades encontradas;
leia antes de executar:

```bash
setupvibe linux migrate
setupvibe linux migrate --remove-legacy go,rbenv
```

Sem terminal, informe em `--remove-legacy` o que pode sair, ou use `all`. O
Linuxbrew fica, porque outras fórmulas podem depender dele. No fim, o
`config.json` registra `migratedFromV1`.

No Omarchy, que não tem `migrate`, use `setupvibe omarchy list` e
`setupvibe omarchy shell apply`. Na `wsl`, use
`setupvibe remote migrate` dentro da distro. O capítulo
[Vindo do SetupVibe 1](../user/10-vindo-do-setupvibe-1.md) mostra o que cada
rastro significa e o que conferir depois.

## Problemas comuns

| Saída | Causa provável | O que fazer |
| --- | --- | --- |
| `is the latest stable release` | não há versão nova | nada a fazer |
| exit code 5 `NETWORK_OR_API` | rede, proxy ou `version.json` fora do ar | confira a conexão e repita |
| exit code 7 `PERMISSION` | sem escrita no diretório do binário | rode com permissão ou reinstale na sua pasta |
| exit code 3 `CONFIG` no `doctor` | um achado `fail` | leia o texto e aplique o comando indicado |
| `Every selected item matches the inventory` | nenhum item mudou de versão fixada | o binário novo não trouxe versão nova |
| exit code 10 `PARTIAL` | parte dos itens falhou | leia `~/.setupvibe/logs/` e o `report` |
| `update` sai com 11 no Windows | a edição ainda não atualiza o kit | use o provedor do item e confirme com `check` |
| `Running from source` no `upgrade` | o binário foi chamado por um script, não compilado | use o executável instalado |

## Para onde ir depois

- [Manutenção](../user/06-manutencao.md): `doctor`, `report`, logs, exportação
  da seleção e remoção.
- [Itens e versões fixadas](../user/03-itens-e-versoes.md): o que a versão de
  um item significa e quando o `update` age.
- [Instalação automática](../user/02-instalacao-automatica.md): repetir a
  seleção com `config import` e `auto --config`.
- [Vindo do SetupVibe 1](../user/10-vindo-do-setupvibe-1.md): a migração
  completa.
- [Tutorial: instalar o SetupVibe 2](01-instalar.md): o roteiro de uma máquina
  nova.
- O guia da sua edição em [edicoes/](../edicoes/README.md), com os problemas comuns
  daquele sistema.
