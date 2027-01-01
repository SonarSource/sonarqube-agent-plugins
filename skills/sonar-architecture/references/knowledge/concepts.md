# Sonar Architecture — the concepts

Orientation: what the pieces are, how they relate, and when to reach for which.
This is what to explain to a user who asks "what is this?" or "do I need an
architecture model for that?".

Read when: the user needs orientation — what the pieces are, how they interact, and whether they want a model, a directive or neither.

The mechanics live in the other files under `references/knowledge/`; this file is the map.

---

## Three artefacts

**The current architecture (CA)** is what the analyser found. A hierarchy —
modules, then packages or folders, down to classes or files — with dependencies
between the leaves, each carrying a **weight**: the number of references.

It is a *description*. Nobody authors it. It changes when the code changes.

**The intended architecture (IA)** is a model someone writes: **components**, each
claiming code through **patterns**, with **relationships** saying which component may
depend on which, and **interface** flags saying what may be reached from outside.

It is a *statement of intent*, not a description. A component may name code that does
not exist yet — that is how a target state is expressed, and the gap is reported
rather than rejected.

**Directives** are individual instructions: move a component, rename it, or remove
a dependency. Each is a *tracked intention* — "this should change" — and it stays
reported until the code catches up.

Directives need no model. They can be created for any purpose, on their own.

---

## Three capabilities, independent of each other

1. **Understand** — read the current architecture. Needs nothing.
2. **Define** — write an intended model and see where the code diverges.
3. **Restructure** — record directives and track whether the code has followed.

These are **peers, not a pipeline.** You can restructure without ever writing a
model, define a model without issuing a directive, and understand without either.
The product separates them deliberately so a non-specialist can use one without
learning the others.

In practice defining and restructuring often go together — you decide a boundary
and then move things across it — but neither requires the other.

---

## How the pieces interact

### Directives are applied before the model is evaluated

Each analysis publishes the CA **twice**:

- the code as analysed
- the same graph **with directives applied**

Deviations are computed against the second. The reason is that the same problem
must not be flagged twice: if a directive already asks for a dependency to go, the
model evaluation never sees that dependency and raises nothing about it.

So the order is **CA → directives → model**, and it matters to anyone predicting
consequences: the read interfaces serve the *untransformed* graph.

### Everything takes effect at the next analysis

Writing a model or a directive changes the stored intent immediately and changes
nothing that is reported. The deviations currently shown describe the model that
was in force when the project was last analysed. Say so; it is the most common
source of "I fixed it and nothing changed".

---

## What gets reported, and by what

Three distinct families. Only the first needs a model.

**Model deviations** — the code contradicts the intended architecture:

| | |
|---|---|
| disallowed relationship | a dependency between components that no relationship permits |
| misplaced component | code located somewhere the model does not put it |
| unimplemented component | a named component that matches no code — the target-state gap |
| interface violation | something outside an interface-enabled component reaching a non-member child |

**Directive deviations** — a recorded intention the code has not yet met:

| | |
|---|---|
| relationship | a directive asked for a dependency to be removed; it is still there |
| structure | a directive asked for a move or rename; it has not happened |

**Flaws and smells** — properties of the shape of the code, such as oversized components and
split responsibilities. These need no model and no directive, and are facts about the code rather
than a divergence from anything someone named. To explain a type, read
`references/knowledge/flaws-and-tangles.md`.

But they are computed from the **transformed** graph, like everything else. So the list is a view of
*the code as directed and as the model permits*, not of the code: a directive or a model can change
what is reported at the next analysis although no code has changed.

Alongside them, **architecture coverage**: how much of the code the model claims,
as mapped leaves over total leaves.

---

## Choosing what to use

**"This one dependency shouldn't exist."**
A directive. No model needed, nothing else to maintain, and the issue persists
until the dependency is gone.

**"These classes belong somewhere else."**
A directive — move or rename. Again no model.

**"There's something wrong with the shape of this code."**
Flaws and smells. Nothing to author at all; they are reported from the code
(`references/findings.md`).

**"I want to describe how this system is meant to fit together, and be told when
it drifts."**
An intended model. This is the one with ongoing cost and ongoing value.

**"I want to know what's actually there."**
Just read the current architecture.

A useful rule: **reach for a model when you want a rule that will outlive the
conversation.** For a single change, a directive says the same thing with far less
to maintain.

---

## The two things that surprise people

### Omission is prohibition

In an intended model, a dependency that no relationship permits is forbidden. There
is no neutral state. A model therefore says as much by what it leaves out as by
what it names.

### Depth is an obligation, not detail

Giving a component children converts its internal dependencies from invisible to
forbidden (`references/knowledge/depth.md` §3.1).

So model only as deep as there is intent to express, and whenever children are
added, add the relationships among them in the same edit.

---

## Two mechanics worth knowing before reading any number

**Dependencies are static type references.** Dependency injection, reflection and
service loading do not appear. Every count is a floor, not a total.

**Weight is a reference count, not an issue count.** One issue is raised per
class-to-class dependency, filed against the source. A module-to-module weight of
20 is one issue if it is one class pair referenced twenty times, and twenty issues
if it is twenty pairs referenced once each. Quote both numbers; they answer
different questions.
