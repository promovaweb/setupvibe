# TUI da edição Remote

A TUI usa o mesmo executável do CLI e serve para operar a máquina por SSH com
um terminal interativo. Ela abre no Início, um bento grid com um cartão por
módulo, e mostra no cabeçalho a versão, o sistema detectado e a edição salva.

```bash
{{bin}}
{{bin}} tui --tab tailscale
```

Sem TTY, o comando encerra com exit code 8. Para automação, use o CLI com
`--json`.

## Primeiro uso

Na primeira abertura em uma máquina headless Debian ou Ubuntu, o menu sugere a
edição Remote e grava a escolha em `~/.setupvibe/edition.json`. Pressione `E`
para trocar a edição depois. A escolha vale para a TUI e para os comandos sem
prefixo. Em um VPS, entre por SSH com terminal interativo: a TUI roda onde o
binário roda.

## Início e módulos

| Número e módulo | O que mostra |
| --- | --- |
| 1 Inventário | itens instalados, disponíveis e com problema, por categoria |
| 2 Usuários | contas Linux e checklist da conta de trabalho |
| 3 Doctor | problemas, avisos e itens aprovados, iguais aos do `doctor` |
| 4 Logs | execuções e eventos de `~/.setupvibe/logs` |
| 5 Tailscale | dispositivo, IP, tailnet, serviços publicados e teste de rede |
| 6 Máquina | CPU, memória, disco, rede, carga e processos |
| 7 Sobre | versão, edição, atualização, sistema e idioma |

O cartão do Início resume o estado e o próximo passo recomendado. Um clique ou
`Enter` abre o módulo correspondente.

## Teclas

| Tecla | Ação |
| --- | --- |
| `←` `↑` `↓` `→` | move entre os cartões do Início |
| `Enter`, `espaço` | abre o cartão selecionado |
| `1` a `7` | abre o módulo de mesmo número |
| `Esc`, `Backspace` | volta ao Início; no Início, `Esc` sai |
| `L` | troca o idioma entre português e inglês |
| `T` | troca as paletas `night`, `day` e `terminal` |
| `?` | mostra ou esconde a ajuda |
| `q`, `Ctrl+C` | sai |

No Inventário, `c` e `f` mudam o foco entre categorias e ferramentas, `espaço`
marca o item, `a` marca todos os visíveis, `s` alterna o filtro, `i` instala e
`r` remove. A primeira tecla monta o plano; a segunda executa.

No Tailscale, `j` e `k` escolhem a máquina da tailnet, `n` roda o `netcheck` e
`u` recarrega o estado. Quando o cliente está instalado e o dispositivo aguarda
conexão, `l` abre o login com URL e QR. A aprovação na tailnet continua sendo
uma etapa da administração.

## Contas Linux

Use `/` para filtrar por nome ou UID. Um clique ou as setas selecionam a conta. Enter ou um duplo clique abre a ficha com grupos, home, shell, regras sudo e prazos da senha que o Linux permite consultar. Esc fecha a ficha e preserva o filtro e a seleção.

Pressione `n` para criar uma conta. Preencha nome, permissão, senha local e confirmação. Se quiser, cole a chave pública SSH. Tab muda de campo e Enter em **Criar usuário** confirma. Para conceder sudo a uma conta existente, pressione `s`, selecione sudo comum ou sem senha e confirme. Use `u` para recarregar.

## Idioma, tema e ícones

O seletor `PT · EN` no cabeçalho e a tecla `L` trocam o idioma; a escolha fica
em `tui.language`. `T` troca o tema e grava em `tui.theme`. Os ícones usam a
Nerd Font, que é um item do inventário e não entra pelo `init`. Num terminal sem
essa fonte, rode `{{bin}} config set tui.icons false` ou exporte
`SETUPVIBE_ICONS=0`.

Com os ícones desligados e `TERM=dumb`, os ícones dos módulos usam ASCII.

## Ajustes

As preferências da TUI ficam no mesmo `settings.json` do CLI. As mais úteis em
uma VPS:

```bash
{{bin}} config set tui.initialTab inventory
{{bin}} config set tui.theme day
{{bin}} config set tui.mouse false
```

`tui.initialTab` aceita `overview`, `inventory`, `user`, `doctor`, `logs`,
`tailscale`, `machine` e `about`. `--tab` tem prioridade sobre a preferência.
Com `tui.mouse false`, a interface responde só ao teclado, o que ajuda em
clientes SSH que repassam cliques de forma irregular.

## Limites

A TUI não substitui o CLI em provisionamento: ela executa os mesmos comandos em
outro processo, e um provisionamento repetível usa `auto` com `--json`. A tela
não guarda segredo nem mostra o valor de uma credencial. O login do Tailscale
só abre em terminal interativo; em uma sessão sem TTY, use o CLI.

Os detalhes de cada módulo, o comportamento do mouse e o desenho do Início
seguem o núcleo compartilhado. O CLI da edição está em [cli.md](cli.md).
