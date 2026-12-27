export function formatDraft(text: string): string {
  if (!text.trim() || !text.isWellFormed() || text.includes("\0")) {
    throw new Error("Provide a nonblank prompt with valid Unicode and no NUL characters.");
  }
  return text.replace(/\r\n?/g, "\n");
}
