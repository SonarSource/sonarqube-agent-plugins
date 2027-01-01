# 7. Ecosystem-agnostic vocabulary

Read when: naming things to the user, in whatever ecosystem the project uses — the words to use and the ones to avoid.

`module`, `package`, `namespace`, `folder` are ecosystem-specific and the set is
open. Never branch on them. Derive the role from **structure**,
which is identical in every ecosystem, and let `kind` be evidence rather than
definition.

### 7.1 The three roles, defined structurally [measured]

| Role | Structural test | What it is |
|---|---|---|
| **code element** | has no children | the thing patterns ultimately match |
| **code container** | has children, **and at least one child is a code element** | the unit of code organisation |
| **deployable container** | has children, **and every child is a container** | the build/deploy unit |

The invariant *is* the discriminator. Because every code container holds at least
one code element directly (`references/knowledge/keys.md` §8.4), "holds only containers" identifies the
deployable layer uniquely — so no vocabulary is needed at all.

Properties that follow, all verified:

- **The deployable layer is optional.** Present in multi-module Maven (maven,
  gctoolkit) and in a multi-project C# solution; **absent** in zeppelin's Java and
  in a TypeScript project, whose roots are code containers directly. Never assume it exists.
- **Deployable containers may nest** (`maven-api` → `maven-api-annotations`).
- **Keys are built by joining each node's own `separator`**, never by a
  per-language rule. The separator is the string that joins a node to its children.
- **No synthetic root.** The public read returns one entry per language, each with
  its own node list.

### 7.2 How the roles show up

Guidance for reading output, **not** a table to branch on.

| Role | Java | C# | TS / JS / Python |
|---|---|---|---|
| deployable container | `module` (Maven module) | `module` (project/assembly) | not observed |
| code container | `package` | `namespace` | `folder` |
| code element | `class`, `interface`, `enum`, `annotation`, `exception` | `class`, `interface` | `file` |
| separator to children | `:` then `.` | `:` then `.` | `/` |

### 7.3 The IA has no layers at all

Worth stating because it removes most of the ambiguity: **an intended
architecture contains only components and patterns.** There is no module/package/
folder typing in the model. A component is just a component, whatever role the code it
matches plays.

The only typing is on the perspective: `qualifiers` (exported and written as `type`) is `namespace` or `file`,
selecting which graph the model applies to, alongside `language`. One model per
`(language, qualifiers)` pair — a duplicate pair is rejected (`references/knowledge/lifecycle.md` §6.1a) — so a
polyglot project needs one perspective per language.

So role vocabulary matters **only for reading the CA and explaining it to the
user**. It never appears in anything you write.
