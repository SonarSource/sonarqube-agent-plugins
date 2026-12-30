import { createHash } from "node:crypto";
import { uploadAsset } from "./github.js";

export async function attachCodexZip(release, sha, zip) {
  const name = `sonarqube-codex-${release.tag_name}.zip`;
  const digest = "sha256:" + createHash("sha256").update(zip).digest("hex");

  // A retry after a failed publish may already have the correct asset.
  const existing = release.assets.find(asset => asset.name === name);
  const asset = existing ?? await uploadAsset(release, name, zip);
  if (asset.state === "uploaded" && !asset.digest) {
    throw new Error(`Missing SHA-256 digest for ${name}. Leaving the release in draft.`);
  }
  if (asset.state !== "uploaded" || asset.digest !== digest) {
    throw new Error(`Invalid or stale ${name}. Remove it from the draft and retry.`);
  }
  console.log(`Verified ${name} from ${sha} (${digest})`);
}
