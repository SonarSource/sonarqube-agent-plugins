# 4. Suspicious dependencies, and what to do about feedback

What you are looking for while choosing relationships is **suspicious
dependencies** — ones that look unintended rather than designed.

**Work from the dependency graph, and only from it.** What matters is whether two components you
propose depend on each other in both directions, because the model can permit only one, and the
weight of each direction. Read both from the current architecture: one `from`/`to` read each way,
since a `feedbackPairs` weight is the sum of the two. **Never take a cycle, or its absence, from
tangle findings**, and tell the user nothing about those findings except that a model can change
what is reported at the next analysis.

**Feedback is a definite symptom, and today it is also unmodellable.** A depends on B
and B depends on A at the scope you are modelling: something in there is almost
certainly unintended, *and* a mutual pair cannot be named at all — the UI does not
offer it and the write path rejects it (`references/knowledge/relationships.md` §1.6).

So a mutual pair forces a decision before anything can be written. Put the options to
the user with their costs, and do not pick for them:

- **Choose the intended direction.** Allow one, leave the other prohibited, and accept
  the deviations it raises. Honest, and right where one direction really is residue.
  Quote the weight of what you are prohibiting first — on one project the two
  directions carried 232 and 319 class references, which is a backlog, not a nudge.
  Whenever the forbidden direction would stand as debt nobody plans to fix — called
  intentional, or a shortcut kept forbidden only to stop new ones — show the alternatives
  before writing, each with its cost: leave one end out of the model (raises nothing;
  coverage falls), name the classes carrying it as a component of their own (a pattern can
  name a single class), or, where the pair is not mutual, permit it. Whether the last two
  work depends on the reverse edges, so put them as a question. Such debt can be most of a
  model's issues [measured]: 35 of 60 on one first model, 69 of 122 on another.
  **This holds on an extension as on a first model**, and the own-component option goes in
  the same question as leave-out. Where the lighter direction lands on a few files, offer
  them as components of their own where they sit (their folder if they fill it, else one
  leaf component per file; step 5), permitted as the rest requires, so
  the remainder layers cleanly and the inversion stays explicit. [measured] Four classes
  carried all 35 issues of one such direction.
- **Leave one of the two components out of the model, and go deeper instead.** Code
  no component claims is ungoverned, not deviant (`references/knowledge/deviations.md` §5.0a2), so omitting one end removes
  the pair and raises nothing. Coverage falls, which is the honest signal that part of
  the project is undescribed. Then spend the model where it can say something: expand
  inside the component you kept, where visibility and the relationships among its
  children are available. Often the best first move where the mutual pair is an
  artefact of the grouping rather than a fault in the code.

**Note what this is not.** Adding depth does **not** by itself escape a mutual pair.
If both components stay in the model, they remain siblings, the dependency is judged
where siblings meet (`references/knowledge/relationships.md` §1.2), and the pair must still be named — whatever you model
beneath them. It is the *omission* that removes the pair; the depth is what makes
the remaining model worth having.

**At a scope with many mutual pairs, choose the named set so it forces few decisions.**
Name first the components whose pairs have a clearly light direction, traced to a few
files, and forbid that direction; leave the components of balanced or deliberate pairs
unnamed and offer them as the next decisions. [measured] At a scope with 15 mutual pairs
and one 16-member cycle, five such components gave a first model raising 4 deviations in
7 files.

**Where the pair is a grouping artefact, say so.** At a build-tool grouping a mutual
dependency between top-level components is frequently not something the team can action:
the build components modules by release era or deployment unit, and the two directions run
between different members. Telling a user to "fix" that is telling them to rearrange
their build. In that case the second and third options are the honest ones, and
"choose a direction" is the one to warn about.

**Resolving the cycle belongs to restructuring. Choosing a direction does not.** Keep the line in the right place, because it is easy to slide
across it while being helpful:

| In scope here | Restructuring, which this skill does not do yet |
|---|---|
| naming the pair, with both weights | working out which move would break the cycle |
| saying which direction looks intended, and why | costing a relocation, or computing strongly connected components |
| asking the user to pick when nothing is obvious | proposing a containment change or a code fix as the answer |

**So when no direction is reasonably obvious, say so and let the user pick, or offer a
suggestion — and stop there.** Do not open a resolution analysis. The model needs one bit
from the user (which direction is intended); the work of *clearing* the cycle is a
different job, and starting it here gives them half of each.

