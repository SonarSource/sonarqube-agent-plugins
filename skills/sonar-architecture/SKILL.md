---
name: sonar-architecture
description: "Read SonarQube architecture, directives and findings, or apply explicit intended-model and directive edits. Uses SonarQube MCP or the CLI on supported SonarQube Cloud and Server deployments."
allowed-tools: Bash(sonar:*)
---

# SonarQube architecture

Use this skill for architecture data operations. Current architecture shows static dependencies from an
analyzed project. Intended architecture defines the groups and constraints the project should follow.
A write replaces the complete intended model and removes omitted content. Apply only the edits the
user specifies. Keep architectural diagnosis, model design, refactoring advice and code navigation
outside this workflow.

## Choose a supported interface

Use the project named by the user or let the selected interface use its configured default. Ask
for the project key if neither identifies a project. Use the connected organization for SonarQube
Cloud. Architecture requires a SonarQube Cloud Team or Enterprise plan. On private projects, intended and
directive reads need Browse and See Source Code permissions. Missing permissions can yield empty
lists. Confirm access before interpreting an empty result. Writes require the Administer Architecture permission.

1. **MCP available:** Inspect the SonarQube tool definitions in this session. Use `architecture_get`
   for reads and `architecture_set` for previews and writes when the requested target and parameters
   are advertised. SonarQube Server needs a compatible MCP build and SonarQube Server 2026.6 or
   later, Developer edition or higher. Individual operations depend on the connected build and
   whether writes are enabled. In read-only mode the write tool is hidden. OAuth connections need
   both read and write scopes for previews and writes. On a self-managed MCP server, set
   `SONARQUBE_TOOLSETS=architecture` or add `architecture` to the existing list. See the
   [MCP architecture prerequisites](https://github.com/SonarSource/sonarqube-mcp-server/blob/master/docs/architecture.md).
2. **Local agent with a shell, CLI needed:** Architecture CLI commands work on SonarQube Cloud and,
   with a compatible CLI build, SonarQube Server 2026.6 or later. On Server, intended and directive
   operations also need the public project lookup API (`/api/v2/components/projects`). Run
   `sonar --version` to check availability. If missing, offer to run the plugin's `sonar-integrate`
   skill. Its local flow installs the CLI with the user's confirmation and sets up authentication.
   If the CLI is installed but signed out, use `sonar-login`. Resume after verifying the CLI is
   available and connected to the expected deployment and, for Cloud, the expected organization.
3. **Cloud agent or no local shell:** Use hosted MCP if it exposes the requested operation.
   If the SonarQube connection is missing, offer the [hosted setup](../sonar-integrate/references/cloud.md)
   from `sonar-integrate` and check the tools again after sign-in. If the connection already exists,
   check whether the agent can enable an exposed tool. The hosted connection may expose only some
   architecture operations. If the requested operation is unavailable, explain what is missing. Offer a
   compatible local CLI or MCP connection for the same project.

For CLI work, start with `sonar architecture --help`, then read `--help` for the exact subcommand.
The installed help and MCP schemas define the valid flags and parameters. If a CLI subcommand is
unknown, suggest `sonar update` for script installs or the appropriate package-manager upgrade
through `sonar-install-cli`, then check help again. If neither interface supports the operation,
report the limitation. Use the supported public interface. Surface authentication, permission,
version-gate and API validation errors from the selected interface.

## Read within context limits

Read only the scope the user requests. For current architecture, use only the bounded CLI or MCP
read operations. The clients cap nodes, dependencies and feedback pairs before exposing the response to the agent;
this is a node limit, not an absolute token budget. Preserve returned limits, omissions,
truncation and partial-view warnings.

Do not bypass those limits by fetching raw current-graph endpoints, requesting an unbounded
graph, or assembling all slices into the agent context. Use a specific bounded slice when more
detail is needed. MCP `architecture_get` with `target: current` caps the overview at 150 nodes.
Narrow by exact returned `component` or by `language` and follow any drill-down and truncation
metadata. Report the results as static dependencies.

To inspect a dependency between two known components, use MCP `target: current` with `from`,
`to`, `pageIndex` and `pageSize` when advertised. The CLI equivalent is
`sonar architecture current get` with `--from`, `--to`, `--page` and `--page-size`.
Use exact source and destination keys, which include descendants. Leave the component filter unset.
Depth 1 groups by the endpoints' direct children and preserves leaf endpoints. Increase depth
or select a returned pair for detail. Ancestor/descendant aggregate rows are omitted. Increase depth
to inspect their internal dependencies. Retrieve the relevant pages using at most 20 rows per
page. Compare revisions across pages and restart if they change. Specify the language if the
pair is ambiguous. Choose a bounded overview slice for container-level relationships.

For an intended-model write, use a complete intended export. Keep large exports in local files
when the session supports them. With MCP, pass the complete export directly to the preview and
write tools.

## Intended-model edits

The write replaces the complete intended model; omitted content is removed.

1. Obtain the complete intended export without component, depth or language filters. Use the
   MCP `intended` target or the JSON format advertised by `sonar architecture intended get --help`.
   Keep the export and its revision as the base for the edit. If the read warns about an invalid
   stored model, show the warning. The API accepts one perspective per language. If a legacy
   export contains several for one language, ask the user which to keep or how to combine them
   before previewing, unless the requested edit already specifies the correction.
2. Edit a copy of the complete export. Include only the requested edits and any legacy
   perspective correction the user approved. Ask the user to specify any missing groups, patterns
   or constraints needed for the edit.
3. On MCP, call `architecture_set` with `target: intended`, the complete edited export serialized
   as the `model` JSON string, and `dryRun: true`. On CLI, check
   `sonar architecture intended set --help` for the file and preview options. Keep the revision from
   the export. A separately supplied revision must match it. MCP preview checks that the models
   can be read and compared. The public API validates model rules on apply.
4. Show the returned diff and warnings. Apply only after the user confirms that preview, using
   exactly the approved model and revision. For MCP, set `dryRun: false` on the confirmed request.
5. Read the saved intended architecture to verify the result. It takes effect from the project's
   next analysis.

When the user asks to reproduce a physical package or folder hierarchy, first inspect bounded
current slices to obtain the real artifact keys, separators and intermediate parents. Keep the
complete ancestor chain, and follow a single-child chain to its branching point as the UI does.
For example, under `gctoolkit-parser`, put `jvm` and `unified` inside the shared
`com.microsoft.gctoolkit.parser` group, rather than adding full package names as flat siblings.
Use the artifact's child separator followed by `**` to select a container's descendants
(e.g. `gctoolkit-parser:com.microsoft.gctoolkit.parser.**`). Exact leaf patterns are valid;
never append `**` blindly. Preserve discovery-binding patterns alongside renamed/moved
intended patterns. Keep user-requested logical groupings; do not normalize them into a physical
tree. If a physical mapping is ambiguous or the necessary artifacts are unavailable, ask before
constructing it. The clients report discovery-backed warnings without moving groups or rewriting
patterns. An unavailable discovery check is not proof that a pattern matches.

Use the exact, slash-joined intended group keys for both constraint endpoints. They must identify
two distinct siblings in the same perspective. A group that imports a pattern (`patternId`)
can be an endpoint. Wildcard selectors and descendants of an imported group are invalid endpoints.

Clearing a stored intended resource requires its exported revision; preview it before applying.
Keep every perspective unaffected by the requested edit or a user-approved legacy correction.
Start from a complete export and keep its revision. If the revision is stale, restart at step 1
with a fresh export and get confirmation on the new preview.

The clients check failed writes with a read and never automatically roll them back. A concurrent
change after preflight can still race the write. Preserve public labels, descriptions and patternId import links. The server resolves linked
groups; submitted expanded children do not replace the referenced pattern. Unknown fields omitted
by the public export cannot be preserved. Include these
returned warnings when presenting the preview. If a failed MCP clear leaves no model visible,
report the write as unconfirmed unless the tool verified it.

If an operation fails, report the error and inspect the saved state before retrying. CLI writes
save a local backup; MCP errors can include the previous export. Recovery exports keep patternId
and omit its resolved children, which remain managed by the server. Preserve that export and the
recovery instructions, inspect the current state, and obtain approval before restoring it.

## Project directives

Read directives a page at a time and retain the pagination metadata. MCP `architecture_get` with
`target: directives` returns summaries in pages of up to 50. Use `directiveId` without paging for a
complete record, including its description. Restart at page 1 if you reduce the page size.
Use exact keys for existing nodes from current reads. Take the proposed destination or new name
from the user.

Each directive requires type (REMOVE_EDGE, RENAME_NODE or MOVE_NODE), ecosystem, graphType
(file_graph or namespace_graph), fromNodeKey and toNodeKey. Optional: graphPerspective and
description. Omit IDs and origin from create requests. The client sets the origin of new directives
(`sonarqube-cli` or `sonarqube-mcp-server`). Updates preserve the stored origin.

For MOVE_NODE, toNodeKey is the exact key of an existing destination container, not the moved
node's future key. The backend appends the source node's name. For RENAME_NODE, toNodeKey is
the full new key, not only the new label. REMOVE_EDGE uses two existing endpoint keys.
If a MOVE_NODE destination is reported missing, re-read the current architecture and ask the
user to choose an existing destination; do not treat it as a new location to create.

Preview first, show proposed changes, skips and returned warnings, and wait for confirmation.
When `graphPerspective` is omitted, creation uses `default_perspective`. Review any CLI warnings
about keys missing from the current graph before confirming the write.

Creation is additive: existing directives remain unchanged, and existing or repeated directives
are skipped. Duplicate checks can race concurrent creates.

On CLI, read a single directive with `sonar architecture directives get --id <id>`. Preview with
`sonar architecture directives set --file <file> --dry-run` and apply the same file after
confirmation. On MCP, use `architecture_set` when it advertises `target: directives` and every
requested operation. Pass the JSON string as `model` with `dryRun: true` for preview. Apply the same
`model` with `dryRun: false` after confirmation.

The JSON object contains optional `create`, `update` and `delete` arrays. Create records contain
directive fields. Update records are flat objects with `id` and changed fields. Delete records
contain only `id`. Omitted update fields and unmentioned directives are retained. Conflicting IDs
are rejected. The whole batch is validated before the first write, and each write is applied
individually.
The public API cannot clear optional fields with null and has no conditional writes. On a partial
or uncertain failure, retain confirmed IDs and inspect the targeted directives before retrying;
never repeat a write or roll back automatically.

## Findings summary

Read per-language counts of deviations, flaws and smells from the analyzed main branch. Use
`architecture_get` with `target: summary` and an optional `language` when advertised, or
`sonar architecture current get --summary` on compatible CLI builds. An empty summary means no
summary is visible. Report skipped languages and any available coverage and artifact counts. Treat
missing values as unknown. MCP combines artifact counts only when complete and omits the combined
percentage for multiple non-empty languages.

Deviations break down into `structuralDeviation`, `relationshipDeviation` and `assertionDeviation`.
A dependency flagged by both an assertion and the intended model counts in both categories and
twice in the total. An omitted `assertionDeviation` field means the value is unknown.

## Findings

Read deviations, flaws and smells from the analyzed main branch with MCP `architecture_get`
and `target: findings` when advertised. The CLI equivalent is `sonar architecture findings get`.
Filter by `category`, `type` or `language` (CLI flags `--category`, `--type`, `--language`).
Report category, type, language, details and relevant files. An `assertionDeviation` identifies
the assertion by `assertionName`, with `fromNodeKey`, `toNodeKey` and the dependency count when
returned.

A count-only request uses a page size of 0 and needs one page. For detail use a positive page size
(MCP caps it at 50). Retain `pageIndex`, `pageSize` and `total` from each response. Keep the same
filters and page size, and increment the page while `pageIndex * pageSize < total`. Use the
last-page hint if the requested page is beyond the end. Interpret a zero total as no visible
matches under the active filters. Report skipped rows and errors for malformed known findings.

MCP listings preview up to 10 file entries and 10 tangle node keys per finding. The `component`
or paired `from`/`to` selectors filter only the requested page. The backend total reflects the
backend category, type and language filters. For a finding's remaining details, call
`architecture_get` with `target: findings` and `cursor` set to its `nextCursor`. Reuse the listing's
project and organization arguments and omit filters, selectors and pagination. Append chunks at
their returned offsets in order, preserving duplicates, until `nextCursor` is absent. If the
finding changes, refresh the listing before continuing. MCP findings results are capped at 64 KiB.
Preserve any reported omissions or size errors.
