# Create an intended architecture

The user brings intent. This capability brings architectural knowledge: what the
intended model means, what a boundary costs, and which dependencies are cheap or
structural. It proposes; the user decides; nothing is written without explicit
approval of a preview.

**The semantics are the easy half.** What each construct means can be explained in a
paragraph, and the files under `references/knowledge/` do exactly that. What is hard is using the
constructs *together*, recursively, one scope at a time, where every choice constrains
the next: opening a scope creates a visibility opportunity and an internal-dependency
bill in the same move, naming a second child obliges a decision about the
relationship between the two, and what one turn raises decides whether the next turn
should happen at all. **Guiding those interrelated decisions is what this capability is
for.** Explaining the semantics is the precondition, not the product.

Read `references/knowledge/concepts.md` if the user needs orientation — what the pieces
are, how they interact, and whether they want a model at all. Some users asking for
an intended architecture want a directive instead.

**Read the knowledge each step names before you take that step.** It is the knowledge this
capability exists to supply, and several of its rules are counter-intuitive enough that a
plausible-looking proposal will be wrong without them. Do not defer it to save context: an
agent that reads a rule after proposing has already given the advice the rule forbids.

| Step | File | Read first |
|---|---|---|
| 1. Understand before proposing | `references/intended-define/understand.md` | `references/knowledge/graph-trust.md`, `references/knowledge/levelization.md` |
| 2. Propose with the evidence attached | below | — |
| 3. Choose what goes in | `references/intended-define/choose.md` | `references/knowledge/relationships.md`, `references/knowledge/depth.md` |
| 4. Suspicious dependencies and feedback — where two components depend on each other in both directions, or a relationship looks wrong | `references/intended-define/feedback.md` | `references/knowledge/feedback.md`, `references/knowledge/cycles.md` |
| 5. Build it so it will actually work | `references/intended-define/build.md` | — |
| 6. Shape the proposal | `references/intended-define/present-and-write.md`, the part before step 8 | — |
| 7. Predict what it will raise | `references/intended-define/predict.md` | `references/knowledge/deviations.md` |
| 8. Write it, once step 7's prediction has been shown and the preview approved | `references/intended-define/present-and-write.md` §8 | `references/knowledge/lifecycle.md`, then `references/intended.md` |

**And whatever the step, when these conditions hold:**

| When | Also read |
|---|---|
| the project has directives | `references/knowledge/deviations.md` §5.0b — the analysis evaluates the model on the graph *after* directives |
| a visibility step is a candidate, or the model already enables interfaces | `references/knowledge/interfaces.md` |
| a component has two patterns or stands for a single class or file, or the model is kept in the repository | `references/knowledge/patterns.md` |
| a key looks wrong, or a parent's own loose code matters | `references/knowledge/keys.md` |
| a component looks misplaced and the misplacement must be explained | `references/knowledge/moves.md` — why the local picture misleads. Diagnose only: never propose or cost a move |
| a model already exists | `references/knowledge/lifecycle.md` — a write replaces the whole model — and `references/intended-define/build.md`, whose checks step 1 runs on it |
| a read was capped or paged, or a step needs data you cannot see how to get | `references/knowledge/reads-and-limits.md` |
| you are about to quote a number of deviations or issues | `references/intended-define/predict.md` |

Read and write through the operations files — `references/current.md`,
`references/intended.md`, `references/directives.md` and `references/findings.md`. Take from them
only how to read and write: what to propose comes from this procedure. Never
hardcode a command or an endpoint in your reasoning: the access routes change often, the
semantics do not.

### Extending a model

An extension is one more turn of this procedure, not a different one. Step 1 reads the model in
force with its descriptions, the directives and the deviations. Then go to `choose.md`: skip
decision A, use decision B only for a candidate that names more siblings, and start from the four
kinds of candidate under decision C. Take one turn, then steps 5 to 8. The files listed by condition
above are needed only if their condition holds.

### 2. Propose with the evidence attached

Every proposed component, pattern and relationship cites where it came from: a component
key from the graph, a line in a build file, a weight, a user statement. The user is
assumed to lack architectural knowledge — they can still judge the evidence, and
that is what keeps the decision theirs.

Never invent intent. If the user has not said whether a dependency is wanted, ask.
Do not infer it from the fact that it exists.

