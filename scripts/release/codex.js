import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { downloadAsset, uploadAsset } from "./github.js";

const excluded = new Set([".claude", ".vscode", "node_modules", "claude-hooks", ".claude-plugin"]);

// Only use known Git installations in the release job, independent of the checkout and PATH.
const gitPath = ["/usr/bin/git", "/usr/local/bin/git", "/opt/homebrew/bin/git", "/bin/git"].find(existsSync);

function git(args) {
  if (!gitPath) throw new Error("No Git installation found in the supported release runner directories");
  return execFileSync(gitPath, args, { maxBuffer: 64 * 1024 * 1024 });
}

export function codexZip(sha) {
  // Select tracked files at every depth, including dotfiles required by Codex.
  // Reject invalid filenames and preserve a leading BOM so every path round-trips exactly.
  const paths = git(["ls-tree", "-rz", "--name-only", sha]);
  const entries = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(paths)
    .split("\0")
    .filter(entry => entry && !entry.split("/").some(part => excluded.has(part)));
  if (!entries.includes(".codex-plugin/plugin.json")) throw new Error("Missing Codex manifest");
  return git(["--literal-pathspecs", "archive", "--format=zip", sha, "--", ...entries]);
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
