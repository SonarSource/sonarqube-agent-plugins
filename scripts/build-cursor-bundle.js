#!/usr/bin/env node
"use strict";

// Builds the skills-only Cursor plugin bundle published to binaries.sonarsource.com.
// The archive is reproducible (sorted entries, fixed mtime/owner/mode) and contains
// only regular files and directories, so consumers can apply strict extraction rules.
//
// Usage: node scripts/build-cursor-bundle.js <version> [outDir]

const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");

const ARTIFACT_ID = "sonarqube-agent-plugin-cursor";
const REPO_ROOT = path.resolve(__dirname, "..");
const MANIFEST_REL = ".cursor-plugin/plugin.json";
// Components the SonarQube CLI is allowed to install into ~/.cursor/plugins/local.
const FORBIDDEN_MANIFEST_KEYS = ["mcpServers", "hooks", "rules", "agents", "commands"];
const MAX_BUNDLE_BYTES = 5 * 1024 * 1024;
const BLOCK = 512;

function fail(message) {
  console.error(`build-cursor-bundle: ${message}`);
  process.exit(1);
}

function readManifest() {
  const manifestPath = path.join(REPO_ROOT, MANIFEST_REL);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  if (manifest.name !== "sonarqube") fail(`${MANIFEST_REL} must declare name "sonarqube".`);
  const declared = FORBIDDEN_MANIFEST_KEYS.filter((key) => key in manifest);
  if (declared.length > 0) {
    fail(`${MANIFEST_REL} must stay skills-only; remove: ${declared.join(", ")}.`);
  }
  return manifest;
}

/** Collects bundle paths (POSIX, repo-relative). Rejects symlinks and special files. */
function collectEntries(manifest) {
  const files = new Set([MANIFEST_REL, "LICENSE"]);
  if (typeof manifest.logo === "string") files.add(path.posix.normalize(manifest.logo));

  const walk = (rel) => {
    const stat = fs.lstatSync(path.join(REPO_ROOT, rel));
    if (stat.isDirectory()) {
      for (const child of fs.readdirSync(path.join(REPO_ROOT, rel))) {
        if (child === ".DS_Store") continue;
        walk(path.posix.join(rel, child));
      }
    } else if (stat.isFile()) {
      files.add(rel);
    } else {
      fail(`${rel} is not a regular file or directory.`);
    }
  };
  walk("skills");

  for (const rel of files) {
    if (rel.startsWith("../") || path.posix.isAbsolute(rel)) fail(`${rel} escapes the repository.`);
    const stat = fs.lstatSync(path.join(REPO_ROOT, rel));
    if (!stat.isFile()) fail(`${rel} is not a regular file.`);
  }

  const dirs = new Set();
  for (const rel of files) {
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
  const [version, outDirArg = "dist"] = process.argv.slice(2);
  if (!version || !/^\d+\.\d+\.\d+(\.\d+)?$/.test(version)) {
    fail("usage: node scripts/build-cursor-bundle.js <version> [outDir]");
  }
  const entries = collectEntries(readManifest());
  const gzipped = zlib.gzipSync(buildTar(entries), { level: 9 });
  if (gzipped.length > MAX_BUNDLE_BYTES) fail(`bundle exceeds ${MAX_BUNDLE_BYTES} bytes.`);

  const outDir = path.resolve(REPO_ROOT, outDirArg);
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `${ARTIFACT_ID}-${version}.tar.gz`);
  fs.writeFileSync(outFile, gzipped);
  console.log(`${outFile} (${entries.length} entries, ${gzipped.length} bytes)`);
}

main();
