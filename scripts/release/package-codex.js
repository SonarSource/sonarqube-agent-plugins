import { closeSync, openSync } from "node:fs";
import { execFileSync } from "node:child_process";

const paths = [".codex-plugin/plugin.json", "skills/", "assets/logo.png", "assets/logo-dark.png", "LICENSE"];
const git = process.env.GIT_EXECUTABLE ?? "git";

function validateEntry(entry) {
  // git ls-tree -z separates metadata from the unquoted path with the first tab.
  const mode = entry.split(" ", 1)[0];
  const path = entry.slice(entry.indexOf("\t") + 1);
  // Reject symlinks and paths that could be interpreted differently during extraction.
  if (!["100644", "100755"].includes(mode) || path.includes("\\") ||
      path.split("/").includes("..") || /\p{Cc}/u.test(path)) {
    throw new Error(`Unsafe Codex archive path: ${JSON.stringify(path)}`);
  }
}

function main(output) {
  if (!output) throw new Error("Usage: node scripts/release/package-codex.js <output.zip>");
  // The release workflow checks out the merge commit before packaging.
  const tree = execFileSync(git, ["ls-tree", "-rz", "HEAD", "--", ...paths]);
  const entries = new TextDecoder("utf-8", { fatal: true }).decode(tree).split("\0");
  for (const entry of entries) {
    if (entry) validateEntry(entry);
  }
  const file = openSync(output, "w");
  try {
    execFileSync(git, ["archive", "--format=zip", "HEAD", "--", ...paths], {
      stdio: ["ignore", file, "inherit"],
    });
  } finally {
    closeSync(file);
  }
}

main(process.argv[2]);
