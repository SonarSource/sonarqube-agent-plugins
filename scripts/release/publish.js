import { appendFileSync } from "node:fs";
import { assertTagDoesNotExist, findRelease, publishDraft } from "./github.js";
import { checkVersion } from "./version.js";

function main() {
  const version = process.env.RELEASE_BRANCH.slice("release/".length);
  checkVersion(version);

  assertTagDoesNotExist(version);
  const release = findRelease(version);
  if (!release) throw new Error(`Missing draft for ${version}`);
  if (!release.draft) throw new Error(`Release ${version} is already published`);

  const published = publishDraft(release.id, process.env.RELEASE_SHA);
  console.log(published.html_url);

  const [major, minor] = version.split(".").map(Number);
  appendFileSync(process.env.GITHUB_OUTPUT, `version=${version}\nnext-jira-version=${major}.${minor + 1}\n`);
}

main();
