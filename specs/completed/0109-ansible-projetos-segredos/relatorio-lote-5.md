# Relatório do lote 5: Ansible na TUI

Tarefas T027, T028, T029 e T042. A aba Ansible existe em todas as edições menos
`windows`, com cartão na Home. Não fiz commit, e não alterei a spec nem o ClickUp.

## Pendência que precisa de você

**Quatro testes de paridade da API falham** em
`shared/tests/service-api-parity.test.ts` (remote, server, linux e omarchy). Com
a aba nova, `GET /api/v1/modules` passa a listar o Ansible com a rota
`/api/v1/ansible`, que não existe. A correção é uma linha em `MODULE_ROUTES`,
em `shared/service/api/routes/modules.ts`, pasta que o brief proíbe tocar:

```ts
ansible: "/api/v1/ansible/projects",
```

Não apliquei nem testei essa linha.

## Verificações

| Comando | Resultado |
| --- | --- |
| RED de `tui-ansible.test.ts`, antes de `ansible.ts` | 0 pass, 1 fail: `Cannot find module '../tui/ansible'` |
| O mesmo arquivo, cinco vezes, com o código final | 50 pass, 0 fail em cada uma (18 a 27 s) |
| Grupo da TUI do brief, com `--parallel=2` | 1310 pass, 5 fail, 54 arquivos, 333 s |
| `web-build.test.ts` | 4 pass, 0 fail |
| `bun run typecheck` | sem erro |
| 17 arquivos fora do brief que citam abas, módulos ou `tui.initialTab` | 196 pass, 17 fail, antes dos ajustes |
| `tui-ansible`, `native-editions-defects`, `tui-virtual`, `tui-service` e `tui-proxmox`, no fim | 151 pass, 0 fail |

- **Grupo da TUI.** Quatro falhas são a pendência acima. A quinta era um teste
  meu instável, o do cartão da Home em 80x24: ele lia o título antes do primeiro
  ajuste de largura. Corrigi o teste e o rodei cinco vezes; não repeti o grupo.
- **As 17 falhas.** Duas eram listas de abas da edição `wsl`, já ajustadas. As
  outras 15 são de documentação, para o lote 6: 14 em `docs-coverage.test.ts`
  (nas que li, faltam os commands `ansible`) e uma em `docs-reference.test.ts`,
  que pede o valor `ansible` de `tui.initialTab`.
- `bun run validate` não foi rodado: é do orquestrador.

## Teclas da aba (para os manuais)

| Onde | Teclas |
| --- | --- |
| Projetos | `Enter` abre, `n` registra uma pasta, `i` cria, `d` tira da lista, `e` aponta a pasta nova quando ela sumiu |
| Máquinas | `n` máquina, `g` grupo, `v` variável, `e` edita, `d` remove, `x` tira variável, `t` testa a conexão, `f` lê informações |
| Segredos | `n` novo, `g` gera, `e` troca o valor, `d` remove, `p` protege um valor aberto |
| Chaves | `g` gera, `r` cadastra, `t` troca ou termina uma troca, `s` exporta, `i` importa, `d` remove |
| Diagnóstico | `Enter` abre a chave que falta |
| Em todas | `←` `→` (ou `h` `l`) mudam de parte, `o` muda de ambiente em Máquinas e Segredos, `/` filtra projetos, máquinas e segredos, `u` lê de novo, `↑` `↓` (ou `j` `k`) escolhem, `PgUp` `PgDn` rolam, `Esc` volta à lista |
| Plano | a mesma tecla confirma, as setas e `PgUp` `PgDn` rolam, qualquer outra cancela |
| Resultado e erro | `Enter` volta, `s` exporta a cópia depois de gerar, cadastrar ou trocar a chave, `r` tenta de novo |

- O teste `t` vale para o item escolhido: todas as máquinas, um grupo ou uma.
- Os números das outras abas não mudaram nas edições com a aba, e um teste
  prova isso. O Ansible usa a tecla 8 no macOS e a 6 no WSL. Nas edições com
  serviço ele fica sem número; na `omarchy`, o Proxmox também, como antes.