**Where the user wants the direction that agrees with the picture**, note that the
levelization direction is not reliably readable from the clients — `feedbackPairs`
reports a pair and a summed weight, not the cut arrow (`references/knowledge/levelization.md` §"What a
`feedbackPairs` entry does not say"). The user is looking at the layout and you are not, so
**ask them to read it off the screen** rather than inferring it. Where you apply the
cheapest-first heuristic instead, say it is a heuristic and check the inversion case
first.

**Explain why it matters, do not just flag it.** The user is assumed to lack the
background, so an assertion that cycles are bad is not advice. `references/knowledge/feedback.md` carries
the three costs: a cycle collapses the components into one, so neither can be
reused, tested, released or reasoned about alone; it removes any bound on what a
change can affect, which is the question developers actually ask; and it leaves no
order in which the system can be read, which costs every future reader. Say which of
those applies here.

Then ask the question only the user can answer: **which direction is intended?**
Usually one is the design and the other is residue. That decision is what the model
records.

**Establish the facts before diagnosing.** Three of them change the answer and all
three are in `references/knowledge/cycles.md` under "Cycles — how many there are, and which are
real": whether the build tool forbids cycles between its own units, in which case any
feedback above them *must* be a grouping artefact and you can say so without hedging;
how many cycles there actually are, since longer ones are easy to miss and one project
showed 6 mutual pairs against 14 cycles; and whether a dependency is **spurious**,
which patched or vendored third-party code routinely manufactures. Check that last one
before believing any dependency that crosses into a third-party package name — a
model built on a dependency that does not exist in the build is worse than no model.

**First ask whether the grouping is wrong, not which relationship is wrong.** A
cycle between two components often means the components mix things of different kinds.

Worked example — Maven. At the top level, three components with an apparently clean
layering, plus one feedback relationship running the wrong way between the
compatibility component and the implementation component. Inspecting it: of the
thirteen modules inside the compatibility component, **ten were entirely clean**. The feedback came
from two or three that were runtime adapters — they *should* depend on the
implementation, because wrapping it is their job. Grouping them with the Maven 3
data-model types, which the implementation depends on, created an apparent cycle out
of two perfectly sensible one-way flows.

The fix was not to forbid a relationship. It was to **split the component**, which
turned a three-layer model with a cycle into a clean five-layer one.

**Note what that fix is, in Sonar's terms.** Splitting the component changes the
*arrangement*, so it is a restructuring step, not a modelling one: the model mirrors the
physical structure (`references/intended-define/overview.md` §"What you are aiming for").
The lesson to carry into modelling is the diagnosis, not the
remedy: when two components cycle, inspect the members before blaming a relationship,
because a handful of misplaced components routinely manufacture a cycle out of
sensible one-way flows. This skill can record a directive the user specifies (`references/directives.md`), but does not yet work out which one.

**Neither the grouping nor the code is yours to change here.** Your contribution at this point is the diagnosis — which
components are carrying the feedback, how heavy it is, and whether it looks like
misplacement or like a wrong dependency. Give the user that, not a plan.

**But do not assume regrouping is the answer.** Sometimes everything is where it
should be and some of the dependencies are simply wrong. Look at the dependencies
themselves — their weight, their direction, and how many distinct elements carry them
(step 1) — and judge on that.

**Prefer the product's feedback dependencies to your own.** The minimum feedback set
is not unique and the product identifies it after its own levelization, so a set you
compute will often name different edges than the ones on the user's screen. Where you
had to compute one, label it a candidate set. `references/knowledge/levelization.md` §"The dependency on
the feedback set" has the reasoning and the wording to use.

**Do not put a move to the user.** A move is restructuring. If the user raises one, say
that costing it is not yet available, and that the local picture often gives the wrong
answer: relocating the elements caught in a cycle affects others, and on one measured case
the naive move was both the smaller one *and* the one that failed to break the cycle
(`references/knowledge/moves.md`).

**Decompose a component-level relationship before judging it.** A relationship between
two components is a roll-up and the roll-up can hide the answer — repeatedly, it has been
one component depending on one other, put in the wrong component. `references/knowledge/levelization.md` §"The roll-up hides which subcomponent is responsible" has two measured instances. The
decomposition is one `from`/`to` call; make it before you form a view.

**Propose, evaluate, adjust — do not propose once.** Grouping is a search, not a
derivation. Try a grouping, compute what it would raise, and when something looks
wrong ask whether a different grouping fixes it before forbidding anything.
Two or three iterations is normal and each one is cheap, because nothing is written
until the user approves a preview.

**A misplacement diagnosis must also make sense.** A concentrated dependency can suggest
that elements sit in the wrong place; it cannot say whether they belong there. If they
genuinely belong where they are, the diagnosis is a wrong dependency, not a misplacement.
Say plainly whether misplacement seems the explanation, label it as inference, and let the
user decide. Do not propose a remedy.

**Depth makes code-level problems more likely**, which `references/knowledge/cycles.md` records:
cycles between top-level components are usually grouping artefacts, while cycles
between packages or folders are common and more often real. So the deeper you model,
the more likely you are to meet something only a code change will fix — a reason to be
cautious about depth, and a reason to stop and say so rather than model through it.

**When a cycle needs code to change, say so, and say that planning the change is outside this skill.** A model built
over a structural problem produces deviations that describe the problem badly. There
is no single right order: sometimes naming an acyclic target and letting the
deviations guide the work is the best start, sometimes restructuring first is. Say
which you think applies and why, and let the user choose.
