# 3. Choose what goes in — this is the work

The obvious model is every top-level component with every relationship the code
already has. The product has a button for that, and it adds nothing: it restates
the code, raises no deviation, and if there are many components it produces a
picture nobody can read, with the structure that matters buried among parts that do
not.

Choosing well is the whole contribution. Five decisions, in order.

**A. How big can the first model be and still be understood?**

Not a node count. A graph with many components is fine if the relationships are
orderly and layered; a graph with few is hard work if they are abundant and skip
levels. Judge both together, and prefer a first model the user can hold in their
head over one that is complete.

**Hold the first model to the target** in "What you are aiming for". When the broad
candidate lands far over it and a smaller set of names would not, recommend the smaller and
show the broader as a later turn with its cost. Leaving siblings unnamed is safe: their code
maps to the parent and forms no pairs, so nothing about it is decided
(`references/knowledge/depth.md` §3.1a). [measured] Naming every namespace raised 14
deviations and 122 issues on code where six names raised 2 and 9.

**B. Which components?**

Candidates, roughly in order of how reliably they help:

- **Size** — the components holding the most code are usually the ones worth
  controlling.
- **Architectural relevance** — read the code. An entry point, a public API, a
  shared kernel and a thin adapter are not equally interesting, and the graph does
  not say which is which.
- **What this team actually works on.** Change history tells you where effort goes,
  and what is being changed warrants dependency control far more than what has sat
  still for years. If the conversation has already revealed what the user works on,
  use that.

**Leave out what is not production code.** Tests, examples, documentation,
build tooling and end-to-end harnesses often sit at the top level alongside real
components, and they are usually the single biggest simplification available.
Measured on one project: 12 of 32 top-level components were tests, docs, examples,
tooling or walkthroughs. Excluding them removed a third of the picture and lost
nothing architectural. They are also the components whose dependencies are least
worth constraining — a test may legitimately reach anywhere.

Omit the rest for now. A model is partial by design, and a component left out is
not a gap — it is a decision to control something else first.

**An isolated component is a question, not a finding.** A
component with no dependencies in or out at its scope has four possible explanations,
and they call for opposite responses:

1. **Invisible wiring.** The graph records static type references only, so anything
   assembled by dependency injection, reflection or service loading looks isolated
   (step 1). An executor, a provider, a plugin or anything looked up by name is the likely
   case, not the exception.
2. **Vestigial** — dead or superseded, nothing calls it any more.
3. **Genuinely standalone** — its own entry point, a tool or a harness.
4. **New, and not yet wired.** Expected to use others or to be used by them, with the
   code not written. Then **name it and name the relationships you expect** (decision
   D) — that guides whoever implements it instead of meeting them with a deviation.

**Tell them apart cheaply, in this order:** drill in one scope and see whether its own
children depend on each other — if they do, it resolved fine and the silence is at its
boundary rather than a scan failure; then look at the build file and at change history
for a service descriptor, a DI module or a recent arrival not yet wired up.

**Why it matters for selection.** Naming it is a strong statement, not a neutral one.
With siblings named, every pair is decided and silence forbids them all, so you lock
its isolation in. That is a good guardrail if the isolation is intended — *nothing may
depend on this and it depends on nothing* — and wrong in the other two cases. Wrong
**silently**, in the invisible-wiring case: you would forbid dependencies that exist
but are not recorded, so no deviation ever fires to tell you.

**So an isolated component is either a target or a candidate for conscious omission.**
Where the isolation is intended, or the component is new and its relationships are
known, name it. Otherwise code no component claims is ungoverned, not deviant (`references/knowledge/deviations.md` §5.0a2), so
leaving one out costs nothing and asserts nothing — the honest position when you do not
know why it is quiet. Put it to
the user that way rather than deciding for them:

> `maven-executor` holds 14 code elements and has no dependencies in or out within the
> implementation component. If that isolation is intended, naming it locks it in. If it is
> wired by injection, or simply not used any more, leaving it out of the model costs
> nothing — and I can look at the code to find out which.

Then say which components you left out and why, so the omission reads as a decision
rather than an oversight.

**What choosing does not include.** Inclusion and depth are your levers; arrangement
is not. There are no logical components: `references/intended-define/overview.md`
§"What you are aiming for" and `references/knowledge/patterns.md` §4.2b have the rule, the
test, and what to tell a user who asks for one. The write path's warning that *"logical
groupings are allowed"* describes what the writer accepts, not what the product supports. It
does not license proposing one.

