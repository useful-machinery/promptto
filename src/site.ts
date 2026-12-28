import { icon } from "./icons.js";
import type { ProviderId } from "./providers.js";

type Example = HTMLElement & {
  providers: { id: ProviderId; name: string }[];
  resetPreference(): boolean;
};

function landingPage() {
  const byId = (id: string) => document.getElementById(id)!;
  const component = byId("component").textContent!;
  const script = document.createElement("script");
  script.textContent = component;
  document.head.append(script);

  function download(id: string, source: string, type: string) {
    const link = byId(id) as HTMLAnchorElement;
    link.href = URL.createObjectURL(new Blob([source], { type }));
    link.hidden = false;
  }
  download("download", component, "text/javascript");
  download("return", atob(byId("callback").textContent!), "text/html");

  const example = document.querySelector<Example>("prompt-to")!;
  const prompts = [
    example.firstChild!.textContent!,
    "I’m three raccoons in a coat. Help me ace my job interview.",
    "Which pasta shape would make the best mayor? Defend your pick.",
    "Explain the stock market to a dragon who sits on all his gold.",
    "Write the minutes of the meeting where birds decided to fly south.",
    "Invent a sport that two ghosts can play in an elevator."
  ];
  let current = 0;
  const next = byId("next");
  const reset = byId("reset");
  const feedback = byId("feedback");
  next.hidden = reset.hidden = false;
  next.onclick = () => {
    current = (current + 1) % prompts.length;
    example.firstChild!.textContent = prompts[current];
    feedback.textContent = "";
  };
  reset.onclick = () => {
    feedback.textContent = example.resetPreference() ? "Preference reset." : "Reset for this page.";
    setTimeout(() => feedback.textContent = "", 2500);
  };

  const apps = example.providers;
  const featured = ["chatgpt", "claude", "cursor", "vscode", "zed"];
  for (const { id, name } of apps) {
    const item = document.createElement("span");
    item.append(icon(id), name);
    byId(featured.includes(id) ? "logos" : "others").append(item);
  }
  const more = byId("more");
  const others = byId("others");
  const label = "+" + others.childElementCount + " more";
  more.textContent = label;
  more.onclick = () => {
    others.hidden = !others.hidden;
    more.setAttribute("aria-expanded", String(!others.hidden));
    more.textContent = others.hidden ? label : "Show less";
  };
  more.parentElement!.hidden = false;

  const copy = byId("copy");
  const code = byId("code");
  copy.hidden = false;
  copy.onclick = async () => {
    const caption = copy.querySelector("span")!;
    try {
      await navigator.clipboard.writeText(code.textContent!);
      caption.textContent = "Copied!";
    } catch {
      window.getSelection()?.selectAllChildren(code);
      caption.textContent = "Select & copy";
    }
    setTimeout(() => caption.textContent = "Copy", 2000);
  };

  const input = byId("clients") as HTMLTextAreaElement;
  const defaults = apps.map(app => app.id).join(" ");
  input.value = defaults;
  const attribute = byId("client-attribute");
  const update = () => {
    example.setAttribute("clients", input.value);
    const providers = example.providers;
    const ids = providers.map(app => app.id).join(" ");
    attribute.textContent = ids === defaults ? "" : ' clients="' + ids + '"';
    document.querySelector("output")!.textContent = ids === defaults ? "" : providers.map(app => app.name).join(" → ") || "Copy only";
  };
  input.oninput = update;
  update();
  byId("defaults").onclick = () => {
    input.value = defaults;
    update();
  };
  byId("editor").hidden = false;
}

if (!document.documentElement.hidden && window === window.top) landingPage();
