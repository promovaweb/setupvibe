## O pedido

A spec 0097 acrescenta ao Proxmox o cloud-init das VMs. Os lotes 1 e 2
fizeram o núcleo, a CLI, a API e o MCP. Este lote faz a web. Leia
`relatorio-lote-1.md` e `relatorio-lote-2.md` na pasta da spec para ver os
formatos exatos das respostas e os nomes das opções.

## A regra da senha (leia duas vezes)

A web não tem campo para digitar a senha do cloud-init, em lugar nenhum
(PR-004, NFR-002, DEC-003). Quando `passwordSet` é verdadeiro, o
formulário diz que há uma senha gravada e oferece só o toggle "Tirar a
senha". A configuração gerada chega mascarada da API: mostre como veio.
Fixtures, stories e mockup usam `password: (oculta)`, nunca um valor que
pareça senha ou resumo criptográfico.

## Contratos que a web precisa seguir

- Leitura: o detalhe do guest traz `cloudInit` (nulo em contêiner):
  `drive` (`id`, `volume`, `storage`, ou nulo), `user`, `passwordSet`,
  `sshKeys` (`type`, `comment`, `fingerprint`, `key`: o texto público, nulo
  na chave que não deu para ler), `networks` (`net`, `bridge`,
  `configured`, `ip`, `gateway`, `ip6`, `gateway6`), `nameserver`,
  `searchdomain`, `upgrade`, `type`, `custom`, `pending` (lista de campos,
  ou nulo quando o Proxmox não informa) e `warning`. Os tipos de
  `web/src/lib/types.ts` ainda não têm `cloudInit`.
- Configuração gerada:
  `GET /api/v1/proxmox/:connection/guests/:vmid/cloudinit-dump?type=user|network|meta`,
  que devolve `connection`, `vmid`, `type` e `text`.
- Escritas por `POST /api/v1/operations`, com `args: ["<vmid>"]`:
  `proxmox guest cloudinit set` (opções `user`, `ssh-key` como lista,
  `no-ssh-keys`, `ip` e `ip6` como listas de `<placa>=<valor>`,
  `nameserver`, `searchdomain`, `upgrade` `on|off`, `clear-password`,
  `no-regenerate`; texto vazio em `user`, `nameserver` e `searchdomain`
  tira o campo; `net0=` tira o endereço da placa),
  `proxmox guest cloudinit drive` (`storage` e `drive`, ou `remove`) e
  `proxmox guest cloudinit regenerate`, no mesmo fluxo de plano e execução
  das specs 0091 a 0096.
- `--ssh-key` troca a lista inteira: o formulário abre com o texto das
  chaves atuais (`key`) e envia a lista toda quando ela muda. Lista vazia
  vai como `no-ssh-keys`. Chave gravada sem `key` (não deu para ler)
  aparece como aviso de que será perdida se a lista for alterada.
- Planos em `plan.data.plan`: `set` traz `changes` (`field`, `from`, `to`),
  `regenerates` e `warning`; `drive` traz `action` (`create` ou `remove`),
  `drive`, `storage`, `volume` e `warning`; `regenerate` traz `drive`,
  `pending` e `warning`. Resultados em `result.data`.
- Plano recusado pelo command chega como 201 com `status: "failed"`,
  `plan: null` e o erro em `result.error`: mostre a causa no diálogo e
  mantenha o formulário.
- `pending` pode estar incompleto (o Proxmox não lista a troca de um
  endereço que já existia): Regenerar imagem fica sempre disponível quando
  há unidade; o aviso aparece quando `pending` tem itens.
- Nenhuma dessas ações pede texto digitado de confirmação.

Se faltar um campo na API ou o contrato divergir do que está aqui, siga o
código dos lotes 1 e 2 e anote no relatório.

## Leia antes

1. `setupvibe/specs/in-progress/0097-proxmox-cloud-init/spec.md`: AC-022 a
   AC-024, FR-007, NFR-001, NFR-002 e a seção 10 inteira.
2. `setupvibe/INTERFACE.md`, `setupvibe/DESIGNSYSTEM.MD` e os componentes de
   `setupvibe/web/src/components/`.
3. O módulo que você amplia: `setupvibe/web/src/modules/proxmox/`
   (`GuestDetailPage.tsx`, `GuestMediaDialog.tsx`, `GuestBootDialog.tsx`,
   `GuestNicDialog.tsx`, `GuestDiskDialog.tsx`, `usePlannedForm.ts`,
   `useNodeRead.ts`, `RadioCards.tsx`, `Meta.tsx`, `model.ts`) e o teste
   `setupvibe/web/tests/modules/proxmox-media.test.tsx`.
4. `web/src/lib/api.ts`, `web/src/lib/types.ts`, o i18n da web,
   `web/tests/modules/fixtures.ts` e `web/tests/harness.tsx`.
5. Mockup e Storybook: `mockup/data/proxmox.ts`,
   `resources/js/pages/proxmox-guest.tsx`,
   `resources/js/lib/mockup-shell.tsx`, `web/dev/preview.ts`,
   `web/tests/redesign-routes.json` (guarda o hash de `lib/api.ts` e de
   `lib/types.ts`: atualize quando mudar esses arquivos) e os testes
   `web/tests/mockup-coverage.test.ts`, `storybook-coverage.test.ts` e
   `storybook-render.test.tsx`.
