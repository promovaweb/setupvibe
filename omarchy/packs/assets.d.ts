/** O Bun incorpora os lançadores ao executável como texto UTF-8. */
declare module "*.desktop" {
  const conteudo: string;
  export default conteudo;
}

declare module "*.qml" { const texto: string; export default texto; }
declare module "*.webp" { const caminho: string; export default caminho; }
