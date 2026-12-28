# Brief do lote 4 — spec 0109 (Ansible na web)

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

- **Segredo**: o valor de um segredo e a chave de um ambiente nunca vão em
  argumento, em variável de ambiente, em registro, em mensagem de erro nem
  em corpo de operação. Todo teste que envolve segredo procura o valor em
  tudo que o command produziu e no que o executor falso recebeu.

## O pedido

Os lotes 1 a 3 puseram o Ansible na CLI, na API e no MCP. Este lote cria o
módulo Ansible da web: a lista de projetos em `/ansible` e a página do
projeto em `/ansible/:project`, com as abas Máquinas, Segredos, Chaves e
Diagnóstico, mais mockup e Storybook. O dono do pedido quer **facilitar o uso
do Ansible e o cuidado com senhas**: cada tela diz o que está faltando e
oferece o próximo passo.

## As regras deste lote (leia duas vezes)

- **Nenhum valor de segredo na tela**, no endereço, no cache de leitura, no
  `localStorage` ou em mensagem. O campo de valor, chave ou frase é do tipo
  escondido, sem preenchimento automático, com rótulo próprio, e é esvaziado
  ao enviar, ao fechar e ao dar erro. Não existe botão de mostrar um valor já
  gravado: a tela oferece copiar o command `ansible secret show`.
