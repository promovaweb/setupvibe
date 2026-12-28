# Brief do lote 5 — spec 0109 (Ansible na TUI)

Você é um subagente. O orquestrador (terminal `t5zj`) revisa, valida e cuida
de Git, release e ClickUp. Você não faz `git add`, commit, push, tag nem
nada no ClickUp, e não edita a spec.

## Regras de trabalho

- Pasta de trabalho: `/home/luizeof/hub`, a raiz do Hub. Não troque o
  diretório da sessão. Rode os comandos do SetupVibe em subshell:
  `(cd setupvibe && <comando>)`.
- Rode um comando simples por vez, sem laços nem arrays do shell.
- Só Bun e Node. Nada de Python.
- `/tmp` é memória nesta máquina: use `TMPDIR=$HOME/.cache/tmp` nos
  comandos de teste.
- Nunca rode a suíte inteira. Rode só os arquivos do lote, juntos e em
  paralelo num comando só, para terminar logo:
  `(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 600 bun test --parallel=4 <arquivo> <arquivo> < /dev/null)`.
- O `bun run validate` fica com o orquestrador. Você pode rodar
  `(cd setupvibe && timeout 900 bun run typecheck < /dev/null)`.
- Nunca encerre processos por nome (`pkill`, `killall`). Se subir um
  processo, encerre só o PID que você criou.
- Nunca use `rm` com variável ou curinga (`rm $X/*`, `rm -rf "$DIR"`): a
  guarda da máquina barra e abre um diálogo que ninguém vai responder.
  Apague por caminho literal, um arquivo por comando. Se algum comando for
  barrado, não insista: siga por outro caminho e anote no relatório.
- Código, nomes, mensagens da CLI e comentários em inglês, no padrão dos
  arquivos vizinhos.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

- Nenhum teste da suíte usa rede, SSH, o Ansible instalado, o `service.db`
  real, o cofre real nem a pasta `~/.setupvibe` real: use um executor falso
  com saídas gravadas e pastas temporárias. Para gravar as saídas, você pode
  rodar o Ansible desta máquina (core 2.19) numa pasta em
  `$HOME/.cache/tmp/sv109-lab`, só contra `localhost` com
  `ansible_connection: local`. Nunca aponte para outra máquina.
- **Segredo**: o valor de um segredo e a chave de um ambiente nunca vão em
  argumento, em variável de ambiente, em registro, em mensagem de erro nem
  em corpo de operação. Todo teste que envolve segredo procura o valor em
  tudo que o command produziu e no que o executor falso recebeu.

## O pedido

Os lotes 1 a 4 puseram o Ansible na CLI, na API, no MCP e na web. Este lote
cria a aba Ansible da TUI, com os mesmos dados e as mesmas ações. O dono do
pedido quer **facilitar o uso do Ansible e o cuidado com senhas**: cada parte
diz o que está faltando e oferece o próximo passo. Os manuais ficam para o
lote 6.

## As regras deste lote (leia duas vezes)

- **Valor escondido**: valor de segredo, chave e frase entram só em campo
  escondido, nunca aparecem no quadro, na dica, no erro, no registro nem no
  resultado, e saem da memória da tela ao enviar, ao fechar e ao dar erro. O
  valor chega à função do núcleo ou ao command pela entrada padrão, nunca por
  argumento. Use o caminho que a aba Proxmox usa para o segredo do token e a
  frase do cloud-init. A tela não mostra um valor já gravado: ela indica o
  command `ansible secret show`.
- **Toda escrita mostra o plano com a diferença do arquivo** antes da
  confirmação, depois o andamento e o resultado. Arquivo mudado por fora: diz
  isso e oferece ler de novo.
- **Trocar e remover a chave** pedem o nome do ambiente digitado e dizem se
  nunca houve cópia. Depois de gerar ou trocar, a tela pede para guardar a
  cópia.
- **Os números das outras abas não mudam.** A TUI tem dez teclas de número e
  Linux, Remote, Server e Omarchy já usam as dez. Em `keyedModules`, com mais
  de dez módulos, a aba Ansible é a primeira a ficar sem número, e só depois
  a Proxmox, como hoje. No macOS e no WSL ela pega o próximo número livre. A
  aba entra na lista depois de Proxmox. Um teste prova que cada número de
  cada edição abre a mesma aba de antes.
- **O cartão da Home** entra sem cortar os outros em 80x24. Ele lê só estado
  local (projetos cadastrados e chaves), sem chamar o Ansible.
- **Não roube tecla global** (número, `?`, `q`, `P`, `c`, `u` e as demais de
  `shared/parity.ts`). As maiúsculas `F`, `K` e `J` não chegam às telas.
- Edição sem Ansible não mostra a aba nem o cartão.

## Leia antes

1. A spec 0109: AC-027 a AC-029, FR-011, NFR-001 a NFR-004 e a seção 10.
2. Os relatórios dos lotes 2 a 4 na mesma pasta: formatos, operações e como a
   web resolveu os estados e os textos.
3. `/home/luizeof/hub/TUI.md` inteiro: é o padrão obrigatório. Rode a
   conferência do fim do arquivo antes de entregar.
4. Os modelos: `setupvibe/shared/tui/proxmox.ts`, `proxmox-dialog.ts`,
   `proxmox-form.ts`, `proxmox-access.ts` e `proxmox-access-forms.ts` (campo
   escondido e nome digitado), `proxmox-node.ts` (tela com partes), e os
   testes `shared/tests/tui-proxmox-access.test.ts` e
   `tui-proxmox-node.test.ts`.
