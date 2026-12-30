import { readFileSync, writeFileSync } from "node:fs";

const manifests = [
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
];

function parseArgs(args) {
  const check = args[0] === "--check";
  const [argument, ...extra] = check ? args.slice(1) : args;
  if (extra.length || (!check && !argument)) {
    throw new Error("Usage: node scripts/version.js <version> | --check [version]");
  }

  const version = argument ?? JSON.parse(readFileSync("package.json", "utf8")).version;
  if (typeof version !== "string" || !/^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}$/.test(version)) {
    throw new Error(`Expected a release version like 2.9.0, got ${JSON.stringify(version)}`);
  }
  return { check, version };
}

function versionFields(file, data) {
  if (file.endsWith("/marketplace.json")) {
    return [["plugins[sonarqube].version", data?.plugins?.find(p => p.name === "sonarqube")]];
  }
  const fields = [["version", data]];
  if (file === "package-lock.json") {
    fields.push(['packages[""].version', data?.packages?.[""]]);
  }
  return fields;
}

function validate(fields, { check, version }) {
  const errors = [];
  for (const [path, owner] of fields) {
    const actual = owner?.version;
    if (typeof actual !== "string" || (check && actual !== version)) {
      errors.push(`${path}: expected ${version}, got ${JSON.stringify(actual) ?? "missing"}`);
    }
  }
  return errors;
}

function updateVersions(data, fields, version) {
  for (const [, owner] of fields) owner.version = version;
  return JSON.stringify(data, null, 2) + "\n";
}

function main(options) {
  const updates = new Map();
  const errors = [];
  for (const file of manifests) {
    try {
      const source = readFileSync(file, "utf8");
      const data = JSON.parse(source);
      const fields = versionFields(file, data);
      const issues = validate(fields, options);
      errors.push(...issues.map(issue => `${file} ${issue}`));
      if (options.check || issues.length) continue;

      const updated = updateVersions(data, fields, options.version);
      if (updated !== source) updates.set(file, updated);
    } catch (error) {
      const reason = error.code === "ENOENT" ? "missing file" : error.message;
      errors.push(`${file}: expected ${options.version}, got ${reason}`);
    }
  }

  if (errors.length) {
    console.error(errors.join("\n"));
    process.exitCode = 1;
    return;
  }
  for (const [file, updated] of updates) writeFileSync(file, updated);
}

main(parseArgs(process.argv.slice(2)));
