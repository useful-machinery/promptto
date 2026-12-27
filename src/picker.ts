import { createPreference } from "./preference.js";
import type { ProviderId } from "./providers.js";

const caches = new Map<string, ReturnType<typeof createPreference>>();

export function loopback(hostname: string) {
  return ["127.0.0.1", "localhost", "[::1]"].includes(hostname);
}

export function picker(value: string) {
  const url = new URL(value);
  if (url.origin === location.origin || url.username || url.password || url.search || url.hash ||
      !(url.protocol === "https:" || (loopback(url.hostname) && url.protocol === "http:"))) {
    throw new Error("Use a separate HTTPS origin without credentials, query or fragment.");
  }
  let cache = caches.get(url.href);
  if (!cache) {
    cache = createPreference(() => localStorage, "promptto.cache:" + url.href);
    caches.set(url.href, cache);
  }
  return { url, cache };
}

const key = "promptto.pending";

// Bind the return to this exact page and draft without storing either as text.
async function fingerprint(draft: string) {
  const bytes = new TextEncoder().encode(location.href + "\0" + draft);
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))).join(".");
}

export async function requestProvider(host: HTMLElement, url: URL, draft: string,
    allowed: ProviderId[], selected: ProviderId | undefined, signal: AbortSignal, launched: boolean) {
  if (window !== top || !crypto.subtle || !crypto.randomUUID) return false;
  const token = crypto.randomUUID();
  const index = Array.from(document.querySelectorAll("prompt-to")).indexOf(host);
  if (index < 0) return false;
  try {
    const hash = await fingerprint(draft);
    if (signal.aborted) return false;
    sessionStorage.setItem(key, JSON.stringify({ token, index, hash, resolver: url.href,
      allowed, selected, launched, expires: Date.now() + 60000 }));
    const link = document.createElement("a");
    link.referrerPolicy = "origin";
    link.target = "_self";
    link.href = url.href + "#" + new URLSearchParams({ token, apps: allowed.join(","), app: selected ?? "" });
    link.click();
    return true;
  } catch {
    return false;
  }
}

export async function returnedProvider(host: HTMLElement, url: URL, draft: string) {
  try {
    const pending = JSON.parse(sessionStorage.getItem(key) || "null");
    if (!pending || document.querySelectorAll("prompt-to")[pending.index] !== host) return;
    sessionStorage.removeItem(key);
    if (pending.launched) return;
    if (pending.resolver !== url.href || pending.expires < Date.now() ||
        pending.hash !== await fingerprint(draft)) return;
    const { selected, result } = pending;
    if (result === undefined) return { id: undefined, local: true, interrupted: true };
    if (result && (!pending.allowed.includes(result) || (selected && result !== selected))) return;
    return { id: result || selected, local: !result };
  } catch {
    return;
  }
}
