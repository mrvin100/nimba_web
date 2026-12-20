/**
 * Client environment (NEXT_PUBLIC_* only). The browser talks to the
 * backend through a same-origin path that Next.js proxies (see next.config.ts),
 * so only the versioned base path is needed here.
 */
export const env = {
  apiBasePath: process.env.NEXT_PUBLIC_API_BASE_PATH ?? "/api/v1",
  // Public backend API URL.
  // Normal calls go same-origin through the proxy; this is read only to wake a
  // managed host that sleeps when idle (Render — see ServiceWakeNotice). Empty for
  // local dev and on-premise, where the backend never sleeps.
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? "",
} as const;
