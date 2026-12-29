export function formatDraft(text: string): string {
  if (!text.trim() || !text.isWellFormed() || text.includes("\0")) {
    throw new Error("Use nonblank Unicode text without NUL.");
  }
  return text.replace(/\r\n?/g, "\n");
}
