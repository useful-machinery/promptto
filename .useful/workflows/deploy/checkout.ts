import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const inputs = { commit: "text" };
export const outputs = { directory: "text" };

export default function checkout({ commit }: { commit: string }) {
  if (!/^[0-9a-f]{40}$/.test(commit)) throw Error("Expected a full commit SHA");
  const directory = mkdtempSync(join(tmpdir(), "promptto-deploy-"));
  try {
    execFileSync("git", ["clone", "--depth=1", "--branch=main", "--single-branch",
      "https://github.com/useful-machinery/promptto.git", directory]);
    const head = execFileSync("git", ["rev-parse", "HEAD"], { cwd: directory, encoding: "utf8" });
    if (head.trim() !== commit) throw Error("Only the current main commit can be deployed");
    return { directory };
  } catch (error) {
    rmSync(directory, { recursive: true, force: true });
    throw error;
  }
}
