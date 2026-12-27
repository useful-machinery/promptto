import { createPreference } from "./preference.js";
import { listProviders } from "./providers.js";

// The landing page uses the ordinary component on this origin.
const preference = createPreference(() => localStorage);
try {
  const legacy = "promptto.resolver.preview";
  const previous = localStorage.getItem(legacy);
  if (previous) {
    if (!preference.read()) localStorage.setItem("promptto.provider", previous);
    localStorage.removeItem(legacy);
  }
} catch { /* Storage is optional. */ }

const ids = listProviders().map(p => p.id);
function resolvePreference() {
  const params = new URLSearchParams(location.hash.slice(1));
  const token = params.get("token");
  if (!token || !/^[a-f0-9-]{36}$/.test(token)) return;
  if (!document.referrer) return history.back();
  const origin = new URL(document.referrer).origin;
  if (origin === "null" || origin === location.origin) return;
  document.documentElement.hidden = true;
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

if (window.top === window && !location.search && location.hash) resolvePreference();
