/**
 * Summary of the Docker module for the Home card (spec 0034), kept apart
 * from `docker.ts` so the Home does not import the Docker reads and the API
 * routes (that import would close a cycle through the screen list). The
 * module writes the last counts here and registers the access check; the
 * Home only reads them and never opens the socket.
 */
export type DockerCounts = Record<"containers" | "services" | "networks" | "volumes" | "images", number>;

const state: { access: () => boolean; counts?: DockerCounts; running?: number } = { access: () => true };

/** Registered by the Docker module: the access switch of the service. */
export function setDockerAccess(check: () => boolean): void {
  state.access = check;
}

/** Written by the Docker module after each read. */
export function setDockerCounts(counts: DockerCounts, running: number): void {
  state.counts = counts;
  state.running = running;
}

/** Access and the last counts the module read; counts stay undefined until the module opens once. */
export function dockerSummary(): { access: boolean; counts?: DockerCounts; running?: number } {
  let access = false;
  try {
    access = state.access();
  } catch {
    access = false;
  }
  return { access, ...(state.counts ? { counts: state.counts, running: state.running } : {}) };
}
