# MVP: Agenda Clara

## Problema

Clínicas pequenas marcam consultas por telefone e caderno. A recepção perde
tempo confirmando horários e o cliente falta porque esquece.

## Público e papéis

| Papel | Quem é | O que precisa conseguir |
| --- | --- | --- |
| administrador | dono da clínica | configurar a clínica, convidar a equipe, ver a ocupação |
| recepção | quem atende o telefone | cadastrar clientes, marcar, remarcar e cancelar |
| profissional | quem atende o cliente | ver a própria agenda |
| cliente | quem é atendido | marcar e cancelar pelo link, sem conta |

## Modelo

SaaS por conta. Cada clínica é uma conta, com os dados isolados. Plano de
teste gratuito e um plano pago.

## Tecnologia

Laravel (PHP) com Inertia, React e Tailwind. Componentes shadcn, ReUI e
Kokonut UI, documentados no Storybook.

## Funcionalidades

- MVP-001 **Conta da clínica**: o dono cria a conta da clínica com e-mail e
  senha e confirma o e-mail.
- MVP-002 **Convite da equipe**: o administrador convida a equipe por e-mail e
  define o papel de cada pessoa.
- MVP-003 **Cadastro de clientes**: a recepção cadastra um cliente com nome,
  telefone e e-mail e o encontra depois pela busca.
- MVP-004 **Agenda da semana**: a recepção vê a agenda da semana por
  profissional e marca um horário livre para um cliente.
- MVP-005 **Remarcação e cancelamento**: a recepção remarca ou cancela um
  agendamento, com o motivo.
- MVP-006 **Agenda do profissional**: o profissional vê a própria agenda do
  dia no celular.
- MVP-007 **Agendamento pelo link**: o cliente escolhe um horário pelo link
  público da clínica.
- MVP-008 **Cancelamento pelo cliente**: o cliente cancela pelo link do
  lembrete até o prazo do plano.
- MVP-009 **Lembrete por e-mail**: o sistema envia o lembrete um dia antes,
  por e-mail.
- MVP-010 **Ocupação da semana**: o administrador vê a ocupação da semana por
  profissional.
- `[negócio]` Definir o preço do plano pago.

## Padrões adotados

| Assunto | Padrão | Motivo | Situação |
| --- | --- | --- | --- |
| Entrada | e-mail e senha, com confirmação de e-mail | funciona sem serviço externo | adotado |
| Recuperação | link de redefinição por e-mail | evita suporte manual | adotado |
| Papéis | administrador, recepção e profissional | pedido da pessoa em 06/12/2026 | trocado |
| Listagens | busca, filtro por situação, ordenação e paginação | lista cresce depressa | adotado |
| Telas | estados vazio, carregando e erro | o mockup mostra as três variações | adotado |
| Inquilinos | uma conta por clínica, dados isolados | um cliente nunca vê o dado do outro | adotado |
| Cobrança | fora da primeira versão | pede integração própria | adotado |

## Mapa de telas

| Tela | Rota | Papel | Funcionalidades | Variações |
| --- | --- | --- | --- | --- |
| Criar conta | `/register` | visitante | MVP-001 | padrão, erro de validação |
| Entrar | `/login` | todos | MVP-001 | padrão, erro |
| Equipe | `/team` | administrador | MVP-002 | padrão, vazia, convite pendente |
| Lista de clientes | `/customers` | recepção | MVP-003 | padrão, vazia, muitos, erro |
| Cadastro de cliente | `/customers/create` | recepção | MVP-003 | padrão, erro de validação |
| Agenda da semana | `/schedule` | recepção | MVP-004, MVP-005 | padrão, vazia, dia cheio |
| Minha agenda | `/my-day` | profissional | MVP-006 | padrão, vazia |
| Agendamento público | `/booking/{clinic}` | cliente | MVP-007 | padrão, sem horário, erro |
| Cancelamento | `/booking/cancel/{token}` | cliente | MVP-008 | padrão, fora do prazo |
| Ocupação | `/reports/occupancy` | administrador | MVP-010 | padrão, vazia |

MVP-009 não tem tela: é rotina com e-mail.

## Mapa de entidades

| Entidade | Campos principais | Relações | Estados |
| --- | --- | --- | --- |
| Conta | nome da clínica, plano | tem Usuários, Clientes e Agendamentos | teste, ativa, suspensa |
| Usuário | nome, e-mail, papel | pertence a Conta | convidado, ativo, inativo |
| Cliente | nome, telefone, e-mail | pertence a Conta; tem Agendamentos | ativo, inativo |
| Agendamento | início, duração, observação, motivo do cancelamento | de um Cliente; com um Usuário profissional | marcado, confirmado, cancelado, concluído |
| Lembrete | canal, enviado em | de um Agendamento | pendente, enviado, falhou |

## Fora da primeira versão

- Cobrança automática do plano.
- Lembrete por WhatsApp.
- Lista de espera.