**C. If the top level is too small to be interesting, go down.**

A project with three or four top-level components may need depth rather than
breadth. Descend into the largest or most important of them and model their
children. Everything in `references/knowledge/depth.md` §3.1 still applies — children bring
the relationships among them.

**Build it one scope at a time.** The model is not a two-step recipe; it is a
repeating turn, and the top level is simply the first one. Each turn names a scope and
does three things, of which only the first two are compulsory:

1. **Name the components at that scope** — their labels and their patterns.
2. **Decide every relationship among them**, by addition or by omission. Omission is
   prohibition, so there is no third option and no deferring it. Where the code shows
   a **mutual pair** — A depends on B and B on A at the scope you are modelling — you
   cannot simply allow it: neither the UI nor the write path accepts a mutual
   dependency (`references/knowledge/relationships.md` §1.6). **Say so and put the choice to the user** — step 4 has
   the options and their costs. Do not propose the pair and let the write refuse it, and do
   not quietly drop one direction to get the write through.
3. **Optionally constrain visibility** — which of those components may be reached from
   outside their parent.

Then put it to the user. Show what the turn would raise, and let them decide whether the next
turn happens now or after they have cleared this one. That gate is the user's, not
yours: a turn that raises a backlog they have not agreed to work through is a turn
that should not have been taken yet.

**"Do not take the next turn" is not "do not offer it".** Stopping means not
*deciding*; it does not mean going quiet. A first turn that permits every existing top-level
dependency raises nothing, so a user left there has a guardrail and no finding — correct, and
not yet the target in "What you are aiming for". **So after any turn that raises nothing, say what the next turn
would be, name its candidates, and give its cost.** A user who has just seen a clean model
has no way to know that depth and visibility are available, or what they would cost;
silence reads as "this is finished".

**When the first turn predicts 0, recommend the next step now if a small one exists.** Price the
best inner step. If it would raise a few deviations in a few places, each easy to fix, recommend
writing the top level and that step together, in one preview, with "top level only" as the
alternative. The top level raises nothing, so every issue that follows still belongs to the one
step. If no candidate is that small, recommend stopping at 0, and say what the smallest one would
cost. [measured] On one project the best step was 1 deviation in 1 place, which fits; on two
others it was 1 deviation in 55 places and 1 in about 106, which do not.

Price a partial option too: name only the one or two children carrying the heaviest two-way pairs
and leave the rest unnamed (`references/knowledge/depth.md` §3.1a), so depth is not "0 or a
backlog".

**Order the candidates by how close each comes to the target**: a few deviations, each
worth fixing and easy to fix. A candidate that would raise nothing, such as permitting
every dependency inside an acyclic scope, is a guardrail rather than a step towards the
target: list it last, below every candidate that would raise something, a larger one
included, and say it will raise nothing.

