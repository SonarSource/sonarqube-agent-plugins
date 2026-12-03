# Project directives

## Read directives

Read directives a page at a time and retain the pagination metadata. MCP `architecture_get` with
`target: directives` returns summaries in pages of up to 50. Use `directiveId` without paging for a
complete record, including its description. Restart at page 1 if you reduce the page size.
On CLI, read a single directive with `sonar architecture directives get --id <id>`.

## Preview and apply changes

Use exact keys for existing nodes from [current reads](current.md). Take the proposed destination
or new name from the user.

Each directive requires type (REMOVE_EDGE, RENAME_NODE or MOVE_NODE), ecosystem, graphType
(file_graph or namespace_graph), fromNodeKey and toNodeKey. Optional: graphPerspective and
description. Omit IDs and origin from create requests. The client sets the origin of new directives
(`sonarqube-cli` or `sonarqube-mcp-server`). Updates preserve the stored origin.

For MOVE_NODE, toNodeKey is the exact key of an existing destination container, not the moved
node's future key. The backend appends the source node's name. For RENAME_NODE, toNodeKey is
the full new key, not only the new label. REMOVE_EDGE uses two existing endpoint keys.
If a MOVE_NODE destination is reported missing, re-read the current architecture and ask the
user to choose an existing destination; do not treat it as a new location to create.

Include skipped operations in the preview shown to the user.
When `graphPerspective` is omitted, creation uses `default_perspective`. Review any CLI warnings
about keys missing from the current graph before confirming the write.

Creation is additive: existing directives remain unchanged, and existing or repeated directives
are skipped. Duplicate checks can race concurrent creates.

On CLI, preview with `sonar architecture directives set --file <file> --dry-run` and apply the
same file after confirmation. On MCP, use `architecture_set` when it advertises `target: directives` and every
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
