import { execFileSync } from "node:child_process";

function api(path, ...args) {
  const endpoint = `repos/{owner}/{repo}/${path}`;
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

function authorization() {
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  if (!token) throw new Error("Set GH_TOKEN or GITHUB_TOKEN to manage release assets");
  return `Bearer ${token}`;
}

function uploadPath(id) {
  const repository = process.env.GITHUB_REPOSITORY;
  if (!repository || !/^[\w.-]+\/[\w.-]+$/.test(repository)) {
    throw new Error("Expected GITHUB_REPOSITORY in owner/repo format");
  }
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error("Invalid GitHub release ID");
  return `/repos/${repository}/releases/${id}/assets`;
}

export async function uploadAsset(release, name, bytes) {
  const url = new URL("https://uploads.github.com");
  url.pathname = uploadPath(release.id);
  url.searchParams.set("name", name);
  const response = await fetch(url, {
    method: "POST",
    redirect: "error",
    headers: {
      Authorization: authorization(),
      "Content-Type": "application/zip",
    },
    body: bytes,
  });
  if (!response.ok) throw new Error(`Failed to upload ${name}: HTTP ${response.status}`);
  return response.json();
}
