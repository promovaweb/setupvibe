#### Erros e casos-limite

- VM sem unidade de cloud-init: os campos são gravados e ficam guardados;
  nada chega ao sistema até a unidade existir, e a leitura avisa.
- VM ligada: o cloud-init lê a imagem no início; o plano avisa que a
  mudança vale no próximo início.
- `ide2` ocupado por ISO ou disco: a unidade vai para a próxima posição
  livre, e o plano diz qual.
- Placa sem `ipconfigN`: aparece como sem configuração; o sistema da VM
  decide o que fazer com ela.
- Chave privada colada por engano: recusada sem repetir o texto na saída
  nem no registro.
- Senha já gravada no Proxmox: a leitura diz que existe; o valor e o
  resumo dela nunca aparecem.
- Remover a unidade: o volume é apagado e os campos continuam na
  configuração da VM.
- Proxmox anterior à rota de mudanças pendentes: a leitura segue sem a
  lista de pendentes, com aviso.
- Troca do endereço de uma placa que já tinha configuração: o Proxmox não
  a lista entre os pendentes; a leitura avisa que a lista pode estar
  incompleta.
- VM ligada com a unidade em `ide` ou `sata`: criar ou remover a unidade
  fica pendente até a VM parar, e o plano avisa.
- VM com `cicustom`: a configuração gerada não mostra os arquivos
  próprios, que são os que a VM recebe; a leitura avisa.
- Rede menor que `/8`: o Proxmox recusa, e o command recusa antes.
- Token sem `VM.Config.Cloudinit`, `VM.Config.CDROM` (unidade) ou
  `VM.Audit` (leituras): a ação falha com a permissão que falta.

