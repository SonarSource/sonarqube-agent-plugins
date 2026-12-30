import { readdirSync, readFileSync } from "node:fs";
import { posix } from "node:path";

const manifestFiles = new Set([
  "package.json",
  "package-lock.json",
  "plugin.json",
  ".claude-plugin/plugin.json",
  ".claude-plugin/marketplace.json",
  ".codex-plugin/plugin.json",
  ".cursor-plugin/plugin.json",
  ".cursor-plugin/marketplace.json",
  ".devin-plugin/plugin.json",
  ".factory-plugin/plugin.json",
  ".factory-plugin/marketplace.json",
  ".github/plugin/marketplace.json",
]);

export function readManifests(version) {
  const manifests = [];
  const errors = checkUnregisteredManifests();

  for (const file of manifestFiles) {
    try {
      const source = readFileSync(file, "utf8");
      const data = JSON.parse(source);
      manifests.push({ file, source, data, fields: versionFields(file, data) });
    } catch (error) {
      const reason = error.code === "ENOENT" ? "missing file" : error.message;
      errors.push(`${file}: expected ${version}, got ${reason}`);
    }
  }
  return { manifests, errors };
}

function versionFields(file, data) {
  if (posix.basename(file) === "marketplace.json") {
    const plugin = data?.plugins?.find((entry) => entry.name === "sonarqube");
    return [{ path: "plugins[sonarqube].version", owner: plugin }];
  }

  const fields = [{ path: "version", owner: data }];
  if (file === "package-lock.json") {
    fields.push({ path: 'packages[""].version', owner: data?.packages?.[""] });
  }
  return fields;
}

function hasVersion(value) {
  if (!value || typeof value !== "object") return false;
  return (
    Object.hasOwn(value, "version") ||
    (Array.isArray(value.plugins) &&
      value.plugins.some((plugin) => plugin && Object.hasOwn(plugin, "version")))
  );
}

function checkUnregisteredManifests(directory = ".") {
  const errors = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const file = posix.join(directory, entry.name);
    if (entry.isDirectory()) {
      errors.push(...checkUnregisteredManifests(file));
      continue;
    }
    if (
      !entry.isFile() ||
      !["plugin.json", "marketplace.json"].includes(entry.name) ||
      manifestFiles.has(file)
    )
      continue;
    try {
      if (hasVersion(JSON.parse(readFileSync(file, "utf8")))) {
        errors.push(
          `${file}: add this versioned manifest to manifestFiles in scripts/release/manifests.js`,
        );
      }
    } catch (error) {
      errors.push(`${file}: ${error.message}`);
    }
  }
  return errors;
}
