# Reads and their limits

Read when: a read was capped or paged, or this procedure needs data an operations file does not show how to get.

How to read and write is in the operations files: `references/current.md`,
`references/intended.md`, `references/directives.md` and `references/findings.md`. This file is
about what those reads can and cannot tell the define procedure, and what to do at the edge of
them. Use only the public reads they describe; a step that would need anything else is a step to
report as unavailable, not to work around.

## The installed tool is the authority

**Before concluding a capability is absent, call it.** An agent's view of an MCP tool can lag the
running server: the schema offered to the model can list fewer parameters than the server
accepts. A rejected parameter proves absence; a parameter missing from the schema proves nothing.
Check what the installed tool definition offers, not a version number, and when in doubt make one
cheap call and confirm it returns what you expect. A misconfigured environment and an absent
feature look identical until you try.

## Caps, and what they mean for advice

**A graph view's dependency cap is absolute.** A view returns at most about 20 rolled-up
dependencies per scope and about 150 nodes, and paging does not apply to graph views — passing
paging parameters to one is refused. On a large project's top level that can be 20 of 173, and
the response says the omitted ones may remain undiscoverable. **Any computation that needs every
dependency at a scope cannot be done from a graph view.** Use the `from`/`to` query, which is
scoped and paged: the same key at both ends lists every dependency inside that component
(`references/current.md`). Or use `outsideViewWeight`, a single uncapped per-component total. Feedback pairs are capped too, at the
heaviest 5 in the CLI, beside a total.

**A truncation flag can lie.** One client has reported a view as not capped while it dropped 81%
of its dependencies, because the flag tracked only its node cap. Compare what you received with the
totals the response claims.

**Paging applies to directives, findings and `from`/`to` queries only.** `pageSize: 0` returns
counts without rows on findings and is the cheap way to ask "how many"; on directives it is
rejected, so check per target rather than assuming. A paged read is not atomic: compare the
revision across pages and restart if it changes.

## The `from`/`to` query — what exactly crosses a boundary

It answers "what crosses this boundary" directly, paged, instead of inferring it from a capped
frontier view. Pass both endpoints as exact keys, which include their descendants, do not combine
them with a component filter, and specify the language where the pair is ambiguous. Where a page
runs past the end, use the last-page hint the response returns rather than probing.

**Granularity. [measured]** Rows come **one composition level below the arguments** — component
arguments give module pairs, module arguments give package pairs — and weights roll up exactly.
Because packages differ in depth the level goes ragged: one call returned a mix of classes and
packages, 45 rows for a single module pair. So a boundary's *total* weight is one call, while an
exact class-pair count is a recursive walk to leaves. Walk only as deep as the decision requires.

**Ancestor and descendant aggregate rows are omitted**, so a level's rows are not a complete
decomposition of the boundary. Increase the depth to inspect the internal dependencies they hide.

A leaf component returns an explicit message saying it has no children, not an empty graph.

## The transformed graph is not served

The analysis computes flaws, and evaluates the model, on a graph with the directives and the
intended architecture already applied, so either can change what is reported with no code changed.
**No public read returns that graph**: current-architecture reads serve the graph as analysed.
That is why a prediction made while directives exist must apply them locally and is an
approximation (`references/intended-define/predict.md`), and why a node named by a directive can be
absent from current reads without being broken.

Read directives before explaining any deviation. A directive relocates code before the model is
evaluated, so it can manufacture a deviation from a dependency that was legitimate where the code
sat — and nothing in the deviation says so.

Deviations against a *proposed* model are a different matter from reported ones: compute those
locally, in the order current graph → directives → model, and label them expected.

## Findings reads

**A findings read can silently omit rows.** Unsupported future types, languages and deviation
reasons are omitted with an explicit skipped count, while backend totals and pagination stay
unchanged. So a total and the rows you received need not agree — check the skipped count before
reporting either.

**A zero total proves nothing.** It means no findings match the active filters or are visible; it
does not establish project access or a clean architecture.

## Directive shape, and where the two clients differ

`graphType` is **`namespace_graph` or `file_graph`** — not `namespace`, which is the value the
*model* uses for its perspective type. Given a wrong value, the CLI names the accepted values in
its error, while MCP reports only that a directive requires a supported type, ecosystem and
`graphType`. Same validation, different error quality: when a directive is refused and both clients
are available, the CLI's error is the one that says what to change.

## The mutual-dependency check

The write path rejects `A -> B` with `B -> A` and the preview does not: advise from
`references/knowledge/relationships.md` §1.6.

## Traps worth knowing

- **Patterns are not validated** against the code on write. A pattern matching nothing, or a
  composite pattern missing its trailing wildcard, is accepted. A leaf is named by its exact key
  with no wildcard (`references/intended-define/build.md`). Check every proposed pattern is well
  formed against the key it came from. A non-matching pattern may be a deliberate target.
- **Relationship endpoints**: the clients reject a relationship naming a component that does not
  exist, and a self-reference; the raw API does not. Check endpoints yourself rather than relying on
  either.
- **An empty model list deletes everything.** Never emit one as a side effect.
- **Not every deployment has every read.** Newer architecture resources are absent from some server
  versions, where the error can report a missing project rather than a missing route.
