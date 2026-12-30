import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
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
  execFileSync("sh", ["scripts/release/package-codex.sh", file]);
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

test("missing digest requires a byte-for-byte match from the asset API", async t => {
  const asset = {
    name: "sonarqube-codex-1.2.3.zip",
    id: 123,
    url: "https://untrusted.invalid/asset",
    state: "uploaded",
    digest: null,
  };
  let bytes = zip;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url.href, "https://api.github.com/repos/example/plugins/releases/assets/123");
    assert.equal(options.headers.Accept, "application/octet-stream");
    return new Response(bytes);
  });
  const retry = { ...draft, assets: [asset] };
  await attachCodexZip(retry, "HEAD", zip);
  bytes = Buffer.from("stale");
  await assert.rejects(attachCodexZip(retry, "HEAD", zip), /stale/);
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
