#!/usr/bin/env node

// Builds dist/sonarqube-agent-plugins-<version>.tar.gz from every git-tracked file, for
// publication to binaries.sonarsource.com. The archive is reproducible (sorted entries, fixed
// mtime/owner/mode) and contains only regular files and directories, so consumers can apply
// strict extraction rules.
//
// Usage: node scripts/build-bundle.mjs [outDir] [artifactVersion]
// artifactVersion is the manifest version plus a build number (e.g. 2.8.0.42); it defaults to
// the manifest version for local builds.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const ARTIFACT_ID = "sonarqube-agent-plugins";
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const VERSIONED_MANIFESTS = [
  "plugin.json",
  "package.json",
  ".cursor-plugin/plugin.json",
  ".claude-plugin/plugin.json",
  ".codex-plugin/plugin.json",
  ".devin-plugin/plugin.json",
  ".factory-plugin/plugin.json",
];
// Manifests Cursor reads, and default paths it auto-discovers, that must not load MCP servers or hooks.
const CURSOR_MANIFESTS = ["plugin.json", ".cursor-plugin/plugin.json"];
const CURSOR_FORBIDDEN_KEYS = ["mcpServers", "hooks"];
const CURSOR_FORBIDDEN_PATHS = ["mcp.json", ".mcp.json", "hooks/hooks.json", "hooks.json"];
// Absolute paths avoid resolving git through a writable PATH entry.
const GIT_CANDIDATES = ["/usr/bin/git", "/usr/local/bin/git", "/opt/homebrew/bin/git"];
const MAX_BUNDLE_BYTES = 5_242_880; // 5 MiB
const GZIP_LEVEL = 9;

// POSIX ustar header layout: https://pubs.opengroup.org/onlinepubs/9799919799/utilities/pax.html
const BLOCK_SIZE = 512;
const USTAR = {
  name: { offset: 0, length: 100 },
  mode: { offset: 100, length: 8 },
  uid: { offset: 108, length: 8 },
  gid: { offset: 116, length: 8 },
  size: { offset: 124, length: 12 },
  mtime: { offset: 136, length: 12 },
  checksum: { offset: 148, length: 8 },
  typeflag: { offset: 156, length: 1 },
  magic: { offset: 257, length: 6 },
  version: { offset: 263, length: 2 },
  prefix: { offset: 345, length: 155 },
};
const DIR_MODE = 0o755;
const FILE_MODE = 0o644;
const TYPE_FILE = "0";
const TYPE_DIR = "5";

function fail(message) {
  console.error(`build-bundle: ${message}`);
  process.exit(1);
}

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(REPO_ROOT, rel), "utf8"));
}

function trackedFiles() {
  const git = GIT_CANDIDATES.find((candidate) => fs.existsSync(candidate));
  if (!git) fail(`git not found in ${GIT_CANDIDATES.join(", ")}.`);
  const output = execFileSync(git, ["ls-files", "-z", "--cached"], {
    cwd: REPO_ROOT,
    encoding: "utf8",
  });
  return output.split("\0").filter(Boolean);
}

/** Every versioned manifest must agree; returns the shared version. */
function checkVersions(files) {
  const versions = new Map();
  for (const rel of VERSIONED_MANIFESTS.filter((m) => files.has(m))) {
    versions.set(rel, readJson(rel).version);
  }
  const distinct = new Set(versions.values());
  if (distinct.size !== 1) {
    const details = [...versions].map(([rel, v]) => `${rel}=${v}`).join(", ");
    fail(`manifest versions differ: ${details}`);
  }
  const [version] = distinct;
  if (!/^\d+\.\d+\.\d+$/.test(version)) fail(`version "${version}" is not MAJOR.MINOR.PATCH.`);
  return version;
}

function checkCursorSurface(files) {
  for (const rel of CURSOR_MANIFESTS.filter((m) => files.has(m))) {
    const declared = CURSOR_FORBIDDEN_KEYS.filter((key) => key in readJson(rel));
    if (declared.length > 0) fail(`${rel} must not declare ${declared.join(", ")}.`);
  }
  const present = CURSOR_FORBIDDEN_PATHS.filter((rel) => files.has(rel));
  if (present.length > 0) fail(`Cursor would auto-load: ${present.join(", ")}.`);
}

function byPath(a, b) {
  if (a.rel < b.rel) return -1;
  if (a.rel > b.rel) return 1;
  return 0;
}

