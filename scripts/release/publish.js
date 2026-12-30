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

  await attachCodexZip(release, process.env.RELEASE_SHA);
  const published = publishDraft(release.id, process.env.RELEASE_SHA);
  console.log(published.html_url);
}

await main();
