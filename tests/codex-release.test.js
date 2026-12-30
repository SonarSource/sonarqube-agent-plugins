import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, test } from "node:test";
import { attachCodexZip, codexZip } from "../scripts/release/codex.js";

beforeEach(t => {
  const original = process.env;
  process.env = { ...original, GH_TOKEN: "test-token", GITHUB_REPOSITORY: "example/plugins" };
  t.after(() => { process.env = original; });
});

const draft = {
  tag_name: "1.2.3",
  id: 42,
  assets: [],
};

test("archive contains the Codex manifest and skills at the root without local or Claude files", t => {
  const dir = mkdtempSync(join(tmpdir(), "codex-release-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "plugin.zip");
  writeFileSync(file, codexZip("HEAD"));
  const entries = execFileSync("unzip", ["-Z1", file], { encoding: "utf8" });
  assert.match(entries, /^\.codex-plugin\/plugin.json$/m);
  assert.match(entries, /^skills\/.+\/SKILL.md$/m);
  assert.doesNotMatch(entries, /(?:^|\/)(\.git|\.claude|\.vscode|node_modules|claude-hooks|\.claude-plugin)\//m);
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
  await attachCodexZip(draft, "HEAD");
  await attachCodexZip({ ...draft, assets: [asset] }, "HEAD");
  await assert.rejects(attachCodexZip({ ...draft, assets: [{ ...asset, digest: "wrong" }] }, "HEAD"), /stale/);
  assert.equal(upload.mock.callCount(), 1);
});

test("failed upload rejects before publication", async t => {
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 502 }));
  await assert.rejects(attachCodexZip(draft, "HEAD"), /HTTP 502/);
});

test("missing digest requires a byte-for-byte match from the asset API", async t => {
  const asset = {
    name: "sonarqube-codex-1.2.3.zip",
    id: 123,
    url: "https://untrusted.invalid/asset",
    state: "uploaded",
    digest: null,
  };
  let bytes = codexZip("HEAD");
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url.href, "https://api.github.com/repos/example/plugins/releases/assets/123");
    assert.equal(options.headers.Accept, "application/octet-stream");
    return new Response(bytes);
  });
  const retry = { ...draft, assets: [asset] };
  await attachCodexZip(retry, "HEAD");
  bytes = Buffer.from("stale");
  await assert.rejects(attachCodexZip(retry, "HEAD"), /stale/);
});

test("missing credentials fail before sending an upload", async t => {
  delete process.env.GH_TOKEN;
  delete process.env.GITHUB_TOKEN;
  const upload = t.mock.method(globalThis, "fetch", () => assert.fail("unexpected upload"));
  await assert.rejects(attachCodexZip(draft, "HEAD"), /Set GH_TOKEN/);
  assert.equal(upload.mock.callCount(), 0);
});

test("invalid IDs cannot change the asset endpoint", async t => {
  t.mock.method(globalThis, "fetch", () => assert.fail("unexpected request"));
  await assert.rejects(attachCodexZip({ ...draft, id: "../other" }, "HEAD"), /Invalid GitHub/);
});
