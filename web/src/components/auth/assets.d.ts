/**
 * Image files imported by the entry screens (specs 0037 and 0112). Bun copies each one
 * to the build under a hashed name and the import gives its URL.
 */
declare module "*.svg" {
  const src: string;
  export default src;
}