/** Directory and file entries, sorted. Rejects symlinks, submodules, and special files. */
function collectEntries(files) {
  const dirs = new Set();
  for (const rel of files) {
    if (rel.split("/").includes("..") || path.posix.isAbsolute(rel)) {
      fail(`${rel} escapes the repository.`);
    }
    if (!fs.lstatSync(path.join(REPO_ROOT, rel)).isFile()) fail(`${rel} is not a regular file.`);
    for (let dir = path.posix.dirname(rel); dir !== "."; dir = path.posix.dirname(dir)) {
      dirs.add(dir);
    }
  }
  return [
    ...[...dirs].map((rel) => ({ rel: `${rel}/`, type: TYPE_DIR })),
    ...[...files].map((rel) => ({ rel, type: TYPE_FILE })),
  ].sort(byPath);
}

/** Zero-padded octal terminated by NUL, filling the whole field. */
function octal(value, field) {
  return `${value.toString(8).padStart(field.length - 1, "0")}\0`;
}

function splitName(name) {
  if (Buffer.byteLength(name) <= USTAR.name.length) return { name, prefix: "" };
  const slash = name.lastIndexOf("/", name.length - 2);
  const prefix = name.slice(0, slash);
  const rest = name.slice(slash + 1);
  if (
    slash <= 0 ||
    Buffer.byteLength(prefix) > USTAR.prefix.length ||
    Buffer.byteLength(rest) > USTAR.name.length
  ) {
    fail(`path too long for ustar: ${name}`);
  }
  return { name: rest, prefix };
}

function header(entry, size) {
  const buf = Buffer.alloc(BLOCK_SIZE, 0);
  const write = (field, value, encoding = "ascii") =>
    buf.write(value, field.offset, field.length, encoding);
  const { name, prefix } = splitName(entry.rel);
  write(USTAR.name, name, "utf8");
  write(USTAR.mode, octal(entry.type === TYPE_DIR ? DIR_MODE : FILE_MODE, USTAR.mode));
  write(USTAR.uid, octal(0, USTAR.uid));
  write(USTAR.gid, octal(0, USTAR.gid));
  write(USTAR.size, octal(size, USTAR.size));
  write(USTAR.mtime, octal(0, USTAR.mtime));
  // The checksum is computed with its own field filled with spaces.
  write(USTAR.checksum, " ".repeat(USTAR.checksum.length));
  write(USTAR.typeflag, entry.type);
  write(USTAR.magic, "ustar\0");
  write(USTAR.version, "00");
  write(USTAR.prefix, prefix, "utf8");
  let checksum = 0;
  for (const byte of buf) checksum += byte;
  const digits = checksum.toString(8).padStart(USTAR.checksum.length - 2, "0");
  write(USTAR.checksum, `${digits}\0 `);
  return buf;
}

function buildTar(entries) {
  const chunks = [];
  for (const entry of entries) {
    const content =
      entry.type === TYPE_FILE ? fs.readFileSync(path.join(REPO_ROOT, entry.rel)) : Buffer.alloc(0);
    chunks.push(header(entry, content.length), content);
    const padding = (BLOCK_SIZE - (content.length % BLOCK_SIZE)) % BLOCK_SIZE;
    if (padding > 0) chunks.push(Buffer.alloc(padding, 0));
  }
  // An archive ends with two zero-filled blocks.
  chunks.push(Buffer.alloc(BLOCK_SIZE * 2, 0));
  return Buffer.concat(chunks);
}

function main() {
  const [outDirArg = "dist", artifactVersionArg] = process.argv.slice(2);
  const files = new Set(trackedFiles());
  const version = checkVersions(files);
  const artifactVersion = artifactVersionArg ?? version;
  const buildNumber = artifactVersion.slice(version.length + 1);
  const isVersionWithBuild =
    artifactVersion.startsWith(`${version}.`) && /^\d+$/.test(buildNumber);
  if (artifactVersion !== version && !isVersionWithBuild) {
    fail(`artifact version "${artifactVersion}" must be ${version} followed by a build number.`);
  }
  checkCursorSurface(files);
  const entries = collectEntries(files);
  const gzipped = zlib.gzipSync(buildTar(entries), { level: GZIP_LEVEL });
  if (gzipped.length > MAX_BUNDLE_BYTES) fail(`bundle exceeds ${MAX_BUNDLE_BYTES} bytes.`);

  const outDir = path.resolve(REPO_ROOT, outDirArg);
  fs.mkdirSync(outDir, { recursive: true });
  const fileName = `${ARTIFACT_ID}-${artifactVersion}.tar.gz`;
  fs.writeFileSync(path.join(outDir, fileName), gzipped);
  console.log(`${fileName} (${entries.length} entries, ${gzipped.length} bytes)`);
}

main();
