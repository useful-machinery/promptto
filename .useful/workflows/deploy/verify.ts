import { createHash } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";

export const inputs = { sha256: "text" };
export const outputs = {};

export default async function verify({ sha256 }: { sha256: string }) {
  await Promise.all(["promptto.link", "useful-machinery-promptto.pages.dev"].map(async host => {
    for (let attempt = 1; ; attempt++) {
      try {
        const response = await fetch(`https://${host}/`, {
          redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10000)
        });
        if (response.status !== 200) throw Error(`${host} returned ${response.status}`);
        const hash = createHash("sha256").update(new Uint8Array(await response.arrayBuffer())).digest("hex");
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