- **Valor, chave e frase vão só pela rota própria** (tabela "Rotas para a
  web" do relatório do lote 3). Todo o resto vai por operação com plano,
  confirmação e andamento, como nas telas do Proxmox.
- **Toda escrita mostra a diferença do arquivo antes de confirmar**, com o
  `expect` do plano. Se o arquivo mudou por fora, a tela diz isso e oferece
  ler de novo.
- **Trocar e remover a chave** pedem o nome do ambiente digitado e dizem se
  nunca houve cópia, com o caminho para exportar antes. Depois de gerar ou
  trocar, a tela pede para guardar a cópia.
- **Edições sem Ansible ou sem serviço** não mostram o módulo.
- Sem biblioteca nova.

## Leia antes

1. A spec 0109: AC-024 a AC-026, FR-010, NFR-001 a NFR-003 e a seção 10
   inteira.
2. O relatório do lote 3 na mesma pasta: rotas, erros, operações do catálogo
   e formatos; e o do lote 2, "Formato das leituras".
3. `setupvibe/INTERFACE.md`, `setupvibe/DESIGNSYSTEM.MD` e
   `setupvibe/web/src/components/`.
4. O módulo que serve de modelo: `setupvibe/web/src/modules/proxmox/`
   (`ProxmoxPage`, `NodePage` com as abas na URL, `usePlannedForm`, o campo
   de nome digitado, `Meta`, uma `RemoveDialog`, e o formulário que manda
   segredo por rota própria), e `web/src/modules/tailscale/` como módulo
   menor.
5. Onde um módulo se registra: `web/src/app/modules.ts`, `App.tsx`
   (`onDemand`), `web/src/lib/{api,types,icons}.ts`, `web/src/i18n/`.
6. Mockup e Storybook: `mockup/routes.json`, `mockup/data/proxmox.ts`,
   `resources/js/pages/proxmox-node.tsx`, `resources/js/lib/mockup-shell.tsx`,
   `web/dev/preview.ts`, `web/tests/redesign-routes.json` (guarda o hash de
   `lib/api.ts`, `lib/types.ts` e `lib/operations.ts`), e os testes
   `web/tests/mockup-coverage.test.ts`, `storybook-coverage.test.ts` e
   `storybook-render.test.tsx`.

## Tarefas deste lote

T024 a T026 e T039 a T041 da seção 14.

1. Testes RED primeiro em `web/tests/modules/ansible.test.tsx`, com
   `// SPECSFY: AC-024`, `AC-025` e `AC-026`, pelo menos quatro casos por AC,
   um marcador por caso. Obrigatórios: a linha do projeto é link; aba e
   ambiente ficam na URL; nova máquina mostra a diferença antes de confirmar;
   testar conexão mostra o resultado por máquina, com falha parcial; o valor
   digitado vai pela rota própria e some da tela, do corpo das operações e do
   `localStorage`; gerar segredo não mostra valor; proteger um achado abre o
   plano; ambiente sem chave oferece gerar ou cadastrar; chave errada; trocar
   e remover chave com o nome digitado; arquivo mudado por fora; Ansible
   ausente com o command de instalação; pasta que sumiu. Espere dados com
   `findBy...`; dentro de `waitFor`, compare booleanos. Limite de 30000 ms
   nos casos de fluxo inteiro.
2. T039: `AnsiblePage.tsx` (tabela em largura total com ID, caminho,
   ambientes e estado das chaves; cadastrar e criar) e `ProjectPage.tsx`.
3. T040: os formulários de projeto, máquina, grupo e variável, e a ação
   separada de remover. Nome de variável que parece segredo leva ao
   formulário de segredo, com o nome preenchido.
4. T041: `SecretsTab`, `SecretDialog`, `KeysTab` e `DoctorTab`. Em Segredos,
   um resumo no alto (quantos, quantos faltam em outro ambiente, quantas
   senhas abertas) com a ação de cada um. Escolher uso geral, sudo ou SSH em
   linguagem simples. Em Diagnóstico, cada problema com a solução.
5. Textos em `web/src/modules/ansible/messages.ts` com `addWebMessages`, em
   português e inglês, prefixo `ans.`. Divida arquivo que passar de umas 400
   linhas.
6. Mockup e Storybook: dados determinísticos em `mockup/data/ansible.ts` com
   um projeto `infra` (produção e homologação, uns 6 servidores, exemplos de
   provedor sempre `staycloud`), um projeto sem chave e um com a pasta
   sumida; as respostas em `web/dev/preview.ts`; as telas do mockup; e
   stories de cada página, aba e diálogo, nos estados da seção 10.

Bundle: as páginas ficam atrás da carga sob demanda. O primeiro carregamento
tem limite de 400 KB em gzip e está no limite. Texto com `http://` ou
`https://` seguido de ponto reprova o teste do build.

Palavras: `web/tests/pin-wording.test.tsx` reprova "senha" e "password" fora
dos prefixos permitidos, e o prefixo `ans.` não está entre eles. Use
"segredo", "chave", "frase" e "valor". Para o uso no sudo e no SSH, diga
"segredo do sudo" e "segredo do acesso por SSH". Não toque nesse teste.

Acabamento, conferido pelo Hallmark neste projeto:

- Nenhum rótulo em maiúsculas nem com espaçamento entre letras.
- Nada de dados unidos por ponto mediano (`·`): use `Meta`.
- Fonte mono só em identificadores, caminhos, commands e números.
- Cores e fontes só pelos tokens de `web/src/styles/app.css`.
- Estado com símbolo, cor e palavra. Toda ação com nome acessível e foco.
- Reaproveite os componentes existentes antes de criar outro.
- Em 390 px, a árvore de grupos vira um seletor e as tabelas viram cartões,
  sem rolagem horizontal da página.
- Movimento parado com `prefers-reduced-motion`.

## Arquivos que você pode criar ou alterar

- `setupvibe/web/src/modules/ansible/` e
  `setupvibe/web/src/components/ansible/` (stories)
- `setupvibe/web/src/app/{App.tsx,modules.ts}`,
  `web/src/lib/{api,types,icons}.ts` e os arquivos de `web/src/i18n/`
- `setupvibe/mockup/routes.json`, `mockup/data/ansible.ts`,
  `resources/js/pages/ansible.tsx`, `ansible-project.tsx` e
  `resources/js/lib/mockup-shell.tsx`
- `setupvibe/web/dev/preview.ts`, `web/tests/modules/ansible.test.tsx`,
  `web/tests/modules/fixtures.ts`, `web/tests/harness.tsx` e
  `web/tests/redesign-routes.json`
- `setupvibe/INTERFACE.md`, para registrar os componentes criados
- testes existentes que quebrarem: ajuste o mínimo e liste cada um

Não toque em `shared/`, docs nem na spec. Se faltar um dado na API, anote no
relatório e siga com o que existe.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test web/tests/modules/ansible.test.tsx < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 500 bun test --parallel=4 web/tests < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 400 bun test shared/tests/web-build.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode o teste novo cinco vezes e
registre que não houve falha intermitente. O teste do build gera
`web/src/i18n/messages.gen.json`: se ele aparecer alterado, não o edite à
mão e anote no relatório.

## Revisão visual

Confira bordas, espaçamentos, margens, padding e tipografia em 1440, 1024 e
390 px, em todos os estados listados, pelo Storybook, pelo mockup ou pelo
preview (`bun run web/dev/preview.ts --port <porta livre> --state ready`).
Se subir um servidor, anote o PID e encerre só esse PID ao terminar.
Arquivos temporários de captura ficam em `$HOME/.cache/tmp/sv109-l4/` e não
precisam ser apagados. Registre no relatório o método, os estados
percorridos e os ajustes feitos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0109-ansible-projetos-segredos/relatorio-lote-4.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, a revisão visual, testes antigos ajustados, o que não foi
conferido e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 4 da 0109 (Ansible na web): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0109-ansible-projetos-segredos/relatorio-lote-4.md'
```
