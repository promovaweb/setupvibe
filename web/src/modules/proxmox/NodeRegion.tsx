/**
 * What every tab of a node shares (spec 0106): a read with why it failed, and
 * the frame that says it is loading, was refused, did not answer or came.
 */
import { useState, type ReactNode } from "react";
import { RegionState } from "../../components/state/RegionState.tsx";
import { Skeleton } from "../../components/ui/misc.tsx";
import { useResource, type Resource } from "../../features/dashboard/useResource.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { nodeFailure, type ReadNode } from "./node.ts";

/** What a tab receives from the page. */
export interface NodePart {
  connection: string;
  node: string;
  load: ReadNode;
}

export type NodeResource<T> = Resource<T> & { failure: unknown };
export function useNodeResource<T>(read: () => Promise<T>, deps: readonly unknown[]): NodeResource<T> {
  const [failure, setFailure] = useState<unknown>();
  const resource = useResource(async () => {
    try {
      const answer = await read();
      setFailure(undefined);
      return answer;
    } catch (cause) {
      setFailure(cause);
      throw cause;
    }
  }, deps);
  return { ...resource, failure };
}

interface NodeRegionProps<T> {
  node: string;
  resource: NodeResource<T>;
  /** Privilege this read needs, told when the token does not have it. */
  need?: string;
  /** Lines of the skeleton. */
  rows?: number;
  /** Space around what is not the content, when the content goes to the edge of its panel. */
  inset?: boolean;
  children(data: T): ReactNode;
}
export function NodeRegion<T>({ node, resource, need = "Sys.Audit", rows = 5, inset, children }: NodeRegionProps<T>) {
  const { t } = useI18n();
  const { title, hint } = nodeFailure(resource.failure, node, need, t);
  return (
    <div className={inset && resource.data === undefined ? "p-4" : undefined}>
      <RegionState
        loading={resource.loading}
        failed={resource.failed}
        ready={resource.data !== undefined}
        skeleton={
          <div className="flex flex-col gap-3">
            {Array.from({ length: rows }, (_, index) => (
              <Skeleton key={index} className="h-6 w-full" />
            ))}
          </div>
        }
        error={title}
        errorHint={hint || undefined}
        onRetry={resource.reload}
      >
        {resource.data === undefined ? null : children(resource.data)}
      </RegionState>
    </div>
  );
}
