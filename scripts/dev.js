import { context } from "esbuild";
import "./resolver.js";

const host = "127.0.0.1";
const component = await context({
  entryPoints: ["src/element.ts"], bundle: true, format: "esm", outfile: "demo/dist/promptto.js"
});
const resolver = await context({});
await resolver.serve({ host, port: 8001, servedir: "dist/site" });
await component.serve({ host, port: 8000, servedir: "demo" });
console.log("Component http://127.0.0.1:8000/\nResolver  http://127.0.0.1:8001/");
