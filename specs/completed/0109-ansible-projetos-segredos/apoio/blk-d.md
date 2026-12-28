#### Controllers e casos de uso

Leituras em `GET /api/v1/ansible/...`; escritas sem segredo como operações
em `POST /api/v1/operations`; valor de segredo e chave em rotas próprias com
sessão, que não gravam o corpo.

#### Views e experiência

Web: `web/src/modules/ansible/`, com a lista de projetos e a página do
projeto em abas. TUI: `shared/tui/ansible.ts`.

