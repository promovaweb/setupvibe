#### Erros e casos-limite

- Servidor que não está em cluster: a leitura diz isso; a alta
  disponibilidade não vale; criar cluster e entrar são oferecidos.
- Cluster sem quórum: a leitura avisa; o Proxmox recusa as escritas e o
  erro chega inteiro.
- Senha escrita como valor de opção: recusada sem repetir o valor.
- Entrar num cluster: o nó que entra é o da conexão; ele não pode ter
  máquinas; a conexão cai durante a entrada, e o resultado diz para ler de
  novo depois; o token da conexão deixa de valer se o cluster não o tiver.
- Criar cluster num servidor que já está em um: recusado.
- Remover nó: só desligado, nunca o da conexão, nunca se tira o quórum, e
  com o nome digitado. Nó com máquinas: o plano avisa que a configuração
  delas se perde.
- Recurso de alta disponibilidade: a máquina precisa existir e não estar
  já na alta disponibilidade; modelo não entra.
- Estado pedido `stopped` ou `disabled`: o plano avisa que a máquina é
  desligada pela alta disponibilidade.
- Grupo em uso: a remoção é recusada com os recursos.
- Servidor em que os grupos foram trocados por regras: a leitura diz isso e
  os commands de grupo são recusados com o motivo.
- Opção de proxy com credencial: mascarada na leitura; definir um proxy com
  credencial é recusado (segredo em argumento).
- Token sem `Sys.Audit` ou `Sys.Modify`: a ação falha com a permissão que
  falta.

