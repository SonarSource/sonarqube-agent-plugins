import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { readManifests } from "./manifests.js";

export function checkVersion(version = currentVersion()) {
  validateManifests(version, { requireMatch: true });
  return version;
}

export function nextVersion(bump) {
  const [major, minor, patch] = checkVersion().split(".").map(Number);
  switch (bump) {
    case "major": return `${major + 1}.0.0`;
    case "minor": return `${major}.${minor + 1}.0`;
    case "patch": return `${major}.${minor}.${patch + 1}`;
    default: throw new Error("Choose major, minor or patch");
  }
}

export function bumpVersion(version) {
  const manifests = validateManifests(version, { requireMatch: false });
  for (const { file, source, data, fields } of manifests) {
    for (const { owner } of fields) owner.version = version;
    const updated = JSON.stringify(data, null, 2) + "\n";
    if (updated !== source) writeFileSync(file, updated);
  }
}

function currentVersion() {
  return JSON.parse(readFileSync("package.json", "utf8")).version;
}

function validateVersion(version) {
  if (
    typeof version !== "string" ||
    !/^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}$/.test(version)
  ) {
    throw new Error(
      `Expected a release version like 2.9.0, got ${JSON.stringify(version)}`,
    );
  }
}

function validateManifests(version, { requireMatch }) {
  validateVersion(version);
  const { manifests, errors } = readManifests(version);
  for (const { file, fields } of manifests) {
    for (const { path, owner } of fields) {
      const actual = owner?.version;
      if (typeof actual !== "string" || (requireMatch && actual !== version)) {
        errors.push(
          `${file} ${path}: expected ${version}, got ${JSON.stringify(actual) ?? "missing"}`,
        );
      }
    }
  }
  if (errors.length) throw new Error(errors.join("\n"));
  return manifests;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  checkVersion(process.argv[2]);
}
