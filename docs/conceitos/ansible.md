# Ansible

O Ansible configura vários servidores a partir de uma máquina. Você descreve num arquivo como cada servidor deve ficar, e ele entra por SSH e faz as mudanças, sem instalar nada permanente do outro lado.

O módulo Ansible do SetupVibe cuida do inventário, das variáveis, das senhas cifradas, da chave que as abre, do teste de conexão, do diagnóstico e da execução de playbooks e comandos avulsos com histórico. Também instala roles e coleções do Galaxy, procura módulos, confere e corrige os arquivos e cria playbooks a partir de modelos. Ele funciona pelo CLI, pela TUI, pela interface web, pela API e pelo MCP, em todas as edições menos `windows`.

Os arquivos são os do próprio Ansible. Quem recebe o projeto sem o SetupVibe consegue usá-lo com `ansible-playbook`.

## Termos

| Termo | O que é |
| --- | --- |
| Projeto | A pasta com tudo: máquinas, variáveis, segredos e playbooks. O SetupVibe guarda só o nome e o caminho dela. |
| Playbook | O arquivo com o que deve acontecer nos servidores, como instalar um pacote ou copiar um arquivo. |
| Módulo | O que faz uma tarefa do playbook, como instalar um pacote ou criar um usuário. |
| Role | Uma pasta com tarefas prontas para um assunto, que um playbook chama pelo nome. |
| Coleção | Um pacote com módulos e roles, como `community.general`. |
| Galaxy | O catálogo público de onde roles e coleções são baixadas. |
| Modelo | Um playbook pronto que o SetupVibe grava no seu projeto. |
| Ambiente | Um conjunto de máquinas separado, como `production` e `staging`. Cada um tem o próprio inventário, os próprios segredos e a própria chave. |
| Inventário | A lista de máquinas de um ambiente, com o endereço e a conta de cada uma. |
| Grupo | Um nome para várias máquinas, como `web` ou `db`. Uma máquina pode estar em mais de um. |
| Variável | Um valor com nome, como `http_port`. Vale para todas as máquinas do ambiente, para um grupo ou para uma máquina. |
| Segredo | Uma variável que ninguém deve ler no arquivo, como uma senha. O valor fica cifrado. |
| Chave | A senha que cifra e abre os segredos de um ambiente. O Ansible a chama de senha do Vault. |

## Onde cada coisa fica

`ansible project init ~/infra` cria estes arquivos:

```text
~/infra
├── ansible.cfg
├── .gitignore
├── inventory
│   └── production
│       ├── hosts.yml
│       └── group_vars
│           └── all
│               └── vars.yml
└── playbooks
```

| O que | Onde |
| --- | --- |
| Máquinas e grupos | `inventory/<ambiente>/hosts.yml` |
| Variáveis de todas as máquinas | `group_vars/all/vars.yml`, dentro do ambiente |
| Variáveis de um grupo ou de uma máquina | `group_vars/<grupo>/vars.yml` ou `host_vars/<máquina>/vars.yml` |
| Segredos, cifrados | `vault.yml`, ao lado do `vars.yml` do mesmo alcance |
| Roles e coleções que o projeto pede | `requirements.yml`, na raiz do projeto |
| Roles e coleções baixadas | `~/.ansible/roles` e `~/.ansible/collections`, ou as pastas do `ansible.cfg` |
| Chave de cada ambiente | cofre do SetupVibe, em `~/.setupvibe/`, fora do projeto |
| Lista de projetos e histórico de execuções | `~/.setupvibe/service.db` |
| Callback interno do andamento | `~/.setupvibe/ansible/callbacks/` |
| Cópias feitas antes de trocar a chave | `~/.setupvibe/ansible/backups/` |

Um segredo ocupa dois lugares. O valor cifrado vai para o `vault.yml` com o nome `vault_db_password`, e o `vars.yml` ganha `db_password: "{{ vault_db_password }}"`. No playbook você usa `db_password`, e quem lê o projeto vê que o segredo existe sem ver o valor.

## O que vai para o Git

