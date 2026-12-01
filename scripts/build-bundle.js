#!/usr/bin/env node
"use strict";

// Builds dist/sonarqube-agent-plugins.tar.gz from every git-tracked file, for attaching to
// GitHub releases. The archive is reproducible (sorted entries, fixed mtime/owner/mode) and
// contains only regular files and directories, so consumers can apply strict extraction rules.
// The asset name is version-less so releases/latest/download/<name> always resolves.
//
// Usage: node scripts/build-bundle.js [outDir]

const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");

const ASSET_NAME = "sonarqube-agent-plugins.tar.gz";
const REPO_ROOT = path.resolve(__dirname, "..");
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
const MAX_BUNDLE_BYTES = 5 * 1024 * 1024;
const BLOCK = 512;

function fail(message) {
  console.error(`build-bundle: ${message}`);
  process.exit(1);
}

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(REPO_ROOT, rel), "utf8"));
}

function trackedFiles() {
  const output = execFileSync("git", ["ls-files", "-z", "--cached"], {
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
    ...[...dirs].map((rel) => ({ rel: `${rel}/`, type: "dir" })),
    ...[...files].map((rel) => ({ rel, type: "file" })),
  ].sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
}

function octal(value, width) {
  return `${value.toString(8).padStart(width - 1, "0")}\0`;
}

function splitName(name) {
  if (Buffer.byteLength(name) <= 100) return { name, prefix: "" };
  const slash = name.lastIndexOf("/", name.length - 2);
  const prefix = name.slice(0, slash);
  const rest = name.slice(slash + 1);
  if (slash <= 0 || Buffer.byteLength(prefix) > 155 || Buffer.byteLength(rest) > 100) {
    fail(`path too long for ustar: ${name}`);
  }
  return { name: rest, prefix };
}

function header(entry, size) {
  const buf = Buffer.alloc(BLOCK, 0);
  const { name, prefix } = splitName(entry.rel);
  buf.write(name, 0, 100, "utf8");
  buf.write(octal(entry.type === "dir" ? 0o755 : 0o644, 8), 100, "ascii");
  buf.write(octal(0, 8), 108, "ascii");
  buf.write(octal(0, 8), 116, "ascii");
  buf.write(octal(size, 12), 124, "ascii");
  buf.write(octal(0, 12), 136, "ascii");
  buf.write("        ", 148, "ascii");
  buf.write(entry.type === "dir" ? "5" : "0", 156, "ascii");
  buf.write("ustar\0", 257, "ascii");
  buf.write("00", 263, "ascii");
  buf.write(prefix, 345, 155, "utf8");
  let checksum = 0;
  for (const byte of buf) checksum += byte;
  buf.write(`${checksum.toString(8).padStart(6, "0")}\0 `, 148, "ascii");
  return buf;
}

function buildTar(entries) {
  const chunks = [];
  for (const entry of entries) {
    const content =
      entry.type === "file" ? fs.readFileSync(path.join(REPO_ROOT, entry.rel)) : Buffer.alloc(0);
    chunks.push(header(entry, content.length), content);
    const padding = (BLOCK - (content.length % BLOCK)) % BLOCK;
    if (padding > 0) chunks.push(Buffer.alloc(padding, 0));
  }
  chunks.push(Buffer.alloc(BLOCK * 2, 0));
  return Buffer.concat(chunks);
}

function main() {
  const [outDirArg = "dist"] = process.argv.slice(2);
  const files = new Set(trackedFiles());
  const version = checkVersions(files);
  checkCursorSurface(files);
  const entries = collectEntries(files);
  const gzipped = zlib.gzipSync(buildTar(entries), { level: 9 });
  if (gzipped.length > MAX_BUNDLE_BYTES) fail(`bundle exceeds ${MAX_BUNDLE_BYTES} bytes.`);

  const outDir = path.resolve(REPO_ROOT, outDirArg);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, ASSET_NAME), gzipped);
  // Lets CI read the release version without re-parsing manifests.
  fs.writeFileSync(path.join(outDir, "VERSION"), `${version}\n`);
  console.log(`${ASSET_NAME} ${version} (${entries.length} entries, ${gzipped.length} bytes)`);
}

main();
