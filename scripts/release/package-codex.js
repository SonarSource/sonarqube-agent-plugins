import { join } from "node:path";
import { closeSync, openSync } from "node:fs";
import { execFileSync } from "node:child_process";

const paths = [".codex-plugin/plugin.json", "skills/", "assets/logo.png", "assets/logo-dark.png", "LICENSE"];
const git = process.env.GIT_EXECUTABLE ?? "git";

function validateEntry(entry, seen) {
  // git ls-tree -z separates metadata from the unquoted path with the first tab.
  const mode = entry.split(" ", 1)[0];
  const path = entry.slice(entry.indexOf("\t") + 1);
  // Reject symlinks and paths that could be interpreted differently during extraction.
  if (!["100644", "100755"].includes(mode) || path.includes("\\") ||
      path.split("/").includes("..") || /\p{Cc}/u.test(path)) {
    throw new Error(`Unsafe Codex archive path: ${JSON.stringify(path)}`);
  }
  const key = path.normalize("NFC").toLowerCase();
  if (seen.has(key)) throw new Error(`Duplicate Codex archive path: ${path}`);
  seen.add(key);
  return path;
}

function main() {
  // The release workflow checks out the merge commit before packaging.
  const tree = execFileSync(git, ["ls-tree", "-rz", "HEAD", "--", ...paths]);
  const entries = new TextDecoder("utf-8", { fatal: true }).decode(tree).split("\0");
  const seen = new Set();
  const files = entries.filter(Boolean).map(entry => validateEntry(entry, seen));
  for (const path of paths) {
    const found = path === "skills/"
      ? files.some(file => file.startsWith(path) && file.endsWith("/SKILL.md"))
      : files.includes(path);
    if (!found) throw new Error(`Missing Codex archive input: ${path}`);
  }
  const file = openSync(join(process.env.RUNNER_TEMP, "codex.zip"), "w");
  try {
    execFileSync(git, ["archive", "--format=zip", "HEAD", "--", ...paths], {
      stdio: ["ignore", file, "inherit"],
    });
  } finally {
    closeSync(file);
  }
}

main();
