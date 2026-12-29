import { createHash } from "node:crypto";
import { readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";

export const outputs = { site: "text", sha256: "text" };
export const files = ["index.html", "promptto.js", "resolve/index.html"];

export function digest(bodies: (string | Uint8Array)[]) {
  const hash = createHash("sha256");
  for (const body of bodies) hash.update(String(Buffer.byteLength(body)) + ":").update(body);
  return hash.digest("hex");
}

export default function artifact() {
  const site = realpathSync("result");
  return { site, sha256: digest(files.map(file => readFileSync(join(site, file)))) };
}
