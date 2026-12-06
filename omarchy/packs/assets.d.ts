/** Bun embeds launchers in the executable as UTF-8 text. */
declare module "*.desktop" {
  const conteudo: string;
  export default conteudo;
}

declare module "*.qml" { const texto: string; export default texto; }
declare module "*.webp" { const caminho: string; export default caminho; }
