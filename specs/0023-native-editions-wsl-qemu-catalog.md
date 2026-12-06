# 0023 Edições nativas, gestão de WSL e QEMU, packs e catálogo Promovaweb

Status: in_progress

## Goal

O roteiro de 30/11/2026 define cinco edições pelo lugar em que o programa roda: `remote`, `macos`, `windows`, `wsl` e `omarchy`. Hoje o binário registra Remote, Desktop, Server e Omarchy. Esta spec leva o CLI a reconhecer as cinco, com as operações escolhidas pela edição e pelo sistema hospedeiro. Desktop e Server continuam disponíveis para instalações anteriores.

## Behavior

O contrato de uso está em [docs/edicoes.md](../docs/edicoes.md) e o primeiro percurso em [docs/primeira-instalacao-edicoes.md](../docs/primeira-instalacao-edicoes.md). O Windows ganha um kit nativo e administra o WSL 2 pelo mesmo executável: instalar, escolher e administrar distros, e preparar a Remote dentro do Debian convidado. Na Omarchy, a TUI lista as máquinas do QEMU, e o pack visual pode ser removido preservando as alterações pessoais. O catálogo distribui ferramentas e skills por versão. As operações do MCP conferem edição, alvo e confirmação, e são recusadas no Windows Server.

## Design

O trabalho está na branch `feat/edicoes-nativas`, no [pull request #65](https://github.com/promovaweb/setupvibe/pull/65), em rascunho, que dá sequência ao #64. Antes de retomar, esta seção precisa descrever os arquivos novos e alterados a partir do diff da branch, e a Surface precisa listar cada command, screen e tool com os campos das tabelas do `CLISPEC.md`.

## Surface

- Adiciona as edições `macos`, `windows` e `wsl` ao registro. Os commands, as screens e as tools de cada uma entram nesta lista quando a Design for escrita a partir do diff.

## Tasks

- [ ] Descrever na Design e na Surface desta spec o que a branch `feat/edicoes-nativas` já traz `#termfy-docs`
- [ ] Edições `macos`, `windows` e `wsl` no registro, com a recusa no Windows Server `#termfy-cli`
- [ ] Gestão do WSL 2 pelo executável do Windows `#termfy-cli`
- [ ] Tela de máquinas do QEMU na Omarchy `#termfy-tui`
- [ ] Pack visual removível e catálogo de ferramentas e skills por versão `#termfy-cli`
- [ ] Conferência de edição, alvo e confirmação nas tools `#termfy-mcp`

## Tests

- [ ] Homologação num Windows 11 com WSL 2
- [ ] Homologação num desktop Omarchy com KVM
- [ ] O workflow recusa as operações de WSL no Windows Server

## Notes

- 2026-11-30: pull request #65 aberto em rascunho.
- 2026-12-05: spec aberta de forma retroativa a partir do pull request e de `docs/edicoes.md`, sem leitura do diff. O status é `in_progress` porque há código na branch; a homologação em Windows 11 com WSL e em Omarchy com KVM continua em aberto.
