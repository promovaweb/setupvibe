## O que documentar (spec 0096, já implementado)

Leia `setupvibe/specs/in-progress/0096-proxmox-midia-boot-mover-disco/spec.md` e
os relatórios dos lotes 1 a 4 na mesma pasta. Em resumo:

- commands `proxmox guest media`, `proxmox guest boot`,
  `proxmox guest disk move` e `proxmox backup job run`, nas edições
  `remote`, `omarchy`, `linux` e `server`, com todas as opções e os padrões
  de cada uma;
- a troca e a retirada de mídia de uma VM (leitor escolhido por `--drive`,
  `ide2` criado quando a VM não tem leitor, disco de cloud-init nunca
  tocado);
- a ordem de boot: leitura sem `--order`, gravação com `--order`, que vale
  no próximo início da VM;
- mover disco de VM e volume de contêiner para outro armazenamento do mesmo
  nó: o volume antigo fica como disco sem uso, `--delete-source` apaga
  depois da cópia, contêiner ligado é recusado;
- rodar agora um agendamento: um backup por nó, em sequência, com as
  opções do agendamento, o resultado por nó e a falha parcial;
- as quatro operações novas na API, `bootOrder` e `bootDevices` no detalhe
  do guest, as duas tools novas do MCP (de 78 para 80:
  `proxmox_guest_media` e `proxmox_guest_boot`), a ação `move` de
  `proxmox_guest_disk` e a ação `run` de `proxmox_backup_job_action`, os
  diálogos da web e as teclas novas na TUI.

## Lista de pendências

Rode `(cd setupvibe && timeout 300 bun run docs:coverage --json < /dev/null)`
e zere todas as faltas. Elas ficam nos manuais `cli.md`, `mcp.md` e `tui.md`
de cada edição (`remote`, `omarchy`, `linux`, `server`, pt-BR e `en/`), no
mapa de comandos (`docs/comandos.md`, `docs/en/commands.md`,
`docs/comandos/README.md` e `docs/en/commands/README.md`) e onde mais o
relatório apontar. Se o `docs:catalog` gerar algum desses blocos, rode o
gerador do repositório em vez de editar o bloco à mão. O teste
`shared/tests/docs-mcp-reference.test.ts` falha enquanto o `mcp.md` das
quatro edições, nos dois idiomas, não tiver as duas tools.

Atualize também, em pt-BR e en:

- a página de conceito `docs/conceitos/proxmox.md` e
  `docs/en/concepts/proxmox.md`: mídia, ordem de boot, mover disco e rodar
  agendamento, os privilégios a mais no token (`VM.Config.CDROM`,
  `VM.Config.Options`, `VM.Config.Disk`, `Datastore.AllocateSpace`,
  `VM.Backup`, `Datastore.Allocate` para a retenção, `Sys.Modify` em `/`
  para `bwlimit`, `ionice` e `performance`, e as opções que só `root@pam`
  pode usar), com os papéis prontos que os contêm, e o que continua para
  as próximas versões, tirando dessa lista o que esta spec entregou.
  Confira cada privilégio na documentação e nos fontes públicos do Proxmox
  e registre no relatório o que divergir da spec;
- o guia do usuário em `docs/user/`, onde ele trata das telas da web e da
  TUI, da API e do MCP, com as contagens de tools atualizadas;
- a seção de problemas: ISO que não aparece para a VM (está em outro nó),
  VM que volta ao instalador (mídia ou ordem de boot), ordem que só vale
  depois de reiniciar, disco que não move (contêiner ligado, snapshot com
  `--delete-source`, armazenamento que não aceita discos), volume antigo
  que ficou como disco sem uso, agendamento que falhou num nó e passou no
  outro, e backup que passou do prazo e continua no Proxmox.

Antes de escrever uma dica de permissão, confira no código (`shared/tui/i18n.ts`,
`web/src/i18n/web-messages.ts` e as mensagens dos commands) o que as telas
dizem. Se uma dica das telas estiver errada ou incompleta, descreva no
relatório com arquivo e linha: o orquestrador corrige.

Na edição Remote um teste limita cada manual a um número de linhas: junte
linhas afins sem tirar informação, como o lote 5 das specs 0091 a 0095 fez.
Nos exemplos, uma opção de valor vazio vai como `--opcao=`, porque o leitor
de exemplos do teste descarta aspas vazias.

