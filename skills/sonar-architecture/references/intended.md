# Intended architecture

Read groups and constraints with MCP `architecture_get` and `target: intended` when advertised.
On CLI, use `sonar architecture intended get`. Scope a read to the requested groups or language
using the options advertised by the selected interface.

## Edit the intended model

An intended write replaces the complete model and removes omitted content.

Keep large exports in local files when the session supports them. Before an MCP apply or clear,
save the unmodified complete base export, including its revision, to a local backup file and tell
the user its path. Keep the backup separate from the edited model. If the session cannot save
files, retain the original export in the conversation and explain that no local backup is available
before asking for confirmation. With MCP, pass the complete edited export directly to preview
and apply.

1. Obtain the complete intended export without component, depth or language filters. Use the
   MCP `intended` target or the JSON format advertised by `sonar architecture intended get --help`.
   Keep the export and its revision as the base for the edit. If the read warns about an invalid
   stored model, show the warning. The API accepts one perspective per (language, qualifiers) pair.
   If a legacy export contains several for the same pair, ask the user which to keep or how to
   combine them before previewing, unless the requested edit already specifies the correction.
2. Edit a copy of the complete export. Include only the requested edits and any legacy
   perspective correction the user approved. Ask the user to specify any missing groups, patterns
   or constraints needed for the edit.
3. On MCP, call `architecture_set` with `target: intended`, the complete edited export serialized
   as the `model` JSON string, and `dryRun: true`. On CLI, check
   `sonar architecture intended set --help` for the file and preview options. Keep the revision from
   the export. A separately supplied revision must match it. MCP preview checks that the models
   can be read and compared. The public API validates model rules on apply. In particular,
   declaring both `A -> B` and `B -> A` is rejected as a two-element cycle even if preview succeeds.
   If the requested edits introduce this conflict, explain it and ask which direction to keep
   before proceeding.
4. Show the returned diff and warnings. Apply only after the user confirms that preview, using
   exactly the approved model and revision. For MCP, set `dryRun: false` on the confirmed request.
5. Read the saved intended architecture to verify the result. It takes effect from the project's
   next analysis.

## Physical hierarchies and constraints

When the user asks to reproduce a physical package or folder hierarchy, first inspect
[bounded current slices](current.md) for the actual artifact keys, separators and intermediate
parents. Keep the complete ancestor chain and follow a single-child chain to its branching point
as the UI does.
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

## Clearing, conflicts and recovery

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
