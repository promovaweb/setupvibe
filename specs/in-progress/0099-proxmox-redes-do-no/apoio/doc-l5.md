## O que documentar (spec 0099, já implementado)

Leia `setupvibe/specs/in-progress/0099-proxmox-redes-do-no/spec.md` e os
relatórios dos lotes 1 a 4 na mesma pasta. Em resumo:

- commands `proxmox network list`, `show`, `create`, `set`, `remove`,
  `apply` e `revert`, nas edições `remote`, `omarchy`, `linux` e `server`,
  com todas as opções e os padrões de cada uma (`--ports` e `--members` com
  vírgulas, o valor vazio que tira um campo, `--allow-management`,
  `--expect`);
- o que é cada tipo (interface física, bridge, bond e VLAN) em uma frase,
  para que serve uma bridge sem porta e uma bridge que aceita VLAN, os modos
  de bond aceitos, e o que aparece só para leitura (Open vSwitch e o que
  mais vier);
- as mudanças pendentes: criar, alterar e remover só gravam; nada vale até
  `apply` (ou o reinício do nó); `revert` descarta; a diferença mostrada é a
  do Proxmox e inclui o que foi mudado na interface dele; o `ifupdown2` para
  aplicar sem reiniciar;
- a trava da diferença: `pendingDigest` no plano e `--expect` na execução
  (opcional na CLI e na API, obrigatório no MCP), e, pela API, os dois
  planos que a web faz;
- a interface de gerência: como o SetupVibe a identifica, a marca na
  leitura, a remoção sempre recusada, `--allow-management` para alterar e
  para aplicar o que a toca, e o que acontece quando ela não é identificada;
- os limites achados nos fontes (relatório do lote 1): alterar uma interface
  reenvia os endereços atuais; interface com DHCP ou automática pede
  endereço fixo para ser alterada pela API; na conexão local a diferença vem
  da comparação dos arquivos do nó e, para outro nó do cluster, as
  pendências são desconhecidas e `apply` e `revert` recusam; sem o
  privilégio de SDN o Proxmox esconde bridges sem dar erro;
- as duas rotas de leitura (`/network` e `/network/:iface`), as cinco
  operações novas na API, as duas tools novas do MCP (de 83 para 85:
  `proxmox_network` e `proxmox_network_action`), a seção Rede na web e a
  tela da rede na TUI, com as teclas definidas pelo lote 4 (leia no
  relatório do lote 4 e em `shared/parity.ts`).

## Lista de pendências

Rode `(cd setupvibe && timeout 300 bun run docs:coverage --json < /dev/null)`
e zere todas as faltas. Elas ficam nos manuais `cli.md`, `mcp.md` e `tui.md`
de cada edição (`remote`, `omarchy`, `linux`, `server`, pt-BR e `en/`), no
mapa de comandos (`docs/comandos.md`, `docs/en/commands.md`,
`docs/comandos/README.md` e `docs/en/commands/README.md`) e onde mais o
relatório apontar. Se o `docs:catalog` gerar algum desses blocos, rode o
gerador do repositório em vez de editar o bloco à mão. Os testes
`shared/tests/docs-cli-reference.test.ts` e
`shared/tests/docs-mcp-reference.test.ts` precisam passar.

Atualize também, em pt-BR e en:

- a página de conceito `docs/conceitos/proxmox.md` e
  `docs/en/concepts/proxmox.md`: a rede do nó, a regra das mudanças
  pendentes, a proteção da interface de gerência, os privilégios do token
  (pela tabela do relatório do lote 1: a leitura não pede privilégio além do
  login, com a ressalva das bridges escondidas sem o de SDN; `Sys.Modify` em
  `/nodes/<nó>` para gravar, aplicar e descartar), com os papéis prontos que
  os contêm, e o que continua para as próximas versões, tirando dessa lista
  o que esta spec entregou ("criar bridges" sai; Open vSwitch e SDN entram).
  Confira cada privilégio e os papéis nos fontes públicos do Proxmox e
  registre no relatório o que divergir;
- um passo a passo curto: criar uma bridge interna sem porta para máquinas,
  conferir a diferença, aplicar e ligar a placa de uma VM nela (com
  `proxmox guest nic`, que já existe);
- o guia do usuário em `docs/user/`, onde ele trata das telas da web e da
  TUI, da API e do MCP, com as contagens de tools atualizadas;
- a seção de problemas: mudança que não valeu (falta aplicar), aplicar
  recusado por falta de `ifupdown2`, execução recusada porque as pendências
  mudaram desde o plano, mudança recusada por tocar a gerência, interface
  com DHCP que não aceita alteração, pendências desconhecidas na conexão
  local, bridge que não aparece (privilégio de SDN), porta já usada por
  outra bridge ou bond, segundo gateway padrão e a permissão que falta em
  cada operação.

Antes de escrever uma dica de permissão, confira no código
(`shared/tui/i18n.ts`, `web/src/i18n/web-messages.ts`,
`web/src/modules/proxmox/network-messages.ts` e as mensagens dos commands) o
que as telas dizem. Se uma dica das telas estiver errada ou incompleta,
descreva no relatório com arquivo e linha: o orquestrador corrige.

Nos exemplos, use endereços de documentação ou de rede privada (como
`10.0.1.1/24`) e nomes como `vmbr1` e `bond1`. Na edição Remote um teste
limita cada manual a um número de linhas: junte linhas afins sem tirar
informação, como o lote 5 das specs 0091 a 0098 fez. Uma opção de valor
vazio vai como `--opcao=`, porque o leitor de exemplos do teste descarta
aspas vazias.

