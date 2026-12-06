/**
 * Limit of wrong hashes on the MCP over HTTP (spec 0032, FR-003, NFR-003
 * and DEC-008).
 *
 * Five requests with a wrong, revoked or missing hash from one IP in 15
 * minutes make every further request to `/mcp/` from that IP answer 429
 * with `Retry-After`, until the oldest failure leaves the window, even with
 * the right hash. The count is the MCP's own and lives in memory: it never
 * enters `login_attempts`, so a client with an old URL does not lock the web
 * login of the same IP. A restart clears it, which keeps the protection: the
 * hash has 256 bits.
 */

export const MCP_MAX_FAILURES = 5;
export const MCP_FAILURE_WINDOW_MS = 15 * 60_000;

/** Failures per IP inside the window. */
export class McpFailureLimiter {
  private readonly failures = new Map<string, number[]>();

  constructor(
    private readonly now: () => number = Date.now,
    private readonly max = MCP_MAX_FAILURES,
    private readonly windowMs = MCP_FAILURE_WINDOW_MS,
  ) {}

  private recent(ip: string): number[] {
    const since = this.now() - this.windowMs;
    const list = (this.failures.get(ip) ?? []).filter((t) => t > since);
    if (list.length) this.failures.set(ip, list);
    else this.failures.delete(ip);
    return list;
  }

  /** Seconds until this IP may try again, or 0 below the limit. */
  retryAfter(ip: string): number {
    const list = this.recent(ip);
    if (list.length < this.max) return 0;
    return Math.max(1, Math.ceil((list[0]! + this.windowMs - this.now()) / 1000));
  }

  /** Records one wrong hash. */
  fail(ip: string): void {
    const list = this.recent(ip);
    list.push(this.now());
    this.failures.set(ip, list);
    // Bound the memory: an address flood keeps at most 10,000 entries.
    if (this.failures.size > 10_000) this.failures.delete(this.failures.keys().next().value!);
  }
}
