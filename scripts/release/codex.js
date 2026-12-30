import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { uploadAsset } from "./github.js";

export function attachCodexZip(release, sha, file) {
  const name = `sonarqube-codex-${release.tag_name}.zip`;
  const digest = "sha256:" + createHash("sha256").update(readFileSync(file)).digest("hex");

  // A retry after a failed publish may already have the correct asset.
  const existing = release.assets.find(asset => asset.name === name);
  const asset = existing ?? uploadAsset(release.id, name, file);
  if (asset.state === "uploaded" && !asset.digest) {
    throw new Error(`Missing SHA-256 digest for ${name}. Leaving the release in draft.`);
  }
  if (asset.state !== "uploaded" || asset.digest !== digest) {
    throw new Error(`Invalid or stale ${name}. Remove it from the draft and retry.`);
  }
  console.log(`Verified ${name} from ${sha} (${digest})`);
}
