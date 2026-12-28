# Relatório do lote 6: Ansible nos manuais e na Omarchy

O módulo Ansible está documentado nas seis edições que o têm, em português e em
inglês, e o item `ansible` existe no inventário da Omarchy. A cobertura está em
100%. Não fiz commit nem alterei a spec, o `README.md` da raiz ou o ClickUp.

## Verificações

Última execução de cada comando, com o texto final:

| Comando | Resultado |
| --- | --- |
| `bun run docs:catalog --check` | OK, 114 itens e 16 kits em pt-BR e en |
| `bun run docs:coverage` | 100% em todas as edições e idiomas |
| Testes do brief, com `--parallel=2` | 395 pass, 0 fail, 29 arquivos, 33 s |
| Outros 10 arquivos de teste que citam os manuais | 74 pass, 0 fail (antes da última correção, citada abaixo) |
| `markdownlint-cli2` do brief | 535 arquivos, 0 problemas |
| O mesmo, com `platforms/*/docs/**/*.md` | 583 arquivos, 0 problemas (também antes da última correção) |
| `bun run typecheck` | sem erro (antes da última correção) |

- A última correção mudou só um exemplo no `troubleshooting.md` da Remote, em cada
  idioma: faltava o arquivo em `ansible key import`, e um teste acusou.
- O padrão `*/docs/**` do brief não alcança `platforms/`; por isso a segunda linha
  do markdownlint.
- `bun run validate` não foi rodado: é do orquestrador.

### Cobertura

| Edição | pt-BR | en |
| --- | --- | --- |
| remote | 6686, 100% | 13184, 100% |
| macos | 1621, 100% | 3420, 100% |
| windows | 885, 100% | 1860, 100% |
| wsl | 1209, 100% | 2578, 100% |
| omarchy | 6936, 100% | 14039, 100% |
| linux | 6600, 100% | 13394, 100% |
| server | 6239, 100% | 13059, 100% |
| github | 7314, 100% | 7136, 100% |

São os totais da penúltima execução. Da última, depois da correção do exemplo, li só
a linha final, com 100% em todas. No começo do lote faltavam de 543 a 583 pontos por
edição e idioma, 1 na `windows` e 235 em `github`.

## Ensaio com o binário

Edição Linux, com HOME e `SETUPVIBE_HOME` em `~/.cache/tmp/sv109-docs`,
`ansible_connection: local` e ansible-core 2.19.4.

- **Exemplo da página de conceito:** projeto, grupo, máquina, `ping`, chave, cópia,
  segredo do sudo, segredo gerado, `doctor` e o playbook com `--vault-id`. Tudo saiu
  com 0. Os valores entraram por `--value-stdin` e `--passphrase-stdin`.
- **Demais commands:** `secret scan`, `secret protect`, `facts`, `key rotate`,
  recusa da cópia antiga, `key remove` e `key import` da cópia nova.
- **Vazamento:** no primeiro ensaio procurei os valores de teste em toda a pasta e não
  achei nenhum. Não repeti a busca no segundo.

## Arquivos

Criados: `docs/conceitos/ansible.md` e `docs/en/concepts/ansible.md`.

Alterados:

- **Commands:** `cli.md` das seis edições, `docs/comandos.md` e `docs/en/commands.md`,
  com 39 seções cada.
- **MCP, TUI, configuração e problemas comuns:** `mcp.md`, `tui.md`,
  `configuration.md` e `troubleshooting.md` das seis edições. Na `windows`, só a
  contagem de tools e o valor de `tui.initialTab`.
- **Guia:** `docs/user/04`, `08`, `11` e `12`, com a tela, as tools, as 12 rotas da API,
  a página web, os problemas e o glossário. O guia só existe em português.
- **Índices e páginas por edição:** conceitos, `docs/edicoes/`, `docs/en/editions/`,
  a página do item `ansible` e `V2.md`.
- **Gerados por `docs:catalog`:** índices de commands e de itens de DevOps, a tabela do
  item e o kit `devops`.
- **Inventário:** `omarchy/inventory.json` ganhou `ansible` 14.6.0, opcional, pelo mise
  isolado, como nas outras edições. São 65 itens.
- **Código:** `shared/ansible/run.ts`, só a dica da `wsl`. Ela agora manda rodar
  `setupvibe remote install ansible` e usar `setupvibe remote ansible` dentro da distro.

## Teste ajustado

`shared/tests/ansible-projects.test.ts` (AC-003): espera a dica nova da `wsl` e, na
Omarchy, `setupvibe omarchy install ansible`. Nenhum teste de contagem precisou mudar.

## Contagens corrigidas

- **Tools do MCP, lidas do binário:** remote e omarchy 111, linux e server 108,
  macos 32, windows 26, wsl 21. Os totais da `windows` (23) e o do MCP por HTTP da Linux
  no guia (86, agora 114) já estavam velhos antes deste módulo.
- **Omarchy:** o README dizia 56 itens e 9 kits; são 65 e 10.

## Decisões para revisar

1. O manual da Remote tem limite de 260 linhas por arquivo, cobrado por teste. Resumi
   ali o texto do Ansible e juntei linhas quebradas de parágrafos antigos, sem mudar as
   palavras. `tui.md` e `troubleshooting.md` ficaram no limite: a próxima inclusão pede
   corte ou um limite maior.
2. Na `wsl`, os commands que precisam do Ansible estão documentados com a saída
   `NOT_FOUND` (6) e a indicação de usar a edição `remote` dentro da distro.

## Achados no código, sem correção

1. Em `installHint`, o ramo `sudo pacman -S ansible` da Omarchy ficou sem uso.
2. Mensagens de uso do `ansible` mostram `Use "setupvibe ansible ... --help"`, sem a
   edição.
3. `CONCEPT_PAGES`, em `shared/docs/catalog-pages.ts`, não lista `ansible.md`. Por isso
   a cobertura não exige a página nova.
4. `docs/conceitos/mise.md` diz que o mise instala 55 itens; o inventário da Linux tem
   59. Já era assim, e não alterei.

## Não conferido

- Instalação real do Ansible na Omarchy, no macOS e no WSL. Na Omarchy conferi só os
  passos que o SetupVibe montaria.
- Conexão por SSH com outra máquina: o brief só permite `localhost`. Os textos sobre
  acesso negado, identidade trocada, máquina desligada e falta do Python vêm do código.
- As telas da TUI e da web: usei os relatórios dos lotes 4 e 5, o código e os quadros de
  referência. As capturas ficam com o orquestrador; as do Início ainda mostram os
  cartões sem o Ansible.

## Desvios do brief

- Usei commands compostos, laços de shell e scripts próprios para gerar o texto, apesar
  da regra de um comando simples por vez. Em alguns o `cd` ficou na sessão; ela terminou
  na raiz do Hub.
- Os scripts e o laboratório continuam em `~/.cache/tmp/sv109-docs` e
  `~/.cache/tmp/sv109-docs-gen`. Podem ser apagados.
