# 6A. Levelization — how every graph is laid out

Read when: reading or presenting the structure of any scope — levels, the feedback set, and what a weight does and does not mean.

Fundamental. It applies to **both** the current architecture and the intended model,
at **every containment scope**, and it is also the frame flaws and smells are
visualised in. Use it to explain to a user how to read what they are looking at, and to have
something concrete to present during a conversation.

The unit is a **level**. Say "level", not "column" or "layer" — the picture may be
drawn as columns on screen and as rows in a terminal, but the thing being drawn is a
level either way, and "layer" invites confusion with nominal layering someone
intended rather than the measured fact.

### The algorithm

Within whatever scope is being laid out:

1. **Temporarily remove the minimum feedback set** — the dependencies chosen to
   break every cycle.
2. **Components with no outgoing dependencies form the first level** — drawn
   rightmost.
3. **Components whose outgoing dependencies all land on components already placed
   form the next level.**
4. **Repeat** until every component is placed.
5. **Put the feedback dependencies back.**

### It happens at every containment scope

Levelization is not a one-off over a flat graph. **Each scope's children are
levelized among themselves**, so a component's level is meaningful only relative to
its siblings inside their shared parent — the same component sits at some level
within its parent, and the parent sits at some level among *its* siblings, and the
two numbers have nothing to do with each other.

The dependencies levelized at a non-leaf scope are **rolled up from the contents**: a
dependency between two sibling components exists when something inside one depends on
something inside the other, and its weight and concentration aggregate those
underlying references. Which has a consequence worth stating to a user — a feedback
dependency at one scope may be rolled up from leaf dependencies that are not
themselves in any cycle, and a scope can levelize cleanly while the components
inside it have cycles of their own. The level layout answers a question about one scope, not
about the code as a whole.

### What that guarantees, and how to read it

- **Components in the same level do not depend on each other.** A level is a set of
  peers — a measured fact about the code, not an intention someone named.
- **Every component depends on at least one component in the level to its right.**
  So the first level is the foundation and dependencies flow rightwards.
- **A feedback dependency runs the other way** — against the grain — because it was
  excluded when the levels were computed. That is what makes it visible, and why it
  is worth a user's attention.

Two things worth telling a user explicitly: **the number of levels is not a quality
measure**, and **a dependency that skips levels is the interesting signal**. A
cleanly levelized structure sends most dependencies to the adjacent level; one where
most skip is harder to reason about however few levels it has.

Measured on one project's top level: 13 levels over 32 components, with **132 of 166
dependencies skipping at least one level**. That single ratio says more about how
hard the structure is to grasp than any count of components or dependencies.

### Flaws and smells are shown in the same frame

Flaws and smells are presented levelized too, which is part of why the vocabulary has to be
consistent: a user who has been told how to read one picture can read all of them.

### The dependency on the feedback set — handle with care

**The layout is derived from the feedback set**, so a different set does not merely
flag different dependencies: it changes the number of levels and the placement of
every component. A feedback set you compute yourself will therefore render a
layout that disagrees in *shape* with the one the product shows, not just in detail.

The minimum feedback set is also **not unique** — several sets of the same size break
the same cycles, and any cheapest-first method breaks ties arbitrarily.

So: use the product's feedback set wherever it is available. Where it is not, say
that the layout is one of several valid readings rather than presenting it as the
layout.

**So label a set you computed as a candidate, not the answer.** Two answers to "which
dependencies are the feedback" is worse than either alone. Say *"these 7 would break all
15 cycles"* rather than *"these are the feedback dependencies"*.

**And keep the two counts distinct.** The number of **cycles** and the size of the
**feedback set** measure different things — how cyclic the structure is, against how
much work untangling it would take.

### What a `feedbackPairs` entry does not say

**A `feedbackPairs` weight is the sum of both directions [measured on gctoolkit]**, not the weight of
the direction it names, and the clients return only the heaviest few pairs with a total. `io -> jvm` at weight
34 is `io->jvm` 22 plus `jvm->io` 12. Read each direction with its own `from`/`to` call. To list
every dependency at a scope whose view omits some, pass the same key as both `from` and `to`
(`references/current.md`).

