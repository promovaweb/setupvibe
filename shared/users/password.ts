/** Coleta a senha local sem incluí-la nos argumentos, configurações ou registros de execução. */
import { readSecret, readStdin } from "../core/cli/input.ts";
import type { Context } from "../core/cli/registry.ts";

export const PASSWORD_STDIN = { name: "--password-stdin", description: "Read the new Linux account password as one line from a pipe." };

export function validPassword(password: string): boolean {
  return password.trim().length > 0 && !/[\r\n\0]/.test(password);
}

export async function accountPassword(ctx: Context): Promise<string> {
  if (ctx.options["password-stdin"] && !process.stdin.isTTY) {
    const password = (await readStdin()).replace(/\r?\n$/, "");
    if (!validPassword(password)) throw new Error("Supply one nonempty password line.");
    return password;
  }
  if (!ctx.interactive) throw new Error("A local password is required. Use a terminal or pipe the password with --password-stdin.");
  const password = await readSecret("New Linux account password");
  if (!validPassword(password)) throw new Error("A nonempty local password is required.");
  if (password !== await readSecret("Confirm account password")) throw new Error("The passwords do not match.");
  return password;
}
