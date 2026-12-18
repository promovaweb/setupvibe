# Padrões adotados sem pergunta

A skill adota estes padrões quando a pessoa não disse o contrário e registra
cada um em `adopted_defaults` no `.specsfy/mvp.json` (renderizado na seção 15
`<!-- specsfy:mvp:modules -->` do `MVP.md`), com o motivo, para ela trocar
depois. Um padrão trocado vira uma linha `trocado` (`swapped`), com a escolha
da pessoa.

## Para todo sistema

| Assunto | Padrão | Motivo registrado |
| --- | --- | --- |
| entrada | e-mail e senha, com confirmação de e-mail | funciona sem serviço externo |
| recuperação | link de redefinição por e-mail, com validade | evita suporte manual |
| sessão | sair de todos os aparelhos ao trocar a senha | protege conta compartilhada |
| papéis | `administrador` e `membro` | cobre a maioria dos casos na primeira versão |
| listagens | busca, filtro pelo estado principal, ordenação e paginação | lista cresce depressa |
| formulários | validação por campo, mensagem ao lado do campo, envio bloqueado enquanto grava | evita registro duplicado |
| telas | estados vazio, carregando e erro em toda tela | o mockup precisa das três variações |
| exclusão | confirmação antes de excluir e exclusão reversível nos cadastros principais | erro de clique não vira perda |
| datas e valores | fuso da conta, moeda em centavos | evita diferença de arredondamento |
| interface | Inertia React + Tailwind 4, responsiva do celular ao Full HD, temas claro e escuro, navegação por teclado | padrão único do Specsfy 2.0 |
| componentes | shadcn/ui como base, ReUI e Kokonut UI (e outros sistemas gratuitos de React + Tailwind com licença permissiva e origem registrada), todos com story | evita recriar primitivos do zero |
| visual | tema do projeto em `theme.css` (Tailwind 4) alimentado pela área Marca / Tema | o mockup nasce com a identidade visual do sistema final |
| auditoria | quem criou e quem alterou cada registro, com data | ajuda no suporte |

## Quando o modelo é SaaS

| Assunto | Padrão | Motivo registrado |
| --- | --- | --- |
| inquilinos | uma conta por cliente, com os dados isolados por conta | um cliente nunca vê o dado do outro |
| convite | o administrador convida membros por e-mail | a conta cresce sem suporte |
| plano | um plano gratuito de teste e um plano pago, com limite por conta | permite cobrar sem refazer o cadastro |
| cobrança | fica fora da primeira versão (operação assistida), com o plano trocado pelo administrador do sistema | cobrança automática pede integração própria |
| painel interno | área do dono do sistema para ver contas e planos | suporte precisa enxergar as contas |

## Quando é uso interno

| Assunto | Padrão | Motivo registrado |
| --- | --- | --- |
| inquilinos | uma só organização | não há outro cliente |
| cadastro | usuários criados pelo administrador, sem cadastro aberto | o acesso é da equipe |
| papéis | `administrador`, `gestor` e `operador` | reflete a hierarquia comum |

## Como registrar

```markdown
### Padrões adotados

| Assunto | Padrão | Motivo | Situação |
| --- | --- | --- | --- |
| Entrada | e-mail e senha, com confirmação de e-mail | funciona sem serviço externo | adotado |
| Papéis | administrador, recepção e profissional | pedido da pessoa em 10/12/2026 | trocado |
```

Um padrão que gera funcionalidade (entrada, convite, painel interno) entra
também na lista de funcionalidades, com número `MVP-NNN`, para virar spec.
