import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, test } from "node:test";
import { attachCodexZip } from "../scripts/release/codex.js";

beforeEach(t => {
  const original = process.env;
  process.env = { ...original, GH_TOKEN: "test-token", GITHUB_REPOSITORY: "example/plugins" };
  t.after(() => { process.env = original; });
});

const zip = Buffer.from("test archive");
const draft = {
  tag_name: "1.2.3",
  id: 42,
  assets: [],
};

test("Codex ZIP contains only plugin files and resolves every local manifest path", t => {
  const dir = mkdtempSync(join(tmpdir(), "codex-release-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "plugin.zip");
  execFileSync("bash", ["scripts/release/package-codex.sh", file]);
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

test("packaging rejects nonportable skill paths before archiving", t => {
  const cwd = mkdtempSync(join(tmpdir(), "codex-paths-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync("git", args, { cwd });
  git("init", "-q");
  for (const name of ["bad\\path", "bad\npath"]) {
    mkdirSync(join(cwd, "skills"), { recursive: true });
    writeFileSync(join(cwd, "skills", name), "");
    git("add", "skills");
    git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "--no-gpg-sign", "-qm", "fixture");
    assert.throws(() => execFileSync("bash", [
      join(process.cwd(), "scripts/release/package-codex.sh"), "plugin.zip",
    ], { cwd, stdio: "pipe" }), /Unsafe Codex archive path/);
    git("rm", "-q", "--", `skills/${name}`);
  }
});

test("upload to the draft ID and reuse a verified asset on retry", async t => {
  let asset;
  const upload = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url.origin, "https://uploads.github.com");
    assert.equal(url.pathname, "/repos/example/plugins/releases/42/assets");
    assert.equal(options.headers.Authorization, "Bearer test-token");
    assert.equal(options.method, "POST");
    assert.equal(options.headers["Content-Type"], "application/zip");
    const name = url.searchParams.get("name");
    assert.equal(name, "sonarqube-codex-1.2.3.zip");
    const digest = "sha256:" + createHash("sha256").update(options.body).digest("hex");
    asset = { name, digest, state: "uploaded" };
    return Response.json(asset);
  });
  await attachCodexZip(draft, "HEAD", zip);
  await attachCodexZip({ ...draft, assets: [asset] }, "HEAD", zip);
  await assert.rejects(attachCodexZip({ ...draft, assets: [{ ...asset, digest: "wrong" }] }, "HEAD", zip), /stale/);
  assert.equal(upload.mock.callCount(), 1);
});

test("failed upload rejects before publication", async t => {
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 502 }));
  await assert.rejects(attachCodexZip(draft, "HEAD", zip), /HTTP 502/);
});

test("missing digest blocks publication on upload and retry without downloading", async t => {
  const asset = { name: "sonarqube-codex-1.2.3.zip", state: "uploaded" };
  const upload = t.mock.method(globalThis, "fetch", async () => Response.json(asset));
  await assert.rejects(attachCodexZip(draft, "HEAD", zip), /Missing SHA-256 digest/);
  const retry = { ...draft, assets: [{ ...asset, digest: null }] };
  await assert.rejects(attachCodexZip(retry, "HEAD", zip), /Missing SHA-256 digest/);
  assert.equal(upload.mock.callCount(), 1);
});

test("missing credentials fail before sending an upload", async t => {
  delete process.env.GH_TOKEN;
  delete process.env.GITHUB_TOKEN;
  const upload = t.mock.method(globalThis, "fetch", () => assert.fail("unexpected upload"));
  await assert.rejects(attachCodexZip(draft, "HEAD", zip), /Set GH_TOKEN/);
  assert.equal(upload.mock.callCount(), 0);
});

test("invalid IDs cannot change the asset endpoint", async t => {
  t.mock.method(globalThis, "fetch", () => assert.fail("unexpected request"));
  await assert.rejects(attachCodexZip({ ...draft, id: "../other" }, "HEAD", zip), /Invalid GitHub/);
});
