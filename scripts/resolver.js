import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { build } from "esbuild";
import { componentStyle } from "../src/styles.ts";
import pkg from "../package.json" with { type: "json" };

const { version } = pkg;
const define = { PROMPTTO_VERSION: JSON.stringify(version) };

const hash = text => "'sha256-" + createHash("sha256").update(text).digest("base64") + "'";
async function bundle(entry, format = "iife") {
  const result = await build({ entryPoints: [entry], define, bundle: true, minify: true, format, write: false });
  return result.outputFiles[0].text;
}

export async function buildSite() {
  const [template, css, resolver, js, site, page, license, logo] = await Promise.all([
    readFile("resolver/index.html", "utf8"), readFile("resolver/style.css", "utf8"),
    bundle("src/resolver.ts"), bundle("src/element.ts", "esm"), bundle("src/site.ts"),
    readFile("resolver/promptto-return.html", "utf8"), readFile("LICENSE", "utf8"),
    readFile("docs/assets/a-bit-of-useful-machinery.svg", "utf8")
  ]);
  // Use identical licensed files for the embedded downloads and the build output.
  const component = `/*! promptto v${version} */\n` + js + "/*!\n" + license + "*/\n";
  const callback = `<!-- promptto v${version} -->\n` + page + "<!--\n" + license + "-->\n";
  const parts = {
    // The standalone logo styles every SVG. Scope its colors to the light footer instead.
    logo: logo.replace(/<style>.*?<\/style>/s, ""),
    version, css, resolver, component, site, callback: Buffer.from(callback).toString("base64"),
    scripts: [resolver, component, site].map(hash).join(" "),
    styles: [css, componentStyle].map(hash).join(" ")
  };
  const html = template.replace(/{{(\w+)}}/g, (_, key) => parts[key]);
  return { html, component, callback };
}

if (import.meta.main) {
  await mkdir("dist/site", { recursive: true });
  const { html, component, callback } = await buildSite();
  await writeFile("dist/site/index.html", html);
  await writeFile("dist/promptto.js", component);
  await writeFile("dist/promptto-return.html", callback);
}
