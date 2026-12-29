import type { ProviderId } from "./providers.js";

// A domain cookie is opt-in. Never infer a common parent from the hostname.
export function domainCookie(host: HTMLElement, value?: ProviderId | null) {
  const domain = host.getAttribute("cookie-domain")?.toLowerCase().replace(/^\./, "");
  if (!domain || !/^[a-z0-9.-]+$/.test(domain) || !("." + location.hostname).endsWith("." + domain)) return;
  const key = "promptto-provider=";
  try {
    if (value !== undefined) {
      document.cookie = key + (value ?? "") + "; Domain=" + domain +
        "; Path=/; SameSite=Lax; Max-Age=" + (value ? 31536000 : 0) +
        (location.protocol === "https:" ? "; Secure" : "");
    }
    return document.cookie.split("; ").find(pair => pair.startsWith(key))?.slice(key.length);
  } catch { return; }
}

function receive(port: MessagePort, ms: number) {
  return new Promise<string | null>(resolve => {
    const timer = setTimeout(resolve, ms, null);
    port.onmessage = ({ data }) => {
      clearTimeout(timer);
      resolve(typeof data === "string" ? data : null);
    };
  });
}

// One channel per resolver. A blocked or pending iframe needs the click for a popup.
export function connect(url: URL) {
  if (window !== top || !document.requestStorageAccess) return;
  const frame = document.createElement("iframe");
  frame.hidden = true;
  frame.referrerPolicy = "no-referrer";
  frame.sandbox.add("allow-scripts", "allow-same-origin", "allow-storage-access-by-user-activation");
  frame.src = url.href + "#promptto-preference";
  const channel = new MessageChannel();
  const port = channel.port1;
  // An empty string means the read succeeded but no preference is saved.
  // null means storage is unavailable, undefined means we are still waiting.
  let ignored = false;
  let result: string | null | undefined;
  const read = receive(port, 3000);
  read.then(id => {
    result = id;
    if (id === null) {
      port.close();
      frame.remove();
    }
  });
  frame.addEventListener("load", () => {
    frame.contentWindow?.postMessage("promptto-preference", url.origin, [channel.port2]);
  }, { once: true });
  document.body.append(frame);
  return {
    ignore() { ignored = true; },
    read: read.then(id => ignored ? null : id),
    get pending() { return result === undefined; },
    get ready() { return result != null; },
    async request(id?: ProviderId) {
      // A fresh read also recovers the shared choice after a local reset.
      const { port1, port2 } = new MessageChannel();
      port.postMessage(id ?? null, [port2]);
      const reply = await receive(port1, id ? 800 : 250);
      port1.close();
      // The click has gone by. Use a popup on the next gesture instead.
      if (reply === null) {
        result = null;
        port.close();
        frame.remove();
      }
      return reply;
    }
  };
}