| Vai para o Git | Nunca vai |
| --- | --- |
| `ansible.cfg`, `requirements.yml`, inventário, variáveis e playbooks | a chave do ambiente |
| `vault.yml`, porque está cifrado | o arquivo `.svkey` de uma cópia da chave |

O `.gitignore` criado pelo SetupVibe já exclui `.vault_pass*` e `*.svkey`. O `key export` também recusa gravar dentro de um repositório Git.

Guardar a chave junto dos arquivos seria deixar a porta trancada com a chave na fechadura: quem copia o repositório abriria tudo.

## Guarde uma cópia da chave

A chave nasce nesta máquina e só existe nela. Sem a chave, os segredos não abrem: nem o SetupVibe nem o Ansible conseguem recuperar os valores. Restaria criar outra chave e gravar cada senha de novo.

Por isso, exporte uma cópia logo depois de criar a chave. O arquivo sai cifrado por uma frase que você escolhe, com 12 caracteres ou mais. Guarde a frase num gerenciador de senhas e o arquivo em outro lugar, porque um não serve sem o outro. `ansible key list` mostra quando a última cópia foi feita.

## Do projeto novo à primeira conexão

O exemplo usa a edição Linux. Troque `linux` por `remote`, `macos`, `omarchy` ou `server`, conforme a sua máquina. No Windows, trabalhe com `remote` dentro da distro do WSL, porque o Ansible não roda no Windows.

Todo comando que muda algo mostra o plano e pergunta antes. Acrescente `--dry-run` para ver só o plano. Com um projeto e um ambiente, `--project` e `--env` são dispensáveis.

1. Instale o Ansible:

   ```bash
   setupvibe linux install ansible
   ```

2. Crie o projeto, com o ambiente `production`:

   ```bash
   setupvibe linux ansible project init ~/infra
   ```

3. Crie um grupo e ponha uma máquina nele. O endereço é o do seu servidor, como um VPS da StayCloud, e `deploy` é a conta que você usa nele:

   ```bash
   setupvibe linux ansible group add web
   setupvibe linux ansible host add web-01 --address 10.0.0.11 --user deploy --group web
   ```

4. Entre uma vez com `ssh` e confira a identidade do servidor. O Ansible recusa uma máquina que o seu SSH ainda não conhece:

   ```bash
   ssh deploy@10.0.0.11
   ```

5. Teste a conexão. `reached` quer dizer que o Ansible consegue trabalhar na máquina:

   ```bash
   setupvibe linux ansible ping
   ```

6. Crie a chave do ambiente e faça a cópia dela. O comando pede a frase num campo escondido:

   ```bash
   setupvibe linux ansible key generate
   setupvibe linux ansible key export --out ~/production.svkey
   ```

7. Guarde a senha do sudo da máquina. O valor também é digitado num campo escondido e nunca vai no comando:

   ```bash
   setupvibe linux ansible secret set --as become --host web-01
   ```

8. Crie um segredo aleatório para um serviço, sem precisar ver o valor:

   ```bash
   setupvibe linux ansible secret generate db_password --group web
   ```

9. Confira o projeto. O diagnóstico traz a solução de cada problema:

   ```bash
   setupvibe linux ansible doctor
   ```

Para ver um segredo depois, use `ansible secret show db_password --group web --reveal` num terminal.

## Um projeto que já existe

`project add` registra a pasta sem mudar nenhum arquivo:

```bash
setupvibe linux ansible project add ~/infra
```

Se ele já tem arquivos cifrados, cadastre a senha do Vault que a equipe usa. O SetupVibe só guarda a chave se ela abrir os arquivos:

```bash
setupvibe linux ansible key set --env production
```

Depois procure senhas em texto aberto:

```bash
setupvibe linux ansible secret scan
```

A lista traz o arquivo, a linha e o motivo, sem mostrar o valor. `secret protect` leva um deles para o arquivo cifrado e deixa a citação no lugar:

```bash
setupvibe linux ansible secret protect smtp_password --file inventory/production/group_vars/web/vars.yml
```

A coluna `IN GIT` diz se o valor já foi para o histórico do Git. Nesse caso, cifrar agora não basta, porque as versões antigas continuam lá. Troque a senha no serviço e grave a nova com `ansible secret set`.

