# Inbox: Temas de cor selecionáveis com Marinho padrão na web e na TUI

| Metadado | Valor |
| --- | --- |
| Status | Processada |
| Capturada em | 2026-12-09T17:46:22Z |
| Slug | temas-de-cor-selecionaveis-com-marinho-padrao-na-web-e-na-tui |
| Origem | Input do usuário |
| Processamento | Análise inicial sem perguntas |
| Sessão de descoberta | Captura avulsa. |
| Turno da conversa | Não se aplica. |
| Integridade do original | SHA-256 `0ffea2e909e2ade3c906f05ffd3e9120512fe24a839ab1bab2fbbd59e52dacf2` |
| Backlog derivado | BACKLOG-0005: specs/backlog/0005-color-themes.md |
| Processada em | 2026-12-09T17:53:12Z |
| Spec derivada | SPEC-0055: specs/completed/0055-color-themes/spec.md |

## Texto original

Na tela Configurações, a pessoa escolhe um tema de cores entre onze (marinho, petroleo, marca, monocromo, ambar, fosforo, floresta, oceano, ameixa, vinho, cobre). Padrão: Marinho (marinho profundo pouco saturado, chumbo nos detalhes, verde-limão como único destaque). O Petróleo atual continua como opção. Regras do Marinho: limão só no botão principal, foco, item ativo do menu, indicador ao vivo e primeira série dos gráficos; sucesso em verde-água #3DD6A3, separado do limão; no modo claro, textos e links em oliva #4D7C0F e o botão mantém o limão com texto marinho. O tema é independente do modo escuro/claro/sistema que já existe: tema = família de cores; modo = escuro ou claro dela. Paridade TUI e web: os onze temas também na TUI, em truecolor, com a mesma escolha. Mudar na web muda na TUI e o contrário. A escolha fica na configuração da máquina (settings do SetupVibe), uma chave nova, igual para todos os usuários; a API do serviço lê e grava. Contraste: texto normal >= 4,5:1 e controles >= 3:1 em todos os temas e modos; a spec exige um teste que confere isso. Hallmark: toda cor por token; o @theme atual vira os tokens do Marinho escuro e cada tema ganha blocos por atributo (data-palette e data-theme). Nenhuma cor literal nos componentes.

## Contexto consultado

Nenhuma fonte contextual consultada.

## Resumo processado

**Inferência:** Permitir escolher entre onze temas de cor na configuração da máquina, com Marinho como padrão, independente do modo escuro/claro/sistema, com paridade em truecolor na TUI e na web e contraste WCAG AA verificado por teste.

## Análise inicial

### Problema ou oportunidade

**Declaração ou inferência identificada:** Hoje a web tem apenas a paleta fixa Petróleo e a TUI usa paletas fixas Tokyo Night/Day separadas da web; quem administra a máquina não pode escolher o tema de cores nem ter a mesma identidade visual entre TUI e web.

### Pessoas afetadas ou beneficiadas

**Declaração ou inferência identificada:** Administrador da máquina na web e na TUI; pessoa que já usa a paleta Petróleo; pessoa com baixa visão ou tela de baixo contraste.

### Resultado ou valor esperado

**Declaração ou inferência identificada:** Identidade visual unificada entre TUI e web, Marinho como padrão sóbrio com destaque restrito, onze paletas selecionáveis preservando Petróleo, independência entre paleta e modo claro/escuro/sistema, e contraste AA garantido por teste.

### Sinais de escopo, regras ou solução

**Sinais extraídos, não decisões:** Declaração: 11 IDs (marinho, petroleo, marca, monocromo, ambar, fosforo, floresta, oceano, ameixa, vinho, cobre); cores em temas.json; Marinho padrão; limão restrito a botão principal, foco, item ativo do menu, indicador ao vivo e série 1; sucesso #3DD6A3; no claro textos/links #4D7C0F e botão limão com texto marinho; independente do modo escuro/claro/sistema; paridade TUI truecolor e web; chave nova em settings.json lida e gravada pela API do serviço; contraste >= 4,5:1 texto e >= 3:1 controles em todos os temas/modos; Hallmark tudo por token via data-palette e data-theme, @theme vira Marinho escuro.

### Informações que talvez precisem ser guardadas

**Sinais para conversar depois, não confirmação:** Declaração: nova chave na configuração da máquina (settings.json) guardando o ID do tema de cores, igual para todos os usuários, lida e gravada pela API do serviço.

### Riscos e dependências

**Análise preliminar:** Declaração: manter contraste AA (>= 4,5:1 texto, >= 3:1 controles) nos 11 temas em ambos os modos e zero cores literais fora dos tokens; Inferência: preservar modo terminal ANSI na TUI e evitar quebra em testes que assumiam Petróleo no @theme.

## Possíveis direções futuras

**Hipóteses para backlog ou spec, não requisitos:** Criar backlog e spec de temas de cor cobrindo settings/API, web (app.css, theme.ts, Configurações), TUI (theme.ts, style.ts, tela de configurações/serviço, i18n) e documentação.

## Pontos a revisar no futuro

**A revisar:** Conferir se algum valor exato de temas.json (especialmente ok no modo claro do Marinho e rule-strong/chart-2/chart-3) exige calibração mínima de luminosidade no mesmo matiz para passar 4,5:1 e 3:1.

## Rastreabilidade

- Formulação original preservada integralmente nesta captura.
- Análises não substituem decisões do usuário.
- Backlogs e specs derivados devem referenciar este arquivo.

## Próximo passo

Manter em `specs/inbox/` ou refinar com a skill `specsfy-02-backlog`.
