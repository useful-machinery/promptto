import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, resolve } from "node:path";

export const inputs = { directory: "text" };

export default function cleanup({ directory }: { directory: string }) {
  if (dirname(directory) !== resolve(tmpdir()) || !/^promptto-deploy-[a-zA-Z0-9]{6}$/.test(basename(directory))) {
    throw Error("Unexpected checkout path");
  }
  rmSync(directory, { recursive: true, force: true });
  return {};
}
