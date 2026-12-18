---
name: specsfy-00-mvp
description: Conduz a etapa de MVP do Specsfy 2.0 em três modos. Modo conversa, para sistema que começa do zero, orquestra a família specsfy-mvp-* (problem, audience, product, saas, market, pricing, technology, marketing, progress, document) para preencher .specsfy/mvp.json e gerar MVP.md com 37 seções marcadas, perguntando só o que direciona a aplicação e registrando padrões adotados. Modo codigo, para sistema que já existe, lê rotas, modelos, migrations, páginas e testes e preenche .specsfy/mvp.json e MVP.md com o que o sistema já faz. Modo dispensa grava mvp.mode skipped e segue para a especificação. Nos dois primeiros, numera as funcionalidades (MVP-001), monta o mapa de telas e o mapa de entidades, importa tudo como M01 e passa o projeto para a fase specification. Use logo depois do specsfy-setup em projeto novo, ou quando o projeto está na fase mvp. Não use para identidade visual de marca (specsfy-brand-*), refinar backlog importado (specsfy-02-backlog) ou escrever código.
---

# Etapa de MVP

Esta skill abre o projeto no Specsfy 2.0. Ela orquestra a família
`specsfy-mvp-*`, mantém `.specsfy/mvp.json` como fonte estruturada, consolida
`MVP.md` na raiz com as 37 seções marcadas (`<!-- specsfy:mvp:<id> -->`),
mapeia telas, entidades e funcionalidades numeradas (`MVP-NNN`), importa a
milestone `M01` com backlog e specs em rascunho e passa o projeto para a fase
`specification`.

## Preparação obrigatória

Antes de executar esta skill, carregue obrigatoriamente a skill `specsfy-setup`
na raiz do projeto. Em handoff automático, carregue-a de novo antes desta
etapa. Reutilize a raiz confirmada na conversa e não prossiga se o setup
apontar uma pendência.

Confira a fase e o idioma com `specsfy project show --project <raiz>` (tool
`project_show`). Leia `language` em `.specsfy/project.json` (`pt-BR` ou `en`;
padrão `pt-BR`) e produza todas as perguntas, resumos e o `MVP.md` nesse
idioma. Sem `.specsfy/project.json`, ofereça `specsfy project init` e siga só
com o aceite da pessoa. Com a fase diferente de `mvp`, informe em que fase o
projeto está e pare.

## Modo de interação

Modo de interação: `perguntas`.

- **Caminho principal (MCP):** use a tool MCP `questions_ask` sempre que
  estiver disponível. Ela grava a pergunta, as opções e a resposta em
  `.specsfy/questions/` de forma idêntica nos agentes de código e no painel web.
- **Reserva (terminal):** quando `questions_ask` não estiver disponível,
  aplique o `Contrato de perguntas numeradas` de `.specsfy/Spec.md` (uma
  pergunta por rodada, três ou mais opções numeradas, além das opções de
  escrever outra resposta, gerar outras opções e avançar, no idioma do
  projeto).

## Escolher o modo

Faça até duas perguntas no início, uma por vez, e só quando a resposta não
estiver em `.specsfy/project.json`, em `.specsfy/USER-PROFILE.md` ou na
conversa:

1. O sistema começa do zero ou já tem código?
2. Você quer fazer a conversa do MVP agora?

| Modo | Quando | Leia e siga |
| --- | --- | --- |
| `conversa` | sistema novo e a pessoa quer a etapa | [references/conversa.md](references/conversa.md) e [references/padroes-adotados.md](references/padroes-adotados.md) |
| `codigo` | sistema com código e a pessoa quer a etapa | [references/codigo-existente.md](references/codigo-existente.md) |
| `dispensa` | a pessoa não quer a etapa | a seção "Dispensa" abaixo |

Os modos `conversa` e `codigo` terminam com
[references/mapas.md](references/mapas.md), que descreve o mapa de telas, o
mapa de entidades, a numeração das funcionalidades e a importação.

## Especialistas da família `specsfy-mvp-*`

Orquestre cada domínio pela skill especialista correspondente. Cada uma grava
seus dados estruturados em `.specsfy/mvp.json`:

| Área | Skill | Foco |
| --- | --- | --- |
| Problema | `specsfy-mvp-problem` | dor concreta, perda, alternativa atual e hipótese principal |
| Público | `specsfy-mvp-audience` | segmento prioritário, papéis de conta/compra/sistema e até 3 personas |
| Produto | `specsfy-mvp-product` | proposta de valor, Identidade em palavras (aponta para Marca), jornada, escopo v1.0, `MVP-NNN` e fora do MVP |
| SaaS | `specsfy-mvp-saas` | multitenancy, isolamento, onboarding, ativação, assinatura, suporte e processos manuais |
| Mercado | `specsfy-mvp-market` | concorrentes diretos, indiretos e alternativas manuais com fontes |
| Preço e Números | `specsfy-mvp-pricing` | planos, custo mensal, clientes que cobrem os custos (Números) e cenários |
| Tecnologia | `specsfy-mvp-technology` | stack Laravel PHP / Laravel for Go / Laravel for Rust, Inertia React + Tailwind 4, componentes gratuitos, infra e IA |
| Marketing | `specsfy-mvp-marketing` | website, canais iniciais, lançamento assistido, métricas e plano de validação |
| Progresso | `specsfy-mvp-progress` | relatório somente leitura por área e próxima lacuna, sem abrir nova pergunta |
| Documento | `specsfy-mvp-document` | validação de `.specsfy/mvp.json` e geração de `MVP.md` com as 37 seções `<!-- specsfy:mvp:<id> -->` |

