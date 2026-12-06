/**
 * Store of the WebSocket `/api/v1/live` (spec 0031).
 *
 * One connection carries every topic. The store keeps the last message of
 * each topic and the connection status, and React reads both with
 * `useSyncExternalStore`. When the socket drops, the store tries again after
 * 1, 2, 4, 8 and 16 s and then every 30 s, keeping the last reading. A close
 * with the code 4401 means the session ended: the store stops and tells the
 * listeners of `onUnauthorized`.
 *
 * A topic is subscribed while someone holds it: the shell holds the topics
 * every screen needs, and a screen holds its own (`stats`, `docker`) while
 * it is open, so the service stops sending a reading nobody looks at.
 */
import { useEffect, useSyncExternalStore } from "react";
import { notifyUnauthorized } from "./api.ts";
import type { ConnectionStatus, LiveMessage } from "./types.ts";

export const LIVE_PATH = "/api/v1/live";
export const RETRY_SECONDS = [1, 2, 4, 8, 16] as const;
export const RETRY_CEILING_SECONDS = 30;
export const CLOSE_UNAUTHORIZED = 4401;

/** Seconds before reconnection attempt `attempt` (0 is the first). */
export function retryDelay(attempt: number): number {
  return RETRY_SECONDS[attempt] ?? RETRY_CEILING_SECONDS;
}

export interface LiveSnapshot {
  status: ConnectionStatus;
  topics: Readonly<Record<string, LiveMessage>>;
}

const initial: LiveSnapshot = { status: "idle", topics: {} };

export class LiveStore {
  private snapshot: LiveSnapshot = initial;
  private readonly listeners = new Set<() => void>();
  private socket?: WebSocket;
  private timer?: ReturnType<typeof setTimeout>;
  private attempt = 0;
  private wanted = new Set<string>();
  private holds = new Map<string, number>();
  private stopped = true;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): LiveSnapshot => this.snapshot;

  private set(next: Partial<LiveSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...next };
    for (const listener of [...this.listeners]) listener();
  }

  /** Opens the connection and subscribes to the topics. */
  connect(topics: readonly string[]): void {
    for (const topic of topics) this.wanted.add(topic);
    if (!this.stopped) {
      this.send();
      return;
    }
    this.stopped = false;
    this.attempt = 0;
    this.open("connecting");
  }

  /**
   * Subscribes to the topics until the returned function is called. Two
   * holders of one topic share the subscription; the last one to release it
   * unsubscribes.
   */
  hold(topics: readonly string[]): () => void {
    const fresh: string[] = [];
    for (const topic of topics) {
      const count = this.holds.get(topic) ?? 0;
      this.holds.set(topic, count + 1);
      if (!count && !this.wanted.has(topic)) fresh.push(topic);
    }
    if (fresh.length && this.socket?.readyState === 1) this.socket.send(JSON.stringify({ type: "subscribe", topics: fresh }));
    let released = false;
    return () => {
      if (released) return;
      released = true;
      const gone: string[] = [];
      for (const topic of topics) {
        const count = (this.holds.get(topic) ?? 1) - 1;
        if (count > 0) this.holds.set(topic, count);
        else {
          this.holds.delete(topic);
          if (!this.wanted.has(topic)) gone.push(topic);
        }
      }
      if (gone.length && this.socket?.readyState === 1) this.socket.send(JSON.stringify({ type: "unsubscribe", topics: gone }));
    };
  }

  /** Closes the connection and drops every message kept in memory. */
  disconnect(): void {
    this.stopped = true;
    clearTimeout(this.timer);
    this.timer = undefined;
    const socket = this.socket;
    this.socket = undefined;
    if (socket) {
      socket.onclose = null;
      socket.onmessage = null;
      socket.onopen = null;
      socket.onerror = null;
      try {
        socket.close(1000);
      } catch {
        // already closed
      }
    }
    this.wanted = new Set();
    this.snapshot = initial;
    for (const listener of [...this.listeners]) listener();
  }

  private send(): void {
    const topics = [...new Set([...this.wanted, ...this.holds.keys()])];
    if (this.socket?.readyState === 1 && topics.length) this.socket.send(JSON.stringify({ type: "subscribe", topics }));
  }

  private open(status: ConnectionStatus): void {
    this.set({ status });
    const scheme = location.protocol === "https:" ? "wss:" : "ws:";
    let socket: WebSocket;
    try {
      socket = new WebSocket(`${scheme}//${location.host}${LIVE_PATH}`);
    } catch {
      this.retry();
      return;
    }
    this.socket = socket;
    socket.onopen = () => {
      this.attempt = 0;
      this.set({ status: "connected" });
      this.send();
    };
    socket.onmessage = (event: MessageEvent) => {
      let message: LiveMessage;
      try {
        message = JSON.parse(String(event.data)) as LiveMessage;
      } catch {
        return;
      }
      if (!message || typeof message.topic !== "string") return;
      this.set({ topics: { ...this.snapshot.topics, [message.topic]: message } });
    };
    socket.onclose = (event: CloseEvent) => {
      if (this.socket !== socket) return;
      this.socket = undefined;
      if (event.code === CLOSE_UNAUTHORIZED) {
        this.disconnect();
        notifyUnauthorized();
        return;
      }
      if (!this.stopped) this.retry();
    };
  }

  private retry(): void {
    const seconds = retryDelay(this.attempt);
    this.attempt += 1;
    this.set({ status: this.attempt > RETRY_SECONDS.length ? "disconnected" : "reconnecting" });
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      if (!this.stopped) this.open(this.snapshot.status);
    }, seconds * 1000);
  }
}

/** The store of the page. */
export const live = new LiveStore();

/** Connection status, for the badge of the top bar. */
export function useConnection(): ConnectionStatus {
  return useSyncExternalStore(live.subscribe, () => live.getSnapshot().status);
}

/** Last message of a topic, or undefined before the first one. */
export function useTopic<T>(topic: string): { at: string; data: T } | undefined {
  const message = useSyncExternalStore(live.subscribe, () => live.getSnapshot().topics[topic]);
  return message as { at: string; data: T } | undefined;
}

/** Holds a topic while the component is mounted and returns its last message. */
export function useLive<T>(topic: string): { at: string; data: T } | undefined {
  useEffect(() => live.hold([topic]), [topic]);
  return useTopic<T>(topic);
}
