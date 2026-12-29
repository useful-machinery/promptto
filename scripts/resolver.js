import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { build, transform } from "esbuild";
import pkg from "../package.json" with { type: "json" };

const { version } = pkg;

const hash = text => "'sha256-" + createHash("sha256").update(text).digest("base64") + "'";
async function bundle(entry, format = "iife", define = {}) {
  const result = await build({ entryPoints: [entry], define, bundle: true, minify: true, format, write: false });
  return result.outputFiles[0].text;
}

export async function buildSite() {
  const { code: componentStyle } = await transform(await readFile("src/styles.css", "utf8"), {
    loader: "css", minify: true
  });
  const define = { PROMPTTO_VERSION: JSON.stringify(version), PROMPTTO_STYLE: JSON.stringify(componentStyle) };
  const [template, css, resolver, js, site, license, logo] = await Promise.all([
    readFile("resolver/index.html", "utf8"), readFile("resolver/style.css", "utf8"),
    bundle("src/resolver.ts"), bundle("src/element.ts", "esm", define), bundle("src/site.ts"),
    readFile("LICENSE", "utf8"),
    readFile("docs/assets/a-bit-of-useful-machinery.svg", "utf8")
  ]);
  // Use identical licensed files for the embedded downloads and the build output.
  const component = `/*! promptto v${version} */\n` + js + "/*!\n" + license + "*/\n";
  const handler = `<!doctype html><meta charset="utf-8"><meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src ${hash(resolver)}; base-uri 'none'; form-action 'none'">
<title>promptto</title><script>${resolver}</script>`;
  const parts = {
    // The standalone logo styles every SVG. Scope its colors to the light footer instead.
    logo: logo.replace(/<style>.*?<\/style>/s, ""),
    version, css, component, site,
    scripts: [component, site].map(hash).join(" "),
    styles: [css, componentStyle].map(hash).join(" ")
  };
  const html = template.replace(/{{(\w+)}}/g, (_, key) => parts[key]);
  return { html, component, handler };
}

if (import.meta.main) {
  await mkdir("dist/site/resolve", { recursive: true });
  const { html, component, handler } = await buildSite();
  await writeFile("dist/site/index.html", html);
  await writeFile("dist/promptto.js", component);
  await writeFile("dist/site/promptto.js", component);
  await writeFile("dist/site/resolve/index.html", handler);
  // Prevent Cloudflare Web Analytics from injecting a beacon into the HTML.
  await writeFile("dist/site/_headers", `/*
  Cache-Control: public, max-age=0, must-revalidate, no-transform
/promptto.js
  Access-Control-Allow-Origin: *
`);
}
