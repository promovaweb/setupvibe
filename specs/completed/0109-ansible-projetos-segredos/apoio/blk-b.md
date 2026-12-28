#### Erros e casos-limite

- Ambiente: cada pasta ou arquivo sob `inventory/` (ou `inventories/`) é um
  ambiente; um projeto com um inventário só tem o ambiente `default`; o
  `inventory` do `ansible.cfg` vale quando existe.
- Pasta do projeto que sumiu: o cadastro continua, com o aviso, e pode ser
  apontado para outro lugar.
- Caminhos: tudo que é lido ou escrito fica dentro da pasta real do projeto;
  um link para fora é recusado.
- Edição: preserva comentários, ordem, aspas e formato; o arquivo só é
  gravado depois de uma conferência com o `ansible-inventory`; escrita
  atômica, com as permissões do arquivo.
- Segredo com valor de várias linhas, como uma chave privada: aceito pela
  entrada padrão, sem perder a quebra final.
- Projeto com um arquivo cifrado inteiro em vez de `vault.yml`, ou com
  `!vault` na linha: lido e trocado onde está, sem mudar a organização.
- Projeto cifrado sem nome de ambiente (formato 1.1): a chave do ambiente é
  tentada; a escrita mantém o formato até a troca da chave.
- Nome que o Ansible espera (`ansible_become_password`, `ansible_password`):
  gravado como referência ao segredo, no escopo certo.
- Troca da chave interrompida: cópia antes, e volta completa na falha.
- Perda da chave: sem ela os segredos não abrem; gerar e trocar pedem uma
  cópia, e o diagnóstico lembra enquanto não houver exportação.
- Programa cliente da chave: um arquivo só do dono, na pasta de dados do
  SetupVibe, que chama o próprio binário; ele não entrega a chave a um
  terminal nem a um ambiente que não está cadastrado.
- Servidor SSH que mudou de identidade: nunca aceito sozinho.
- Serviço rodando como outro usuário: as ações usam o dono da pasta; se não
  der, o erro explica.
- Ansible antigo ou novo demais: o diagnóstico diz a faixa testada.