**`from`/`to` in a `feedbackPairs` entry does not name the cut direction.**
Because the weight is a sum, the entry describes the *pair*, not an edge — so its
ordering cannot be read as "this is the arrow drawn as feedback", and which of the two the layout
cut is not stated.

**So you cannot tell a user which way the picture points.** They can: they are looking at
it. Where the direction matters — and it matters whenever a user wants to pick the
direction that agrees with the levelization — **ask them to read the arrow off the
screen**, or apply the documented heuristic below and label it a candidate. Do not infer
it from the payload ordering and present it as the product's own marking.

### Weight measures entrenchment, not legitimacy — and the feedback marking inverts [measured on maven]

Levelization cuts a minimum feedback set, and any cheapest-first method cuts the
*lighter* direction of a mutual pair. The user sees the surviving direction drawn
left-to-right and the cut one drawn as an obvious feedback edge, which invites the
reading that **the feedback edge is the bad one**. Usually fair — most of the time the
light edge is also the accidental one, which is the same observation as "the critical
edges are the light ones".

**It inverts whenever the debt is older than the design.** Measured on maven:

| Direction | Weight | Actually |
|---|---|---|
| `maven-impl-modules -> maven-compat-modules` | **1899** | the migration debt — Maven 4 code still reaching for Maven 3 legacy types |
| `maven-compat-modules -> maven-impl-modules` | 1017 | legitimate — a compatibility layer wrapping the implementation is its whole job |

The debt is the **heavier** direction, and not by accident: debt in a long-lived
codebase is heavy *because* it is old and pervasive. The legitimate wrapping is lighter
because it is narrower and deliberate. So a cheapest-first cut preserves the most
entrenched direction as "forward" and flags the newer, cleaner one as feedback.

Weight answers *"how hard would this be to remove"*. It gets read as *"how wrong is
this"*. They are different questions and on a compat boundary they have opposite
answers.

**The rule.** Where a mutual pair involves a layer that names itself
legacy, compat, shim, adapter, bridge or provider — by name, by contents, or by build
position — read it **wrapper-depends-on-wrapped first**, and treat the weights as
sizing the remediation rather than identifying the culprit. Say explicitly that the
product's feedback marking points the other way and why, because the user is looking
at that picture.

### The roll-up hides which subcomponent is responsible

Levelization weight is **total class references rolled up** to whatever scope is being
laid out. A direction that looks heavy at the top may be one misplaced subcomponent one
level down, not a pervasive entanglement.

Maven again: of the 1,899 references from impl to compat, `maven-core ->
maven-artifact` alone carries **1,109 — 58%**. Only 2 of impl's 9 submodules reach into
compat at all, and `maven-cli` contributes 16. So "the implementation depends on the
compatibility layer" is, in practice, *one module reaching into two*.

This matters for diagnosis before anything else: a heavy edge concentrated in one
subcomponent is a placement question, and a heavy edge spread across many is a
structural one. They have different remedies, and only the second is answered by
withholding a relationship.
Corroborated on a second project: a proposed model showed a cycle between a Foundation
component and a Runtime component with 23 dependencies running the wrong way. Decomposed, **22
of the 23 were one component depending on one other**. That component had simply been
put in the wrong component, and moving it removed the cycle completely — the cycle was never
about the dependencies.

**Working out which move resolves it is restructuring**, which this skill does not do yet — but
noticing the concentration belongs here, because it changes what you propose.

### Rendering it in a terminal

Drawn as columns the levels do not fit: 13 levels over 32 components came to roughly
250 characters wide. **Render each level as a row instead**, highest level first,
with a column listing which levels that row depends on. That fits any width, and the
depends-on-levels column makes skip-level dependencies visible without drawing a
single connector. Legible to around 40 components at one scope; beyond that, narrow
the scope rather than shrink the text.

---
