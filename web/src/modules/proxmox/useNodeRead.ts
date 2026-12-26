/**
 * One read of a node of Proxmox for a form (specs 0094 and 0095), which keeps
 * why it failed. `value` is undefined until the read of this very node ends;
 * without a node nothing is read.
 */
import { useResource } from "../../features/dashboard/useResource.ts";

export function useNodeRead<T>(connection: string, node: string, load: () => Promise<T>) {
  const key = `${connection}/${node}`;
  const resource = useResource(async (): Promise<{ key: string; value?: T; cause?: unknown }> => {
    if (!node) return { key };
    try {
      return { key, value: await load() };
    } catch (cause) {
      return { key, cause };
    }
  }, [key]);
  const answer = !resource.loading && resource.data?.key === key ? resource.data : undefined;
  return { reading: !answer, value: answer?.value, failed: answer?.cause !== undefined, cause: answer?.cause, reload: resource.reload };
}