## Levar para outra máquina

O projeto vai pelo Git, e a chave vai pelo arquivo exportado. Na máquina nova, com o repositório clonado e o arquivo `.svkey` copiado:

```bash
setupvibe linux ansible project add ~/infra
setupvibe linux ansible key import ~/production.svkey
setupvibe linux ansible doctor
```

O `key import` pede a frase e só guarda a chave se ela abrir os segredos do projeto. Apague o arquivo da máquina nova depois.

## Trocar a chave

Troque a chave quando alguém sai da equipe ou quando ela pode ter vazado:

```bash
setupvibe linux ansible key rotate --dry-run
setupvibe linux ansible key rotate --confirm-name production
setupvibe linux ansible key export --out ~/production-new.svkey
```

O SetupVibe cifra de novo todos os arquivos do ambiente, ou deixa tudo como estava se algo falhar. Se a troca for interrompida, a próxima execução termina o trabalho.

A cópia antiga da chave não abre mais os arquivos novos. Envie a mudança pelo Git e importe a chave nova nas outras máquinas. Se a chave vazou, troque também as senhas nos serviços: as versões antigas do repositório ainda abrem com ela.

## Rodar um playbook

O SetupVibe executa playbooks direto do projeto, usando a chave guardada no cofre sem pedir a senha do Vault. O caminho completo evita surpresas em produção:

1. **Ver os playbooks do projeto.** Lista os arquivos YAML com os plays e os alvos, sem chamar o Ansible nem conectar em nenhuma máquina:

   ```bash
   setupvibe linux ansible playbook list
   ```

2. **Inspecionar o playbook e conferir a sintaxe.** Mostra as máquinas alcançadas, as tarefas em ordem e as tags, e valida a sintaxe antes de abrir SSH:

   ```bash
   setupvibe linux ansible playbook show playbooks/site.yml --env production
   setupvibe linux ansible playbook syntax playbooks/site.yml --env production
   ```

3. **Simular e ler as diferenças.** Roda com `--check --diff` e mostra, por máquina, o que mudaria e o diff de cada arquivo, sem aplicar alterações. Se alguma tarefa desligar `check_mode`, o plano avisa e pede confirmação antes. Acrescente `--dry-run` para ver apenas o plano sem conectar:

   ```bash
   setupvibe linux ansible playbook simulate playbooks/site.yml --env production
   ```

4. **Executar e acompanhar.** Mostra o plano, pede confirmação (ou `--yes`) e transmite um evento por tarefa e máquina enquanto roda. Use `--diff` para ver as diferenças durante a execução, e `--limit`, `--tag`, `--skip-tag`, `--var` ou `--start-at` para recortar:

   ```bash
   setupvibe linux ansible playbook run playbooks/site.yml --env production --diff
   ```

5. **Cancelar se precisar.** Aperte `Ctrl+C` no terminal ou rode `ansible playbook cancel <id>` de outra aba, da TUI, da web ou do MCP. O SetupVibe confere o processo pelo PID e pelo carimbo de início, envia `SIGINT` (e `SIGTERM` se não encerrar no prazo) e grava o estado `cancelled` com o que já foi feito. O que já mudou no servidor antes do cancelamento não volta atrás.

   ```bash
   setupvibe linux ansible playbook cancel 0194b1a2-0000-7000-8000-000000000001
   ```

6. **Repetir só nas máquinas que falharam.** Quando uma máquina falha ou fica inalcançável, as outras seguem relatadas e você não precisa refazer o comando inteiro. O `retry` lê a execução original, monta o plano só para as que falharam (com as mesmas opções) e vincula a execução nova à anterior:

   ```bash
   setupvibe linux ansible playbook retry 0194b1a2-0000-7000-8000-000000000001 --dry-run
   setupvibe linux ansible playbook retry 0194b1a2-0000-7000-8000-000000000001 --yes
   ```

7. **Rodar um comando avulso.** Para checar ou reiniciar algo rápido sem escrever um playbook, use `ansible adhoc` (o módulo padrão é `command`):

   ```bash
   setupvibe linux ansible adhoc web --args uptime --dry-run
   setupvibe linux ansible adhoc web --module service --args "name=nginx state=restarted" --yes
   ```

