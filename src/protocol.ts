import { formatDraft } from "./draft.js";

export function parsePromptUri(uri: string) {
  const invalid = new Error("Invalid prompt link.");
  if (!/^promptto:\?/i.test(uri)) throw invalid;
  const fields = new Map<string, string>();
  // URLSearchParams would turn literal plus signs into spaces and repair invalid UTF-8.
  for (const field of uri.slice("promptto:?".length).split("&")) {
    const match = /^(prompt|context)=([a-zA-Z0-9._~+%-]+)$/.exec(field);
    if (!match || fields.has(match[1])) throw invalid;
    fields.set(match[1], decodeURIComponent(match[2]));
  }
  const prompt = fields.get("prompt");
  if (!prompt) throw invalid;
  return formatDraft(prompt, fields.get("context"));
}
