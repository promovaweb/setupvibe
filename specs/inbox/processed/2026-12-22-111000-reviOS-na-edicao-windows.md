# ReviOS na edição Windows

| Campo | Valor |
| --- | --- |
| Status | Processada |
| Origem | Pedido do Luiz no Claude Code |
| Capturada em | 2026-12-22 11:10 |
| Spec derivada | SPEC-0116: specs/completed/0116-windows-revios/spec.md |
| Processada em | 2026-12-29T10:35:01Z |

## Texto original

> adicione https://revi.cc/ ao Windows

## Pré-processamento

- revi.cc é o ReviOS, da equipe Revision: uma modificação do Windows voltada a
  desempenho, privacidade e remoção de componentes em segundo plano.
- O projeto se declara "100% Open Source", mas a página não nomeia a licença.
- Não existe instalador `.exe` ou `.msi`, nem pacote no winget, Scoop ou
  Chocolatey. A aplicação usa o AME Wizard com o Playbook `.apbx`, publicado
  em <https://github.com/meetrevision/playbook/releases/latest>.
- O AME Wizard tem duas origens citadas pelo site:
  <https://ameliorated.io/> e
  <https://github.com/Ameliorated-LLC/trusted-uninstaller-cli/releases/latest>.
- Sistemas: Windows 10 21H2 e 22H2; Windows 11 23H2, 24H2, 25H2, 26H1 e 26H2.
  A documentação pede um Windows limpo e atualizado.
- A documentação do projeto avisa que não se responsabiliza por danos e
  recomenda backup. A aplicação muda o sistema operacional e não tem remoção
  equivalente à dos outros itens.
- Lacuna para o backlog: o SetupVibe aplica o Playbook sozinho, só baixa o
  AME Wizard e o Playbook e abre o assistente, ou apenas cita o ReviOS na
  documentação da edição Windows.

## Escolha do Luiz (22/12/2026)

Baixar e abrir: item opcional da edição Windows, fora de todos os kits. Ele
baixa o AME Wizard e o Playbook mais recente, confere o hash e abre o
assistente. A pessoa aplica e revisa as opções. A verificação confere se o
Playbook foi aplicado. Rejeitados: aplicar o Playbook sem assistente e citar
o ReviOS só na documentação.
