import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { uploadAsset } from "./github.js";

const excluded = [".claude", ".vscode", "node_modules", "claude-hooks", ".claude-plugin"];

export function codexZip(sha) {
  // Archive only committed files, without .git or local build artifacts.
  return execFileSync("git", [
    "archive", "--format=zip", sha, "--", ".",
    ...excluded.map(dir => `:(exclude)${dir}`),
  ], { maxBuffer: 64 * 1024 * 1024 });
}

export async function attachCodexZip(release, sha) {
  const name = `sonarqube-codex-${release.tag_name}.zip`;
  const zip = codexZip(sha);
  const digest = "sha256:" + createHash("sha256").update(zip).digest("hex");

  // A retry after a failed publish may already have the correct asset.
  const existing = release.assets.find(asset => asset.name === name);
  const asset = existing ?? await uploadAsset(release, name, zip);
  if (asset.state !== "uploaded" || asset.digest !== digest) {
    throw new Error(`Invalid or stale ${name}. Remove it from the draft and retry.`);
  }
  console.log(`Verified ${name} from ${sha} (${digest})`);
}