**Offer every kind of step, not more of the last one.** A next turn, and any request to
extend an existing model, has four kinds of candidate: **breadth** (name more siblings at a
scope already modelled), **depth** (open a named component and decide its children's
relationships, with `references/knowledge/depth.md` §3.1's bill), **visibility** (enable
interfaces on a parent and name its interface members, costed by the entry-point share below)
and **tightening** (forbid a direction the model permits and a description records as debt;
the model's shape stays the same, so say it extends enforcement, not coverage). [measured]
Tightening two recorded debt directions raised 2 deviations in 5 places, as predicted.
Give the best candidate of each kind with what it would raise, and recommend the one closest to
the target, whatever kind the previous turn was.

**Cost every candidate by what it would flag**: the deviations and issues it raises.
Never cost it by how many parts it names, how many flags the edit
changes, or the combined weight of a two-way pair; a two-way pair costs its lighter
direction, the one a model would forbid. [measured] Pair weights of 77, 23 and 9 had
lighter directions of 2, 1 and 1.

**Price only what is measured and expressible.** A candidate offered as "not measured" is one
depth-1 read from a price, so take the read or drop the candidate. Check an option against the
build rules (step 5) and the mapping rule (`references/knowledge/depth.md` §3.1a) before
pricing it, not after the user picks it.

Make the offer concrete or do not make it. "You could go deeper" is not an offer — the
candidate scope, the specific components, the expected deviations and the one fix you
think is worth making are.

**Send them to the picture before the next turn, not only after the write.** This is the
practical half of the same point, and it is easy to get wrong because the model is already
written and the numbers are already in the conversation. They are not a substitute:
**a graph is nearly impossible to understand from prose**, and a user deciding whether to
spend a turn on visibility inside a module needs to see that module. So point at the
intended architecture in the UI and say what to look at — the levels, which component is
the foundation, where the relationship you are proposing to constrain actually sits.

**The first turn is privileged, and the difference is one of kind, not degree.** At the
top level there is no enclosing component, so:

- **There is no visibility to constrain.** `interfaceAccess` is a parent governing
  access to its children, and the root has no parent. Point 3 does not exist on turn
  one.
- **It costs nothing where every existing direction is permitted.** No prior claim enclosed this
  code, so opening it forbids nothing by itself. Permit what exists and it raises **no
  deviations** today, which makes it a guardrail rather than a finding — but not nothing. It
  states intent, in a place developers read, and that is the smaller half of the value rather
  than none of it. Make the case for the next turn on its own merits, not by understating what is
  already written.
- **Forbidding a direction that exists does cost, on turn one as on any other.** A two-way pair
  forces one (step 4), and the user may reject one. Count what it raises (step 7) before saying
  the first turn raises nothing.

From turn two onward the first two invert, and `references/knowledge/depth.md` §3.1 is why: opening a scope converts
that component's internal dependencies from invisible to **forbidden**. Every later turn arrives with that bill, and with loose code in the
parent besides (unconditional for a package, folder or namespace parent; a module aggregator may hold none —
`references/knowledge/interfaces.md` §2.5a, `references/knowledge/keys.md` §8.4). So propose a later turn as what it is:
the same operation, with a cost the first one did not have.

**Visibility is the one thing that breaks the recursion**, and it couples the two
moves. A turn taken *primarily* to constrain visibility still has to name children
to do it — and the moment there is **more than one** named child, point 2 applies to
them in full. You cannot buy visibility without also deciding the relationships among
whatever you named to express it. Maven escaped this only because `maven-core` was
the single named child, so there were no sibling pairs to decide; with two, there
would have been. Say which of the two moves a turn is *for*, and then do both.

On a build-grouped project the second turn is usually visibility: name the candidates,
give the inbound traffic that justifies each one, say which look wrong, and state
plainly that leaving them as non-interface members is what *creates* the deviations, with the count.

**Where the code already declares a public surface, offer visibility on a later turn.**
Signals: a JS/TS package manifest with an `exports` map or a separate `internal` entry
point; namespaces, packages or folders named `internal`; language visibility such as C#
`internal` types or Java module `exports`. The architecture reads do not show language
visibility, so look in the code: read the manifest, and count the `internal` and public types
in each candidate. C# `internal` is assembly-wide, so on a scope
that is one assembly with no sibling assemblies it restricts nothing between the components a
model can name there, and gives no signal beyond the entry-point share; say so in one line
rather than skipping visibility silently. Each is a reason to offer the turn, not to add
interfaces unasked. **The test is the share of the component's incoming dependencies that
already go through its candidate entry points**: what is left over is what the statement
raises. [measured] 117 of 118 dependencies into one package went through its two entry
files, and enabling interfaces there raised exactly 1 interface violation
(`references/knowledge/interfaces.md` §2.3a), and a second package gave 62 of 63 and exactly
1. That leftover is a visibility candidate's cost, by the rule above; turning existing
members into non-members is a mechanical edit, not a cost to the user. Where the language already enforces the split
at the component's boundary, the statement may only lock it in [unestablished].

Four things to get right when a turn is about visibility:

- **Expand unevenly.** Only the components with something to say. A component whose children
  are all legitimately used from outside has no visibility statement available, so
  expanding it buys nothing and still costs `references/knowledge/depth.md` §3.1's bill. Say which components you are
  leaving closed and why — an unexpanded component is a decision, not an omission.
- **Expand one component at a time.** Let the user clear what it raises before expanding
  the next. Two expansions at once give them one undifferentiated pile and no way to
  tell which statement each issue belongs to.
- **Name only the interface members.** Anything not named is a non-interface member inside an
  interface-enabled parent (`references/knowledge/interfaces.md` §2.1a), so "only core is reachable from outside" is one child component, not nine.
  This is what makes the step cheap; do not list children you have nothing to say
  about. But the front door must be named: where it is a file, such as a package's
  `index.ts`, give that file a child component of its own and mark it a member before
  enabling interfaces, or all outside use deviates (`references/knowledge/interfaces.md` §2.4, §2.5).
- **Still name the relationships between the children you did name.** They are
  siblings now, and omission is prohibition between siblings. Leave them out and the
  visibility statement arrives buried in unrelated deviations (`references/knowledge/depth.md` §3.1a). The children
  you did *not* name form no pairs — their code maps to the parent, so they are
  siblings of nothing and no relationship between them is assumed.

A partial expansion is not a partial model, and it is worth saying so to a user who
assumes the unnamed modules are unmodelled. A component's pattern maps everything
beneath it to that component; naming children re-routes some of that code to the most
significant pattern that matches it (`references/knowledge/patterns.md` §4.4a). The rest is still there, still
modelled, as the parent — which is also why a deviation involving it **names the
component rather than the module**. Tell the user that before they go looking for an
issue against `maven-jline` and find one against `maven-impl-modules`.

After writing a visibility statement, point the user at the intended architecture's
**simple** view: for an interface-enabled component it shows only the interface members, which is
the picture that makes the statement legible (`references/knowledge/interfaces.md` §2.5b). That is how the turns reach
the target in "What you are aiming for": the first locks in what is good, each one
after it produces a few issues worth fixing, and the user chose every one of them.

**D. Model what is expected, not only what exists.**

The model is a statement of how the codebase should be, not a description of how it
is — and that applies to **relationships** as much as to components. Step 6 already allows a
component to name code that does not exist yet. A relationship with no dependency behind
it is the same move.

**The asymmetry is what makes this worth doing:**

| | Cost |
|---|---|
| permitted, never exercised | **nothing.** It is permission, unused — and there is no deviation type for it. The rule set covers misplaced and unimplemented *components* (`S7789`, `S8464`) and disallowed or interface-violating *dependencies* (`S7788`, `S8487`). Nothing reports a relationship that was allowed and not taken |
| expected, but omitted | **a deviation against legitimate work.** The developer implementing the intended design meets it, at pull-request time if deviations are reported there (`references/knowledge/lifecycle.md` §6.6, partly unestablished) |

Omission is prohibition, and the guardrail cannot tell *"this should not happen"* from
*"this has not happened yet"*. So when a dependency is known to be coming, state it.
Thinking only one scan ahead is what produces that disappointment: the model objects to
the work it was meant to guide.

**The new-component case.** A component expected to use others, or to be used by them,
should be named **together with its expected relationships**, even with no code behind
it yet. The component reports as an unimplemented component until it exists — which is the
point, it is a visible target — and the relationships tell whoever implements it what
it may reach and who may reach it. That is guidance at the moment it is needed rather
than a correction afterwards.

**Mark the aspirational ones in the description**, so the next reader can tell intent
from record. A relationship that documents what the code does and one that reserves
room for what it will do read identically in the payload.

**E. What the model says in words.**

Every node carries a `description`, and it is cheap value — the model outlives the
conversation that produced it, and a developer meeting a deviation months later sees
the component and its description, not the discussion.

**Minimal and persistent** is the standard. The UI has little room for it, and
anything that dates will mislead the next reader more than it helps this one. So:

- **Its purpose in the project.** One sentence, in the project's own terms. This is
  the part that earns its place — and where a dependency looks wrong but is
  intended, purpose is what explains it. A compatibility layer that depends on the
  implementation because wrapping it is its job needs that said, or someone will
  "fix" it.
- **If the component has interfaces enabled, the nature of its interface.** Name the members
  when the surface is narrow; give the essence of what is exposed when it is broader.
  "Only the core engine is an interface member" or "the published model types, not the builders".
- **Decisions the user made by design.** A component left out on purpose, or a direction
  called intended, goes in the description of the parent that would hold it (the model's
  at the top level) as standing intent: "`render` is left out by design; the widgets build
  on it deliberately." A later session asked to extend sees the model, not this
  conversation, so read the descriptions for such decisions before proposing.
- **Options the user declined or deferred**, stated as the decision, not as a plan: "the
  inversion from `util` to `engine` is accepted", "the TypeScript code is not modelled, by
  choice", "access to `core` is not restricted, by decision".

**Leave out anything that is true only today.** No counts of deviations or
relationships, no traffic percentages, no "7 of 13 modules are unused from outside",
no next steps or plans. All of it goes stale at the next analysis or the next edit,
and a stale description is worse than none. Those numbers belong in the conversation
where the user is deciding, not in the model that outlives them.
