# 1. Understand before proposing

**First check the graph is worth advising on, and stop if it fails.** A scan that did
not resolve dependencies produces a graph with few relationships, and a model built on
it is worse than none — it will miss most of what matters and can show a clean structure
where there is none. `references/knowledge/graph-trust.md` §"Is this graph worth using at all?" has the
test: one top-level call for global density and per-component size, then one call per
substantial component for its boundary traffic and internal connectivity. Four calls on
a three-component project, about twenty-three on a wide one.

If it fails, say so and stop. The remedy is a rescan with compiled output, not a model.

**Then check whether a model is already in force, and validate it before building on it.**
A model may have been written in the UI, through the API, by another agent, or kept as a
`sonar-architecture.json` in the repository. In the last case the server stores nothing, so
the stored model reads empty. A project setting decides which source is used
(`references/intended.md`), and the scan log says which one was: `Using model config from the architecture file`
against `Using model config found on the server side`. So an empty read does not mean
there is no model; check the repository and the log before concluding it.

Run the step 5 checks (`references/intended-define/build.md`) against whatever is in force — pattern count and order, every
ancestor named, one place per component as given by its *first* pattern (a second,
move-source pattern is exempt) — and read the directives with it. Report what
fails **before proposing anything**. The UI cannot produce the shapes those checks catch,
so a failure means the model came from somewhere else, and building on it carries its
faults forward. Measured on a small Java project: a model written through the API with no
container for the root package and a component whose first pattern named a package that did
not exist sent every class in that component to the phantom package, and anchored two
findings to nodes no view could draw. Correcting it is a write like any other — propose
it, and change nothing without approval.

Two directive states are worth naming when you see them. A move directive whose component
the model does not place at the target can be the residue of an **undone** UI move — undo
restores the model and leaves the directive. And a rename directive onto a key that
already exists does not merge: the transformed graph gains two sibling nodes with the same
name and id (`references/knowledge/patterns.md` §4.2d).

**Read the deviations, oversized components and split responsibilities in the first survey.**
Oversized components and split responsibilities help pick the next-turn candidates. Read one type at
a time with the type filter, `relationshipDeviation`, `structuralDeviation`, `oversizedComponent` and
`splitResponsibility`, never the unfiltered list. Page through
each to its total, and take any count you report from a count-only read (`references/findings.md`). Leave
tangle findings out: where components depend on each other in both directions, and how heavily each
way, comes from the dependency graph (step 4).

**Levelize every scope you read, and say the levels out loud.** Levelization is how
both graphs are laid out, at every containment scope, and it is the frame the user is
looking at — so it is the frame to describe structure in. `references/knowledge/levelization.md` §6A has the
algorithm and the words to use. It needs every dependency at the scope: where the view omits some,
list them all with the same key as both `from` and `to` (`references/current.md`).

**Render the whole levelization; never assert one component's level.** Deriving the
full set forces you to check every component's outgoing edges, and claiming a single
position does not — which is how a wrong claim gets made. It also gives the user the
picture instead of an assertion about it. Put the highest level first, and add the levels each row
depends on where that helps. For maven's implementation component:

```
level 4   maven-cli · maven-testing
level 3   maven-core
level 2   maven-logging · maven-impl
level 1   maven-di · maven-jline · maven-xml · maven-executor
```

Three things that reading gives you for free: **what depends on what**, in a form the
user can check; **which components are foundations** (level 1, nothing outgoing); and
**whether the scope is clean** — maven's implementation component has four levels and no
feedback dependencies, so nothing points backwards.

**Get both measures before judging any relationship** — its weight, and the number of
distinct code elements carrying it. A heavy relationship concentrated in one element is
often the easiest thing to fix; a light one spread across dozens is among the hardest,
and weight alone will mislead you in both directions. `references/knowledge/graph-trust.md` §"Two
measures" has the rule; both are one `from`/`to` call away.

Read the code for intent the graph cannot hold. Build files, module descriptors,
naming conventions, READMEs, architecture decision records and comments say what someone
meant. Treat them as *evidence of intent, not as intent*: a module descriptor is
as easy to change as the code it governs, so it records what was convenient as
often as what was designed. Raise what you find; let the user confirm it.
Before recommending a direction for a pair, read the comments in the files carrying its
lighter side, not only their imports, and quote any that state intent.

**Use what you understand about the code — this is the contribution.** The product
can already mirror the graph at the push of a button. What it cannot do is know what
a component *is*. Recognising that one component is an entry point, another a public
API, another a thin adapter wrapping an implementation, another a bag of shared
types — that is the judgement the graph cannot supply and the reason this capability
exists.

The Maven example in step 4 (`references/intended-define/feedback.md`) turns entirely on it.

So: say which dependencies look undesirable and why, from what you understand of the
code. Typical structures are recognisable — layering, ports and adapters, plugin or
service-provider arrangements, a facade over a subsystem — and so are the usual
roles, often from naming alone: `internal`, `impl`, `spi`, `api`, `util`.

**Bounds on this:**

- **Do not scan the whole codebase.** It is expensive and almost never necessary.
  Read selectively — the components actually in question, their entry points, their
  build configuration, a README, a handful of representative files.
- **Label it as inference.** "This looks like a compatibility adapter" is a different
  kind of statement from "this relationship carries 247 references across 3
  elements". Keep them distinguishable; the user is weighing both.
- **Inferring what something *is* is not inventing what the user *wants*.** The rule
  against inventing intent still holds. You may say a component looks like an
  adapter and that adapters normally sit above what they wrap; you may not conclude
  that the user therefore wants that relationship forbidden. Propose, show the
  reasoning, wait.
- **Decomposing to a class is not far enough — go to the member. [measured]**
  A class is a roll-up too. `gctoolkit-api`'s entry-point class `GCToolKit` carries both
  the orchestration API a caller drives *and* a static `LOG_DEBUG_MESSAGE` logging helper,
  and the two mean opposite things: `gctoolkit-sample` imports it to drive the toolkit,
  which is exactly right, while six `gctoolkit-parser` classes import it only for the
  logging call, which is a misplaced utility. Judged at class level the two are one
  "dependency on the entry point", and a single diagnosis covering both is wrong about
  one of them. **Search the importing files for what they actually reference** before
  naming a dependency undesirable; with the session's search tool it is one cheap call and it changes the diagnosis — here
  from a problem with the facade to a misplaced logging helper.
- **Say which consumer, not just which target.** The same target reached by two
  components can be legitimate from one and wrong from the other. Name them separately
  or the user cannot act on either.

Some dependencies are invisible to the graph entirely. Static type references are
all it records, so dependency injection, reflection and service loading do not
appear. Never propose forbidding a dependency on the grounds that the graph shows
nothing — say that the graph shows nothing, which is a weaker claim.
