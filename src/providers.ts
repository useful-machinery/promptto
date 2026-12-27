import { formatDraft } from "./draft.js";

// The picker bundle uses only the public names and IDs.
const adapters = [
  { id: "chatgpt", name: "ChatGPT" },
  { id: "claude", name: "Claude" },
  { id: "cursor", name: "Cursor" },
  { id: "devin-desktop", name: "Devin Desktop" },
  { id: "antigravity", name: "Antigravity" },
  { id: "claude-code", name: "Claude Code" },
  { id: "claude-cowork", name: "Claude Cowork" },
  { id: "copilot", name: "GitHub Copilot" },
  { id: "goose", name: "Goose" },
  { id: "vscode", name: "VS Code" },
  { id: "zed", name: "Zed" },

  { id: "v0", name: "v0" },
  { id: "t3", name: "T3 Chat" },
  { id: "scira", name: "Scira" },
  { id: "perplexity", name: "Perplexity" },
  { id: "grok", name: "Grok" },
  { id: "aistudio", name: "Google AI Studio" },
  { id: "devin", name: "Devin Cloud" },
] as const;

export type ProviderId = typeof adapters[number]["id"];
// Keep destination URLs out of the preference picker bundle.
const prefixes: Record<ProviderId, string> = {
  // ChatGPT desktop retains the codex:// scheme for compatibility.
  chatgpt: "codex://threads/new?prompt=",
  claude: "claude://claude.ai/new?q=",
  cursor: "cursor://anysphere.cursor-deeplink/prompt?text=",
  "devin-desktop": "devin://cascade?prompt=",
  "antigravity": "antigravity://open?prompt=",
  "claude-code": "claude://code/new?q=",
  "claude-cowork": "claude://cowork/new?q=",
  "copilot": "ghapp://session/new?prompt=",
  "goose": "goose://new-session?prompt=",
  "vscode": "vscode://GitHub.Copilot-Chat/chat?prompt=",
  "zed": "zed://agent?prompt=",
  v0: "https://v0.app/?q=",
  t3: "https://t3.chat/new?q=",
  scira: "https://scira.ai/?q=",
  perplexity: "https://www.perplexity.ai/search?q=",
  grok: "https://grok.com/?q=",
  aistudio: "https://aistudio.google.com/prompts/new_chat?prompt=",
  devin: "https://app.devin.ai/?prompt=",
};

export function listProviders(clients?: string | null) {
  const ids = clients == null ? adapters.map(a => a.id) : clients.split(/\s+/);
  return [...new Set(ids)].flatMap(id => {
    const adapter = adapters.find(a => a.id === id);
    return adapter ? [{ id: adapter.id, name: adapter.name }] : [];
  });
}

export type HandoffRequest = {
  id: string;
  clients?: string | null;
  text: string;
};

// Build links locally from the registry. Never accept a destination from the picker.
export function linksForDraft(draft: string, clients?: string | null) {
  if (/^\s*\/|@/m.test(draft) || draft.length > 4096) return [];
  const encoded = encodeURIComponent(draft);
  if (encoded.length > 4096) return [];
  return listProviders(clients).flatMap(p => {
    // VS Code decodes the URI query before Copilot Chat parses its parameters.
    const value = p.id === "vscode" ? encodeURIComponent(encoded) : encoded;
    return value.length > 4096 ? [] : [{ ...p, url: prefixes[p.id] + value }];
  });
}

export function resolveHandoff(request: HandoffRequest) {
  const { id, clients, text, ...extra } = request;
  if (Object.keys(extra).length) throw new Error("Unsupported handoff option.");
  return linksForDraft(formatDraft(text), clients).find(p => p.id === id)?.url;
}
