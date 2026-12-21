import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const bytes = gzipSync(readFileSync("dist/promptto.js")).length;
console.log(`promptto.js: ${bytes} bytes gzipped`);
if (bytes > 10 * 1024) throw new Error("Exceeded 10 KiB budget");
