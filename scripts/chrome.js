import { chromium } from "playwright-core";

export function launchChrome() {
  const executablePath = process.env.PROMPTTO_CHROMIUM;
  return chromium.launch(executablePath ? { executablePath } : { channel: "chrome" });
}
