import { readFileSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { attachCodexZip } from "./codex.js";
import { assertTagDoesNotExist, findRelease, publishDraft } from "./github.js";

async function main() {
  const version = process.env.RELEASE_BRANCH.slice("release/".length);
  execFileSync(process.execPath, ["scripts/version.js", "--check", version], { stdio: "inherit" });

  assertTagDoesNotExist(version);
  const release = findRelease(version);
  if (!release) throw new Error(`Missing draft for ${version}`);
  if (!release.draft) throw new Error(`Release ${version} is already published`);

  const zip = readFileSync(join(process.env.RUNNER_TEMP, "codex.zip"));
  await attachCodexZip(release, process.env.RELEASE_SHA, zip);
  const published = publishDraft(release.id, process.env.RELEASE_SHA);
  console.log(published.html_url);
}

await main();
