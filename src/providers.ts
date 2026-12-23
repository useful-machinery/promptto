import { formatDraft } from "./draft.js";

// The picker bundle uses only the public names and IDs.
const adapters = [
  { id: "chatgpt", name: "ChatGPT" },
  { id: "claude", name: "Claude" },
  { id: "cursor", name: "Cursor" },
  { id: "devin-desktop", name: "Devin Desktop" },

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
  claude: "claude://new?surface=chat&q=",
  cursor: "cursor://anysphere.cursor-deeplink/prompt?text=",
  "devin-desktop": "devin://cascade?prompt=",
  v0: "https://v0.app/?q=",
  t3: "https://t3.chat/new?q=",
  scira: "https://scira.ai/?q=",
  perplexity: "https://www.perplexity.ai/search?q=",
  grok: "https://grok.com/?q=",
  aistudio: "https://aistudio.google.com/prompts/new_chat?prompt=",
  devin: "https://app.devin.ai/?prompt=",
};

export type Target = {
  os: "macos" | "windows" | "linux";
  browser: string;
  clientVersion: string;
};

export type Verification = Target & {
  id: ProviderId;
  testedOn: string;
  evidence: string;
  maxEncodedLength: number;
};

// Add a row only after the real client passes the acceptance suite.
const verified: readonly Verification[] = [];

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
  target?: Target;
  text: string;
  context?: string;
};

// Internal test seam. The core entry point always uses the bundled evidence.
export function resolveVerified(request: HandoffRequest, records: readonly Verification[]) {
  const { id, clients, target, text, context, ...extra } = request;
  if (Object.keys(extra).length) throw new Error("Unsupported handoff option.");
  const draft = formatDraft(text, context);
  const adapter = adapters.find(a => a.id === id);
  if (!adapter || !listProviders(clients).some(p => p.id === id)) return undefined;
  if (!target || !target.browser || !target.clientVersion) return undefined;
  const row = records.find(r => r.id === id && r.os === target.os &&
    r.browser === target.browser && r.clientVersion === target.clientVersion);
  if (!row || !Number.isSafeInteger(row.maxEncodedLength) || row.maxEncodedLength <= 0) return undefined;

  // Conservatively keep command lines and mentions on the clipboard path.
  if (/^\s*\/|@/m.test(draft) || draft.length > row.maxEncodedLength) return undefined;
  const encoded = encodeURIComponent(draft);
  return encoded.length <= row.maxEncodedLength ? prefixes[adapter.id] + encoded : undefined;
}

export function resolveHandoff(request: HandoffRequest) {
  return resolveVerified(request, verified);
}

function canPreview(draft: string) {
  return draft.length <= 4096 && !/^\s*\/|@/m.test(draft) && encodeURIComponent(draft).length <= 4096;
}

// Local resolver pilot only. Never use a publisher-supplied destination.
export function previewLink(id: ProviderId, draft: string) {
  const adapter = adapters.find(a => a.id === id);
  if (!adapter || !canPreview(draft)) return undefined;
  return prefixes[id] + encodeURIComponent(draft);
}
