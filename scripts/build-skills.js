import { readFileSync, writeFileSync } from "node:fs";

const skills = [
  "sonar-coverage",
  "sonar-dependency-risks",
  "sonar-duplication",
  "sonar-fix-issue",
  "sonar-list-issues",
  "sonar-list-projects",
  "sonar-quality-gate",
];

const [, , option, ...extra] = process.argv;
const check = option === "--check";
if ((option !== undefined && !check) || extra.length > 0) {
  throw new Error("Usage: node scripts/build-skills.js [--check]");
}

const begin = "<!-- BEGIN generated connection -->";
const end = "<!-- END generated connection -->";
const template = readFileSync(new URL("./connection.md", import.meta.url), "utf8")
  .replaceAll("\r\n", "\n")
  .trimEnd();
if (!template.startsWith("## Connection\n") || template.includes(begin) || template.includes(end)) {
  throw new Error("Expected a Connection section without generation markers in scripts/connection.md");
}

// Validate every marker pair before writing any file.
const updates = [];
for (const skill of skills) {
  const path = `skills/${skill}/SKILL.md`;
  const file = new URL(`../${path}`, import.meta.url);
  const source = readFileSync(file, "utf8");
  const start = source.indexOf(begin);
  const stop = source.indexOf(end);
  if (start < 0 || stop < start || start !== source.lastIndexOf(begin) || stop !== source.lastIndexOf(end)) {
    throw new Error(`${path}: expected one ordered pair of connection markers`);
  }

  const newline = source.includes("\r\n") ? "\r\n" : "\n";
  const section = template.replaceAll("\n", newline);
  const output = source.slice(0, start + begin.length) + newline + section + newline + source.slice(stop);
  if (source !== output) updates.push({ file, path, output });
}

for (const { file, path, output } of updates) {
  if (check) console.error(`Outdated connection instructions in ${path}`);
  else writeFileSync(file, output);
}
if (check && updates.length) {
  console.error("Run `npm run skills:build` and commit the updated skills.");
  process.exitCode = 1;
}
