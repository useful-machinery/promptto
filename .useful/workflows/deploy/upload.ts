import { execFileSync } from "node:child_process";

export const inputs = { commit: "text" };

export default function upload({ commit }: { commit: string }) {
  const token = process.env.PROMPTTO_PAGES_TOKEN;
  if (!token || !process.env.CLOUDFLARE_ACCOUNT_ID) throw Error("Missing Pages token or account ID");
  execFileSync("wrangler", [
    "pages", "deploy", process.cwd(), "--project-name", "useful-machinery-promptto",
    "--branch", "main", "--commit-hash", commit
  ], { stdio: "inherit", env: { ...process.env, CLOUDFLARE_API_TOKEN: token } });
  return {};
}
