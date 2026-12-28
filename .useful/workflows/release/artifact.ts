import { createHash } from "node:crypto";
import { readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";

export const outputs = { site: "text", sha256: "text" };

export default function artifact() {
  const site = realpathSync("result");
  const html = readFileSync(join(site, "index.html"));
  return { site, sha256: createHash("sha256").update(html).digest("hex") };
}
