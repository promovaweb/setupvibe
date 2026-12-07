/**
 * Image files imported by the brand panel (spec 0037). Bun copies each one
 * to the build under a hashed name and the import gives its URL.
 */
declare module "*.svg" {
  const src: string;
  export default src;
}
