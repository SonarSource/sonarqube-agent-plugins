# Why feedback matters

Read when: a scope has feedback — a dependency running against the level order — before advising what to do about it.

### The words, precisely

These get conflated and the conflation causes real confusion, so:

| Term | What it is |
|---|---|
| a **cycle** | a closed path through two or more components. A *structure*, not a dependency |
| a **level** | a set of sibling components that do not depend on each other, computed by levelization. Call it a level — not a column, which is only how it may be drawn, and not a layer, which suggests someone intended it |
| a **scope** | a containment scope — a component and what is inside it. Depth, not position. "One scope down" is containment; "level 2" is a levelization position. The two are independent: every scope is levelized separately |
| a **feedback dependency** | an individual dependency that is part of the **minimum feedback set**, identified after levelization. An *edge* |

### Model vocabulary — match the UI

| Term | What it means |
|---|---|
| **named** | the model gives this component an entry of its own, with a `label`. An **unnamed** component is not outside the model — the parent component's pattern claims its code, and every relationship naming the parent governs it. Naming changes exactly three things: constraints can refer to it, it becomes eligible to be an interface member, and it creates sibling pairs whose relationships must then be decided |
| **model** | everyday shorthand for the **intended architecture**, and used that way throughout. Be precise where it matters: in a payload, `models` is an array nested **inside** an intended architecture, so an empty `models` array deletes everything rather than clearing one model. When the distinction could change what a reader does, say "intended architecture" |
| **relationship** | what you add between two components, and the word the UI uses. Each one says a dependency from one component to another **is allowed** — it permits, it does not restrict. **The restriction is the omission**: a pair with no relationship between them may not depend on each other. So the model constrains by being a closed world, not by the entries in it. The payload field is called `constraints`; use that name only when quoting JSON. Breaches are `disallowedDependency` |
| **interfaces enabled** | the parent's `interfaceAccess`, set by the UI switch **"Enable interfaces"**. The component then shows an icon whose tooltip reads **"interface design"** — also the name of rule `S8487`. Say *interface-enabled* |
| **interface member** / **non-interface member** | what the UI calls the children of an interface-enabled parent. A dependency entering a non-interface member from outside the parent is an `interfaceViolation` |
| **ungoverned** | code no component claims. Not deviant — a partial model is the design |

Two traps the words hide:

- **Relationships and interfaces are different mechanisms**, producing different
  deviations. Do not fold visibility into the relationship set.
- **Non-interface-by-default is conditional.** It only applies where the parent has
  interfaces enabled; without that there is no membership distinction and nothing is
  restricted. And where it does apply, code not claimed by an interface member is
  unreachable from outside *whether it belongs to a named non-interface member or to no
  named child at all* — which is why naming only the interface members is a complete
  statement.

### Findings, deviations, flaws, smells — say the right one

The API reports everything under **findings**, which is the umbrella. In
conversation, name the kind:

| Term | What it covers |
|---|---|
| **findings** | everything the analysis reports about architecture — deviations, flaws and smells together. Use it only when you mean all three |
| **deviations** | departures from something a person stated: the **intended architecture**, a directive not yet followed, or an organization's assertion. Split into **relationship deviations** (a dependency that is disallowed, or that enters a component other than through its interface) and **structure deviations** (a component in the wrong place, or named and not implemented) |
| **flaws** and **smells** | properties of the code's structure, present with or without a model. The types are in `references/knowledge/flaws-and-tangles.md`, for explaining a finding; defining a model does not need them |

So an interface violation is a **relationship deviation**, not "a finding" and not
"an interface finding". The API's own type names are `relationshipDeviation` and
`structuralDeviation` — use those when quoting a payload, and the prose terms when
talking to a user.

Saying "findings" where "deviations" is meant blurs the one distinction users care
about most: deviations are *theirs*, a departure from what they named, and flaws
and smells are the code's, there whether or not they ever write a model.

A dependency is never itself "circular" or "cyclic" — it is one edge, and it either
participates in a cycle or does not. Say "a cycle between A and B", or "a feedback
dependency from A to B", and never "a circular dependency".

The counts are different too, and reporting one as the other misleads. One project
showed **15 cycles** at the top level and a feedback set of **7 dependencies** that
breaks all of them. Both numbers are true and they answer different questions: how
cyclic the structure is, and how much work it would take to break the cycles.

### How the picture is laid out

Both the current architecture and an intended model are drawn by **levelization**, one containment
scope at a time. `references/knowledge/levelization.md` has the algorithm, how to read the picture,
and the two things that surprise people.

### Why it matters

All else being equal, a cycle between components is likely undesirable. Not always
— but the burden of justification sits with keeping it. Three reasons, and they
compound.

**It collapses the components into one.** In a cycle, each component transitively
depends on every other in that cycle. You can no longer take one without the others:
not to reuse, not to test in isolation, not to deploy or release separately, not to
reason about on its own. Two components that depend on each other are, for most
practical purposes, one component with a confusing boundary drawn through it.

**It makes the impact of a change unpredictable.** In an acyclic structure you can
bound what a change can affect — only things above it in the order. Inside a cycle
there is no such bound: a change anywhere in the cycle can reach anywhere else in
it, and from there into everything that depends on any part of it. At component
level that is the serious cost, because it is exactly the question a developer asks
before touching anything.

**It defeats understanding.** A layered system can be read in order: start at the
foundation, work up, and each layer only requires what you have already read. A
cyclic one has no such order. There is no place to start, and no point at which you
can stop and say you understand this part. That cost falls on every person who ever
reads the system, which is the largest component affected.

### What to do about one

Point it out, say which of these costs applies, and then have the useful
conversation: **which direction is intended?** That is a question only the user can
answer, and it is the decision the model then records. Usually one direction is the
design and the other is residue.

What an agent can contribute to that conversation is a read of **what the components
are** — that this one is an adapter wrapping that one, so the dependency between
them naturally runs one way; that this is a bag of shared types everything legitimately
uses; that this is an entry point and should depend on everything rather than be
depended upon. The graph cannot say any of that, and it is usually what settles which
direction was intended.

The deeper into the composition you go, the more you can say about *why* the
dependencies exist, and the better that conversation gets.
