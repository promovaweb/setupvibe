# Comandos do SetupVibe 2

Escolha a edição na primeira posição: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`. Use `setupvibe edition set <edição>` para salvar a preferência da sua conta. Depois, você pode omitir a edição.

```bash
setupvibe [edição] <comando> [subcomando] [argumentos] [options]
```

A linha de comando segue esta ordem:

1. **edição**: a edição que registra o comando. Sem ela, o binário usa a edição salva com `edition set`. Sem edição salva, o macOS usa a edição `macos`, o Windows usa a `windows` e os outros sistemas recusam o comando com código 15.
2. **comando**: a ação de primeiro nível, como `tui`, `install` ou `distro`.
3. **subcomando**: a ação dentro de um grupo, como `distro list` ou `config get`. Um grupo chamado sem subcomando mostra a ajuda e sai com 2.
4. **argumentos**: valores posicionais, na ordem da sintaxe do comando. Use `--` antes de um argumento que começa com hífen.
5. **options**: valores nomeados, como `--dry-run` ou `--tab inventory`. Passe-os como `--nome valor` ou `--nome=valor`.

Com `--help`, o comando sai com 0. Os grupos `edition` e `mcp` também executam ações próprias.

Cada seção abaixo diz em quais edições o caminho existe. A mesma palavra pode fazer coisas diferentes em edições diferentes, como `list` na WSL e `list` no Windows: a referência de cada edição, em `<edição>/docs/cli.md`, é a fonte do texto completo.

## Opções globais

As seis opções abaixo valem em todos os comandos, antes ou depois do nome. `--lang` pertence a `docs`. Use `--yes`, `--dry-run` e `--non-interactive` apenas nas entradas que as listam.

¹ A coluna de padrão mostra o valor, a fonte consultada ou “–” quando não há valor fixo. Para `auto` e `remote init`, a linha de comando tem precedência sobre o ambiente e o arquivo de respostas. As letras indicam onde o parser aceita a opção. Restrições de execução aparecem na mesma linha.

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--help` | `-h` | flag | `false` | não | R, M, W, WS, O, L, S | Exibe a ajuda do comando atual. |
| `--version` | `-V` | flag | `false` | não | R, M, W, WS, O, L, S | Exibe a versão do binário. |
| `--json` | – | flag | `output.format` / `text` | não | R, M, W, WS, O, L, S | Emite o resultado ou erro em JSON. |
| `--skill` `[topic]` | – | `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference` | todos os tópicos se usada sozinha | não | R, M, W, WS, O, L, S | Imprime os manuais embutidos. Com um tópico, imprime a seção correspondente. |
| `--opencli` | – | flag | `false` | não | R, M, W, WS, O, L, S | Emite a descrição OpenCLI da árvore em JSON. |
| `--no-color` | – | flag | `NO_COLOR` | não | R, M, W, WS, O, L, S | Desativa cores ANSI na saída. |
| `--service` | – | flag | `false` | não | R, O, L, S | Sobe o serviço do SetupVibe em primeiro plano, como `service run`. |

## Disponibilidade por edição

R = Remote, M = macOS, W = Windows, WS = WSL, O = Omarchy, L = Linux, S = Server. ✓ indica que a edição registra o caminho. As colunas seguem a ordem R, M, W, WS, O, L e S.

| Comando | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [`edition`](#edition) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`edition set`](#edition-set) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`tui`](#tui) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`system`](#system) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`init`](#init) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`auto`](#auto) | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ |
| [`tailscale`](#tailscale) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale status`](#tailscale-status) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale netcheck`](#tailscale-netcheck) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale login`](#tailscale-login) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale serve`](#tailscale-serve) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale serve list`](#tailscale-serve-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale serve add`](#tailscale-serve-add) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale serve remove`](#tailscale-serve-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale funnel`](#tailscale-funnel) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale funnel list`](#tailscale-funnel-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale funnel on`](#tailscale-funnel-on) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale funnel off`](#tailscale-funnel-off) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale panel`](#tailscale-panel) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale panel status`](#tailscale-panel-status) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale panel on`](#tailscale-panel-on) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale panel off`](#tailscale-panel-off) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale prefs`](#tailscale-prefs) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale set`](#tailscale-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale up`](#tailscale-up) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale down`](#tailscale-down) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale logout`](#tailscale-logout) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale credential`](#tailscale-credential) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale credential show`](#tailscale-credential-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale credential connect`](#tailscale-credential-connect) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale credential remove`](#tailscale-credential-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale network`](#tailscale-network) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale network prepare`](#tailscale-network-prepare) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale enroll`](#tailscale-enroll) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale key`](#tailscale-key) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale key create`](#tailscale-key-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale devices`](#tailscale-devices) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale device`](#tailscale-device) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale device show`](#tailscale-device-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale device approve`](#tailscale-device-approve) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale device expiry`](#tailscale-device-expiry) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale device remove`](#tailscale-device-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines`](#machines) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines list`](#machines-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines show`](#machines-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines add`](#machines-add) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines edit`](#machines-edit) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines remove`](#machines-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines import`](#machines-import) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines trust`](#machines-trust) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines status`](#machines-status) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines keys`](#machines-keys) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines keys list`](#machines-keys-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines keys create`](#machines-keys-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines keys install`](#machines-keys-install) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines keys remove`](#machines-keys-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines tailscale`](#machines-tailscale) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines tailscale install`](#machines-tailscale-install) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines tailscale use-address`](#machines-tailscale-use-address) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines ssh`](#machines-ssh) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines run`](#machines-run) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines update`](#machines-update) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines reboot`](#machines-reboot) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines remote-init`](#machines-remote-init) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines ansible-inventory`](#machines-ansible-inventory) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines runs`](#machines-runs) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`list`](#list) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`show`](#show) | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ |
| [`install`](#install) | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ |
| [`remove`](#remove) | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ |
| [`update`](#update) | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ |
| [`check`](#check) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`bundle`](#bundle) | ✓ | ✓ | – | – | ✓ | ✓ | ✓ |
| [`bundle list`](#bundle-list) | ✓ | ✓ | – | – | ✓ | ✓ | ✓ |
| [`bundle show`](#bundle-show) | ✓ | ✓ | – | – | ✓ | ✓ | ✓ |
| [`bundle install`](#bundle-install) | ✓ | ✓ | – | – | ✓ | ✓ | ✓ |
| [`languages`](#languages) | ✓ | ✓ | – | – | ✓ | ✓ | ✓ |
| [`languages list`](#languages-list) | ✓ | ✓ | – | – | ✓ | ✓ | ✓ |
| [`languages versions`](#languages-versions) | ✓ | ✓ | – | – | ✓ | ✓ | ✓ |
| [`languages set`](#languages-set) | ✓ | ✓ | – | – | ✓ | ✓ | ✓ |
| [`shell`](#shell) | ✓ | ✓ | – | – | ✓ | ✓ | ✓ |
| [`shell apply`](#shell-apply) | ✓ | ✓ | – | – | ✓ | ✓ | ✓ |
| [`shell remove`](#shell-remove) | ✓ | ✓ | – | – | ✓ | ✓ | ✓ |
| [`migrate`](#migrate) | ✓ | ✓ | ✓ | – | – | ✓ | ✓ |
| [`upgrade`](#upgrade) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`skill`](#skill) | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ |
| [`skill list`](#skill-list) | ✓ | ✓ | ✓ | – | ✓ | – | – |
| [`skill install`](#skill-install) | ✓ | ✓ | ✓ | – | ✓ | – | – |
| [`skill update`](#skill-update) | ✓ | ✓ | ✓ | – | ✓ | – | – |
| [`skill remove`](#skill-remove) | ✓ | ✓ | ✓ | – | ✓ | – | – |
| [`report`](#report) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`self`](#self) | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ |
| [`self uninstall`](#self-uninstall) | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ |
| [`ssh`](#ssh) | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ |
| [`ssh copy-id`](#ssh-copy-id) | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ |
| [`user`](#user) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`user list`](#user-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`user create`](#user-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`user sudo`](#user-sudo) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`user nopasswd`](#user-nopasswd) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`about`](#about) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`config`](#config) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`config list`](#config-list) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`config get`](#config-get) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`config set`](#config-set) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`config unset`](#config-unset) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`config path`](#config-path) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`config schema`](#config-schema) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`config export`](#config-export) | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ |
| [`config import`](#config-import) | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ |
| [`credentials`](#credentials) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`credentials set`](#credentials-set) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`credentials get`](#credentials-get) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`credentials list`](#credentials-list) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`credentials remove`](#credentials-remove) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`credentials status`](#credentials-status) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`credentials clear`](#credentials-clear) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`credentials rotate-key`](#credentials-rotate-key) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`mcp`](#mcp) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`mcp install`](#mcp-install) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`docs`](#docs) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`doctor`](#doctor) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`completion`](#completion) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`ssh key`](#ssh-key) | – | ✓ | ✓ | – | – | – | – |
| [`ssh key list`](#ssh-key-list) | – | ✓ | ✓ | – | – | – | – |
| [`ssh key create`](#ssh-key-create) | – | ✓ | ✓ | – | – | – | – |
| [`ssh test`](#ssh-test) | – | ✓ | ✓ | – | – | – | – |
| [`distro`](#distro) | – | – | – | ✓ | – | – | – |
| [`distro list`](#distro-list) | – | – | – | ✓ | – | – | – |
| [`distro install`](#distro-install) | – | – | – | ✓ | – | – | – |
| [`distro status`](#distro-status) | – | – | – | ✓ | – | – | – |
| [`distro start`](#distro-start) | – | – | – | ✓ | – | – | – |
| [`distro stop`](#distro-stop) | – | – | – | ✓ | – | – | – |
| [`distro shell`](#distro-shell) | – | – | – | ✓ | – | – | – |
| [`distro provision`](#distro-provision) | – | – | – | ✓ | – | – | – |
| [`distro export`](#distro-export) | – | – | – | ✓ | – | – | – |
| [`distro import`](#distro-import) | – | – | – | ✓ | – | – | – |
| [`distro remove`](#distro-remove) | – | – | – | ✓ | – | – | – |
| [`qemu`](#qemu) | – | – | – | – | ✓ | – | – |
| [`qemu doctor`](#qemu-doctor) | – | – | – | – | ✓ | – | – |
| [`qemu init`](#qemu-init) | – | – | – | – | ✓ | – | – |
| [`qemu iso`](#qemu-iso) | – | – | – | – | ✓ | – | – |
| [`qemu iso list`](#qemu-iso-list) | – | – | – | – | ✓ | – | – |
| [`qemu iso fetch`](#qemu-iso-fetch) | – | – | – | – | ✓ | – | – |
| [`qemu vm`](#qemu-vm) | – | – | – | – | ✓ | – | – |
| [`qemu vm list`](#qemu-vm-list) | – | – | – | – | ✓ | – | – |
| [`qemu vm status`](#qemu-vm-status) | – | – | – | – | ✓ | – | – |
| [`qemu vm create`](#qemu-vm-create) | – | – | – | – | ✓ | – | – |
| [`qemu vm start`](#qemu-vm-start) | – | – | – | – | ✓ | – | – |
| [`qemu vm stop`](#qemu-vm-stop) | – | – | – | – | ✓ | – | – |
| [`qemu vm eject`](#qemu-vm-eject) | – | – | – | – | ✓ | – | – |
| [`qemu vm console`](#qemu-vm-console) | – | – | – | – | ✓ | – | – |
| [`qemu vm provision`](#qemu-vm-provision) | – | – | – | – | ✓ | – | – |
| [`qemu vm rekey`](#qemu-vm-rekey) | – | – | – | – | ✓ | – | – |
| [`qemu vm remove`](#qemu-vm-remove) | – | – | – | – | ✓ | – | – |
| [`pack`](#pack) | – | – | – | – | ✓ | – | – |
| [`pack list`](#pack-list) | – | – | – | – | ✓ | – | – |
| [`pack show`](#pack-show) | – | – | – | – | ✓ | – | – |
| [`pack install`](#pack-install) | – | – | – | – | ✓ | – | – |
| [`pack update`](#pack-update) | – | – | – | – | ✓ | – | – |
| [`pack remove`](#pack-remove) | – | – | – | – | ✓ | – | – |
| [`security`](#security) | – | – | – | – | – | ✓ | ✓ |
| [`security apply`](#security-apply) | – | – | – | – | – | ✓ | ✓ |
| [`security remove`](#security-remove) | – | – | – | – | – | ✓ | ✓ |
| [`service`](#service) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`service run`](#service-run) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`service install`](#service-install) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`service uninstall`](#service-uninstall) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`service status`](#service-status) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`service url`](#service-url) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`service openapi`](#service-openapi) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`service reset-pin`](#service-reset-pin) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`service mcp-url`](#service-mcp-url) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`service api-key`](#service-api-key) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`service api-key create`](#service-api-key-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`service api-key revoke`](#service-api-key-revoke) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`service settings`](#service-settings) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker`](#docker) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker info`](#docker-info) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker containers`](#docker-containers) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker services`](#docker-services) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker stacks`](#docker-stacks) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker networks`](#docker-networks) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker volumes`](#docker-volumes) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker images`](#docker-images) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker logs`](#docker-logs) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker logs history`](#docker-logs-history) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker logs history sources`](#docker-logs-history-sources) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker logs history show`](#docker-logs-history-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker logs history enable`](#docker-logs-history-enable) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker logs history disable`](#docker-logs-history-disable) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker logs history read`](#docker-logs-history-read) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker logs history export`](#docker-logs-history-export) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker logs history clear`](#docker-logs-history-clear) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker container`](#docker-container) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker container start`](#docker-container-start) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker container stop`](#docker-container-stop) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker container restart`](#docker-container-restart) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker container remove`](#docker-container-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker service`](#docker-service) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker service scale`](#docker-service-scale) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker service restart`](#docker-service-restart) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker service remove`](#docker-service-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker stack`](#docker-stack) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker stack show`](#docker-stack-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker stack candidates`](#docker-stack-candidates) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker stack adopt`](#docker-stack-adopt) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker stack release`](#docker-stack-release) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker stack graph`](#docker-stack-graph) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker stack save`](#docker-stack-save) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker stack deploy`](#docker-stack-deploy) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker stack remove`](#docker-stack-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker image`](#docker-image) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker image remove`](#docker-image-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker volume`](#docker-volume) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker volume remove`](#docker-volume-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker volume show`](#docker-volume-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker volume create`](#docker-volume-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker network`](#docker-network) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker network remove`](#docker-network-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker network show`](#docker-network-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker network create`](#docker-network-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker nodes`](#docker-nodes) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker node`](#docker-node) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker node show`](#docker-node-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker node availability`](#docker-node-availability) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker node promote`](#docker-node-promote) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker node demote`](#docker-node-demote) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker node label`](#docker-node-label) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker node label add`](#docker-node-label-add) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker node label remove`](#docker-node-label-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker node remove`](#docker-node-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker swarm`](#docker-swarm) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker swarm join`](#docker-swarm-join) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker swarm rotate`](#docker-swarm-rotate) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker secrets`](#docker-secrets) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker secret`](#docker-secret) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker secret show`](#docker-secret-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker secret create`](#docker-secret-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker secret remove`](#docker-secret-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker configs`](#docker-configs) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker config`](#docker-config) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker config show`](#docker-config-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker config create`](#docker-config-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker config remove`](#docker-config-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox`](#proxmox) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox connection`](#proxmox-connection) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox connection list`](#proxmox-connection-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox connection add`](#proxmox-connection-add) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox connection edit`](#proxmox-connection-edit) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox connection test`](#proxmox-connection-test) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox connection remove`](#proxmox-connection-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox nodes`](#proxmox-nodes) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node`](#proxmox-node) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node show`](#proxmox-node-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node service`](#proxmox-node-service) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node service list`](#proxmox-node-service-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node service start`](#proxmox-node-service-start) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node service stop`](#proxmox-node-service-stop) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node service restart`](#proxmox-node-service-restart) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node service reload`](#proxmox-node-service-reload) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node update`](#proxmox-node-update) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node update list`](#proxmox-node-update-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node update refresh`](#proxmox-node-update-refresh) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node update changelog`](#proxmox-node-update-changelog) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node update plan`](#proxmox-node-update-plan) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node dns`](#proxmox-node-dns) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node dns show`](#proxmox-node-dns-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node dns set`](#proxmox-node-dns-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node time`](#proxmox-node-time) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node time show`](#proxmox-node-time-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node time set`](#proxmox-node-time-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node certificate`](#proxmox-node-certificate) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node certificate list`](#proxmox-node-certificate-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node log`](#proxmox-node-log) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node task`](#proxmox-node-task) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node task list`](#proxmox-node-task-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node task show`](#proxmox-node-task-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node power`](#proxmox-node-power) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node power reboot`](#proxmox-node-power-reboot) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node power shutdown`](#proxmox-node-power-shutdown) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node console`](#proxmox-node-console) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guests`](#proxmox-guests) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest`](#proxmox-guest) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest show`](#proxmox-guest-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest console`](#proxmox-guest-console) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest start`](#proxmox-guest-start) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest shutdown`](#proxmox-guest-shutdown) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest stop`](#proxmox-guest-stop) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest reboot`](#proxmox-guest-reboot) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest suspend`](#proxmox-guest-suspend) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest resume`](#proxmox-guest-resume) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest set`](#proxmox-guest-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest resize`](#proxmox-guest-resize) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest disk`](#proxmox-guest-disk) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest disk add`](#proxmox-guest-disk-add) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest disk move`](#proxmox-guest-disk-move) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest disk remove`](#proxmox-guest-disk-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest media`](#proxmox-guest-media) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest boot`](#proxmox-guest-boot) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest cloudinit`](#proxmox-guest-cloudinit) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest cloudinit set`](#proxmox-guest-cloudinit-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest cloudinit drive`](#proxmox-guest-cloudinit-drive) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest cloudinit regenerate`](#proxmox-guest-cloudinit-regenerate) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest cloudinit dump`](#proxmox-guest-cloudinit-dump) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest nic`](#proxmox-guest-nic) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest nic add`](#proxmox-guest-nic-add) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest nic set`](#proxmox-guest-nic-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest nic remove`](#proxmox-guest-nic-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest clone`](#proxmox-guest-clone) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest migrate`](#proxmox-guest-migrate) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest remove`](#proxmox-guest-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox vm`](#proxmox-vm) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox vm create`](#proxmox-vm-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ct`](#proxmox-ct) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ct create`](#proxmox-ct-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox snapshot`](#proxmox-snapshot) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox snapshot list`](#proxmox-snapshot-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox snapshot create`](#proxmox-snapshot-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox snapshot rollback`](#proxmox-snapshot-rollback) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox snapshot remove`](#proxmox-snapshot-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup`](#proxmox-backup) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup list`](#proxmox-backup-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup create`](#proxmox-backup-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup update`](#proxmox-backup-update) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup remove`](#proxmox-backup-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup restore`](#proxmox-backup-restore) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup job`](#proxmox-backup-job) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup job list`](#proxmox-backup-job-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup job show`](#proxmox-backup-job-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup job create`](#proxmox-backup-job-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup job update`](#proxmox-backup-job-update) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup job run`](#proxmox-backup-job-run) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup job remove`](#proxmox-backup-job-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup uncovered`](#proxmox-backup-uncovered) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox image`](#proxmox-image) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox image list`](#proxmox-image-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox image targets`](#proxmox-image-targets) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox image catalog`](#proxmox-image-catalog) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox image download`](#proxmox-image-download) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox image upload`](#proxmox-image-upload) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox image template`](#proxmox-image-template) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox image remove`](#proxmox-image-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox snippet`](#proxmox-snippet) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox snippet list`](#proxmox-snippet-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox snippet show`](#proxmox-snippet-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox snippet write`](#proxmox-snippet-write) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox snippet remove`](#proxmox-snippet-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox bridges`](#proxmox-bridges) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox network`](#proxmox-network) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox network list`](#proxmox-network-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox network show`](#proxmox-network-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox network create`](#proxmox-network-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox network set`](#proxmox-network-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox network remove`](#proxmox-network-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox network apply`](#proxmox-network-apply) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox network revert`](#proxmox-network-revert) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox storage`](#proxmox-storage) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox storage list`](#proxmox-storage-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox storage show`](#proxmox-storage-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox storage create`](#proxmox-storage-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox storage set`](#proxmox-storage-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox storage remove`](#proxmox-storage-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access`](#proxmox-access) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access user`](#proxmox-access-user) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access user list`](#proxmox-access-user-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access user show`](#proxmox-access-user-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access user create`](#proxmox-access-user-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access user set`](#proxmox-access-user-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access user remove`](#proxmox-access-user-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access group`](#proxmox-access-group) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access group list`](#proxmox-access-group-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access group create`](#proxmox-access-group-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access group set`](#proxmox-access-group-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access group remove`](#proxmox-access-group-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access role`](#proxmox-access-role) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access role list`](#proxmox-access-role-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access role show`](#proxmox-access-role-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access role create`](#proxmox-access-role-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access role set`](#proxmox-access-role-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access role remove`](#proxmox-access-role-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access token`](#proxmox-access-token) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access token list`](#proxmox-access-token-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access token create`](#proxmox-access-token-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access token set`](#proxmox-access-token-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access token remove`](#proxmox-access-token-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access acl`](#proxmox-access-acl) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access acl list`](#proxmox-access-acl-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access acl grant`](#proxmox-access-acl-grant) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access acl revoke`](#proxmox-access-acl-revoke) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access permissions`](#proxmox-access-permissions) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall`](#proxmox-firewall) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall show`](#proxmox-firewall-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall rule`](#proxmox-firewall-rule) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall rule list`](#proxmox-firewall-rule-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall rule add`](#proxmox-firewall-rule-add) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall rule set`](#proxmox-firewall-rule-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall rule move`](#proxmox-firewall-rule-move) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall rule remove`](#proxmox-firewall-rule-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall group`](#proxmox-firewall-group) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall group list`](#proxmox-firewall-group-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall group show`](#proxmox-firewall-group-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall group create`](#proxmox-firewall-group-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall group set`](#proxmox-firewall-group-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall group remove`](#proxmox-firewall-group-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall alias`](#proxmox-firewall-alias) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall alias list`](#proxmox-firewall-alias-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall alias create`](#proxmox-firewall-alias-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall alias set`](#proxmox-firewall-alias-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall alias remove`](#proxmox-firewall-alias-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall ipset`](#proxmox-firewall-ipset) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall ipset list`](#proxmox-firewall-ipset-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall ipset show`](#proxmox-firewall-ipset-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall ipset create`](#proxmox-firewall-ipset-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall ipset remove`](#proxmox-firewall-ipset-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall ipset add`](#proxmox-firewall-ipset-add) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall ipset delete`](#proxmox-firewall-ipset-delete) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall options`](#proxmox-firewall-options) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall options set`](#proxmox-firewall-options-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall macros`](#proxmox-firewall-macros) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall log`](#proxmox-firewall-log) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox cluster`](#proxmox-cluster) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox cluster status`](#proxmox-cluster-status) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox cluster options`](#proxmox-cluster-options) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox cluster options show`](#proxmox-cluster-options-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox cluster options set`](#proxmox-cluster-options-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox cluster create`](#proxmox-cluster-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox cluster join-info`](#proxmox-cluster-join-info) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox cluster join`](#proxmox-cluster-join) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox cluster node`](#proxmox-cluster-node) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox cluster node remove`](#proxmox-cluster-node-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha`](#proxmox-ha) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha status`](#proxmox-ha-status) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha resource`](#proxmox-ha-resource) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha resource list`](#proxmox-ha-resource-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha resource show`](#proxmox-ha-resource-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha resource add`](#proxmox-ha-resource-add) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha resource set`](#proxmox-ha-resource-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha resource remove`](#proxmox-ha-resource-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha resource migrate`](#proxmox-ha-resource-migrate) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha resource relocate`](#proxmox-ha-resource-relocate) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha group`](#proxmox-ha-group) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha group list`](#proxmox-ha-group-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha group show`](#proxmox-ha-group-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha group create`](#proxmox-ha-group-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha group set`](#proxmox-ha-group-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha group remove`](#proxmox-ha-group-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox disk`](#proxmox-disk) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox disk list`](#proxmox-disk-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox disk show`](#proxmox-disk-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox disk init`](#proxmox-disk-init) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox disk wipe`](#proxmox-disk-wipe) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox disk pool`](#proxmox-disk-pool) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox disk pool list`](#proxmox-disk-pool-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox disk pool show`](#proxmox-disk-pool-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox disk pool create`](#proxmox-disk-pool-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox disk pool remove`](#proxmox-disk-pool-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox metrics`](#proxmox-metrics) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox metrics node`](#proxmox-metrics-node) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox metrics guest`](#proxmox-metrics-guest) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox metrics storage`](#proxmox-metrics-storage) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox metrics top`](#proxmox-metrics-top) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox metrics forecast`](#proxmox-metrics-forecast) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node guests`](#proxmox-node-guests) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node guests start`](#proxmox-node-guests-start) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node guests stop`](#proxmox-node-guests-stop) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node guests migrate`](#proxmox-node-guests-migrate) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox pool`](#proxmox-pool) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox pool list`](#proxmox-pool-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox pool show`](#proxmox-pool-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox pool create`](#proxmox-pool-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox pool set`](#proxmox-pool-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox pool add`](#proxmox-pool-add) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox pool drop`](#proxmox-pool-drop) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox pool remove`](#proxmox-pool-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox tag`](#proxmox-tag) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox tag list`](#proxmox-tag-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox tag show`](#proxmox-tag-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox tag add`](#proxmox-tag-add) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox tag remove`](#proxmox-tag-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox bulk`](#proxmox-bulk) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox bulk plan`](#proxmox-bulk-plan) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox bulk start`](#proxmox-bulk-start) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox bulk shutdown`](#proxmox-bulk-shutdown) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox bulk stop`](#proxmox-bulk-stop) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox bulk reboot`](#proxmox-bulk-reboot) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox bulk suspend`](#proxmox-bulk-suspend) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`ansible`](#ansible) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible project`](#ansible-project) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible project add`](#ansible-project-add) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible project init`](#ansible-project-init) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible project list`](#ansible-project-list) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible project show`](#ansible-project-show) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible project remove`](#ansible-project-remove) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible inventory`](#ansible-inventory) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible inventory show`](#ansible-inventory-show) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible host`](#ansible-host) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible host show`](#ansible-host-show) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible host add`](#ansible-host-add) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible host set`](#ansible-host-set) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible host remove`](#ansible-host-remove) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible group`](#ansible-group) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible group add`](#ansible-group-add) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible group remove`](#ansible-group-remove) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible var`](#ansible-var) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible var set`](#ansible-var-set) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible var remove`](#ansible-var-remove) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible secret`](#ansible-secret) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible secret list`](#ansible-secret-list) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible secret show`](#ansible-secret-show) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible secret set`](#ansible-secret-set) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible secret generate`](#ansible-secret-generate) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible secret remove`](#ansible-secret-remove) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible secret scan`](#ansible-secret-scan) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible secret protect`](#ansible-secret-protect) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible playbook`](#ansible-playbook) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible playbook list`](#ansible-playbook-list) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible playbook show`](#ansible-playbook-show) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible playbook syntax`](#ansible-playbook-syntax) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible playbook simulate`](#ansible-playbook-simulate) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible playbook run`](#ansible-playbook-run) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible playbook retry`](#ansible-playbook-retry) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible playbook cancel`](#ansible-playbook-cancel) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible adhoc`](#ansible-adhoc) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible history`](#ansible-history) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible history list`](#ansible-history-list) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible history show`](#ansible-history-show) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible galaxy`](#ansible-galaxy) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible galaxy list`](#ansible-galaxy-list) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible galaxy install`](#ansible-galaxy-install) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible galaxy upgrade`](#ansible-galaxy-upgrade) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible galaxy remove`](#ansible-galaxy-remove) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible module`](#ansible-module) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible module list`](#ansible-module-list) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible module show`](#ansible-module-show) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible lint`](#ansible-lint) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible lint run`](#ansible-lint-run) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible lint fix`](#ansible-lint-fix) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible template`](#ansible-template) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible template list`](#ansible-template-list) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible template show`](#ansible-template-show) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible template apply`](#ansible-template-apply) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible ping`](#ansible-ping) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible facts`](#ansible-facts) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible doctor`](#ansible-doctor) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible key`](#ansible-key) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible key list`](#ansible-key-list) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible key set`](#ansible-key-set) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible key generate`](#ansible-key-generate) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible key rotate`](#ansible-key-rotate) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible key export`](#ansible-key-export) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible key import`](#ansible-key-import) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible key remove`](#ansible-key-remove) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`swarm`](#swarm) | – | – | – | – | – | – | ✓ |
| [`swarm token`](#swarm-token) | – | – | – | – | – | – | ✓ |
| [`skill vercel`](#skill-vercel) | ✓ | ✓ | ✓ | – | ✓ | – | – |

A Remote tem seu próprio `init`. Remote, Omarchy, Linux e Server têm a árvore `tailscale`, que gerencia serviços, Funnel, configurações do nó e a sessão (spec 0049). O Server acrescenta `swarm`. Remote, Omarchy, Linux e Server têm o serviço (`service` e a option `--service`) e as árvores `docker` e `proxmox`. Linux e Server oferecem `security`. macOS e Windows registram `ssh key` e `ssh test`. A WSL registra a árvore `distro`, e `init`, `list`, `check` e `doctor` têm sentido próprio nela. No Omarchy, `shell apply` usa Bash e mantém a configuração do tmux da distribuição. Com `--preset`, o Starship usa um arquivo do SetupVibe.

## Códigos de saída

Cada seção lista os códigos de saída do comando. Antes de executar o comando, o binário pode recusar o estado da edição (3), o sistema (11), root (12) ou a falta da edição (15). Uma interrupção por Ctrl+C retorna 130.

| Código | Significado |
| --- | --- |
| 0 | Sucesso |
| 1 | Falha geral |
| 2 | Uso inválido |
| 3 | Configuração ou diagnóstico |
| 4 | Credenciais |
| 5 | Rede ou API |
| 6 | Recurso ausente |
| 7 | Permissão insuficiente |
| 8 | Terminal interativo necessário |
| 9 | Servidor MCP |
| 10 | Execução parcial |
| 11 | Sistema incompatível |
| 12 | Conta root recusada |
| 13 | Sudo indisponível |
| 14 | Espaço insuficiente |
| 15 | Edição necessária |
| 20 | Reinício pendente |
| 30 | Outra execução em andamento |
| 130 | Operação interrompida |

## Referência por comando

As opções globais aparecem uma vez. Consulte a tabela de disponibilidade para conferir a edição de um comando sem parâmetros locais.

### `edition`

Consulte a edição salva para a sua conta.

```bash
setupvibe edition [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `3`.

#### Exemplo

```bash
setupvibe edition
```

### `edition set`

Escolha a edição usada pela TUI e pelos comandos sem prefixo.

```bash
setupvibe edition set <edition> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `edition` | – | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux`, `server` | – | sim | R, M, W, WS, O, L, S | Edição usada pela TUI e pelos comandos sem prefixo. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, WS, O, L, S | Mostra o que mudaria sem gravar nada. |

Com `--dry-run`, o comando aplica as mesmas recusas, responde `data.dryRun: true` e não grava o arquivo.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe edition set linux
```

```bash
setupvibe edition set server --dry-run --json
```

### `tui`

Abra a interface de terminal no módulo desejado.

```bash
setupvibe <edição> tui [options]
```

![Tela Início da edição Linux com os sete módulos e o próximo passo](images/tui/linux-inicio.png)

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--tab` `<tab>` | – | `overview`, `inventory`, `user`, `doctor`, `logs`, `tailscale`, `machine`, `about`, `ansible` (todas, menos Windows), `wsl` (Windows e WSL), `qemu` (Omarchy), `proxmox`, `docker` e `service` (Remote, Omarchy, Linux e Server) | `tui.initialTab` / `overview` | não | R, M, W, WS, O, L, S | Abre a TUI no módulo escolhido. A WSL aceita só `overview`, `logs`, `tailscale`, `machine`, `about`, `wsl` e `ansible`. |

Códigos de saída `0`, `1`, `2`, `8`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux tui --tab inventory
```

### `system`

Consulte o sistema detectado e a disponibilidade de atualização.

```bash
setupvibe <edição> system [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--no-update-check` | – | flag | `false` | não | R, M, W, WS, O, L, S | Pula a consulta de atualização. |

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux system
```

### `init`

#### Linux, Server, Omarchy

Confira os requisitos e instale as dependências de compilação e o mise.

```bash
setupvibe <edição> init [options]
```

##### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | L, S, O | Mostra o plano antes da execução. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | não | L, S, O | Exibe a saída completa das etapas. |
| `--cache-dir` `<dir>` | – | texto | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | não | L, S, O | Reutiliza downloads do diretório indicado. |
| `--ca-file` `<file>` | – | texto | `SETUPVIBE_CA_FILE` / `network.caFile` | não | L, S, O | Carrega o arquivo PEM de certificados adicionais. |
| `--skip-network-check` | – | flag | `false` | não | L, S, O | Uso interno. Pula a verificação de rede e relógio. |

Códigos de saída `0`, `1`, `2`, `5`, `10`, `11`, `12`, `13`, `14`.

##### Exemplo

```bash
setupvibe linux init --dry-run
```

#### Remote

Prepare a conta de trabalho, o SSH, o Tailscale e o shell em Debian ou Ubuntu sem sessão gráfica.

```bash
setupvibe remote init [options]
```

##### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--user` `<login>` | – | texto | `SETUPVIBE_USER` / JSON / login atual ou prompt | root, sem outra fonte de login | R | Escolhe a conta de trabalho. Root informa a conta e o usuário comum prepara a própria conta. |
| `--ssh-key` `<key-or-file>` | – | texto | `SETUPVIBE_SSH_KEY` | nova conta com `--nopasswd` | R | Lê a chave pública OpenSSH como texto ou de um arquivo. |
| `--password-stdin` | – | flag | `false` | conta nova com senha, sem TTY e fora da simulação | R | Lê do pipe uma linha com a senha local da nova conta. |
| `--nopasswd` | – | flag | `false` | não | R | Configura sudo sem senha para uma conta nova com chave pública. Contas existentes conservam a política atual. |
| `--git-name` `<name>` | – | texto | `SETUPVIBE_GIT_NAME` | não | R | Preenche o nome Git se a conta ainda não o definiu. |
| `--git-email` `<email>` | – | texto | `SETUPVIBE_GIT_EMAIL` | não | R | Preenche o e-mail Git se a conta ainda não o definiu. |
| `--config` `<file>` | – | texto | – | não | R | Lê a conta de trabalho, a chave pública e a identidade Git do arquivo de respostas. |
| `--yes` | – | flag | `false` | não | R | Confirma a adoção da conta de trabalho existente. |
| `--non-interactive` | – | flag | `false` | não | R | Usa as respostas fornecidas sem abrir prompts. |
| `--dry-run` | – | flag | `false` | não | R | Mostra o plano antes da execução. |
| `--work-environment` | – | flag | `false` | não | R | Uso interno. O próprio comando inicia a fase que prepara o ambiente da conta de trabalho. |

Códigos de saída `0`, `1`, `2`, `3`, `5`, `7`, `10`, `11`, `12`, `13`, `30`, `130`.

##### Exemplo

```bash
setupvibe remote init --user dev --ssh-key ./dev.pub --dry-run
```

#### macOS e Windows

Prepare a conta atual e confira os componentes do kit nativo.

```bash
setupvibe <edição> init [options]
```

##### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | M, W | Mostra o plano antes da execução. |
| `--non-interactive` | – | flag | `false` | não | M, W | Executa sem caixas de diálogo. |
| `--allow-elevation` | – | flag | `false` | não | M, W | Permite operações do sistema que pedem sudo ou UAC. |
| `--config` `<file>` | – | texto | – | não | M, W | Respostas em JSON com `git.name` e `git.email` opcionais. |

Códigos de saída `0`, `1`, `2`, `3`, `5`, `6`, `10`, `11`, `12`, `13`, `20`, `30`.

##### Exemplo

```bash
setupvibe macos init --dry-run
```

#### WSL

Ative o WSL 2 e crie ou adote a distribuição Debian.

```bash
setupvibe wsl init [name] [options]
```

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | `Debian` | não | WS | Nome da distribuição. Padrão: `Debian`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | WS | Mostra o plano antes da execução. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `7`, `10`, `11`, `20`, `30`.

##### Exemplo

```bash
setupvibe wsl init --dry-run
```

### `auto`

Instale os itens de um perfil e suas dependências com as respostas da linha de comando, do ambiente ou de um arquivo.

No Windows, `auto` prepara a seleção sem caixas de diálogo. `--profile` parte do kit `essencial` ou do perfil vazio `none`, e `--config` lê as respostas exportadas por `config export`.

```bash
setupvibe <edição> auto [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--user` `<name>` | – | texto | `SETUPVIBE_USER` | não | R, O, L, S (efeito em S) | Escolhe a conta de trabalho para a fase iniciada por root. |
| `--password-stdin` | – | flag | `false` | não | R, O, L, S (efeito em S) | Lê do pipe uma linha com a senha local da nova conta. |
| `--ssh-key` `<key-or-file>` | – | texto | `SETUPVIBE_SSH_KEY` | não | R, O, L, S (efeito em S) | Lê a chave pública OpenSSH como texto ou de um arquivo. |
| `--git-name` `<name>` | – | texto | `SETUPVIBE_GIT_NAME` | não | R, M, O, L, S | Define o nome na identidade Git. |
| `--git-email` `<email>` | – | texto | `SETUPVIBE_GIT_EMAIL` | não | R, M, O, L, S | Define o e-mail na identidade Git. |
| `--profile` `<name>` | – | texto | `SETUPVIBE_PROFILE` / lista completa | não | R, M, W, O, L, S | Seleciona um perfil da lista de itens. |
| `--only` `<ids>` | – | texto | `SETUPVIBE_ONLY` / `[]` | não | R, M, W, O, L, S | Adiciona os IDs indicados, separados por vírgulas. |
| `--exclude` `<ids>` | – | texto | `SETUPVIBE_EXCLUDE` / `[]` | não | R, M, W, O, L, S | Retira os IDs indicados, separados por vírgulas. |
| `--tailscale-authkey` `<key>` | – | texto | `TAILSCALE_AUTHKEY` | não | R, M, O, L, S | Usa a chave de ingresso da máquina na tailnet. Prefira fornecê-la pelo ambiente. |
| `--manager` | – | flag | `SETUPVIBE_SWARM_MANAGER` | não | R, O, L, S (efeito em S) | Inicia o Swarm como manager na edição Server. |
| `--join` `<token>` | – | texto | `SETUPVIBE_SWARM_TOKEN` | não | R, O, L, S (efeito em S) | Usa o token de ingresso no Swarm na edição Server. |
| `--advertise-addr` `<address>` | – | texto | `SETUPVIBE_SWARM_ADVERTISE_ADDR` | com `--join` no Server | R, O, L, S (efeito em S) | Define o endereço anunciado pelo Swarm ou o endereço do manager para ingresso. |
| `--timezone` `<zone>` | – | texto | `SETUPVIBE_TIMEZONE` | não | R, M, O, L, S | Define o fuso horário, como `America/Sao_Paulo`. |
| `--reboot` | – | flag | `SETUPVIBE_REBOOT` | não | R, M, O, L, S | Reinicia quando necessário e agenda a retomada. |
| `--keep-nopasswd` | – | flag | `SETUPVIBE_KEEP_NOPASSWD` | não | R, O, L, S (efeito em S) | Mantém a regra de sudo sem senha criada na fase de preparação da conta. |
| `--encrypted-network` | – | flag | `SETUPVIBE_SWARM_ENCRYPTED` | não | R, O, L, S (efeito em S) | Ativa a cifragem de tráfego da rede overlay do Swarm. |
| `--pm2-autostart` | – | flag | `SETUPVIBE_PM2_AUTOSTART` | não | R, M, O, L, S | Inicia o PM2 e as aplicações salvas durante o boot. |
| `--tailscale-ssh` | – | flag | `SETUPVIBE_TAILSCALE_SSH` | não | R, M, O, L, S | Ativa o Tailscale SSH após conectar à tailnet. |
| `--config` `<file>` | – | texto | – | não | R, M, W, O, L, S | Lê as respostas do arquivo JSON sem segredos. |
| `--plan` `<file>` | – | texto | – | não | R, M, W, O, L, S | Grava o plano em JSON no arquivo indicado e encerra antes da instalação. |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Mostra o plano antes da execução. |
| `--confirm-security` | – | flag | `false` | não | R, M, O, L, S (efeito em S) | Confirma as alterações de firewall e SSH do Server quando há sessão gráfica. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | não | R, M, O, L, S | Exibe a saída completa das etapas. |
| `--cache-dir` `<dir>` | – | texto | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | não | R, M, O, L, S | Reutiliza downloads do diretório indicado. |
| `--ca-file` `<file>` | – | texto | `SETUPVIBE_CA_FILE` / `network.caFile` | não | R, M, O, L, S | Carrega o arquivo PEM de certificados adicionais. |
| `--skip-network-check` | – | flag | `false` | não | L, S, O, R, M | Pula a checagem de rede e relógio, para espelhos e caches offline; os downloads ainda precisam das fontes. |
| `--non-interactive` | – | flag | `false` | não | W | Executa sem caixas de diálogo. |
| `--allow-elevation` | – | flag | `false` | não | W | Permite operações do sistema que pedem sudo ou UAC. |

Códigos de saída `0`, `1`, `2`, `3`, `5`, `6`, `10`, `11`, `12`, `13`, `14`, `20`, `30`, `130`.

#### Exemplo

```bash
setupvibe linux auto --profile essencial --dry-run
```

### `list`

Consulte os itens disponíveis e o estado de cada um no sistema.

No Windows, `list` mostra o kit e as CLIs opcionais. Na WSL, `list` mostra as distribuições registradas no host Windows: veja [`distro list`](#distro-list).

```bash
setupvibe <edição> list [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--category` `<id>` | – | texto | todas | não | R, M, W, O, L, S | Filtra a lista por categoria. |
| `--check` | – | flag | `false` | não | R, M, O, L, S | Executa as verificações dos itens selecionados. |
| `--available` | – | flag | `false` | não | WS | Lista as imagens oferecidas para instalação. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux list
```

### `show`

Mostre a ficha de um item do inventário: descrição longa, versões, data de instalação, método, programa, site, documentação, dependências, quem depende dele, pacotes e o comando do terminal. É a mesma ficha da tela do item na TUI, do drawer do Inventário na web, da rota `GET /api/v1/inventory/{id}` e da tool `item` do MCP.

```bash
setupvibe <edição> show <item> [--json]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `item` | – | texto | – | sim | R, M, W, O, L, S | Id do item no inventário da edição. |

Códigos de saída `0`, `1`, `2`, `6`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux show composer
```

### `install`

Instale os itens selecionados e suas dependências ou uma ferramenta externa pelo mise.

No Windows, `install` instala ou adota itens do catálogo Windows.

```bash
setupvibe <edição> install <items>... [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | texto (repetível) | – | sim | R, M, W, O, L, S | IDs dos itens. Com `--external`, use uma ferramenta do mise. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--external` | – | flag | `false` | não | R, M, L, S | Usa um item externo gerenciado pelo mise. |
| `--force` | – | flag | `false` | não | R, M, O, L, S | Reinstala itens que já passaram na verificação. |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Mostra o plano antes da execução. |
| `--confirm-security` | – | flag | `false` | não | R, M, O, L, S (efeito em S) | Confirma as alterações de firewall e SSH do Server quando há sessão gráfica. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | não | R, M, O, L, S | Exibe a saída completa das etapas. |
| `--cache-dir` `<dir>` | – | texto | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | não | R, M, O, L, S | Reutiliza downloads do diretório indicado. |
| `--ca-file` `<file>` | – | texto | `SETUPVIBE_CA_FILE` / `network.caFile` | não | R, M, O, L, S | Carrega o arquivo PEM de certificados adicionais. |
| `--non-interactive` | – | flag | `false` | não | W | Executa sem caixas de diálogo. |
| `--allow-elevation` | – | flag | `false` | não | W | Permite operações do sistema que pedem sudo ou UAC. |

Códigos de saída `0`, `1`, `2`, `3`, `5`, `6`, `10`, `11`, `12`, `13`, `20`, `30`, `130`.

#### Exemplo

```bash
setupvibe linux install node --dry-run
```

### `remove`

Remova itens selecionados ou uma ferramenta externa instalada pelo mise.

No Windows, `remove` ainda não está disponível para o catálogo Windows.

```bash
setupvibe <edição> remove <items>... [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | texto (repetível) | – | sim | R, M, W, O, L, S | IDs dos itens. Com `--external`, use uma ferramenta do mise. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--external` | – | flag | `false` | não | R, M, W, L, S | Usa um item externo gerenciado pelo mise. |
| `--include-native` | – | flag | `false` | não | R, M, W, O, L, S | Inclui os pacotes instalados pelo gerenciador do sistema na remoção. |
| `--force` | – | flag | `false` | não | R, M, W, O, L, S | Permite remover um item adotado ou exigido por outro item selecionado. |
| `--yes` | `-y` | flag | `false` | sem confirmação interativa ao aplicar | R, M, W, O, L, S | Confirma a operação sem perguntar. |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Mostra o plano antes da execução. |

Códigos de saída `0`, `1`, `2`, `6`, `10`, `11`, `12`, `13`, `130`.

#### Exemplo

```bash
setupvibe linux remove node --dry-run
```

### `update`

Atualize os itens selecionados cuja versão fixada mudou nesta edição.

No Windows, `update` ainda não está disponível para o catálogo Windows.

```bash
setupvibe <edição> update [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | texto (repetível) | itens desatualizados | não | R, M, W, O, L, S | IDs dos itens a atualizar; sem eles, todos os selecionados cuja versão fixada mudou. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Mostra o plano antes da execução. |
| `--confirm-security` | – | flag | `false` | não | R, M, W, O, L, S (efeito em S) | Confirma as alterações de firewall e SSH do Server quando há sessão gráfica. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | não | R, M, W, O, L, S | Exibe a saída completa das etapas. |
| `--cache-dir` `<dir>` | – | texto | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | não | R, M, W, O, L, S | Reutiliza downloads do diretório indicado. |
| `--ca-file` `<file>` | – | texto | `SETUPVIBE_CA_FILE` / `network.caFile` | não | R, M, W, O, L, S | Carrega o arquivo PEM de certificados adicionais. |

Códigos de saída `0`, `1`, `2`, `3`, `10`, `11`, `12`, `13`, `130`.

#### Exemplo

```bash
setupvibe linux update --dry-run
```

### `check`

Confira a instalação e a versão dos itens selecionados.

No Windows, `check` confere a versão e o executável de cada item selecionado. Na WSL, `check` confirma que o Windows pode executar distribuições WSL 2 e sai com 10 quando não pode.

```bash
setupvibe <edição> check [items]... [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | texto (repetível) | seleção / `essencial` | não | R, M, W, O, L, S | IDs dos itens cujas versões você quer conferir. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `10`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux check
```

### `bundle`

Gerencie os pacotes de instalação: grupos nomeados de itens do inventário que se instalam juntos (spec 0051).

```bash
setupvibe <edição> bundle <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

### `bundle list`

Mostre os pacotes da edição com instalados/total, o estado e o que falta.

```bash
setupvibe <edição> bundle list [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `11`, `12`.

### `bundle show`

Mostre os itens de um pacote, na ordem, com o status de cada um.

```bash
setupvibe <edição> bundle show <id> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | texto | – | sim | R, M, O, L, S | Id do pacote, como `bundle list` mostra. |

Códigos de saída `0`, `1`, `6`, `11`, `12`.

### `bundle install`

Instale um pacote, só os itens ainda não instalados, pelo `install` do inventário, com plano e confirmação.

```bash
setupvibe <edição> bundle install <id> [--exclude <items>] [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | texto | – | sim | R, M, O, L, S | Id do pacote. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--exclude` | – | texto (vírgulas) | – | não | R, M, O, L, S | Itens do pacote que ficam de fora. |
| `--force` | – | flag | `false` | não | R, M, O, L, S | Reinstala itens que já passaram na verificação. |
| `--dry-run` | – | flag | `false` | não | R, M, O, L, S | Mostra o plano antes da execução. |
| `--confirm-security` | – | flag | `false` | não | R, M, O, L, S | Confirma firewall e SSH do pacote Segurança. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `10`, `11`, `12`, `13`, `130`.

#### Exemplo

```bash
setupvibe linux bundle install laravel --exclude pnpm --dry-run
```

### `languages`

Escolha a versão das linguagens que o mise instala (spec 0077).

```bash
setupvibe <edição> languages <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

### `languages list`

Mostre a escolha de versão de cada linguagem, a recomendada e a efetiva.

```bash
setupvibe <edição> languages list [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `11`, `12`.

### `languages versions`

Mostre as linhas estáveis que o mise conhece para uma linguagem.

```bash
setupvibe <edição> languages versions <item> [--limit <n>] [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `5`, `6`, `11`, `12`.

### `languages set`

Grave a escolha de versão de uma linguagem: `recommended`, `latest`, `line:<linha>` ou `exact:<versão>`.

```bash
setupvibe <edição> languages set <item> <choice> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `5`, `6`, `11`, `12`.

### `shell`

Gerencie a configuração de shell criada pelo SetupVibe.

```bash
setupvibe <edição> shell <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux shell --help
```

### `shell apply`

Aplique os blocos de shell e os ajustes de prompt compatíveis com a edição.

```bash
setupvibe <edição> shell apply [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, O, L, S | Mostra o plano antes da execução. |
| `--preset` `<name>` | – | texto | configuração existente ou padrão da edição | não | R, M, O, L, S | Aplica um preset disponível em `starship preset --list`. |

Códigos de saída `0`, `1`, `2`, `10`, `11`, `12`, `13`.

#### Exemplo

```bash
setupvibe linux shell apply --dry-run
```

### `shell remove`

Retire os blocos do SetupVibe dos arquivos de inicialização do shell e do tmux.

```bash
setupvibe <edição> shell remove [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, O, L, S | Mostra o plano antes da execução. |

Códigos de saída `0`, `1`, `2`, `10`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux shell remove --dry-run
```

### `migrate`

Converta a configuração do SetupVibe 1 para o SetupVibe 2.

```bash
setupvibe <edição> migrate [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, L, S | Mostra o plano antes da execução. |
| `--remove-legacy` `<items>` | – | texto | – | não | R, M, W, L, S | Seleciona duplicatas da versão 1 para remoção sem terminal. `go`, `rbenv`, `npm-global`, `nodesource`, `all`. |

Códigos de saída `0`, `1`, `2`, `10`, `11`, `12`, `13`.

#### Exemplo

```bash
setupvibe linux migrate --dry-run
```

Na TUI, a tela Migração (tecla `M`) e, na web, a página `/migrate` rodam o mesmo command enquanto a migração é possível. A leitura delas é `GET /api/v1/migration` e a tool `migration_status` do MCP, só leitura, que existe nas sete edições e responde `reason: "no-capability"` no WSL e no Omarchy. Veja `<edição>/docs/tui.md` e `<edição>/docs/mcp.md`.

### `upgrade`

Consulte o canal de releases ou substitua o binário pela versão verificada.

```bash
setupvibe <edição> upgrade [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--check` | – | flag | `false` | não | R, M, W, WS, O, L, S | Consulta a versão disponível e encerra antes de substituir o binário. |
| `--channel` `<channel>` | – | `stable`, `beta` | `config.json` / `stable` | não | R, M, W, WS, O, L, S | Seleciona o canal de releases consultado. |

Códigos de saída `0`, `1`, `2`, `5`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux upgrade --check
```

### `skill`

Execute o CLI de skills da Vercel. Passe os argumentos dele após `--`.

Na Omarchy e na Remote, o grupo também gerencia o catálogo de skills por agente e escopo, com `skill list`, `skill install`, `skill update` e `skill remove`; o repasse ao CLI da Vercel continua com `skill --`.

```bash
setupvibe <edição> skill -- [args]... [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `args` | – | texto (repetível) | – | não | L, S | Argumentos posicionais do CLI de skills após `--`. |

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux skill -- list
```

### `skill list`

Liste as skills do catálogo com revisão, estado e destino para um agente e um escopo.

```bash
setupvibe <edição> skill list [id] [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | texto | todo o catálogo | não | R, M, W, O | ID de uma skill do catálogo ou dos grupos `promovaweb` e `recommended`. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | não | R, M, W, O | Agente que lê a skill. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | não | R, M, W, O | Projeto da pasta atual ou conta da sessão. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `7`, `10`, `11`, `12`.

#### Exemplo

```bash
setupvibe omarchy skill list --agent claude-code
```

### `skill install`

Instale uma skill do catálogo ou um grupo para um agente e um escopo.

```bash
setupvibe <edição> skill install <id> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | texto | – | sim | R, M, W, O | ID de uma skill do catálogo ou dos grupos `promovaweb` e `recommended`. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | não | R, M, W, O | Agente que lê a skill depois da instalação. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | não | R, M, W, O | Projeto da pasta atual ou conta da sessão. |
| `--dry-run` | – | flag | `false` | não | R, M, W, O | Mostra o plano sem gravar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `5`, `6`, `7`, `10`, `11`, `12`, `14`, `30`.

#### Exemplo

```bash
setupvibe omarchy skill install promovaweb --dry-run
```

### `skill update`

Atualize para a revisão do catálogo as skills que o agente mantém no escopo.

```bash
setupvibe <edição> skill update [id] [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | texto | todo o catálogo | não | R, M, W, O | ID de uma skill do catálogo ou dos grupos `promovaweb` e `recommended`. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | não | R, M, W, O | Agente que lê a skill. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | não | R, M, W, O | Projeto da pasta atual ou conta da sessão. |
| `--dry-run` | – | flag | `false` | não | R, M, W, O | Mostra o plano sem gravar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `5`, `6`, `7`, `10`, `11`, `12`, `14`, `30`.

#### Exemplo

```bash
setupvibe omarchy skill update --dry-run
```

### `skill remove`

Remova do agente a skill ou o grupo gerenciado pelo SetupVibe.

```bash
setupvibe <edição> skill remove <id> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | texto | – | sim | R, M, W, O | ID de uma skill do catálogo ou dos grupos `promovaweb` e `recommended`. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | não | R, M, W, O | Agente que lê a skill. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | não | R, M, W, O | Projeto da pasta atual ou conta da sessão. |
| `--dry-run` | – | flag | `false` | não | R, M, W, O | Mostra o plano sem gravar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `5`, `6`, `7`, `10`, `11`, `12`, `14`, `30`.

#### Exemplo

```bash
setupvibe omarchy skill remove herdrfy --dry-run
```

### `skill vercel`

Forma interna de `skill -- <args>`: executa o CLI de skills da Vercel com os argumentos depois de `--`. Não aparece na ajuda.

```bash
setupvibe <edição> skill -- <args>...
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `args` | – | texto (repetível) | – | não | O, R | Argumentos do CLI de skills, depois de `--`. |

Códigos de saída .

#### Exemplo

```bash
setupvibe omarchy skill -- --help
```

### `report`

Gere um relatório da máquina em Markdown, com os segredos ocultos.

```bash
setupvibe <edição> report [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--output` `<file>` | – | texto | stdout | não | R, M, W, WS, O, L, S | Grava o relatório no arquivo indicado. |

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux report --output setupvibe-report.md
```

### `self`

Gerencie a instalação do próprio SetupVibe.

```bash
setupvibe <edição> self <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux self --help
```

### `self uninstall`

Remova o binário, os blocos de shell e os arquivos de estado do SetupVibe.

```bash
setupvibe <edição> self uninstall [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--items` | – | flag | `false` | não | R, M, W, O, L, S | Inclui os itens selecionados do espaço do usuário na remoção. |
| `--keep-data` | – | flag | `false` | não | R, M, W, O, L, S | Preserva o diretório de estado, os logs e os backups. |
| `--yes` | `-y` | flag | `false` | sem confirmação interativa ao aplicar | R, M, W, O, L, S | Confirma a operação sem perguntar. |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Mostra o plano antes da execução. |

Códigos de saída `0`, `1`, `2`, `10`, `11`, `12`, `13`, `130`.

#### Exemplo

```bash
setupvibe linux self uninstall --dry-run
```

### `ssh`

Gerencie o acesso por chave SSH.

No macOS e no Windows, `ssh key` cria e lista chaves locais, e `ssh test` confirma o acesso por chave.

```bash
setupvibe <edição> ssh <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ssh --help
```

### `ssh copy-id`

Autorize sua chave pública OpenSSH na conta de destino.

```bash
setupvibe <edição> ssh copy-id <target> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `target` | – | texto | – | sim | R, M, W, O, L, S | Conta e host no formato `user@host` ou apenas o host. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--port` `<port>` | – | texto | `22` | não | R, M, W, O, L, S | Define a porta SSH no destino. |
| `--key` `<file>` | – | texto | `~/.ssh/id_ed25519.pub` / `~/.ssh/id_ecdsa.pub` / `~/.ssh/id_rsa.pub` | não | R, M, W, O, L, S | Seleciona o arquivo da chave pública SSH. |
| `--password-stdin` | – | flag | `false` | não | R, O, L, S | Lê a senha remota de stdin para usar com o sshpass. |

Códigos de saída `0`, `1`, `2`, `6`, `10`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ssh copy-id deploy@203.0.113.10
```

### `ssh key`

Gerencie as chaves SSH locais no macOS e no Windows.

```bash
setupvibe <edição> ssh key <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe macos ssh key list
```

### `ssh key list`

Liste as chaves públicas e as impressões digitais SHA-256.

```bash
setupvibe <edição> ssh key list [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `6`, `10`, `11`, `12`.

#### Exemplo

```bash
setupvibe macos ssh key list --json
```

### `ssh key create`

Crie um par Ed25519 com o nome escolhido.

```bash
setupvibe <edição> ssh key create --name <name> [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--name` `<name>` | – | texto | – | sim | M, W | Nome da nova chave em `~/.ssh`. |
| `--no-passphrase` | – | flag | `false` | não | M, W | Permite uma chave privada sem senha (passphrase). |

Códigos de saída `0`, `1`, `2`, `4`, `6`, `11`, `12`.

#### Exemplo

```bash
setupvibe macos ssh key create --name deploy
```

### `ssh test`

Teste uma conexão por chave, sem pedir senha.

```bash
setupvibe <edição> ssh test <target> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `target` | – | texto | – | sim | M, W | Conta e endereço do servidor SSH. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--key` `<file.pub>` | – | texto | – | não | M, W | Chave pública da identidade a usar. |
| `--port` `<port>` | – | texto | `22` | não | M, W | Porta do servidor SSH. |

Códigos de saída `0`, `1`, `2`, `6`, `10`, `11`, `12`.

#### Exemplo

```bash
setupvibe macos ssh test deploy@203.0.113.10 --port 2222
```

### `distro`

Gerencie as distribuições WSL 2 deste usuário do Windows.

```bash
setupvibe wsl distro <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`.

#### Exemplo

```bash
setupvibe wsl distro list
```

### `distro list`

Liste as distribuições registradas ou as imagens oferecidas online.

```bash
setupvibe wsl distro list [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--available` | – | flag | `false` | não | WS | Consulta o catálogo online. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `11`.

#### Exemplo

```bash
setupvibe wsl distro list --available
```

### `distro install`

Instale o Debian ou adote a distribuição Debian com este nome.

```bash
setupvibe wsl distro install <name> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | WS | Nome da distribuição WSL. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | WS | Mostra o plano antes da execução. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `10`, `11`, `20`, `30`.

#### Exemplo

```bash
setupvibe wsl distro install Debian --dry-run
```

### `distro status`

Mostre o registro da distribuição e o estado do convidado.

```bash
setupvibe wsl distro status <name> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | WS | Nome da distribuição WSL. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `11`.

#### Exemplo

```bash
setupvibe wsl distro status Debian --json
```

### `distro start`

Inicie a distribuição.

```bash
setupvibe wsl distro start <name> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | WS | Nome da distribuição WSL. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `11`, `30`.

#### Exemplo

```bash
setupvibe wsl distro start Debian
```

### `distro stop`

Desligue a distribuição.

```bash
setupvibe wsl distro stop <name> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | WS | Nome da distribuição WSL. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `11`, `30`.

#### Exemplo

```bash
setupvibe wsl distro stop Debian
```

### `distro shell`

Abra um terminal na distribuição.

```bash
setupvibe wsl distro shell <name> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | WS | Nome da distribuição WSL. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `8`, `11`.

#### Exemplo

```bash
setupvibe wsl distro shell Debian
```

### `distro provision`

Prepare a edição Remote dentro da distribuição Debian.

```bash
setupvibe wsl distro provision <name> --user <login> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | WS | Nome da distribuição WSL. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--user` `<login>` | – | texto | – | sim | WS | Login Linux pessoal no convidado. |
| `--ssh-key` `<key-or-file>` | – | texto | – | não | WS | Chave pública do usuário, ou o caminho do arquivo dela. |
| `--nopasswd` | – | flag | `false` | não | WS | Concede sudo sem senha durante a preparação da edição Remote. |
| `--dry-run` | – | flag | `false` | não | WS | Mostra o plano antes da execução. |

Códigos de saída `0`, `1`, `2`, `3`, `5`, `6`, `7`, `10`, `11`, `12`, `13`, `30`, `130`.

#### Exemplo

```bash
setupvibe wsl distro provision Debian --user ana --ssh-key ./ana.pub --dry-run
```

### `distro export`

Exporte a distribuição para um arquivo novo.

```bash
setupvibe wsl distro export <name> <file> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | WS | Nome da distribuição WSL. |
| `file` | – | texto | – | sim | WS | Caminho absoluto do arquivo de exportação em uma unidade do Windows. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `7`, `11`, `30`.

#### Exemplo

```bash
setupvibe wsl distro export Debian C:\Backups\debian.tar
```

### `distro import`

Importe um arquivo de exportação como nova distribuição WSL 2.

```bash
setupvibe wsl distro import <name> <file> --dir <folder> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | WS | Nome da distribuição WSL. |
| `file` | – | texto | – | sim | WS | Caminho absoluto do arquivo de exportação em uma unidade do Windows. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dir` `<folder>` | – | texto | – | sim | WS | Pasta vazia no Windows para o disco importado. |
| `--dry-run` | – | flag | `false` | não | WS | Mostra o plano antes da execução. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `7`, `11`, `30`.

#### Exemplo

```bash
setupvibe wsl distro import Debian-copia C:\Backups\debian.tar --dir C:\WSL\Debian-copia --dry-run
```

### `distro remove`

Desregistre a distribuição e apague os dados depois da confirmação.

```bash
setupvibe wsl distro remove <name> --confirm <name> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | WS | Nome da distribuição WSL. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm` `<name>` | – | texto | – | sim | WS | Nome exato da distribuição a remover. |
| `--dry-run` | – | flag | `false` | não | WS | Mostra o plano antes da execução. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `11`, `30`.

#### Exemplo

```bash
setupvibe wsl distro remove Debian --confirm Debian --dry-run
```

### `qemu`

Crie e opere máquinas virtuais Debian com KVM na Omarchy.

```bash
setupvibe <edição> qemu <subcommand> [options]
```

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe omarchy qemu doctor
```

### `qemu doctor`

Confira KVM, os programas exigidos, a memória e o disco.

```bash
setupvibe <edição> qemu doctor
```

Códigos de saída `0`, `1`, `2`, `3`, `11`, `12`.

#### Exemplo

```bash
setupvibe omarchy qemu doctor --json
```

### `qemu init`

Instale os programas de virtualização e confira o KVM.

```bash
setupvibe <edição> qemu init [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | O | Mostra o plano sem gravar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `10`, `11`, `12`, `30`.

#### Exemplo

```bash
setupvibe omarchy qemu init
```

### `qemu iso`

Consulte e baixe as mídias de instalação Debian para o QEMU.

```bash
setupvibe <edição> qemu iso <subcommand>
```

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe omarchy qemu iso list
```

### `qemu iso list`

Liste as mídias Debian no cache.

```bash
setupvibe <edição> qemu iso list
```

Códigos de saída `0`, `1`, `2`, `3`, `11`, `12`.

#### Exemplo

```bash
setupvibe omarchy qemu iso list --json
```

### `qemu iso fetch`

Baixe a imagem netinst do Debian e confira a assinatura e o SHA-256.

```bash
setupvibe <edição> qemu iso fetch debian [--dry-run]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `medium` | – | `debian` | – | sim | O | Mídia do catálogo. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | O | Mostra o plano sem gravar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `11`, `12`, `14`, `30`.

#### Exemplo

```bash
setupvibe omarchy qemu iso fetch debian
```

### `qemu vm`

Gerencie as máquinas virtuais Debian com KVM.

```bash
setupvibe <edição> qemu vm <subcommand> [options]
```

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe omarchy qemu vm list
```

### `qemu vm list`

Liste as definições ativas e o estado de cada VM.

```bash
setupvibe <edição> qemu vm list
```

Códigos de saída `0`, `1`, `2`, `3`, `6`, `11`, `12`.

#### Exemplo

```bash
setupvibe omarchy qemu vm list --json
```

### `qemu vm status`

Mostre o processo, a mídia, a porta SSH e o disco de uma VM.

```bash
setupvibe <edição> qemu vm status <name>
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | O | Nome da VM: até 40 letras, dígitos, hífens ou sublinhados. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `11`, `12`.

#### Exemplo

```bash
setupvibe omarchy qemu vm status dev --json
```

### `qemu vm create`

Crie a definição de uma VM com disco persistente e a mídia de instalação.

```bash
setupvibe <edição> qemu vm create <name> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | O | Nome da VM: até 40 letras, dígitos, hífens ou sublinhados. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--iso` `<iso>` | – | texto | Debian mais novo do cache | não | O | ID da mídia no cache. |
| `--cpus` `<count>` | – | inteiro de 1 a 256 | `2` | não | O | CPUs virtuais. |
| `--memory` `<size>` | – | `M` ou `G`, de 512 MiB a 1 TiB | `4G` | não | O | Memória, como `4G` ou `2048M`. |
| `--disk` `<size>` | – | `G`, de 2 a 65536 | `30G` | não | O | Tamanho do disco qcow2. |
| `--ssh-port` `<port>` | – | inteiro de 1024 a 65535 | primeira livre a partir de 2222 | não | O | Porta de `127.0.0.1` encaminhada ao SSH do convidado. |
| `--dry-run` | – | flag | `false` | não | O | Mostra o plano sem gravar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `11`, `12`, `14`, `30`.

#### Exemplo

```bash
setupvibe omarchy qemu vm create dev
```

### `qemu vm start`

Ligue o QEMU com KVM e rede privada.

```bash
setupvibe <edição> qemu vm start <name> [--dry-run]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | O | Nome da VM: até 40 letras, dígitos, hífens ou sublinhados. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | O | Mostra o plano sem gravar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `7`, `11`, `12`, `30`.

#### Exemplo

```bash
setupvibe omarchy qemu vm start dev
```

### `qemu vm stop`

Peça o desligamento ACPI e confira o fim do processo.

```bash
setupvibe <edição> qemu vm stop <name> [--dry-run]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | O | Nome da VM: até 40 letras, dígitos, hífens ou sublinhados. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | O | Mostra o plano sem gravar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `10`, `11`, `12`, `30`.

#### Exemplo

```bash
setupvibe omarchy qemu vm stop dev
```

### `qemu vm eject`

Tire a mídia da definição para o próximo boot sair do disco.

```bash
setupvibe <edição> qemu vm eject <name> [--dry-run]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | O | Nome da VM: até 40 letras, dígitos, hífens ou sublinhados. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | O | Mostra o plano sem gravar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `11`, `12`, `30`.

#### Exemplo

```bash
setupvibe omarchy qemu vm eject dev
```

### `qemu vm console`

Abra o console gráfico da VM pelo socket privado.

```bash
setupvibe <edição> qemu vm console <name>
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | O | Nome da VM: até 40 letras, dígitos, hífens ou sublinhados. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `8`, `11`, `12`.

#### Exemplo

```bash
setupvibe omarchy qemu vm start dev && setupvibe omarchy qemu vm console dev
```

### `qemu vm provision`

Confira a identidade SSH fixada do convidado e prepare nele a edição Remote.

```bash
setupvibe <edição> qemu vm provision <name> --user <login> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | O | Nome da VM: até 40 letras, dígitos, hífens ou sublinhados. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--user` `<login>` | – | texto | – | sim | O | Login Linux pessoal no convidado. |
| `--host-key` `<key-or-file>` | – | texto | chave já fixada | não | O | Chave pública SSH do host lida no console, ou o caminho do arquivo `.pub`. |
| `--identity` `<file>` | – | texto | chaves do agente SSH | não | O | Arquivo de identidade SSH local. |
| `--dry-run` | – | flag | `false` | não | O | Mostra o plano sem gravar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `10`, `11`, `12`, `13`, `30`, `130`.

#### Exemplo

```bash
setupvibe omarchy qemu vm provision dev --user ana --host-key ~/dev-host.pub
```

### `qemu vm rekey`

Troque a chave SSH do host fixada para uma VM, depois de ver a impressão digital antiga e a nova (spec 0078).

```bash
setupvibe <edição> qemu vm rekey <name> --host-key <key> --confirm <name> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | O | Nome da VM: até 40 letras, dígitos, hífens ou sublinhados. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--host-key` `<key>` | – | texto ou caminho | – | sim | O | Nova chave pública do host, lida no console da VM, ou o caminho do arquivo `.pub`. |
| `--confirm` `<name>` | – | texto | – | sim | O | Nome exato da VM. |
| `--dry-run` | – | flag | `false` | não | O | Mostra o plano sem gravar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `11`, `12`, `30`.

#### Exemplo

```bash
setupvibe omarchy qemu vm rekey dev --host-key /home/ana/dev_host.pub --confirm dev --dry-run
```

### `qemu vm remove`

Remova a definição de uma VM; o disco fica, salvo com `--delete-disk`.

```bash
setupvibe <edição> qemu vm remove <name> --confirm <name> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | O | Nome da VM: até 40 letras, dígitos, hífens ou sublinhados. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm` `<name>` | – | texto | – | sim | O | Nome exato da VM. |
| `--delete-disk` | – | flag | `false` | não | O | Apaga também o disco e a pasta da VM. |
| `--dry-run` | – | flag | `false` | não | O | Mostra o plano sem gravar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `11`, `12`, `30`.

#### Exemplo

```bash
setupvibe omarchy qemu vm remove dev --confirm dev
```

### `pack`

Consulte e gerencie o pack Promovaweb da Omarchy.

```bash
setupvibe <edição> pack <subcommand> [options]
```

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe omarchy pack list
```

### `pack list`

Liste os packs e os componentes de cada um.

```bash
setupvibe <edição> pack list
```

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe omarchy pack list --json
```

### `pack show`

Consulte arquivos, dependências, autoria e licença de um pack.

```bash
setupvibe <edição> pack show <pack>
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `pack` | – | `promovaweb` | – | sim | O | Identificador do pack. |

Códigos de saída `0`, `1`, `2`, `6`, `11`, `12`.

#### Exemplo

```bash
setupvibe omarchy pack show promovaweb --json
```

### `pack install`

Instale os componentes escolhidos do pack.

```bash
setupvibe <edição> pack install <pack> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `pack` | – | `promovaweb` | – | sim | O | Identificador do pack. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--component` `<ids>` | – | texto | todos | não | O | IDs de componentes separados por vírgula: `shortcuts`, `portal`, `theme`, `wallpaper`, `plugin`, `tmux`. |
| `--dry-run` | – | flag | `false` | não | O | Mostra o plano e os conflitos antes de gravar. |
| `--backup-existing` | – | flag | `false` | não | O | Guarda no recibo e substitui um arquivo diferente no destino. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `7`, `11`, `12`, `14`, `30`.

#### Exemplo

```bash
setupvibe omarchy pack install promovaweb
```

### `pack update`

Atualize os arquivos gerenciados que mantêm o conteúdo instalado.

```bash
setupvibe <edição> pack update <pack> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `pack` | – | `promovaweb` | – | sim | O | Identificador do pack. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--component` `<ids>` | – | texto | todos | não | O | IDs de componentes separados por vírgula: `shortcuts`, `portal`, `theme`, `wallpaper`, `plugin`, `tmux`. |
| `--dry-run` | – | flag | `false` | não | O | Mostra o plano e os conflitos antes de gravar. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `7`, `11`, `12`, `14`, `30`.

#### Exemplo

```bash
setupvibe omarchy pack update promovaweb
```

### `pack remove`

Remova os componentes escolhidos e restaure as cópias guardadas.

```bash
setupvibe <edição> pack remove <pack> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `pack` | – | `promovaweb` | – | sim | O | Identificador do pack. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--component` `<ids>` | – | texto | todos | não | O | IDs de componentes separados por vírgula: `shortcuts`, `portal`, `theme`, `wallpaper`, `plugin`, `tmux`. |
| `--dry-run` | – | flag | `false` | não | O | Mostra o plano e os conflitos antes de gravar. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `7`, `11`, `12`, `14`, `30`.

#### Exemplo

```bash
setupvibe omarchy pack remove promovaweb
```

### `user`

Consulte contas Linux e gerencie suas permissões.

```bash
setupvibe <edição> user <subcomando> [options]
```

![Saída de user list com UID, GID, diretório e shell de cada conta](images/cli/linux-user-list.png)

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux user --help
```

### `user list`

Liste as contas do NSS ou consulte uma pelo nome exato.

```bash
setupvibe <edição> user list [name] [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | todas as contas | não | R, O, L, S | Nome da conta Linux. |

Códigos de saída `0`, `1`, `2`, `6`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux user list --json
```

### `user create`

Crie uma conta Linux e escolha como ela poderá acessar a máquina.

```bash
setupvibe <edição> user create [name] [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | prompt em TTY | fora do prompt | R, O, L, S | Nome da conta Linux. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--ssh-key` `<key-or-file>` | – | texto | – | não | R, O, L, S | Lê a chave pública OpenSSH como texto ou de um arquivo. |
| `--sudo` | – | flag | `false` | não | R, O, L, S | Concede sudo com senha. |
| `--nopasswd` | – | flag | `false` | não | R, O, L, S | Concede sudo sem senha. |
| `--password-stdin` | – | flag | `false` | não | R, O, L, S | Lê do pipe uma linha com a senha local da nova conta. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano antes da execução. |

Códigos de saída `0`, `1`, `2`, `10`, `11`, `12`, `13`, `130`.

#### Exemplo

```bash
setupvibe linux user create dev --dry-run
```

### `user sudo`

Conceda sudo a uma conta existente.

```bash
setupvibe <edição> user sudo <name> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, O, L, S | Nome da conta Linux. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--nopasswd` | – | flag | `false` | não | R, O, L, S | Concede sudo sem senha. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano antes da execução. |

Códigos de saída `0`, `1`, `2`, `10`, `11`, `12`, `13`.

#### Exemplo

```bash
setupvibe linux user sudo dev --dry-run
```

### `user nopasswd`

Adicione ou retire a regra de sudo sem senha do SetupVibe.

```bash
setupvibe <edição> user nopasswd <name> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, O, L, S | Nome da conta Linux. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--remove` | – | flag | `false` | não | R, O, L, S | Retira a regra de sudo sem senha criada pelo SetupVibe. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano antes da execução. |

Códigos de saída `0`, `1`, `2`, `10`, `11`, `12`, `13`.

#### Exemplo

```bash
setupvibe linux user nopasswd dev --remove --dry-run
```

### `security`

Gerencie o módulo de segurança da edição.

```bash
setupvibe <edição> security <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux security --help
```

### `security apply`

Aplique o plano de firewall, SSH, fail2ban, atualizações e sincronização de horário.

```bash
setupvibe <edição> security apply [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--timezone` `<zone>` | – | texto | – | não | L, S | Define o fuso horário, como `America/Sao_Paulo`. |
| `--swarm` | – | flag | `false` | não | L, S (efeito em S) | Abre no firewall as portas usadas pelo Docker Swarm no Server. |
| `--dry-run` | – | flag | `false` | não | L, S | Mostra o plano antes da execução. |
| `--confirm-security` | – | flag | `false` | não | L, S (efeito em S) | Confirma as alterações de firewall e SSH do Server quando há sessão gráfica. |

Códigos de saída `0`, `1`, `2`, `10`, `11`, `12`, `13`, `130`.

#### Exemplo

```bash
setupvibe linux security apply --dry-run
```

### `security remove`

Use o estado salvo para desfazer a configuração de segurança. Os pacotes continuam instalados.

```bash
setupvibe <edição> security remove [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | L, S | Mostra o plano antes da execução. |

Códigos de saída `0`, `1`, `2`, `3`, `10`, `11`, `12`, `13`.

#### Exemplo

```bash
setupvibe linux security remove --dry-run
```

### `about`

Consulte a versão, o executável, o runtime, a plataforma e os créditos.

```bash
setupvibe <edição> about [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux about
```

### `config`

Consulte ou altere as preferências do usuário.

```bash
setupvibe <edição> config <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `3`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux config --help
```

### `config list`

Liste os valores efetivos após combinar preferências gravadas e padrões. Também aceita `ls`.

```bash
setupvibe <edição> config list [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `3`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux config list
```

### `config get`

Leia o valor de uma chave.

```bash
setupvibe <edição> config get <key> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | texto | – | sim | R, M, W, WS, O, L, S | Chave de preferência em notação de ponto, como `output.format`. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux config get tui.initialTab
```

### `config set`

Grave um valor em `settings.json` usando o tipo da chave.

```bash
setupvibe <edição> config set <key> <value> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | texto | – | sim | R, M, W, WS, O, L, S | Chave de preferência em notação de ponto, como `output.format`. |
| `value` | – | texto | – | sim | R, M, W, WS, O, L, S | Valor como texto. Para booleanos, use `true/false`, `yes/no`, `1/0` ou `on/off`. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux config set output.format json
```

### `config unset`

Remova uma preferência gravada para voltar ao padrão da chave, quando houver. Também aceita `rm`.

```bash
setupvibe <edição> config unset <key> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | texto | – | sim | R, M, W, WS, O, L, S | Chave de preferência em notação de ponto, como `output.format`. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux config unset telemetry.enabled
```

### `config path`

Localize o diretório de dados, as preferências e os arquivos do cofre.

```bash
setupvibe <edição> config path [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux config path
```

### `config schema`

Consulte as chaves conhecidas, os tipos e os padrões.

```bash
setupvibe <edição> config schema [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux config schema --json
```

### `config export`

Exporte a seleção de itens e a identidade Git para um arquivo de respostas.

```bash
setupvibe <edição> config export [file] [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | texto | stdout | não | R, M, W, O, L, S | Caminho do arquivo de respostas exportado. |

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux config export setupvibe.json
```

### `config import`

Instale os itens e aplique a identidade Git de um arquivo exportado.

```bash
setupvibe <edição> config import <file> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | texto | – | sim | R, M, W, O, L, S | Caminho do arquivo de respostas exportado. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Mostra o plano antes da execução. |
| `--confirm-security` | – | flag | `false` | não | R, M, W, O, L, S (efeito em S) | Confirma as alterações de firewall e SSH do Server quando há sessão gráfica. |

Códigos de saída `0`, `1`, `2`, `3`, `10`, `11`, `12`, `13`, `130`.

#### Exemplo

```bash
setupvibe linux config import setupvibe.json --dry-run
```

### `credentials`

Gerencie os segredos do cofre local cifrado com AES-256-GCM. Também aceita `cred`.

```bash
setupvibe <edição> credentials <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux credentials --help
```

### `credentials set`

Grave ou substitua uma credencial lida do terminal ou de stdin.

```bash
setupvibe <edição> credentials set <name> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, M, W, WS, O, L, S | Nome da credencial. Use minúsculas, números, ponto, hífen e sublinhado. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--stdin` | – | flag | `false` | não | R, M, W, WS, O, L, S | Lê o valor da primeira linha de stdin, inclusive em um terminal interativo. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux credentials set openai.api_key
```

### `credentials get`

Leia a credencial mascarada ou solicite o valor completo.

```bash
setupvibe <edição> credentials get <name> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, M, W, WS, O, L, S | Nome da credencial. Use minúsculas, números, ponto, hífen e sublinhado. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--reveal` | – | flag | `false` | não | R, M, W, WS, O, L, S | Mostra o valor completo. O JSON usa o campo `value`. |

Códigos de saída `0`, `1`, `2`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux credentials get openai.api_key
```

### `credentials list`

Liste os nomes gravados no cofre. Também aceita `ls`.

```bash
setupvibe <edição> credentials list [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux credentials list --json
```

### `credentials remove`

Remova uma credencial pelo nome. Também aceita `rm`.

```bash
setupvibe <edição> credentials remove <name> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, M, W, WS, O, L, S | Nome da credencial. Use minúsculas, números, ponto, hífen e sublinhado. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux credentials remove github.token
```

### `credentials status`

Consulte o caminho do cofre, a origem da chave mestra e o número de credenciais.

```bash
setupvibe <edição> credentials status [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux credentials status
```

### `credentials clear`

Apague o cofre. A chave mestra permanece no disco.

```bash
setupvibe <edição> credentials clear [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | flag | `false` | sem confirmação interativa | R, M, W, WS, O, L, S | Confirma a operação sem perguntar. |

Códigos de saída `0`, `1`, `2`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux credentials clear --help
```

### `credentials rotate-key`

Cifre novamente o cofre com uma nova chave mestra.

```bash
setupvibe <edição> credentials rotate-key [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--from-env` | – | flag | `false` | não | R, M, W, WS, O, L, S | Usa os 64 dígitos hexadecimais de `SETUPVIBE_MASTER_KEY` como nova chave e lê a atual de `master.key`. |

Códigos de saída `0`, `1`, `2`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux credentials rotate-key --help
```

### `mcp`

Inicie o servidor MCP em stdio ou consulte o catálogo para agentes.

```bash
setupvibe <edição> mcp [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--list` | – | flag | `false` | não | R, M, W, WS, O, L, S | Lista as ferramentas, os recursos e os prompts e encerra. |

Códigos de saída `0`, `1`, `2`, `9`.

#### Exemplo

```bash
setupvibe linux mcp --list --json
```

### `mcp install`

Configure o servidor MCP nos clientes Claude Code, Codex e OpenCode encontrados. O servidor fica registrado com a edição ativa, como `setupvibe linux mcp`.

```bash
setupvibe <edição> mcp install [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, WS, O, L, S | Mostra o plano antes da execução. |

Códigos de saída `0`, `1`, `2`, `10`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux mcp install --dry-run
```

### `docs`

Leia a documentação embutida completa ou um tópico no idioma escolhido.

```bash
setupvibe <edição> docs [topic] [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `topic` | – | `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference` | todos | não | R, M, W, WS, O, L, S | Tópico da documentação embutida. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--lang` `<language>` | – | `pt-BR`, `en` | `SETUPVIBE_LANG` / locale | não | R, M, W, WS, O, L, S | Seleciona o idioma dos manuais. |

Códigos de saída `0`, `1`, `2`.

#### Exemplo

```bash
setupvibe linux docs
```

### `doctor`

Confira o runtime, o estado, os itens e os arquivos da versão anterior.

No macOS e no Windows, `--fix` aplica os reparos suportados. Na WSL, `doctor` verifica o Windows, a virtualização, o backend WSL e os reinícios pendentes.

```bash
setupvibe <edição> doctor [options]
```

![Diagnóstico do CLI com verificações do runtime e do ambiente de trabalho](images/cli/linux-doctor.png)

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--fix` | – | flag | `false` | não | R, M, W, O, L, S | Aplica as correções automáticas e lista os ajustes que exigem intervenção. |
| `--repair-windows` | – | flag | `false` | não | R, W, O, L, S (executa no Windows) | Executa o reparo do Windows em PowerShell elevado. |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Mostra as etapas de `--fix` ou `--repair-windows` sem aplicá-las. |
| `--non-interactive` | – | flag | `false` | não | M, W | Executa sem caixas de diálogo. |
| `--allow-elevation` | – | flag | `false` | não | M, W | Permite operações do sistema que pedem sudo ou UAC. |

Códigos de saída `0`, `1`, `2`, `3`, `5`, `6`, `10`, `11`, `12`, `13`, `20`, `30`.

#### Exemplo

```bash
setupvibe linux doctor --json
```

### `completion`

Gere o script de completion para o seu shell.

```bash
setupvibe <edição> completion <shell> [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `shell` | – | `bash`, `zsh`, `fish`, `powershell` | – | sim | R, M, W, WS, O, L, S | Shell que vai carregar o script. |

Códigos de saída `0`, `1`, `2`.

#### Exemplo

```bash
setupvibe linux completion bash
```

### `service`

Rode, instale e consulte o serviço do SetupVibe (HTTP, estatísticas e interface web).

```bash
setupvibe linux service <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux service --help
```

### `service run`

Rode o serviço em primeiro plano; `--service` faz o mesmo.

```bash
setupvibe server service run [--host <address>] [--port <number>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--host` `<address>` | – | texto | `service.host` | não | R, O, L, S | Endereço em que o serviço escuta. |
| `--port` `<number>` | – | inteiro de 1 a 65535 | `service.port` | não | R, O, L, S | Porta TCP do serviço. |

Códigos de saída `0`, `1`, `2`, `3`, `5`, `11`, `12`, `30`.

#### Exemplo

```bash
setupvibe linux service run --host 127.0.0.1 --port 8282
```

### `service install`

Instale e inicie a unit `setupvibe.service` do systemd.

```bash
setupvibe server service install [--dry-run] [--yes]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra a unit e os passos sem gravar. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Não pede confirmação. |

Códigos de saída `0`, `1`, `2`, `10`, `11`, `12`, `13`.

#### Exemplo

```bash
setupvibe linux service install --dry-run
```

### `service uninstall`

Pare e remova a unit, mantendo `service.db`.

```bash
setupvibe server service uninstall [--dry-run] [--yes]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra os passos sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Não pede confirmação. |

Códigos de saída `0`, `1`, `2`, `10`, `11`, `12`, `13`.

#### Exemplo

```bash
setupvibe server service uninstall --dry-run
```

### `service status`

Veja a unit, o endereço, as fontes e o banco do serviço. O endereço é o do serviço em execução (`addressSource: running`) ou, com ele parado, o das chaves `service.host` e `service.port`.

```bash
setupvibe server service status
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `3`, `11`, `12`.

#### Exemplo

```bash
setupvibe server service status --json
```

### `service url`

Liste os endereços do serviço, marcando o Tailscale, na porta em que o serviço em execução escuta, mais a tela API (`/api-docs`) e o documento OpenAPI.

```bash
setupvibe server service url
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `3`, `11`, `12`.

#### Exemplo

```bash
setupvibe server service url
```

### `service openapi`

Imprima o documento OpenAPI 3.1 da API do serviço desta edição, sem o serviço rodando: o mesmo de `/api/v1/openapi.json` e da tela API da web (`/api-docs`).

```bash
setupvibe server service openapi
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `3`, `11`, `12`.

#### Exemplo

```bash
setupvibe server service openapi > openapi.json
```

### `service reset-pin`

Redefina pelo terminal o PIN de 6 dígitos da conta do serviço, encerre todas as sessões e destrave a entrada. Substitui o `service reset-password`, que não existe mais.

```bash
setupvibe server service reset-pin [--pin-stdin]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--pin-stdin` | – | booleano | desligado | não | R, O, L, S | Lê o novo PIN da primeira linha do stdin. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
printf '%s\n' "$NOVO_PIN" | setupvibe server service reset-pin --pin-stdin
```

### `service mcp-url`

Mostre, gere ou revogue a URL do MCP por HTTP do serviço.

```bash
setupvibe server service mcp-url [--rotate | --revoke]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--rotate` | – | booleano | desligado | não | R, O, L, S | Gera uma URL nova e a mostra uma única vez. |
| `--revoke` | – | booleano | desligado | não | R, O, L, S | Apaga a URL e desliga o MCP por HTTP. |

Códigos de saída `0`, `1`, `2`, `3`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server service mcp-url --rotate
```

### `service api-key`

Gere ou revogue a chave da API do serviço.

```bash
setupvibe server service api-key <create|revoke>
```

Aceita somente as opções globais.

Códigos de saída `0`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server service api-key create
```

### `service api-key create`

Gere a chave da API e veja-a uma única vez.

```bash
setupvibe server service api-key create [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Prévia sem gravar. |

Códigos de saída `0`, `1`, `3`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server service api-key create --dry-run
```

### `service api-key revoke`

Revogue a chave da API do serviço.

```bash
setupvibe server service api-key revoke [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Prévia sem gravar. |

Códigos de saída `0`, `1`, `3`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server service api-key revoke
```

### `service settings`

Veja ou mude as permissões da API e do Docker do serviço.

```bash
setupvibe server service settings [--api <on|off>] [--docker <on|off>] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--api` | – | `on`, `off` | mantém o valor atual | não | R, O, L, S | Liga ou desliga a API. |
| `--docker` | – | `on`, `off` | mantém o valor atual | não | R, O, L, S | Liga ou desliga o acesso ao socket do Docker. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Prévia sem gravar. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server service settings --api on --dry-run
```

### `docker`

Leia e opere o Docker local pela API da Engine, inclusive o Swarm e o histórico de logs.

```bash
setupvibe server docker <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker info
```

### `docker info`

Veja a versão da Engine, as contagens e o uso de disco.

```bash
setupvibe server docker info
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker info --json
```

### `docker containers`

Liste os containers com estado, portas, CPU e memória.

```bash
setupvibe server docker containers
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker containers --json
```

### `docker services`

Liste os serviços do Swarm com modo e réplicas.

```bash
setupvibe server docker services
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker services
```

### `docker networks`

Liste as redes com driver, escopo e containers.

```bash
setupvibe server docker networks
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker networks
```

### `docker volumes`

Liste os volumes com o tamanho medido pelo serviço.

```bash
setupvibe server docker volumes
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker volumes --json
```

### `docker images`

Liste as imagens com tamanho e uso.

```bash
setupvibe server docker images
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker images
```

### `docker logs`

Leia ou acompanhe os logs de um container ou de um serviço do Swarm.

```bash
setupvibe server docker logs <kind> <ref> [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--follow` | `-f` | booleano | desligado | não | R, O, L, S | Acompanha novas linhas até interrupção. |
| `--tail` | `-n` | inteiro de 1 a 5000 | `200` | não | R, O, L, S | Quantidade de linhas finais a ler. |
| `--since` | – | texto | – | não | R, O, L, S | Mostra linhas desde uma duração relativa (`10m`, `1h`), timestamp Unix ou data ISO 8601. |
| `--timestamps` | `-t` | booleano | ligado | não | R, O, L, S | Inclui o horário em cada linha. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker logs container web-1 --tail 200
```

### `docker logs history`

Reúne o histórico local de logs do Docker, guardado pelo serviço do SetupVibe: `sources`, `show`, `enable`, `disable`, `read`, `export` e `clear`.

```bash
setupvibe server docker logs history <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker logs history sources
```

### `docker logs history sources`

Lista as fontes do histórico local de logs, com retenção, linhas, tamanho, última coleta e o teto global de disco.

```bash
setupvibe server docker logs history sources
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker logs history sources
```

### `docker logs history show`

Mostra uma fonte do histórico: estado, retenção, dias guardados com linhas e tamanho, o cursor e as lacunas registradas.

```bash
setupvibe server docker logs history show <kind> <ref>
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker logs history show service app_web
```

### `docker logs history enable`

Liga o histórico local de um container ou de um serviço do Swarm, ou troca a retenção de uma fonte que já existe. A guarda começa ao ligar: logs anteriores não entram.

```bash
setupvibe server docker logs history enable <kind> <ref> [--retention-days <days>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--retention-days` | – | inteiro | `7` | não | R, O, L, S | Dias guardados, de 1 a 90. Numa fonte que já existe, troca a retenção. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com a retenção, o teto global e o aviso, sem gravar. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker logs history enable service app_web --retention-days 14 --dry-run
```

### `docker logs history disable`

Para a coleta de uma fonte e preserva o que já foi guardado.

```bash
setupvibe server docker logs history disable <kind> <ref> [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano sem mudar nada. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker logs history disable container web-1 --dry-run
```

### `docker logs history read`

Lê as linhas guardadas de uma fonte, da mais antiga para a mais nova, com filtro de período, texto e saída, em páginas.

```bash
setupvibe server docker logs history read <kind> <ref> [--from <time>] [--to <time>] [--day <YYYY-MM-DD>] [--query <text>] [--stream <stream>] [--limit <lines>] [--cursor <cursor>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--from` | – | texto | início do histórico | não | R, O, L, S | Início do período: ISO 8601, segundos Unix ou duração para trás (`1h`, `2d`). |
| `--to` | – | texto | agora | não | R, O, L, S | Fim do período, nas mesmas formas de `--from`. |
| `--day` | – | texto | – | não | R, O, L, S | Um dia inteiro em UTC. |
| `--query` | `-q` | texto | – | não | R, O, L, S | Texto procurado na linha ou no nome da tarefa, sem diferença de maiúsculas. |
| `--stream` | – | `stdout`, `stderr`, `tty` | todas | não | R, O, L, S | Só esta saída. |
| `--limit` | `-n` | inteiro | `200` | não | R, O, L, S | Linhas por página, de 1 a 5000. |
| `--cursor` | – | texto | – | não | R, O, L, S | Cursor `next_cursor` da página anterior. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker logs history read service app_web --day 2026-12-28 --stream stderr
```

### `docker logs history export`

Exporta como texto simples as linhas guardadas que passam no filtro, sem paginação.

```bash
setupvibe server docker logs history export <kind> <ref> [--from <time>] [--to <time>] [--day <YYYY-MM-DD>] [--query <text>] [--stream <stream>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--from` | – | texto | início do histórico | não | R, O, L, S | Início do período: ISO 8601, segundos Unix ou duração para trás (`1h`, `2d`). |
| `--to` | – | texto | agora | não | R, O, L, S | Fim do período, nas mesmas formas de `--from`. |
| `--day` | – | texto | – | não | R, O, L, S | Um dia inteiro em UTC. |
| `--query` | `-q` | texto | – | não | R, O, L, S | Texto procurado na linha ou no nome da tarefa, sem diferença de maiúsculas. |
| `--stream` | – | `stdout`, `stderr`, `tty` | todas | não | R, O, L, S | Só esta saída. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker logs history export service app_web --day 2026-12-28
```

### `docker logs history clear`

Apaga de vez os arquivos e os dados guardados de uma fonte. Não há como desfazer.

```bash
setupvibe server docker logs history clear <kind> <ref> [--confirm-name <name>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-name` | – | texto | – | sim | R, O, L, S | Nome exato da fonte (`source_key`). Obrigatória sem `--dry-run`; sem ela, nada é apagado. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Aceita e não muda nada: a confirmação é o nome em `--confirm-name`. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano com dias, linhas e tamanho que seriam apagados. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker logs history clear service app_web --dry-run
```

### `docker container`

Inicie, pare, reinicie ou remova um container.

```bash
setupvibe server docker container <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker container stop web-1 --dry-run
```

### `docker container start`

Inicie um container.

```bash
setupvibe server docker container start <container> [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano sem executar. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker container start web-1
```

### `docker container stop`

Pare um container em execução.

```bash
setupvibe server docker container stop <container> [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano sem executar. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker container stop web-1 --dry-run
```

### `docker container restart`

Reinicie um container.

```bash
setupvibe server docker container restart <container> [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano sem executar. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker container restart web-1
```

### `docker container remove`

Remova um container parado, sem forçar.

```bash
setupvibe server docker container remove <container> [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | – | booleano | desligado | não | R, O, L, S | Confirma a remoção sem perguntar. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano sem executar. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker container remove web-1 --yes
```

### `docker service`

Escale, reinicie ou remova um serviço do Docker Swarm.

```bash
setupvibe server docker service <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker service scale app_web 3 --dry-run
```

### `docker service scale`

Escale um serviço replicado do Swarm para o número de réplicas informado.

```bash
setupvibe server docker service scale <service> <replicas> [--service-version <index>] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--service-version` | – | inteiro maior ou igual a 0 | versão atual | não | R, O, L, S | Índice de versão esperado do serviço no Swarm, lido no plano. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano sem executar. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker service scale app_web 3 --dry-run
```

### `docker service restart`

Reinicie um serviço do Swarm incrementando `ForceUpdate`.

```bash
setupvibe server docker service restart <service> [--service-version <index>] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--service-version` | – | inteiro maior ou igual a 0 | versão atual | não | R, O, L, S | Índice de versão esperado do serviço no Swarm, lido no plano. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano sem executar. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker service restart worker --dry-run
```

### `docker service remove`

Remova um serviço avulso do Swarm (recusa serviços que pertencem a uma stack).

```bash
setupvibe server docker service remove <service> [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a remoção sem perguntar. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano sem executar. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker service remove worker --yes
```

### `docker stacks`

Liste as stacks do Docker Swarm com serviços, réplicas, origem do arquivo e data de atualização.

```bash
setupvibe server docker stacks
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker stacks
```

### `docker stack`

Inspecione, busque candidatos, adote, libere, mapeie, salve, faça deploy ou remova uma stack do Docker Swarm.

```bash
setupvibe server docker stack <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker stack show redis
```

### `docker stack show`

Mostre os serviços, redes, configs, segredos e os metadados do arquivo fonte registrado de uma stack.

```bash
setupvibe server docker stack show <name> [--yaml]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--yaml` | – | booleano | desligado | não | R, O, L, S | Imprime somente o conteúdo do arquivo fonte registrado. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker stack show redis
```

### `docker stack candidates`

Busque arquivos Compose candidatos em disco nas pastas de `docker.stackSearchPaths`, ordenados por semelhança com os serviços em execução.

```bash
setupvibe server docker stack candidates [name]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker stack candidates redis
```

### `docker stack adopt`

Vincule uma stack do Swarm ao seu arquivo Compose fonte na tabela `managed_stacks` do `service.db`.

```bash
setupvibe server docker stack adopt <name> --file <path> [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--file` | `-f` | caminho | – | sim | R, O, L, S | Caminho do arquivo Compose fonte em disco. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a adoção sem perguntar. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano com comparação arquivo × Swarm sem gravar no banco. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker stack adopt redis --file ~/stacks-internos/redis/redis.yaml --dry-run
```

### `docker stack release`

Deixe de gerir uma stack em `managed_stacks` sem tocar no arquivo fonte nem no Swarm.

```bash
setupvibe server docker stack release <name> [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a liberação sem perguntar. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano sem alterar o `service.db`. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker stack release redis --dry-run
```

### `docker stack graph`

Monte o mapa visual de serviços, redes, volumes, segredos, configs, portas e diferenças entre o arquivo fonte e o Swarm.

```bash
setupvibe server docker stack graph <name>
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker stack graph redis
```

### `docker stack save`

Valide com `docker stack config` na pasta do arquivo fonte e salve o YAML com trava `--base-sha256` e histórico de até 10 versões.

```bash
setupvibe server docker stack save <name> --file <path> [--base-sha256 <hex>] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--file` | `-f` | caminho ou `-` | – | sim | R, O, L, S | Caminho do arquivo YAML ou `-` para ler da entrada padrão. |
| `--base-sha256` | – | texto hexadecimal | – | não | R, O, L, S | SHA-256 esperado do arquivo fonte atual (obrigatório em stacks geridas). |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Valida o YAML sem gravar o arquivo em disco. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker stack save demo --file ./stack.yml --dry-run
```

### `docker stack deploy`

Faça o deploy de uma stack do Swarm a partir do arquivo fonte registrado.

```bash
setupvibe server docker stack deploy <name> [--prune] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--prune` | – | booleano | desligado | não | R, O, L, S | Remove serviços que não estão mais definidos no arquivo fonte. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma o deploy sem perguntar. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano de deploy sem alterar o Swarm. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker stack deploy demo --dry-run
```

### `docker stack remove`

Remova uma stack do Swarm e, opcionalmente, apague a pasta gerida pelo SetupVibe (nunca apaga arquivo fonte adotado).

```bash
setupvibe server docker stack remove <name> [--delete-file] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--delete-file` | – | booleano | desligado | não | R, O, L, S | Apaga a pasta em `~/.setupvibe/stacks/<nome>/` e versões; preserva arquivo fonte adotado. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a remoção sem perguntar. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano de remoção sem alterar o Swarm. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker stack remove demo --dry-run
```

### `docker image`

Remova uma imagem.

```bash
setupvibe server docker image <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker image remove nginx:1.27 --dry-run
```

### `docker image remove`

Remova uma imagem sem uso, sem forçar.

```bash
setupvibe server docker image remove <image> [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | – | booleano | desligado | não | R, O, L, S | Confirma a remoção sem perguntar. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano sem executar. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker image remove nginx:1.27 --yes
```

### `docker volume`

Mostre, crie ou remova um volume.

```bash
setupvibe server docker volume <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker volume remove pgdata --dry-run
```

### `docker volume remove`

Remova um volume sem uso, sem forçar.

```bash
setupvibe server docker volume remove <name> [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | – | booleano | desligado | não | R, O, L, S | Confirma a remoção sem perguntar. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano sem executar. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker volume remove pgdata --yes
```

### `docker volume show`

Mostra um volume com driver, ponto de montagem, tamanho medido pelo serviço, etiquetas e os containers que o usam.

```bash
setupvibe server docker volume show <name>
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker volume show pgdata
```

### `docker volume create`

Cria um volume do Docker, com driver e etiquetas.

```bash
setupvibe server docker volume create <name> [--driver <driver>] [--label <key=value>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--driver` | `-d` | texto | `local` | não | R, O, L, S | Driver do volume. |
| `--label` | `-l` | texto | – | não | R, O, L, S | Etiqueta `chave=valor`. Pode repetir. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano sem mudar nada. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker volume create pgdata --label app=n8n --dry-run
```

### `docker network`

Mostre, crie ou remova uma rede.

```bash
setupvibe server docker network <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker network remove app-net --dry-run
```

### `docker network remove`

Remova uma rede sem containers ligados.

```bash
setupvibe server docker network remove <network> [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | – | booleano | desligado | não | R, O, L, S | Confirma a remoção sem perguntar. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano sem executar. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker network remove app-net --yes
```

### `docker network show`

Mostra uma rede com driver, escopo, sub-redes, etiquetas, os containers ligados e os serviços do Swarm que a usam.

```bash
setupvibe server docker network show <network>
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker network show app
```

### `docker network create`

Cria uma rede `overlay` do Swarm ou uma rede `bridge` local.

```bash
setupvibe server docker network create <name> [--driver <driver>] [--attachable] [--internal] [--subnet <cidr>] [--label <key=value>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--driver` | `-d` | `overlay`, `bridge` | `overlay` | não | R, O, L, S | Driver da rede. `overlay` liga as máquinas do Swarm; `bridge` fica numa máquina só. |
| `--attachable` | – | booleano | desligado | não | R, O, L, S | Deixa containers avulsos entrarem na rede. Só com `overlay`. |
| `--internal` | – | booleano | desligado | não | R, O, L, S | Rede sem saída para fora. |
| `--subnet` | – | texto | escolhida pelo Docker | não | R, O, L, S | Sub-rede em CIDR, IPv4 ou IPv6. |
| `--label` | `-l` | texto | – | não | R, O, L, S | Etiqueta `chave=valor`. Pode repetir. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano sem mudar nada. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker network create app --driver overlay --attachable --dry-run
```

### `docker nodes`

Lista os nós do Swarm com papel, disponibilidade, estado, versão da Engine, endereço e líder, e resume o quórum.

```bash
setupvibe server docker nodes
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker nodes
```

### `docker node`

Reúne as ações sobre um nó do Swarm: `show`, `availability`, `promote`, `demote`, `label` e `remove`.

```bash
setupvibe server docker node <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker node show web-2
```

### `docker node show`

Mostra um nó com papel, disponibilidade, estado, endereço, versão, etiquetas, o quórum dos managers e as tarefas que rodam nele.

```bash
setupvibe server docker node show <node>
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker node show web-2
```

### `docker node availability`

Troca a disponibilidade de um nó: `active` recebe tarefas, `pause` não recebe novas e mantém as que tem, `drain` esvazia o nó e move as tarefas para outros nós.

```bash
setupvibe server docker node availability <node> <availability> [--confirm-name <hostname>] [--node-version <index>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-name` | – | texto | – | não | R, O, L, S | Hostname exato do nó. Confirma a ação sem pergunta. |
| `--node-version` | – | inteiro | versão lida no plano | não | R, O, L, S | Versão do nó vista no plano. Se o nó mudou depois, a Engine recusa e nada muda. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma `active` e `pause` sem perguntar. `drain` pede `--confirm-name`. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com as tarefas que sairiam do nó e os avisos. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker node availability web-2 drain --dry-run
```

### `docker node promote`

Promove um worker a manager.

```bash
setupvibe server docker node promote <node> [--node-version <index>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--node-version` | – | inteiro | versão lida no plano | não | R, O, L, S | Versão do nó vista no plano. Se o nó mudou depois, a Engine recusa e nada muda. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com o quórum antes e depois e os avisos. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker node promote web-2 --dry-run
```

### `docker node demote`

Rebaixa um manager a worker. Recusa o último manager.

```bash
setupvibe server docker node demote <node> [--confirm-name <hostname>] [--node-version <index>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-name` | – | texto | – | não | R, O, L, S | Hostname exato do nó. Confirma a ação sem pergunta. |
| `--node-version` | – | inteiro | versão lida no plano | não | R, O, L, S | Versão do nó vista no plano. Se o nó mudou depois, a Engine recusa e nada muda. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Aceita e não muda nada: a confirmação é o hostname em `--confirm-name`. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com o quórum depois e os avisos. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker node demote web-2 --dry-run
```

### `docker node label`

Reúne as etiquetas de um nó do Swarm: `add` e `remove`.

```bash
setupvibe server docker node label <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker node label add web-2 zone=sp --dry-run
```

### `docker node label add`

Põe ou troca uma etiqueta num nó do Swarm.

```bash
setupvibe server docker node label add <node> <pair> [--node-version <index>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--node-version` | – | inteiro | versão lida no plano | não | R, O, L, S | Versão do nó vista no plano. Se o nó mudou depois, a Engine recusa e nada muda. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano sem mudar nada. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker node label add web-2 zone=sp --yes
```

### `docker node label remove`

Tira uma etiqueta de um nó do Swarm.

```bash
setupvibe server docker node label remove <node> <key> [--node-version <index>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--node-version` | – | inteiro | versão lida no plano | não | R, O, L, S | Versão do nó vista no plano. Se o nó mudou depois, a Engine recusa e nada muda. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano sem mudar nada. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker node label remove web-2 zone --yes
```

### `docker node remove`

Tira do Swarm um worker que está desligado (`down`), sem forçar.

```bash
setupvibe server docker node remove <node> [--confirm-name <hostname>] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-name` | – | texto | – | sim | R, O, L, S | Hostname exato do nó. Obrigatória sem `--dry-run`; sem ela, nada é removido. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com as tarefas que ainda aparecem no nó. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker node remove web-3 --dry-run
```

### `docker swarm`

Reúne a entrada de máquinas no cluster: `join` explica como uma máquina entra e `rotate` troca o token de entrada.

```bash
setupvibe server docker swarm <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker swarm join worker
```

### `docker swarm join`

Explica como uma máquina entra no Swarm: o endereço do manager, as portas e os passos. Com `--reveal`, mostra o comando com o token.

```bash
setupvibe server docker swarm join <role> [--reveal]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--reveal` | – | booleano | desligado | não | R, O, L, S | Imprime o comando `docker swarm join` com o token. Só num terminal interativo e nunca com `--json`. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker swarm join worker --json
```

### `docker swarm rotate`

Troca o token de entrada de `worker` ou de `manager` sem imprimir o token novo.

```bash
setupvibe server docker swarm rotate <role> [--swarm-version <index>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--swarm-version` | – | inteiro | versão lida no plano | não | R, O, L, S | Versão do Swarm vista no plano. Se o Swarm mudou depois, a Engine recusa. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano sem mudar nada. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker swarm rotate worker --dry-run
```

### `docker secrets`

Lista os segredos do Swarm com data e quantos serviços usam cada um. Nunca mostra o valor.

```bash
setupvibe server docker secrets
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker secrets
```

### `docker secret`

Reúne as ações sobre um segredo do Swarm: `show`, `create` e `remove`.

```bash
setupvibe server docker secret <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker secret show db_password
```

### `docker secret show`

Mostra um segredo com datas, etiquetas e os serviços que o usam, com o caminho dentro do container. Nunca o valor.

```bash
setupvibe server docker secret show <secret>
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker secret show db_password --json
```

### `docker secret create`

Cria um segredo do Swarm a partir de um arquivo ou da entrada padrão. O valor vai direto para a Engine.

```bash
setupvibe server docker secret create <name> [--file <path>] [--label <key=value>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--file` | `-f` | texto | – | sim | R, O, L, S | Arquivo com o valor, ou `-` para ler da entrada padrão. Num terminal, `-` pede o valor sem mostrar. |
| `--label` | `-l` | texto | – | não | R, O, L, S | Etiqueta `chave=valor`. Pode repetir. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano com o tamanho em bytes, sem criar. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker secret create db_password --file ./senha.txt --dry-run
```

### `docker secret remove`

Remove um segredo que nenhum serviço usa.

```bash
setupvibe server docker secret remove <secret> [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano sem mudar nada. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker secret remove db_password --yes
```

### `docker configs`

Lista as configs do Swarm com tamanho e quantos serviços usam cada uma.

```bash
setupvibe server docker configs
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker configs
```

### `docker config`

Reúne as ações sobre uma config do Swarm: `show`, `create` e `remove`.

```bash
setupvibe server docker config <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker config show nginx_conf
```

### `docker config show`

Mostra uma config com tamanho, data, etiquetas, os serviços que a usam e o conteúdo.

```bash
setupvibe server docker config show <config> [--no-content]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--no-content` | – | booleano | desligado | não | R, O, L, S | Mostra só os metadados, sem o conteúdo. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server docker config show nginx_conf
```

### `docker config create`

Cria uma config do Swarm a partir de um arquivo ou da entrada padrão.

```bash
setupvibe server docker config create <name> [--file <path>] [--label <key=value>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--file` | `-f` | texto | – | sim | R, O, L, S | Arquivo com o conteúdo, ou `-` para ler da entrada padrão. |
| `--label` | `-l` | texto | – | não | R, O, L, S | Etiqueta `chave=valor`. Pode repetir. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano com o tamanho em bytes, sem criar. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker config create nginx_conf --file ./nginx.conf --dry-run
```

### `docker config remove`

Remove uma config que nenhum serviço usa.

```bash
setupvibe server docker config remove <config> [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano sem mudar nada. |

Códigos de saída `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server docker config remove nginx_conf --yes
```

### `proxmox`

Consulte e opere servidores Proxmox VE.

```bash
setupvibe server proxmox <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox connection list
```

### `proxmox connection`

Administre os servidores Proxmox cadastrados.

```bash
setupvibe server proxmox connection <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox connection list
```

### `proxmox connection list`

Liste os servidores cadastrados.

```bash
setupvibe server proxmox connection list [--json]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `3`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox connection list
```

### `proxmox connection add`

Cadastre um servidor Proxmox.

```bash
setupvibe server proxmox connection add <name> --url <url> --token-id <id> [--token-env <variable> | --token-stdin] [--insecure] [--dry-run]
setupvibe server proxmox connection add <name> --local [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--url` `<url>` | – | texto | – | sim, sem `--local` | R, O, L, S | Endereço `https://host[:porta]`, sem caminho nem usuário. Sem porta, vale 8006. Obrigatória sem `--local`. |
| `--token-id` `<id>` | – | texto | – | sim, sem `--local` | R, O, L, S | Identificador do token no formato `user@realm!id`, sem o segredo. Obrigatória sem `--local`. |
| `--token-env` `<variable>` | – | texto | – | não | R, O, L, S | Nome da variável de ambiente que guarda o segredo do token. |
| `--token-stdin` | – | booleano | desligado | não | R, O, L, S | Lê o segredo do token pela entrada padrão. Não combina com `--token-env`. |
| `--insecure` | – | booleano | desligado | não | R, O, L, S | Não verifica o certificado TLS do servidor. A conexão guarda um aviso. |
| `--local` | – | booleano | desligado | não | R, O, L, S | Usa o `pvesh` desta máquina, que precisa ser um nó Proxmox. Não combina com endereço, token ou `--insecure`. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra a conexão e os passos sem gravar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox connection add casa --url https://pve.example.com:8006 --token-id 'root@pam!setupvibe' --token-env PVE_TOKEN --dry-run
```

### `proxmox connection edit`

Mude o endereço, o token ou a verificação do certificado de um servidor Proxmox. O nome não muda.

```bash
setupvibe server proxmox connection edit <name> [--url <url>] [--token-id <id>] [--token-env <variable> | --token-stdin] [--insecure | --verify] [--no-test] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--url` `<url>` | – | texto | – | não | R, O, L, S | Endereço novo, `https://host[:porta]`. Sem porta, vale 8006. O token guardado passa a ser enviado para ele. |
| `--token-id` `<id>` | – | texto | – | não | R, O, L, S | Identificador novo do token, `user@realm!id`, sem o segredo. |
| `--token-env` `<variable>` | – | texto | – | não | R, O, L, S | Nome da variável de ambiente com o segredo novo do token. |
| `--token-stdin` | – | booleano | desligado | não | R, O, L, S | Lê o segredo novo pela entrada padrão. Não combina com `--token-env`. |
| `--insecure` | – | booleano | desligado | não | R, O, L, S | Deixa de verificar o certificado TLS, para um certificado autoassinado ou vencido. |
| `--verify` | – | booleano | desligado | não | R, O, L, S | Volta a verificar o certificado TLS. Não combina com `--insecure`. |
| `--no-test` | – | booleano | desligado | não | R, O, L, S | Grava sem testar os dados novos. A data do último teste e a versão são apagadas. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o que muda, o teste e os passos sem gravar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox connection edit casa --url https://pve.example.com:8006 --dry-run
```

### `proxmox connection test`

Confira o acesso a um servidor cadastrado.

```bash
setupvibe server proxmox connection test <name> [--json]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox connection test casa
```

### `proxmox connection remove`

Esqueça um servidor e o segredo do token.

```bash
setupvibe server proxmox connection remove <name> --confirm <name> [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm` `<name>` | – | texto | – | sim, salvo com `--dry-run` | R, O, L, S | O nome exato da conexão outra vez. Dispensável só com `--dry-run`. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o que seria apagado, sem apagar. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox connection remove casa --dry-run
```

### `proxmox nodes`

Veja os nós com CPU, memória e disco.

```bash
setupvibe server proxmox nodes [--connection <name>] [--json]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox nodes --connection casa
```

### `proxmox node`

Cuide de um nó: estado, serviços, atualizações, DNS, hora, certificados, registros, tarefas, energia e shell.

```bash
setupvibe server proxmox node <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox node show pve1
```

### `proxmox node show`

Leia o estado completo de um nó, com o reinício pendente, a assinatura e os repositórios.

```bash
setupvibe server proxmox node show <node> [--connection <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox node show pve1
```

### `proxmox node service`

Veja e controle os serviços de um nó.

```bash
setupvibe server proxmox node service <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox node service list pve1
```

### `proxmox node service list`

Liste os serviços de um nó, com estado e marca de essencial.

```bash
setupvibe server proxmox node service list <node> [--connection <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox node service list pve1
```

### `proxmox node service start`

Inicie um serviço de um nó.

```bash
setupvibe server proxmox node service start <service> [--connection <name>] [--node <node>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó usado. Dispensável quando a conexão só tem um. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Não pergunta antes de executar. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox node service start chrony --node pve1 --dry-run
```

### `proxmox node service stop`

Pare um serviço que não é essencial.

```bash
setupvibe server proxmox node service stop <service> [--connection <name>] [--node <node>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó usado. Dispensável quando a conexão só tem um. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Não pergunta antes de executar. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox node service stop postfix --node pve1 --dry-run
```

### `proxmox node service restart`

Reinicie um serviço de um nó.

```bash
setupvibe server proxmox node service restart <service> [--connection <name>] [--node <node>] [--allow-essential] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó usado. Dispensável quando a conexão só tem um. |
| `--allow-essential` | – | flag | `false` | não | R, O, L, S | Aceita que a conexão caia, num serviço de que ela depende. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Não pergunta antes de executar. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox node service restart postfix --node pve1 --dry-run
```

### `proxmox node service reload`

Recarregue a configuração de um serviço de um nó.

```bash
setupvibe server proxmox node service reload <service> [--connection <name>] [--node <node>] [--allow-essential] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó usado. Dispensável quando a conexão só tem um. |
| `--allow-essential` | – | flag | `false` | não | R, O, L, S | Aceita que a conexão caia, num serviço de que ela depende. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Não pergunta antes de executar. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox node service reload postfix --node pve1 --dry-run
```

### `proxmox node update`

Veja o que falta atualizar num nó e como instalar.

```bash
setupvibe server proxmox node update <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox node update refresh pve1 --yes
```

### `proxmox node update list`

Liste os pacotes com atualização.

```bash
setupvibe server proxmox node update list <node> [--connection <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox node update list pve1
```

### `proxmox node update refresh`

Leia de novo a lista de pacotes dos repositórios.

```bash
setupvibe server proxmox node update refresh <node> [--connection <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `600` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Não pergunta antes de executar. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox node update refresh pve1 --dry-run
```

### `proxmox node update changelog`

Leia as notas da versão nova de um pacote.

```bash
setupvibe server proxmox node update changelog <package> [--connection <name>] [--node <node>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó usado. Dispensável quando a conexão só tem um. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox node update changelog pve-manager --node pve1
```

### `proxmox node update plan`

Veja o guia para instalar as atualizações no shell do nó.

```bash
setupvibe server proxmox node update plan <node> [--connection <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox node update plan pve1
```

### `proxmox node dns`

Veja ou mude o DNS de um nó.

```bash
setupvibe server proxmox node dns <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox node dns show pve1
```

### `proxmox node dns show`

Leia o DNS de um nó.

```bash
setupvibe server proxmox node dns show <node> [--connection <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox node dns show pve1
```

### `proxmox node dns set`

Mude os servidores DNS e o domínio de busca de um nó.

```bash
setupvibe server proxmox node dns set <node> [--connection <name>] [--server <ip>]... [--search <domain>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--server` `<ip>` | – | endereço IPv4 ou IPv6, repetível | – | não | R, O, L, S | Servidor DNS. Repita para até três, na ordem de uso. A lista troca a atual inteira. |
| `--search` `<domain>` | – | texto | – | não | R, O, L, S | Domínio de busca, como `casa.lan`. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Não pergunta antes de executar. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox node dns set pve1 --server 1.1.1.1 --server 9.9.9.9 --dry-run
```

### `proxmox node time`

Veja a hora de um nó ou mude o fuso.

```bash
setupvibe server proxmox node time <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox node time show pve1
```

### `proxmox node time show`

Leia o fuso e a hora de um nó.

```bash
setupvibe server proxmox node time show <node> [--connection <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox node time show pve1
```

### `proxmox node time set`

Mude o fuso horário de um nó.

```bash
setupvibe server proxmox node time set <node> [--connection <name>] [--timezone <zone>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--timezone` `<zone>` | – | texto | – | não | R, O, L, S | Nome do fuso, como `America/Sao_Paulo` ou `UTC`. Necessário: sem ele, o comando recusa. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Não pergunta antes de executar. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox node time set pve1 --timezone America/Sao_Paulo --dry-run
```

### `proxmox node certificate`

Veja os certificados de um nó.

```bash
setupvibe server proxmox node certificate <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox node certificate list pve1
```

### `proxmox node certificate list`

Liste os certificados de um nó, com os dias que faltam.

```bash
setupvibe server proxmox node certificate list <node> [--connection <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox node certificate list pve1
```

### `proxmox node log`

Leia as últimas linhas do registro do sistema de um nó.

```bash
setupvibe server proxmox node log <node> [--connection <name>] [--lines <count>] [--since <time>] [--service <service>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--lines` `<count>` | – | inteiro de 1 a 5000 | `100` | não | R, O, L, S | Quantas das últimas linhas mostrar. |
| `--since` `<time>` | – | número com `m`, `h` ou `d` | – | não | R, O, L, S | Só o que é mais novo que isso, como `15m`, `2h` ou `1d`. |
| `--service` `<service>` | – | texto | – | não | R, O, L, S | Só as linhas deste serviço. Sem `--since`, procura nas últimas 5000 linhas. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox node log pve1
```

### `proxmox node task`

Veja as tarefas de um nó.

```bash
setupvibe server proxmox node task <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox node task list pve1
```

### `proxmox node task list`

Liste as tarefas de um nó, com filtros.

```bash
setupvibe server proxmox node task list <node> [--connection <name>] [--errors] [--type <type>] [--user <user>] [--since <time>] [--limit <count>] [--vmid <vmid>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--errors` | – | flag | `false` | não | R, O, L, S | Só as que falharam ou foram cortadas. |
| `--type` `<type>` | – | texto | – | não | R, O, L, S | Só este tipo, como `vzdump` (backup) ou `qmstart` (ligar VM). |
| `--user` `<user>` | – | texto | – | não | R, O, L, S | Só as dos usuários que têm este texto no nome. |
| `--since` `<time>` | – | número com `m`, `h` ou `d` | – | não | R, O, L, S | Só o que é mais novo que isso, como `15m`, `2h` ou `1d`. |
| `--limit` `<count>` | – | inteiro de 1 a 500 | `50` | não | R, O, L, S | Quantas mostrar. |
| `--vmid` `<vmid>` | – | inteiro a partir de 100 | – | não | R, O, L, S | Só as desta VM ou deste container. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox node task list pve1
```

### `proxmox node task show`

Leia uma tarefa e o registro dela.

```bash
setupvibe server proxmox node task show <upid> [--connection <name>] [--lines <count>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--lines` `<count>` | – | inteiro de 1 a 5000 | `100` | não | R, O, L, S | Quantas das últimas linhas mostrar. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox node task show 'UPID:pve1:0001A2B3:0C0D0E0F:676E9A00:vzdump:100:root@pam:'
```

### `proxmox node power`

Reinicie ou desligue um nó.

```bash
setupvibe server proxmox node power <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox node power reboot pve1 --dry-run
```

### `proxmox node power reboot`

Reinicie um nó, com o nome digitado.

```bash
setupvibe server proxmox node power reboot <node> [--connection <name>] [--confirm-name <name>] [--allow-quorum-loss] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--confirm-name` `<name>` | – | texto | – | não | R, O, L, S | O nome do nó de novo, para confirmar. Necessário para executar, e `--yes` não o substitui. |
| `--allow-quorum-loss` | – | flag | `false` | não | R, O, L, S | Aceita deixar o cluster sem quórum. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox node power reboot pve1 --dry-run
```

### `proxmox node power shutdown`

Desligue um nó, com o nome digitado.

```bash
setupvibe server proxmox node power shutdown <node> [--connection <name>] [--confirm-name <name>] [--allow-quorum-loss] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--confirm-name` `<name>` | – | texto | – | não | R, O, L, S | O nome do nó de novo, para confirmar. Necessário para executar, e `--yes` não o substitui. |
| `--allow-quorum-loss` | – | flag | `false` | não | R, O, L, S | Aceita deixar o cluster sem quórum. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox node power shutdown pve2 --dry-run
```

### `proxmox node console`

Abra o shell de um nó neste terminal ou veja o endereço dele.

```bash
setupvibe server proxmox node console <node> [--connection <name>] [--link] [--json]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--link` | – | flag | desligado | não | R, O, L, S | Mostra o endereço na interface do Proxmox em vez de abrir a sessão. Com `--json`, como dados. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox node console pve1 --link
```

### `proxmox guests`

Liste VMs e containers LXC.

```bash
setupvibe server proxmox guests [--connection <name>] [--node <node>] [--type vm|lxc] [--status <status>] [--tag <tag>] [--json]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Só as máquinas deste nó. |
| `--type` `<type>` | – | `vm`, `lxc` | – | não | R, O, L, S | Só VMs ou só containers. |
| `--status` `<status>` | – | `running`, `stopped`, `paused`, `suspended`, `unknown` | – | não | R, O, L, S | Só as máquinas neste estado. |
| `--tag` `<tag>` | – | texto | – | não | R, O, L, S | Só as máquinas com esta etiqueta. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox guests --type lxc --status stopped
```

### `proxmox guest`

Consulte, altere, clone ou remova uma máquina, abra o console dela, mude os discos, a mídia, a ordem de boot, o cloud-init e as placas de rede dela ou o estado de energia.

```bash
setupvibe server proxmox guest <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox guest show 100
```

### `proxmox guest show`

Veja os detalhes de uma VM ou de um container.

```bash
setupvibe server proxmox guest show <vmid> [--connection <name>] [--json]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox guest show 100
```

### `proxmox guest console`

Abra o console de texto de um container, ou de uma VM com porta serial, ou veja o endereço do console.

```bash
setupvibe server proxmox guest console <vmid> [--connection <name>] [--link] [--json]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--link` | – | flag | desligado | não | R, O, L, S | Mostra o endereço na interface do Proxmox em vez de abrir a sessão. Com `--json`, como dados. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox guest console 200
```

### `proxmox guest start`

Ligue uma VM ou um container.

```bash
setupvibe server proxmox guest start <vmid> [--connection <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox guest start 100 --dry-run
```

### `proxmox guest shutdown`

Peça ao sistema da máquina que desligue.

```bash
setupvibe server proxmox guest shutdown <vmid> [--connection <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox guest shutdown 100 --dry-run
```

### `proxmox guest stop`

Corte a energia de uma VM ou de um container.

```bash
setupvibe server proxmox guest stop <vmid> [--connection <name>] [--timeout <seconds>] --confirm <vmid> [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--confirm` `<vmid>` | – | texto | – | sim, salvo com `--dry-run` | R, O, L, S | O número da máquina outra vez, para confirmar o corte. Dispensável só com `--dry-run`. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox guest stop 100 --dry-run
```

### `proxmox guest reboot`

Reinicie uma VM ou um container.

```bash
setupvibe server proxmox guest reboot <vmid> [--connection <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox guest reboot 200 --dry-run
```

### `proxmox guest suspend`

Pause uma VM na memória.

```bash
setupvibe server proxmox guest suspend <vmid> [--connection <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox guest suspend 100 --dry-run
```

### `proxmox guest resume`

Retome uma VM pausada.

```bash
setupvibe server proxmox guest resume <vmid> [--connection <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox guest resume 100 --dry-run
```

### `proxmox guest set`

Mude núcleos, memória, nome, descrição ou início automático de uma máquina.

```bash
setupvibe server proxmox guest set <vmid> [--connection <name>] [--cores <n>] [--memory <MiB>] [--swap <MiB>] [--name <name>] [--description <text>] [--onboot <true|false>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--cores` `<n>` | – | inteiro de 1 para cima | – | não | R, O, L, S | Núcleos novos. Numa VM com mais de um soquete, o valor é por soquete. |
| `--memory` `<MiB>` | – | inteiro de 16 para cima | – | não | R, O, L, S | Memória nova, em MiB. 1024 MiB são 1 GiB. |
| `--swap` `<MiB>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Swap novo, em MiB. `0` tira o swap. Só para containers. |
| `--name` `<name>` | – | texto | – | não | R, O, L, S | Nome novo, com até 63 letras, números, hífens e pontos. Num container, é também o hostname. |
| `--description` `<text>` | – | texto | – | não | R, O, L, S | Descrição nova. Um texto vazio apaga a atual. |
| `--onboot` `<true\|false>` | – | `true`, `false` | – | não | R, O, L, S | Diz se a máquina liga junto com o nó. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox guest set 100 --memory 4096 --dry-run
```

### `proxmox guest resize`

Aumente um disco de uma VM ou de um container.

```bash
setupvibe server proxmox guest resize <vmid> --disk <disk> --size <size> [--connection <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--disk` `<disk>` | – | texto | – | sim | R, O, L, S | Disco a aumentar, como `scsi0`, `rootfs` ou `mp0`. Veja os nomes com `proxmox guest show`. |
| `--size` `<size>` | – | `50G` ou `+10G` | – | sim | R, O, L, S | Tamanho em GiB inteiros. `50G` é o tamanho final e `+10G` soma ao atual. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox guest resize 100 --disk scsi0 --size +10G --dry-run
```

### `proxmox guest disk`

Adicione, mova ou remova discos de uma máquina.

```bash
setupvibe server proxmox guest disk <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox guest disk add 100 --storage local-lvm --size 50 --dry-run
```

### `proxmox guest disk add`

Adicione um disco a uma VM ou a um container.

```bash
setupvibe server proxmox guest disk add <vmid> --storage <storage> --size <GiB> [--connection <name>] [--bus <scsi|virtio|sata>] [--ssd] [--discard] [--path <path>] [--no-backup] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--storage` `<storage>` | – | texto | – | sim | R, O, L, S | Armazenamento do disco. Precisa aceitar discos de VM (`images`) ou de container (`rootdir`). |
| `--size` `<GiB>` | – | inteiro de 1 para cima | – | sim | R, O, L, S | Tamanho do disco, em GiB. |
| `--bus` `<bus>` | – | `scsi`, `virtio`, `sata` | `scsi` | não | R, O, L, S | Barramento do disco. Só para VMs. |
| `--ssd` | – | booleano | desligado | não | R, O, L, S | Diz ao sistema que o disco é um SSD. Só para VMs, em `scsi` ou `sata`. |
| `--discard` | – | booleano | desligado | não | R, O, L, S | Devolve ao armazenamento o espaço que o sistema libera. Só para VMs. |
| `--path` `<path>` | – | caminho absoluto | – | não | R, O, L, S | Pasta em que o disco é montado, como `/data`. Só para containers, e obrigatória neles. |
| `--no-backup` | – | booleano | desligado | não | R, O, L, S | Deixa o disco fora dos backups. Só para containers. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `600` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox guest disk add 100 --storage local-lvm --size 50 --dry-run
```

### `proxmox guest disk move`

Leve um disco de uma máquina para outro armazenamento do mesmo nó.

```bash
setupvibe server proxmox guest disk move <vmid> [--connection <name>] [--disk <disk>] [--storage <storage>] [--delete-source] [--format <raw|qcow2|vmdk>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--disk` `<disk>` | – | texto | – | não | R, O, L, S | Disco a mover, como `scsi1`, `rootfs` ou `mp0`. Sem ele, o comando recusa e lista os discos. |
| `--storage` `<storage>` | – | texto | – | não | R, O, L, S | Armazenamento de destino, que precisa aceitar discos de VM (`images`) ou de container (`rootdir`). Sem ele, o comando recusa. |
| `--delete-source` | – | booleano | desligado | não | R, O, L, S | Apaga o volume antigo depois da cópia, sem volta. |
| `--format` `<format>` | – | `raw`, `qcow2`, `vmdk` | – | não | R, O, L, S | Formato do volume novo. Só para VMs. Sem ele, o Proxmox escolhe pelo destino. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `3600` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox guest disk move 100 --disk scsi1 --storage ssd --dry-run
```

### `proxmox guest disk remove`

Tire um disco de uma máquina e guarde ou apague o volume.

```bash
setupvibe server proxmox guest disk remove <vmid> [--connection <name>] [--disk <disk>] [--destroy] [--yes] [--confirm <vmid>] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--disk` `<disk>` | – | texto | – | não | R, O, L, S | Disco a tirar, como `scsi1`, `mp0` ou `unused0`. Sem ele, o comando recusa e lista os discos. |
| `--destroy` | – | booleano | desligado | não | R, O, L, S | Apaga também o volume, sem volta. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--confirm` `<vmid>` | – | inteiro | – | não | R, O, L, S | Número da máquina de novo. Obrigatório quando o volume é apagado, e `--yes` não o substitui. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox guest disk remove 100 --disk scsi1 --dry-run
```

### `proxmox guest media`

Ponha uma ISO no leitor de CD de uma VM ou deixe o leitor vazio.

```bash
setupvibe server proxmox guest media <vmid> [--connection <name>] [--iso <volume>] [--eject] [--drive <drive>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--iso` `<volume>` | – | volume `storage:iso/arquivo` | – | não | R, O, L, S | ISO que entra no leitor, como aparece em `proxmox image list`. Use esta ou `--eject`. |
| `--eject` | – | booleano | desligado | não | R, O, L, S | Deixa o leitor vazio. Use esta ou `--iso`. |
| `--drive` `<drive>` | – | texto | – | não | R, O, L, S | Leitor a mudar, como `ide2`. Sem ele, vale o primeiro da VM. Numa VM sem leitor, é a posição do leitor novo; sem ele, `ide2`. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox guest media 100 --iso local:iso/debian-13.iso --dry-run
```

### `proxmox guest boot`

Veja ou mude a ordem de boot de uma VM.

```bash
setupvibe server proxmox guest boot <vmid> [--connection <name>] [--order <devices>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--order` `<devices>` | – | lista separada por vírgulas | – | não | R, O, L, S | Ordem nova, como `scsi0,ide2,net0`. O que não estiver na lista sai da ordem. Sem ela, o comando só lê. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox guest boot 100 --order scsi0,ide2 --dry-run
```

### `proxmox guest cloudinit`

Mostra o cloud-init de uma VM: unidade, usuário, chaves, endereços, DNS e o que falta na imagem.

```bash
setupvibe server proxmox guest cloudinit [<subcommand>] <vmid> [--connection <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox guest cloudinit 100
```

### `proxmox guest cloudinit set`

Muda o usuário, as chaves públicas, os endereços, o DNS e os arquivos próprios que o cloud-init entrega a uma VM.

```bash
setupvibe server proxmox guest cloudinit set <vmid> [--connection <name>] [--user <name>] [--ssh-key <key>]... [--no-ssh-keys] [--ip <card=value>]... [--ip6 <card=value>]... [--nameserver <addresses>] [--searchdomain <domain>] [--upgrade <on|off>] [--clear-password] [--custom-user <volume>] [--custom-network <volume>] [--custom-meta <volume>] [--custom-vendor <volume>] [--no-regenerate] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--user` `<name>` | – | texto, até 32 caracteres | – | não | R, O, L, S | Usuário que recebe as chaves. Vazio (`--user=`) volta ao padrão da imagem. |
| `--ssh-key` `<key>` | – | chave pública OpenSSH, repetível | – | não | R, O, L, S | Chave que entra por SSH, o conteúdo de um arquivo `.pub`. As chaves enviadas trocam a lista inteira. |
| `--no-ssh-keys` | – | booleano | desligado | não | R, O, L, S | Tira todas as chaves. Não combina com `--ssh-key`. |
| `--ip` `<card=value>` | – | `net0=dhcp` ou `net0=192.168.1.20/24,gw=192.168.1.1`, repetível | – | não | R, O, L, S | IPv4 de uma placa. `net0=` tira o endereço. |
| `--ip6` `<card=value>` | – | `net0=auto`, `net0=dhcp` ou `net0=2001:db8::5/64,gw=2001:db8::1`, repetível | – | não | R, O, L, S | IPv6 de uma placa. `net0=` tira o endereço. |
| `--nameserver` `<addresses>` | – | endereços separados por vírgula ou espaço | – | não | R, O, L, S | Servidores de nomes. Vazio (`--nameserver=`) usa os do nó. |
| `--searchdomain` `<domain>` | – | domínio | – | não | R, O, L, S | Domínio de busca. Vazio (`--searchdomain=`) usa o do nó. |
| `--upgrade` `<state>` | – | `on`, `off` | – | não | R, O, L, S | Se os pacotes são atualizados no primeiro início. |
| `--clear-password` | – | booleano | desligado | não | R, O, L, S | Tira a senha gravada no Proxmox. |
| `--custom-user` `<volume>` | – | snippet, como `local:snippets/base-user.yaml` | – | não | R, O, L, S | Arquivo com a parte `user`. Troca o usuário, a senha e as chaves. Vazio (`--custom-user=`) tira. |
| `--custom-network` `<volume>` | – | snippet, como `local:snippets/base-user.yaml` | – | não | R, O, L, S | Arquivo com a parte `network`. Troca os endereços e o DNS. Vazio tira. |
| `--custom-meta` `<volume>` | – | snippet, como `local:snippets/base-user.yaml` | – | não | R, O, L, S | Arquivo com a parte `meta`, a identificação da máquina. Vazio tira. |
| `--custom-vendor` `<volume>` | – | snippet, como `local:snippets/base-user.yaml` | – | não | R, O, L, S | Arquivo com a parte `vendor`, que soma ao que os outros configuram. Vazio tira. |
| `--no-regenerate` | – | booleano | desligado | não | R, O, L, S | Grava os campos sem refazer a imagem. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox guest cloudinit set 100 --user deploy --ssh-key "$(cat ~/.ssh/id_ed25519.pub)" --ip net0=dhcp --dry-run
```

### `proxmox guest cloudinit drive`

Adiciona a unidade de cloud-init a uma VM ou a remove com o volume.

```bash
setupvibe server proxmox guest cloudinit drive <vmid> [--connection <name>] [--storage <storage>] [--drive <position>] [--remove] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--storage` `<storage>` | – | texto | – | não | R, O, L, S | Armazenamento da unidade nova, que precisa aceitar discos de VM (`images`). Use esta ou `--remove`. |
| `--drive` `<position>` | – | `ide0` a `ide3`, `sata0` a `sata5` ou `scsi0` a `scsi30` | – | não | R, O, L, S | Posição livre da unidade nova. Sem ela, vale `ide2` ou a próxima livre. |
| `--remove` | – | booleano | desligado | não | R, O, L, S | Tira a unidade e apaga o volume dela. Use esta ou `--storage`. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox guest cloudinit drive 100 --storage local-lvm --dry-run
```

### `proxmox guest cloudinit regenerate`

Refaz a imagem de cloud-init de uma VM com os campos gravados.

```bash
setupvibe server proxmox guest cloudinit regenerate <vmid> [--connection <name>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox guest cloudinit regenerate 100 --dry-run
```

### `proxmox guest cloudinit dump`

Mostra a configuração que o cloud-init entrega a uma VM, com a senha oculta.

```bash
setupvibe server proxmox guest cloudinit dump <vmid> [--connection <name>] [--type <user|network|meta>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--type` `<type>` | – | `user`, `network`, `meta` | `user` | não | R, O, L, S | Parte mostrada: usuário e chaves, rede ou metadados. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox guest cloudinit dump 100 --type network
```

### `proxmox guest nic`

Adicione, altere ou remova placas de rede de uma máquina.

```bash
setupvibe server proxmox guest nic <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox guest nic add 100 --bridge vmbr1 --dry-run
```

### `proxmox guest nic add`

Adicione uma placa de rede a uma VM ou a um container.

```bash
setupvibe server proxmox guest nic add <vmid> --bridge <bridge> [--connection <name>] [--vlan <tag>] [--firewall [state]] [--model <model>] [--ip <address>] [--gateway <address>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--bridge` `<bridge>` | – | texto | – | sim | R, O, L, S | Bridge do nó em que a placa entra. Veja as que existem com `proxmox bridges`. |
| `--vlan` `<tag>` | – | inteiro de 1 a 4094 | – | não | R, O, L, S | Número da VLAN. |
| `--firewall` `[state]` | – | `true`, `false` | `false` | não | R, O, L, S | Usa o firewall do Proxmox na placa. Sem valor, vale `true`. |
| `--model` `<model>` | – | `virtio`, `e1000`, `rtl8139`, `vmxnet3` | `virtio` | não | R, O, L, S | Modelo da placa. Só para VMs. |
| `--ip` `<address>` | – | `dhcp` ou IPv4 com máscara | `dhcp` | não | R, O, L, S | Endereço da placa, como `10.0.0.5/24`. Só para containers. |
| `--gateway` `<address>` | – | IPv4 | – | não | R, O, L, S | Roteador da rede. Só para containers, com um endereço fixo em `--ip`. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox guest nic add 100 --bridge vmbr1 --dry-run
```

### `proxmox guest nic set`

Altere uma placa de rede de uma máquina.

```bash
setupvibe server proxmox guest nic set <vmid> [--connection <name>] [--nic <nic>] [--bridge <bridge>] [--vlan <tag|none>] [--firewall <true|false>] [--model <model>] [--ip <address>] [--gateway <address>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--nic` `<nic>` | – | texto | – | não | R, O, L, S | Placa a alterar, como `net0`. Sem ela, o comando recusa e lista as placas. |
| `--bridge` `<bridge>` | – | texto | – | não | R, O, L, S | Bridge nova. Veja as que existem com `proxmox bridges`. |
| `--vlan` `<tag\|none>` | – | inteiro de 1 a 4094 ou `none` | – | não | R, O, L, S | VLAN nova. `none` tira a atual. |
| `--firewall` `<true\|false>` | – | `true`, `false` | – | não | R, O, L, S | Diz se a placa usa o firewall do Proxmox. |
| `--model` `<model>` | – | `virtio`, `e1000`, `rtl8139`, `vmxnet3` | – | não | R, O, L, S | Modelo novo. Só para VMs. |
| `--ip` `<address>` | – | `dhcp` ou IPv4 com máscara | – | não | R, O, L, S | Endereço novo. `dhcp` tira também o gateway. Só para containers. |
| `--gateway` `<address>` | – | IPv4 | – | não | R, O, L, S | Roteador novo. Só para containers com endereço fixo. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox guest nic set 100 --nic net0 --vlan 20 --dry-run
```

### `proxmox guest nic remove`

Remova uma placa de rede de uma máquina.

```bash
setupvibe server proxmox guest nic remove <vmid> [--connection <name>] [--nic <nic>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--nic` `<nic>` | – | texto | – | não | R, O, L, S | Placa a tirar, como `net1`. Sem ela, o comando recusa e lista as placas. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox guest nic remove 100 --nic net1 --dry-run
```

### `proxmox guest clone`

Copie uma VM, um container ou um modelo para uma máquina nova.

```bash
setupvibe server proxmox guest clone <vmid> --name <name> [--connection <name>] [--newid <vmid>] [--full | --linked] [--target <node>] [--storage <storage>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--name` `<name>` | – | texto | – | sim | R, O, L, S | Nome da máquina nova: letras, números, hífens e pontos, começando e terminando por letra ou número. |
| `--newid` `<vmid>` | – | inteiro de 100 a 999999999 | próximo ID livre | não | R, O, L, S | Número da máquina nova. Um ID em uso é recusado. |
| `--full` | – | booleano | ligada fora de um modelo | não | R, O, L, S | Copia os discos inteiros. Não combina com `--linked`. |
| `--linked` | – | booleano | ligada num modelo | não | R, O, L, S | Usa os discos do modelo. Só vale quando a origem é um modelo e não combina com `--storage`. |
| `--target` `<node>` | – | texto | nó da origem | não | R, O, L, S | Nó da máquina nova. Precisa existir e não estar offline. |
| `--storage` `<storage>` | – | texto | o mesmo da origem | não | R, O, L, S | Armazenamento dos discos copiados. Só no clone completo. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `600` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox guest clone 100 --name web-02 --dry-run
```

### `proxmox guest migrate`

Leve uma VM ou um container para outro nó do cluster.

```bash
setupvibe server proxmox guest migrate <vmid> --target <node> [--connection <name>] [--with-local-disks] [--target-storage <storage>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--target` `<node>` | – | texto | – | sim | R, O, L, S | Nó que recebe a máquina. Precisa existir, estar online e ser diferente do nó atual. |
| `--with-local-disks` | – | booleano | desligado | não | R, O, L, S | Copia os discos que só existem no nó atual. Só para VMs. |
| `--target-storage` `<storage>` | – | texto | o de mesmo nome | não | R, O, L, S | Armazenamento dos discos no nó novo. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `1800` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox guest migrate 100 --target pve2 --dry-run
```

### `proxmox guest remove`

Apague uma VM ou um container desligado, com os discos.

```bash
setupvibe server proxmox guest remove <vmid> --confirm <vmid> [--connection <name>] [--purge] [--timeout <seconds>] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--purge` | – | booleano | desligado | não | R, O, L, S | Tira a máquina também dos backups agendados e das réplicas e apaga os discos dela que nenhuma configuração cita. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--confirm` `<vmid>` | – | texto | – | sim, salvo com `--dry-run` | R, O, L, S | O número da máquina outra vez. `--yes` não substitui. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox guest remove 100 --dry-run
```

### `proxmox vm`

Crie VMs.

```bash
setupvibe server proxmox vm <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox vm create --node pve1 --name web --storage local-lvm --disk 32 --dry-run
```

### `proxmox vm create`

Crie uma VM com um disco novo e vazio.

```bash
setupvibe server proxmox vm create --node <node> --name <name> --storage <storage> --disk <GiB> [--connection <name>] [--vmid <vmid>] [--cores <n>] [--memory <MiB>] [--bridge <bridge>] [--iso <volume>] [--ostype <type>] [--bios <type>] [--agent] [--description <text>] [--onboot] [--start] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | sim | R, O, L, S | Nó que recebe a máquina. Precisa existir e estar online. |
| `--name` `<name>` | – | texto | – | sim | R, O, L, S | Nome da VM, com até 63 letras, números, hífens e pontos, começando e terminando por letra ou número. |
| `--storage` `<storage>` | – | texto | – | sim | R, O, L, S | Armazenamento do disco. Precisa aceitar discos de VM (`images`). |
| `--disk` `<GiB>` | – | inteiro de 1 para cima | – | sim | R, O, L, S | Tamanho do disco, em GiB. Dá para aumentar depois, mas não diminuir. |
| `--vmid` `<vmid>` | – | inteiro de 100 a 999999999 | próximo ID livre | não | R, O, L, S | Número da máquina nova. Um ID em uso é recusado. |
| `--cores` `<n>` | – | inteiro de 1 para cima | `2` | não | R, O, L, S | Núcleos da VM. |
| `--memory` `<MiB>` | – | inteiro de 16 para cima | `2048` | não | R, O, L, S | Memória, em MiB. 1024 MiB são 1 GiB. |
| `--bridge` `<bridge>` | – | texto | `vmbr0` | não | R, O, L, S | Bridge do nó em que a máquina entra. Veja as que existem com `proxmox bridges`. |
| `--iso` `<volume>` | – | texto | – | não | R, O, L, S | ISO de instalação, como `local:iso/debian-13.iso`. Veja as que existem com `proxmox image list --kind iso`. |
| `--ostype` `<type>` | – | `other`, `l24`, `l26`, `win7`, `win8`, `win10`, `win11`, `solaris` | `l26` | não | R, O, L, S | Sistema que a VM vai rodar. `l26` é o Linux atual. |
| `--bios` `<type>` | – | `seabios`, `ovmf` | `seabios` | não | R, O, L, S | Firmware. `ovmf` é UEFI, pedido por sistemas como o Windows 11. |
| `--agent` | – | booleano | desligado | não | R, O, L, S | Liga o agente do QEMU na configuração. O programa é instalado à parte, dentro da VM. |
| `--description` `<text>` | – | texto | – | não | R, O, L, S | Descrição guardada com a VM. |
| `--onboot` | – | booleano | desligado | não | R, O, L, S | Liga a máquina junto com o nó. |
| `--start` | – | booleano | desligado | não | R, O, L, S | Liga a máquina assim que a criação terminar. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `600` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, valores e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox vm create --node pve1 --name web --storage local-lvm --disk 32 --iso local:iso/debian-13.iso --dry-run
```

### `proxmox ct`

Crie containers LXC.

```bash
setupvibe server proxmox ct <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox ct create --node pve1 --hostname db --template local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst --storage local-lvm --disk 8 --dry-run
```

### `proxmox ct create`

Crie um container LXC a partir de um template.

```bash
setupvibe server proxmox ct create --node <node> --hostname <name> --template <volume> --storage <storage> --disk <GiB> [--connection <name>] [--vmid <vmid>] [--cores <n>] [--memory <MiB>] [--bridge <bridge>] [--ip <address>] [--gateway <address>] [--swap <MiB>] [--ssh-public-key <key>] [--privileged] [--nesting] [--onboot] [--start] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | sim | R, O, L, S | Nó que recebe a máquina. Precisa existir e estar online. |
| `--hostname` `<name>` | – | texto | – | sim | R, O, L, S | Nome do container, com até 63 letras, números, hífens e pontos, começando e terminando por letra ou número. |
| `--template` `<volume>` | – | texto | – | sim | R, O, L, S | Template do sistema, como `local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst`. Veja os que existem com `proxmox image list --kind template`. |
| `--storage` `<storage>` | – | texto | – | sim | R, O, L, S | Armazenamento do disco. Precisa aceitar discos de container (`rootdir`). |
| `--disk` `<GiB>` | – | inteiro de 1 para cima | – | sim | R, O, L, S | Tamanho do disco, em GiB. Dá para aumentar depois, mas não diminuir. |
| `--vmid` `<vmid>` | – | inteiro de 100 a 999999999 | próximo ID livre | não | R, O, L, S | Número da máquina nova. Um ID em uso é recusado. |
| `--cores` `<n>` | – | inteiro de 1 para cima | `1` | não | R, O, L, S | Núcleos do container. |
| `--memory` `<MiB>` | – | inteiro de 16 para cima | `512` | não | R, O, L, S | Memória, em MiB. 1024 MiB são 1 GiB. |
| `--bridge` `<bridge>` | – | texto | `vmbr0` | não | R, O, L, S | Bridge do nó em que a máquina entra. Veja as que existem com `proxmox bridges`. |
| `--ip` `<address>` | – | `dhcp` ou IPv4 com máscara | `dhcp` | não | R, O, L, S | Endereço do container, como `192.168.1.50/24`. |
| `--gateway` `<address>` | – | IPv4 | – | não | R, O, L, S | Roteador da rede, como `192.168.1.1`. Só vale com um endereço fixo em `--ip`. |
| `--swap` `<MiB>` | – | inteiro a partir de 0 | `512` | não | R, O, L, S | Swap, em MiB. `0` cria sem swap. |
| `--ssh-public-key` `<key>` | – | chave pública OpenSSH | – | não | R, O, L, S | Chave pública que entra como root por SSH, como o conteúdo de `~/.ssh/id_ed25519.pub`. |
| `--privileged` | – | booleano | desligado | não | R, O, L, S | Cria o container privilegiado: o root dele passa a ser o root do nó. |
| `--nesting` | – | booleano | desligado | não | R, O, L, S | Permite rodar containers dentro dele, como o Docker pede. |
| `--onboot` | – | booleano | desligado | não | R, O, L, S | Liga a máquina junto com o nó. |
| `--start` | – | booleano | desligado | não | R, O, L, S | Liga a máquina assim que a criação terminar. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `600` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, valores e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox ct create --node pve1 --hostname db --template local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst --storage local-lvm --disk 8 --dry-run
```

### `proxmox snapshot`

Guarde o estado de uma máquina e volte a ele.

```bash
setupvibe server proxmox snapshot <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox snapshot list 100
```

### `proxmox snapshot list`

Veja os snapshots de uma VM ou de um container.

```bash
setupvibe server proxmox snapshot list <vmid> [--connection <name>] [--json]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox snapshot list 100
```

### `proxmox snapshot create`

Crie um snapshot antes de uma mudança.

```bash
setupvibe server proxmox snapshot create <vmid> <name> [--connection <name>] [--description <text>] [--vmstate] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--description` `<text>` | – | texto | – | não | R, O, L, S | Texto guardado com o snapshot. Se começar com hífen, use a forma `--description=<text>`. |
| `--vmstate` | – | booleano | desligado | não | R, O, L, S | Guarda também a memória. Só numa VM ligada. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox snapshot create 100 antes-upgrade --dry-run
```

### `proxmox snapshot rollback`

Volte uma máquina ao estado de um snapshot.

```bash
setupvibe server proxmox snapshot rollback <vmid> <name> --confirm <name> [--connection <name>] [--timeout <seconds>] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--confirm` `<name>` | – | texto | – | sim, salvo com `--dry-run` | R, O, L, S | O nome do snapshot outra vez. `--yes` não substitui. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox snapshot rollback 100 antes-upgrade --dry-run
```

### `proxmox snapshot remove`

Apague um snapshot que não serve mais.

```bash
setupvibe server proxmox snapshot remove <vmid> <name> --confirm <name> [--connection <name>] [--timeout <seconds>] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--confirm` `<name>` | – | texto | – | sim, salvo com `--dry-run` | R, O, L, S | O nome do snapshot outra vez. `--yes` não substitui. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox snapshot remove 100 antes-upgrade --dry-run
```

### `proxmox backup`

Faça, restaure, agende e apague backups de máquinas.

```bash
setupvibe server proxmox backup <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox backup list
```

### `proxmox backup list`

Veja os backups de um servidor.

```bash
setupvibe server proxmox backup list [--connection <name>] [--vmid <vmid>] [--storage <storage>] [--json]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--vmid` `<vmid>` | – | inteiro | – | não | R, O, L, S | Mostra só os backups desta VM ou deste container. |
| `--storage` `<storage>` | – | texto | – | não | R, O, L, S | Lê só este armazenamento. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox backup list --vmid 100
```

### `proxmox backup create`

Faça o backup de uma VM ou de um container.

```bash
setupvibe server proxmox backup create <vmid> [--connection <name>] [--storage <storage>] [--mode snapshot|suspend|stop] [--compress zstd|gzip|lzo|none] [--notes <text>] [--protected] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--storage` `<storage>` | – | texto | o único do nó que aceita backups | não | R, O, L, S | Armazenamento do backup. Obrigatória quando o nó tem mais de um para backups. |
| `--mode` `<mode>` | – | `snapshot`, `suspend`, `stop` | `snapshot` | não | R, O, L, S | `snapshot` copia sem parar a máquina, `suspend` a congela por um tempo e `stop` a deixa desligada durante a cópia. |
| `--compress` `<type>` | – | `zstd`, `gzip`, `lzo`, `none` | `zstd` | não | R, O, L, S | Compressão. Não vale num Proxmox Backup Server, que comprime por conta própria. |
| `--notes` `<text>` | – | texto | – | não | R, O, L, S | Texto guardado com o backup. O Proxmox preenche `{{guestname}}`, `{{node}}` e `{{vmid}}`. Se começar com hífen, use a forma `--notes=<text>`. |
| `--protected` | – | booleano | desligado | não | R, O, L, S | Protege o backup contra remoção. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `1800` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox backup create 100 --dry-run
```

### `proxmox backup update`

Mude as notas ou a proteção de um backup.

```bash
setupvibe server proxmox backup update <volume> [--connection <name>] [--notes <text>] [--protected true|false] [--confirm <volume>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--notes` `<text>` | – | texto | – | uma entre `--notes` e `--protected` | R, O, L, S | Notas novas, no lugar das atuais. Um texto vazio apaga as notas. |
| `--protected` `<state>` | – | `true`, `false` | – | uma entre `--notes` e `--protected` | R, O, L, S | `true` protege o backup contra remoção e `false` tira a proteção. |
| `--confirm` `<volume>` | – | texto | – | ao tirar a proteção, salvo com `--dry-run` | R, O, L, S | O volume do backup outra vez. `--yes` não substitui. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma sem perguntar a mudança de notas e a proteção. Obrigatória nelas fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com o pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox backup update local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --protected true --dry-run
```

### `proxmox backup remove`

Apague um backup que não serve mais.

```bash
setupvibe server proxmox backup remove <volume> --confirm <volume> [--connection <name>] [--timeout <seconds>] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--confirm` `<volume>` | – | texto | – | sim, salvo com `--dry-run` | R, O, L, S | O volume do backup outra vez. `--yes` não substitui. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox backup remove local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --dry-run
```

### `proxmox backup restore`

Restaure um backup numa máquina nova ou por cima de uma desligada.

```bash
setupvibe server proxmox backup restore <volume> [--connection <name>] [--vmid <vmid>] [--storage <storage>] [--force --confirm <vmid>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--vmid` `<vmid>` | – | inteiro de 100 a 999999999 | próximo ID livre | não | R, O, L, S | Número da máquina restaurada. Obrigatória com `--force`. |
| `--storage` `<storage>` | – | texto | o do backup para VM; o Proxmox escolhe para container | não | R, O, L, S | Armazenamento dos discos. Informe para um container, porque o padrão do Proxmox pode não aceitar discos dele. |
| `--force` | – | booleano | desligado | não | R, O, L, S | Substitui a máquina desligada que tem o ID. Os discos atuais dela são apagados. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `1800` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--confirm` `<vmid>` | – | texto | – | com `--force`, salvo com `--dry-run` | R, O, L, S | O número da máquina outra vez. `--yes` não substitui. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma sem perguntar a restauração sem `--force`. Obrigatória nela fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox backup restore local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --dry-run
```

### `proxmox backup job`

Agende backups automáticos, mantenha os agendamentos e rode um deles na hora.

```bash
setupvibe server proxmox backup job <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox backup job list
```

### `proxmox backup job list`

Veja os agendamentos de backup de um servidor.

```bash
setupvibe server proxmox backup job list [--connection <name>] [--json]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox backup job list
```

### `proxmox backup job show`

Veja um agendamento e as máquinas que ele copia.

```bash
setupvibe server proxmox backup job show <id> [--connection <name>] [--json]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox backup job show backup-1a2b3c4d-5e6f
```

### `proxmox backup job create`

Agende backups automáticos de máquinas.

```bash
setupvibe server proxmox backup job create --schedule <event> --storage <storage> (--vmid <vmids> | --all [--exclude <vmids>] | --pool <pool>) [--connection <name>] [--node <node>] [--mode snapshot|suspend|stop] [--compress zstd|gzip|lzo|none] [--keep-all | --keep-last <n> --keep-hourly <n> --keep-daily <n> --keep-weekly <n> --keep-monthly <n> --keep-yearly <n>] [--notes-template <text>] [--comment <text>] [--disabled] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--schedule` `<event>` | – | texto | – | sim | R, O, L, S | Quando roda, no formato de calendário do Proxmox e no relógio do servidor: `'mon..fri 02:00'`, `'sat 03:00'`, `daily`. |
| `--storage` `<storage>` | – | texto | – | sim | R, O, L, S | Armazenamento dos backups. Precisa aceitar backups. |
| `--vmid` `<vmids>` | – | IDs separados por vírgula | – | uma entre `--vmid`, `--all` e `--pool` | R, O, L, S | Copia só estas máquinas. |
| `--all` | – | booleano | desligado | uma entre `--vmid`, `--all` e `--pool` | R, O, L, S | Copia todas as máquinas, inclusive as criadas depois. |
| `--exclude` `<vmids>` | – | IDs separados por vírgula | – | não | R, O, L, S | Exceções de `--all`. |
| `--pool` `<pool>` | – | texto | – | uma entre `--vmid`, `--all` e `--pool` | R, O, L, S | Copia as máquinas que estiverem neste pool do Proxmox. |
| `--node` `<node>` | – | texto | qualquer nó | não | R, O, L, S | Roda só neste nó. As máquinas dos outros nós ficam de fora. |
| `--mode` `<mode>` | – | `snapshot`, `suspend`, `stop` | `snapshot` | não | R, O, L, S | `snapshot` copia sem parar a máquina, `suspend` a congela por um tempo e `stop` a deixa desligada durante a cópia. |
| `--compress` `<type>` | – | `zstd`, `gzip`, `lzo`, `none` | `zstd` | não | R, O, L, S | Compressão. Não vale num Proxmox Backup Server, que comprime por conta própria. |
| `--keep-last` `<n>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Guarda os `n` backups mais novos de cada máquina. |
| `--keep-hourly` `<n>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Guarda o backup mais novo de cada uma das `n` horas mais recentes com backup. |
| `--keep-daily` `<n>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Guarda o backup mais novo de cada um dos `n` dias mais recentes com backup. |
| `--keep-weekly` `<n>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Guarda o backup mais novo de cada uma das `n` semanas mais recentes com backup. |
| `--keep-monthly` `<n>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Guarda o backup mais novo de cada um dos `n` meses mais recentes com backup. |
| `--keep-yearly` `<n>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Guarda o backup mais novo de cada um dos `n` anos mais recentes com backup. |
| `--keep-all` | – | booleano | desligado | não | R, O, L, S | Guarda todos os backups. Não combina com as outras regras `--keep-*`. |
| `--notes-template` `<text>` | – | texto | – | não | R, O, L, S | Notas de cada backup. O Proxmox preenche `{{guestname}}`, `{{node}}` e `{{vmid}}`. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Texto guardado com o agendamento. |
| `--disabled` | – | booleano | desligado | não | R, O, L, S | Cria o agendamento desligado. Ele fica guardado e não roda. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com o pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox backup job create --schedule 'mon..fri 02:00' --storage pbs --vmid 100,200 --dry-run
```

### `proxmox backup job update`

Altere, ligue ou desligue um agendamento.

```bash
setupvibe server proxmox backup job update <id> [--connection <name>] [--schedule <event>] [--storage <storage>] [--vmid <vmids> | --all [--exclude <vmids>] | --pool <pool>] [--node <node>] [--mode snapshot|suspend|stop] [--compress zstd|gzip|lzo|none] [--keep-all | --keep-last <n> --keep-hourly <n> --keep-daily <n> --keep-weekly <n> --keep-monthly <n> --keep-yearly <n>] [--notes-template <text>] [--comment <text>] [--enable | --disable] [--clear <options>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--schedule` `<event>` | – | texto | – | não | R, O, L, S | Quando roda, no formato de calendário do Proxmox e no relógio do servidor: `'mon..fri 02:00'`, `'sat 03:00'`, `daily`. |
| `--storage` `<storage>` | – | texto | – | não | R, O, L, S | Armazenamento dos backups. Precisa aceitar backups. |
| `--vmid` `<vmids>` | – | IDs separados por vírgula | – | não | R, O, L, S | Passa a copiar só estas máquinas, no lugar da seleção atual. |
| `--all` | – | booleano | desligado | não | R, O, L, S | Passa a copiar todas as máquinas, inclusive as criadas depois. |
| `--exclude` `<vmids>` | – | IDs separados por vírgula | – | não | R, O, L, S | Exceções de `--all`. Vale sozinha quando o agendamento já copia todas. |
| `--pool` `<pool>` | – | texto | – | não | R, O, L, S | Passa a copiar as máquinas deste pool do Proxmox. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Roda só neste nó. As máquinas dos outros nós ficam de fora. |
| `--mode` `<mode>` | – | `snapshot`, `suspend`, `stop` | – | não | R, O, L, S | `snapshot` copia sem parar a máquina, `suspend` a congela por um tempo e `stop` a deixa desligada durante a cópia. |
| `--compress` `<type>` | – | `zstd`, `gzip`, `lzo`, `none` | – | não | R, O, L, S | Compressão. Não vale num Proxmox Backup Server, que comprime por conta própria. |
| `--keep-last` `<n>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Guarda os `n` backups mais novos de cada máquina. |
| `--keep-hourly` `<n>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Guarda o backup mais novo de cada uma das `n` horas mais recentes com backup. |
| `--keep-daily` `<n>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Guarda o backup mais novo de cada um dos `n` dias mais recentes com backup. |
| `--keep-weekly` `<n>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Guarda o backup mais novo de cada uma das `n` semanas mais recentes com backup. |
| `--keep-monthly` `<n>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Guarda o backup mais novo de cada um dos `n` meses mais recentes com backup. |
| `--keep-yearly` `<n>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Guarda o backup mais novo de cada um dos `n` anos mais recentes com backup. |
| `--keep-all` | – | booleano | desligado | não | R, O, L, S | Guarda todos os backups. Não combina com as outras regras `--keep-*`. |
| `--notes-template` `<text>` | – | texto | – | não | R, O, L, S | Notas de cada backup. O Proxmox preenche `{{guestname}}`, `{{node}}` e `{{vmid}}`. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Texto guardado com o agendamento. |
| `--enable` | – | booleano | desligado | não | R, O, L, S | Liga o agendamento. |
| `--disable` | – | booleano | desligado | não | R, O, L, S | Desliga o agendamento. As máquinas dele ficam sem este backup automático. |
| `--clear` `<options>` | – | `retention`, `comment`, `notes-template`, `node`, separados por vírgula | – | não | R, O, L, S | Tira estas opções do agendamento. Ao tirar `retention`, volta a valer a retenção do armazenamento. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com o pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox backup job update backup-1a2b3c4d-5e6f --schedule daily --dry-run
```

### `proxmox backup job run`

Rode um agendamento agora, sem mudar o horário dele.

```bash
setupvibe server proxmox backup job run <id> [--connection <name>] [--node <node>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Roda só neste nó. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `14400` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox em cada nó. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com as máquinas de cada nó, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox backup job run backup-1a2b3c4d-5e6f --dry-run
```

### `proxmox backup job remove`

Apague um agendamento e mantenha os backups já feitos.

```bash
setupvibe server proxmox backup job remove <id> --confirm <id> [--connection <name>] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--confirm` `<id>` | – | texto | – | sim, salvo com `--dry-run` | R, O, L, S | O ID do agendamento outra vez. `--yes` não substitui. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com o pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox backup job remove backup-1a2b3c4d-5e6f --dry-run
```

### `proxmox backup uncovered`

Descubra as máquinas sem backup agendado.

```bash
setupvibe server proxmox backup uncovered [--connection <name>] [--json]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox backup uncovered
```

### `proxmox image`

Consulte, baixe, envie e apague ISOs, templates de container e imagens de disco, e crie modelos de VM.

```bash
setupvibe server proxmox image <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox image list
```

### `proxmox image list`

Liste as ISOs, os templates de container e as imagens de disco do armazenamento.

```bash
setupvibe server proxmox image list [--connection <name>] [--kind <kind>] [--storage <storage>] [--node <node>] [--json]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--kind` `<kind>` | – | `iso`, `template`, `disk` | todos | não | R, O, L, S | Mostra só as ISOs, só os templates ou só as imagens de disco. |
| `--storage` `<storage>` | – | texto | – | não | R, O, L, S | Só as imagens deste armazenamento. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Só as imagens que este nó alcança. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox image list --kind iso
```

### `proxmox image targets`

Liste os armazenamentos que recebem arquivos e o espaço livre de cada um.

```bash
setupvibe server proxmox image targets [--connection <name>] [--node <node>] [--json]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Só os armazenamentos deste nó. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox image targets --node pve1
```

### `proxmox image catalog`

Liste os templates de container que o Proxmox oferece para baixar.

```bash
setupvibe server proxmox image catalog [--connection <name>] [--node <node>] [--section <section>] [--search <text>] [--json]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | primeiro nó online | não | R, O, L, S | Nó de onde o catálogo é lido. |
| `--section` `<section>` | – | texto | – | não | R, O, L, S | Só esta seção, como `system` ou `turnkeylinux`. |
| `--search` `<text>` | – | texto | – | não | R, O, L, S | Só os templates com este texto no nome ou na descrição. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox image catalog --section system
```

### `proxmox image download`

Baixe uma ISO, um template de container ou uma imagem de disco direto para o nó.

```bash
setupvibe server proxmox image download --node <node> --storage <storage> [--connection <name>] [--url <url>] [--template <name>] [--filename <name>] [--kind <iso|template|disk>] [--checksum <value>] [--checksum-algorithm <algorithm>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | sim | R, O, L, S | Nó que baixa o arquivo. Precisa existir e estar online. |
| `--storage` `<storage>` | – | texto | – | sim | R, O, L, S | Armazenamento que recebe o arquivo. Precisa aceitar o tipo dele: ISO (`iso`), template (`vztmpl`) ou imagem de disco (`import`). |
| `--url` `<url>` | – | `http://` ou `https://` | – | não | R, O, L, S | Endereço do arquivo, sem usuário nem senha. |
| `--template` `<name>` | – | texto | – | não | R, O, L, S | Template do catálogo, no lugar de `--url`. Veja os nomes com `proxmox image catalog`. |
| `--filename` `<name>` | – | texto | fim do endereço | não | R, O, L, S | Nome do arquivo no armazenamento, com letras, números, pontos, hífens e sublinhados, até 255. Só com `--url`. |
| `--kind` `<iso\|template\|disk>` | – | `iso`, `template`, `disk` | pela extensão | não | R, O, L, S | Tipo da imagem. Precisa combinar com a extensão. Um `.img` é ISO, a não ser que você passe `disk`. Só com `--url`. |
| `--checksum` `<value>` | – | texto | – | não | R, O, L, S | Soma que o arquivo precisa ter. Vai junto com `--checksum-algorithm`, só com `--url`. |
| `--checksum-algorithm` `<algorithm>` | – | `md5`, `sha1`, `sha224`, `sha256`, `sha384`, `sha512` | – | não | R, O, L, S | Algoritmo da soma em `--checksum`. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `1800` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, volume e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox image download --node pve1 --storage local --url https://cdimage.debian.org/debian-cd/current/amd64/iso-cd/debian-13.1.0-amd64-netinst.iso --dry-run
```

### `proxmox image upload`

Envie uma ISO, um template de container ou uma imagem de disco deste computador para o armazenamento de um nó.

```bash
setupvibe server proxmox image upload <file> --node <node> --storage <storage> [--connection <name>] [--filename <name>] [--kind <iso|template|disk>] [--checksum <value>] [--checksum-algorithm <algorithm>] [--overwrite] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | sim | R, O, L, S | Nó do armazenamento. Precisa existir e estar online. |
| `--storage` `<storage>` | – | texto | – | sim | R, O, L, S | Armazenamento que recebe o arquivo. Precisa ser uma pasta e aceitar o tipo dele: `iso`, `vztmpl` ou `import`. |
| `--filename` `<name>` | – | texto | nome do arquivo | não | R, O, L, S | Nome no armazenamento, com letras, números, pontos, hífens e sublinhados. |
| `--kind` `<iso\|template\|disk>` | – | `iso`, `template`, `disk` | pela extensão | não | R, O, L, S | Tipo da imagem. Precisa combinar com a extensão. Um `.img` é ISO, a não ser que você passe `disk`. |
| `--checksum` `<value>` | – | texto | – | não | R, O, L, S | Soma que o arquivo precisa ter. Vai junto com `--checksum-algorithm`. |
| `--checksum-algorithm` `<algorithm>` | – | `md5`, `sha1`, `sha224`, `sha256`, `sha384`, `sha512` | – | não | R, O, L, S | Algoritmo da soma em `--checksum`. |
| `--overwrite` | – | booleano | desligado | não | R, O, L, S | Substitui um arquivo com o mesmo nome. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `1800` | não | R, O, L, S | Segundos para o envio e, depois, para a tarefa do Proxmox. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, volume e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox image upload ~/Downloads/debian-13.iso --node pve1 --storage local --dry-run
```

### `proxmox image template`

Crie um modelo de VM a partir de uma imagem de disco.

```bash
setupvibe server proxmox image template <volume> --name <name> --storage <storage> [--connection <name>] [--vmid <vmid>] [--node <node>] [--memory <MiB>] [--cores <number>] [--bridge <bridge>] [--disk-size <GiB>] [--no-agent] [--no-template] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--name` `<name>` | – | texto | – | sim | R, O, L, S | Nome do modelo. |
| `--storage` `<storage>` | – | texto | – | sim | R, O, L, S | Armazenamento do disco e da unidade de cloud-init. Precisa aceitar discos de VM (`images`). |
| `--vmid` `<vmid>` | – | inteiro | próximo livre | não | R, O, L, S | ID do modelo, de 100 para cima. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó da imagem. Necessário quando mais de um nó tem o mesmo volume. |
| `--memory` `<MiB>` | – | inteiro | `2048` | não | R, O, L, S | Memória em MiB. |
| `--cores` `<number>` | – | inteiro | `2` | não | R, O, L, S | Núcleos de CPU. |
| `--bridge` `<bridge>` | – | texto | `vmbr0` | não | R, O, L, S | Bridge da placa de rede. |
| `--disk-size` `<GiB>` | – | inteiro | tamanho da imagem | não | R, O, L, S | Tamanho do disco em GiB inteiros. Só aumenta. |
| `--no-agent` | – | booleano | desligado | não | R, O, L, S | Deixa o agente do QEMU desligado. |
| `--no-template` | – | booleano | desligado | não | R, O, L, S | Deixa como uma VM comum, sem converter em modelo. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `600` | não | R, O, L, S | Segundos de espera por cada tarefa do Proxmox. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, volume e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox image template local:import/debian-13-genericcloud-amd64.qcow2 --name debian-13 --storage local-lvm --dry-run
```

### `proxmox image remove`

Apague uma ISO, um template de container ou uma imagem de disco.

```bash
setupvibe server proxmox image remove <volume> [--connection <name>] [--node <node>] [--confirm <volume>] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó da imagem. Necessário quando mais de um nó tem o mesmo volume. |
| `--confirm` `<volume>` | – | texto | – | não | R, O, L, S | O volume de novo, para confirmar. Obrigatório para apagar, e `--yes` não o substitui. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, volume e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox image remove local:iso/debian-13.iso --dry-run
```

### `proxmox snippet`

Cuide dos arquivos próprios de cloud-init.

```bash
setupvibe server proxmox snippet <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox snippet list
```

### `proxmox snippet list`

Liste os arquivos de cloud-init e as VMs que usam cada um.

```bash
setupvibe server proxmox snippet list [--connection <name>] [--storage <storage>] [--node <node>] [--json]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--storage` `<storage>` | – | texto | – | não | R, O, L, S | Só os arquivos deste armazenamento. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Só os arquivos deste nó. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox snippet list --storage local
```

### `proxmox snippet show`

Mostre o conteúdo de um arquivo de cloud-init, com as senhas ocultas. Só na conexão local.

```bash
setupvibe server proxmox snippet show <volume> [--connection <name>] [--node <node>] [--reveal]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | nó da conexão | não | R, O, L, S | Nó do arquivo. Só vale o da conexão local. |
| `--reveal` | – | booleano | desligado | não | R, O, L, S | Mostra também as senhas. Só num terminal, e não combina com `--json`. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox snippet show local:snippets/base-user.yaml
```

### `proxmox snippet write`

Grave um arquivo deste computador como arquivo de cloud-init do nó. Só na conexão local.

```bash
setupvibe server proxmox snippet write <name> --storage <storage> --from <file> [--connection <name>] [--node <node>] [--overwrite] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--storage` `<storage>` | – | texto | – | sim | R, O, L, S | Armazenamento que recebe o arquivo. Precisa aceitar `snippets`. |
| `--from` `<file>` | – | caminho | – | sim | R, O, L, S | Arquivo com o conteúdo, de até 1 MiB. |
| `--node` `<node>` | – | texto | nó da conexão | não | R, O, L, S | Nó do armazenamento. Só vale o da conexão local. |
| `--overwrite` | – | booleano | desligado | não | R, O, L, S | Substitui um arquivo com o mesmo nome. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, volume e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox snippet write base-user.yaml --storage local --from ./base-user.yaml --dry-run
```

### `proxmox snippet remove`

Apague um arquivo de cloud-init.

```bash
setupvibe server proxmox snippet remove <volume> [--connection <name>] [--node <node>] [--force] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó do arquivo. Necessário quando mais de um nó tem o mesmo volume. |
| `--force` | – | booleano | desligado | não | R, O, L, S | Apaga mesmo quando uma VM usa o arquivo. |
| `--yes` | `-y` | booleano | desligado | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o plano, com nó, volume e pedido, sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox snippet remove local:snippets/base-user.yaml --dry-run
```

### `proxmox bridges`

Liste as bridges de rede dos nós.

```bash
setupvibe server proxmox bridges [--connection <name>] [--node <node>] [--json]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Só as bridges deste nó. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox bridges --node pve1
```

### `proxmox network`

Leia, crie, altere ou remova as interfaces de rede de um nó e aplique ou descarte as mudanças pendentes.

```bash
setupvibe server proxmox network <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox network list
```

### `proxmox network list`

Liste as interfaces de rede dos nós, com tipo, estado, endereço, portas e início, e veja o que ainda não foi aplicado.

```bash
setupvibe server proxmox network list [--connection <name>] [--node <node>] [--type <type>] [--json]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Só este nó. |
| `--type` `<type>` | – | `eth`, `bridge`, `bond`, `vlan`, `other` | – | não | R, O, L, S | Só este tipo. `other` reúne o que é só leitura, como Open vSwitch e SDN. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox network list
```

### `proxmox network show`

Veja uma interface de rede de um nó e quem a usa: máquinas, bridge, bond e VLANs.

```bash
setupvibe server proxmox network show <interface> [--connection <name>] [--node <node>] [--json]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó da interface. Dispensável quando a conexão só tem um. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox network show vmbr0 --node pve1
```

### `proxmox network create`

Crie uma bridge, uma VLAN ou um bond num nó. A interface só entra em uso depois de `proxmox network apply`.

```bash
setupvibe server proxmox network create [--connection <name>] [--node <node>] --type <type> --name <name> [--ports <interfaces>] [--vlan-aware] [--members <interfaces>] [--bond-mode <mode>] [--bond-primary <interface>] [--vlan-device <interface>] [--vlan-id <number>] [--address <address>] [--gateway <address>] [--address6 <address>] [--gateway6 <address>] [--mtu <bytes>] [--no-autostart] [--comment <text>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó da interface. Dispensável quando a conexão só tem um. |
| `--type` `<type>` | – | `bridge`, `vlan`, `bond` | – | sim | R, O, L, S | Tipo da interface. |
| `--name` `<name>` | – | texto | – | sim | R, O, L, S | Nome: `vmbr1` para bridge, `bond1` para bond, `vmbr0.30` ou `vlan30` para VLAN. |
| `--ports` `<interfaces>` | – | lista por vírgula | – | não | R, O, L, S | Portas de uma bridge. Sem ela, a bridge só liga as máquinas do nó. |
| `--vlan-aware` | – | flag | `false` | não | R, O, L, S | A bridge leva as VLANs das máquinas. |
| `--members` `<interfaces>` | – | lista por vírgula | – | não | R, O, L, S | Membros de um bond, dois ou mais. Obrigatória para um bond. |
| `--bond-mode` `<mode>` | – | `balance-rr`, `active-backup`, `balance-xor`, `broadcast`, `802.3ad`, `balance-tlb`, `balance-alb` | `balance-rr` | não | R, O, L, S | Modo do bond. |
| `--bond-primary` `<interface>` | – | texto | – | não | R, O, L, S | Membro preferido, só no modo `active-backup`. |
| `--vlan-device` `<interface>` | – | texto | – | não | R, O, L, S | Interface que leva uma VLAN de nome próprio, como `vlan30`. |
| `--vlan-id` `<number>` | – | inteiro de 1 a 4094 | – | não | R, O, L, S | Número de uma VLAN de nome próprio. |
| `--address` `<address>` | – | IPv4 com máscara | – | não | R, O, L, S | Endereço IPv4 do nó nesta interface, como `10.0.1.1/24`. |
| `--gateway` `<address>` | – | IPv4 | – | não | R, O, L, S | Gateway IPv4. O nó só aceita um e ele pede um endereço. |
| `--address6` `<address>` | – | IPv6 com tamanho | – | não | R, O, L, S | Endereço IPv6, como `fd00::1/64`. |
| `--gateway6` `<address>` | – | IPv6 | – | não | R, O, L, S | Gateway IPv6. O nó só aceita um. |
| `--mtu` `<bytes>` | – | inteiro de 1280 a 65520 | – | não | R, O, L, S | Tamanho máximo do pacote. |
| `--no-autostart` | – | flag | `false` | não | R, O, L, S | A interface não sobe com o nó. Sem ela, sobe. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, que aparece também no Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox network create --node pve1 --type bridge --name vmbr1 --address 10.0.1.1/24 --dry-run
```

### `proxmox network set`

Altere uma interface de rede de um nó. O que você não citar fica como está, e a mudança só entra em uso depois de `proxmox network apply`.

```bash
setupvibe server proxmox network set <interface> [--connection <name>] [--node <node>] [--ports <interfaces>] [--vlan-aware | --no-vlan-aware] [--members <interfaces>] [--bond-mode <mode>] [--bond-primary <interface>] [--vlan-device <interface>] [--vlan-id <number>] [--address <address>] [--gateway <address>] [--address6 <address>] [--gateway6 <address>] [--mtu <bytes>] [--autostart | --no-autostart] [--comment <text>] [--allow-management] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó da interface. Dispensável quando a conexão só tem um. |
| `--ports` `<interfaces>` | – | lista por vírgula | – | não | R, O, L, S | Todas as portas de uma bridge, no lugar das atuais. Um valor vazio tira. |
| `--vlan-aware` | – | flag | `false` | não | R, O, L, S | A bridge leva as VLANs das máquinas. |
| `--no-vlan-aware` | – | flag | `false` | não | R, O, L, S | A bridge deixa de levar as VLANs das máquinas. |
| `--members` `<interfaces>` | – | lista por vírgula | – | não | R, O, L, S | Todos os membros de um bond, dois ou mais, no lugar dos atuais. |
| `--bond-mode` `<mode>` | – | `balance-rr`, `active-backup`, `balance-xor`, `broadcast`, `802.3ad`, `balance-tlb`, `balance-alb` | – | não | R, O, L, S | Modo novo do bond. Sair de `active-backup` tira a primária. |
| `--bond-primary` `<interface>` | – | texto | – | não | R, O, L, S | Membro preferido, só no modo `active-backup`. Um valor vazio tira. |
| `--vlan-device` `<interface>` | – | texto | – | não | R, O, L, S | Interface que leva uma VLAN de nome próprio, como `vlan30`. |
| `--vlan-id` `<number>` | – | inteiro de 1 a 4094 | – | não | R, O, L, S | Número de uma VLAN de nome próprio. |
| `--address` `<address>` | – | IPv4 com máscara | – | não | R, O, L, S | Endereço IPv4 do nó nesta interface, como `10.0.1.1/24`. Um valor vazio tira. |
| `--gateway` `<address>` | – | IPv4 | – | não | R, O, L, S | Gateway IPv4. O nó só aceita um e ele pede um endereço. Um valor vazio tira. |
| `--address6` `<address>` | – | IPv6 com tamanho | – | não | R, O, L, S | Endereço IPv6, como `fd00::1/64`. Um valor vazio tira. |
| `--gateway6` `<address>` | – | IPv6 | – | não | R, O, L, S | Gateway IPv6. O nó só aceita um. Um valor vazio tira. |
| `--mtu` `<bytes>` | – | inteiro de 1280 a 65520 | – | não | R, O, L, S | Tamanho máximo do pacote. Um valor vazio tira. |
| `--autostart` | – | flag | `false` | não | R, O, L, S | A interface sobe com o nó. |
| `--no-autostart` | – | flag | `false` | não | R, O, L, S | A interface não sobe com o nó. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, que aparece também no Proxmox. Um valor vazio tira. |
| `--allow-management` | – | flag | `false` | não | R, O, L, S | Aceita uma mudança que toca a interface por onde o nó é alcançado e pode tirá-lo da rede. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox network set vmbr1 --node pve1 --address 10.0.2.1/24 --dry-run
```

### `proxmox network remove`

Remova uma bridge, uma VLAN ou um bond de um nó. A interface só sai de uso depois de `proxmox network apply`.

```bash
setupvibe server proxmox network remove <interface> [--connection <name>] [--node <node>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó da interface. Dispensável quando a conexão só tem um. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox network remove vmbr1 --node pve1 --dry-run
```

### `proxmox network apply`

Ponha em uso as mudanças de rede pendentes de um nó, recarregando a rede dele.

```bash
setupvibe server proxmox network apply [--connection <name>] [--node <node>] [--allow-management] [--expect <digest>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó da interface. Dispensável quando a conexão só tem um. |
| `--allow-management` | – | flag | `false` | não | R, O, L, S | Aceita uma mudança que toca a interface por onde o nó é alcançado e pode tirá-lo da rede. |
| `--expect` `<digest>` | – | 64 dígitos hexadecimais | – | não | R, O, L, S | Digest do plano lido, o `pendingDigest` de `--dry-run --json`. A execução só segue se as pendências ainda forem as mesmas. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox network apply --node pve1 --dry-run
```

### `proxmox network revert`

Descarte as mudanças de rede pendentes de um nó. A rede em uso não muda.

```bash
setupvibe server proxmox network revert [--connection <name>] [--node <node>] [--expect <digest>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó da interface. Dispensável quando a conexão só tem um. |
| `--expect` `<digest>` | – | 64 dígitos hexadecimais | – | não | R, O, L, S | Digest do plano lido, o `pendingDigest` de `--dry-run --json`. A execução só segue se as pendências ainda forem as mesmas. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox network revert --node pve1 --dry-run
```

### `proxmox storage`

Veja o armazenamento e o espaço usado.

```bash
setupvibe server proxmox storage [--connection <name>] [--node <node>] [--json]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Só o armazenamento deste nó. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox storage --node pve1
```

### `proxmox storage list`

Liste os armazenamentos definidos no servidor, com tipo, conteúdo, nós, estado e uso em cada nó.

```bash
setupvibe server proxmox storage list [--connection <name>] [--type <type>] [--content <content>] [--node <node>] [--json]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--type` `<type>` | – | `dir`, `nfs`, `cifs`, `pbs`, `lvm`, `lvmthin`, `zfspool`, `other` | – | não | R, O, L, S | Só este tipo. `other` reúne o que é só leitura, como Ceph e iSCSI. |
| `--content` `<content>` | – | `images`, `rootdir`, `iso`, `vztmpl`, `backup`, `snippets`, `import`, `none` | – | não | R, O, L, S | Só os que aceitam este conteúdo. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Só os que valem neste nó, com o uso nele. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox storage list
```

### `proxmox storage show`

Veja um armazenamento definido, com os campos do tipo, o uso e quem o usa.

```bash
setupvibe server proxmox storage show <storage> [--connection <name>] [--json]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox storage show local
```

### `proxmox storage create`

Defina um armazenamento sobre uma pasta, um servidor NFS ou CIFS, um Proxmox Backup Server, LVM, LVM-thin ou ZFS que já existe. Nada é formatado, e a senha nunca vai como valor de uma opção.

```bash
setupvibe server proxmox storage create <storage> --type <type> [--connection <name>] [--content <list>] [--nodes <nodes>] [--path <path>] [--server <host>] [--export <path>] [--mount-options <options>] [--share <share>] [--username <user>] [--domain <domain>] [--smb-version <version>] [--datastore <datastore>] [--namespace <namespace>] [--fingerprint <fingerprint>] [--vgname <group>] [--thinpool <pool>] [--pool <pool>] [--prune-backups <rules>] [--password-stdin | --password-env <variable>] [--disable] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--type` `<type>` | – | `dir`, `nfs`, `cifs`, `pbs`, `lvm`, `lvmthin`, `zfspool` | – | sim | R, O, L, S | Tipo do armazenamento. |
| `--content` `<list>` | – | lista por vírgula | – | não | R, O, L, S | O que ele aceita: `images`, `rootdir`, `iso`, `vztmpl`, `backup`, `snippets`, `import`, `none`. Sem ela, vale o padrão do tipo, em Limites. |
| `--nodes` `<nodes>` | – | lista por vírgula | – | não | R, O, L, S | Só estes nós. Sem ela, vale em todos. |
| `--path` `<path>` | – | caminho absoluto | – | não | R, O, L, S | Pasta de um `dir`. Obrigatória nele. |
| `--server` `<host>` | – | texto | – | não | R, O, L, S | Endereço ou nome do servidor de um `nfs`, `cifs` ou `pbs`, sem protocolo. Obrigatória nos três. |
| `--export` `<path>` | – | caminho absoluto | – | não | R, O, L, S | Caminho exportado pelo servidor NFS. Obrigatória num `nfs`. |
| `--mount-options` `<options>` | – | lista por vírgula | – | não | R, O, L, S | Opções de montagem de um `nfs` ou `cifs`. Não aceita senha. |
| `--share` `<share>` | – | texto | – | não | R, O, L, S | Compartilhamento do servidor CIFS. Obrigatória num `cifs`. |
| `--username` `<user>` | – | texto | – | não | R, O, L, S | Usuário de um `cifs`, que então precisa de senha, ou `usuário@realm` de um `pbs`. |
| `--domain` `<domain>` | – | texto | – | não | R, O, L, S | Domínio do usuário de um `cifs`. |
| `--smb-version` `<version>` | – | `default`, `2.0`, `2.1`, `3`, `3.0`, `3.11` | – | não | R, O, L, S | Versão do protocolo SMB de um `cifs`. |
| `--datastore` `<datastore>` | – | texto | – | não | R, O, L, S | Datastore do Proxmox Backup Server. Obrigatória num `pbs`. |
| `--namespace` `<namespace>` | – | texto | – | não | R, O, L, S | Namespace do datastore, como `lab/web`. |
| `--fingerprint` `<fingerprint>` | – | texto | – | não | R, O, L, S | Impressão digital SHA-256 do certificado de um `pbs`, com 32 pares hexadecimais. Necessária quando o certificado não é de uma autoridade reconhecida. |
| `--vgname` `<group>` | – | texto | – | não | R, O, L, S | Grupo de volumes de um `lvm` ou `lvmthin`. Obrigatória nos dois. |
| `--thinpool` `<pool>` | – | texto | – | não | R, O, L, S | Thin pool de um `lvmthin`. Obrigatória nele. |
| `--pool` `<pool>` | – | texto | – | não | R, O, L, S | Pool ou dataset de um `zfspool`. Obrigatória nele. |
| `--prune-backups` `<rules>` | – | texto | – | não | R, O, L, S | Backups que ficam, como `keep-last=3,keep-daily=7`, ou `keep-all=1` sozinho. Vale em `dir`, `nfs`, `cifs` e `pbs`. |
| `--password-stdin` | – | flag | `false` | não | R, O, L, S | Lê a senha de um `cifs` ou `pbs` pela entrada padrão. Não recebe valor e não combina com `--password-env`. |
| `--password-env` `<variable>` | – | texto | – | não | R, O, L, S | Nome da variável de ambiente que guarda a senha de um `cifs` ou `pbs`. Nunca escreva a senha aqui. |
| `--disable` | – | flag | `false` | não | R, O, L, S | Cria desligado. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox storage create nas --type nfs --server 10.0.0.5 --export /volume1/pve --content backup,iso --dry-run
```

### `proxmox storage set`

Altere um armazenamento definido, troque a senha dele ou o ligue e desligue. O que não for citado fica como está.

```bash
setupvibe server proxmox storage set <storage> [--connection <name>] [--content <list>] [--nodes <nodes>] [--mount-options <options>] [--username <user>] [--domain <domain>] [--smb-version <version>] [--namespace <namespace>] [--fingerprint <fingerprint>] [--prune-backups <rules>] [--password-stdin | --password-env <variable>] [--enable | --disable] [--force] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--content` `<list>` | – | lista por vírgula | – | não | R, O, L, S | O que ele aceita. A lista substitui a atual. |
| `--nodes` `<nodes>` | – | lista por vírgula | – | não | R, O, L, S | Só estes nós. A lista substitui a atual, e o valor vazio vale para todos. |
| `--mount-options` `<options>` | – | lista por vírgula | – | não | R, O, L, S | Opções de montagem de um `nfs` ou `cifs`, sem senha. O valor vazio tira. |
| `--username` `<user>` | – | texto | – | não | R, O, L, S | Usuário de um `cifs` ou `usuário@realm` de um `pbs`. Pode ser trocado, mas não tirado. |
| `--domain` `<domain>` | – | texto | – | não | R, O, L, S | Domínio do usuário de um `cifs`. O valor vazio tira. |
| `--smb-version` `<version>` | – | `default`, `2.0`, `2.1`, `3`, `3.0`, `3.11` | – | não | R, O, L, S | Versão do protocolo SMB de um `cifs`. `default` volta à escolha automática. |
| `--namespace` `<namespace>` | – | texto | – | não | R, O, L, S | Namespace do datastore de um `pbs`. O valor vazio tira. |
| `--fingerprint` `<fingerprint>` | – | texto | – | não | R, O, L, S | Impressão digital SHA-256 do certificado de um `pbs`. O valor vazio tira. |
| `--prune-backups` `<rules>` | – | texto | – | não | R, O, L, S | Backups que ficam, como `keep-last=3,keep-daily=7`, ou `keep-all=1` sozinho. O valor vazio tira. |
| `--password-stdin` | – | flag | `false` | não | R, O, L, S | Lê a senha de um `cifs` ou `pbs` pela entrada padrão. Não recebe valor e não combina com `--password-env`. |
| `--password-env` `<variable>` | – | texto | – | não | R, O, L, S | Nome da variável de ambiente que guarda a senha de um `cifs` ou `pbs`. Nunca escreva a senha aqui. |
| `--enable` | – | flag | `false` | não | R, O, L, S | Liga. Não combina com `--disable`. |
| `--disable` | – | flag | `false` | não | R, O, L, S | Desliga. Os dados ficam onde estão. |
| `--force` | – | flag | `false` | não | R, O, L, S | Desliga, ou tira de um nó, mesmo com máquinas ligadas que têm disco nele. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox storage set nas --content backup,iso,vztmpl --dry-run
```

### `proxmox storage remove`

Tire do Proxmox a definição de um armazenamento. Os dados ficam onde estão.

```bash
setupvibe server proxmox storage remove <storage> [--connection <name>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox storage remove nas --dry-run
```

### `proxmox access`

Leia ou mude usuários, grupos, papéis, tokens e permissões do Proxmox.

```bash
setupvibe server proxmox access <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox access user list
```

### `proxmox access user`

Leia, crie, altere ou remova os usuários do Proxmox.

```bash
setupvibe server proxmox access user <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox access user list
```

### `proxmox access user list`

Liste os usuários do Proxmox.

```bash
setupvibe server proxmox access user list [--connection <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox access user list
```

### `proxmox access user show`

Veja um usuário do Proxmox com grupos, tokens e permissões.

```bash
setupvibe server proxmox access user show <user> [--connection <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox access user show ana@pve
```

### `proxmox access user create`

Crie um usuário do Proxmox, com ou sem senha.

```bash
setupvibe server proxmox access user create <user> [--connection <name>] [--email <address>] [--firstname <name>] [--lastname <name>] [--comment <text>] [--groups <groups>] [--expire <date>] [--password-stdin | --password-env <variable>] [--disable] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--email` `<address>` | – | texto | – | não | R, O, L, S | Endereço de e-mail, até 254 caracteres. |
| `--firstname` `<name>` | – | texto | – | não | R, O, L, S | Nome. |
| `--lastname` `<name>` | – | texto | – | não | R, O, L, S | Sobrenome. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, que todos os que leem o acesso veem. Não escreva senha nem segredo. |
| `--groups` `<groups>` | – | lista separada por vírgulas | – | não | R, O, L, S | Grupos do usuário, que já precisam existir. |
| `--expire` `<date>` | – | `AAAA-MM-DD`, `never` | – | não | R, O, L, S | Data em que para de funcionar, no começo do dia em UTC. `never` ou um valor vazio é sem validade. |
| `--password-stdin` | – | flag | `false` | não | R, O, L, S | Lê a senha da entrada padrão, só no realm `pve`. Não recebe valor nem combina com `--password-env`. |
| `--password-env` `<variable>` | – | texto | – | não | R, O, L, S | Nome da variável de ambiente com a senha, só no realm `pve`. Nunca escreva a senha aqui. |
| `--disable` | – | flag | `false` | não | R, O, L, S | Cria o usuário desligado. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox access user create ana@pve --email ana@exemplo.com --groups ops --dry-run
```

### `proxmox access user set`

Altere os dados, os grupos, a validade ou o estado de um usuário.

```bash
setupvibe server proxmox access user set <user> [--connection <name>] [--email <address>] [--firstname <name>] [--lastname <name>] [--comment <text>] [--groups <groups>] [--expire <date>] [--enable | --disable] [--allow-self] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--email` `<address>` | – | texto | – | não | R, O, L, S | Endereço de e-mail. Um valor vazio tira. |
| `--firstname` `<name>` | – | texto | – | não | R, O, L, S | Nome. Um valor vazio tira. |
| `--lastname` `<name>` | – | texto | – | não | R, O, L, S | Sobrenome. Um valor vazio tira. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, sem senha nem segredo. Um valor vazio tira. |
| `--groups` `<groups>` | – | lista separada por vírgulas | – | não | R, O, L, S | Grupos do usuário. A lista substitui a atual, e um valor vazio tira o usuário de todos. |
| `--expire` `<date>` | – | `AAAA-MM-DD`, `never` | – | não | R, O, L, S | Data em que para de funcionar, no começo do dia em UTC. `never` ou um valor vazio é sem validade. |
| `--enable` | – | flag | `false` | não | R, O, L, S | Liga o usuário. Não combina com `--disable`. |
| `--disable` | – | flag | `false` | não | R, O, L, S | Desliga o usuário e os tokens dele. |
| `--allow-self` | – | flag | `false` | não | R, O, L, S | Segue mesmo quando o SetupVibe pode perder o acesso ao servidor. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox access user set ana@pve --groups ops --dry-run
```

### `proxmox access user remove`

Remova um usuário do Proxmox, com os tokens e as permissões dele.

```bash
setupvibe server proxmox access user remove <user> [--connection <name>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox access user remove ana@pve --dry-run
```

### `proxmox access group`

Leia, crie, altere ou remova os grupos de usuários do Proxmox.

```bash
setupvibe server proxmox access group <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox access group list
```

### `proxmox access group list`

Liste os grupos de usuários do Proxmox.

```bash
setupvibe server proxmox access group list [--connection <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox access group list
```

### `proxmox access group create`

Crie um grupo de usuários vazio.

```bash
setupvibe server proxmox access group create <group> [--connection <name>] [--comment <text>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, que todos os que leem o acesso veem. Não escreva senha nem segredo. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox access group create ops --dry-run
```

### `proxmox access group set`

Altere o comentário de um grupo.

```bash
setupvibe server proxmox access group set <group> [--connection <name>] [--comment <text>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, sem senha nem segredo. Um valor vazio tira. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox access group set ops --comment Plantao --dry-run
```

### `proxmox access group remove`

Remova um grupo e as permissões dele. Os membros ficam.

```bash
setupvibe server proxmox access group remove <group> [--connection <name>] [--allow-self] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--allow-self` | – | flag | `false` | não | R, O, L, S | Segue mesmo quando o SetupVibe pode perder o acesso ao servidor. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox access group remove ops --dry-run
```

### `proxmox access role`

Leia, crie, altere ou remova os papéis do Proxmox.

```bash
setupvibe server proxmox access role <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox access role list
```

### `proxmox access role list`

Liste os papéis do Proxmox e os privilégios de cada um.

```bash
setupvibe server proxmox access role list [--connection <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox access role list
```

### `proxmox access role show`

Veja os privilégios de um papel e onde ele é usado.

```bash
setupvibe server proxmox access role show <role> [--connection <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox access role show PVEAuditor
```

### `proxmox access role create`

Crie um papel com os privilégios escolhidos.

```bash
setupvibe server proxmox access role create <role> --privs <privileges> [--connection <name>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--privs` `<privileges>` | – | lista separada por vírgulas | – | sim | R, O, L, S | Privilégios do papel, ao menos um, como em `proxmox access role list --json`. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox access role create Operador --privs VM.Audit,VM.PowerMgmt --dry-run
```

### `proxmox access role set`

Altere os privilégios de um papel, para todos os que o têm.

```bash
setupvibe server proxmox access role set <role> [--connection <name>] [--privs <privileges> | --add-privs <privileges> --remove-privs <privileges>] [--allow-self] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--privs` `<privileges>` | – | lista separada por vírgulas | – | não | R, O, L, S | Privilégios novos, no lugar de todos os atuais. |
| `--add-privs` `<privileges>` | – | lista separada por vírgulas | – | não | R, O, L, S | Privilégios que entram. Não combina com `--privs`. |
| `--remove-privs` `<privileges>` | – | lista separada por vírgulas | – | não | R, O, L, S | Privilégios que saem. Não combina com `--privs`. |
| `--allow-self` | – | flag | `false` | não | R, O, L, S | Segue mesmo quando o SetupVibe pode perder o acesso ao servidor. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox access role set Operador --add-privs VM.Console --dry-run
```

### `proxmox access role remove`

Remova um papel que nenhuma permissão usa.

```bash
setupvibe server proxmox access role remove <role> [--connection <name>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox access role remove Operador --dry-run
```

### `proxmox access token`

Leia, crie, altere ou remova os tokens de API do Proxmox.

```bash
setupvibe server proxmox access token <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox access token list
```

### `proxmox access token list`

Liste os tokens de API do Proxmox, sem os segredos.

```bash
setupvibe server proxmox access token list [--connection <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox access token list
```

### `proxmox access token create`

Crie um token de API e veja o segredo uma única vez, ou guarde-o como conexão.

```bash
setupvibe server proxmox access token create <user> <token> [--connection <name>] [--comment <text>] [--expire <date>] [--no-privsep] [--save-connection <name>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, que todos os que leem o acesso veem. Não escreva senha nem segredo. |
| `--expire` `<date>` | – | `AAAA-MM-DD`, `never` | – | não | R, O, L, S | Data em que para de funcionar, no começo do dia em UTC. `never` ou um valor vazio é sem validade. |
| `--no-privsep` | – | flag | `false` | não | R, O, L, S | Dá ao token todos os privilégios do usuário, em vez de só os dados a ele. |
| `--save-connection` `<name>` | – | texto | – | não | R, O, L, S | Guarda o segredo no cofre, como uma conexão nova para o mesmo servidor, e não o mostra. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox access token create ana@pve painel --dry-run
```

### `proxmox access token set`

Altere o comentário, a validade ou a separação de privilégios de um token.

```bash
setupvibe server proxmox access token set <user> <token> [--connection <name>] [--comment <text>] [--expire <date>] [--privsep | --no-privsep] [--allow-self] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, sem senha nem segredo. Um valor vazio tira. |
| `--expire` `<date>` | – | `AAAA-MM-DD`, `never` | – | não | R, O, L, S | Data em que para de funcionar, no começo do dia em UTC. `never` ou um valor vazio é sem validade. |
| `--privsep` | – | flag | `false` | não | R, O, L, S | Deixa ao token só os privilégios dados a ele. Não combina com `--no-privsep`. |
| `--no-privsep` | – | flag | `false` | não | R, O, L, S | Dá ao token todos os privilégios do usuário. |
| `--allow-self` | – | flag | `false` | não | R, O, L, S | Segue mesmo quando o SetupVibe pode perder o acesso ao servidor. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox access token set ana@pve painel --expire 2027-12-31 --dry-run
```

### `proxmox access token remove`

Remova um token de API e as permissões dele.

```bash
setupvibe server proxmox access token remove <user> <token> [--connection <name>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox access token remove ana@pve painel --dry-run
```

### `proxmox access acl`

Leia, dê ou tire as permissões do Proxmox.

```bash
setupvibe server proxmox access acl <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox access acl list
```

### `proxmox access acl list`

Liste as permissões do Proxmox como foram dadas.

```bash
setupvibe server proxmox access acl list [--connection <name>] [--path <path>] [--subject <subject>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--path` `<path>` | – | texto | – | não | R, O, L, S | Só as dadas neste caminho exato, sem as de cima nem as de baixo. |
| `--subject` `<subject>` | – | texto | – | não | R, O, L, S | Só as deste `usuario@realm`, `@grupo` ou `usuario@realm!token`. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox access acl list
```

### `proxmox access acl grant`

Dê um papel, num caminho, a um usuário, grupo ou token.

```bash
setupvibe server proxmox access acl grant --path <path> --role <role> (--user <user> | --group <group> | --token <token>) [--connection <name>] [--no-propagate] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--path` `<path>` | – | texto | – | sim | R, O, L, S | Caminho da permissão, como `/`, `/vms/100`, `/storage/local` ou `/pool/web`. |
| `--role` `<role>` | – | texto | – | sim | R, O, L, S | Papel, como em `proxmox access role list`. |
| `--user` `<user>` | – | texto | – | não | R, O, L, S | Usuário que recebe. Use só uma entre `--user`, `--group` e `--token`. |
| `--group` `<group>` | – | texto | – | não | R, O, L, S | Grupo que recebe, sem `@`. |
| `--token` `<token>` | – | texto | – | não | R, O, L, S | Token que recebe, como `usuario@realm!token`. |
| `--no-propagate` | – | flag | `false` | não | R, O, L, S | Vale só no caminho, e não no que está abaixo dele. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox access acl grant --path /vms/100 --role Operador --user ana@pve --dry-run
```

### `proxmox access acl revoke`

Tire um papel, num caminho, de um usuário, grupo ou token.

```bash
setupvibe server proxmox access acl revoke --path <path> --role <role> (--user <user> | --group <group> | --token <token>) [--connection <name>] [--allow-self] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--path` `<path>` | – | texto | – | sim | R, O, L, S | Caminho exato em que a permissão foi dada. |
| `--role` `<role>` | – | texto | – | sim | R, O, L, S | Papel que sai. |
| `--user` `<user>` | – | texto | – | não | R, O, L, S | Usuário que perde. Use só uma entre `--user`, `--group` e `--token`. |
| `--group` `<group>` | – | texto | – | não | R, O, L, S | Grupo que perde, sem `@`. |
| `--token` `<token>` | – | texto | – | não | R, O, L, S | Token que perde, como `usuario@realm!token`. |
| `--allow-self` | – | flag | `false` | não | R, O, L, S | Segue mesmo quando o SetupVibe pode perder o acesso ao servidor. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox access acl revoke --path /vms/100 --role Operador --user ana@pve --dry-run
```

### `proxmox access permissions`

Veja os privilégios que valem de fato para um usuário ou token.

```bash
setupvibe server proxmox access permissions [--connection <name>] [--subject <subject>] [--path <path>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--subject` `<subject>` | – | texto | – | não | R, O, L, S | Usuário `usuario@realm` ou token `usuario@realm!token`. Sem ela, o acesso da própria conexão. |
| `--path` `<path>` | – | texto | – | não | R, O, L, S | Só este caminho, como `/vms/100`. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox access permissions
```

### `proxmox firewall`

Leia ou mude o firewall do datacenter, de um nó ou de uma máquina do Proxmox.

```bash
setupvibe server proxmox firewall <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox firewall show
```

### `proxmox firewall show`

Veja o estado de um firewall e se a gerência está coberta.

```bash
setupvibe server proxmox firewall show [--connection <name>] [--node <node> | --guest <vmid>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Firewall deste nó, no lugar do firewall do datacenter. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste container, no lugar do firewall do datacenter. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox firewall show
```

### `proxmox firewall rule`

Leia, crie, altere, mova ou remova as regras do firewall.

```bash
setupvibe server proxmox firewall rule <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox firewall rule list
```

### `proxmox firewall rule list`

Liste as regras do firewall na ordem em que valem.

```bash
setupvibe server proxmox firewall rule list [--connection <name>] [--node <node> | --guest <vmid> | --group <group>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Firewall deste nó, no lugar do firewall do datacenter. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste container, no lugar do firewall do datacenter. |
| `--group` `<group>` | – | texto | – | não | R, O, L, S | Regras deste grupo de segurança. Use só uma entre `--node`, `--guest` e `--group`. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox firewall rule list
```

### `proxmox firewall rule add`

Crie uma regra do firewall.

```bash
setupvibe server proxmox firewall rule add (--direction <direction> --action <action> | --use-group <group>) [--connection <name>] [--node <node> | --guest <vmid> | --group <group>] [--macro <macro>] [--proto <protocol>] [--source <address>] [--dest <address>] [--sport <port>] [--dport <port>] [--iface <interface>] [--log <level>] [--comment <text>] [--enable | --disable] [--pos <position>] [--allow-lockout] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Firewall deste nó, no lugar do firewall do datacenter. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste container, no lugar do firewall do datacenter. |
| `--group` `<group>` | – | texto | – | não | R, O, L, S | Regras deste grupo de segurança. Use só uma entre `--node`, `--guest` e `--group`. |
| `--direction` `<direction>` | – | `in`, `out` | – | não | R, O, L, S | Sentido do tráfego: `in` entra e `out` sai. Obrigatória sem `--use-group`. |
| `--action` `<action>` | – | `ACCEPT`, `DROP`, `REJECT` | – | não | R, O, L, S | `ACCEPT` aceita, `DROP` descarta em silêncio e `REJECT` recusa com resposta. Obrigatória sem `--use-group`. |
| `--use-group` `<group>` | – | texto | – | não | R, O, L, S | Usa as regras deste grupo de segurança, no lugar de `--direction` e `--action`. |
| `--macro` `<macro>` | – | texto | – | não | R, O, L, S | Serviço que o Proxmox conhece, como `SSH` ou `HTTPS`, com protocolo e portas próprios. |
| `--proto` `<protocol>` | – | texto | – | não | R, O, L, S | Protocolo, como `tcp`, `udp` ou `icmp`. |
| `--source` `<address>` | – | texto | – | não | R, O, L, S | De onde vem: endereço, rede, intervalo, lista, `+nome` de um conjunto de IP ou nome de um alias. Sem ela, qualquer origem. |
| `--dest` `<address>` | – | texto | – | não | R, O, L, S | Para onde vai, nas mesmas formas de `--source`. |
| `--sport` `<port>` | – | texto | – | não | R, O, L, S | Porta de origem: número, intervalo `8000:8100` ou lista de até 15. |
| `--dport` `<port>` | – | texto | – | não | R, O, L, S | Porta de destino, nas mesmas formas. Pede `--proto`. |
| `--iface` `<interface>` | – | texto | – | não | R, O, L, S | Interface do nó, como `vmbr0`, ou placa da máquina, como `net0`. Não vale nas regras de um grupo. |
| `--log` `<level>` | – | `emerg`, `alert`, `crit`, `err`, `warning`, `notice`, `info`, `debug`, `nolog` | – | não | R, O, L, S | Nível com que o uso da regra vai para o log do firewall. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, sem senha nem segredo. |
| `--enable` | – | flag | `false` | não | R, O, L, S | Cria a regra ligada, que já é o padrão. Não combina com `--disable`. |
| `--disable` | – | flag | `false` | não | R, O, L, S | Cria a regra desligada. |
| `--pos` `<position>` | – | texto | `0` | não | R, O, L, S | Posição da regra nova. `0` é a primeira. |
| `--allow-lockout` | – | flag | `false` | não | R, O, L, S | Segue mesmo quando o SetupVibe e a interface do Proxmox podem ficar inalcançáveis. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox firewall rule add --direction in --action ACCEPT --proto tcp --dport 8006 --source +gerencia --comment Gerencia --dry-run
```

### `proxmox firewall rule set`

Altere, ligue ou desligue uma regra do firewall.

```bash
setupvibe server proxmox firewall rule set <position> [--connection <name>] [--node <node> | --guest <vmid> | --group <group>] [--direction <direction>] [--action <action>] [--use-group <group>] [--macro <macro>] [--proto <protocol>] [--source <address>] [--dest <address>] [--sport <port>] [--dport <port>] [--iface <interface>] [--log <level>] [--comment <text>] [--enable | --disable] [--expect <digest>] [--allow-lockout] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Firewall deste nó, no lugar do firewall do datacenter. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste container, no lugar do firewall do datacenter. |
| `--group` `<group>` | – | texto | – | não | R, O, L, S | Regras deste grupo de segurança. Use só uma entre `--node`, `--guest` e `--group`. |
| `--direction` `<direction>` | – | `in`, `out` | – | não | R, O, L, S | Sentido do tráfego: `in` entra e `out` sai. |
| `--action` `<action>` | – | `ACCEPT`, `DROP`, `REJECT` | – | não | R, O, L, S | `ACCEPT` aceita, `DROP` descarta em silêncio e `REJECT` recusa com resposta. |
| `--use-group` `<group>` | – | texto | – | não | R, O, L, S | Troca o grupo de segurança de uma regra que já usa um. |
| `--macro` `<macro>` | – | texto | – | não | R, O, L, S | Serviço que o Proxmox conhece, como `SSH` ou `HTTPS`, com protocolo e portas próprios. Um valor vazio tira. |
| `--proto` `<protocol>` | – | texto | – | não | R, O, L, S | Protocolo, como `tcp`, `udp` ou `icmp`. Um valor vazio tira. |
| `--source` `<address>` | – | texto | – | não | R, O, L, S | De onde vem: endereço, rede, intervalo, lista, `+nome` de um conjunto de IP ou nome de um alias. Um valor vazio aceita qualquer origem. |
| `--dest` `<address>` | – | texto | – | não | R, O, L, S | Para onde vai, nas mesmas formas de `--source`. Um valor vazio tira. |
| `--sport` `<port>` | – | texto | – | não | R, O, L, S | Porta de origem: número, intervalo `8000:8100` ou lista de até 15. Um valor vazio tira. |
| `--dport` `<port>` | – | texto | – | não | R, O, L, S | Porta de destino, nas mesmas formas. Pede `--proto`. Um valor vazio tira. |
| `--iface` `<interface>` | – | texto | – | não | R, O, L, S | Interface do nó, como `vmbr0`, ou placa da máquina, como `net0`. Não vale nas regras de um grupo. Um valor vazio tira. |
| `--log` `<level>` | – | `emerg`, `alert`, `crit`, `err`, `warning`, `notice`, `info`, `debug`, `nolog` | – | não | R, O, L, S | Nível com que o uso da regra vai para o log do firewall. Um valor vazio tira. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, sem senha nem segredo. Um valor vazio tira. |
| `--enable` | – | flag | `false` | não | R, O, L, S | Liga a regra. Não combina com `--disable`. |
| `--disable` | – | flag | `false` | não | R, O, L, S | Desliga a regra, sem a remover. |
| `--expect` `<digest>` | – | texto | – | não | R, O, L, S | Digest da lista que você leu, do campo `digest` de `rule list --json`. A mudança só segue se as regras ainda são as mesmas. |
| `--allow-lockout` | – | flag | `false` | não | R, O, L, S | Segue mesmo quando o SetupVibe e a interface do Proxmox podem ficar inalcançáveis. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox firewall rule set 2 --dport 8443 --dry-run
```

### `proxmox firewall rule move`

Mude a ordem das regras do firewall.

```bash
setupvibe server proxmox firewall rule move <position> --to <position> [--connection <name>] [--node <node> | --guest <vmid> | --group <group>] [--expect <digest>] [--allow-lockout] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Firewall deste nó, no lugar do firewall do datacenter. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste container, no lugar do firewall do datacenter. |
| `--group` `<group>` | – | texto | – | não | R, O, L, S | Regras deste grupo de segurança. Use só uma entre `--node`, `--guest` e `--group`. |
| `--to` `<position>` | – | texto | – | sim | R, O, L, S | Posição em que a regra termina. `0` é a primeira. |
| `--expect` `<digest>` | – | texto | – | não | R, O, L, S | Digest da lista que você leu, do campo `digest` de `rule list --json`. A mudança só segue se as regras ainda são as mesmas. |
| `--allow-lockout` | – | flag | `false` | não | R, O, L, S | Segue mesmo quando o SetupVibe e a interface do Proxmox podem ficar inalcançáveis. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox firewall rule move 4 --to 0 --dry-run
```

### `proxmox firewall rule remove`

Remova uma regra do firewall.

```bash
setupvibe server proxmox firewall rule remove <position> [--connection <name>] [--node <node> | --guest <vmid> | --group <group>] [--expect <digest>] [--allow-lockout] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Firewall deste nó, no lugar do firewall do datacenter. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste container, no lugar do firewall do datacenter. |
| `--group` `<group>` | – | texto | – | não | R, O, L, S | Regras deste grupo de segurança. Use só uma entre `--node`, `--guest` e `--group`. |
| `--expect` `<digest>` | – | texto | – | não | R, O, L, S | Digest da lista que você leu, do campo `digest` de `rule list --json`. A mudança só segue se as regras ainda são as mesmas. |
| `--allow-lockout` | – | flag | `false` | não | R, O, L, S | Segue mesmo quando o SetupVibe e a interface do Proxmox podem ficar inalcançáveis. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox firewall rule remove 3 --dry-run
```

### `proxmox firewall group`

Leia, crie, altere ou remova os grupos de segurança.

```bash
setupvibe server proxmox firewall group <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox firewall group list
```

### `proxmox firewall group list`

Liste os grupos de segurança e onde são usados.

```bash
setupvibe server proxmox firewall group list [--connection <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox firewall group list
```

### `proxmox firewall group show`

Veja um grupo de segurança com as regras.

```bash
setupvibe server proxmox firewall group show <group> [--connection <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox firewall group show web
```

### `proxmox firewall group create`

Crie um grupo de segurança.

```bash
setupvibe server proxmox firewall group create <group> [--connection <name>] [--comment <text>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, sem senha nem segredo. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox firewall group create web --dry-run
```

### `proxmox firewall group set`

Altere o comentário ou o nome de um grupo de segurança.

```bash
setupvibe server proxmox firewall group set <group> [--connection <name>] [--comment <text>] [--rename <name>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, sem senha nem segredo. Um valor vazio tira. |
| `--rename` `<name>` | – | texto | – | não | R, O, L, S | Nome novo do grupo, no mesmo formato da criação. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox firewall group set web --comment Sites --dry-run
```

### `proxmox firewall group remove`

Remova um grupo de segurança sem uso.

```bash
setupvibe server proxmox firewall group remove <group> [--connection <name>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox firewall group remove web --dry-run
```

### `proxmox firewall alias`

Leia, crie, altere ou remova os aliases do firewall.

```bash
setupvibe server proxmox firewall alias <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox firewall alias list
```

### `proxmox firewall alias list`

Liste os aliases do firewall.

```bash
setupvibe server proxmox firewall alias list [--connection <name>] [--guest <vmid>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste container, no lugar do firewall do datacenter. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox firewall alias list
```

### `proxmox firewall alias create`

Crie um alias para um endereço ou uma rede.

```bash
setupvibe server proxmox firewall alias create <name> --cidr <cidr> [--connection <name>] [--guest <vmid>] [--comment <text>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste container, no lugar do firewall do datacenter. |
| `--cidr` `<cidr>` | – | texto | – | sim | R, O, L, S | Endereço ou rede, como `203.0.113.0/24`. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, sem senha nem segredo. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox firewall alias create escritorio --cidr 203.0.113.0/24 --dry-run
```

### `proxmox firewall alias set`

Altere o endereço ou o comentário de um alias.

```bash
setupvibe server proxmox firewall alias set <name> [--connection <name>] [--guest <vmid>] [--cidr <cidr>] [--comment <text>] [--allow-lockout] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste container, no lugar do firewall do datacenter. |
| `--cidr` `<cidr>` | – | texto | – | não | R, O, L, S | Endereço ou rede, como `203.0.113.0/24`. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, sem senha nem segredo. Um valor vazio tira. |
| `--allow-lockout` | – | flag | `false` | não | R, O, L, S | Segue mesmo quando o SetupVibe e a interface do Proxmox podem ficar inalcançáveis. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox firewall alias set escritorio --cidr 203.0.113.128/25 --dry-run
```

### `proxmox firewall alias remove`

Remova um alias sem uso.

```bash
setupvibe server proxmox firewall alias remove <name> [--connection <name>] [--guest <vmid>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste container, no lugar do firewall do datacenter. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox firewall alias remove escritorio --dry-run
```

### `proxmox firewall ipset`

Leia, crie, preencha ou remova os conjuntos de IP.

```bash
setupvibe server proxmox firewall ipset <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox firewall ipset list
```

### `proxmox firewall ipset list`

Liste os conjuntos de IP do firewall.

```bash
setupvibe server proxmox firewall ipset list [--connection <name>] [--guest <vmid>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste container, no lugar do firewall do datacenter. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox firewall ipset list
```

### `proxmox firewall ipset show`

Veja os endereços de um conjunto de IP.

```bash
setupvibe server proxmox firewall ipset show <name> [--connection <name>] [--guest <vmid>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste container, no lugar do firewall do datacenter. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox firewall ipset show gerencia
```

### `proxmox firewall ipset create`

Crie um conjunto de IP.

```bash
setupvibe server proxmox firewall ipset create <name> [--connection <name>] [--guest <vmid>] [--comment <text>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste container, no lugar do firewall do datacenter. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, sem senha nem segredo. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox firewall ipset create gerencia --dry-run
```

### `proxmox firewall ipset remove`

Remova um conjunto de IP sem uso.

```bash
setupvibe server proxmox firewall ipset remove <name> [--connection <name>] [--guest <vmid>] [--force] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste container, no lugar do firewall do datacenter. |
| `--force` | – | flag | `false` | não | R, O, L, S | Remove o conjunto com as entradas dele. Não vale para um conjunto em uso. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox firewall ipset remove gerencia --dry-run
```

### `proxmox firewall ipset add`

Ponha um endereço num conjunto de IP.

```bash
setupvibe server proxmox firewall ipset add <name> <cidr> [--connection <name>] [--guest <vmid>] [--nomatch] [--comment <text>] [--allow-lockout] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste container, no lugar do firewall do datacenter. |
| `--nomatch` | – | flag | `false` | não | R, O, L, S | Deixa este endereço fora do conjunto, dentro de uma rede maior que está nele. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, sem senha nem segredo. |
| `--allow-lockout` | – | flag | `false` | não | R, O, L, S | Segue mesmo quando o SetupVibe e a interface do Proxmox podem ficar inalcançáveis. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox firewall ipset add gerencia 10.0.0.0/24 --dry-run
```

### `proxmox firewall ipset delete`

Tire um endereço de um conjunto de IP.

```bash
setupvibe server proxmox firewall ipset delete <name> <cidr> [--connection <name>] [--guest <vmid>] [--allow-lockout] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste container, no lugar do firewall do datacenter. |
| `--allow-lockout` | – | flag | `false` | não | R, O, L, S | Segue mesmo quando o SetupVibe e a interface do Proxmox podem ficar inalcançáveis. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox firewall ipset delete gerencia 10.0.0.0/24 --dry-run
```

### `proxmox firewall options`

Mude as opções do firewall.

```bash
setupvibe server proxmox firewall options <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox firewall options set --enable --dry-run
```

### `proxmox firewall options set`

Ligue ou desligue um firewall e mude as políticas.

```bash
setupvibe server proxmox firewall options set [--connection <name>] [--node <node> | --guest <vmid>] [--enable | --disable] [--policy-in <policy>] [--policy-out <policy>] [--dhcp | --no-dhcp] [--ipfilter | --no-ipfilter] [--macfilter | --no-macfilter] [--ndp | --no-ndp] [--radv | --no-radv] [--allow-lockout] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Firewall deste nó, no lugar do firewall do datacenter. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste container, no lugar do firewall do datacenter. |
| `--enable` | – | flag | `false` | não | R, O, L, S | Liga o firewall do nível. Não combina com `--disable`. |
| `--disable` | – | flag | `false` | não | R, O, L, S | Desliga o firewall do nível. |
| `--policy-in` `<policy>` | – | `ACCEPT`, `DROP`, `REJECT` | – | não | R, O, L, S | O que fazer com o que entra e nenhuma regra decide. Não vale com `--node`. |
| `--policy-out` `<policy>` | – | `ACCEPT`, `DROP`, `REJECT` | – | não | R, O, L, S | O que fazer com o que sai e nenhuma regra decide. Não vale com `--node`. |
| `--dhcp` | – | flag | `false` | não | R, O, L, S | Deixa a máquina receber endereço por DHCP. Só com `--guest`. |
| `--no-dhcp` | – | flag | `false` | não | R, O, L, S | Desliga `--dhcp`. Só com `--guest`. |
| `--ipfilter` | – | flag | `false` | não | R, O, L, S | Só deixa a máquina usar os próprios endereços. Só com `--guest`. |
| `--no-ipfilter` | – | flag | `false` | não | R, O, L, S | Desliga `--ipfilter`. Só com `--guest`. |
| `--macfilter` | – | flag | `false` | não | R, O, L, S | Só deixa a máquina usar o próprio endereço MAC. Só com `--guest`. |
| `--no-macfilter` | – | flag | `false` | não | R, O, L, S | Desliga `--macfilter`. Só com `--guest`. |
| `--ndp` | – | flag | `false` | não | R, O, L, S | Deixa a máquina achar os vizinhos por IPv6 (NDP). Só com `--guest`. |
| `--no-ndp` | – | flag | `false` | não | R, O, L, S | Desliga `--ndp`. Só com `--guest`. |
| `--radv` | – | flag | `false` | não | R, O, L, S | Deixa a máquina se anunciar como roteador IPv6. Só com `--guest`. |
| `--no-radv` | – | flag | `false` | não | R, O, L, S | Desliga `--radv`. Só com `--guest`. |
| `--allow-lockout` | – | flag | `false` | não | R, O, L, S | Segue mesmo quando o SetupVibe e a interface do Proxmox podem ficar inalcançáveis. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox firewall options set --enable --dry-run
```

### `proxmox firewall macros`

Liste as macros do firewall, como `SSH` e `HTTPS`.

```bash
setupvibe server proxmox firewall macros [--connection <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox firewall macros
```

### `proxmox firewall log`

Leia o log do firewall de um nó ou de uma máquina.

```bash
setupvibe server proxmox firewall log (--node <node> | --guest <vmid>) [--connection <name>] [--lines <count>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Firewall deste nó, no lugar do firewall do datacenter. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste container, no lugar do firewall do datacenter. |
| `--lines` `<count>` | – | texto | `50` | não | R, O, L, S | Quantas linhas mostrar, a partir de `1`. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox firewall log --node pve1
```

### `proxmox cluster`

Leia o cluster, mude as opções do datacenter, crie um cluster e remova um nó.

```bash
setupvibe server proxmox cluster <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox cluster status
```

### `proxmox cluster status`

Confira o quórum, os votos e os nós do cluster.

```bash
setupvibe server proxmox cluster status [--connection <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox cluster status
```

### `proxmox cluster options`

Leia ou mude as opções do datacenter.

```bash
setupvibe server proxmox cluster options <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox cluster options show
```

### `proxmox cluster options show`

Leia as opções do datacenter.

```bash
setupvibe server proxmox cluster options show [--connection <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox cluster options show
```

### `proxmox cluster options set`

Mude as opções do datacenter.

```bash
setupvibe server proxmox cluster options set [--connection <name>] [--keyboard <layout>] [--language <language>] [--console <viewer>] [--migration-type <type>] [--migration-network <cidr>] [--bwlimit <limits>] [--mac-prefix <prefix>] [--email-from <address>] [--http-proxy <url>] [--ha-shutdown-policy <policy>] [--description <text>] [--max-workers <count>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--keyboard` `<layout>` | – | texto | – | não | R, O, L, S | Teclado do console das VMs, como `pt-br` ou `en-us`. |
| `--language` `<language>` | – | texto | – | não | R, O, L, S | Idioma da interface web do Proxmox, como `pt_BR` ou `en`. |
| `--console` `<viewer>` | – | `html5`, `vv`, `xtermjs` | – | não | R, O, L, S | Console que a interface web do Proxmox abre: noVNC, SPICE ou xterm.js. |
| `--migration-type` `<type>` | – | `secure`, `insecure` | – | não | R, O, L, S | Como a memória da máquina passa de um nó ao outro. `insecure` vai sem criptografia. |
| `--migration-network` `<cidr>` | – | texto | – | não | R, O, L, S | Rede usada nas migrações, como `10.10.0.0/24`. |
| `--bwlimit` `<limits>` | – | texto | – | não | R, O, L, S | Limites em KiB/s para `default`, `restore`, `migration`, `clone` e `move`, separados por vírgula. |
| `--mac-prefix` `<prefix>` | – | texto | – | não | R, O, L, S | Começo do endereço MAC das placas de rede novas. O padrão do Proxmox é `BC:24:11`. |
| `--email-from` `<address>` | – | texto | – | não | R, O, L, S | Endereço de origem dos avisos. O padrão do Proxmox é `root` com o nome do nó. |
| `--http-proxy` `<url>` | – | texto | – | não | R, O, L, S | Proxy dos downloads, no formato `http://host:porta`, sem usuário nem senha. |
| `--ha-shutdown-policy` `<policy>` | – | `conditional`, `failover`, `freeze`, `migrate` | – | não | R, O, L, S | O que a alta disponibilidade faz com as máquinas de um nó que é desligado. O padrão do Proxmox é `conditional`. |
| `--description` `<text>` | – | texto | – | não | R, O, L, S | Notas do datacenter, com até 65536 caracteres. |
| `--max-workers` `<count>` | – | inteiro de 1 a 9999 | – | não | R, O, L, S | Quantas máquinas um nó liga, desliga ou move ao mesmo tempo. O padrão do Proxmox é `4`. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox cluster options set --migration-network 10.10.0.0/24 --migration-type secure --dry-run
```

### `proxmox cluster create`

Crie um cluster com o nó da conexão local.

```bash
setupvibe server proxmox cluster create <name> [--connection <name>] [--link0 <address>] [--link1 <address>] [--confirm-name <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--link0` `<address>` | – | texto | – | não | R, O, L, S | Endereço IP deste nó para o tráfego do cluster. Sem a opção, o Proxmox usa o endereço principal do nó. |
| `--link1` `<address>` | – | texto | – | não | R, O, L, S | Endereço IP deste nó numa segunda rede, usada quando a primeira falha. Exige `--link0`. |
| `--confirm-name` `<name>` | – | texto | – | não | R, O, L, S | O nome do cluster de novo, para confirmar. O `--yes` não substitui esta opção. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox cluster create lab --dry-run
```

### `proxmox cluster join-info`

Leia os dados que outro nó usa para entrar no cluster.

```bash
setupvibe server proxmox cluster join-info [--connection <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox cluster join-info
```

### `proxmox cluster join`

Confira a entrada de um nó em um cluster e veja o `pvecm add`.

```bash
setupvibe server proxmox cluster join --hostname <address> --fingerprint <fingerprint> [--connection <name>] [--link0 <address>] [--link1 <address>] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--hostname` `<address>` | – | texto | – | sim | R, O, L, S | Endereço ou nome de um nó que já está no cluster. |
| `--fingerprint` `<fingerprint>` | – | texto | – | sim | R, O, L, S | Impressão digital SHA-256 do certificado daquele nó, com 32 pares, como em `proxmox cluster join-info`. |
| `--link0` `<address>` | – | texto | – | não | R, O, L, S | Endereço IP deste nó para o tráfego do cluster. Sem a opção, o Proxmox usa o endereço principal do nó. |
| `--link1` `<address>` | – | texto | – | não | R, O, L, S | Endereço IP deste nó numa segunda rede, usada quando a primeira falha. Exige `--link0`. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox cluster join --hostname 10.10.0.11 --fingerprint AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB --dry-run
```

### `proxmox cluster node`

Remova um nó do cluster.

```bash
setupvibe server proxmox cluster node <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox cluster node remove pve2 --dry-run
```

### `proxmox cluster node remove`

Remova do cluster um nó desligado.

```bash
setupvibe server proxmox cluster node remove <node> [--connection <name>] [--confirm-node <node>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--confirm-node` `<node>` | – | texto | – | não | R, O, L, S | O nome do nó de novo, para confirmar. O `--yes` não substitui esta opção. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox cluster node remove pve2 --dry-run
```

### `proxmox ha`

Leia e mude a alta disponibilidade.

```bash
setupvibe server proxmox ha <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox ha status
```

### `proxmox ha status`

Confira o quórum, o nó mestre e os gerentes da alta disponibilidade.

```bash
setupvibe server proxmox ha status [--connection <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox ha status
```

### `proxmox ha resource`

Liste, ponha, altere, mova ou tire as máquinas da alta disponibilidade.

```bash
setupvibe server proxmox ha resource <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox ha resource list
```

### `proxmox ha resource list`

Liste as máquinas da alta disponibilidade.

```bash
setupvibe server proxmox ha resource list [--connection <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox ha resource list
```

### `proxmox ha resource show`

Leia uma máquina da alta disponibilidade.

```bash
setupvibe server proxmox ha resource show <vmid> [--connection <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox ha resource show 100
```

### `proxmox ha resource add`

Ponha uma máquina na alta disponibilidade.

```bash
setupvibe server proxmox ha resource add <vmid> [--connection <name>] [--state <state>] [--group <group>] [--max-restart <count>] [--max-relocate <count>] [--comment <text>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--state` `<state>` | – | `started`, `stopped`, `disabled`, `ignored` | `started` | não | R, O, L, S | Estado pedido. `stopped` e `disabled` desligam a máquina, e `ignored` deixa de vigiá-la. |
| `--group` `<group>` | – | texto | – | não | R, O, L, S | Grupo de nós em que a máquina roda. Não existe no Proxmox VE 9. |
| `--max-restart` `<count>` | – | inteiro a partir de 0 | `1` | não | R, O, L, S | Tentativas de ligar no mesmo nó. |
| `--max-relocate` `<count>` | – | inteiro a partir de 0 | `1` | não | R, O, L, S | Tentativas em outros nós, quando a máquina não liga no dela. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, que aparece também no Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox ha resource add 100 --dry-run
```

### `proxmox ha resource set`

Altere uma máquina da alta disponibilidade.

```bash
setupvibe server proxmox ha resource set <vmid> [--connection <name>] [--state <state>] [--group <group>] [--max-restart <count>] [--max-relocate <count>] [--comment <text>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--state` `<state>` | – | `started`, `stopped`, `disabled`, `ignored` | – | não | R, O, L, S | Estado pedido. `stopped` e `disabled` desligam a máquina, e `ignored` deixa de vigiá-la. |
| `--group` `<group>` | – | texto | – | não | R, O, L, S | Grupo de nós em que a máquina roda. Um valor vazio tira a máquina do grupo. Não existe no Proxmox VE 9. |
| `--max-restart` `<count>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Tentativas de ligar no mesmo nó. |
| `--max-relocate` `<count>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Tentativas em outros nós, quando a máquina não liga no dela. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, que aparece também no Proxmox. Um valor vazio tira. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox ha resource set 100 --state stopped --dry-run
```

### `proxmox ha resource remove`

Tire uma máquina da alta disponibilidade.

```bash
setupvibe server proxmox ha resource remove <vmid> [--connection <name>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox ha resource remove 100 --dry-run
```

### `proxmox ha resource migrate`

Migre para outro nó uma máquina da alta disponibilidade.

```bash
setupvibe server proxmox ha resource migrate <vmid> --target <node> [--connection <name>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--target` `<node>` | – | texto | – | sim | R, O, L, S | Nó de destino. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox ha resource migrate 100 --target pve2 --dry-run
```

### `proxmox ha resource relocate`

Desligue uma máquina da alta disponibilidade e ligue-a em outro nó.

```bash
setupvibe server proxmox ha resource relocate <vmid> --target <node> [--connection <name>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--target` `<node>` | – | texto | – | sim | R, O, L, S | Nó de destino. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox ha resource relocate 100 --target pve2 --dry-run
```

### `proxmox ha group`

Leia, crie, altere ou remova os grupos de nós.

```bash
setupvibe server proxmox ha group <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox ha group list
```

### `proxmox ha group list`

Liste os grupos da alta disponibilidade.

```bash
setupvibe server proxmox ha group list [--connection <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox ha group list
```

### `proxmox ha group show`

Leia um grupo da alta disponibilidade.

```bash
setupvibe server proxmox ha group show <group> [--connection <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox ha group show principal
```

### `proxmox ha group create`

Crie um grupo de nós.

```bash
setupvibe server proxmox ha group create <group> --nodes <nodes> [--connection <name>] [--restricted] [--nofailback] [--comment <text>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--nodes` `<nodes>` | – | texto | – | sim | R, O, L, S | Nós do grupo, com prioridade opcional, como `pve1:2,pve2:1`. A máquina prefere o maior número. |
| `--restricted` | – | flag | `false` | não | R, O, L, S | As máquinas do grupo só rodam nos nós dele e param quando nenhum está online. |
| `--nofailback` | – | flag | `false` | não | R, O, L, S | A máquina fica onde está quando o nó preferido volta. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, que aparece também no Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox ha group create principal --nodes pve1:2,pve2:1 --dry-run
```

### `proxmox ha group set`

Altere um grupo de nós.

```bash
setupvibe server proxmox ha group set <group> [--connection <name>] [--nodes <nodes>] [--restricted | --no-restricted] [--nofailback | --no-nofailback] [--comment <text>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--nodes` `<nodes>` | – | texto | – | não | R, O, L, S | Lista completa dos nós, como `pve1:2,pve2:1`. Ela substitui a atual. |
| `--restricted` | – | flag | – | não | R, O, L, S | As máquinas do grupo só rodam nos nós dele e param quando nenhum está online. |
| `--no-restricted` | – | flag | – | não | R, O, L, S | As máquinas podem rodar em outro nó quando nenhum do grupo está online. |
| `--nofailback` | – | flag | – | não | R, O, L, S | A máquina fica onde está quando o nó preferido volta. |
| `--no-nofailback` | – | flag | – | não | R, O, L, S | A máquina volta quando o nó preferido fica online. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, que aparece também no Proxmox. Um valor vazio tira. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox ha group set principal --nodes pve1:1,pve2:2 --dry-run
```

### `proxmox ha group remove`

Remova um grupo de nós sem uso.

```bash
setupvibe server proxmox ha group remove <group> [--connection <name>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox ha group remove principal --dry-run
```

### `proxmox disk`

Veja os discos físicos dos nós e cuide dos pools sobre eles.

```bash
setupvibe server proxmox disk <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox disk list
```

### `proxmox disk list`

Liste os discos físicos, com uso, saúde e desgaste.

```bash
setupvibe server proxmox disk list [--connection <name>] [--node <node>] [--unused]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Mostra só este nó. |
| `--unused` | – | flag | `false` | não | R, O, L, S | Mostra só os discos sem nenhum uso, que um pool novo aceita. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox disk list
```

### `proxmox disk show`

Leia um disco, com as partições e o SMART.

```bash
setupvibe server proxmox disk show <disk> [--connection <name>] [--node <node>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó do disco. Dispensável quando a conexão só tem um. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox disk show /dev/sdb --node pve1
```

### `proxmox disk init`

Grave uma tabela de partições GPT num disco sem uso.

```bash
setupvibe server proxmox disk init <disk> [--connection <name>] [--node <node>] [--expect-serial <serial>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó do disco. Dispensável quando a conexão só tem um. |
| `--expect-serial` `<serial>` | – | texto | – | não | R, O, L, S | Número de série que o disco precisa ter, como o plano mostrou. Se for outro, nada é enviado. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `600` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Não pergunta antes de executar. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox disk init /dev/sdb --node pve1 --dry-run
```

### `proxmox disk wipe`

Apague o que um uso antigo deixou num disco. Só por uma conexão local.

```bash
setupvibe server proxmox disk wipe <disk> [--connection <name>] [--node <node>] [--confirm <path>] [--expect-serial <serial>] [--timeout <seconds>] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó do disco. Dispensável quando a conexão só tem um. |
| `--confirm` `<path>` | – | texto | – | não | R, O, L, S | O caminho do disco de novo, para confirmar. Necessário para apagar, e `--yes` não o substitui. |
| `--expect-serial` `<serial>` | – | texto | – | não | R, O, L, S | Número de série que o disco precisa ter, como o plano mostrou. Se for outro, nada é enviado. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `600` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox disk wipe /dev/sdd --node pve1 --dry-run
```

### `proxmox disk pool`

Leia, crie ou remova os pools dos nós.

```bash
setupvibe server proxmox disk pool <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox disk pool list
```

### `proxmox disk pool list`

Liste os pools, com espaço, saúde, discos e armazenamentos.

```bash
setupvibe server proxmox disk pool list [--connection <name>] [--node <node>] [--kind <kind>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Mostra só este nó. |
| `--kind` `<kind>` | – | `lvm`, `lvmthin`, `zfs`, `directory` | – | não | R, O, L, S | Mostra só este tipo. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox disk pool list
```

### `proxmox disk pool show`

Leia um pool e, num ZFS, o estado de cada disco.

```bash
setupvibe server proxmox disk pool show <name> [--connection <name>] [--node <node>] [--kind <kind>] [--volume-group <group>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Mostra só este nó. |
| `--kind` `<kind>` | – | `lvm`, `lvmthin`, `zfs`, `directory` | – | não | R, O, L, S | Tipo do pool. Necessário quando dois tipos têm o mesmo nome. |
| `--volume-group` `<group>` | – | texto | – | não | R, O, L, S | Grupo de volumes de um pool LVM-thin. Necessário quando dois grupos têm um pool com este nome. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox disk pool show tank
```

### `proxmox disk pool create`

Crie um grupo LVM, um pool LVM-thin, um pool ZFS ou um diretório em discos sem uso.

```bash
setupvibe server proxmox disk pool create <name> --kind <kind> --device <path>... [--connection <name>] [--node <node>] [--expect-serial <serial>]... [--raid <level>] [--ashift <number>] [--compression <compression>] [--filesystem <filesystem>] [--no-storage] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó do disco. Dispensável quando a conexão só tem um. |
| `--kind` `<kind>` | – | `lvm`, `lvmthin`, `zfs`, `directory` | – | não | R, O, L, S | Tipo do pool. Necessário: sem ele, o comando recusa. |
| `--device` `<path>` | – | texto, repetível | – | não | R, O, L, S | Caminho de um disco inteiro sem uso, como `/dev/sdb`. Necessário. Repita para mais discos, só com `--kind zfs`. |
| `--expect-serial` `<serial>` | – | texto, repetível | – | não | R, O, L, S | Número de série que cada disco precisa ter. Repita na ordem de `--device`, uma vez por disco. |
| `--raid` `<level>` | – | `single`, `mirror`, `raid10`, `raidz`, `raidz2`, `raidz3` | `single` com um disco | não | R, O, L, S | Como o ZFS usa os discos. Necessário com dois discos ou mais. Só com `--kind zfs`. |
| `--ashift` `<number>` | – | inteiro de 9 a 16 | `12` | não | R, O, L, S | Tamanho do setor do ZFS, em potência de 2: `12` é 4 KiB. Não muda depois. Só com `--kind zfs`. |
| `--compression` `<compression>` | – | `on`, `off`, `lz4`, `zstd`, `gzip`, `lzjb`, `zle` | `on` | não | R, O, L, S | Compressão dos dados no ZFS. Só com `--kind zfs`. |
| `--filesystem` `<filesystem>` | – | `ext4`, `xfs` | `ext4` | não | R, O, L, S | Sistema de arquivos do diretório. Só com `--kind directory`. |
| `--no-storage` | – | flag | `false` | não | R, O, L, S | Cria só o pool, sem registrar um armazenamento do Proxmox sobre ele. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `600` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Não pergunta antes de executar. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox disk pool create dados --kind lvmthin --device /dev/sdb --node pve1 --dry-run
```

### `proxmox disk pool remove`

Remova um pool em que nenhuma máquina tem disco.

```bash
setupvibe server proxmox disk pool remove <name> [--connection <name>] [--node <node>] [--kind <kind>] [--volume-group <group>] [--cleanup-config] [--cleanup-disks] [--confirm-name <name>] [--timeout <seconds>] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó do disco. Dispensável quando a conexão só tem um. |
| `--kind` `<kind>` | – | `lvm`, `lvmthin`, `zfs`, `directory` | – | não | R, O, L, S | Tipo do pool. Necessário quando dois tipos têm o mesmo nome. |
| `--volume-group` `<group>` | – | texto | – | não | R, O, L, S | Grupo de volumes de um pool LVM-thin. Necessário quando dois grupos têm um pool com este nome. |
| `--cleanup-config` | – | flag | `false` | não | R, O, L, S | Tira também, deste nó, o armazenamento do Proxmox sobre o pool. |
| `--cleanup-disks` | – | flag | `false` | não | R, O, L, S | Apaga também os discos, que ficam livres para outro pool. |
| `--confirm-name` `<name>` | – | texto | – | não | R, O, L, S | O nome do pool de novo, para confirmar. Necessário para remover, e `--yes` não o substitui. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `600` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox disk pool remove dados --kind lvmthin --node pve1 --dry-run
```

### `proxmox metrics`

Veja o histórico de uso de nós, máquinas e armazenamentos.

```bash
setupvibe server proxmox metrics <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox metrics node pve1
```

### `proxmox metrics node`

Leia o histórico de uso de um nó.

```bash
setupvibe server proxmox metrics node <node> [--connection <name>] [--timeframe <period>] [--cf <kind>] [--metric <metric>] [--points <count>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--timeframe` `<period>` | – | `hour`, `day`, `week`, `month`, `year` | `day` | não | R, O, L, S | Período do histórico. |
| `--cf` `<kind>` | – | `average`, `max` | `average` | não | R, O, L, S | O que cada ponto traz: `average`, a média do intervalo dele, ou `max`, o maior valor. |
| `--metric` `<metric>` | – | `cpu`, `iowait`, `load`, `memory`, `swap`, `rootfs`, `net-in`, `net-out` | todas | não | R, O, L, S | Mostra só esta métrica. Repita para mais de uma. |
| `--points` `<count>` | – | inteiro de 1 a 500 | `70`; no texto, a largura do terminal | não | R, O, L, S | Limite de pontos de cada métrica. Quando há mais, os vizinhos são reunidos, pela média ou pelo máximo. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox metrics node pve1
```

### `proxmox metrics guest`

Leia o histórico de uso de uma VM ou de um container.

```bash
setupvibe server proxmox metrics guest <vmid> [--connection <name>] [--timeframe <period>] [--cf <kind>] [--metric <metric>] [--points <count>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--timeframe` `<period>` | – | `hour`, `day`, `week`, `month`, `year` | `day` | não | R, O, L, S | Período do histórico. |
| `--cf` `<kind>` | – | `average`, `max` | `average` | não | R, O, L, S | O que cada ponto traz: `average`, a média do intervalo dele, ou `max`, o maior valor. |
| `--metric` `<metric>` | – | `cpu`, `memory`, `rootfs`, `net-in`, `net-out`, `disk-read`, `disk-write` | todas | não | R, O, L, S | Mostra só esta métrica. Repita para mais de uma. |
| `--points` `<count>` | – | inteiro de 1 a 500 | `70`; no texto, a largura do terminal | não | R, O, L, S | Limite de pontos de cada métrica. Quando há mais, os vizinhos são reunidos, pela média ou pelo máximo. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox metrics guest 100 --timeframe hour
```

### `proxmox metrics storage`

Leia o histórico de espaço de um armazenamento.

```bash
setupvibe server proxmox metrics storage <storage> [--connection <name>] [--node <node>] [--timeframe <period>] [--cf <kind>] [--metric <metric>] [--points <count>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó de onde ler. Necessário quando cada nó tem o seu armazenamento com este nome. |
| `--timeframe` `<period>` | – | `hour`, `day`, `week`, `month`, `year` | `day` | não | R, O, L, S | Período do histórico. |
| `--cf` `<kind>` | – | `average`, `max` | `average` | não | R, O, L, S | O que cada ponto traz: `average`, a média do intervalo dele, ou `max`, o maior valor. |
| `--metric` `<metric>` | – | `usage` | todas | não | R, O, L, S | Mostra só esta métrica. Repita para mais de uma. |
| `--points` `<count>` | – | inteiro de 1 a 500 | `70`; no texto, a largura do terminal | não | R, O, L, S | Limite de pontos de cada métrica. Quando há mais, os vizinhos são reunidos, pela média ou pelo máximo. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox metrics storage backups --timeframe month
```

### `proxmox metrics top`

Ache as máquinas que mais usaram processador, memória, rede ou disco.

```bash
setupvibe server proxmox metrics top [--connection <name>] [--metric <metric>] [--by <order>] [--node <node>] [--limit <count>] [--timeframe <period>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--metric` `<metric>` | – | `cpu`, `memory`, `network`, `disk-io` | `cpu` | não | R, O, L, S | O que comparar. `network` soma entrada e saída, e `disk-io`, leitura e escrita. |
| `--by` `<order>` | – | `average`, `max` | `average` | não | R, O, L, S | Ordena pela média do período ou pelo maior ponto dele. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Mostra só as máquinas deste nó. |
| `--limit` `<count>` | – | inteiro de 1 a 50 | `10` | não | R, O, L, S | Quantas máquinas mostrar. |
| `--timeframe` `<period>` | – | `hour`, `day`, `week`, `month`, `year` | `day` | não | R, O, L, S | Período do histórico. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox metrics top
```

### `proxmox metrics forecast`

Estime quando cada armazenamento enche.

```bash
setupvibe server proxmox metrics forecast [--connection <name>] [--storage <storage>] [--node <node>] [--threshold <percent>] [--timeframe <period>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--storage` `<storage>` | – | texto | – | não | R, O, L, S | Mostra só este armazenamento. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Mostra só os armazenamentos deste nó. |
| `--threshold` `<percent>` | – | inteiro de 1 a 100 | `100` | não | R, O, L, S | Porcentagem do tamanho que conta como cheio. |
| `--timeframe` `<period>` | – | `hour`, `day`, `week`, `month`, `year` | `month` | não | R, O, L, S | Período do histórico. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox metrics forecast
```

### `proxmox node guests`

Reúne as ações sobre todas as máquinas de um nó: `start`, `stop` e `migrate`.

```bash
setupvibe server proxmox node guests <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox node guests start pve1 --dry-run
```

### `proxmox node guests start`

Ligue as máquinas de um nó (por padrão só as com início automático; use `--force` para todas).

```bash
setupvibe server proxmox node guests start <node> [--connection <name>] [--force] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `node` | – | texto | – | sim | R, O, L, S | Nome do nó. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--force` | – | flag | `false` | não | R, O, L, S | Liga também máquinas sem início automático. |
| `--timeout` `<seconds>` | – | inteiro positivo | `600` | não | R, O, L, S | Segundos de espera pela tarefa. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Executa sem pedir confirmação. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar escrita. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox node guests start pve1 --dry-run
```

### `proxmox node guests stop`

Desligue todas as máquinas de um nó, com o nome do nó digitado.

```bash
setupvibe server proxmox node guests stop <node> [--connection <name>] [--force] [--timeout <seconds>] [--confirm-name <node>] [--dry-run]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `node` | – | texto | – | sim | R, O, L, S | Nome do nó. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--force` | – | flag | `false` | não | R, O, L, S | Força a parada das máquinas que não desligarem no prazo. |
| `--timeout` `<seconds>` | – | inteiro positivo | `600` | não | R, O, L, S | Segundos de espera pela tarefa. |
| `--confirm-name` `<node>` | – | texto | – | não (obrigatório sem `--dry-run`) | R, O, L, S | Nome exato do nó para confirmar. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar escrita. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox node guests stop pve2 --dry-run
```

### `proxmox node guests migrate`

Migre todas as máquinas de um nó para outro, com o nome do nó digitado.

```bash
setupvibe server proxmox node guests migrate <node> --target <node> [--connection <name>] [--max-workers <count>] [--with-local-disks] [--timeout <seconds>] [--confirm-name <node>] [--dry-run]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `node` | – | texto | – | sim | R, O, L, S | Nome do nó de origem. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--target` `<node>` | – | texto | – | sim | R, O, L, S | Nome do nó de destino. |
| `--max-workers` `<count>` | – | inteiro de 1 a 8 | – | não | R, O, L, S | Máximo de migrações simultâneas. |
| `--with-local-disks` | – | flag | `false` | não | R, O, L, S | Permite migrar máquinas com discos locais. |
| `--timeout` `<seconds>` | – | inteiro positivo | `600` | não | R, O, L, S | Segundos de espera pela tarefa. |
| `--confirm-name` `<node>` | – | texto | – | não (obrigatório sem `--dry-run`) | R, O, L, S | Nome exato do nó de origem para confirmar. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar escrita. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox node guests migrate pve1 --target pve2 --dry-run
```

### `proxmox pool`

Reúne o gerenciamento de pools de recursos: `list`, `show`, `create`, `set`, `add`, `drop` e `remove`.

```bash
setupvibe server proxmox pool <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox pool list
```

### `proxmox pool list`

Liste os pools de recursos com comentário e contagens de membros.

```bash
setupvibe server proxmox pool list [--connection <name>] [--json]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox pool list
```

### `proxmox pool show`

Mostre membros e uso somado de CPU, memória e disco de um pool.

```bash
setupvibe server proxmox pool show <pool> [--connection <name>] [--json]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `pool` | – | texto | – | sim | R, O, L, S | Nome do pool. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox pool show producao
```

### `proxmox pool create`

Crie um pool de recursos no Proxmox.

```bash
setupvibe server proxmox pool create <pool> [--connection <name>] [--comment <text>] [--yes] [--dry-run]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `pool` | – | texto | – | sim | R, O, L, S | Nome do novo pool. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário do pool. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Executa sem pedir confirmação. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar escrita. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox pool create producao --comment "Clientes" --dry-run
```

### `proxmox pool set`

Edite o comentário de um pool de recursos.

```bash
setupvibe server proxmox pool set <pool> --comment <text> [--connection <name>] [--yes] [--dry-run]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `pool` | – | texto | – | sim | R, O, L, S | Nome do pool. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--comment` `<text>` | – | texto | – | sim | R, O, L, S | Novo comentário do pool. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Executa sem pedir confirmação. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar escrita. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox pool set producao --comment "Clientes ativos" --dry-run
```

### `proxmox pool add`

Adicione VMs, containers ou armazenamentos a um pool.

```bash
setupvibe server proxmox pool add <pool> [--connection <name>] [--vmid <vmid>] [--storage <storage>] [--move] [--yes] [--dry-run]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `pool` | – | texto | – | sim | R, O, L, S | Nome do pool de destino. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--vmid` `<vmid>` | – | inteiro de 100 para cima (repetível) | – | não | R, O, L, S | VMID a adicionar. |
| `--storage` `<storage>` | – | texto (repetível) | – | não | R, O, L, S | Armazenamento a adicionar. |
| `--move` | – | flag | `false` | não | R, O, L, S | Move guests que já estão em outro pool. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Executa sem pedir confirmação. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar escrita. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox pool add producao --vmid 100 --dry-run
```

### `proxmox pool drop`

Tire VMs, containers ou armazenamentos de um pool.

```bash
setupvibe server proxmox pool drop <pool> [--connection <name>] [--vmid <vmid>] [--storage <storage>] [--yes] [--dry-run]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `pool` | – | texto | – | sim | R, O, L, S | Nome do pool. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--vmid` `<vmid>` | – | inteiro de 100 para cima (repetível) | – | não | R, O, L, S | VMID a tirar. |
| `--storage` `<storage>` | – | texto (repetível) | – | não | R, O, L, S | Armazenamento a tirar. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Executa sem pedir confirmação. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar escrita. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox pool drop producao --vmid 100 --dry-run
```

### `proxmox pool remove`

Remova um pool vazio, com o nome digitado.

```bash
setupvibe server proxmox pool remove <pool> [--connection <name>] [--confirm-name <pool>] [--dry-run]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `pool` | – | texto | – | sim | R, O, L, S | Nome do pool vazio. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--confirm-name` `<pool>` | – | texto | – | não (obrigatório sem `--dry-run`) | R, O, L, S | Nome exato do pool para confirmar. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar escrita. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox pool remove vazio --dry-run
```

### `proxmox tag`

Reúne leitura e edição de etiquetas de máquinas: `list`, `show`, `add` e `remove`.

```bash
setupvibe server proxmox tag <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox tag list
```

### `proxmox tag list`

Liste etiquetas em uso, cores e regras do datacenter.

```bash
setupvibe server proxmox tag list [--connection <name>] [--json]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox tag list
```

### `proxmox tag show`

Liste as máquinas que carregam uma etiqueta.

```bash
setupvibe server proxmox tag show <tag> [--connection <name>] [--json]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `tag` | – | texto | – | sim | R, O, L, S | Nome da etiqueta. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox tag show web
```

### `proxmox tag add`

Adicione uma etiqueta às máquinas de uma seleção.

```bash
setupvibe server proxmox tag add <tag> [--connection <name>] [--tag <tag>] [--pool <pool>] [--node <node>] [--type vm|lxc] [--vmid <vmid>] [--yes] [--dry-run]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `tag` | – | texto | – | sim | R, O, L, S | Etiqueta a adicionar. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--tag` `<tag>` | – | texto (repetível) | – | não | R, O, L, S | Seleciona máquinas com esta etiqueta; repita para exigir todas. |
| `--pool` `<pool>` | – | texto | – | não | R, O, L, S | Seleciona máquinas deste pool. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Seleciona máquinas deste nó. |
| `--type` `<type>` | – | `vm`, `lxc` | – | não | R, O, L, S | Só VMs ou só containers. |
| `--vmid` `<vmid>` | – | inteiro de 100 para cima (repetível) | – | não | R, O, L, S | Seleciona esta máquina; VMID inexistente é recusado. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Executa sem pedir confirmação. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar escrita. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox tag add web --vmid 100 --dry-run
```

### `proxmox tag remove`

Remova uma etiqueta das máquinas de uma seleção.

```bash
setupvibe server proxmox tag remove <tag> [--connection <name>] [--tag <tag>] [--pool <pool>] [--node <node>] [--type vm|lxc] [--vmid <vmid>] [--yes] [--dry-run]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `tag` | – | texto | – | sim | R, O, L, S | Etiqueta a remover. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--tag` `<tag>` | – | texto (repetível) | – | não | R, O, L, S | Seleciona máquinas com esta etiqueta; repita para exigir todas. |
| `--pool` `<pool>` | – | texto | – | não | R, O, L, S | Seleciona máquinas deste pool. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Seleciona máquinas deste nó. |
| `--type` `<type>` | – | `vm`, `lxc` | – | não | R, O, L, S | Só VMs ou só containers. |
| `--vmid` `<vmid>` | – | inteiro de 100 para cima (repetível) | – | não | R, O, L, S | Seleciona esta máquina; VMID inexistente é recusado. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Executa sem pedir confirmação. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar escrita. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox tag remove web --vmid 100 --dry-run
```

### `proxmox bulk`

Reúne o planejamento e as ações de energia em grupo: `plan`, `start`, `shutdown`, `stop`, `reboot` e `suspend`.

```bash
setupvibe server proxmox bulk <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox bulk plan start --tag web
```

### `proxmox bulk plan`

Simule uma ação em grupo e veja alvos e máquinas excluídas sem alterar nada.

```bash
setupvibe server proxmox bulk plan <action> [--connection <name>] [--tag <tag>] [--pool <pool>] [--node <node>] [--type vm|lxc] [--vmid <vmid>] [--parallel <count>] [--json]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `action` | – | `start`, `shutdown`, `stop`, `reboot`, `suspend` | – | sim | R, O, L, S | Ação a simular. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--tag` `<tag>` | – | texto (repetível) | – | não | R, O, L, S | Seleciona máquinas com esta etiqueta; repita para exigir todas. |
| `--pool` `<pool>` | – | texto | – | não | R, O, L, S | Seleciona máquinas deste pool. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Seleciona máquinas deste nó. |
| `--type` `<type>` | – | `vm`, `lxc` | – | não | R, O, L, S | Só VMs ou só containers. |
| `--vmid` `<vmid>` | – | inteiro de 100 para cima (repetível) | – | não | R, O, L, S | Seleciona esta máquina; VMID inexistente é recusado. |
| `--parallel` `<count>` | – | inteiro de 1 a 8 | `2` | não | R, O, L, S | Limite de simultâneos. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe server proxmox bulk plan start --tag web
```

### `proxmox bulk start`

Execute `start` em grupo sobre uma seleção de máquinas.

```bash
setupvibe server proxmox bulk start [--connection <name>] [--tag <tag>] [--pool <pool>] [--node <node>] [--type vm|lxc] [--vmid <vmid>] [--parallel <count>] [--stop-on-error] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--tag` `<tag>` | – | texto (repetível) | – | não | R, O, L, S | Seleciona máquinas com esta etiqueta; repita para exigir todas. |
| `--pool` `<pool>` | – | texto | – | não | R, O, L, S | Seleciona máquinas deste pool. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Seleciona máquinas deste nó. |
| `--type` `<type>` | – | `vm`, `lxc` | – | não | R, O, L, S | Só VMs ou só containers. |
| `--vmid` `<vmid>` | – | inteiro de 100 para cima (repetível) | – | não | R, O, L, S | Seleciona esta máquina; VMID inexistente é recusado. |
| `--parallel` `<count>` | – | inteiro de 1 a 8 | `2` | não | R, O, L, S | Máximo de tarefas simultâneas. |
| `--stop-on-error` | – | flag | `false` | não | R, O, L, S | Para novas máquinas após a primeira falha. |
| `--timeout` `<seconds>` | – | inteiro positivo | `180` | não | R, O, L, S | Segundos de espera por tarefa. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Executa sem pedir confirmação. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar escrita. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox bulk start --tag web --dry-run
```

### `proxmox bulk shutdown`

Execute `shutdown` em grupo sobre uma seleção de máquinas.

```bash
setupvibe server proxmox bulk shutdown [--connection <name>] [--tag <tag>] [--pool <pool>] [--node <node>] [--type vm|lxc] [--vmid <vmid>] [--parallel <count>] [--stop-on-error] [--timeout <seconds>] [--confirm-count <count>] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--tag` `<tag>` | – | texto (repetível) | – | não | R, O, L, S | Seleciona máquinas com esta etiqueta; repita para exigir todas. |
| `--pool` `<pool>` | – | texto | – | não | R, O, L, S | Seleciona máquinas deste pool. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Seleciona máquinas deste nó. |
| `--type` `<type>` | – | `vm`, `lxc` | – | não | R, O, L, S | Só VMs ou só containers. |
| `--vmid` `<vmid>` | – | inteiro de 100 para cima (repetível) | – | não | R, O, L, S | Seleciona esta máquina; VMID inexistente é recusado. |
| `--parallel` `<count>` | – | inteiro de 1 a 8 | `2` | não | R, O, L, S | Máximo de tarefas simultâneas. |
| `--stop-on-error` | – | flag | `false` | não | R, O, L, S | Para novas máquinas após a primeira falha. |
| `--timeout` `<seconds>` | – | inteiro positivo | `180` | não | R, O, L, S | Segundos de espera por tarefa. |
| `--confirm-count` `<count>` | – | inteiro positivo | – | não (obrigatório sem `--dry-run`) | R, O, L, S | Quantidade exata de alvos do plano. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar escrita. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox bulk shutdown --tag web --dry-run
```

### `proxmox bulk stop`

Execute `stop` em grupo sobre uma seleção de máquinas.

```bash
setupvibe server proxmox bulk stop [--connection <name>] [--tag <tag>] [--pool <pool>] [--node <node>] [--type vm|lxc] [--vmid <vmid>] [--parallel <count>] [--stop-on-error] [--timeout <seconds>] [--confirm-count <count>] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--tag` `<tag>` | – | texto (repetível) | – | não | R, O, L, S | Seleciona máquinas com esta etiqueta; repita para exigir todas. |
| `--pool` `<pool>` | – | texto | – | não | R, O, L, S | Seleciona máquinas deste pool. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Seleciona máquinas deste nó. |
| `--type` `<type>` | – | `vm`, `lxc` | – | não | R, O, L, S | Só VMs ou só containers. |
| `--vmid` `<vmid>` | – | inteiro de 100 para cima (repetível) | – | não | R, O, L, S | Seleciona esta máquina; VMID inexistente é recusado. |
| `--parallel` `<count>` | – | inteiro de 1 a 8 | `2` | não | R, O, L, S | Máximo de tarefas simultâneas. |
| `--stop-on-error` | – | flag | `false` | não | R, O, L, S | Para novas máquinas após a primeira falha. |
| `--timeout` `<seconds>` | – | inteiro positivo | `180` | não | R, O, L, S | Segundos de espera por tarefa. |
| `--confirm-count` `<count>` | – | inteiro positivo | – | não (obrigatório sem `--dry-run`) | R, O, L, S | Quantidade exata de alvos do plano. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar escrita. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox bulk stop --tag web --dry-run
```

### `proxmox bulk reboot`

Execute `reboot` em grupo sobre uma seleção de máquinas.

```bash
setupvibe server proxmox bulk reboot [--connection <name>] [--tag <tag>] [--pool <pool>] [--node <node>] [--type vm|lxc] [--vmid <vmid>] [--parallel <count>] [--stop-on-error] [--timeout <seconds>] [--confirm-count <count>] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--tag` `<tag>` | – | texto (repetível) | – | não | R, O, L, S | Seleciona máquinas com esta etiqueta; repita para exigir todas. |
| `--pool` `<pool>` | – | texto | – | não | R, O, L, S | Seleciona máquinas deste pool. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Seleciona máquinas deste nó. |
| `--type` `<type>` | – | `vm`, `lxc` | – | não | R, O, L, S | Só VMs ou só containers. |
| `--vmid` `<vmid>` | – | inteiro de 100 para cima (repetível) | – | não | R, O, L, S | Seleciona esta máquina; VMID inexistente é recusado. |
| `--parallel` `<count>` | – | inteiro de 1 a 8 | `2` | não | R, O, L, S | Máximo de tarefas simultâneas. |
| `--stop-on-error` | – | flag | `false` | não | R, O, L, S | Para novas máquinas após a primeira falha. |
| `--timeout` `<seconds>` | – | inteiro positivo | `180` | não | R, O, L, S | Segundos de espera por tarefa. |
| `--confirm-count` `<count>` | – | inteiro positivo | – | não (obrigatório sem `--dry-run`) | R, O, L, S | Quantidade exata de alvos do plano. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar escrita. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox bulk reboot --tag web --dry-run
```

### `proxmox bulk suspend`

Execute `suspend` em grupo sobre uma seleção de máquinas.

```bash
setupvibe server proxmox bulk suspend [--connection <name>] [--tag <tag>] [--pool <pool>] [--node <node>] [--type vm|lxc] [--vmid <vmid>] [--parallel <count>] [--stop-on-error] [--timeout <seconds>] [--confirm-count <count>] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--tag` `<tag>` | – | texto (repetível) | – | não | R, O, L, S | Seleciona máquinas com esta etiqueta; repita para exigir todas. |
| `--pool` `<pool>` | – | texto | – | não | R, O, L, S | Seleciona máquinas deste pool. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Seleciona máquinas deste nó. |
| `--type` `<type>` | – | `vm`, `lxc` | – | não | R, O, L, S | Só VMs ou só containers. |
| `--vmid` `<vmid>` | – | inteiro de 100 para cima (repetível) | – | não | R, O, L, S | Seleciona esta máquina; VMID inexistente é recusado. |
| `--parallel` `<count>` | – | inteiro de 1 a 8 | `2` | não | R, O, L, S | Máximo de tarefas simultâneas. |
| `--stop-on-error` | – | flag | `false` | não | R, O, L, S | Para novas máquinas após a primeira falha. |
| `--timeout` `<seconds>` | – | inteiro positivo | `180` | não | R, O, L, S | Segundos de espera por tarefa. |
| `--confirm-count` `<count>` | – | inteiro positivo | – | não (obrigatório sem `--dry-run`) | R, O, L, S | Quantidade exata de alvos do plano. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar escrita. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe server proxmox bulk suspend --tag web --dry-run
```

### `ansible`

Cuida de projetos Ansible: máquinas, variáveis, segredos cifrados, chaves, playbooks, roles e coleções, conferência, modelos prontos, teste de conexão e diagnóstico.

```bash
setupvibe linux ansible <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible --help
```

### `ansible project`

Registra, cria, lista, mostra e remove projetos Ansible.

```bash
setupvibe linux ansible project <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible project --help
```

### `ansible project add`

Registra a pasta de um projeto que já existe. Nenhum arquivo dela muda.

```bash
setupvibe linux ansible project add <folder> [--name <name>] [--dry-run] [--yes]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `folder` | – | pasta | – | sim | R, M, WS, O, L, S | Pasta do projeto. Precisa ter um `ansible.cfg`, um inventário, um playbook ou uma role. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--name` `<name>` | – | texto | – | não | R, M, WS, O, L, S | Nome do projeto: até 32 letras minúsculas, números e hifens. Sem ela, vale o nome da pasta. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Aceita por igualdade com os outros comandos. O cadastro não pede confirmação. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible project add ~/infra --dry-run
```

### `ansible project init`

Cria um projeto novo, com um inventário por ambiente, e o registra.

```bash
setupvibe linux ansible project init <folder> [--env <name>] [--name <name>] [--dry-run] [--yes]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `folder` | – | pasta | – | sim | R, M, WS, O, L, S | Pasta a criar, ou uma que já existe sem estes arquivos. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--env` `<name>` | `-e` | texto | `production` | não | R, M, WS, O, L, S | Ambiente a criar. Repita para criar mais de um. O primeiro vira o inventário padrão do `ansible.cfg`. |
| `--name` `<name>` | – | texto | – | não | R, M, WS, O, L, S | Nome do projeto: até 32 letras minúsculas, números e hifens. Sem ela, vale o nome da pasta. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux ansible project init ~/infra --dry-run
```

### `ansible project list`

Lista os projetos registrados, com a pasta e os ambientes.

```bash
setupvibe linux ansible project list
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `3`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible project list
```

### `ansible project show`

Mostra o que um projeto tem: configuração, ambientes, playbooks, roles e coleções pedidas.

```bash
setupvibe linux ansible project show <name>
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, M, WS, O, L, S | Nome do projeto, como em `ansible project list`. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible project show infra
```

### `ansible project remove`

Tira um projeto da lista. A pasta e as chaves ficam.

```bash
setupvibe linux ansible project remove <name> [--dry-run] [--yes]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, M, WS, O, L, S | Nome do projeto, como em `ansible project list`. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux ansible project remove infra --dry-run
```

### `ansible inventory`

Lê o inventário de um ambiente.

```bash
setupvibe linux ansible inventory <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible inventory --help
```

### `ansible inventory show`

Mostra as máquinas, a árvore de grupos e os nomes dos segredos de um ambiente.

```bash
setupvibe linux ansible inventory show [project] [--project <name>] [--env <name>]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | texto | – | não | R, M, WS, O, L, S | Nome do projeto. Dispensável quando só há um registrado. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible inventory show
```

### `ansible host`

Mostra, acrescenta, muda e remove máquinas de um ambiente.

```bash
setupvibe linux ansible host <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible host --help
```

### `ansible host show`

Mostra o endereço, os grupos e as variáveis em uso de uma máquina, cada uma com o arquivo de onde vem.

```bash
setupvibe linux ansible host show <machine> [--project <name>] [--env <name>]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `machine` | – | texto | – | sim | R, M, WS, O, L, S | Nome da máquina no inventário, como `web-01`. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible host show web-01
```

### `ansible host add`

Acrescenta uma máquina ao arquivo de inventário.

```bash
setupvibe linux ansible host add <machine> [--address <address>] [--user <user>] [--port <port>] [--group <group>] [--project <name>] [--env <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `machine` | – | texto | – | sim | R, M, WS, O, L, S | Nome da máquina no inventário, como `web-01`. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--address` `<address>` | – | IP ou nome de host | – | não | R, M, WS, O, L, S | Endereço da máquina. Sem ele, o Ansible usa o nome dela. |
| `--user` `<user>` | – | texto | – | não | R, M, WS, O, L, S | Conta que entra na máquina por SSH. |
| `--port` `<port>` | – | inteiro de 1 a 65535 | – | não | R, M, WS, O, L, S | Porta do SSH. Sem ela, vale a configuração do SSH, em geral a 22. |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo que já existe e recebe a máquina. Repita para usar mais de um. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux ansible host add web-01 --address 10.0.0.11 --user deploy --group web --dry-run
```

### `ansible host set`

Muda o endereço, a conta, a porta ou os grupos de uma máquina.

```bash
setupvibe linux ansible host set <machine> [--address <address>] [--user <user>] [--port <port>] [--group <group>] [--remove-group <group>] [--project <name>] [--env <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `machine` | – | texto | – | sim | R, M, WS, O, L, S | Nome da máquina no inventário, como `web-01`. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--address` `<address>` | – | IP ou nome de host | – | não | R, M, WS, O, L, S | Endereço da máquina. Sem ele, o Ansible usa o nome dela. |
| `--user` `<user>` | – | texto | – | não | R, M, WS, O, L, S | Conta que entra na máquina por SSH. |
| `--port` `<port>` | – | inteiro de 1 a 65535 | – | não | R, M, WS, O, L, S | Porta do SSH. Sem ela, vale a configuração do SSH, em geral a 22. |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo que também passa a ter a máquina. Repita para usar mais de um. |
| `--remove-group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo de onde a máquina sai. Repita para usar mais de um. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux ansible host set web-01 --address 10.0.0.15 --dry-run
```

### `ansible host remove`

Tira uma máquina de todos os grupos do inventário.

```bash
setupvibe linux ansible host remove <machine> [--project <name>] [--env <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `machine` | – | texto | – | sim | R, M, WS, O, L, S | Nome da máquina no inventário, como `web-01`. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux ansible host remove web-02 --dry-run
```

### `ansible group`

Cria e remove grupos de um ambiente.

```bash
setupvibe linux ansible group <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible group --help
```

### `ansible group add`

Cria um grupo vazio no arquivo de inventário.

```bash
setupvibe linux ansible group add <group> [--parent <group>] [--project <name>] [--env <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | texto | – | sim | R, M, WS, O, L, S | Nome do grupo: letras, números e sublinhado, começando por uma letra. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--parent` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo que já existe e passa a conter o novo. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux ansible group add web --dry-run
```

### `ansible group remove`

Remove um grupo que está sem máquinas e sem outros grupos.

```bash
setupvibe linux ansible group remove <group> [--project <name>] [--env <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | texto | – | sim | R, M, WS, O, L, S | Nome do grupo: letras, números e sublinhado, começando por uma letra. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux ansible group remove web --dry-run
```

### `ansible var`

Define e remove variáveis abertas de um ambiente, de um grupo ou de uma máquina.

```bash
setupvibe linux ansible var <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible var --help
```

### `ansible var set`

Define uma variável aberta, no arquivo onde ela já está ou em `group_vars` e `host_vars`.

```bash
setupvibe linux ansible var set <name> [value] [--value <value>] [--value-stdin] [--group <group>] [--host <machine>] [--project <name>] [--env <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, M, WS, O, L, S | Nome da variável: letras, números e sublinhado. |
| `value` | – | texto | – | não | R, M, WS, O, L, S | Valor. Se começa com hífen, vai depois de `--`, com as options antes. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--value` `<value>` | – | texto | – | não | R, M, WS, O, L, S | O valor, no lugar do argumento. Escreva `--value=<valor>` quando ele começa com hífen. |
| `--value-stdin` | – | flag | `false` | não | R, M, WS, O, L, S | Lê o valor da entrada padrão. Uma linha só perde a quebra do fim. |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo dono da variável. Sem `--group` e sem `--host`, ela vale para todas as máquinas do ambiente. |
| `--host` `<machine>` | – | texto | – | não | R, M, WS, O, L, S | Máquina dona da variável. Não combina com `--group`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux ansible var set http_port 8080 --group web --dry-run
```

### `ansible var remove`

Remove uma variável aberta de um ambiente, de um grupo ou de uma máquina.

```bash
setupvibe linux ansible var remove <name> [--group <group>] [--host <machine>] [--project <name>] [--env <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, M, WS, O, L, S | Nome da variável. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo dono da variável. Sem `--group` e sem `--host`, ela vale para todas as máquinas do ambiente. |
| `--host` `<machine>` | – | texto | – | não | R, M, WS, O, L, S | Máquina dona da variável. Não combina com `--group`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux ansible var remove http_port --group web --dry-run
```

### `ansible secret`

Cria, muda, lista, remove, procura e cifra os segredos de um ambiente.

```bash
setupvibe linux ansible secret <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible secret --help
```

### `ansible secret list`

Lista os segredos de um ambiente, sem os valores.

```bash
setupvibe linux ansible secret list [--group <group>] [--host <machine>] [--project <name>] [--env <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo dono do segredo. Sem `--group` e sem `--host`, ele vale para todas as máquinas do ambiente. |
| `--host` `<machine>` | – | texto | – | não | R, M, WS, O, L, S | Máquina dona do segredo. Não combina com `--group`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible secret list
```

### `ansible secret show`

Mostra o valor aberto de um segredo, só num terminal e com `--reveal`.

```bash
setupvibe linux ansible secret show [name] [--reveal] [--as <use>] [--group <group>] [--host <machine>] [--project <name>] [--env <name>]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | não | R, M, WS, O, L, S | Nome do segredo, como `db_password`. Dispensável com `--as`. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--reveal` | – | flag | `false` | sim | R, M, WS, O, L, S | Confirma que o valor pode aparecer na tela. |
| `--as` `<use>` | – | `become`, `ssh` | – | não | R, M, WS, O, L, S | Usa no lugar do nome: `become` é a senha do sudo, e `ssh`, a do login. |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo dono do segredo. Sem `--group` e sem `--host`, ele vale para todas as máquinas do ambiente. |
| `--host` `<machine>` | – | texto | – | não | R, M, WS, O, L, S | Máquina dona do segredo. Não combina com `--group`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible secret show db_password --reveal
```

### `ansible secret set`

Cria um segredo ou troca o valor dele, cifrado com a chave do ambiente.

```bash
setupvibe linux ansible secret set [name] [value] [--value-stdin] [--as <use>] [--group <group>] [--host <machine>] [--project <name>] [--env <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | não | R, M, WS, O, L, S | Nome do segredo, como `db_password`. Dispensável com `--as`. |
| `value` | – | texto | – | não | R, M, WS, O, L, S | Sempre recusado, porque outros programas veriam a senha. Existe para explicar o caminho certo. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--value-stdin` | – | flag | `false` | não | R, M, WS, O, L, S | Lê o valor da entrada padrão. Uma linha só perde a quebra do fim, e um texto de várias mantém todas. |
| `--as` `<use>` | – | `become`, `ssh` | – | não | R, M, WS, O, L, S | Usa no lugar do nome: `become` é a senha do sudo, e `ssh`, a do login. |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo dono do segredo. Sem `--group` e sem `--host`, ele vale para todas as máquinas do ambiente. |
| `--host` `<machine>` | – | texto | – | não | R, M, WS, O, L, S | Máquina dona do segredo. Não combina com `--group`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux ansible secret set db_password
```

### `ansible secret generate`

Cria um segredo com um valor aleatório, gravado sem aparecer.

```bash
setupvibe linux ansible secret generate [name] [--length <number>] [--replace] [--as <use>] [--group <group>] [--host <machine>] [--project <name>] [--env <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | não | R, M, WS, O, L, S | Nome do segredo, como `db_password`. Dispensável com `--as`. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--length` `<number>` | – | inteiro de 12 a 512 | `32` | não | R, M, WS, O, L, S | Quantas letras e números. |
| `--replace` | – | flag | `false` | não | R, M, WS, O, L, S | Troca o valor de um segredo que já existe. |
| `--as` `<use>` | – | `become`, `ssh` | – | não | R, M, WS, O, L, S | Usa no lugar do nome: `become` é a senha do sudo, e `ssh`, a do login. |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo dono do segredo. Sem `--group` e sem `--host`, ele vale para todas as máquinas do ambiente. |
| `--host` `<machine>` | – | texto | – | não | R, M, WS, O, L, S | Máquina dona do segredo. Não combina com `--group`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux ansible secret generate db_password --dry-run
```

### `ansible secret remove`

Remove um segredo e a variável que o cita.

```bash
setupvibe linux ansible secret remove [name] [--allow-in-use] [--as <use>] [--group <group>] [--host <machine>] [--project <name>] [--env <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | não | R, M, WS, O, L, S | Nome do segredo, como `db_password`. Dispensável com `--as`. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--allow-in-use` | – | flag | `false` | não | R, M, WS, O, L, S | Remove mesmo com lugares que ainda o usam. Eles deixam de funcionar. |
| `--as` `<use>` | – | `become`, `ssh` | – | não | R, M, WS, O, L, S | Usa no lugar do nome: `become` é a senha do sudo, e `ssh`, a do login. |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo dono do segredo. Sem `--group` e sem `--host`, ele vale para todas as máquinas do ambiente. |
| `--host` `<machine>` | – | texto | – | não | R, M, WS, O, L, S | Máquina dona do segredo. Não combina com `--group`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux ansible secret remove db_password --dry-run
```

### `ansible secret scan`

Procura senhas, tokens e chaves privadas em texto aberto nos arquivos de um projeto.

```bash
setupvibe linux ansible secret scan [project] [--project <name>]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | texto | – | não | R, M, WS, O, L, S | Nome do projeto. Dispensável quando só há um registrado. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible secret scan
```

### `ansible secret protect`

Leva um valor aberto para o arquivo cifrado do ambiente e deixa a citação no lugar.

```bash
setupvibe linux ansible secret protect <name> --file <path> [--line <number>] [--to <name>] [--group <group>] [--host <machine>] [--project <name>] [--env <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, M, WS, O, L, S | Nome da variável no arquivo, como `ansible secret scan` mostra. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--file` `<path>` | – | caminho | – | sim | R, M, WS, O, L, S | Arquivo com o valor aberto, a partir da pasta do projeto ou do ambiente. |
| `--line` `<number>` | – | número da linha | – | não | R, M, WS, O, L, S | Linha do nome, quando ele aparece mais de uma vez no arquivo. |
| `--to` `<name>` | – | texto | – | não | R, M, WS, O, L, S | Nome do segredo. Sem ela, vale o da variável. |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo que recebe o segredo, quando o arquivo não é de um grupo nem de uma máquina, como o de uma role. |
| `--host` `<machine>` | – | texto | – | não | R, M, WS, O, L, S | Máquina que recebe o segredo, no mesmo caso. Não combina com `--group`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux ansible secret protect smtp_password --file inventory/production/group_vars/web/vars.yml --dry-run
```

### `ansible playbook`

Lista, inspeciona, confere a sintaxe, simula, executa, repete e cancela playbooks Ansible do projeto.

```bash
setupvibe linux ansible playbook <subcomando> [options]
```

Subcomandos: `list`, `show`, `syntax`, `simulate`, `run`, `retry` e `cancel`.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible playbook --help
```

### `ansible playbook list`

Lista os playbooks do projeto com plays e alvos, lendo apenas os arquivos YAML.

```bash
setupvibe linux ansible playbook list [project] [--project <name>]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | texto | – | não | R, M, WS, O, L, S | Nome do projeto. Dispensável quando só há um registrado. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible playbook list --project infra
```

### `ansible playbook show`

Mostra as máquinas alcançadas, as tarefas em ordem e as tags de um playbook sem conectar.

```bash
setupvibe linux ansible playbook show <file> [--project <name>] [--env <name>]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | caminho | – | sim | R, M, WS, O, L, S | Caminho do playbook dentro do projeto. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e`, `--environment` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible playbook show playbooks/site.yml --project infra --environment production
```

### `ansible playbook syntax`

Confere a sintaxe de um playbook sem conectar em nenhuma máquina.

```bash
setupvibe linux ansible playbook syntax <file> [--project <name>] [--env <name>]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | caminho | – | sim | R, M, WS, O, L, S | Caminho do playbook dentro do projeto. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e`, `--environment` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible playbook syntax playbooks/site.yml --project infra
```

### `ansible playbook simulate`

Simula um playbook em modo `--check --diff` e mostra por máquina o que mudaria.

```bash
setupvibe linux ansible playbook simulate <file> [--project <name>] [--env <name>] [--limit <pattern>] [--tag <tag>] [--skip-tag <tag>] [--var <name=value>] [--start-at <task>] [--timeout <seconds>] [--dry-run] [--yes]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | caminho | – | sim | R, M, WS, O, L, S | Caminho do playbook dentro do projeto. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e`, `--environment` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--limit` `<pattern>` | `-l` | máquinas ou grupos | – | não | R, M, WS, O, L, S | Alcança só estas máquinas ou grupos. |
| `--tag` `<tag>` | `-t` | texto | – | não | R, M, WS, O, L, S | Executa só tarefas com esta tag; repita para mais de uma. |
| `--skip-tag` `<tag>` | – | texto | – | não | R, M, WS, O, L, S | Pula tarefas com esta tag; repita para mais de uma. |
| `--var` `<name=value>` | – | `nome=valor` | – | não | R, M, WS, O, L, S | Variável extra em JSON; recusa segredos. |
| `--start-at` `<task>` | – | texto | – | não | R, M, WS, O, L, S | Começa na tarefa com este nome exato. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 86400 | `3600` | não | R, M, WS, O, L, S | Tempo limite em segundos. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem conectar. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar quando há tarefa com `check_mode` desligado. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux ansible playbook simulate playbooks/site.yml --dry-run
```

### `ansible playbook run`

Executa um playbook com andamento ao vivo por máquina e histórico.

```bash
setupvibe linux ansible playbook run <file> [--diff] [--project <name>] [--env <name>] [--limit <pattern>] [--tag <tag>] [--skip-tag <tag>] [--var <name=value>] [--start-at <task>] [--timeout <seconds>] [--dry-run] [--yes]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | caminho | – | sim | R, M, WS, O, L, S | Caminho do playbook dentro do projeto. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--diff` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra diferenças de arquivo durante a execução. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e`, `--environment` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--limit` `<pattern>` | `-l` | máquinas ou grupos | – | não | R, M, WS, O, L, S | Alcança só estas máquinas ou grupos. |
| `--tag` `<tag>` | `-t` | texto | – | não | R, M, WS, O, L, S | Executa só tarefas com esta tag; repita para mais de uma. |
| `--skip-tag` `<tag>` | – | texto | – | não | R, M, WS, O, L, S | Pula tarefas com esta tag; repita para mais de uma. |
| `--var` `<name=value>` | – | `nome=valor` | – | não | R, M, WS, O, L, S | Variável extra em JSON; recusa segredos. |
| `--start-at` `<task>` | – | texto | – | não | R, M, WS, O, L, S | Começa na tarefa com este nome exato. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 86400 | `3600` | não | R, M, WS, O, L, S | Tempo limite em segundos. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem conectar nem aplicar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux ansible playbook run playbooks/site.yml --dry-run
```

### `ansible playbook retry`

Repete uma execução anterior de playbook só nas máquinas que falharam ou ficaram inalcançáveis.

```bash
setupvibe linux ansible playbook retry <execution> [--timeout <seconds>] [--dry-run] [--yes]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `execution` | – | identificador | – | sim | R, M, WS, O, L, S | Identificador obtido em `ansible history list`. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--timeout` `<seconds>` | – | inteiro de 1 a 86400 | `3600` | não | R, M, WS, O, L, S | Novo tempo limite em segundos. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem conectar. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux ansible playbook retry 0194b1a2-0000-7000-8000-000000000001 --dry-run
```

### `ansible playbook cancel`

Cancela uma execução do Ansible em andamento nesta máquina.

```bash
setupvibe linux ansible playbook cancel <execution>
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `execution` | – | identificador | – | sim | R, M, WS, O, L, S | Identificador obtido em `ansible history list`. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible playbook cancel 0194b1a2-0000-7000-8000-000000000001
```

### `ansible adhoc`

Executa um módulo avulso do Ansible num padrão de máquinas com plano, confirmação e histórico.

```bash
setupvibe linux ansible adhoc <target> [--module <module>] [--args <args>] [--project <name>] [--env <name>] [--timeout <seconds>] [--dry-run] [--yes]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `target` | – | máquinas ou grupos | – | sim | R, M, WS, O, L, S | Padrão de alvo, como `all`, `web` ou `web-01`. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--module` `<module>` | `-m` | texto | `command` | não | R, M, WS, O, L, S | Módulo do Ansible a executar. |
| `--args` `<args>` | `-a` | texto | – | não | R, M, WS, O, L, S | Argumentos passados ao módulo. Recusa segredos. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e`, `--environment` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 86400 | `3600` | não | R, M, WS, O, L, S | Tempo limite em segundos. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem conectar. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux ansible adhoc web --args uptime --dry-run
```

### `ansible history`

Lista e consulta o histórico de execuções do Ansible.

```bash
setupvibe linux ansible history <subcomando> [options]
```

Subcomandos: `list` e `show`.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible history --help
```

### `ansible history list`

Lista as execuções gravadas do Ansible, das mais novas para as mais antigas.

```bash
setupvibe linux ansible history list [--project <name>] [--status <status>] [--limit <number>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Filtra pelo projeto. |
| `--status` `<status>` | – | `running`, `succeeded`, `failed`, `cancelled`, `timed_out`, `interrupted` | – | não | R, M, WS, O, L, S | Filtra pelo estado da execução. |
| `--limit` `<number>` | – | inteiro de 1 a 200 | `50` | não | R, M, WS, O, L, S | Número máximo de execuções mostradas. |

Códigos de saída `0`, `1`, `2`, `3`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible history list --project infra --status failed
```

### `ansible history show`

Mostra detalhes, totais por máquina e eventos mascarados de uma execução do histórico.

```bash
setupvibe linux ansible history show <execution>
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `execution` | – | identificador | – | sim | R, M, WS, O, L, S | Identificador obtido em `ansible history list`. |

Códigos de saída `0`, `1`, `2`, `3`, `6`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible history show 0194b1a2-0000-7000-8000-000000000001
```

### `ansible galaxy`

Lista, instala, atualiza e remove as roles e as coleções de um projeto, pelo Ansible Galaxy.

```bash
setupvibe linux ansible galaxy <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible galaxy --help
```

### `ansible galaxy list`

Mostra as roles e as coleções que o Ansible encontra a partir do projeto, com versão, pasta e origem, e o que `requirements.yml` pede e ainda falta.

```bash
setupvibe linux ansible galaxy list [project] [--project <name>]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | texto | – | não | R, M, WS, O, L, S | Nome do projeto. Dispensável quando só há um registrado. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible galaxy list infra
```

### `ansible galaxy install`

Instala as roles e as coleções que `requirements.yml` pede e ainda faltam.

```bash
setupvibe linux ansible galaxy install [--project <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se algo mudou desde então, nada é feito. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux ansible galaxy install --project infra --dry-run
```

### `ansible galaxy upgrade`

Leva o que `requirements.yml` pede à versão mais nova que o arquivo permite.

```bash
setupvibe linux ansible galaxy upgrade [--project <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se algo mudou desde então, nada é feito. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux ansible galaxy upgrade --project infra --dry-run
```

### `ansible galaxy remove`

Apaga a pasta de uma role ou de uma coleção instalada. O `requirements.yml` fica como está.

```bash
setupvibe linux ansible galaxy remove <name> --kind <kind> [--folder <folder>] [--project <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, M, WS, O, L, S | Nome da role ou da coleção, como aparece em `ansible galaxy list`. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--kind` `<kind>` | – | `role` ou `collection` | – | sim | R, M, WS, O, L, S | Diz se o nome é de uma role ou de uma coleção. |
| `--folder` `<folder>` | – | pasta | – | não | R, M, WS, O, L, S | Pasta que guarda o item, da coluna `FOLDER`. Necessária quando ele está em mais de uma. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se algo mudou desde então, nada é feito. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux ansible galaxy remove community.docker --kind collection --dry-run
```

### `ansible module`

Procura os módulos que um projeto pode usar e mostra as opções de cada um.

```bash
setupvibe linux ansible module <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible module --help
```

### `ansible module list`

Lista os módulos do Ansible e das coleções instaladas, com um resumo de cada um, em páginas.

```bash
setupvibe linux ansible module list [project] [--search <text>] [--page <number>] [--limit <number>] [--project <name>]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | texto | – | não | R, M, WS, O, L, S | Nome do projeto. Dispensável quando só há um registrado. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--search` `<text>` | – | texto | – | não | R, M, WS, O, L, S | Palavras do nome ou do resumo, em qualquer ordem. O nome mais parecido vem primeiro. |
| `--page` `<number>` | – | inteiro a partir de 1 | `1` | não | R, M, WS, O, L, S | Página mostrada. |
| `--limit` `<number>` | – | inteiro de 1 a 200 | `50` | não | R, M, WS, O, L, S | Módulos por página. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible module list --search firewall
```

### `ansible module show`

Mostra as opções de um módulo, com tipo, padrão, valores aceitos e exemplos prontos para copiar.

```bash
setupvibe linux ansible module show <module> [--project <name>]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `module` | – | texto | – | sim | R, M, WS, O, L, S | Nome completo, como `community.general.ufw`. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible module show ansible.builtin.user
```

### `ansible lint`

Confere os arquivos de um projeto com o `ansible-lint` e corrige o que tem correção automática.

```bash
setupvibe linux ansible lint <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible lint --help
```

### `ansible lint run`

Confere os arquivos de um projeto, sem usar a rede e sem gravar nada nele.

```bash
setupvibe linux ansible lint run [--strict] [--project <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--strict` | – | flag | `false` | não | R, M, WS, O, L, S | Sai com 1 quando o projeto não passa. Útil num script ou no CI. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux ansible lint run --project infra
```

### `ansible lint fix`

Corrige os arquivos de um projeto, depois de mostrar a diferença de cada um.

```bash
setupvibe linux ansible lint fix [--rule <rule>] [--project <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--rule` `<rule>` | – | `command-instead-of-shell`, `deprecated-local-action`, `fqcn`, `jinja`, `key-order`, `name`, `no-free-form`, `no-jinja-when`, `no-log-password`, `partial-become` ou `yaml` | todas | não | R, M, WS, O, L, S | Regra a corrigir. Repita ou separe por vírgula para mais de uma. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se algo mudou desde então, nada é feito. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux ansible lint fix --project infra --dry-run
```

### `ansible template`

Cria playbooks prontos para tarefas comuns de um servidor.

```bash
setupvibe linux ansible template <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible template --help
```

### `ansible template list`

Lista os modelos de playbook, com o que cada um faz.

```bash
setupvibe linux ansible template list
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `3`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible template list
```

### `ansible template show`

Mostra as variáveis, os segredos, as tarefas e os avisos de um modelo.

```bash
setupvibe linux ansible template show <template>
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `template` | – | texto | – | sim | R, M, WS, O, L, S | Id do modelo, como aparece em `ansible template list`. |

Códigos de saída `0`, `1`, `2`, `6`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible template show vps-setup
```

### `ansible template apply`

Grava o playbook de um modelo no projeto. Nada roda nas máquinas.

```bash
setupvibe linux ansible template apply <template> [--hosts <name>] [--var <name=value>] [--file <file>] [--project <name>] [--env <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `template` | – | texto | – | sim | R, M, WS, O, L, S | Id do modelo, como aparece em `ansible template list`. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--hosts` `<name>` | – | grupo ou máquina | o único grupo | não | R, M, WS, O, L, S | Grupo ou máquina do playbook. Dispensável quando o ambiente só tem um grupo. `all` alcança todas as máquinas e precisa ser pedido. |
| `--var` `<name=value>` | – | `nome=valor` | – | não | R, M, WS, O, L, S | Variável do modelo. Uma lista vai em JSON, como `[80,443]`. Repita para mais de uma. Recusa segredos. |
| `--file` `<file>` | – | texto | o id do modelo | não | R, M, WS, O, L, S | Nome do playbook dentro de `playbooks/`, como `web.yml`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e`, `--environment` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se algo mudou desde então, nada é feito. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux ansible template apply server-check --hosts web --dry-run
```

### `ansible ping`

Testa a conexão com as máquinas e diz o motivo de cada falha.

```bash
setupvibe linux ansible ping [--limit <pattern>] [--project <name>] [--env <name>]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--limit` `<pattern>` | `-l` | máquinas ou grupos | – | não | R, M, WS, O, L, S | Testa só estas máquinas ou grupos, como `web` ou `web:!web-02`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible ping
```

### `ansible facts`

Lê o sistema, o processador, a memória, os discos, os endereços e o Python de uma máquina.

```bash
setupvibe linux ansible facts <machine> [--project <name>] [--env <name>]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `machine` | – | texto | – | sim | R, M, WS, O, L, S | Nome da máquina no inventário, como `web-01`. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible facts web-01
```

### `ansible doctor`

Confere o Ansible, o `ansible.cfg`, os ambientes, as chaves e as coleções de um projeto, com a solução de cada problema.

```bash
setupvibe linux ansible doctor [project] [--project <name>]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | texto | – | não | R, M, WS, O, L, S | Nome do projeto. Dispensável quando só há um registrado. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible doctor
```

### `ansible key`

Guarda a chave que abre os segredos de cada ambiente.

```bash
setupvibe linux ansible key <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible key --help
```

### `ansible key list`

Mostra, por ambiente, se a chave está guardada, se abre os arquivos e quando foi copiada.

```bash
setupvibe linux ansible key list [project] [--project <name>]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | texto | – | não | R, M, WS, O, L, S | Nome do projeto. Dispensável quando só há um registrado. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible key list
```

### `ansible key set`

Guarda a chave que um ambiente já usa.

```bash
setupvibe linux ansible key set [--key-stdin] [--project <name>] [--env <name>] [--dry-run] [--yes]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--key-stdin` | – | flag | `false` | não | R, M, WS, O, L, S | Lê a chave da entrada padrão. Sem ela, um terminal abre um campo escondido. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux ansible key set
```

### `ansible key generate`

Cria uma chave aleatória para um ambiente que ainda não tem chave nem arquivo cifrado.

```bash
setupvibe linux ansible key generate [--project <name>] [--env <name>] [--dry-run] [--yes]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux ansible key generate --dry-run
```

### `ansible key rotate`

Troca a chave de um ambiente e cifra de novo todos os arquivos dele, ou deixa tudo como estava.

```bash
setupvibe linux ansible key rotate [--confirm-name <environment>] [--project <name>] [--env <name>] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-name` `<environment>` | – | texto | – | não | R, M, WS, O, L, S | Nome do ambiente, repetido para confirmar. `--yes` não existe aqui. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible key rotate --dry-run
```

### `ansible key export`

Grava uma cópia da chave num arquivo cifrado por uma frase.

```bash
setupvibe linux ansible key export --out <file> [--passphrase-stdin] [--allow-in-repo] [--project <name>] [--env <name>] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--out` `<file>` | – | caminho | – | sim | R, M, WS, O, L, S | Arquivo a criar. A pasta precisa existir, e um arquivo que existe nunca é trocado. |
| `--passphrase-stdin` | – | flag | `false` | não | R, M, WS, O, L, S | Lê a frase da entrada padrão. Sem ela, um terminal abre um campo escondido. |
| `--allow-in-repo` | – | flag | `false` | não | R, M, WS, O, L, S | Aceita um lugar dentro de um repositório Git. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux ansible key export --out ~/production.svkey
```

### `ansible key import`

Guarda a chave que está num arquivo exportado.

```bash
setupvibe linux ansible key import <file> [--passphrase-stdin] [--project <name>] [--env <name>] [--dry-run] [--yes]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | caminho | – | sim | R, M, WS, O, L, S | Arquivo criado por `ansible key export`. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--passphrase-stdin` | – | flag | `false` | não | R, M, WS, O, L, S | Lê a frase da entrada padrão. Sem ela, um terminal abre um campo escondido. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Exemplo

```bash
setupvibe linux ansible key import ~/production.svkey
```

### `ansible key remove`

Tira a chave de um ambiente do cofre. Os arquivos continuam cifrados.

```bash
setupvibe linux ansible key remove [--confirm-name <environment>] [--project <name>] [--env <name>] [--dry-run]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-name` `<environment>` | – | texto | – | não | R, M, WS, O, L, S | Nome do ambiente, repetido para confirmar. `--yes` não existe aqui. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |

Códigos de saída `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`.

#### Exemplo

```bash
setupvibe linux ansible key remove --dry-run
```

### `swarm`

Administre tokens de entrada do Docker Swarm.

```bash
setupvibe server swarm <subcomando> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`.

#### Exemplo

```bash
setupvibe server swarm --help
```

### `swarm token`

Leia o token de entrada no nó manager.

```bash
setupvibe server swarm token [role] [options]
```

#### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `role` | – | `worker`, `manager` | `worker` | não | S | Papel do novo nó no Swarm. |

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--rotate` | – | flag | `false` | não | S | Gera outro token e invalida o anterior. |

Códigos de saída `0`, `1`, `2`, `3`, `11`.

#### Exemplo

```bash
setupvibe server swarm token worker --help
```

### `tailscale`

Consulte a conexão e gerencie a máquina na sua tailnet: serviços, Funnel, configurações do nó e sessão.

```bash
setupvibe server tailscale <subcommand> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale --help
```

### `tailscale status`

Confira o dispositivo, o cliente local e as rotas publicadas.

```bash
setupvibe server tailscale status [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `3`, `11`, `12`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale status --json
```

### `tailscale netcheck`

Consulte o diagnóstico de conectividade do cliente Tailscale.

```bash
setupvibe server tailscale netcheck [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `3`, `11`, `12`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale netcheck
```

### `tailscale login`

Abra o pareamento com URL e QR no terminal.

```bash
setupvibe server tailscale login [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--url-only` | – | flag | `false` | não | R O L S | Abre o pareamento e devolve só a URL de login, sem QR e sem esperar a aprovação. É a forma que a web usa para desenhar o QR. |

Códigos de saída `0`, `1`, `2`, `3`, `11`, `12`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale login
```

### `tailscale serve`

Gerencie os serviços que esta máquina publica na tailnet com o Serve.

```bash
setupvibe server tailscale serve <subcommand> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale serve --help
```

### `tailscale serve list`

Liste os serviços publicados com o Serve.

```bash
setupvibe server tailscale serve list [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `3`, `11`, `12`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale serve list
```

### `tailscale serve add`

Publique uma porta local na tailnet, por HTTPS, HTTP ou TCP.

```bash
setupvibe server tailscale serve add --port <port> [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--port` `<porta>` | – | texto | – | sim | R O L S | Porta local do serviço em `127.0.0.1`, de 1 a 65535. |
| `--path` `<rota>` | – | texto | `/` | não | R O L S | Caminho do serviço na tailnet, começando com `/`. Não vale com `--tcp`. |
| `--http` | – | flag | `false` | não | R O L S | Usa HTTP (porta 80 da tailnet por padrão) em vez de HTTPS (443). |
| `--tcp` | – | flag | `false` | não | R O L S | Repassa a conexão TCP sem HTTP. Exige `--listen`. |
| `--listen` `<porta>` | – | texto | 443 / 80 | não | R O L S | Porta na tailnet. Vazio usa 443 em HTTPS e 80 em HTTP. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o plano, com o comando `tailscale` que vai rodar, sem alterar nada. |

Códigos de saída `0`, `2`, `3`, `6`, `11`, `12`, `13`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale serve add --port 3000 --dry-run
```

### `tailscale serve remove`

Deixe de publicar um endereço do Serve.

```bash
setupvibe server tailscale serve remove [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--path` `<rota>` | – | texto | `/` | não | R O L S | Caminho a deixar de publicar. Não vale com `--tcp`. |
| `--http` | – | flag | `false` | não | R O L S | Usa HTTP (porta 80 da tailnet por padrão) em vez de HTTPS (443). |
| `--tcp` | – | flag | `false` | não | R O L S | Repassa a conexão TCP sem HTTP. Exige `--listen`. |
| `--listen` `<porta>` | – | texto | 443 / 80 | não | R O L S | Porta na tailnet. Vazio usa 443 em HTTPS e 80 em HTTP. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o plano, com o comando `tailscale` que vai rodar, sem alterar nada. |

Códigos de saída `0`, `2`, `3`, `6`, `11`, `12`, `13`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale serve remove --path /app --dry-run
```

### `tailscale funnel`

Abra ou feche na internet um endereço HTTPS que o Serve já publica.

```bash
setupvibe server tailscale funnel <subcommand> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale funnel --help
```

### `tailscale funnel list`

Veja se a tailnet permite o Funnel e quais endereços estão abertos na internet.

```bash
setupvibe server tailscale funnel list [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `3`, `11`, `12`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale funnel list
```

### `tailscale funnel on`

Abra na internet um endereço HTTPS desta máquina.

```bash
setupvibe server tailscale funnel on [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--listen` `<porta>` | – | texto | `443` | não | R O L S | Porta HTTPS a abrir ou fechar: 443, 8443 ou 10000, as que o Funnel aceita. |
| `--confirm-public` | – | flag | `false` | sem `--dry-run` | R O L S | Confirma que o endereço fica aberto a qualquer pessoa na internet. Sem ela, a execução sai com `USAGE` (2). |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o plano, com o comando `tailscale` que vai rodar, sem alterar nada. |

Códigos de saída `0`, `2`, `3`, `6`, `11`, `12`, `13`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale funnel on --dry-run
```

### `tailscale funnel off`

Feche para a internet um endereço aberto pelo Funnel.

```bash
setupvibe server tailscale funnel off [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--listen` `<porta>` | – | texto | `443` | não | R O L S | Porta HTTPS a abrir ou fechar: 443, 8443 ou 10000, as que o Funnel aceita. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o plano, com o comando `tailscale` que vai rodar, sem alterar nada. |

Códigos de saída `0`, `2`, `3`, `6`, `11`, `12`, `13`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale funnel off --dry-run
```

### `tailscale panel`

Publique o painel do SetupVibe pelo nome desta máquina na tailnet, com o Tailscale Serve.

```bash
setupvibe server tailscale panel <subcommand> [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale panel --help
```

### `tailscale panel status`

Veja se o painel está publicado na tailnet, o endereço, o destino local e o que impede ligar.

```bash
setupvibe server tailscale panel status [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `11`, `12`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale panel status
```

### `tailscale panel on`

Publique o painel em HTTPS 443 dentro da tailnet; também corrige o destino quando a porta do serviço mudou.

```bash
setupvibe server tailscale panel on [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--replace` | – | flag | `false` | não | R O L S | Substitui outro destino já publicado no endereço (HTTPS 443, caminho `/`). Sem ela, um conflito sai com `USAGE` (2). |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o plano, com o comando `tailscale` que vai rodar, sem alterar nada. |

Códigos de saída `0`, `2`, `3`, `6`, `11`, `12`, `13`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale panel on --dry-run
```

### `tailscale panel off`

Deixe de publicar o painel e mantenha os outros endereços do Serve.

```bash
setupvibe server tailscale panel off [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o plano, com o comando `tailscale` que vai rodar, sem alterar nada. |

Códigos de saída `0`, `2`, `3`, `6`, `11`, `12`, `13`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale panel off --dry-run
```

### `tailscale prefs`

Leia as configurações do nó, sem segredos.

```bash
setupvibe server tailscale prefs [options]
```

Aceita somente as opções globais.

Códigos de saída `0`, `1`, `2`, `3`, `11`, `12`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale prefs
```

### `tailscale set`

Mude as configurações do nó com `tailscale set`.

```bash
setupvibe server tailscale set [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--accept-routes` `<on\|off>` | – | on, off | – | não | R O L S | Aceita as rotas de sub-rede que outras máquinas oferecem. |
| `--accept-dns` `<on\|off>` | – | on, off | – | não | R O L S | Usa o MagicDNS e os servidores DNS da tailnet. |
| `--advertise-exit-node` `<on\|off>` | – | on, off | – | não | R O L S | Oferece esta máquina como exit node. Ligar é sensível. |
| `--exit-node` `<nó>` | – | texto | – | não | R O L S | Nome ou IP do exit node a usar, ou `off`. Usar um nó é sensível. |
| `--exit-node-allow-lan` `<on\|off>` | – | on, off | – | não | R O L S | Mantém a rede local acessível enquanto usa um exit node. |
| `--ssh` `<on\|off>` | – | on, off | – | não | R O L S | Servidor Tailscale SSH. Desligar é sensível e derruba as sessões abertas por ele. |
| `--shields-up` `<on\|off>` | – | on, off | – | não | R O L S | Recusa toda conexão de entrada pela tailnet. Ligar é sensível. |
| `--hostname` `<nome>` | – | texto | – | não | R O L S | Nome desta máquina na tailnet. |
| `--advertise-routes` `<cidrs>` | – | texto | – | não | R O L S | Rotas de sub-rede a anunciar, separadas por vírgula, ou `off`. |
| `--auto-update` `<on\|off>` | – | on, off | – | não | R O L S | Atualização automática do cliente. |
| `--confirm-sensitive` | – | flag | `false` | nas mudanças sensíveis | R O L S | Confirma uma mudança sensível: oferecer ou usar exit node, desligar o Tailscale SSH ou ligar shields up. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o plano, com o comando `tailscale` que vai rodar, sem alterar nada. |

Códigos de saída `0`, `2`, `3`, `6`, `11`, `12`, `13`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale set --accept-routes on --dry-run
```

### `tailscale up`

Conecte esta máquina à tailnet de novo.

```bash
setupvibe server tailscale up [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o plano, com o comando `tailscale` que vai rodar, sem alterar nada. |

Códigos de saída `0`, `2`, `3`, `6`, `11`, `12`, `13`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale up --dry-run
```

### `tailscale down`

Desconecte esta máquina da tailnet sem sair da conta.

```bash
setupvibe server tailscale down [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-disconnect` | – | flag | `false` | sem `--dry-run` | R O L S | Confirma que o acesso pela tailnet a esta máquina cai. Sem ela, a execução sai com `USAGE` (2). |
| `--after` `<segundos>` | – | texto | – | não | R O L S | Espera de 1 a 60 segundos em segundo plano antes de rodar, para a resposta chegar antes da queda. A web usa 5. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o plano, com o comando `tailscale` que vai rodar, sem alterar nada. |

Códigos de saída `0`, `2`, `3`, `6`, `11`, `12`, `13`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale down --dry-run
```

### `tailscale logout`

Saia da tailnet; a máquina precisa de um novo login para voltar.

```bash
setupvibe server tailscale logout [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-disconnect` | – | flag | `false` | sem `--dry-run` | R O L S | Confirma que o acesso pela tailnet a esta máquina cai. Sem ela, a execução sai com `USAGE` (2). |
| `--after` `<segundos>` | – | texto | – | não | R O L S | Espera de 1 a 60 segundos em segundo plano antes de rodar, para a resposta chegar antes da queda. A web usa 5. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o plano, com o comando `tailscale` que vai rodar, sem alterar nada. |

Códigos de saída `0`, `2`, `3`, `6`, `11`, `12`, `13`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale logout --dry-run
```
<!-- setupvibe:d8-tailscale-machines:start -->

### `tailscale credential`

Guarde, consulte e remova a credencial única do Tailscale, que a máquina principal usa para falar com a API da sua rede.

```bash
setupvibe server tailscale credential <show|connect|remove> [options]
```

Códigos de saída `0`, `2`, `11`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale credential show
```

### `tailscale credential show`

Mostre que credencial está guardada: o tipo, a rede, cada permissão e o vencimento, sem o valor.

```bash
setupvibe server tailscale credential show [options]
```

Códigos de saída `0`, `3`, `4`, `11`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale credential show --json
```

### `tailscale credential connect`

Teste e guarde a credencial do Tailscale: um cliente OAuth (recomendado) ou um token de API, lidos de um campo oculto ou do stdin.

```bash
setupvibe server tailscale credential connect [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--expires` `<AAAA-MM-DD>` | – | data | – | com token de API, sem terminal | R O L S | Vencimento do token de API, o mesmo do painel do Tailscale, de 1 a 90 dias a partir de hoje. Num terminal, o command pergunta. Recusada com cliente OAuth, que não vence. |
| `--replace` | – | flag | `false` | quando já há uma | R O L S | Troca a credencial guardada. A nova é testada antes; a antiga só sai se o teste passar. |
| `--dry-run` | – | flag | `false` | não | R O L S | Testa a credencial sem guardar nada no cofre. |

Códigos de saída `0`, `3`, `4`, `5`, `11`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale credential connect --dry-run < cliente-oauth.txt
```

### `tailscale credential remove`

Remova a credencial do cofre deste SetupVibe e lembre de revogá-la no painel do Tailscale.

```bash
setupvibe server tailscale credential remove --confirm-name <tailnet> [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-name` `<nome>` | – | texto | – | sim | R O L S | O nome da rede, digitado, para confirmar. Quando a rede é desconhecida, o nome é `tailscale`. O erro mostra o nome esperado. |
| `--yes` | `-y` | flag | `false` | não | R O L S | Não pergunta: confirma o plano de uma vez. Sem terminal, é a única forma de seguir. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o que sai e o link para revogar, sem apagar nada. |

Códigos de saída `0`, `3`, `4`, `11`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale credential remove --confirm-name minha-rede
```

### `tailscale network`

Prepare a política da sua rede do Tailscale para o SetupVibe.

```bash
setupvibe server tailscale network prepare [options]
```

Códigos de saída `0`, `2`, `11`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale network prepare --dry-run
```

### `tailscale network prepare`

Crie a etiqueta `tag:setupvibe` em `tagOwners` da política da rede, para as máquinas que entram pela credencial ficarem com essa etiqueta.

```bash
setupvibe server tailscale network prepare [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | flag | `false` | não | R O L S | Não pergunta: confirma o plano de uma vez. Sem terminal, é a única forma de seguir. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra a diferença exata da política e a validação feita pelo Tailscale, sem gravar. |

Códigos de saída `0`, `3`, `4`, `5`, `6`, `11`, `13`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale network prepare
```

### `tailscale enroll`

Coloque esta máquina na rede com a credencial: ela entra com a etiqueta `tag:setupvibe`, sem dono pessoal, por uma chave de uso único.

```bash
setupvibe server tailscale enroll [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--tag` | – | flag | `false` | não | R O L S | Passa para `tag:setupvibe` uma máquina que já está nesta rede sem a etiqueta. Pede `--confirm-disconnect`, porque ela entra de novo. |
| `--confirm-disconnect` | – | flag | `false` | com `--tag` ou outra rede | R O L S | Confirma que a conexão atual da máquina com a rede cai enquanto ela entra de novo. Numa sessão SSH pela rede, a sessão cai junto. |
| `--after` `<segundos>` | – | inteiro de 1 a 60 | – | não | R O L S | Cria a chave agora e entra em segundo plano depois desse tempo, para a resposta chegar antes da queda. A web usa 5. O resultado vai para `~/.setupvibe/tailscale-enroll.json`, sem a chave. |
| `--yes` | `-y` | flag | `false` | não | R O L S | Não pergunta: confirma o plano de uma vez. Sem terminal, é a única forma de seguir. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra a chave que seria criada e o `tailscale up` que roda, sem criar chave. |

Códigos de saída `0`, `3`, `4`, `5`, `6`, `11`, `13`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale enroll
```

### `tailscale key`

Gere a chave de entrada para um servidor novo, que você usa uma vez e descarta.

```bash
setupvibe server tailscale key create --reveal [options]
```

Códigos de saída `0`, `2`, `11`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale key create --dry-run
```

### `tailscale key create`

Crie e mostre uma vez, num terminal, uma chave de uso único, pré-aprovada, com `tag:setupvibe`, para colar num servidor novo.

```bash
setupvibe server tailscale key create --reveal [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--hours` `<horas>` | – | inteiro de 1 a 24 | `1` | não | R O L S | Horas até a chave vencer. Depois disso ela não serve mais, mesmo sem uso. |
| `--reveal` | – | flag | `false` | sim, sem `--dry-run` | R O L S | Obrigatória: mostra a chave uma vez, só num terminal e sem `--json`. Sem ela, nenhuma chave é criada. |
| `--yes` | `-y` | flag | `false` | não | R O L S | Não pergunta: confirma o plano de uma vez. Sem terminal, é a única forma de seguir. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o pedido da chave e o command com `--reveal`, sem criar nada. |

Códigos de saída `0`, `3`, `4`, `5`, `6`, `11`, `13`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale key create --hours 4 --reveal
```

### `tailscale devices`

Liste as máquinas da rede pela API do Tailscale, com etiqueta, dono, conexão, vencimento da chave e aprovação.

```bash
setupvibe server tailscale devices [options]
```

Códigos de saída `0`, `3`, `4`, `5`, `11`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale devices --json
```

### `tailscale device`

Leia e cuide de uma máquina da rede pela API: detalhe, aprovação, vencimento da chave e remoção.

```bash
setupvibe server tailscale device <show|approve|expiry|remove> <device> [options]
```

Códigos de saída `0`, `2`, `11`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale device show web-1
```

### `tailscale device show`

Mostre uma máquina da rede com os endereços, o sistema e a versão do cliente.

```bash
setupvibe server tailscale device show <device> [options]
```

Códigos de saída `0`, `3`, `4`, `5`, `6`, `11`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale device show n1a2b3c4CNTRL
```

### `tailscale device approve`

Aprove uma máquina que espera aprovação na rede.

```bash
setupvibe server tailscale device approve <device> [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | flag | `false` | não | R O L S | Não pergunta: confirma o plano de uma vez. Sem terminal, é a única forma de seguir. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra qual máquina seria aprovada, sem mandar nada. |

Códigos de saída `0`, `3`, `4`, `5`, `6`, `11`, `13`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale device approve web-1
```

### `tailscale device expiry`

Ligue ou desligue o vencimento da chave de uma máquina da rede.

```bash
setupvibe server tailscale device expiry <device> <on|off> [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | flag | `false` | não | R O L S | Não pergunta: confirma o plano de uma vez. Sem terminal, é a única forma de seguir. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o aviso do que muda, sem mandar nada. |

Códigos de saída `0`, `3`, `4`, `5`, `6`, `11`, `13`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale device expiry web-1 off
```

### `tailscale device remove`

Remova uma máquina da rede pela API; esta máquina nunca é removida por aqui.

```bash
setupvibe server tailscale device remove <device> --confirm-name <name> [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-name` `<nome>` | – | texto | – | sim | R O L S | O nome da máquina, digitado, para confirmar. O erro mostra o nome esperado. |
| `--yes` | `-y` | flag | `false` | não | R O L S | Não pergunta: confirma o plano de uma vez. Sem terminal, é a única forma de seguir. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o efeito da remoção, sem mandar nada. |

Códigos de saída `0`, `3`, `4`, `5`, `6`, `11`, `13`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server tailscale device remove web-1 --confirm-name web-1
```

### `machines`

Mantenha numa lista só as outras máquinas que você administra por SSH a partir desta: adicionar, importar, confirmar a identidade, ler o estado, cuidar das chaves, instalar o Tailscale e rodar ações do dia a dia.

```bash
setupvibe server machines <list|show|add|edit|remove|import|trust|status|keys|tailscale|ssh|run|update|reboot|remote-init|ansible-inventory|runs> [options]
```

Códigos de saída `0`, `2`, `11`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server machines list
```

### `machines list`

Liste as máquinas da lista, com endereço, usuário, porta, etiquetas, origens e o último estado lido.

```bash
setupvibe server machines list [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--tag` `<etiqueta>` | – | texto | – | não | R O L S | Mostra só as máquinas com esta etiqueta. |

Códigos de saída `0`, `3`, `11`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server machines list --tag staycloud
```

### `machines show`

Mostre uma máquina com a chave usada, o apelido do `~/.ssh/config`, a impressão digital confirmada, as origens e os vínculos com os outros módulos.

```bash
setupvibe server machines show <name> [options]
```

Códigos de saída `0`, `3`, `6`, `11`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server machines show vps-1 --json
```

### `machines add`

Adicione uma máquina à mão, com o nome que você escolhe, o endereço, o usuário do SSH e, se quiser, a porta, a chave e etiquetas.

```bash
setupvibe server machines add <name> --address <address> --user <user> [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--address` `<endereço>` | – | texto | – | sim | R O L S | Nome do host, IPv4 ou IPv6. Não pode começar com `-`. |
| `--user` `<usuário>` | – | texto | – | sim | R O L S | Usuário Linux do login SSH, como `root` ou `deploy`. |
| `--port` `<porta>` | – | inteiro de 1 a 65535 | `22` | não | R O L S | Porta do SSH. |
| `--key` `<arquivo>` | – | caminho | – | não | R O L S | Par de chaves dentro de `~/.ssh`, com o `.pub` ao lado. Sem ela, vale a configuração do seu `ssh`. |
| `--tag` `<etiqueta>` | – | texto, repetível | – | não | R O L S | Etiqueta para agrupar, com até 64 letras, números, `.`, `_`, `:` ou `-`. Repita para várias. |

Códigos de saída `0`, `3`, `11`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server machines add vps-1 --address 192.0.2.10 --user deploy --port 2222 --key ~/.ssh/id_ed25519
```

### `machines edit`

Mude o endereço, o usuário, a porta, a chave ou as etiquetas de uma máquina da lista.

```bash
setupvibe server machines edit <name> [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--address` `<endereço>` | – | texto | – | não | R O L S | Novo nome do host ou IP. |
| `--user` `<usuário>` | – | texto | – | não | R O L S | Novo usuário do SSH. |
| `--port` `<porta>` | – | inteiro de 1 a 65535 | – | não | R O L S | Nova porta do SSH. |
| `--key` `<arquivo>` | – | caminho | – | não | R O L S | Novo par de chaves dentro de `~/.ssh`. |
| `--tag` `<etiqueta>` | – | texto, repetível | – | não | R O L S | Etiqueta a acrescentar. |
| `--untag` `<etiqueta>` | – | texto, repetível | – | não | R O L S | Etiqueta a tirar. |

Códigos de saída `0`, `3`, `6`, `11`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server machines edit vps-1 --user admin --key ~/.ssh/deploy
```

### `machines remove`

Tire uma máquina da lista do SetupVibe, sem mexer na máquina remota nem no `known_hosts`.

```bash
setupvibe server machines remove <name> --confirm-name <name> [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-name` `<nome>` | – | texto | – | sim, sem `--dry-run` | R O L S | O nome da máquina, digitado de novo, para confirmar. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o que sai da lista, sem apagar. |

Códigos de saída `0`, `3`, `6`, `11`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server machines remove vps-1 --confirm-name vps-1
```

### `machines import`

Traga para a lista as máquinas que já existem em outra origem: o `~/.ssh/config`, a rede Tailscale, os nós do Swarm, um projeto Ansible ou um servidor Proxmox. Primeiro você vê a prévia; só depois escolhe.

```bash
setupvibe server machines import <ssh-config|tailscale|swarm|ansible|proxmox> [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--pick` `<nomes>` | – | lista separada por vírgula | – | para importar | R O L S | As máquinas da prévia que entram. |
| `--all` | – | flag | `false` | para importar | R O L S | Importa todas as máquinas da prévia. |
| `--yes` | `-y` | flag | `false` | não | R O L S | Confirma sem perguntar. Fora de um terminal, é o que permite seguir. |
| `--project` `<nome>` | `-p` | texto | – | com `ansible` | R O L S | Projeto Ansible a ler. |
| `--environment` `<nome>` | `-e`, `--env` | texto | – | com `ansible` | R O L S | Ambiente do projeto Ansible. |
| `--connection` `<nome>` | `-c` | texto | – | com `proxmox` | R O L S | Conexão Proxmox cadastrada em `proxmox connection add`. |
| `--address` `<par>` | – | `<nome>=<ip>`, repetível | – | não | R O L S | Endereço para uma máquina da prévia que veio sem endereço, como uma VM sem agente. |
| `--rename` `<par>` | – | `<antigo>=<novo>`, repetível | – | não | R O L S | Outro nome para uma máquina na importação. |

Códigos de saída `0`, `3`, `6`, `11`, `130`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server machines import tailscale --all --yes
```

### `machines trust`

Leia as chaves de host que a máquina apresenta, mostre a impressão digital e grave no seu `known_hosts` só o que você confirmar.

```bash
setupvibe server machines trust <name> [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--fingerprint` `<sha256>` | – | `SHA256:...` | – | sem terminal | R O L S | A impressão digital esperada, que você conferiu com quem administra a máquina. Grava só se for igual à lida. |
| `--yes` | `-y` | flag | `false` | não | R O L S | Confirma sem perguntar. Fora de um terminal, é o que permite seguir. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra as chaves que a máquina apresenta e não grava no `known_hosts`. |

Códigos de saída `0`, `3`, `5`, `6`, `11`, `130`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server machines trust vps-1 --dry-run
```

### `machines status`

Leia agora o estado das máquinas: se respondem, sistema, tempo ligada, CPU, memória, disco, atualizações, Docker, Swarm e Tailscale.

```bash
setupvibe server machines status [names...] [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--tag` `<etiqueta>` | – | texto | – | ou nomes ou `--all` | R O L S | Lê as máquinas com esta etiqueta. |
| `--all` | – | flag | `false` | ou nomes ou `--tag` | R O L S | Lê todas as máquinas da lista. |

Códigos de saída `0`, `2`, `6`, `10`, `11`, `130`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server machines status vps-1 db-1 --json
```

### `machines keys`

Cuide das chaves SSH desta máquina: listar, criar, instalar numa máquina e tirar de lá com segurança.

```bash
setupvibe server machines keys <list|create|install|remove> [options]
```

Códigos de saída `0`, `2`, `11`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server machines keys list
```

### `machines keys list`

Liste as chaves de `~/.ssh` com tipo, impressão digital, frase de proteção, presença no ssh-agent e as máquinas que usam cada uma.

```bash
setupvibe server machines keys list [options]
```

Códigos de saída `0`, `3`, `11`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server machines keys list --json
```

### `machines keys create`

Crie um par de chaves `ed25519` em `~/.ssh`, num terminal, com a frase de proteção pedida pelo próprio `ssh-keygen`.

```bash
setupvibe server machines keys create <name> [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--comment` `<texto>` | `-C` | texto | – | não | R O L S | Comentário gravado na chave pública, para reconhecer a chave nos servidores. |

Códigos de saída `0`, `3`, `11`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server machines keys create deploy --comment deploy@principal
```

### `machines keys install`

Instale uma chave pública sua numa máquina e teste o login com ela.

```bash
setupvibe server machines keys install <machine> --key <file> [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--key` `<arquivo>` | – | caminho | – | sim | R O L S | A chave em `~/.ssh`, pelo `.pub` ou pelo par. |
| `--yes` | `-y` | flag | `false` | não | R O L S | Confirma sem perguntar. Fora de um terminal, é o que permite seguir. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o plano, sem conectar. |

Códigos de saída `0`, `3`, `5`, `6`, `11`, `130`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server machines keys install vps-1 --key ~/.ssh/deploy.pub
```

### `machines keys remove`

Tire uma chave de uma máquina, depois de conferir que outra chave sua ainda entra lá.

```bash
setupvibe server machines keys remove <machine> --key <file> --confirm-name <machine> [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--key` `<arquivo>` | – | caminho | – | sim | R O L S | A chave pública a tirar. |
| `--confirm-name` `<nome>` | – | texto | – | sim, sem `--dry-run` | R O L S | O nome da máquina, digitado de novo, para confirmar. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o plano, sem conectar. |

Códigos de saída `0`, `3`, `5`, `6`, `11`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server machines keys remove vps-1 --key ~/.ssh/antiga.pub --confirm-name vps-1
```

### `machines tailscale`

Instale o Tailscale nas máquinas da lista e passe cada uma para o endereço da rede Tailscale.

```bash
setupvibe server machines tailscale <install|use-address> [options]
```

Códigos de saída `0`, `2`, `11`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server machines tailscale install vps-1 --dry-run
```

### `machines tailscale install`

Instale o Tailscale em máquinas Debian e Ubuntu e coloque cada uma na rede com uma chave de uso único, sem copiar a credencial para elas.

```bash
setupvibe server machines tailscale install [names...] [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--tag` `<etiqueta>` | – | texto | – | ou nomes ou `--all` | R O L S | Instala nas máquinas com esta etiqueta. |
| `--all` | – | flag | `false` | ou nomes ou `--tag` | R O L S | Instala em todas as máquinas da lista. |
| `--yes` | `-y` | flag | `false` | não | R O L S | Confirma sem perguntar. Fora de um terminal, é o que permite seguir. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o plano por máquina e não roda nada. |

Códigos de saída `0`, `2`, `4`, `6`, `10`, `11`, `13`, `130`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server machines tailscale install vps-1 db-1
```

### `machines tailscale use-address`

Passe uma máquina para o endereço dela na rede Tailscale, depois de conferir a mesma identidade SSH e um login real por lá.

```bash
setupvibe server machines tailscale use-address <name> [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dns` | – | flag | `false` | não | R O L S | Usa o nome MagicDNS do nó no lugar do IPv4 `100.x`. |
| `--yes` | `-y` | flag | `false` | não | R O L S | Confirma sem perguntar. Fora de um terminal, é o que permite seguir. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o que será conferido, sem trocar. |

Códigos de saída `0`, `2`, `5`, `6`, `11`, `130`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server machines tailscale use-address vps-1
```

### `machines ssh`

Abra um terminal SSH interativo numa máquina da lista, com a identidade de host conferida.

```bash
setupvibe server machines ssh <name> [-- <command...>] [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o destino e não abre o SSH. |

Códigos de saída `0`, `2`, `5`, `6`, `11`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server machines ssh vps-1
```

### `machines run`

Rode o mesmo comando em uma ou várias máquinas pelo stdin de `sh -s`, com plano, prazo por máquina e saída limpa.

```bash
setupvibe server machines run [names...] [options] -- <command>
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--tag` `<etiqueta>` | – | texto | – | ou nomes ou `--all` | R O L S | Seleciona as máquinas com esta etiqueta. |
| `--all` | – | flag | `false` | ou nomes ou `--tag` | R O L S | Seleciona todas as máquinas da lista. |
| `--sudo` | – | flag | `false` | não | R O L S | Roda o comando com o modo de sudo de cada máquina. |
| `--timeout` `<segundos>` | – | inteiro de 5 a 3600 | `60` | não | R O L S | Prazo por máquina em segundos. |
| `--yes` | `-y` | flag | `false` | não | R O L S | Confirma sem perguntar. Fora de um terminal, é o que permite seguir. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o plano com alvos, comando, usuário e sudo, sem rodar. |

Códigos de saída `0`, `2`, `6`, `10`, `11`, `13`, `130`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server machines run --tag staycloud --dry-run -- uptime
```

### `machines update`

Atualize os pacotes em máquinas Debian e Ubuntu com `apt-get upgrade` não interativo, sem remover pacotes.

```bash
setupvibe server machines update [names...] [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--tag` `<etiqueta>` | – | texto | – | ou nomes ou `--all` | R O L S | Seleciona as máquinas com esta etiqueta. |
| `--all` | – | flag | `false` | ou nomes ou `--tag` | R O L S | Seleciona todas as máquinas da lista. |
| `--yes` | `-y` | flag | `false` | não | R O L S | Confirma sem perguntar. Fora de um terminal, é o que permite seguir. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o plano com sistema, atualizações pendentes e sudo, sem atualizar. |

Códigos de saída `0`, `2`, `6`, `10`, `11`, `13`, `130`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server machines update --tag staycloud
```

### `machines reboot`

Reinicie uma ou várias máquinas com confirmação por nome digitado e proteção dos managers do Docker Swarm.

```bash
setupvibe server machines reboot <names...> [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-name` `<nomes>` | – | lista separada por vírgula | – | sim, sem `--dry-run` | R O L S | Nome exato de cada máquina a reiniciar, em qualquer ordem. |
| `--wait` | – | flag | `false` | não | R O L S | Espera até 10 minutos cada máquina voltar com a mesma identidade SSH. |
| `--yes` | `-y` | flag | `false` | não | R O L S | Confirma sem perguntar. Fora de um terminal, é o que permite seguir. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o plano com o aviso do Swarm e do sudo, sem reiniciar. |

Códigos de saída `0`, `2`, `6`, `10`, `11`, `13`, `130`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server machines reboot vps-1 --confirm-name vps-1
```

### `machines remote-init`

Instale o SetupVibe remote numa máquina Debian ou Ubuntu pelo `install.sh` do SetupVibe 2 e pelo `remote init`, sem chave do Tailscale.

```bash
setupvibe server machines remote-init <name> --user <login> [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--user` `<login>` | – | texto | – | sim | R O L S | Conta Linux de trabalho a criar ou adotar na máquina remota. |
| `--ssh-key` `<arquivo>` | – | caminho de arquivo `.pub` | – | sim com `--nopasswd` | R O L S | Chave pública OpenSSH (`.pub`) desta máquina para instalar na conta. |
| `--nopasswd` | – | flag | `false` | não | R O L S | Cria conta só com chave e sudo sem senha (exige `--ssh-key`). |
| `--password-stdin` | – | flag | `false` | não | R O L S | Lê a senha da conta nova num campo oculto do terminal e envia só pelo stdin. |
| `--reinstall` | – | flag | `false` | não | R O L S | Permite rodar mesmo quando `setupvibe` já está instalado na máquina. |
| `--yes` | `-y` | flag | `false` | não | R O L S | Confirma sem perguntar. Fora de um terminal, é o que permite seguir. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra sistema, sudo, usuário, chave pública e passos, sem instalar. |

Códigos de saída `0`, `2`, `6`, `10`, `11`, `13`, `130`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server machines remote-init vps-1 --user dev --ssh-key ~/.ssh/id_ed25519.pub --nopasswd --yes
```

### `machines ansible-inventory`

Leve máquinas da lista para o inventário de um projeto Ansible, mostrando a diferença antes de gravar.

```bash
setupvibe server machines ansible-inventory [names...] [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<nome>` | `-p` | texto | – | não | R O L S | Nome do projeto Ansible. |
| `--environment` `<nome>` | `-e`, `--env` | texto | – | não | R O L S | Nome do ambiente do projeto. |
| `--group` `<nome>` | `-g` | texto | `ungrouped` | não | R O L S | Grupo de destino no inventário. |
| `--create-group` | – | flag | `false` | não | R O L S | Cria o grupo se ele ainda não existe. |
| `--update-existing` | – | flag | `false` | não | R O L S | Atualiza hosts que já existem com outro endereço ou porta. |
| `--with-key-path` | – | flag | `false` | não | R O L S | Inclui `ansible_ssh_private_key_file` com o caminho local da chave. |
| `--tag` `<etiqueta>` | – | texto | – | ou nomes ou `--all` | R O L S | Seleciona as máquinas com esta etiqueta. |
| `--all` | – | flag | `false` | ou nomes ou `--tag` | R O L S | Seleciona todas as máquinas da lista. |
| `--yes` | `-y` | flag | `false` | não | R O L S | Confirma sem perguntar. Fora de um terminal, é o que permite seguir. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra a diferença e os avisos sem gravar o inventário. |

Códigos de saída `0`, `2`, `3`, `6`, `10`, `11`, `130`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server machines ansible-inventory --project infra --environment prod --group web vps-1 vps-2 --yes
```

### `machines runs`

Consulte o histórico das ações executadas nas máquinas, da mais nova para a mais antiga.

```bash
setupvibe server machines runs [options]
```

#### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--machine` `<nome>` | – | texto | – | não | R O L S | Filtra pelas ações desta máquina. |
| `--action` `<ação>` | – | `ssh`, `run`, `update`, `reboot`, `remote-init` ou `ansible-inventory` | – | não | R O L S | Filtra pelo tipo de ação. |
| `--since` `<iso>` | – | data e hora ISO 8601 | – | não | R O L S | Mostra apenas ações iniciadas a partir desta data e hora. |
| `--limit` `<quantidade>` | – | inteiro de 1 a 5000 | `200` | não | R O L S | Número máximo de registros devolvidos. |
| `--dry-run` | – | flag | `false` | não | R O L S | Lê o histórico normalmente e marca `dryRun: true` no JSON. |

Códigos de saída `0`, `2`, `3`, `6`, `11`. Edições: Remote, Omarchy, Linux e Server.

#### Exemplo

```bash
setupvibe server machines runs --machine vps-1 --json
```

<!-- setupvibe:d8-tailscale-machines:end -->