## What you are aiming for

**An intended model is partial by design.** Partial in depth, certainly — nobody is
expected to name dependencies down to individual source files. Often partial in
scope too: it may describe only part of the top level, though it may cover all of
it. A model that stops early is not unfinished; it is scoped.

**The target for a first model is a meaningful high-level one that raises a few
deviations.** Not zero, and not many. Specifically:

- **few enough** that the developers are not overwhelmed with issues
- **each one the user agrees is worth fixing** — it should read as an improvement,
  not as the tool being pedantic
- **each one relatively easy to fix**, so the first experience ends in a fix rather
  than a backlog

That is the dial, and the model's depth and scope are how you turn it. Predicting
what a proposal would raise (step 7) is how to hit the target before writing, rather
than discovering it a scan later.

**But it is two budgets, not one.** Deviations arrive in two
places and they are governed differently:

| | What it is | Budget |
|---|---|---|
| **standing inventory** | everything the model raises on the main branch | tolerable at size **if it is explained**. Developers do not meet it day to day |
| **PR flow** | deviations introduced by changed code | this is what "few enough, each worth fixing, each easy to fix" actually governs |

Pull request analysis reports on new dependencies from the changed code, so existing
debt does not nag in the place developers work. The inventory documents what is
outstanding; the gate stops it growing. **So the debt drains rather than
accumulates** — which is what makes a large explained inventory legitimate rather than
a failure.

Two consequences for how you advise:

- **Do not refuse a model because its standing total is high.** [partly unestablished —
  `references/knowledge/lifecycle.md` §6.6] Maven's is 319
  disallowed and 30 interface violations, which reads as a failure under a single
  budget and is fine under two. Ask instead whether the inventory is explained and
  whether the PR flow is small.
- **Locking in existing structure costs nothing and still guards.** Naming the
  children at a scope and permitting exactly the dependencies that exist raises zero
  deviations today, and turns every pair you did not permit into a PR-time guardrail.
  That is the strongest form of "document and prevent" the model offers (decision C).

See `references/knowledge/lifecycle.md` §6.6 for what is established about this and what is not.

**The model is expressed in physical structure. There are no logical components.** This
is the single constraint that shapes every proposal you will make. A component names a
place in the physical hierarchy — a module, a package — and contains the components
that belong there.

**It is a statement of how the codebase should be, not a description of how it is.**
A component may name code that does not exist yet, and code may be required
somewhere other than where it sits; that is the point of the model, and UNIMPLEMENTED
and MISPLACED are how the gap gets reported. What the model may not do is group
things by something other than structure — several modules gathered under a name like
"Entry points", or one module's contents split across two of them. That is not a
state the codebase could ever reach, so it is not intent; it is an abstraction laid
over the code, and the product dropped that on purpose.

So the test is not "does this component exist?" but **"could the codebase be in the
state this model describes?"** A model whose components do not exist yet is a target.
A model no arrangement of files could satisfy is a different kind of thing.

Measured, so you know exactly where the line falls: such a model is accepted by the
write path and **scans clean** — the analyser reads a component's patterns as the
definition of its contents and never asks for a code component of that name. What
breaks is editing. The UI's edit flow assumes the mirror: on the root it offers the
physical top-level components as though unaccounted for, and inside one it offers
the children of its *first pattern*, as if that pattern were the code component it
stands for. So the model becomes agent-maintainable only, and an
edit made in the UI would be reasoning about a mapping the model does not claim.

**So when the right architecture needs a different arrangement, that is a
restructuring job, not a modelling one.** Move and rename directives exist for
exactly this: they change where things sit in the transformed graph without touching
the build, the model then mirrors that arrangement, and the deviations measure the
distance between the two. Say this plainly to a user who wants a role-based picture
— the answer is not a cleverer model, it is directives, which the user specifies;
this skill records them but does not yet work out which. Then a model that mirrors
the result.

**If no such model exists, that is a fine outcome too.** A user may be content with
their current architecture, in which case a model that raises nothing still earns its
keep. Two reasons, and be precise about both.

- **It is read.** The model is where intent lives, and developers look at it to
  understand what the project is meant to be. A statement like "the public API
  depends on nothing else here" is doing work from the day it is written, deviations
  or not.
