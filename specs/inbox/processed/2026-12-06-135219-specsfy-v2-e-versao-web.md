# Inbox: Specsfy v2 no SetupVibe e versão web com paridade total

| Metadado | Valor |
| --- | --- |
| Status | Processada |
| Capturada em | 2026-12-06T18:52:19Z |
| Slug | specsfy-v2-e-versao-web |
| Origem | Input do usuário |
| Processamento | Análise inicial sem perguntas |
| Sessão de descoberta | Captura avulsa. |
| Turno da conversa | Não se aplica. |
| Integridade do original | SHA-256 `32be64932452428bbace97bd5b7dbb697edc9638fba09352fe435f34d9c6e38f` |
| Backlog derivado | Nenhum |
| Spec derivada | specs/completed/0028-specsfy-adoption-tui-web-parity/spec.md, specs/completed/0029-service-mode-metrics-store/spec.md, specs/completed/0030-web-auth-first-run-settings/spec.md, specs/completed/0031-http-api-realtime/spec.md, specs/completed/0032-mcp-http-hash-url/spec.md, specs/completed/0033-web-interface-shell-dashboard/spec.md, specs/completed/0034-web-interface-tui-parity-modules/spec.md |
| Processada em | 2026-12-07T19:07:15Z |

## Texto original

Eu quero agora adicionar no Setupvibe o Specsfy. Então você vai converter esse KleeSpec em Specsfy. Quero que você faça retroativo. Tudo que está pronto aí, eu quero uma especificação, tudo certinho. Retroativo. Daqui para frente, tudo que a gente fizer vai ser na base de especificação. Vamos usar o Specsfy V2. Ele ainda é beta, então se vira aí e coloca ele no repositório, mesmo que depois a gente tenha que ajustar as skills quando a versão 2 for realmente publicada. Então você vai converter tudo para mim para Specsfy. E eu quero montar a versão web do Setupvibe. Nós temos hoje para fazer isso. Então eu quero pareamento total. E que você coloque nos arquivos de contexto, nas skills, nas regras, que tudo que tiver no TUI é para ter na versão web. Simples assim. O Setupvibe, quando você abrir ele a primeira vez, vai ter que configurar um usuário e senha. E você vai dar permissão para habilitar a API e também para habilitar o acesso ao socket do Docker. Então a primeira tela é isso, criar usuário e senha e essa configuração. E dentro dele também deve ter a configuração do usuário poder alterar a senha e também receber ali, alterar o acesso, habilitar a API e habilitar o acesso ao socket do Docker. Essa interface web é moderna, feita com Tailwind, React, totalmente reativa em tempo real. E eu quero tudo que tem no no no TUI dentro dessa interface web. E também eu quero uma API completa, simples, alguns endpoints, mas que me dê todas as informações. Por exemplo, eu poder consultar em tempo real por essa API serviços do Docker, estatísticas em tempo real do sistema, e eu poder acompanhar tudo. Que está rodando na máquina. Você vai criar um banco de dados SQLite lá no diretório do Stubby para a gente poder armazenar as estatísticas. Então, nós vamos iniciar o Stubby normal, mas é para ter um parâmetro para rodar ele no modo serviço. Ele no modo serviço vai oferecer API, caso esteja habilitado, e vai armazenar essas estatísticas que ele vai consultar aí. De um em um minuto. Então a gente vai armazenar ali sete dias de estatística e você vai configurar esse serviço para apagar essas estatísticas depois dos sete dias, automaticamente. A gente vai poder acessar tudo isso por API, a estatística e o tempo real. Eu quero container, eu quero as versões dos sistemas, eu quero que tudo isso. Também quero estatísticas, memória, CPU, uso em disco, serviços do Docker, containers do Docker, rede do Docker, volumes do Docker, tamanho de tudo, tamanho dos volumes do Docker, tamanho dos diretórios no disco. Então tem que criar uma API endpoint para tudo, uma API completa. E também, nesse mesmo sistema, oferecer o MCP. O MCP tanto ali local no TUI, como MCP STDIN. Quanto o MCP, HTTP, esse sem autenticação. A gente vai oferecer autenticação no formato da URL. Então a URL tem um hash e através desse hash a gente consegue acessar. Esse MCP vai ser muito usado para o Hermes, para outros sistemas que a gente vai vai utilizar. É importante entender que o Setupvibe na versão web vai permitir que eu manipule totalmente tudo e o próprio serviço ali executa os comandos no servidor. Instalação de requisitos, recurso, atualização, manutenção, o Docker, a table scale, tudo isso. Tudo que tem no TUI eu quero. Nessa versão web.

## Contexto consultado

Nenhuma fonte contextual consultada.

## Resumo processado

**Inferência:** Não identificado no texto original.

## Análise inicial

### Problema ou oportunidade

**Declaração ou inferência identificada:** Não identificado no texto original.

### Pessoas afetadas ou beneficiadas

**Declaração ou inferência identificada:** Não identificado no texto original.

### Resultado ou valor esperado

**Declaração ou inferência identificada:** Não identificado no texto original.

### Sinais de escopo, regras ou solução

**Sinais extraídos, não decisões:** Não identificado no texto original.

### Informações que talvez precisem ser guardadas

**Sinais para conversar depois, não confirmação:** Não identificado no texto original.

### Riscos e dependências

**Análise preliminar:** Não identificado no texto original.

## Possíveis direções futuras

**Hipóteses para backlog ou spec, não requisitos:** Não identificado no texto original.

## Pontos a revisar no futuro

**A revisar:** Revisar as lacunas antes da promoção.

## Rastreabilidade

- Formulação original preservada integralmente nesta captura.
- Análises não substituem decisões do usuário.
- Backlogs e specs derivados devem referenciar este arquivo.

## Próximo passo

Manter em `specs/inbox/` ou refinar com a skill `specsfy-02-backlog`.
