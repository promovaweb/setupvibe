### 15. Ordem de execução

Um lote por vez, com o Claude Opus 5.6 em esforço médio:

1. Lote 1 (núcleo e CLI): T001 a T015 e T028 a T030.
2. Lote 2 (API e MCP): T016 a T021, T031 e T032.
3. Lote 3 (web, mockup e Storybook): T022 a T024 e T033 a T035.
4. Lote 4 (TUI): T025 a T027 e T036.
5. Lote 5 (manuais): T037.

T038 fica com o orquestrador, junto do commit e da release.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Specs 0090 a 0096 (módulo `shared/proxmox/`), publicadas até a
  `v2.0.0-dev.110`.
- Proxmox VE 8 ou superior para o uso real.

#### Riscos

- VM que sobe sem acesso por cloud-init errado → o plano mostra o valor
  atual e o novo, as chaves são conferidas e a configuração gerada pode
  ser lida antes de ligar a VM.
- Senha ou chave privada exposta → nenhuma superfície aceita senha, a
  chave privada é recusada sem eco e a configuração gerada sai mascarada.
- Perder a rede de uma VM em produção → a mudança só vale no próximo
  início, e o plano avisa.
- Não há servidor Proxmox nos testes → transporte injetado com respostas no
  formato da API; a conferência real fica devida.

#### Suposições

- O token da conexão tem `VM.Config.Cloudinit`, `VM.Config.Network`,
  `VM.Config.Disk` e `Datastore.AllocateSpace` para o que for usar. A
  lista vem da documentação da API e não foi conferida num servidor; o
  lote dos manuais confere nos fontes públicos do Proxmox.
- Os parâmetros das rotas de cloud-init seguem a documentação pública; o
  lote 1 confere nos fontes públicos e registra o que divergir.

### 17. Decisões

- **DEC-001**: esta spec cobre o cloud-init; console, redes do nó, cluster,
  usuários, firewall e Proxmox Backup Server vão para as seguintes.
- **DEC-002**: sem tabela nova — tudo é lido do Proxmox a cada chamada.
- **DEC-003**: nenhuma superfície define a senha do cloud-init. O acesso é
  por chave pública de SSH. `--clear-password` tira a senha gravada por
  fora, a leitura traz só `passwordSet` e a configuração gerada mascara a
  linha da senha.
- **DEC-004**: `--ssh-key` troca a lista inteira, como o Proxmox grava; a
  web e a TUI mostram a lista atual para editar.
- **DEC-005**: depois de gravar, o command regenera a imagem quando a VM
  tem a unidade — é o que a interface do Proxmox faz ao aplicar.
  `--no-regenerate` deixa para depois.
- **DEC-006**: remover a unidade apaga o volume dela sem confirmação
  digitada, porque a imagem é gerada de novo a partir dos campos, que
  ficam na configuração.
- **DEC-007**: `cicustom` e `citype` aparecem na leitura e não são
  gravados nesta spec: `cicustom` pede arquivos no armazenamento de
  snippets do nó.
- **DEC-008**: no MCP, as três escritas são ações de
  `proxmox_guest_cloudinit_action`, e a leitura e a configuração gerada
  ficam em `proxmox_guest_cloudinit`.
