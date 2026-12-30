import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { assertTagDoesNotExist, createDraft, findRelease } from "./github.js";

function nextVersion(current, bump) {
  const [major, minor, patch] = current.split(".").map(Number);
  switch (bump) {
    case "major": return `${major + 1}.0.0`;
    case "minor": return `${major}.${minor + 1}.0`;
    case "patch": return `${major}.${minor}.${patch + 1}`;
    default: throw new Error("Choose major, minor or patch");
  }
}

function manifests(...args) {
  execFileSync(process.execPath, ["scripts/version.js", ...args], { stdio: "inherit" });
}

function main() {
  manifests("--check");
  const current = JSON.parse(readFileSync("package.json", "utf8")).version;
  const version = nextVersion(current, process.env.BUMP);
  assertTagDoesNotExist(version);
  const existing = findRelease(version);
  if (existing && !existing.draft) throw new Error(`Release ${version} already published: ${existing.html_url}`);

  manifests(version);
  const release = existing ?? createDraft(version, process.env.RELEASE_SHA);
  appendFileSync(process.env.GITHUB_OUTPUT, `version=${version}\nurl=${release.html_url}\n`);
}

main();