A identidade visual da marca (logo SVG, paleta, tipografia e manual) pertence à
área **Marca** (`specsfy-brand-*`), não a esta etapa. Aqui fica somente
**Identidade em palavras** (seção 10) apontando para Marca.

## Fluxo

1. Abra o tempo da etapa: `specsfy time start --scope mvp --project <raiz>`
   (tool `time_start`).
2. Se a pessoa pedir progresso ("mostrar progresso", "o que falta?"), delegue
   para `specsfy-mvp-progress` e não faça nova pergunta nesse turno.
3. Execute o modo escolhido orquestrando as skills `specsfy-mvp-*` até
   `.specsfy/mvp.json` cobrir os campos essenciais da versão 1.0.
4. Mostre à pessoa a seção `Padrões adotados` e pergunte se ela quer trocar
   algum. Cada troca atualiza `.specsfy/mvp.json`.
5. Monte os mapas e numere as funcionalidades conforme
   [references/mapas.md](references/mapas.md). Cada funcionalidade leva um
   título curto em negrito depois do número
   (`MVP-003 **Cadastro de clientes**: a recepção cadastra...`); ele dá o nome
   da spec importada. Para cada tela, indique os componentes principais de
   sistemas gratuitos de React + Tailwind (**shadcn/ui**, **ReUI**, **Kokonut
   UI** e similares com licença permissiva e origem registrada) adaptados ao
   tema do projeto.
6. Consolide o documento com `specsfy-mvp-document` para gerar e validar
   `MVP.md` na raiz a partir de `.specsfy/mvp.json` (com todas as 37 seções
   `<!-- specsfy:mvp:<id> -->` no idioma do projeto).
7. Importe: `specsfy milestones import-mvp --project <raiz>` (tool
   `milestones_import_mvp`). Confira os vínculos `mvp_links`: cada
   funcionalidade de desenvolvimento precisa de um item de backlog e de uma
   spec em rascunho.
8. Confira a cadeia: `specsfy trace map --check --project <raiz>` (tool
   `trace_map`). Elo solto apontado para item do MVP volta ao passo 5.
9. Feche o tempo: `specsfy time stop --scope mvp --project <raiz>`.
10. Passe a fase: `specsfy project phase specification --project <raiz>` (tool
    `project_phase`). Se recusar, resolva a pendência; não use `--force` sem
    pedido explícito.
11. Encerre com o resumo no idioma do projeto: funcionalidades, telas,
    entidades, Números (preço, custo mensal, ponto de equilíbrio), padrões
    adotados, link para a etapa de Marca (`specsfy-brand-*`) e qual é a
    primeira spec a refinar com `specsfy-02-backlog`.

## Dispensa

1. Confirme uma vez que a pessoa quer seguir sem a etapa.
2. Rode `specsfy project init --mvp skipped --project <raiz>` quando
   `project.json` ainda não existir. Com o arquivo já criado, rode
   `specsfy project phase specification --force --reason "MVP dispensado pela pessoa" --project <raiz>`.
3. Informe que a linha do tempo fica sem o percentual do MVP e que a etapa pode
   ser retomada depois com esta mesma skill.

## Commands

| Ação | Command | Tool MCP |
| --- | --- | --- |
| ver fluxo, fase e idioma | `specsfy project show` | `project_show` |
| iniciar o projeto | `specsfy project init --origin new\|existing --mvp interview\|code\|skipped` | `project_init` |
| formular pergunta estruturada | — | `questions_ask` |
| ler o código existente | `specsfy context inspect` | `context_inspect` |
| registrar o tempo | `specsfy time start --scope mvp`, `specsfy time stop --scope mvp` | `time_start`, `time_stop` |
| importar o MVP | `specsfy milestones import-mvp` | `milestones_import_mvp` |
| conferir os vínculos | `specsfy trace map --check` | `trace_map` |
| passar de fase | `specsfy project phase specification` | `project_phase` |

Não edite `project.json` nem `time.json` à mão; use os commands/tools do
binário. Os dados do MVP ficam em `.specsfy/mvp.json` e o documento consolidado
em `MVP.md`.

## Limites

- Pergunte só o que muda a aplicação (teto de 8 perguntas fechadas na
  entrevista inicial). O que tem padrão comum é adotado e registrado.
- Não invente funcionalidade no modo `codigo`: o que não está no código nem na
  resposta da pessoa não entra como `existente`.
- Não crie identidade visual, logo ou paleta aqui: encaminhe para a área
  **Marca** (`specsfy-brand-*`).
- Não escreva código, não crie tela e não refine spec: a etapa termina na
  importação da `M01`.
- Não mude um `MVP.md` já aceito sem confirmação explícita.
