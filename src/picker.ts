import { createPreference } from "./preference.js";
import { connect } from "./shared.js";
import { mobile, type ProviderId } from "./providers.js";

function endpoint(url: URL) {
  const cache = createPreference(() => localStorage, "promptto.cache:" + url.href);
  const handler = new URL("resolve/", url.href.endsWith("/") ? url : url.href + "/");
  return { cache, handler, shared: connect(handler) };
}

const caches = new Map<string, ReturnType<typeof endpoint>>();

export function loopback(hostname: string) {
  return ["127.0.0.1", "localhost", "[::1]"].includes(hostname);
}

export function picker(value: string) {
  const url = new URL(value);
  if (url.origin === location.origin || url.username || url.password || url.search || url.hash ||
      !(url.protocol === "https:" || (loopback(url.hostname) && url.protocol === "http:"))) {
    throw new Error("Invalid resolver URL.");
  }
  let cache = caches.get(url.href);
  if (!cache) {
    cache = endpoint(url);
    caches.set(url.href, cache);
  }
  return cache;
}

// Open in the click handler. Detach the opener before loading third-party code.
// The resolver receives only a nonce, the publisher origin and an optional ID.
export function requestProvider(url: URL, selected: ProviderId | undefined, signal: AbortSignal) {
  return new Promise<string | null>(resolve => {
    if (!crypto.randomUUID || window !== top || window.crossOriginIsolated ||
        matchMedia("(pointer: coarse)").matches || mobile) return resolve(null);
    let popup: Window | null = null;
    const token = crypto.randomUUID();
    const finish = (id: string | null) => {
      clearInterval(timer);
      window.removeEventListener("message", receive);
      signal.removeEventListener("abort", cancel);
      resolve(id);
      if (id === null) { try { popup?.close(); } catch {} }
    };
    const cancel = () => finish(null);
    function receive({ source, origin, data }: MessageEvent) {
      if (Date.now() < expires && source === popup && origin === url.origin &&
          data?.token === token && typeof data.id === "string")
        finish(data.id);
    }
    // Once detached, the child cannot notify window.opener that it is ready.
    // Retry only against the exact origin until its one-shot listener responds.
    const expires = Date.now() + 6000;
    const timer = setInterval(() => {
      try {
        if (!popup || popup.closed || Date.now() >= expires) return cancel();
        popup.postMessage({ token, selected }, url.origin);
      } catch { cancel(); }
    }, 80);
    try {
      popup = window.open("", "_blank", "popup,width=380,height=240");
      if (!popup) return cancel();
      popup.opener = null;
      const link = popup.document.createElement("a");
      link.referrerPolicy = "no-referrer";
      link.href = url.href + "#" + new URLSearchParams({ popup: token, origin: location.origin });
      window.addEventListener("message", receive);
      signal.addEventListener("abort", cancel);
      link.click();
    } catch { cancel(); }
  });
}
