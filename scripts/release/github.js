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

export async function uploadAsset(release, name, bytes) {
  const url = new URL(release.upload_url.split("{")[0]);
  url.searchParams.set("name", name);
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.GH_TOKEN}`,
      "Content-Type": "application/zip",
    },
    body: bytes,
  });
  if (!response.ok) throw new Error(`Failed to upload ${name}: HTTP ${response.status}`);
  return response.json();
}
