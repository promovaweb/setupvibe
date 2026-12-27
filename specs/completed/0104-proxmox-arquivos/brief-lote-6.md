# Brief do lote 6 da spec 0104 (Proxmox: baixar imagem de disco por URL na web e na TUI)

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
- Nunca rode a suíte inteira com `bun test` puro. Rode por arquivo:
  `(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test <arquivo> < /dev/null)`.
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
- Nenhum teste usa rede, um servidor Proxmox real, o programa `pvesh`, o
  `service.db` real, o cofre real nem a pasta `~/.setupvibe` real. Use o
  transporte falso e os bancos temporários que os testes
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0103 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

A CLI, a API e o MCP baixam uma imagem de disco por URL
(`proxmox image download --kind disk`). Na web, o diálogo Baixar imagem
(`web/src/modules/proxmox/ImageDownloadDialog.tsx`) só oferece ISO e
template (`KINDS = ["iso", "template"]`). Este lote fecha a paridade: a web
e a TUI baixam imagem de disco por URL.

## Leia antes

1. `setupvibe/specs/in-progress/0104-proxmox-arquivos/spec.md` (FR-001,
   FR-007, FR-008 e a DEC-009) e os relatórios dos lotes 1, 3 e 4 na mesma
   pasta (decisão 4 do lote 1: um `.img` de disco precisa de `--filename`
   com a extensão do formato; `image-targets` diz quais armazenamentos
   aceitam o conteúdo `import`).
2. `web/src/modules/proxmox/ImageDownloadDialog.tsx`, `ImageUploadDialog.tsx`
   (como o envio já trata o tipo `disk`, os armazenamentos e o `.img`),
   `ImageSection.tsx`, os auxiliares que o diálogo usa (`kindOfFile`,
   `imageStorages`, `DownloadValues`) e os testes da web que cobrem o
   download de imagens.
3. `shared/tui/proxmox-hardware.ts` e `proxmox-files*.ts`: o formulário de
   download da tela das imagens e como o envio trata o tipo `disk`.
4. `setupvibe/INTERFACE.md`, `setupvibe/DESIGNSYSTEM.MD` e
   `/home/luizeof/hub/TUI.md`.

## Tarefas

1. Testes RED primeiro: pelo menos três casos novos com
   `// SPECSFY: AC-018` em `web/tests/modules/proxmox-files.test.tsx` (o
   tipo Imagem de disco aparece no diálogo de download; um endereço que
   termina em `.qcow2` escolhe o tipo sozinho e só oferece os armazenamentos
   que aceitam `import`; a operação enviada leva `kind: "disk"`; um `.img`
   pede o nome com a extensão do formato, com o erro ligado ao campo) e pelo
   menos três com `// SPECSFY: AC-021` em
   `shared/tests/tui-proxmox-files.test.ts` para o mesmo na TUI. Anote o RED
   no relatório.
2. Web: o tipo `disk` no diálogo de download, com a detecção pela extensão
   (`.qcow2`, `.raw`, `.vmdk`), os armazenamentos filtrados, a ajuda do
   campo e os textos em português e inglês (prefixo `pve.fl.` para os
   novos). Sem armazenamento que aceite o tipo: o estado que o envio já
   usa. Atualize a story e o mockup se os testes de cobertura pedirem.
3. TUI: o mesmo no formulário de download da tela das imagens, com os
   quadros de referência que mudarem regravados
   (`SETUPVIBE_UPDATE_PROXMOX_FRAMES=1`) e conferidos.
4. Se a API ou o núcleo recusarem algo que a tela precisa, anote no
   relatório; não mude `shared/proxmox/`, a API nem o MCP.

5. Três acertos pequenos, achados pelo lote dos manuais:
   - a descrição de `timeout` em `proxmox_files_action`
     (`shared/mcp/tools.ts`) sugere 1800 s também para criar o modelo, mas
     `image template` usa 600 s: corrija a descrição e o snapshot que a
     guarda;
   - a leitura mascarada mistura idiomas: `(oculta)` nas senhas (spec
     0097, `shared/proxmox/cloudinit.ts`) e `(private key hidden)` nas
     chaves (`HIDDEN_KEY` em `shared/proxmox/files.ts`). Troque o segundo
     por `(chave privada oculta)`, com os testes e a recusa de conteúdo
     mascarado acompanhando;
   - os manuais dizem que a janela Baixar da web não baixa imagem de disco
     por endereço (`docs/user/12-servico-web-api-e-mcp.md`, perto da linha
     570, e os trechos equivalentes em inglês e nos manuais das edições;
     procure com `git grep`). Com este lote ela baixa: corrija só essas
     frases e descreva o tipo novo no diálogo e na TUI.

## Arquivos que você pode criar ou alterar

- `setupvibe/web/src/modules/proxmox/ImageDownloadDialog.tsx`, os
  auxiliares de imagens do mesmo módulo, `files-messages.ts` e as stories
  desses componentes
- `setupvibe/mockup/data/proxmox.ts` e `web/dev/preview.ts`, só se preciso
- `setupvibe/shared/tui/proxmox-hardware.ts`, `proxmox-files*.ts` e
  `shared/tui/i18n.ts` (com `web/src/i18n/messages.gen.json`, que é gerado)
- `setupvibe/web/tests/modules/proxmox-files.test.tsx`,
  `shared/tests/tui-proxmox-files.test.ts`, os quadros em
  `shared/tests/tui-frames/` e os testes antigos que quebrarem (ajuste o
  mínimo e liste)
- `setupvibe/specs/in-progress/0104-proxmox-arquivos/relatorio-lote-6.md`

Nos manuais, só as frases do item 5. Em `shared/`, fora da TUI, só os dois arquivos do item 5 e seus testes. Não toque na spec.

Rode também, um por vez: `shared/tests/proxmox-files-write.test.ts`, `proxmox-files-mcp.test.ts`, `mcp-stdio-parity.test.ts`, `docs-coverage.test.ts`, `docs-mcp-reference.test.ts`, `remote-docs.test.ts` e `bun run docs:coverage`.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 600 bun test web/tests/modules/proxmox-files.test.tsx < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 600 bun test shared/tests/tui-proxmox-files.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 600 bun test shared/tests/tui-proxmox-hardware.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 600 bun test shared/tests/web-build.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 1500 bun test web/tests < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Um comando por vez, sem grupos em segundo plano, sem laços, sem comandos
encadeados e sem várias chamadas de ferramenta na mesma resposta.

## Relatório e aviso final

Escreva `setupvibe/specs/in-progress/0104-proxmox-arquivos/relatorio-lote-6.md`
com o RED, o que mudou, cada arquivo, o resultado de cada verificação da
última execução, o que não foi conferido e as dúvidas. Depois avise:

```bash
hc send t5zj 'Lote 6 da 0104 (Proxmox download de disco na web e na TUI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0104-proxmox-arquivos/relatorio-lote-6.md'
```
