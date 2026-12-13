import { execFileSync } from "node:child_process";
import { cpSync, chmodSync, existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import getExePath from "../node_modules/typescript/lib/getExePath.js";

let compiler = getExePath();
if (process.platform === "darwin" && process.cwd().startsWith("/Volumes/")) {
  const checksum = createHash("sha256").update(readFileSync(compiler)).digest("hex").slice(0, 16);
  const directory = join(tmpdir(), `xbox-decision-ts-${checksum}`);
  const local = join(directory, basename(compiler));
  if (!existsSync(local)) {
    cpSync(dirname(compiler), directory, { recursive: true });
    chmodSync(local, 0o700);
  }
  compiler = local;
}
execFileSync(compiler, process.argv.slice(2), { stdio: "inherit" });
