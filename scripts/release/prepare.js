import { appendFileSync } from "node:fs";
import { assertTagDoesNotExist, createDraft, findRelease } from "./github.js";
import { bumpVersion } from "./version.js";

function main() {
  const version = process.env.RELEASE_VERSION;
  if (!version) throw new Error("Missing release version");
  assertTagDoesNotExist(version);
  const existing = findRelease(version);
  if (existing && !existing.draft) throw new Error(`Release ${version} already published: ${existing.html_url}`);

  bumpVersion(version);
  const release = existing ?? createDraft(version, process.env.RELEASE_SHA);
  appendFileSync(process.env.GITHUB_OUTPUT, `url=${release.html_url}\n`);
}

main();
