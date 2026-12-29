# Ansible

O Ansible configura vários servidores a partir de uma máquina. Você descreve num arquivo como cada servidor deve ficar, e ele entra por SSH e faz as mudanças, sem instalar nada permanente do outro lado.

O módulo Ansible do SetupVibe cuida do inventário, das variáveis, das senhas cifradas, da chave que as abre, do teste de conexão, do diagnóstico e da execução de playbooks e comandos avulsos com histórico. Ele funciona pelo CLI, pela TUI, pela interface web, pela API e pelo MCP, em todas as edições menos `windows`.

Os arquivos são os do próprio Ansible. Quem recebe o projeto sem o SetupVibe consegue usá-lo com `ansible-playbook`.

## Termos

| Termo | O que é |
| --- | --- |
| Projeto | A pasta com tudo: máquinas, variáveis, segredos e playbooks. O SetupVibe guarda só o nome e o caminho dela. |
| Playbook | O arquivo com o que deve acontecer nos servidores, como instalar um pacote ou copiar um arquivo. |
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
| Chave de cada ambiente | cofre do SetupVibe, em `~/.setupvibe/`, fora do projeto |
| Lista de projetos e histórico de execuções | `~/.setupvibe/service.db` |
| Callback interno do andamento | `~/.setupvibe/ansible/callbacks/` |
| Cópias feitas antes de trocar a chave | `~/.setupvibe/ansible/backups/` |

Um segredo ocupa dois lugares. O valor cifrado vai para o `vault.yml` com o nome `vault_db_password`, e o `vars.yml` ganha `db_password: "{{ vault_db_password }}"`. No playbook você usa `db_password`, e quem lê o projeto vê que o segredo existe sem ver o valor.

## O que vai para o Git

| Vai para o Git | Nunca vai |
| --- | --- |
| `ansible.cfg`, inventário, variáveis e playbooks | a chave do ambiente |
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
| CLI | grava, gera, cifra e mostra um valor, só num terminal e com `--reveal`; cuida das chaves; executa playbooks e comandos avulsos |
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
| parte das máquinas falhou na execução | uma ou mais máquinas falharam ou ficaram fora do ar | resolva a causa e rode `ansible playbook retry <id>` para repetir só nelas |

## O que ainda não existe

- Instalar roles e coleções do Galaxy: use `ansible-galaxy`.
- Conferir o estilo dos playbooks com o `ansible-lint`.
- Editar o texto de playbooks pelo SetupVibe ou agendar execuções.

## Onde consultar

- Commands: [Remote](../../remote/docs/cli.md), [macOS](../../platforms/macos/docs/cli.md), [WSL](../../platforms/wsl/docs/cli.md), [Omarchy](../../omarchy/docs/cli.md), [Linux](../../linux/docs/cli.md) e [Server](../../server/docs/cli.md)
- Item do catálogo: [Ansible](../itens/devops/ansible.md)
- Tela e teclas: [A TUI](../user/04-a-tui.md)
- Interface web, API e MCP por HTTP: [Serviço, web, API e MCP por HTTP](../user/12-servico-web-api-e-mcp.md)
- [Documentação oficial do Ansible](https://docs.ansible.com/)

Voltar para os [conceitos](README.md).
