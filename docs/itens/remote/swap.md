# Swap file

<!-- setupvibe:catalog:start -->

**Swap file**: Cria um arquivo de swap em máquinas com pouca memória.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `system` | `system` | opcional | `remoto` |
| `linux` | `system` | `system` | opcional | `remoto` |
| `server` | `system` | `system` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `config` | `swapfile` | - | - |
| `debian` | `config` | `swapfile` | - | - |
| `mint` | `config` | `swapfile` | - | - |
| `zorin` | `config` | `swapfile` | - | - |
| `arch` | `config` | `swapfile` | - | - |
| `bluefin` | `config` | `swapfile` | - | - |

- **Dependências:** Nenhuma.
- **Verificação:** `swapon --show`
- **Kits:** Nenhum.
- **Links oficiais:** [Site oficial](https://github.com/promovaweb/setupvibe)

<!-- setupvibe:catalog:end -->

## O que é

O item `swap` cria e ativa automaticamente um arquivo de swap (`/swapfile`) em máquinas Linux com pouca RAM, evitando que compilações (como PHP ou Rust) ou agentes de código sejam encerrados pelo OOM Killer. Ele integra o perfil `remoto` em `remote` e `linux` e está disponível como opcional na `server`.

## Como o SetupVibe instala

- **Ubuntu, Debian, Mint, Zorin, Arch e Bluefin (`remote`, `linux`, `server`):** usa o método `config` (`swapfile`) com sudo.
- **Regra de tamanho no `auto`:** o SetupVibe calcula o tamanho pela RAM total da máquina:
  - menos de 2 GB de RAM: cria `/swapfile` de **2 GB**;
  - entre 2 GB e menos de 4 GB de RAM: cria `/swapfile` de **4 GB**;
  - 4 GB ou mais de RAM: não cria arquivo de swap (retorna zero passos).
- **O que o SetupVibe grava no sistema:** quando precisa criar o swap, executa `sudo fallocate -l <tamanho>G /swapfile`, `sudo chmod 0600 /swapfile`, `sudo mkswap /swapfile`, `sudo swapon /swapfile` e acrescenta `/swapfile none swap sw 0 0` em `/etc/fstab` (somente se ainda não existir uma linha para `/swapfile`).
- **Idempotência e verificação:** o passo tem `skipIf` conferindo `swapon --show=NAME --noheadings`: se já existir qualquer swap ativo (partição, zram ou arquivo), nada é criado. O `verify` executa `swapon --show`.

```bash
setupvibe remote install swap --dry-run
```

## Onde ficam os arquivos

- **Arquivo de swap:** `/swapfile` (permissão `0600`, dono `root:root`).
- **Montagem permanente no boot:** linha `/swapfile none swap sw 0 0` em `/etc/fstab`.

## Guia prático

Confira os dispositivos e arquivos de swap ativos:

```bash
swapon --show
```

Veja o uso consolidado de RAM e swap:

```bash
free -h
```

Confira a entrada persistente em `/etc/fstab`:

```bash
grep swapfile /etc/fstab
```

Veja o valor atual de `vm.swappiness` (quanto menor, mais o kernel prioriza RAM antes de usar swap):

```bash
sysctl vm.swappiness
```

## Configuração

O SetupVibe grava apenas `/swapfile` e a linha `/swapfile none swap sw 0 0` em `/etc/fstab`, sem alterar `vm.swappiness` nem outras chaves de `sysctl`.

## Remover

```bash
setupvibe remote remove swap --dry-run
```

Por ser um item de método `config`, `remove` não apaga `/swapfile` nem edita `/etc/fstab` automaticamente. Para remover manualmente:

```bash
sudo swapoff /swapfile
sudo rm -f /swapfile
```

Depois, remova a linha `/swapfile none swap sw 0 0` de `/etc/fstab`.

## Problemas comuns

- **Nenhum `/swapfile` foi criado pelo `auto`:** a máquina tem 4 GB ou mais de RAM, ou já possui swap/zram ativo. Confirme com `free -h` e `swapon --show`.
- **`fallocate` ou `swapon` falha em sistema de arquivos Btrfs ou contêiner sem privilégio:** alguns filesystems (como Btrfs) exigem criar o arquivo sem Copy-on-Write (`chattr +C`) e contêineres não podem ativar swap do host. Confirme o tipo de filesystem com `df -T /`.

## Links

- [Repositório do SetupVibe](https://github.com/promovaweb/setupvibe)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Remote](../../../remote/docs/cli.md), [Linux](../../../linux/docs/cli.md), [Server](../../../server/docs/cli.md)

Voltar para [Acesso remoto](README.md) ou para a [documentação principal](../../README.md).
