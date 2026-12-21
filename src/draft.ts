export function formatDraft(text: string, context?: string): string {
  if (!text.trim() || !text.isWellFormed() || text.includes("\0")) {
    throw new Error("Provide a nonblank prompt with valid Unicode and no NUL characters.");
  }
  const body = text.replace(/\r\n?/g, "\n");
  if (context === undefined) return body;

  // The URL parser can silently repair incomplete schemes and strip control characters.
  const invalid = new Error("Use an absolute HTTPS reference without credentials.");
  if (!context.isWellFormed() || !/^https:\/\/[^/?#]+/i.test(context) ||
      /[\s\x00-\x1f\x7f\\]/u.test(context) || /^https:\/\/[^/?#]*@/i.test(context) ||
      !URL.canParse(context)) throw invalid;
  const url = new URL(context);
  if (!url.hostname || url.username || url.password) throw invalid;
  return body + "\n\nContext: " + context;
}
