import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { build } from "esbuild";
import { componentStyle } from "../src/styles.ts";

const hash = text => "'sha256-" + createHash("sha256").update(text).digest("base64") + "'";
async function bundle(entry, format = "iife") {
  const result = await build({ entryPoints: [entry], bundle: true, minify: true, format, write: false });
  return result.outputFiles[0].text;
}

export async function buildSite() {
  const [template, css, resolver, component, site, callback] = await Promise.all([
    readFile("resolver/index.html", "utf8"), readFile("resolver/style.css", "utf8"),
    bundle("src/resolver.ts"), bundle("src/element.ts", "esm"), bundle("src/site.ts"),
    readFile("resolver/promptto-return.html", "utf8")
  ]);
  const parts = {
    css, resolver, component, site, callback: Buffer.from(callback).toString("base64"),
    scripts: [resolver, component, site].map(hash).join(" "),
    styles: [css, componentStyle].map(hash).join(" ")
  };
  return template.replace(/{{(\w+)}}/g, (_, key) => parts[key]);
}

if (import.meta.main) {
  await mkdir("dist/site", { recursive: true });
  await writeFile("dist/site/index.html", await buildSite());
  await copyFile("resolver/promptto-return.html", "dist/promptto-return.html");
}
