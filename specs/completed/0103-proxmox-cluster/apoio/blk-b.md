#### Erros e casos-limite

- Servidor que não está em cluster: a leitura diz isso; a alta
  disponibilidade não vale; criar cluster e entrar são oferecidos.
- Cluster sem quórum: a leitura avisa; o Proxmox recusa as escritas e o
  erro chega inteiro.
- Não há opção de senha: uma passada é recusada como opção desconhecida,
  sem repetir o valor.
- Entrar num cluster: o command nunca envia; o plano avisa que o nó não
  pode ter máquinas, que a conexão cai durante a entrada e que o token da
  conexão deixa de valer se o cluster não o tiver, e traz o `pvecm add`.
- Criar cluster e remover nó por token de API: recusados antes de qualquer
  requisição, com o `pvecm create` ou o `pvecm delnode`.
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
- Token sem `Sys.Audit`, `Sys.Modify` (opções) ou `Sys.Console` (alta
  disponibilidade): a ação falha com a permissão que
  falta.

