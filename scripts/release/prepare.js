import { appendFileSync } from "node:fs";
import { assertTagDoesNotExist, createDraft, findRelease } from "./github.js";
import { bumpVersion, nextVersion } from "./version.js";

function main() {
  const version = nextVersion(process.env.BUMP);
  assertTagDoesNotExist(version);
  const existing = findRelease(version);
  if (existing && !existing.draft) throw new Error(`Release ${version} already published: ${existing.html_url}`);

  bumpVersion(version);
  const release = existing ?? createDraft(version, process.env.RELEASE_SHA);
  appendFileSync(process.env.GITHUB_OUTPUT, `version=${version}\nurl=${release.html_url}\n`);
}

main();
