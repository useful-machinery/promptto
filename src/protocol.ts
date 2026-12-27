import { formatDraft } from "./draft.js";

export function parsePromptUri(uri: string) {
  const invalid = new Error("Invalid prompt link.");
  if (!/^promptto:\?/i.test(uri)) throw invalid;
  // URLSearchParams would turn literal plus signs into spaces and repair invalid UTF-8.
  const match = /^prompt=([a-zA-Z0-9._~+%-]+)$/.exec(uri.slice("promptto:?".length));
  if (!match) throw invalid;
  return formatDraft(decodeURIComponent(match[1]));
}
