---
name: sonar-architecture
description: "Read SonarQube architecture, directives and findings, or apply explicit intended-model and directive edits. Uses SonarQube MCP when the operation is exposed, or sonarqube-cli with SonarQube Cloud. The Cloud architecture toolset requires a Team or Enterprise plan."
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
Cloud. Reads require Browse permission, and writes require Administer Architecture permission.

1. **MCP available:** Inspect the SonarQube tool definitions in this session. Use `architecture_get`
   for reads and `architecture_set` for previews and writes when the requested target and parameters
   are advertised. SonarQube Server needs a compatible MCP build and SonarQube Server 2026.6 or
   later, Developer edition or higher. Individual operations depend on the connected build and
   whether writes are enabled. On a self-managed MCP server, enable the toolset with
   `SONARQUBE_TOOLSETS=architecture` or add `architecture` to the existing list. See the
   [MCP architecture prerequisites](https://github.com/SonarSource/sonarqube-mcp-server/blob/master/docs/architecture.md).
2. **Local agent with a shell, CLI needed:** The architecture CLI commands require SonarQube Cloud. Run
   `sonar --version` to check availability. If missing, offer to run the plugin's `sonar-integrate`
   skill. Its local flow installs the CLI with the user's confirmation and sets up authentication.
   If the CLI is installed but signed out, use `sonar-login`. Resume after verifying the CLI is
   available and connected to the expected organization.
3. **Cloud agent or no local shell:** Use hosted MCP if it exposes the requested operation.
   If the SonarQube connection is missing, offer the [hosted setup](../sonar-integrate/references/cloud.md)
   from `sonar-integrate` and check the tools again after sign-in. If the connection already exists,
   check whether the agent can enable an exposed tool. The hosted connection may expose only some
   architecture operations. If the requested operation is unavailable, explain what is missing. For a
   Cloud project, offer to continue in a local agent with the CLI. For a Server project, direct
   the user to a supported MCP connection that exposes the operation.

For CLI work, start with `sonar architecture --help`, then read `--help` for the exact subcommand.
The installed help and MCP schemas define the valid flags and parameters. If a CLI subcommand is
unknown, suggest `sonar update` for script installs or the appropriate package-manager upgrade
through `sonar-install-cli`, then check help again. If neither interface supports the operation,
report the limitation. Use the supported public interface for every request.

## Read within context limits

Read only the scope the user requests. For current architecture, use only the bounded CLI or MCP
read operations. The clients cap nodes, dependencies and feedback pairs before exposing the response to the agent;
this is a node limit, not an absolute token budget. Preserve returned limits, omissions,
truncation and partial-view warnings.

Do not bypass those limits by fetching raw current-graph endpoints, requesting an unbounded
graph, or assembling all slices into the agent context. Use a specific bounded slice when more
detail is needed. Reported dependencies are static references, not runtime calls.

To inspect a dependency between two known components, check whether the installed current-read
operation exposes source and destination keys and pagination. If MCP lacks these parameters, use
the CLI path if available and check `sonar architecture current get --help` for the supported flags.
Use exact source and destination keys, which include descendants. Leave the component filter unset. Depth 1 groups by the endpoints' direct children and preserves leaf endpoints;
increase depth or select a returned pair for detail. Ancestor/descendant aggregate rows are omitted;
increase depth to inspect their internal dependencies. Continue the same query with the installed
pagination parameters, using at most 20 rows per page. Compare revision across pages and restart if it changes. Specify
language if the pair is ambiguous. Only retrieve pages relevant to the user's question, not the
whole project graph. Container-level relationship graphs are explicitly unsupported by this mode.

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
3. Use the preview option advertised by `architecture_set` or `sonar architecture intended set --help`.
   Submit the complete edited model with the revision from the export. A separately supplied
   revision must match the exported one.
4. Show the returned diff and warnings. Apply only after the user confirms that preview, using
   exactly the approved model and revision.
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
returned warnings when presenting the preview.

If an operation fails, report the error and inspect the saved state before retrying. CLI writes
save a local backup; MCP errors can include the previous export. Recovery exports keep patternId
and omit its resolved children, which remain managed by the server. Preserve that export and the
recovery instructions, inspect the current state, and obtain approval before restoring it.

## Project directives

Read directives a page at a time and retain the pagination metadata. Use exact keys for existing
nodes from current reads; take the proposed destination or new name from the user. Do not infer
a move, rename or dependency removal.

Each directive requires type (REMOVE_EDGE, RENAME_NODE or MOVE_NODE), ecosystem, graphType
(file_graph or namespace_graph), fromNodeKey and toNodeKey. Optional: graphPerspective and
description. Returned IDs are not sent in create requests. The CLI records sonarqube-cli as the
origin of new directives instead of copying an exported origin.

For MOVE_NODE, toNodeKey is the exact key of an existing destination container, not the moved
node's future key. The backend appends the source node's name. For RENAME_NODE, toNodeKey is
the full new key, not only the new label. REMOVE_EDGE uses two existing endpoint keys.
If a MOVE_NODE destination is reported missing, re-read the current architecture and ask the
user to choose an existing destination; do not treat it as a new location to create.

Preview first, show what would be created and skipped, and apply only after the user confirms.
When graphPerspective is omitted, creation uses default_perspective. Preview warns about keys missing
from the current graph; review these warnings before confirming the write.

Creation is additive: existing directives remain unchanged, and existing or repeated directives
are skipped. Duplicate checks can race concurrent creates.

For a single directive, use the installed read operation with its directive ID parameter. For
changes, inspect the installed options for the directives write and preview operations. The JSON
object contains optional `create`, `update` and `delete` arrays. Create records contain directive fields; update records
contain `id` and changed fields; delete records contain only `id`. Omitted fields on updates and
unmentioned directives are retained. Do not turn a paginated read into an implicit replacement.
Use MCP if the installed `architecture_set` definition documents the `directives` target and
every requested operation (`create`, `update`, `delete`). Pass the JSON through `model` if documented.
Preview every batch and obtain user confirmation before applying it. Conflicting IDs are rejected
and the whole batch is validated before the first write. Writes are individual, not atomic.
The public API cannot clear optional fields with null and has no conditional writes. On a partial
or uncertain failure, retain confirmed IDs and inspect the targeted directives before retrying;
never repeat a write or roll back automatically.

## Findings summary

Read per-language counts of deviations, flaws and smells from the analyzed main branch. Use
`architecture_get` if it advertises the `summary` target, or check `sonar architecture current get --help`
for the installed CLI summary option. Zero counts are measured; an
empty summary means no visible summary, not a clean architecture. Unsupported languages are skipped
and counted in the response. Numeric coverage and artifact counts are included when the public API provides them.

## Findings

Read deviations, flaws and smells with the MCP `findings` target if advertised, or with
`sonar architecture findings get` after checking command help. Filter by category, type or
language when the interface supports it.
Every row includes its category, type, language, details and files; findings have no IDs or separate detail lookup.
Findings use the analyzed main branch and are read-only. Use a page size of 0 only for a count
when the interface supports it. A count-only request needs one page.
To read findings, use a positive page size. Retain `pageIndex`, `pageSize` and `total` from each response.
Keep the same filters and page size, and increment the page while `pageIndex * pageSize < total`.
A zero total means no findings match the active filters or are visible; it does not establish project access or a clean architecture.
Unsupported future types, languages and deviation reasons are omitted with an explicit skipped count; backend totals and pagination stay unchanged.
Malformed known findings remain errors. Use the last-page hint when the requested page is beyond the end.