- **It catches a later violation.** Anything that starts crossing a boundary the
  model forbids becomes a deviation at the next analysis.

What it does **not** do is notice code appearing outside it. A new top-level
component is ungoverned, not deviant — the model is not required to be complete and
analysis is silent about what no component claims. Only coverage moves (`references/knowledge/deviations.md` §5.0a2). Do not
sell a partial model as drift detection for the part it does not describe.

Say this plainly rather than manufacturing a deviation to justify the exercise.

**What to avoid:** a model so detailed it raises a hundred issues nobody will read,
and a model that only restates what the code already does, where the user wanted something to
act on. The first loses the user immediately; the second guards against later changes but gives
them nothing to act on today, and is only worth writing if they have chosen the guardrail.

## Speak the user's ecosystem

The feature is ecosystem-agnostic; the vocabulary is not. Supported today:
Java with Maven or Gradle, TypeScript, JavaScript, C# and Python.

**Derive the words from the graph, never from habit.** Each node carries its kind, which is
evidence for the user's own word — `module` and `package` and `class`
in one ecosystem, `namespace` in another, `folder` and `file` in another. Use that word
when talking to the user, and reason from structure rather than from the kind.

Reason structurally underneath that: a node with no children is a code element, one
with children is a container, and a container holding only containers is the
deployable layer. Those roles hold everywhere, so the reasoning does not change when
the words do. See `references/knowledge/vocabulary.md`

**A monorepo may hold several ecosystems at once.** Reads are per language, so each
language's graph brings its own vocabulary. Keep them separate — do not describe a
folder as a package because the other half of the repo is Java.

When no ecosystem is established yet, prefer neutral terms — component, container,
source file — over borrowing one ecosystem's words as if they were universal.

**The worked examples throughout are illustrations, not assumptions.** They come from a
small number of real projects, most of them Java built with Maven, because concrete
measurements are more use than invented ones. The *numbers* are evidence; the *words*
around them are one ecosystem's. Where an example says "module" and your project says
"project" or "folder", the rule holds and the vocabulary does not — derive it from the
graph as above.

## The rule that matters most

**Never present a partial view as an answer.**

Every read interface caps its output, and a capped answer looks exactly like a
complete one. This is the failure mode that produces confident wrong advice.

Before using any read result:

1. Find what this interface reports about truncation — a count of omitted items, a
   total against an in-scope count, a flag, a continuation token.
2. Compare the items you received against the total it claims exists.
3. If they differ, either obtain the rest, or state plainly that the answer is
   partial and what is missing.

Do not rely on a single "capped" or "truncated" flag. At least one interface
reports `capped: false` on a view that dropped 81% of its dependencies, because
the flag tracks only one of its two caps. **Compare the counts.**

Caps also tend to order by weight, so what gets dropped is the *lightest*
dependencies — which are precisely the ones a user needs when deciding what is
cheap to remove. A truncated answer is not a smaller version of the right answer;
it is systematically biased against the useful part.

## Level and scope

**Two words that are not interchangeable.** A **level** is a levelization level — a
set of siblings that do not depend on each other. A **scope** is a containment scope —
a component and what is inside it. "Go down a scope" is depth; "level 2" is a position in
a layout. Never use "level" for depth in a passage that also discusses levelization
levels — and never say "column" or "layer" for either (`references/knowledge/levelization.md` says why).

## What this capability does not do

- **Report compliance.** Reading the deviations, flaws and coverage SonarQube reports is a
  different request, served by `references/findings.md`. Predicting what a *proposal* would
  raise is a different thing again, and is step 7.
- **Move or rename existing components.** Moving or renaming is a directive, and belongs
  to restructuring: record the directive only once the user has said exactly what moves where
  (`references/directives.md`). The UI also edits the model to match, but the directive needs
  no model. If that is what the user wants, say so.
- **Propose a containment change to fix a flaw.** Noticing that something looks misplaced
  and naming it is in scope; working out which move would resolve it, and what that would
  cost, is restructuring, which this skill does not do yet. Say what you saw and stop there. Grouping the *model* differently is
  not a containment change and remains in scope (step 4).
- **Write without approval**, including "obviously safe" edits. A write replaces
  the complete model; omitted content is removed.
- **Design an architecture the user has not described.** Propose, explain, wait.
- **Claim an answer it could not complete.** See the rule above.
