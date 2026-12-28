import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const inputs = { commit: "text" };

export default function upload({ commit }: { commit: string }) {
  const token = process.env.PROMPTTO_PAGES_TOKEN;
  if (!token || !process.env.CLOUDFLARE_ACCOUNT_ID) throw Error("Missing Pages token or account ID");
  // Wrangler creates .wrangler/tmp in its working directory. The Nix site is read-only.
  const cwd = mkdtempSync(join(tmpdir(), "promptto-wrangler-"));
  try {
    execFileSync("wrangler", [
      "pages", "deploy", process.cwd(), "--project-name", "useful-machinery-promptto",
      "--branch", "main", "--commit-hash", commit
    ], { cwd, stdio: "inherit", env: { ...process.env, CLOUDFLARE_API_TOKEN: token } });
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
  return {};
}
