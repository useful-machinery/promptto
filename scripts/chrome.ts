import { chromium } from "playwright-core";

export function launchChrome(executablePath = process.env.PROMPTTO_CHROMIUM) {
  return chromium.launch(executablePath ? { executablePath } : { channel: "chrome" });
}
