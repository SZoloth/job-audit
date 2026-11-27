export class HostCircuitBreaker {
  private readonly failures = new Map<string, number>();

  constructor(private readonly threshold = 2) {}

  isOpen(host: string): boolean {
    return (this.failures.get(host) ?? 0) >= this.threshold;
  }

  recordFailure(host: string): void {
    this.failures.set(host, (this.failures.get(host) ?? 0) + 1);
  }

  recordSuccess(host: string): void {
    this.failures.set(host, 0);
  }

  failureCount(host: string): number {
    return this.failures.get(host) ?? 0;
  }
}

export interface FetchResult {
  readonly ok: true;
  readonly rawText: string;
  readonly parsed: unknown;
  readonly fetchedAt: string;
}

export interface FetchError {
  readonly ok: false;
  readonly reason: string;
  readonly status: number | null;
}

export async function fetchJsonPolite(
  url: string,
  breaker: HostCircuitBreaker,
  timeoutMs = 15_000
): Promise<FetchResult | FetchError> {
  const host = new URL(url).host;
  if (breaker.isOpen(host)) {
    return { ok: false, reason: `circuit breaker open for ${host}`, status: null };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "job-audit/0.1 (public-board-audit; +https://szoloth.com)",
        Accept: "application/json",
      },
    });
    if (!res.ok) {
      if (res.status === 429 || res.status === 403 || res.status >= 500) {
        breaker.recordFailure(host);
      }
      return { ok: false, reason: `HTTP ${res.status}`, status: res.status };
    }
    const rawText = await res.text();
    const parsed: unknown = JSON.parse(rawText);
    breaker.recordSuccess(host);
    return { ok: true, rawText, parsed, fetchedAt: new Date().toISOString() };
  } catch (err) {
    breaker.recordFailure(host);
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, reason: msg, status: null };
  } finally {
    clearTimeout(timer);
  }
}
