#### Erros e casos-limite

- Senha escrita como valor de opção: recusada sem repetir o valor.
- Usuário de realm que não guarda senha no Proxmox (`pam`, LDAP, OpenID):
  criar com senha e trocar senha são recusados com o motivo.
- Usuário e token da conexão em uso: não são removidos nem desligados, e a
  validade deles não é posta no passado.
- `root@pam`: não é removido nem desligado.
- Tirar uma permissão do usuário, de um grupo dele ou do token da conexão:
  pede `--allow-self`.
- Conexão local (roda `pvesh` como root): não há token a proteger; valem as
  proteções de `root@pam`.
- Papel que vem com o Proxmox: não é alterado nem removido.
- Papel em uso: a remoção é recusada com os caminhos onde ele é usado.
- Remover um usuário leva os tokens e as permissões dele; o plano lista.
- Token com privilégios separados e sem permissão própria: o resultado da
  criação avisa que ele ainda não pode nada e mostra o command de dar
  permissão.
- Segredo de token: aparece uma vez; se a pessoa perder, remove o token e
  cria outro.
- Privilégio desconhecido num papel: recusado com a lista dos aceitos.
- Token sem `User.Modify`, `Permissions.Modify` ou `Sys.Audit`: a ação falha
  com a permissão que falta.

