import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { buildSite } from "./resolver.js";

const host = "127.0.0.1";
const port = Number(process.env.PORT || 8000);
createServer(async (request, response) => {
  const path = request.url.split("?")[0];
  try {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("Content-Type", "text/html; charset=utf-8");
    if (path === "/preferences" && request.headers.host !== host + ":" + port) {
      if (request.url.includes("?popup") || request.url.includes("?redirect")) response.setHeader("Content-Security-Policy", "frame-src 'none'");
      if (request.url.endsWith("&strict")) response.setHeader("Cross-Origin-Opener-Policy", "same-origin");
      if (request.url.endsWith("&allow")) response.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
      return response.end((await readFile("scripts/preferences.html", "utf8")).replaceAll("PORT", String(port)));
    }
    if (path === "/promptto.js") {
      response.setHeader("Access-Control-Allow-Origin", "*");
      response.setHeader("Content-Type", "text/javascript");
      return response.end((await buildSite()).component);
    }
    if (path === "/resolve/") return response.end((await buildSite()).handler);
    if (path === "/") return response.end((await buildSite()).html);
    response.writeHead(404).end();
  } catch (error) {
    console.error(error);
    response.writeHead(500).end("Build failed");
  }
}).listen(port, host, () => console.log(`promptto http://${host}:${port}/ · http://localhost:${port}/preferences`));
