# 5. Deviation types

Read when: predicting or interpreting deviations, or whenever the project has directives — what each deviation type means and how directives and the model interact.

| Type | Cause | Confidence |
|---|---|---|
| DISALLOWED | a sibling-to-sibling dependency absent from the allowed list | [measured] |
| INTERFACE | access from outside an interface-enabled parent to a non-member child | [measured] |
| UNIMPLEMENTED | a named component that matches no code | [measured on maven, with two components named for test purposes] |
| MISPLACED | a leaf located where the model, or a move or rename directive, does not put it: S7789 from the model (the first pattern is the required location), S8484/S8483 from a directive not yet applied (`references/intended-define/build.md`) | [measured] |

**5.0 UNIMPLEMENTED is a feature, not a mistake.**
An IA component is a statement of **intent**, not a description of what exists: "there
should be a node called this, here." A component matching no code is therefore
legitimate, and UNIMPLEMENTED is how the gap gets reported. This is how a *target*
state is expressed — the model can describe components that do not exist yet, and
analysis reports the distance to them.

Consequences:

- **Do not treat a non-matching pattern as an error.** Proposing a component that
  does not exist is valid, not a bug.
- **Do check well-formedness.** A composite pattern missing its trailing wildcard (a
  leaf takes none — `references/intended-define/build.md`) matches nothing for a different reason, and produces an UNIMPLEMENTED
  indistinguishable from a deliberate target, so check rather than rely on the report.
- **A move or rename in the UI writes two things**: the model edit *and* a matching
  directive. That pairing is the UI's path, **not a property of directives**.

**5.0a Directives are independent of the intended model** (`references/knowledge/concepts.md`
§"Three capabilities, independent of each other"). So a directive alone still produces deviations: a
project with one `MOVE_NODE` and **no model** reported a MISPLACED. That is a supported mode, not an
edge case — a developer can say "this class belongs over there", have
analysis track it, and never author an architecture.

It also sharpens §5.1: in the no-model case the same payload reports a
deviation *and* says "No code leaves modeled for this language; architecture
coverage is 0%", with no model in existence to account for the deviation. The user
has nothing in the finding that leads to the directive behind it, so read the directives.

**5.0a2 Code the model does not claim is ungoverned, not deviant.** The model is not required to be complete, and analysis is **silent**
about code no component claims — including a whole new top-level component. It is not
UNIMPLEMENTED (that is the opposite case, a component with no matching code) and it is
not a deviation of any kind. The only thing that moves is **coverage**, which falls
as the proportion of leaf artifacts under a named component drops.

So a model does not detect new components; it just stops describing more of the
project. Never tell a user that a partial model will flag something appearing
outside it — the signal is a coverage number they would have to go and look at.

**5.0b The two CA perspectives, and the order of evaluation. [measured]**
Each analysis publishes **two** namespace graphs per language:

- `default_perspective` — the code as analysed
- `transformed_code_perspective` — **the same graph with directives applied**

Every structural issue references the
*transformed* one, so **directives are applied to the CA before model deviations are detected.**

The rationale: the same problem must not be flagged twice. If an edge exists in
the code that the model would disallow, and a directive already asks for its
removal, the model evaluation does not see that edge and raises nothing.

Verified on a gctoolkit test project with one `REMOVE_EDGE` directive:

```
default      268 nodes, 1075 edges
transformed  268 nodes, 1074 edges
the single difference: SerialPatterns -> SharedPatterns, weight 1 — the directive
```

**Consequence for any local prediction:** the public read serves
`default_perspective`, while the analysis evaluates `transformed_code_perspective`.
So predicting deviations from the public graph alone is **wrong whenever directives
exist**. The correct order is **CA -> directives -> model**, which is the
product's own pipeline. Apply the directives to the graph you read before judging the model
against it (`references/intended-define/predict.md` §7.1).

**5.0b2 Never direct the removal of a dependency the model already forbids.
[measured]**
A disallowed relationship deviation *is already* the instruction to remove that
dependency. Recording a `REMOVE_EDGE` directive for the same dependency does not
reinforce it: because directives are applied before the model is evaluated, the
transformed graph no longer carries the edge, so **the deviation disappears at the next
analysis while no code has changed**. What is left is a directive issue (S8134) in its
place.

