#### Controllers e casos de uso

Rotas de leitura `/images` (com o tipo `disk`), `/image-targets`,
`/snippets` e `/snippets/content`. Duas rotas de escrita próprias:
`POST /images/upload`, que recebe o arquivo no corpo e o repassa em fluxo,
e `PUT /snippets/content`, com sessão. As outras escritas são operações em
`POST /api/v1/operations`, como as outras do Proxmox.

#### Views e experiência

Web: `SnippetSection`, `SnippetDialog`, `SnippetRemoveDialog`,
`ImageUploadDialog` e `ImageTemplateDialog` em `web/src/modules/proxmox/`,
ligados em `ProxmoxPage`. TUI: `shared/tui/proxmox-files.ts`, ligado em
`shared/tui/proxmox.ts`.

