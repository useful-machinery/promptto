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
  return { url, cache, pilot: loopback(location.hostname) && loopback(url.hostname) };
}

type Result = ProviderId | "unavailable" | "cancelled";

// Only provider IDs cross this boundary. The publisher owns the draft and app URLs.
export function requestProvider(url: URL, allowed: ProviderId[], selected: ProviderId | undefined,
    signal: AbortSignal): Promise<Result> {
  const opened = window.open("about:blank", "_blank", "popup,width=440,height=480");
  if (!opened) return Promise.resolve("unavailable");
  const popup = opened;

  return new Promise(resolve => {
    let ready = false;
    function finish(result: Result) {
      window.clearInterval(timer);
      window.removeEventListener("message", receive);
      signal.removeEventListener("abort", cancel);
      if (ready && !popup.closed) popup.postMessage("promptto:close", url.origin);
      else if (!popup.closed) popup.close();
      resolve(result);
    }
    function cancel() { finish("cancelled"); }
    function receive(event: MessageEvent) {
      if (event.source !== popup || event.origin !== url.origin) return;
      const data = event.data;
      if (data === "promptto:ready") {
        ready = true;
      } else if (data?.type === "promptto:choice" && allowed.includes(data.id) &&
                 (!selected || data.id === selected)) {
        finish(data.id);
      }
    }
    const started = performance.now();
    // The opener is detached, so initiate the handshake from the publisher.
    const timer = window.setInterval(() => {
      if (popup.closed) return finish(ready ? "cancelled" : "unavailable");
      if (performance.now() - started > (ready ? 120000 : 5000)) {
        return finish(ready ? "cancelled" : "unavailable");
      }
      if (!ready) popup.postMessage({ type: "promptto:pick", allowed, selected }, url.origin);
    }, 100);
    signal.addEventListener("abort", cancel);
    window.addEventListener("message", receive);
    try {
      popup.opener = null;
      const link = popup.document.createElement("a");
      link.href = url.href;
      link.referrerPolicy = "no-referrer";
      popup.document.body.append(link);
      link.click();
    } catch {
      finish("unavailable");
    }
  });
}