Net effect of that edit: deviation count down by one, directive issue up by one, nothing
fixed. Anyone watching deviation counts sees an improvement that did not happen.

So a relationship directive is for a dependency the model does **not** already forbid --
which includes the common case of no model at all, where it is the cheapest way to state
an intention.

**Therefore, when a disallowed dependency cannot be resolved by moving code**, the two
honest answers are both elsewhere:

- the dependency is in fact intended, so the **intended architecture** should permit it:
  add the relationship
- it is not intended, so the **code** must change -- a dependency inverted through an
  interface, which no directive expresses

Neither is a directive. The same reasoning applies to a reported flaw: a directive can
clear it from the list at the next analysis with no code changed (`references/knowledge/flaws-and-tangles.md`, "two halves of one backlog").

**5.0c Directives raise their own issues, in two categories. [measured]**
A directive is a **tracked intention**, not a violation of a model — the rules are
phrased "should be applied", and the issue persists until the code changes. No
model is needed.

| Category | Source | Rule |
|---|---|---|
| **relationship deviation** | a directive removing a dependency | `javaarchitecture:S8134` "Forbidden relationships should be removed to solve tangles" |
| **structure deviation** | a directive moving a component | `javaarchitecture:S8484` "Architecture directive to move a component should be applied" |
| **structure deviation** | a directive renaming a component | `javaarchitecture:S8483` "…rename a component should be applied" |

The model-based rules, for contrast: `S7788` disallowed relationship, `S7789`
misplaced, `S8464` unimplemented component, `S8487` interface design.

Measured instance: one `REMOVE_EDGE` directive and no model produced exactly one
open issue — `S8134` on `SerialPatterns.java`, *"Remove this tangled relationship to
\"SharedPatterns\""*.

**When counting.** Findings may omit directive issues (§5.0c2).

**5.0c2 Findings omit relationship-directive issues. [measured]** A relationship directive
produces issues but no finding at all, so findings understate the directive work outstanding.
Do not present a directive backlog as complete.

**5.1 Directives also produce deviations, and nothing says so.** A `MOVE_NODE`
relocating a package makes its ordinary internal dependencies cross a boundary.
On gctoolkit this manufactured `gctoolkit-api -> gctoolkit-parser` from
`LogLineFilter -> RuleSet`, weight 1 — a legitimate intra-module edge until the
class was moved. Neither the data nor the UI attributes it. Same mechanism as
`references/knowledge/depth.md` §3.1: a boundary drawn through existing dependencies.

**5.2 Assertions are a fourth thing, organization-scoped, and they produce their own
deviation type. [measured on SonarQube Server]** An **assertion** is a rule
held on the *organization*, not the project, with a `name`, a `message`, a `kind` of `DENY`
or `EXCLUSIVE_ALLOW`, and from/to conditions, each carrying a `language` and `from`/`to`
pattern lists. It needs no intended
architecture and applies to every project in the organization at once, which makes it the
only architecture rule that is not authored per project.

**Assertions may not appear in the UI.** Check whether the UI shows them before telling a user they
will see one.

Breaches come back as `assertionDeviation`, counted in the summary alongside
`relationshipDeviation` and `structuralDeviation`, and each finding carries
`assertionName`, `fromNodeKey`, `toNodeKey`, `dependencyCount` and the source file --
more attribution than the other deviation types give.

**The pattern dialect differs from a model's.** Assertions match the **namespace part
only**: `com.microsoft.gctoolkit.parser.**` works, while the `module:**` form that is
valid in a model group's patterns is accepted and matches nothing. Node
keys are `module:fully.qualified.Name` (e.g.
`gctoolkit-parser:com.microsoft.gctoolkit.parser.CMSTenuredPoolParser`), so the module
prefix is real -- it is simply not what an assertion pattern is matched against. Measured
on one project in one session: the module form gave 0 deviations, the namespace form gave
204 against the same dependency.

Scale is worth expecting: one assertion over a genuine module dependency produced **204**
findings, because it reports per class pair rather than per component pair -- the same
weight-versus-issue-count distinction as `references/knowledge/concepts.md` §"Two mechanics worth knowing
before reading any number".

---
