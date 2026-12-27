import { createPreference } from "./preference.js";
import { listProviders } from "./providers.js";

const preference = createPreference(() => localStorage, "promptto.resolver.preview");

const ids = listProviders().map(p => p.id);
function resolvePreference() {
  const params = new URLSearchParams(location.hash.slice(1));
  const token = params.get("token");
  if (!token || !/^[a-f0-9-]{36}$/.test(token)) return;
  if (!document.referrer) return history.back();
  const origin = new URL(document.referrer).origin;
  if (origin === "null" || origin === location.origin) return;
  const allowed = params.get("apps")?.split(",") ?? [];
  const selected = params.get("app");
  let id = "";
  if (selected) {
    const app = ids.find(value => value === selected);
    if (app && allowed.includes(app) && preference.save(app)) id = app;
  } else {
    const saved = preference.read();
    if (saved && allowed.includes(saved.id)) id = saved.id;
  }
  // Return only to a fixed path at the browser-supplied referring origin.
  location.replace(origin + "/promptto-return.html#" + token + ":" + id);
}

if (window.parent !== window && location.origin === "http://127.0.0.1:8001") {
  // Demo only. Never expose reset to arbitrary publishers or a hosted resolver.
  window.addEventListener("message", event => {
    if (event.source !== window.parent || event.origin !== "http://127.0.0.1:8000" ||
        event.data !== "promptto:reset") return;
    const ok = preference.save(null);
    window.parent.postMessage(ok ? "promptto:reset-done" : "promptto:reset-failed", event.origin);
  });
} else if (window.top === window && !location.search && location.hash) {
  resolvePreference();
}