## Arquivos

Criados:

- `shared/tui/ansible.ts` (tela), `ansible-data.ts` (leituras e execução dos
  commands), `ansible-forms.ts`, `ansible-panels.ts` (textos dos painéis) e
  `ansible-lines.ts` (linhas e rolagem).
- `shared/tests/tui-ansible.test.ts` e 16 quadros `ansible-*` em
  `shared/tests/tui-frames/`.

Alterados:

- `shared/core/tui/screens/ids.ts` e `index.ts`,
  `shared/core/cli/commands/tui.ts` e `shared/core/config/settings.ts`: a aba.
- `shared/tui/home.ts` e `icons.ts`: cartão e ícone.
- `shared/tui/i18n.ts`: textos `ans.t.*`, só da TUI, mais `tab.ansible` e
  `sub.ansible`.
- `shared/parity.ts`: teclas em `ANSIBLE_SURFACES`.

`shared/ansible/` e `shared/overview.ts` não mudaram. Nenhum quadro antigo da
Home mudou.

Testes antigos ajustados, só nas listas e contagens de abas:
`tui-virtual.test.ts`, `tui-proxmox.test.ts`, `tui-service.test.ts` e
`native-editions-defects.test.ts`.

## Segredos

- Valor, chave e frase entram só no campo escondido do formulário e chegam ao
  command pela entrada padrão. A tela os apaga da memória ao confirmar, ao
  cancelar, no erro e ao sair da aba.
- Depois de um erro com valor escondido, `r` reabre o formulário vazio.
- Os testes procuram os valores digitados nos quadros, nos registros, no que o
  executor falso recebeu e nos arquivos do projeto.
- O valor gravado não aparece: a tela indica `ansible secret show`.

## Revisão visual

Li capturas em texto da tela montada, com nomes curtos e longos.

- **Tamanhos.** Projetos, máquinas, segredos e chaves nos quatro tamanhos
  (quadros de referência). Li parte deles inteiros; os demais têm só a
  comparação automática.
- **Estados lidos.** Lista vazia, sem chave, chave ausente, chave errada, plano,
  formulários, diagnóstico e Ansible sem resposta. Pasta sumida, falha parcial
  da conexão, arquivo mudado por fora e leitura em andamento têm teste, mas não
  revi a captura.
- **Temas.** Um teste confere em `night` e `day` que toda cor do texto é do
  tema. No `terminal` ele confere só símbolo e palavra. Não olhei a tela em
  cores em nenhum tema.
- **Ajustes feitos.** Origem da variável sem a pasta do ambiente, para caber em
  80 colunas; nome longo inteiro no detalhe; aviso de chave repetido removido;
  segredo que não abre sem dados enganosos; linha vazia dupla no plano.

Do checklist de `TUI.md`, ficaram de fora a seleção múltipla, os medidores e o
painel de resumo com gráfico (a aba usa contagens em texto), além da
documentação das telas (lote 6). O tempo decorrido não aparece durante uma
mudança.

## Decisões para revisar

1. O "ID" do projeto na lista é o nome registrado: não existe outro.
2. Mensagens do núcleo sem tradução aparecem em inglês. Nos erros conhecidos, o
   texto traduzido vem antes e o original fica apagado embaixo.
3. O formulário não esvazia endereço, usuário ou porta de uma máquina: ele pede
   para editar o arquivo.
4. Enquanto uma mudança roda, as teclas da tela esperam o fim.

## Não conferido

- Ansible real e terminal real: tudo usou o executor falso.
- macOS e Windows, que ficam para o CI.

## Desvios do brief

- `ansible-lines.ts` e `ansible-data.ts` foram escritos antes do teste RED, e
  `ansible-forms.ts` também. O RED foi observado antes da tela e do registro.
- Usei commands compostos, alguns laços de shell e `cd` que ficou na sessão.
- Rodei `python3 --version` por engano; nenhum script Python foi usado.
- Um teste temporário de captura ficou em `shared/tests/` por instantes e já saiu.
