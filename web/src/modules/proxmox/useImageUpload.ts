/**
 * State of the sending of an image (spec 0104), from the plan to the end:
 *
 *   planning → plan → sending → writing → done | failed | cancelled
 *
 * The plan takes only the size. The file leaves by `calls.send`, which hands
 * the `File` itself over. It is `writing` once every byte left: until there
 * closing the tab loses the upload, so the browser asks first, and leaving the
 * page cuts it; after that the service ends it alone.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "../../lib/api.ts";
import { plan as readPlan, runningElsewhere } from "../../lib/operations.ts";
import type { ProxmoxUpload, ProxmoxUploadPlan } from "../../lib/types.ts";
import { imageUse, type ImageUse } from "./files.ts";
import { imageRemoveRequest } from "./model.ts";

/** The calls of an upload; the stories give their own. */
export interface UploadCalls {
  plan: typeof api.planProxmoxUpload;
  send: typeof api.uploadProxmoxImage;
  /** Who uses the image that is there already. */
  use(connection: string, image: { volume: string; node: string }): Promise<ImageUse>;
}
export const UPLOAD_CALLS: UploadCalls = { plan: api.planProxmoxUpload, send: api.uploadProxmoxImage, use: async (connection, image) => imageUse(await readPlan(imageRemoveRequest(connection, image))) };

export type UploadPhase = "planning" | "plan" | "refused" | "busy" | "error" | "sending" | "writing" | "done" | "failed" | "cancelled";

export interface ImageUploadState {
  phase: UploadPhase;
  plan?: ProxmoxUploadPlan;
  /** Of an image that is there already, once it is known. */
  use?: ImageUse;
  sent: number;
  message?: string;
  /** The connection of the page fell in the middle. */
  dropped: boolean;
  send(overwrite: boolean): void;
  cancel(): void;
  retry(): void;
}

export function useImageUpload(connection: string, file: File, upload: ProxmoxUpload, calls: UploadCalls = UPLOAD_CALLS): ImageUploadState {
  const [phase, setPhase] = useState<UploadPhase>("planning");
  const [plan, setPlan] = useState<ProxmoxUploadPlan>();
  const [use, setUse] = useState<ImageUse>();
  const [sent, setSent] = useState(0);
  const [failure, setFailure] = useState<ApiError>();
  const [message, setMessage] = useState<string>();
  const [turn, setTurn] = useState(0);
  const running = useRef<AbortController>(undefined);

  const refuse = useCallback((cause: unknown, otherwise: "error" | "failed") => {
    if (runningElsewhere(cause) !== undefined) return setPhase("busy");
    const known = cause instanceof ApiError ? cause : undefined;
    setFailure(known);
    setMessage(known?.message);
    setPhase(otherwise === "error" && known && known.status >= 400 && known.status < 500 ? "refused" : otherwise);
  }, []);

  useEffect(() => {
    let stale = false;
    setPhase("planning");
    calls.plan(connection, upload, file.size).then(
      ({ plan: answer }) => {
        if (stale) return;
        setPlan(answer);
        setPhase("plan");
      },
      (cause) => {
        if (!stale) refuse(cause, "error");
      },
    );
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn]);

  const { exists = false, volume = "", node = "" } = plan ?? {};
  useEffect(() => {
    if (!exists) return;
    let stale = false;
    // Without the answer, the confirmation stays: it only does not say who uses the file.
    calls.use(connection, { volume, node }).then((answer) => (stale ? undefined : setUse(answer)), () => undefined);
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exists, volume, node]);

  const send = (overwrite: boolean) => {
    const controller = new AbortController();
    running.current = controller;
    setSent(0);
    setPhase("sending");
    const onProgress = (bytes: number, total: number) => {
      setSent(bytes);
      if (bytes >= total) setPhase((now) => (now === "sending" ? "writing" : now));
    };
    calls.send(connection, { ...upload, ...(overwrite ? { overwrite: "true" as const } : {}) }, file, { signal: controller.signal, onProgress }).then(
      (view) => {
        if (view.status === "succeeded") return setPhase("done");
        if (view.status === "cancelled") return setPhase("cancelled");
        setMessage(view.result?.error?.message);
        setPhase("failed");
      },
      (cause) => {
        if (cause instanceof ApiError && cause.code === "aborted") return setPhase("cancelled");
        // Someone put a file with this name there after the plan: the page asks before losing it.
        if (cause instanceof ApiError && cause.status === 409 && cause.details?.field === "overwrite") {
          setPlan((current) => current && { ...current, exists: true });
          return setPhase("plan");
        }
        refuse(cause, "failed");
      },
    );
  };

  useEffect(() => {
    if (phase !== "sending") return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [phase]);
  useEffect(() => () => running.current?.abort(), []);

  return { phase, plan, use, sent, message, dropped: phase === "failed" && failure?.code === "network", send, cancel: () => running.current?.abort(), retry: () => setTurn((value) => value + 1) };
}
