# 3. Depth — the cost of detail

Read when: deciding how deep to model, before naming children inside any component, and before pricing an option that leaves code unnamed.

**3.1 Adding children converts internal dependencies from invisible to
forbidden. [measured twice]** This is the single most important thing to tell a
user about to expand a model downwards.

- gctoolkit: giving `Api` six children produced **14 DISALLOWED entirely inside
  `Api`** — `event -> time` (231), `jvm -> io`, `io -> jvm`, `aggregator -> event`
  and ten more. Before the children existed, `Api` was one opaque box and its
  internals were nobody's business.
- gctoolkit again: naming just `parser.jvm` and `parser.unified`
  split the module into three compartments (the two children plus the residue
  matching only the parent pattern) and produced **five new DISALLOWED pairs,
  628 weight over 56 class edges**, two of them mutual.

Either add the relationships among the new children in the same edit, or expect a
wave of deviations that say nothing new about the code.

**3.1a Naming children for visibility also decides every relationship among them.** Naming children to express a front door is not a
visibility-only edit: the named children are now siblings, and omission is
prohibition between them (`references/knowledge/relationships.md` §1.1).

**The decision is made whether or not you make it.** There is no undecided state — a
pair with a relationship is permitted, a pair without one is forbidden, and silence
picks the second. So naming *n* children settles all *n*(*n*-1) directed pairs at that
scope in the same edit. State the ones you mean, or the visibility statement arrives
buried in deviations that have nothing to do with it.

**Unnamed children form no pairs, so nothing about them is decided. [measured]** Their code maps to the parent, so they are not
siblings of anything, and no relationship involving them is permitted or forbidden. Any deviation they take part in
is reported against the parent component. See `references/knowledge/patterns.md` §4.4a for the mapping rule.

**The same holds for the parent's own loose code, in both directions. [measured]** A named
child using classes that sit directly in its parent raised nothing, and the parent's code
using a named child in 96 places raised nothing. So code left loose or in an unnamed sibling
needs no relationship to the named children. This conflicts with §3.1's second
gctoolkit case, where the parent's loose classes formed DISALLOWED pairs with two named
children. The visible difference is that that model attached the children to the module,
skipping their parent package (the shape `references/intended-define/build.md` forbids);
whether that is the cause is [unestablished]. Price a depth step in the shape step 5 requires
(ancestors named), where the measured result is no pairs from loose code.

**And visibility still bites on them — measured.** On maven, `interfaceAccess` on the
implementation component with `maven-core` as its one named member raised **30
INTERFACE issues** at the next scan, every one of them a dependency into a module
that was *never named* (`maven-impl`, `jline`, `xml`, `cli`, `di`). So the
statement is enforced against unnamed code, which is what makes naming only the
interface members a complete statement rather than a partial one. Sources: embedder 27,
compat 2, plugin-api 1.

**3.1c One deviation, many issues — the two counts are both right. [measured]** Those same 30 issues are reported by the architecture API as **one
relationship deviation**: `interfaceViolation`, `maven-compat-modules →
maven-impl-modules`, `dependencyCount: 30`, with the 30 source files listed. Issues
are per class-to-class dependency and filed on the source class; deviations are per
architectural relationship. Quote both deliberately — "one relationship deviation, 30
places in the code" — and never present the issue count as the number of
architectural problems. On the words themselves, see `references/knowledge/feedback.md`: an interface violation
is a **relationship deviation**, and "findings" is the umbrella covering deviations,
flaws and smells.

**3.1b Depth need not be uniform.** Expand the components where
there is something to say and leave the others as single boxes. A component whose
children are all legitimately used from outside has no visibility statement
available, so expanding it buys nothing and costs §3.1's bill — maven's API component
is exactly that case, and should stay closed.

Sequencing follows from the same logic: expand **one** component, let the user clear
the deviations it raises, then expand the next. Two expansions at once produce one
undifferentiated pile of issues and no way to tell which statement each belongs to.

**3.2 Model only as deep as the user has intent.** Corollary of 3.1. Depth is not
free detail; it is an obligation to describe the internal structure as well.

---
