import { createServer } from "node:http";
import { buildSite } from "./resolver.js";

const host = "127.0.0.1";
const port = 8000;
createServer(async (request, response) => {
  if (request.url.split("?")[0] !== "/") return response.writeHead(404).end();
  try {
    const { html } = await buildSite();
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    response.end(html);
  } catch (error) {
    console.error(error);
    response.writeHead(500).end("Build failed");
  }
}).listen(port, host, () => console.log(`promptto http://${host}:${port}/`));
