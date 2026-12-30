import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { downloadAsset, uploadAsset } from "./github.js";

const excluded = [".claude", ".vscode", "node_modules", "claude-hooks", ".claude-plugin"];

export function codexZip(sha) {
  // Pass only literal top-level entries from the release commit, never the working tree.
  const entries = execFileSync("/usr/bin/git", ["ls-tree", "-z", "--name-only", sha], { encoding: "utf8" })
    .split("\0")
    .filter(entry => entry && !excluded.includes(entry));
  if (!entries.includes(".codex-plugin")) throw new Error("Missing Codex plugin directory");
  return execFileSync("/usr/bin/git", [
    "--literal-pathspecs", "archive", "--format=zip", sha, "--", ...entries,
  ], { maxBuffer: 64 * 1024 * 1024 });
}

async function matchesZip(asset, zip, digest) {
  if (asset.state !== "uploaded") return false;
  if (asset.digest) return asset.digest === digest;
  // GitHub may omit the digest. Verify the actual draft bytes before publishing.
  return zip.equals(await downloadAsset(asset));
}

export async function attachCodexZip(release, sha) {
  const name = `sonarqube-codex-${release.tag_name}.zip`;
  const zip = codexZip(sha);
  const digest = "sha256:" + createHash("sha256").update(zip).digest("hex");

  // A retry after a failed publish may already have the correct asset.
  const existing = release.assets.find(asset => asset.name === name);
  const asset = existing ?? await uploadAsset(release, name, zip);
  if (!(await matchesZip(asset, zip, digest))) {
    throw new Error(`Invalid or stale ${name}. Remove it from the draft and retry.`);
  }
  console.log(`Verified ${name} from ${sha} (${digest})`);
}
