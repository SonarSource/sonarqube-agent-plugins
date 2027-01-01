# Intended architecture

Read groups and constraints with MCP `architecture_get` and `target: intended` when advertised.
On CLI, use `sonar architecture intended get`. Scope a read to the requested groups or language
using the options advertised by the selected interface.

An empty read does not mean the project has no model. A project can keep its intended architecture
in the repository as `sonar-architecture.json`; the analysis then uses that file and stores nothing on
the server, so the read is empty. The analysis log says which source was used: `Using model config
from the architecture file` against `Using model config found on the server side`.

Which one is used is a project setting, `sonar.architecture.model.location` [documented]: `DYNAMIC`, the
default, uses the repository file if one exists and the server's model otherwise; `FILE` uses only the
file; `SERVER` uses only the server's. Read it with `sonar api get
"/api/settings/values?component=<project>&keys=sonar.architecture.model.location"`, or ask the user to
look in the project's settings.

Before any write, read that setting and check the repository for the file. If the analysis would use
the file, a write to the server has no effect: say so, and ask the user where the model should live
before writing. Do not change the setting yourself. To change a model kept in the file,
edit the file as an ordinary source change, in the shape it already has, and let the user commit it:
the steps below write only to the server. `references/knowledge/patterns.md` §4.2c says how the
analysis validates it.

## Edit the intended model

An intended write replaces the complete model and removes omitted content.

Keep large exports in local files when the session supports them. The CLI has no option to write an
export to a file: use the file the session saved the output to, or write one with the file tools,
rather than redirecting the command. Before an MCP apply or clear,
save the unmodified complete base export, including its revision, to a local backup file and tell
the user its path. Keep the backup separate from the edited model. If the session cannot save
files, retain the original export in the conversation and explain that no local backup is available
before asking for confirmation. With MCP, pass the complete edited export directly to preview
and apply. On CLI, make no backup file of your own: `intended set` saves the previous model on
every write and prints its path and the command that previews restoring it (*The previous one is
backed up in ~/.sonar/sonarqube-cli/architecture/backups/…*); tell the user both. [measured]

Write the draft model file outside the repository, in the system temporary directory where the
session allows it. Give a literal path, such as `/tmp/<project-key>-intended.json`, rather than
running a command to find the directory. Leave that draft where it is and tell the user its path.
If it has to go in the repository, never give it a name the analysis might read, such as
`sonar-architecture.json`, and delete it in the same turn as the write; if it could not be deleted,
tell the user its path.

1. Obtain the complete intended export without component, depth or language filters. Use the
   MCP `intended` target or the JSON format advertised by `sonar architecture intended get --help`.
   Keep the export and its revision as the base for the edit. If the read warns about an invalid
   stored model, show the warning. The API accepts one perspective per (language, qualifiers) pair.
   If a legacy export contains several for the same pair, ask the user which to keep or how to
   combine them before previewing, unless the requested edit already specifies the correction.
2. Edit a copy of the complete export. Include only the requested edits and any legacy
   perspective correction the user approved. Ask the user to specify any missing groups, patterns
   or constraints needed for the edit. When the define procedure sent you here, they come from the
   proposal the user approved: use this file only for how to write it.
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
5. Read the saved intended architecture to verify the result, in a form that carries
   descriptions: the MCP `intended` target or the CLI's `--format json`, since the text format
   omits them [measured]. Once the read-back matches the approved model, delete the draft if it is
   in the repository, and say so in one line. It takes effect from the project's
   next analysis. Tell the user to re-run their normal analysis, in CI or with the scanner command
   they already use, unchanged; do not compose a scanner command, key or project name for them. The
   scanner's project name argument renames the project, so never suggest a different one. Tell
   them to look in its log for warnings about the architecture model: the scanner reports shapes
   it accepts but deprecates there, and nowhere you can read. If the model has any
   non-interface members, say that the Intended view's default **Simple** setting hides them and
   **Detailed** shows them (`references/knowledge/interfaces.md` §2.5b).

## A first model

A project with no model exports `models: []`, so there is nothing to copy. Keep `project` and
`revision` from that read and add one perspective per language in this shape. Field names are
those of real exports, and this skeleton passes `intended set --dry-run` structural validation.
[measured]

It shows every field, including a nested scope and interfaces. A first model from the define
procedure starts at the top level, and adds one inner step, with or without `interfaceAccess`, only
where `references/intended-define/choose.md` says to recommend it and the user agrees.

```json
{
  "project": "<from the read>",
  "revision": "<from the read>",
  "models": [{
    "type": "namespace",
    "label": "java Intended Model",
    "language": "java",
    "description": "What the model asserts, in a sentence or two.",
    "groups": [
      { "label": "app", "description": "The entry point. Builds on core.",
        "patterns": ["app:**"], "interface": true, "groups": [] },
      { "label": "core", "description": "The domain, reached only through its api.",
        "patterns": ["core:**"], "interface": true, "interfaceAccess": true,
        "groups": [
          { "label": "api", "description": "What other components use.",
            "patterns": ["core:com.example.core.api.**"], "interface": true, "groups": [] },
          { "label": "impl", "description": "Implements api. Not for outside use.",
            "patterns": ["core:com.example.core.impl.**"], "interface": false, "groups": [] }
        ] }
    ],
    "constraints": [
      { "from": "app", "to": "core" },
      { "from": "core/impl", "to": "core/api" }
    ]
  }]
}
```

Patterns are the keys the current architecture returned plus the separator and `**`, or the exact
key for a leaf. Every group has a `description` and an explicit `interface` flag. Constraints name
sibling groups by their slash-joined labels, and anything not listed is forbidden. Omit
`interfaceAccess` unless the user wants interfaces enforced there; see
[interfaces](knowledge/interfaces.md) for what it costs. The rules for each field are in
[build](intended-define/build.md).

`type` depends on the language: `namespace` for `java` and `cs`, `file` for `ts` and `py`
[measured]; for `js` it is [unestablished]. The dry run does not check it, so a preview with the
wrong type succeeds and the write is refused (*Qualifiers 'namespace' are not supported for language
ts*). After correcting it, preview again and have that preview approved before writing.

## Physical hierarchies and constraints

When the user asks to reproduce a physical package or folder hierarchy, first inspect
[bounded current slices](current.md) for the actual artifact keys, separators and intermediate
parents. Keep the complete ancestor chain and follow a single-child chain to its branching point
as the UI does.
For example, under `gctoolkit-parser`, put `jvm` and `unified` inside the shared
`com.microsoft.gctoolkit.parser` group, rather than adding full package names as flat siblings.
Use the artifact's child separator followed by `**` to select a container's descendants
(e.g. `gctoolkit-parser:com.microsoft.gctoolkit.parser.**`). Exact leaf patterns are valid;
never append `**` blindly. Preserve both patterns of a moved component, in order; drop the second only where a directive
records the move and the user agrees (`references/intended-define/build.md`). A component has one or two
patterns, never more: the first must match its position in the model tree, and a second is the
source of a move, which may match no code once the move is done. The editor gives a moved component
its target first and its source second, plus a `MOVE_NODE` directive. With no directive, misplaced
code is reported against the **first** pattern, so swapping the two reverses the move.
The scanner marks the two-pattern form deprecated: for a new move, write the target pattern only,
plus the `MOVE_NODE` directive (`references/intended-define/build.md`).
A component names one place in the physical hierarchy, which may not exist yet. Do not build a
component that gathers code from several physical places: the API accepts it and the analysis
evaluates it, but the UI can no longer edit the model. If the user asks for such a grouping, say so;
a grouping that no arrangement of files could satisfy needs move or rename directives, not a
different model. If a physical mapping is ambiguous or the necessary artifacts are unavailable, ask before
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
