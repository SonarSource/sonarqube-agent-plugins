# 4. Patterns

Read when: writing or checking a component's patterns.

**4.1 For a composite component, trailing `.**` is recursive and is what you want.
[documented]** Sonar's `.*` means *direct sub-packages* and matches nothing for a leaf
package that holds classes but no sub-packages. A leaf component — a single class or
file — takes its exact key with no wildcard (`references/intended-define/build.md`).

**4.2 Patterns are not validated against the code. [measured]** A pattern naming
a module that does not exist (`does-not-exist:**`) is accepted; so is a composite
pattern with no trailing `**`, which silently matches nothing.

**4.2a Every component needs at least one pattern. [measured]** A component with
`patterns: []` is accepted by the write path and **makes the project's architecture
unloadable in the UI** — "the component cannot be loaded". Isolated to that one
variable: the same labels, nesting and relationships load as soon as each component
carries its members' patterns.

Give every component patterns, and keep each one standing for a single real place in
the physical structure (§4.2b).

**4.2b The model mirrors the physical structure — there are no logical components.** This is how the product is meant to be used, not a limitation
to work around. A component names a place in the physical hierarchy — a module, a
package — and holds what belongs there. The product's position [documented]: *"Logical
grouping is not supported by the UI. Every component represents one physical component at
the corresponding location."*

It is **intent, not description**: the component need not exist yet, and code may be
required somewhere other than where it currently sits. UNIMPLEMENTED and MISPLACED
exist to report exactly that gap, so a model ahead of the code is the normal case,
not an error. The constraint is on the *kind* of structure, not on its present
truth — a component may describe a state the codebase has not reached, but not a state
it could never reach. The UI assumes this.

The boundary is worth knowing exactly, because the two halves disagree. **The
analyser does not enforce the mirror**: a cross-cutting model — components each drawing
patterns from several physical parents — scans entirely clean, with no UNIMPLEMENTED
for names that match no code at all (measured on maven, 29 modules in 5
role-based components, zero architecture issues). **The UI assumes it**: editing the
root offers the physical top-level components as though unaccounted for, and editing
a component offers the children of its first pattern. So such a model is readable,
analysable, and editable only outside the UI.

Therefore: do not build one. Where the architecture wants an arrangement the code
does not have, that is **restructuring** — move and rename directives change the
transformed graph without touching the build, and the model mirrors the result.

**4.2c The repository architecture file validates, where the API does not.
[measured on a SonarQube Server 2026.6 build]** An intended model can live in the repository
as `sonar-architecture.json` and is then used as the project's model with **nothing stored
on the server**, so reading the stored model returns nothing. That path behaves differently from the write API in §4.2:

- it **validates pattern syntax** and names the offender by JSON path, e.g.
  `perspectives[0].groups[2].patterns[0] has a wildcard before its end. A wildcard is
  only allowed at the end of a pattern.`
- a wildcard must be its own trailing segment: `a.b.**` is accepted, `a.b**` is rejected
  as "is not a namespace pattern", and `**a.b**` is rejected for the wildcard position
- **one bad pattern rejects the whole document.** The analysis then continues with *no
  model at all*, warning `The architecture file sonar-architecture.json is not used`, and
  reports 0% coverage -- which looks exactly like a model that matched nothing

What it still does **not** catch is §4.2's silent case: a syntactically legal composite
pattern with no trailing `.**` is accepted and matches nothing. Measured side by side on gctoolkit,
one scan, three groups: `com.microsoft.gctoolkit.parser` gave `unimplementedComponent`
while `...sample.**` and `...vertx.**` both matched. So syntax is checked and
effectiveness is not.

Both failure modes present as low coverage, so **read the scanner log, not just the
coverage figure** -- "is not used" and "Using model config from the architecture file"
are the only way to tell a rejected file from an ineffective one.

**4.2d A component has one or two patterns, and their order means something.
[measured on gctoolkit]** Created in the UI, a component gets one pattern
implied by its position. Moved in the UI, it gets two — **target first, source second** —
plus a `MOVE_NODE` directive. The first pattern is the component's location; the second is
where code is expected to come *from*, and goes on matching nothing harmlessly once the
move is done, flagging anything later put back there.

