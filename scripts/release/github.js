import { execFileSync } from "node:child_process";

function api(path, ...args) {
  return ghApi(`repos/{owner}/{repo}/${path}`, ...args);
}

function ghApi(endpoint, ...args) {
  return JSON.parse(execFileSync("gh", ["api", endpoint, ...args], { encoding: "utf8" }));
}

export function assertTagDoesNotExist(version) {
  const tag = `tags/${version}`;
  if (api(`git/matching-refs/${tag}`).some(ref => ref.ref === `refs/${tag}`)) {
    throw new Error(`Tag ${version} already exists`);
  }
}

export function findRelease(version) {
  const releases = api("releases", "--paginate", "--slurp").flat();
  const matches = releases.filter(release => release.tag_name === version);
  if (matches.length > 1) throw new Error(`Multiple releases found for ${version}`);
  return matches[0];
}

export function createDraft(version, sha) {
  return api("releases",
    "-f", `tag_name=${version}`,
    "-f", `name=${version}`,
    "-f", `target_commitish=${sha}`,
    "-F", "draft=true");
}

export function publishDraft(id, sha) {
  return api(`releases/${id}`, "--method", "PATCH",
    "-f", `target_commitish=${sha}`,
    "-F", "draft=false");
}

export function uploadAsset(id, name, file) {
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error("Invalid GitHub release ID");
  const endpoint = `https://uploads.github.com/repos/{owner}/{repo}/releases/${id}/assets`;
  return ghApi(`${endpoint}?name=${encodeURIComponent(name)}`, "--method", "POST",
    "-H", "Content-Type: application/zip", "--input", file);
}
