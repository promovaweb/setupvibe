# Documentação do SetupVibe WSL

A edição WSL roda no Windows cliente x64 e administra o WSL 2 do usuário: liga o recurso, cria ou adota a distro Debian, inicia, para, exporta, importa e remove distros e prepara a edição Remote dentro delas. As ferramentas do Linux ficam com a Remote, dentro da distro; a edição Windows cuida dos utilitários do próprio Windows.

Execute `setupvibe wsl <command>` para usar a edição naquela execução. No Windows, sem prefixo e sem edição salva, o binário usa a edição `windows`. Rode `setupvibe edition set wsl` para gravar a escolha; na TUI, use `E` para abrir o menu de edições.

```powershell
irm https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1 | iex   # instala o setupvibe.exe
{{bin}} doctor   # confere virtualização, WSL e reinício pendente
{{bin}} init --dry-run   # plano para ligar o WSL 2 e instalar o Debian
{{bin}} init   # aplica; pode pedir PowerShell elevado e reinício
{{bin}} distro provision Debian --user ana   # prepara a Remote dentro do Debian
```

## Mapa

- [cli.md](cli.md): commands, options globais, convenções de saída e cada command com argumentos, efeitos, recusas e exemplos.
- [tui.md](tui.md): Início, módulos, teclas e o módulo WSL com as ações de distro e de host.
- [mcp.md](mcp.md): tools, resources e prompt, com a tool `wsl_distro`, a entrada, a saída e os limites de cada um.
- [configuration.md](configuration.md): `settings.json`, recibos e trava do WSL, `credentials.json` e variáveis de ambiente.
- [exit-codes.md](exit-codes.md): tabela de exit codes, os códigos de cada command e como tratá-los no PowerShell.
- [troubleshooting.md](troubleshooting.md): sintoma, causa, comando e exit code das falhas do host e das distros.
- [migration.md](migration.md): onde ficam os restos do SetupVibe 1 no host e nas distros e qual edição os migra.

## Documentação embutida

O `{{bin}} --skill` e o `{{bin}} docs` imprimem a documentação embutida da edição, sem acesso ao repositório:

```powershell
{{bin}} --skill   # tudo
{{bin}} docs cli   # o CLI com a referência gerada
{{bin}} docs mcp --lang en   # o MCP em inglês
```

Os tópicos aceitos são `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory` e `reference`. O tópico `inventory` traz o único item da edição, `wsl`.

## Idioma

O código, os nomes de commands, options, chaves de configuração, campos do `--json` e as mensagens do binário são em inglês. Esta documentação existe em português do Brasil e em inglês. `SETUPVIBE_LANG`, ou `--lang` no `{{bin}} docs`, escolhem a versão embutida.

## Limites

Os testes do SetupVibe simulam o `wsl.exe`, o `dism.exe` e o PowerShell. Ligar os recursos do Windows, o pedido de reinício, o primeiro início do Debian, o formato do catálogo online, a exportação, a importação, a remoção, o preparo da Remote no convidado, a troca do `setupvibe.exe` pelo `upgrade` e a TUI no Windows Terminal só a máquina real confirma.

[Referência de comandos](../../../docs/comandos.md) · [Guia da edição WSL](../../../docs/edicoes/wsl/README.md)