8. **Consultar o histórico.** Toda execução, simulação e comando avulso fica registrada em `~/.setupvibe/service.db` com projeto, ambiente, opções, autor (`cli`, `session`, `key:<prefix>` ou `mcp`), início, fim, totais por máquina e eventos mascarados. Cada projeto guarda as 200 execuções mais novas; remover o projeto apaga o histórico dele:

   ```bash
   setupvibe linux ansible history list --project infra
   setupvibe linux ansible history show 0194b1a2-0000-7000-8000-000000000001
   ```

O andamento funciona só com o `ansible-core`, por um callback gravado em `~/.setupvibe/ansible/callbacks/`, sem exigir a coleção `ansible.posix` nem alterar nenhum arquivo do projeto. Se quiser rodar `ansible-playbook` por fora, continue usando `--vault-id production@~/.setupvibe/ansible/setupvibe-linux-client`.

## Roles e coleções do Galaxy

O [Ansible Galaxy](https://galaxy.ansible.com/) é o catálogo público de roles e coleções. É de lá que vem o que o Ansible não traz, como o módulo que liga o firewall do Ubuntu.

O projeto diz do que precisa no arquivo `requirements.yml`, na raiz. Assim, quem clona o repositório instala as mesmas coisas:

```yaml
collections:
  - name: community.general
    version: ">=11.2.1,<14.0.0"
roles:
  - name: geerlingguy.nginx
    version: "3.2.0"
```

O SetupVibe só instala o que está nesse arquivo. Para ter algo novo, acrescente ao arquivo e siga os passos:

1. Veja o que já existe e o que falta. `asked and missing` marca o que o projeto pede e ainda não foi instalado:

   ```bash
   setupvibe linux ansible galaxy list
   ```

2. Leia o plano e instale. O plano não usa a rede:

   ```bash
   setupvibe linux ansible galaxy install --dry-run
   setupvibe linux ansible galaxy install
   ```

3. Atualize quando quiser versões mais novas, dentro do que o arquivo permite:

   ```bash
   setupvibe linux ansible galaxy upgrade
   ```

4. Remova o que não usa mais. O arquivo fica como está, então apague também o pedido dele:

   ```bash
   setupvibe linux ansible galaxy remove community.docker --kind collection --dry-run
   ```

Na atualização, a pasta de uma role é apagada e baixada de novo. Não mude à mão uma role baixada: a mudança se perde. As suas próprias roles nunca são tocadas.

Uma role ou coleção roda com o acesso que você dá a ela nos servidores. Antes de pedir uma, veja quem publica e leia o código.

## Achar um módulo

Cada tarefa de um playbook usa um módulo. Para descobrir qual, procure pelo que você quer fazer. Os resumos estão em inglês, então procure em inglês:

```bash
setupvibe linux ansible module list --search firewall
setupvibe linux ansible module list --search "create user"
```

Depois veja as opções e os exemplos, com o nome completo:

```bash
setupvibe linux ansible module show ansible.builtin.user
```

O nome tem três partes: `ansible.builtin.user` é o módulo `user` da coleção `ansible.builtin`, que vem com o Ansible. A busca só encontra módulos de coleções instaladas. Se a coleção falta, a mensagem diz como instalar.

## Conferir e corrigir um projeto

O `ansible-lint` lê os arquivos e aponta erros e hábitos ruins, como uma tarefa sem nome. Ele é um item à parte:

```bash
setupvibe linux install ansible-lint
```

1. Confira o projeto. Nada é gravado nele, e nenhuma máquina é alcançada:

   ```bash
   setupvibe linux ansible lint run
   ```

2. Veja o que ele sabe corrigir sozinho. O plano traz a diferença de cada arquivo:

   ```bash
   setupvibe linux ansible lint fix --dry-run
   ```

3. Faça um commit do que você tem e aplique. Ou todos os arquivos do plano são gravados, ou nenhum:

   ```bash
   setupvibe linux ansible lint fix
   ```

4. Corrija à mão o que sobrou. Cada achado traz a linha e a regra.

A correção também reformata o YAML, mesmo quando você escolhe uma regra com `--rule`. Arquivos cifrados nunca são mudados.

Num script ou no CI, use `ansible lint run --strict`, que sai com 1 quando há o que corrigir. Sem um arquivo `.ansible-lint`, vale o perfil `basic`.

Passar na conferência não prova que o playbook faz o que você quer. Para isso, simule.

## Modelos prontos

Um modelo cria um playbook completo dentro do projeto. O arquivo passa a ser seu: leia, mude e guarde no Git.

| Modelo | O que faz |
| --- | --- |
| `vps-setup` | prepara uma VPS nova e fecha o acesso por senha e por root |
| `docker-host` | instala o Docker num servidor |
| `compose-app` | publica uma aplicação do Docker Compose |
| `backup-offsite` | envia backups para fora do servidor |
| `system-update` | atualiza os pacotes, uma máquina por vez |
| `team-access` | cria as contas e as chaves SSH da equipe e retira o acesso de quem saiu |
| `server-check` | confere disco, memória e serviços, sem mudar nada |

Os modelos atendem servidores Debian e Ubuntu. Em outro sistema, o playbook para sem mudar nada.

```bash
setupvibe linux ansible template list
setupvibe linux ansible template show server-check
setupvibe linux ansible template apply server-check --hosts web --dry-run
```

`template apply` só grava arquivos no projeto. Nada roda nos servidores até você executar o playbook. Ele também não sobrescreve um playbook que já existe.

## Preparar uma VPS nova

Uma VPS costuma chegar com o usuário `root` e uma senha. O modelo `vps-setup` cria uma conta sua, que entra só com a chave SSH, liga o firewall e as atualizações automáticas e depois fecha a entrada por senha e por `root`.

Você precisa de uma VPS com Debian ou Ubuntu, como uma da StayCloud, do endereço dela e da senha do `root`. O exemplo usa `203.0.113.10`: troque pelo seu. Faça tudo na máquina que você vai usar para administrar o servidor, porque é a chave dela que o modelo testa.

### O que muda no acesso

| | Antes | Depois |
| --- | --- | --- |
| Quem entra | `root` | `deploy`, ou o nome que você escolher |
| Como entra | senha ou chave | só a chave SSH |
| Como administra | direto como `root` | com `sudo` |
| Portas abertas | todas as que tiverem um serviço | a do SSH que você já usa, 80 e 443 |

A porta do SSH não muda.

### Passo a passo

1. Se ainda não tem uma chave SSH, crie uma. O arquivo que termina em `.pub` é a parte pública, a única que vai para o servidor:

   ```bash
   ssh-keygen -t ed25519
   ```

2. Autorize a chave no `root`. O comando mostra a identidade do servidor e pede a senha uma vez. Compare a identidade com a do painel da VPS, quando ele mostrar:

   ```bash
   ssh-copy-id root@203.0.113.10
   ```

3. Crie o projeto, se ainda não tem um, e cadastre a máquina num grupo:

   ```bash
   setupvibe linux ansible project init ~/infra
   setupvibe linux ansible group add servers
   setupvibe linux ansible host add vps-01 --address 203.0.113.10 --user root --group servers
   setupvibe linux ansible ping
   ```

4. Veja o que o modelo faz e pede:

   ```bash
   setupvibe linux ansible template show vps-setup
   ```

5. Leia o plano e crie o playbook. A chave pública vai inteira, entre aspas:

   ```bash
   setupvibe linux ansible template apply vps-setup --hosts servers --var "admin_public_key=$(cat ~/.ssh/id_ed25519.pub)" --dry-run
   setupvibe linux ansible template apply vps-setup --hosts servers --var "admin_public_key=$(cat ~/.ssh/id_ed25519.pub)"
   ```

   Para mudar o nome da conta, as portas ou o fuso, acrescente outros `--var`, como `--var admin_user=maria` ou `--var "extra_tcp_ports=[80,443,8080]"`.

6. Instale as coleções que o modelo usa. Ele já as acrescentou ao `requirements.yml`:

   ```bash
   setupvibe linux ansible galaxy install
   ```

7. Simule. Isso mostra o que mudaria, mas não testa o acesso novo, porque a conta ainda não existe:

   ```bash
   setupvibe linux ansible playbook simulate playbooks/vps-setup.yml
   ```

8. Deixe uma sessão de `ssh` aberta como `root`, por garantia, e execute:

   ```bash
   setupvibe linux ansible playbook run playbooks/vps-setup.yml
   ```

9. **Troque o usuário no inventário antes da próxima execução.** O `root` não entra mais, então o Ansible precisa usar a conta nova:

   ```bash
   setupvibe linux ansible host set vps-01 --user deploy
   setupvibe linux ansible ping
   ```

Com `reached` no `ping`, a VPS está pronta. O modelo `server-check` mostra como ela está.

### O que o modelo prova antes de fechar o root

O playbook só fecha a entrada antiga depois de provar a nova:

1. Abre outra conexão SSH com a conta nova, só com a chave, sem senha.
2. Usa o `sudo` nessa conexão e confere que virou `root`.
3. Grava a configuração nova do SSH, pede ao próprio SSH para conferir e só então a carrega. Se a conferência falha, o arquivo é removido e a entrada antiga continua.
4. Conecta de novo com a conta nova.

### Quando a chave está errada

Se a chave pública não é a da máquina onde você roda o comando, o passo 1 falha e o playbook para. **O `root` e a senha continuam funcionando**, então você não fica trancado para fora.

O que veio antes fica feito: o sistema atualizado, a conta criada e o firewall ligado. Para resolver:

1. Abra `playbooks/vps-setup.yml` e corrija `admin_public_key`.
2. Execute o playbook de novo, ainda com `root` no inventário.
3. Depois que ele terminar, apague a chave errada do arquivo `/home/deploy/.ssh/authorized_keys` do servidor. O playbook só acrescenta chaves.

### Senha no sudo

Por padrão, a conta nova usa o `sudo` sem senha, e quem tem a chave SSH dela administra o servidor. Proteja essa chave com uma frase.

Para exigir senha, crie os segredos `vault_admin_password_hash` e `vault_admin_password` antes do passo 8. Os dois são da mesma senha: um tem o hash dela e o outro, o texto. O plano do passo 5 mostra os comandos. Se só um existir, o playbook para sem mudar nada. Depois do passo 9, grave a mesma senha para o Ansible usar:

```bash
setupvibe linux ansible secret set --as become --group servers
```

## Por que segredo não vai em `--var` nem em `--args`

Os argumentos passados na linha de comando ficam visíveis na lista de processos do sistema (`ps`), no histórico do shell, no registro de operações da API e no histórico de execuções do SetupVibe. Passar uma senha, um token ou um cabeçalho `Authorization: Bearer` em `--var` ou `--args` vazaria esse valor nesses lugares.

Por isso o SetupVibe recusa nomes e valores que pareçam segredos em `--var` e em `--args`, sem repetir o valor na mensagem de erro. No lugar disso:

1. Guarde o valor cifrado no ambiente com `ansible secret set` (ou gere um aleatório com `ansible secret generate`):

   ```bash
   setupvibe linux ansible secret set api_token --group web
   ```

2. Cite o nome da variável no playbook (`{{ api_token }}`). O SetupVibe entrega a chave do ambiente ao Ansible pelo cliente interno e mascara qualquer valor de segredo como `(secret)` antes de emitir eventos, diferenças ou gravar no histórico.

## Quem pode ver o quê

| Onde | O que faz com segredos e chaves |
| --- | --- |
| CLI | grava, gera, cifra e mostra um valor, só num terminal e com `--reveal`; cuida das chaves; executa playbooks e comandos avulsos; mascara segredos nas diferenças de `lint fix` e recusa segredos em `template apply` |
| TUI e web | gravam e geram segredos, cuidam das chaves, executam com plano e confirmação e nunca mostram um valor guardado |
| API | recebe valores e chaves só com a sessão da interface web, em rotas próprias; a chave da API é recusada nelas; executa por operações com plano e confirmação |
| MCP | vê nomes, playbooks e histórico mascarado; simula (devolve só o plano) por padrão e exige `dry_run: false` com `confirm: true` para executar; nunca recebe nem mostra valor ou chave |

O MCP fica de fora dos valores porque tudo o que uma tool devolve entra na conversa do agente e pode ficar gravado lá.

## Problemas comuns

| O que aparece | Causa | O que fazer |
| --- | --- | --- |
| `Ansible is not installed` | falta o programa, ou ele não está no `PATH` | rode o comando de instalação da mensagem e abra outro terminal |
| `has no key in the vault` | a chave do ambiente não está nesta máquina | importe a cópia com `ansible key import`, ou cadastre com `ansible key set` |
| `does not open` ao cadastrar ou importar | a chave é de outro ambiente ou de antes de uma troca | peça a chave atual a quem a trocou; nada foi mudado |
| `Attempting to decrypt but no vault secrets found` | o Ansible encontrou segredos sem ter a chave | importe ou cadastre a chave; no `ansible-playbook`, passe `--vault-id` |
| `refused` no `ping` | o servidor não aceitou a conta ou a chave SSH | teste com `ssh` usando a mesma conta e corrija com `ansible host set` |
| a identidade SSH mudou | o servidor foi reinstalado, ou outro responde no lugar dele | confirme com quem cuida do servidor e só então rode o `ssh-keygen -R` da mensagem |
| a identidade SSH não é conhecida | você nunca entrou nesse servidor por esta máquina | conecte uma vez com `ssh` e confira a identidade |
| `down` no `ping` | máquina desligada, endereço errado ou porta fechada | confira se ela está ligada, o endereço e a porta |
| falta a senha do sudo | a conta precisa de senha para administrar a máquina | grave com `ansible secret set --as become --host <máquina>` |
| falta o Python | a máquina não tem o Python 3, que o Ansible usa | instale o pacote `python3` nela |
| `changed since the plan` | um arquivo mudou depois do plano | leia o plano de novo e repita |
| `Interactive playbooks are not supported` | o playbook usa `vars_prompt` ou `pause` sem duração | passe valores comuns com `--var` ou guarde segredos com `ansible secret set` |
| `cannot be passed with --var` ou `--args` | nome ou valor parece segredo na linha de comando | guarde o segredo com `ansible secret set` e cite a variável no playbook |
| `asked and missing` em `galaxy list` | o projeto pede algo que não está instalado | rode `ansible galaxy install` |
| `ansible-lint` não encontrado | ele é um item à parte do Ansible | rode `setupvibe linux install ansible-lint` |
| `template apply` diz que o playbook já existe | um modelo nunca sobrescreve um arquivo | edite o playbook, ou escolha outro nome com `--file` |
| `refused` depois do `vps-setup` | o inventário ainda usa `root`, que não entra mais | rode `ansible host set <máquina> --user deploy` |
| parte das máquinas falhou na execução | uma ou mais máquinas falharam ou ficaram fora do ar | resolva a causa e rode `ansible playbook retry <id>` para repetir só nelas |

## O que ainda não existe

- Instalar uma role ou coleção direto pelo nome: acrescente ao `requirements.yml` antes.
- Criar modelos seus.
- Editar o texto de playbooks pelo SetupVibe ou agendar execuções.

## Onde consultar

- Commands: [Remote](../../remote/docs/cli.md), [macOS](../../platforms/macos/docs/cli.md), [WSL](../../platforms/wsl/docs/cli.md), [Omarchy](../../omarchy/docs/cli.md), [Linux](../../linux/docs/cli.md) e [Server](../../server/docs/cli.md)
- Itens do catálogo: [Ansible](../itens/devops/ansible.md) e [ansible-lint](../itens/devops/ansible-lint.md)
- Tela e teclas: [A TUI](../user/04-a-tui.md)
- Interface web, API e MCP por HTTP: [Serviço, web, API e MCP por HTTP](../user/12-servico-web-api-e-mcp.md)
- [Documentação oficial do Ansible](https://docs.ansible.com/)

Voltar para os [conceitos](README.md).
