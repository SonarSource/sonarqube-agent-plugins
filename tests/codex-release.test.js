import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { attachCodexZip } from "../scripts/release/codex.js";

const zip = Buffer.from("test archive");
const draft = {
  tag_name: "1.2.3",
  id: 42,
  assets: [],
};

test("Codex ZIP contains only plugin files and resolves every local manifest path", t => {
  const dir = mkdtempSync(join(tmpdir(), "codex-release-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "codex.zip");
  execFileSync(process.execPath, ["scripts/release/package-codex.js"], {
    env: { ...process.env, RUNNER_TEMP: dir },
  });
  const entries = execFileSync("unzip", ["-Z1", file], { encoding: "utf8" }).trim().split("\n");
  assert.doesNotMatch(entries.join("\n"), /(?:^|\/)(\.git|\.claude|\.vscode|node_modules|claude-hooks|\.claude-plugin)\//m);
  const files = entries.filter(entry => !entry.endsWith("/"));
  assert.deepEqual(files.filter(path => !path.startsWith("skills/")).sort(), [
    ".codex-plugin/plugin.json", "LICENSE", "assets/logo-dark.png", "assets/logo.png",
  ]);
  assert.ok(files.some(path => path.startsWith("skills/") && path.endsWith("/SKILL.md")));
  const manifest = execFileSync("unzip", ["-p", file, ".codex-plugin/plugin.json"], { encoding: "utf8" });
  JSON.parse(manifest, (_, value) => {
    if (typeof value === "string" && value.startsWith("./")) {
      assert.ok(entries.includes(value.slice(2)), `Missing manifest path: ${value}`);
    }
    return value;
  });
});

test("packaging rejects symlinks and nonportable skill paths before archiving", t => {
  const cwd = mkdtempSync(join(tmpdir(), "codex-paths-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync("git", args, { cwd });
  git("init", "-q");
  function expectFailure(message) {
    git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "--no-gpg-sign", "-qm", "fixture");
    assert.throws(() => execFileSync(process.execPath, [
      join(process.cwd(), "scripts/release/package-codex.js"),
    ], { cwd, env: { ...process.env, RUNNER_TEMP: cwd }, stdio: "pipe" }), message);
  }
  for (const name of ["bad\\path", "bad\npath", "link"]) {
    mkdirSync(join(cwd, "skills"), { recursive: true });
    const file = join(cwd, "skills", name);
    if (name === "link") symlinkSync("../outside", file);
    else writeFileSync(file, "");
    git("add", "skills");
    expectFailure(/Unsafe Codex archive path/);
    git("rm", "-q", "--", `skills/${name}`);
  }
  git("config", "core.ignorecase", "false");
  const blob = git("hash-object", "-w", "--stdin").toString().trim();
  // Build the index directly so this also works on case-insensitive filesystems.
  git("update-index", "--add", "--cacheinfo", `100644,${blob},skills/test/SKILL.md`);
  expectFailure(/Missing Codex archive input/);
  git("update-index", "--add", "--cacheinfo", `100644,${blob},skills/test/skill.md`);
  expectFailure(/Duplicate Codex archive path/);
});

function mockUpload(t, response) {
  const dir = mkdtempSync(join(tmpdir(), "codex-upload-"));
  const path = process.env.PATH;
  t.after(() => {
    process.env.PATH = path;
    rmSync(dir, { recursive: true, force: true });
  });
  const file = join(dir, "plugin.zip");
  writeFileSync(file, zip);
  writeFileSync(join(dir, "gh"), `#!/bin/sh
printf '%s\\n' "$@" >> "$0.args"
${response ? `printf '%s' '${JSON.stringify(response)}'` : "exit 1"}
`, { mode: 0o700 });
  process.env.PATH = dir;
  return file;
}

test("upload to the draft ID and reuse a verified asset on retry", t => {
  const name = "sonarqube-codex-1.2.3.zip";
  const digest = "sha256:" + createHash("sha256").update(zip).digest("hex");
  const asset = { name, digest, state: "uploaded" };
  const file = mockUpload(t, asset);
  attachCodexZip(draft, "HEAD", file);
  attachCodexZip({ ...draft, assets: [asset] }, "HEAD", file);
  const stale = { ...draft, assets: [{ ...asset, digest: "wrong" }] };
  assert.throws(() => attachCodexZip(stale, "HEAD", file), /stale/);
  const args = readFileSync(join(dirname(file), "gh.args"), "utf8").trim().split("\n");
  assert.deepEqual(args, [
    "api", `https://uploads.github.com/repos/{owner}/{repo}/releases/42/assets?name=${name}`,
    "--method", "POST", "-H", "Content-Type: application/zip", "--input", file,
  ]);
});

test("a failed gh upload stops publication", t => {
  const file = mockUpload(t);
  assert.throws(() => attachCodexZip(draft, "HEAD", file), /Command failed: gh api/);
});

test("missing digest blocks publication on upload and retry", t => {
  const asset = { name: "sonarqube-codex-1.2.3.zip", state: "uploaded" };
  const file = mockUpload(t, asset);
  assert.throws(() => attachCodexZip(draft, "HEAD", file), /Missing SHA-256 digest/);
  const retry = { ...draft, assets: [{ ...asset, digest: null }] };
  assert.throws(() => attachCodexZip(retry, "HEAD", file), /Missing SHA-256 digest/);
});

test("invalid IDs cannot change the asset endpoint", t => {
  const file = mockUpload(t);
  assert.throws(() => attachCodexZip({ ...draft, id: "../other" }, "HEAD", file), /Invalid GitHub/);
});