Removing one factor at a time showed which artefact raises what. While the directive
exists it alone reports the move (S8484 per class); deleting the moved component from the
model changes nothing. Delete the directive instead and the model reports the same move
from its patterns (S7789 per class), with the **first pattern** as the required location.
The `misplacedComponent` finding is identical in every case, so only the rule key says
which raised it. Procedure and the full table: `references/intended-define/build.md`.
The scanner now logs several patterns per group as deprecated, a moved component's two
included, and says to move code with directives, so write a move as one target pattern plus
the directive. [measured]

**Undoing a move in the editor restores the model but leaves the directive.** The orphan
then reports a move the model no longer intends. [measured]

**The editor offers nodes from the transformed graph.** After a rename directive and a
rescan, the editor offered `gctoolkit-examples` (the new name) for adding, and a deleted
`gctoolkit-sample` could not be re-added. A component added that way gets one pattern —
the create path — so after a rename nothing in the model claims the old location, unlike a
move's second pattern. [measured]

**A rename or a move onto an existing key duplicates, it does not merge.** Renaming a second
module onto `gctoolkit-examples` was accepted and produced two sibling module nodes, both
`gctoolkit-examples`, with the same name and id, in the graph the analysis used. Moving a package
into a container that already held one of the same name did the same to the two packages. A model
pattern for that key then claims both, so coverage looks whole while the graph is not.
[measured]

**4.3 Empty intermediate packages are compressed. [documented]** `org`, `apache`,
`maven` display as one label `org.apache.maven`. Affects how component keys read
back.

**4.4 The pattern hierarchy, not the pattern text, decides ownership.** Code is
claimed by the **most significant pattern** — the product's own term — and what no
child claims belongs to the parent directly.

**4.4b How the analyser actually evaluates the model. [documented]** Worth holding, because every rule in §4.4a and `references/knowledge/interfaces.md` §2.5 falls out of it and
otherwise they read as unrelated quirks:

```
1. assign leaves      each class or file is mapped to a model component by the patterns,
                      most significant pattern winning — depth-first, so a leaf already
                      claimed by a descendant pattern is not re-claimed by an ancestor
2. look up actual use for the leaves mapped to a component, find which other leaves they
                      use in the current architecture
3. compare            check that use against what the model permits between the components
                      those leaves belong to, and flag what is not permitted
```

**The model is a mapping over leaf components.** Patterns do not select containers; they
select *sets of leaves*, and a composite component is just a component whose set happens
to be a subtree. Three consequences:

- **A leaf needs no wildcard** — it names exactly one leaf, which is the whole point of a
  pattern. A composite needs one because it names a subtree. See `references/intended-define/build.md`.
- **"Unnamed children are not ignored" is not a special case.** Their leaves were assigned
  to the parent at step 1, so of course the parent is what gets reported.
- **Deviations are detected between leaves and reported between components.** This is why
  one module-pair weight produces many issues: the weight is references, the issues are
  leaf pairs, and the finding is the component boundary they roll up to.

**4.4a The mental model to work from.** A component's pattern maps
*everything* beneath it to that component. Naming children does not add code to the
model; it re-routes some of it, each code node going to the most significant pattern
that matches it. So a partial expansion is not a partial model:

- **unnamed children are not ignored** — their code is still modelled, as part of
  the parent
- **they form no pairs**, because they are not siblings of anything — so nothing is
  decided about their dependencies with the children that *were* named
- **what they do participate in is reported against the parent**, since that is the
  component their code belongs to

This is one rule, not several. `references/knowledge/interfaces.md` §2.5's "loose code in an interface-enabled parent" is the same
mechanism seen from inside: code no child claims is the parent's own, so in an
interface-enabled parent it is unreachable from outside and cannot be made an interface member. Naming only the
interface members (`references/knowledge/interfaces.md` §2.1a) is the intended way to use it, and gctoolkit's three issues
naming `gctoolkit-api` itself were this rule working, not an edge case.

---
