# Documentação do {{title}} para Windows

A edição `windows` prepara um kit nativo no Windows 11 x64 (build 22621 ou
mais nova) e gerencia as distros do WSL pelo módulo WSL. Rode
`setupvibe windows <command>` para escolher a edição naquela execução. Sem
edição salva, o binário no Windows usa `windows`.

O kit essencial tem PowerShell, OpenSSH Client, Git, Node.js LTS, TypeScript
7.0.2 e Tailscale. Os CLIs Promovaweb (`clickupfy`, `designfy`, `discordfy`,
`inboundfy`, `pagespeedfy` e `specsfy`) entram pelo npm quando você pede.
Git, Node.js e Tailscale vêm do WinGet ou, sem ele, do Chocolatey; o OpenSSH
vem da capability do Windows.

A edição também traz o item opcional `revios`, fora de todos os kits e nunca
incluído em `auto`, exportação ou "marcar tudo". Quando você pede e confirma
digitando `REVIOS`, o SetupVibe baixa o AME Wizard e o Playbook do ReviOS,
confere o SHA-256 dos arquivos e abre o AME Wizard para você revisar e aplicar
o Playbook por conta própria. O SetupVibe não desfaz a mudança: faça um backup
completo do computador antes de aplicar.

```powershell
{{bin}} init --dry-run
{{bin}} init --allow-elevation
{{bin}} install specsfy
{{bin}} doctor
```

O `init` só repara o que falta e adota o que já funciona. As operações de
administrador exigem `--allow-elevation`; a sessão da Tailscale fica pendente
até você entrar na tailnet.

## Mapa

- [cli.md](cli.md): cada command, com argumentos, options, saída, efeitos, permissões, recusas, limites e exemplos.
- [tui.md](tui.md): Início, os oito módulos, o módulo WSL, teclas e tema.
- [mcp.md](mcp.md): tools, resources e prompt, com entrada, saída, efeitos, recusas e exemplos.
- [configuration.md](configuration.md): `settings.json`, arquivos de estado, cofre e variáveis de ambiente.
- [exit-codes.md](exit-codes.md): tabela de exit codes e os codes de cada command.
- [troubleshooting.md](troubleshooting.md): sintoma, causa, comando e exit code das falhas que o binário trata.
- [migration.md](migration.md): passagem do `desktop.ps1` do SetupVibe 1 para a edição `windows`.

## Documentação no binário

```powershell
{{bin}} --skill
{{bin}} --skill cli
{{bin}} docs troubleshooting --lang pt-BR
```

O `{{bin}} --skill` e o `{{bin}} docs` aceitam `cli`, `tui`, `mcp`, `config`,
`exit-codes`, `troubleshooting`, `migration`, `inventory` e `reference`. O
tópico `inventory` é gerado do catálogo embutido e `reference` traz a
referência gerada do registry.

## O que só uma máquina real confirma

Os manuais descrevem o código. WinGet e Chocolatey, o UAC, o reinício pedido
pelo OpenSSH, o `doctor --repair-windows`, as permissões de arquivo, o npx
nativo das skills, o WSL real, `ssh copy-id` e `ssh test` contra um servidor e
o fluxo completo do `revios` (leitura do Registro, download das releases e
abertura do AME Wizard) ainda não foram provados num Windows 11 real.

## Idioma

Commands, options, chaves de configuração, campos do `--json` e mensagens do
binário são em inglês. Esta documentação existe em português do Brasil e em
inglês, com os termos técnicos preservados.

[Referência de comandos](../../../docs/comandos.md) · [Guia da edição Windows](../../../docs/edicoes/windows/README.md)