6. O relatório do lote 3 da spec 0096, em
   `setupvibe/specs/completed/0096-proxmox-midia-boot-mover-disco/relatorio-lote-3.md`.

## Tarefas deste lote

T022 a T024 e T033 a T035 da seção 14.

1. Testes RED primeiro em `web/tests/modules/proxmox-cloudinit.test.tsx`,
   com `// SPECSFY: AC-022`, `AC-023` e `AC-024`, pelo menos quatro casos
   por AC, um marcador por caso. Espere botões e dados com `findBy...` (as
   páginas do Proxmox carregam sob demanda). Dentro de `waitFor`, compare
   valores booleanos, não elementos. Anote o RED no relatório antes do
   código.
2. T033, `GuestCloudInitDialog.tsx`: abre por Editar, com os valores
   atuais. Campos: usuário; chaves públicas de SSH numa área de texto, uma
   por linha, com a contagem de chaves válidas e o erro ligado ao campo,
   que diz a linha com problema sem repetir o texto dela (texto com
   `PRIVATE KEY` diz que é chave privada); um grupo por placa, com o nome
   e a bridge dela, e dentro dele IPv4 (Sem configuração, DHCP ou Endereço
   fixo, com endereço no formato `192.168.1.20/24` e gateway) e IPv6 (Sem
   configuração, Automático, DHCP ou Endereço fixo); servidores de nomes;
   domínio de busca; o toggle "Atualizar pacotes no primeiro início"; e,
   com `passwordSet`, a linha da senha com o toggle "Tirar a senha". O
   botão de enviar libera só quando algo mudou e não há erro, e a operação
   leva só as opções que mudaram. Avisos do plano (VM ligada, sem unidade)
   aparecem no plano. VM sem placa: o grupo de rede explica que não há
   placa.
3. T034:
   - `GuestCloudInitSection.tsx`: a seção Cloud-init do detalhe da VM,
     depois dos discos e das placas, como lista de definições (unidade,
     usuário, senha: "definida" ou "sem senha", chaves com a contagem e,
     abaixo, tipo e comentário de cada uma, rede de cada placa, DNS,
     domínio, atualização de pacotes e, quando existem, tipo e arquivos
     próprios), com as ações no cabeçalho da seção: Editar, Ver
     configuração, Regenerar imagem e Remover unidade com unidade;
     Adicionar unidade sem unidade, com o texto que explica que os campos
     ficam guardados e só chegam à VM com a unidade. Com `pending`, o
     aviso de mudanças que ainda não estão na imagem, citando os campos
     pelos rótulos da tela. `warning` da leitura aparece como aviso.
     Regenerar imagem usa o diálogo de plano das operações.
   - `CloudInitDriveDialog.tsx`: Adicionar (armazenamento em lista, só os
     do nó que aceitam `images`; sem nenhum, explica e não deixa seguir) e
     Remover (o plano mostra o volume e diz que os campos ficam).
   - `CloudInitDumpDialog.tsx`: Ver configuração, com as três leituras
     (Usuário, Rede, Metadados) em abas ou seletor acessível, o texto em
     fonte mono numa região que rola e recebe foco pelo teclado, carregando,
     erro com tentar de novo e o aviso quando a VM tem arquivos próprios
     (`custom`), que a configuração gerada não mostra.
4. T035: ligação em `GuestDetailPage.tsx` (a seção só em VM; o detalhe é
   relido depois de cada resultado), a leitura da configuração gerada em
   `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts` e os textos em
   `web/src/i18n/web-messages.ts` (português e inglês).
5. Mockup e Storybook: `cloudInit` em `mockup/data/proxmox.ts` (uma VM
   configurada, uma sem unidade, uma com pendências), as respostas e os
   planos novos em `web/dev/preview.ts` e uma story por componente novo,
   com as variantes que os testes de cobertura exigem
   (`GuestCloudInitSection`: configurada, sem unidade, com pendências;
   `GuestCloudInitDialog`: valores atuais, chave inválida, senha gravada;
   `CloudInitDriveDialog`: adicionar, remover, sem armazenamento;
   `CloudInitDumpDialog`: usuário, erro, com arquivos próprios).

Tamanho do bundle: as páginas do Proxmox carregam sob demanda
(`web/src/app/App.tsx`, `onDemand`). Os componentes novos precisam ficar
atrás dessas páginas; o primeiro carregamento tem limite de 400 KB em
gzip e está perto dele. Texto com `http://` ou `https://` seguido de ponto
reprova o teste do build: não escreva endereço em texto de interface.

Regras de acabamento, conferidas pelo Hallmark neste projeto:

- Nenhum rótulo em maiúsculas nem com espaçamento entre letras.
- Nada de dados unidos por ponto mediano (`·`): use o componente `Meta`.
- Fonte mono só em saída de programa, em identificadores e em números.
- Toda cor e toda fonte pelos tokens de `web/src/styles/app.css`.
- Toda ação com nome acessível, foco visível e diálogo com foco preso.
- Botão com texto visível tem o nome acessível igual ao texto visível.
- Erro de campo ligado ao campo por `aria-describedby`.
- Reaproveite os componentes do módulo e de `web/src/components` antes de
  criar outro.

Estados obrigatórios: sem unidade, com pendências, carregando
armazenamentos, sem armazenamento, erro de leitura, nada mudou, chave
inválida, plano, plano recusado, tarefa em andamento, tarefa com falha e
resultado.

