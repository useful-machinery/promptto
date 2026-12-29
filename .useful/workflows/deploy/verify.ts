import { digest, files } from "../release/artifact.ts";
import { setTimeout as wait } from "node:timers/promises";

export const inputs = { sha256: "text" };
export const outputs = {};

export default async function verify({ sha256 }: { sha256: string }) {
  await Promise.all(["promptto.link", "useful-machinery-promptto.pages.dev"].map(async host => {
    for (let attempt = 1; ; attempt++) {
      try {
        const bodies = await Promise.all(files.map(async file => {
          const path = file.replace(/index\.html$/, "");
          const response = await fetch(`https://${host}/${path}`, {
            redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10000)
          });
          if (response.status !== 200) throw Error(`${host}/${path} returned ${response.status}`);
          if (file === "promptto.js" && response.headers.get("access-control-allow-origin") !== "*")
            throw Error("Hosted component needs CORS");
          return new Uint8Array(await response.arrayBuffer());
        }));
        const hash = digest(bodies);
        if (hash !== sha256) throw Error(`${host} served ${hash}, expected ${sha256}`);
        return;
      } catch (error) {
        if (attempt === 12) throw error;
        await wait(5000);
      }
    }
  }));
  return {};
}
