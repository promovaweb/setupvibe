## O que documentar (spec 0095, já implementado)

Leia `setupvibe/specs/in-progress/0095-proxmox-imagens-discos-placas/spec.md` e
os relatórios dos lotes 1 a 4 na mesma pasta. Em resumo:

- commands `proxmox image catalog`, `proxmox image download`,
  `proxmox image remove`, `proxmox guest disk add`,
  `proxmox guest disk remove`, `proxmox guest nic add`,
  `proxmox guest nic set` e `proxmox guest nic remove`, nas edições
  `remote`, `omarchy`, `linux` e `server`, com todas as opções e os padrões
  de cada uma;
- o download de ISO e de template por URL e de template pelo catálogo do
  Proxmox, baixado pelo próprio nó, com a espera da tarefa e o que acontece
  quando ela falha ou passa do prazo; URL com usuário e senha é recusada;
- a remoção de imagem, com o volume digitado;
- o disco novo de VM e o ponto de montagem novo de contêiner; a remoção que
  destaca e guarda o volume como disco sem uso, e a que apaga com o ID
  digitado; o disco de boot, o `rootfs` e o leitor de CD não saem;
- as placas de rede: acrescentar, alterar preservando o MAC e remover;
- a rota `GET /api/v1/proxmox/:connection/image-catalog`, as sete operações
  novas, as quatro tools do MCP (de 74 para 78: `proxmox_image_catalog`,
  `proxmox_image_manage`, `proxmox_guest_disk` e `proxmox_guest_nic`), a
  seção Imagens e os diálogos de disco e de placa na web, e as teclas novas
  na TUI.

## Lista de pendências

Rode `(cd setupvibe && timeout 300 bun run docs:coverage --json < /dev/null)`
e zere todas as faltas. Elas ficam nos manuais `cli.md`, `mcp.md` e `tui.md`
de cada edição (`remote`, `omarchy`, `linux`, `server`, pt-BR e `en/`), no
mapa de comandos (`docs/comandos.md`, `docs/en/commands.md`,
`docs/comandos/README.md` e `docs/en/commands/README.md`) e onde mais o
relatório apontar. Se o `docs:catalog` gerar algum desses blocos, rode o
gerador do repositório em vez de editar o bloco à mão. O teste
`shared/tests/docs-mcp-reference.test.ts` falha enquanto o `mcp.md` das
quatro edições, nos dois idiomas, não tiver as quatro tools.

Atualize também, em pt-BR e en:

- a página de conceito `docs/conceitos/proxmox.md` e
  `docs/en/concepts/proxmox.md`: imagens (catálogo, download e remoção),
  discos e placas, os privilégios a mais no token
  (`Datastore.AllocateTemplate`, `Datastore.AllocateSpace`,
  `Datastore.Audit`, `Sys.Audit`, `Sys.AccessNetwork` no download por URL,
  `VM.Config.Disk`, `VM.Config.Network` e `SDN.Use`), com os papéis prontos
  que os contêm, e o que continua para as próximas versões, tirando dessa
  lista o que esta spec entregou. Confira cada privilégio na documentação e
  nos fontes públicos do Proxmox, como o lote 5 da spec 0094 fez, e
  registre no relatório o que divergir da spec;
- o guia do usuário em `docs/user/`, onde ele trata das telas da web e da
  TUI, da API e do MCP, com as contagens de tools atualizadas;
- a seção de problemas: catálogo vazio (`pveam update` no nó), download que
  falha (endereço, soma de conferência, nó sem saída para a internet) ou
  passa do prazo, arquivo que já existe, armazenamento que não aceita o
  tipo, imagem em uso, disco que não pode ser removido, volume que ficou
  como disco sem uso, disco ou placa que só vale depois de reiniciar e
  placa alterada que cortou o acesso.

Antes de escrever uma dica de permissão, confira no código (`shared/tui/i18n.ts`,
`web/src/i18n/web-messages.ts` e as mensagens dos commands) o que as telas
dizem. Se uma dica das telas estiver errada ou incompleta, descreva no
relatório com arquivo e linha: o orquestrador corrige.

Na edição Remote um teste limita cada manual a um número de linhas: junte
linhas afins sem tirar informação, como o lote 5 das specs 0091 a 0094 fez.
Nos exemplos, `guests --type` aceita `qemu` ou `lxc`, e uma opção de valor
vazio vai como `--opcao=`, porque o leitor de exemplos do teste descarta
aspas vazias.

