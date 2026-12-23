import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { build } from "esbuild";

const { outputFiles } = await build({
  entryPoints: ["src/resolver.ts"], bundle: true, minify: true, write: false
});
const script = outputFiles[0].text;
const style = await readFile("resolver/style.css", "utf8");
const hash = text => "'sha256-" + createHash("sha256").update(text).digest("base64") + "'";
const html = (await readFile("resolver/index.html", "utf8"))
  .replace("SCRIPT_HASH", hash(script))
  .replace("STYLE_HASH", hash(style))
  .replace("/* style */", () => style)
  .replace("/* script */", () => script);
await mkdir("dist/site", { recursive: true });
await writeFile("dist/site/index.html", html);
