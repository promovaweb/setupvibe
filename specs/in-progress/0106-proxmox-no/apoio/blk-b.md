#### Erros e casos-limite

- Serviço essencial para a conexão (`pveproxy`, `pvedaemon`, `pve-cluster`,
  `corosync`, `sshd`): parar é recusado sempre; reiniciar e recarregar
  pedem `--allow-essential`, e o plano avisa que a conexão pode cair.
- Serviço que já está no estado pedido: dito, sem envio.
- Atualizar a lista com repositório de empresa sem assinatura: a tarefa do
  Proxmox falha nesse repositório; o erro chega inteiro e o guia mostra o
  caminho.
- Guia de instalação: nunca instala; mostra os pacotes, o kernel novo, as
  máquinas ligadas e o comando, e aponta o console do nó.
- DNS: até três servidores, IPv4 ou IPv6, e um domínio de busca; pedido
  igual ao atual não envia nada.
- Fuso: precisa existir na lista do sistema; a hora em si não é acertada à
  mão.
- Certificado vencido ou a menos de 30 dias: marcado na leitura.
- Registros: limite de linhas por pedido (padrão 100, máximo 5000), filtro
  por período (`15m`, `2h`, `1d`) e por serviço; segredos mascarados; nó
  sem `Sys.Syslog` no token: permissão negada com o privilégio.
- Tarefas: filtro por erro, tipo, usuário, período e limite; o registro de
  uma tarefa vem com as últimas linhas.
- Energia: nome do nó digitado; o plano lista as máquinas e os contêineres
  ligados e o que o Proxmox faz com eles (desliga, com o tempo de espera
  de cada um; com alta disponibilidade, migra ou congela conforme a
  política); reinício que tira o quórum é recusado sem
  `--allow-quorum-loss`; quando a conexão passa pelo nó, o command avisa e
  segue; o Proxmox não devolve tarefa para a energia em nenhum nó
  (DEC-009).
- Conexão local: reiniciar o nó reinicia a máquina onde o SetupVibe roda; o
  plano diz isso.
- Nó offline: as leituras falham com a causa, sem travar.
- Rota que não serve a um token ou privilégio diferente da documentação: o
  lote 1 confere nos fontes e registra.

