import { createHash } from "node:crypto";
import { downloadAsset, uploadAsset } from "./github.js";

async function matchesZip(asset, zip, digest) {
  if (asset.state !== "uploaded") return false;
  if (asset.digest) return asset.digest === digest;
  // GitHub may omit the digest. Verify the actual draft bytes before publishing.
  return zip.equals(await downloadAsset(asset));
}

export async function attachCodexZip(release, sha, zip) {
  const name = `sonarqube-codex-${release.tag_name}.zip`;
  const digest = "sha256:" + createHash("sha256").update(zip).digest("hex");

  // A retry after a failed publish may already have the correct asset.
  const existing = release.assets.find(asset => asset.name === name);
  const asset = existing ?? await uploadAsset(release, name, zip);
  if (!(await matchesZip(asset, zip, digest))) {
    throw new Error(`Invalid or stale ${name}. Remove it from the draft and retry.`);
  }
  console.log(`Verified ${name} from ${sha} (${digest})`);
}
