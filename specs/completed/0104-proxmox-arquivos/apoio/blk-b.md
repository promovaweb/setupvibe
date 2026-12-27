#### Erros e casos-limite

- Arquivo de vários gigabytes: lido e repassado em fluxo; o progresso vem
  dos bytes enviados; cancelar interrompe o envio.
- Conexão local: o envio não passa pela API; o arquivo é copiado para a
  pasta do armazenamento quando ele é de pasta, e recusado com o motivo
  quando não é.
- Arquivo que já existe no destino: recusado sem `--overwrite`.
- Extensão que não é de imagem, nome com barra ou `..`, armazenamento que
  não aceita o tipo, sem espaço livre: recusados antes do envio.
- Soma de verificação que não bate: o Proxmox recusa e apaga o arquivo; o
  erro chega inteiro.
- Modelo: id em uso, volume que não é imagem de disco, armazenamento de
  destino que não aceita discos, ponte que não existe: recusados antes.
  Passo que falha no meio: o resultado diz o que ficou feito e o command
  que termina.
- Imagem de disco removida depois de criado o modelo: o modelo segue, o
  disco foi copiado.
- Snippets por token de API: a lista e a remoção; ler e gravar dizem o
  caminho no nó e o motivo. Sem `Datastore.Allocate` a lista vem vazia sem
  erro, e a leitura avisa.
- Snippet em uso por uma máquina: remover pede `--force`; sobrescrever
  pede `--overwrite` e o plano mostra as máquinas.
- Conteúdo com senha: mascarado na leitura; `--reveal` só na CLI, num
  terminal.
- `cicustom`: a parte `user` substitui o usuário, a senha e as chaves
  gerados, e o plano avisa; o volume precisa existir e ser um snippet.
- Token sem `Datastore.AllocateTemplate` ou `VM.Allocate`: a ação falha com
  a permissão que falta.