5. Onde uma aba se registra: `shared/core/tui/screens/ids.ts` e `index.ts`,
   `shared/core/cli/commands/tui.ts`, `shared/core/config/settings.ts`
   (valores e descrição de `tui.initialTab`), `shared/tui/home.ts`
   (`bentoFor` e os cartões), `shared/tui/icons.ts`, `shared/tui/i18n.ts`,
   `shared/overview.ts` e `shared/parity.ts`. Procure `"proxmox"` em
   `shared/` para não esquecer nenhum.

## Tarefas deste lote

T027, T028, T029 e T042 da seção 14.

1. Testes RED primeiro em `shared/tests/tui-ansible.test.ts`, com
   `// SPECSFY: AC-027`, `AC-028` e `AC-029`, pelo menos quatro casos por AC,
   um marcador por caso. Obrigatórios: projetos com o detalhe do selecionado;
   nova máquina com a diferença antes da confirmação; testar conexão com
   falha parcial; segredos sem valor, com o que falta; o valor digitado não
   aparece em nenhum quadro, no command nem no registro; gerar segredo;
   proteger uma senha aberta; ambiente sem chave oferece gerar ou cadastrar;
   chave errada; trocar e remover com o nome digitado; exportar com frase;
   Ansible ausente com o command de instalação; nenhum projeto; pasta que
   sumiu; teclas na barra e na ajuda; mouse; números das outras abas
   preservados nas seis edições; teclas em `shared/parity.ts`. Textos
   conferidos por chave nos dois idiomas.
2. T042: `shared/tui/ansible.ts`, com `ansible-data.ts`, `ansible-forms.ts` e
   outros `ansible-*.ts` quando um arquivo passar de umas 700 linhas:
   - lista de projetos (ID, nome, caminho, ambientes, estado das chaves) e o
     projeto selecionado em quatro partes: Máquinas, Segredos, Chaves e
     Diagnóstico, com troca de ambiente;
   - Máquinas: grupos e máquinas, variáveis com a origem, criar, editar e
     remover máquina, grupo e variável, testar conexão e ler fatos;
   - Segredos: resumo (quantos, quantos faltam em outro ambiente, quantas
     senhas abertas), definir, gerar, remover e proteger;
   - Chaves: gerar, cadastrar, trocar, exportar, importar e remover;
   - Diagnóstico: cada problema com a solução;
   - projeto: cadastrar, criar e remover do cadastro;
   - estados: carregando, vazio, Ansible ausente, pasta sumida, chave ausente
     ou errada, erro com tentar de novo e falha parcial. Símbolo, cor e
     palavra em cada um.
3. O registro da aba e o cartão da Home, com os quadros da Home que mudarem.
4. Quadros de referência de projetos, máquinas, segredos e chaves em 80x24,
   100x30, 120x40 e 200x60, e as teclas em `shared/parity.ts`
   (`ANSIBLE_SURFACES`).

Textos em `shared/tui/i18n.ts`, em português e inglês, prefixo `ans.`. Não
repita uma chave que a web já usa com outro texto. Se o teste do build da web
reclamar de chave da TUI no pacote da web, siga `TUI_ONLY_KEYS`. Exemplos de
provedor usam sempre `staycloud`.

Casos com quadro grande ou muitos estados levam limite de 30000 ms no próprio
`test`: as máquinas do CI são bem mais lentas que esta. O CI também roda em
macOS e Windows: não dependa de caminho, usuário ou idioma desta máquina.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/tui/ansible*.ts` (novos), `home.ts`, `icons.ts`, `i18n.ts`
  e `shared/overview.ts`
- `setupvibe/shared/core/tui/screens/{ids,index}.ts`,
  `shared/core/cli/commands/tui.ts`, `shared/core/config/settings.ts`
- `setupvibe/shared/parity.ts`, só para as teclas e a aba
- `setupvibe/shared/tests/tui-ansible.test.ts` e os quadros em
  `shared/tests/tui-frames/`
- pequenos ajustes em `setupvibe/shared/ansible/*.ts` quando a tela precisar
  de uma função exportada; liste cada um no relatório
- testes existentes que quebrarem: ajuste o mínimo e liste cada um

Não toque em `shared/commands/`, `shared/service/`, `shared/mcp/`, web, docs
nem na spec. Um teste de manuais pode acusar a aba e o valor novo de
`tui.initialTab`: anote, porque os manuais são do lote 6.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-ansible.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 600 bun test --parallel=4 $(git ls-files 'shared/tests/tui*.test.ts' 'shared/tests/core/*tui*.test.ts' 'shared/tests/*overview*.test.ts' 'shared/tests/*parity*.test.ts') shared/tests/tui-ansible.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 400 bun test shared/tests/web-build.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode o teste novo cinco vezes e
registre que não houve falha intermitente.

## Revisão visual

Confira bordas, espaçamentos, margens, padding e tipografia nos quatro
tamanhos de referência e nos temas `terminal`, `night` e `day`, em todos os
estados, com nomes curtos e longos. Registre no relatório o método, os
estados percorridos e os ajustes feitos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0109-ansible-projetos-segredos/relatorio-lote-5.md`
com: arquivos criados e alterados, a tabela de teclas da aba (para os
manuais), o RED observado, cada comando rodado com o resultado, a revisão
visual, testes antigos ajustados, o que não foi conferido e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 5 da 0109 (Ansible na TUI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0109-ansible-projetos-segredos/relatorio-lote-5.md'
```
