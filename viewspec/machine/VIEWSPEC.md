---
schemaVersion: "1.0.0"
scope: screen
id: machine
slug: machine
name: Máquina (histórico minuto a minuto, projeção de 48 h e submenus)
routes:
  - /machine
  - /machine/cpu
  - /machine/memory
  - /machine/storage
  - /machine/network
  - /machine/containers
  - /machine/processes
status: done
spec: SPEC-0059
updatedAt: 2026-12-09
---

# Viewspec: Máquina

## 1. Objetivo

Permitir que a pessoa que administra o servidor ou estação Linux acompanhe em tempo real e no histórico de 7 dias (minuto a minuto no SQLite) CPU, load (1, 5, 15), memória, swap, disco por montagem, rede por interface e contêineres Docker pelo nome, com projeção explicável de 48 h e data estimada de disco cheio.

## 2. Submenus na barra lateral

1. **Visão geral** (`/machine`): faixa de resumo ao vivo (CPU, Load, Memória, Swap, Temperatura, Uptime) com links diretos e fatos do sistema.
2. **CPU e load** (`/machine/cpu`): resumo ao vivo, gráfico histórico e projeção 48 h (CPU %, Load 1/5/15) e barras por núcleo.
3. **Memória** (`/machine/memory`): resumo ao vivo e gráfico histórico e projeção 48 h de RAM e Swap.
4. **Disco** (`/machine/storage`): seletor de montagem, gráfico histórico e projeção 48 h com aviso de data estimada de enchimento, tabela de armazenamento e tabela de atividade de disco.
5. **Rede** (`/machine/network`): seletor de interface e direção (RX/TX), gráfico histórico e projeção 48 h, tabela ao vivo e endereços.
6. **Contêineres** (`/machine/containers`): seletor de contêiner pelo nome e métrica (CPU/Memória), gráfico histórico e projeção 48 h, tabela de contêineres registrados; `EmptyState` orientando ligar o acesso ao Docker em Configurações quando desligado.
7. **Processos** (`/machine/processes`): tabela ao vivo dos processos por CPU e RAM.

## 3. Gráfico histórico e projeção de 48 h

- SVG próprio sem biblioteca externa (`web/src/modules/machine/ForecastChart.tsx`), seguindo `hallmark/references/data-viz.md` e os 21 temas de `web/src/styles/app.css`.
- Períodos no controle `Segmented` sincronizados na URL (`?period=`): **24 h**, **48 h**, **72 h** e **Semana** (`7d`).
- Série histórica sólida (`--color-chart-1`) terminando no ponto ao vivo recebido pelo WebSocket `stats`.
- Divisor vertical tracejado em "Agora", seguido pela projeção de 48 h tracejada (`--color-chart-2`, `.mc-forecast-line`) sobre a faixa de incerteza (`.mc-forecast-band`).
- Com menos de 6 h de histórico (`insufficient_data`), nenhuma projeção é desenhada e um aviso textual explica quantas horas já foram coletadas.
- Números em algarismos tabulares (`num`, JetBrains Mono); títulos em Space Grotesk; corpo em Inter.

## 4. Estados e acessibilidade

- Carregando: `Skeleton` no formato da tela.
- Vazio: `EmptyState` explicando a coleta minuto a minuto ou Docker desligado.
- Erro: `ErrorNote` com ação de tentar novamente.
- Sem rolagem horizontal entre 390 px e 1920 px; contraste WCAG 2.2 AA nos modos claro e escuro; respeito a `prefers-reduced-motion`.
