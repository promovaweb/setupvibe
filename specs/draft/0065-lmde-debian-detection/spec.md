# Especificação integrada: Detecção do LMDE (Linux Mint Debian Edition) como derivado Debian

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0065 |
| Slug | 0065-lmde-debian-detection |
| Status | Draft |
| Effort | 2 |
| Effort updated at | 2026-12-09 |
| Effort rationale | Alteração localizada em `shared/system/detect.ts` e testes unitários de `shared/tests/system.test.ts`. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Pending |
| Plan Gate | Pending |
| Delivery Gate | Pending |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega ajusta apenas a detecção de distribuição e repositórios APT. |
| Atualizada em | 2026-12-09 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Em máquinas com **LMDE (Linux Mint Debian Edition)**, `/etc/os-release` traz `ID=linuxmint` sem `UBUNTU_CODENAME` (e com `ID_LIKE=debian` / `DEBIAN_CODENAME`, como `trixie` ou `bookworm`). Hoje `distroInfoFromOsRelease()` em `shared/system/detect.ts` classifica qualquer `ID=linuxmint` como `ubuntuBased = true` (`distro: "ubuntu"`), o que faz os repositórios APT (como Docker e Tailscale) apontarem para URLs Ubuntu com codinome inexistente.

Origem: [PR #48](https://github.com/promovaweb/setupvibe/pull/48) de `ednildo-ferreira` (Ednildo Ferreira), aberto contra `main` (v1). A segunda parte do PR #48 (detecção do binário `trip` do item `trippy`) já está resolvida na v2 (`linux/inventory.json` verifica `trip --version`).

#### Resultado desejado

`shared/system/detect.ts` reconhece LMDE como derivado Debian, usando `distro: "debian"` e `DEBIAN_CODENAME` (ou `VERSION_CODENAME`), preservando o comportamento atual para Linux Mint baseado em Ubuntu (22+).

#### Métricas de sucesso

- `distroInfoFromOsRelease` devolve `{ distro: "debian", codename: "trixie" }` para LMDE 7 (`ID=linuxmint`, `ID_LIKE=debian`, `DEBIAN_CODENAME=trixie`).
- Linux Mint baseado em Ubuntu continua devolvendo `{ distro: "ubuntu", codename: "noble", ubuntuCodename: "noble" }`.
- Versão mínima do LMDE (6+) avaliada corretamente sem rejeitar LMDE 6/7 por exigir Mint 22.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: origem e aplicabilidade do PR #48 → `trippy` já verifica `trip --version` em `linux/inventory.json`; `shared/system/detect.ts` ainda assume que todo `linuxmint` é baseado em Ubuntu.

#### Fontes e contexto consultados

- [PR #48](https://github.com/promovaweb/setupvibe/pull/48) (`ednildo-ferreira`).
- `shared/system/detect.ts` e `shared/tests/system.test.ts`.

#### Documentação consultada

- `V2.md` e `DEBIAN.md`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo.

#### Dúvidas respondidas

- **Q**: A parte do `trippy` do PR #48 ainda é necessária na v2? → **A**: Não; `linux/inventory.json` já usa `trip --version`.

#### Dúvidas abertas

- Confirmar se LMDE entra como `system: "debian"` ou `system: "mint"` com versão mínima própria (`6`).

### 3. Escopo e atores

#### Incluído

- Detecção de LMDE em `shared/system/detect.ts`.
- Testes unitários em `shared/tests/system.test.ts`.

#### Fora de escopo

- Alterações nos scripts legados da v1 (`legacy/desktop.sh`, `legacy/server.sh`).
- Implementação nesta rodada (permanece em `Draft` para priorização).

#### Atores

- **Pessoa usuária de LMDE**: executa SetupVibe v2 (`linux` ou `remote`) em LMDE 6/7.

### 4. Princípios e restrições do projeto

- **PR-001**: Preservar a detecção de Linux Mint baseado em Ubuntu, Debian puro, Ubuntu puro e Zorin OS.

### 5. Histórias de usuário

#### US-001 — Reconhecer LMDE como derivado Debian (P2)

Como pessoa usuária de LMDE, quero que o SetupVibe v2 use os repositórios Debian do meu codinome base, para instalar Docker, Tailscale e demais itens APT sem erro.

**Por que P2**: evita erro em máquinas LMDE mantendo compatibilidade com Mint Ubuntu.
**Teste independente**: `bun test shared/tests/system.test.ts` com fixture de `/etc/os-release` do LMDE 7.
**Requisitos**: FR-001

### 6. Cenários BDD de aceite

#### AC-001 — LMDE resolve distro Debian e codinome Debian

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Detecção de LMDE

  Scenario: LMDE 7 com DEBIAN_CODENAME
    Given um /etc/os-release com ID=linuxmint, ID_LIKE=debian e DEBIAN_CODENAME=trixie
    When o SetupVibe resolve distroInfoFromOsRelease
    Then devolve distro "debian" e codename "trixie"
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `distroInfoFromOsRelease` e a validação de versão mínima devem diferenciar LMDE de Linux Mint baseado em Ubuntu usando `UBUNTU_CODENAME` / `DEBIAN_CODENAME` / `ID_LIKE`.
