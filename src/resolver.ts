import { createPreference } from "./preference.js";
import { registeredProviders } from "./providers.js";

// The handler and landing page share this origin’s preference.
const preference = createPreference(() => localStorage);
const ids = registeredProviders().map(p => p.id);
function resolvePreference() {
  const params = new URLSearchParams(location.hash.slice(1));
  const popup = params.get("popup");
  if (popup) {
    document.documentElement.hidden = true;
    const origin = params.get("origin");
    if (!origin || origin === "null" || !/^[a-f0-9-]{36}$/.test(popup)) return;
    history.replaceState(null, "", location.pathname);
    // The publisher disowns the popup before navigation. Close ourselves
    // because some browsers then refuse close() from the parent window.
    const timeout = setTimeout(() => window.close(), 1500);
    function receive(event: MessageEvent) {
      if (event.origin !== origin || !event.source || event.data?.token !== popup) return;
      window.removeEventListener("message", receive);
      const { selected } = event.data;
      const id = selected === undefined ? preference.read()?.id :
        ids.includes(selected) && preference.save(selected) ? selected : "";
      (event.source as Window).postMessage({ token: popup, id: id ?? "" }, event.origin);
      clearTimeout(timeout);
      window.close();
    }
    window.addEventListener("message", receive);
  }
}

if (window.top === window && !location.search && location.hash) resolvePreference();

// Only a handle explicitly granting unpartitioned storage is useful here.
// Ordinary iframe localStorage can silently succeed in a site-specific partition.
if (window !== top && location.hash === "#promptto-preference") {
  window.addEventListener("message", async event => {
    const [port] = event.ports;
    if (event.source !== parent || event.origin === "null" || !port ||
        event.data !== "promptto-preference") return;
    try {
      const request = document.requestStorageAccess as unknown as (options: { localStorage: true }) =>
        Promise<{ localStorage: Storage }>;
      const { localStorage: store } = await request.call(document, { localStorage: true });
      const key = "promptto.provider";
      const read = () => {
        const saved = store.getItem(key);
        return ids.find(id => id === saved) ?? "";
      };
      port.onmessage = ({ data, ports }) => {
        const [reply] = ports;
        if (!reply || (data !== null && !ids.includes(data))) return;
        try {
          if (data !== null) store.setItem(key, data);
          reply.postMessage(read());
        } catch { reply.postMessage(null); }
      };
      port.postMessage(read());
    } catch { port.postMessage(null); }
  });
}
